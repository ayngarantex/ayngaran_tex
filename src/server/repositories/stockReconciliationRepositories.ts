import db from '../config/db';
import { FoldingItems } from '@/app/lib/utils';

let mapTableInitialized = false;

export async function ensureProductFoldingMapTable() {
    if (mapTableInitialized) return;
    await db.query(`
        CREATE TABLE IF NOT EXISTS product_folding_map (
            ProductId INT PRIMARY KEY,
            FoldingItem VARCHAR(100) NOT NULL,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    mapTableInitialized = true;
}

function autoMatchFoldingItem(productName: string, foldingItems: string[]): string | null {
    if (!productName) return null;
    const lowerName = productName.trim().toLowerCase();
    // Sort longest first so '2/40s VK BC' matches before 'VK BC' or 'Black'
    const sorted = [...foldingItems].sort((a, b) => b.length - a.length);
    for (const item of sorted) {
        const lowerItem = item.toLowerCase();
        if (lowerName === lowerItem || lowerName.includes(lowerItem)) {
            return item;
        }
    }
    return null;
}

export interface StockReconciliationFilter {
    startDate?: string;
    endDate?: string;
    loomId?: string;
    item?: string;
}

export async function getStockReconciliation(filter: StockReconciliationFilter = {}) {
    await ensureProductFoldingMapTable();
    const foldingItems = FoldingItems();
    const startDate = filter.startDate || '';
    const endDate = filter.endDate || '';
    const loomId = filter.loomId ? Number(filter.loomId) : null;
    const selectedItem = filter.item || '';

    // 1. Folding entries query
    let foldingSql = `
        SELECT
            FE.FoldingId,
            DATE_FORMAT(FE.Date, '%Y-%m-%d') AS Date,
            FE.DcNumber,
            FE.LoomId,
            COALESCE(L.LoomName, FE.Folder, 'Unknown') AS Folder,
            FE.Type,
            COALESCE(FE.FoldedStatus, 'unfolded') AS FoldedStatus,
            FE.TotalCount,
            FE.Items,
            FE.Notes
        FROM folding_entries FE
        LEFT JOIN loom_details L ON FE.LoomId = L.LoomId
        WHERE 1=1
    `;
    const foldingParams: any[] = [];
    if (startDate) {
        foldingSql += ` AND FE.Date >= ?`;
        foldingParams.push(startDate);
    }
    if (endDate) {
        foldingSql += ` AND FE.Date <= ?`;
        foldingParams.push(endDate);
    }
    if (loomId) {
        foldingSql += ` AND FE.LoomId = ?`;
        foldingParams.push(loomId);
    }
    foldingSql += ` ORDER BY FE.Date DESC, FE.FoldingId DESC`;

    // 2. Invoice sales query (excluding cancelled & ref invoices)
    let invSql = `
        SELECT
            I.InvoiceId,
            I.InvoiceNumber,
            DATE_FORMAT(I.InvoiceDate, '%Y-%m-%d') AS InvoiceDate,
            COALESCE(C.CustomerName, '') AS CustomerName,
            ID.ItemId AS ProductId,
            COALESCE(P.Name, ID.ProductName, '') AS ProductName,
            COALESCE(ID.Type, 'Folded') AS SoldType,
            COALESCE(ID.Quantity, 0) AS Quantity
        FROM invoice_details ID
        JOIN invoice I ON ID.InvoiceId = I.InvoiceId
        LEFT JOIN products P ON ID.ItemId = P.Id
        LEFT JOIN customers C ON I.CustomerId = C.CustomerId
        WHERE (I.IsCancel IS NULL OR I.IsCancel = 0)
          AND LOWER(COALESCE(I.InvoiceNumber, '')) NOT LIKE '%ref%'
          AND LOWER(TRIM(COALESCE(I.InvoiceType, ''))) NOT IN ('credit note', 'credit_note', 'creditnote')
    `;
    const invParams: any[] = [];
    if (startDate) {
        invSql += ` AND I.InvoiceDate >= ?`;
        invParams.push(startDate);
    }
    if (endDate) {
        invSql += ` AND I.InvoiceDate <= ?`;
        invParams.push(endDate);
    }
    invSql += ` ORDER BY I.InvoiceDate DESC, I.InvoiceId DESC`;

    const [
        [foldingRows],
        [invoiceRows],
        [productRows],
        [mapRows],
        [folderLooms],
    ]: any = await Promise.all([
        db.query(foldingSql, foldingParams),
        db.query(invSql, invParams),
        db.query(`SELECT Id, Name FROM products ORDER BY Name ASC`),
        db.query(`SELECT ProductId, FoldingItem FROM product_folding_map`),
        db.query(`SELECT LoomId, LoomName FROM loom_details WHERE LOWER(COALESCE(LoomType, '')) = 'folding' ORDER BY LoomName ASC`),
    ]);

    // Build product -> FoldingItem map (explicit DB map overrides auto-match)
    const explicitMap = new Map<number, string>();
    for (const m of mapRows) {
        explicitMap.set(Number(m.ProductId), m.FoldingItem);
    }

    const productMappingList = productRows.map((p: any) => {
        const explicit = explicitMap.get(Number(p.Id));
        const auto = autoMatchFoldingItem(p.Name, foldingItems);
        return {
            ProductId: Number(p.Id),
            ProductName: p.Name,
            FoldingItem: explicit !== undefined ? explicit : (auto || ''),
            IsExplicit: explicit !== undefined,
        };
    });

    const productToFolding = new Map<number, string>();
    for (const pm of productMappingList) {
        if (pm.FoldingItem) {
            productToFolding.set(pm.ProductId, pm.FoldingItem);
        }
    }

    // Initialize item stats
    const itemStatsMap: Record<string, {
        item: string;
        given: number;
        givenFolded: number;
        returnFolded: number;
        returnWithoutFolding: number;
        returnDamage: number;
        pendingWithFolder: number;
        soldFolded: number;
        soldUnfold: number;
        soldWithoutKuri: number;
        remainingFolded: number;
        bundles: number;
        loosePcs: number;
    }> = {};

    for (const item of foldingItems) {
        itemStatsMap[item] = {
            item,
            given: 0,
            givenFolded: 0,
            returnFolded: 0,
            returnWithoutFolding: 0,
            returnDamage: 0,
            pendingWithFolder: 0,
            soldFolded: 0,
            soldUnfold: 0,
            soldWithoutKuri: 0,
            remainingFolded: 0,
            bundles: 0,
            loosePcs: 0,
        };
    }

    const matchingDcs: any[] = [];
    for (const row of foldingRows) {
        let items: Record<string, number> = {};
        if (typeof row.Items === 'string') {
            try { items = JSON.parse(row.Items); } catch { items = {}; }
        } else if (row.Items && typeof row.Items === 'object') {
            items = row.Items;
        }

        const status = String(row.FoldedStatus || 'unfolded').toLowerCase();
        const isReturn = row.Type === 'Return';

        for (const [itemName, rawQty] of Object.entries(items)) {
            const qty = Number(rawQty) || 0;
            if (qty <= 0) continue;
            if (!itemStatsMap[itemName]) {
                itemStatsMap[itemName] = {
                    item: itemName,
                    given: 0,
                    givenFolded: 0,
                    returnFolded: 0,
                    returnWithoutFolding: 0,
                    returnDamage: 0,
                    pendingWithFolder: 0,
                    soldFolded: 0,
                    soldUnfold: 0,
                    soldWithoutKuri: 0,
                    remainingFolded: 0,
                    bundles: 0,
                    loosePcs: 0,
                };
            }
            const st = itemStatsMap[itemName];
            if (isReturn) {
                if (status === 'without_folding') {
                    st.returnWithoutFolding += qty;
                } else if (status === 'damage') {
                    st.returnDamage += qty;
                } else {
                    st.returnFolded += qty;
                }
            } else {
                st.given += qty;
                if (status === 'folded') {
                    st.givenFolded += qty;
                }
            }
        }

        if (selectedItem && Number(items[selectedItem] || 0) > 0) {
            matchingDcs.push({
                FoldingId: row.FoldingId,
                Date: row.Date,
                DcNumber: row.DcNumber,
                Folder: row.Folder,
                Type: row.Type,
                FoldedStatus: row.FoldedStatus,
                Qty: Number(items[selectedItem] || 0),
                Notes: row.Notes || '',
            });
        }
    }

    const matchingInvoices: any[] = [];
    for (const inv of invoiceRows) {
        const mappedItem =
            productToFolding.get(Number(inv.ProductId)) ||
            autoMatchFoldingItem(inv.ProductName, foldingItems);

        if (!mappedItem || !itemStatsMap[mappedItem]) continue;

        const qty = Number(inv.Quantity) || 0;
        const soldType = String(inv.SoldType || 'Folded').toLowerCase();
        const st = itemStatsMap[mappedItem];

        if (soldType === 'unfold' || soldType === 'unfolded') {
            st.soldUnfold += qty;
        } else if (soldType === 'without kuri') {
            st.soldWithoutKuri += qty;
        } else {
            st.soldFolded += qty;
        }

        if (selectedItem && mappedItem === selectedItem && qty > 0) {
            matchingInvoices.push({
                InvoiceId: inv.InvoiceId,
                InvoiceNumber: inv.InvoiceNumber,
                InvoiceDate: inv.InvoiceDate,
                CustomerName: inv.CustomerName,
                ProductName: inv.ProductName,
                SoldType: inv.SoldType || 'Folded',
                Quantity: qty,
            });
        }
    }

    const itemsSummary = Object.values(itemStatsMap)
        .map((st) => {
            const totalReturned = st.returnFolded + st.returnWithoutFolding + st.returnDamage;
            const pendingWithFolder = st.given - totalReturned;
            const remainingFolded = st.returnFolded - st.soldFolded;
            const bundles = remainingFolded >= 0 ? Math.floor(remainingFolded / 50) : Math.ceil(remainingFolded / 50);
            const loosePcs = remainingFolded % 50;
            return {
                ...st,
                pendingWithFolder,
                remainingFolded,
                bundles,
                loosePcs,
            };
        })
        .filter((st) => (selectedItem ? st.item === selectedItem : true));

    return {
        foldingItems,
        folders: folderLooms,
        itemsSummary,
        productMappings: productMappingList,
        matchingDcs,
        matchingInvoices,
    };
}

export async function saveProductFoldingMappings(
    mappings: { ProductId: number; FoldingItem: string }[]
) {
    await ensureProductFoldingMapTable();
    for (const m of mappings) {
        if (!m.ProductId) continue;
        if (m.FoldingItem && m.FoldingItem.trim() !== '') {
            await db.query(
                `INSERT INTO product_folding_map (ProductId, FoldingItem)
                 VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE FoldingItem = VALUES(FoldingItem)`,
                [Number(m.ProductId), m.FoldingItem.trim()]
            );
        } else {
            await db.query(`DELETE FROM product_folding_map WHERE ProductId = ?`, [Number(m.ProductId)]);
        }
    }
    return { success: true };
}
