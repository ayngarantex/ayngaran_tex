"use server";

import { pageLimit } from "@/app/lib/utils";
import {
    getSuppliers,
    getSupplierCount,
    getSupplierById,
    createSupplier as createSupplierRepo,
    updateSupplier as updateSupplierRepo,
    deleteSupplier as deleteSupplierRepo,
    getYarnBySupplierId as getYarnBySupplierIdRepo,
    getYarnPaymentsBySupplierId as getYarnPaymentsBySupplierIdRepo,
    getSizingBySupplierId as getSizingBySupplierIdRepo,
    getSizingPaymentsBySupplierId as getSizingPaymentsBySupplierIdRepo,
    getPurchaseBySupplierId as getPurchaseBySupplierIdRepo,
    getPurchasePaymentsBySupplierId as getPurchasePaymentsBySupplierIdRepo,
    getUnpaidSupplierBills,
    processUnifiedSupplierLumpSumPaymentRepo
} from "@/server/repositories/supplierRepositories";

export const fetchSuppliers = async (
    query: string,
    currentPage: number,
    orderBy: string = '',
    type: string = ''
) => {
    try {
        const rows = await getSuppliers(query || null, type || null, currentPage || 1, pageLimit, orderBy || null);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchSuppliers Error:", err);
        return [];
    }
};

export const fetchAllSuppliers = async (type: string = 'All') => {
    try {
        const rows = await getSuppliers(null, type || null, null, null, null);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchAllSuppliers Error:", err);
        return [];
    }
};

export const fetchSupplierPages = async (
    query: string = '',
    type: string = ''
) => {
    try {
        const count = await getSupplierCount(query || null, type || null);
        const totalPages = Math.ceil(Number(count) / pageLimit);
        return totalPages;
    } catch (err) {
        console.error("fetchSupplierPages Error:", err);
        return 0;
    }
};

export const fetchSupplierById = async (id: number) => {
    try {
        const data = await getSupplierById(id);
        return data ? JSON.parse(JSON.stringify(data)) : null;
    } catch (err) {
        console.error("fetchSupplierById Error:", err);
        return null;
    }
};

export const createSupplier = async (supplierData: any) => {
    const res = await createSupplierRepo(supplierData);
    return JSON.parse(JSON.stringify(res));
};

export const updateSupplier = async (supplierData: any) => {
    const res = await updateSupplierRepo(supplierData);
    return JSON.parse(JSON.stringify(res));
};

export const deleteSupplier = async (id: number) => {
    const res = await deleteSupplierRepo(id);
    return JSON.parse(JSON.stringify(res));
};

export const fetchYarnBySupplierId = async (
    supplierId: number,
    startDate: string,
    endDate: string,
    billType: string
) => {
    try {
        const supplier = await getSupplierById(supplierId);
        if (!supplier) return [];
        const supType = (supplier.Type || '').toLowerCase();
        if (supType === 'sizing') {
            const rows = await getSizingBySupplierIdRepo(supplierId, startDate || null, endDate || null, billType || null);
            const mapped = rows.map((r: any) => ({
                ...r,
                YarnId: r.SizingId,
                PaidAmount: r.ReceivedAmount || 0
            }));
            return JSON.parse(JSON.stringify(mapped));
        } else if (supType === 'purchase' || supType === 'purchases') {
            const rows = await getPurchaseBySupplierIdRepo(supplierId, startDate || null, endDate || null, billType || null);
            const mapped = rows.map((r: any) => ({
                ...r,
                YarnId: r.PurchaseId,
                PaidAmount: r.PaidAmount || 0
            }));
            return JSON.parse(JSON.stringify(mapped));
        } else {
            const rows = await getYarnBySupplierIdRepo(supplierId, startDate || null, endDate || null, billType || null);
            return JSON.parse(JSON.stringify(rows));
        }
    } catch (err) {
        console.error("fetchYarnBySupplierId Error:", err);
        return [];
    }
};

export const fetchPaymentBySupplierId = async (
    supplierId: number,
    startDate: string,
    endDate: string,
    billType: string
) => {
    try {
        const supplier = await getSupplierById(supplierId);
        if (!supplier) return [];
        const supType = (supplier.Type || '').toLowerCase();
        if (supType === 'sizing') {
            const rows = await getSizingPaymentsBySupplierIdRepo(supplierId, startDate || null, endDate || null, billType || null);
            return JSON.parse(JSON.stringify(rows));
        } else if (supType === 'purchase' || supType === 'purchases') {
            const rows = await getPurchasePaymentsBySupplierIdRepo(supplierId, startDate || null, endDate || null, billType || null);
            return JSON.parse(JSON.stringify(rows));
        } else {
            const rows = await getYarnPaymentsBySupplierIdRepo(supplierId, startDate || null, endDate || null, billType || null);
            return JSON.parse(JSON.stringify(rows));
        }
    } catch (err) {
        console.error("fetchPaymentBySupplierId Error:", err);
        return [];
    }
};

export const fetchUnpaidSupplierBills = async (
    supplierId: number,
    category?: 'purchases' | 'yarn' | 'sizing' | null,
    billType?: string | null
) => {
    try {
        const rows = await getUnpaidSupplierBills(Number(supplierId), category, billType);
        return JSON.parse(JSON.stringify(rows));
    } catch (err) {
        console.error("fetchUnpaidSupplierBills Error:", err);
        return [];
    }
};

export const processUnifiedSupplierLumpSumPayment = async (data: {
    supplierId: number;
    amount: number;
    paymentDate: string;
    paymentType: string;
    paymentTo: string;
    billType?: string | null;
    category?: 'purchases' | 'yarn' | 'sizing' | null;
    selectedBillIds?: number[];
    note?: string;
}) => {
    try {
        const res = await processUnifiedSupplierLumpSumPaymentRepo(data);
        return JSON.parse(JSON.stringify(res));
    } catch (err: any) {
        console.error("processUnifiedSupplierLumpSumPayment Error:", err);
        return { success: false, message: err?.message || "Failed to process supplier lump-sum payment" };
    }
};