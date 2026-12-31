'use client';

import { useEffect, useState } from 'react';
import {
  UserGroupIcon,
  HomeIcon,
  DocumentDuplicateIcon,
  CurrencyRupeeIcon,
  CubeIcon,
  NumberedListIcon,
  BuildingStorefrontIcon,
  BanknotesIcon,
  MapIcon,
  AdjustmentsVerticalIcon,
  UserPlusIcon,
  ShoppingBagIcon,
  DocumentTextIcon,
  ArrowPathRoundedSquareIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  WrenchScrewdriverIcon,
  FolderIcon
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const primaryLinks = [
  { name: 'Home', href: '/admin', icon: HomeIcon },
  { name: 'Invoices', href: '/admin/invoices', icon: DocumentDuplicateIcon },
  { name: 'Warp', href: '/admin/warp', icon: MapIcon },
  { name: 'Folding', href: '/admin/folding', icon: AdjustmentsVerticalIcon },
  { name: 'Loom Wages', href: '/admin/loom-wages', icon: BanknotesIcon },
];

const linkGroups = [
  {
    key: 'parties',
    name: 'Parties & Ledgers',
    icon: UserGroupIcon,
    items: [
      { name: 'Customers', href: '/admin/customers', icon: UserGroupIcon },
      { name: 'Suppliers', href: '/admin/suppliers', icon: BuildingStorefrontIcon },
      { name: 'Twisting', href: '/admin/twisting', icon: ArrowPathRoundedSquareIcon },
    ],
  },
  {
    key: 'production',
    name: 'Production & Stock',
    icon: WrenchScrewdriverIcon,
    items: [
      { name: 'Yarns', href: '/admin/yarns', icon: NumberedListIcon },
      { name: 'Babbin', href: '/admin/babbin', icon: ArrowPathRoundedSquareIcon },
      { name: 'Beem', href: '/admin/beem', icon: MapIcon },
      { name: 'Sizing', href: '/admin/sizing', icon: AdjustmentsVerticalIcon },
      { name: 'Job Works', href: '/admin/jobworks', icon: UserGroupIcon },
      { name: 'Products', href: '/admin/products', icon: CubeIcon },
      { name: 'Design Sheets', href: '/admin/design-sheets', icon: DocumentTextIcon },
    ],
  },
  {
    key: 'accounts',
    name: 'Accounts & Finance',
    icon: FolderIcon,
    items: [
      { name: 'Purchases', href: '/admin/purchases', icon: ShoppingBagIcon },
      { name: 'Payments', href: '/admin/payments', icon: BanknotesIcon },
      { name: 'Expenses', href: '/admin/expenses', icon: CurrencyRupeeIcon },
      { name: 'Investments', href: '/admin/investments', icon: BanknotesIcon },
    ],
  },
];

export default function NavLinks({ onItemClick }: { onItemClick?: () => void }) {
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const cookieValue = document.cookie
        .split('; ')
        .find(row => row.startsWith('token='))
        ?.split('=')[1];
      if (cookieValue) {
        try {
          const payloadBase64 = cookieValue.split('.')[1];
          const decodedPayload = JSON.parse(atob(payloadBase64));
          const userRole = decodedPayload.role || decodedPayload.userType;
          setIsAdmin(userRole === 'admin');
        } catch (e) {
          setIsAdmin(false);
        }
      }
    }
  }, []);

  const isLinkActive = (href: string) =>
    href === '/admin'
      ? pathname === '/admin'
      : pathname === href || pathname.startsWith(`${href}/`);

  // Automatically keep the group containing the active route expanded
  useEffect(() => {
    const activeGroup = linkGroups.find(g => g.items.some(item => isLinkActive(item.href)));
    if (activeGroup) {
      setOpenGroups(prev => ({ ...prev, [activeGroup.key]: true }));
    }
  }, [pathname]);

  const toggleGroup = (key: string) => {
    setOpenGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const renderLink = (link: { name: string; href: string; icon: any }) => {
    const LinkIcon = link.icon;
    const isActive = isLinkActive(link.href);
    return (
      <Link
        key={link.name}
        href={link.href}
        onClick={onItemClick}
        className={clsx(
          'flex h-11 shrink-0 items-center justify-start gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-all duration-150',
          {
            'bg-slate-900 text-white shadow-md font-bold': isActive,
            'bg-white text-slate-900 border border-slate-200/80 hover:bg-slate-100 hover:text-black': !isActive,
          },
        )}
      >
        <LinkIcon className="h-5 w-5 shrink-0" />
        <p
          className={clsx('whitespace-nowrap text-sm font-semibold', {
            'text-white': isActive,
            'text-slate-900': !isActive,
          })}
        >
          {link.name}
        </p>
      </Link>
    );
  };

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {/* Daily Quick Access */}
      {primaryLinks.map(link => renderLink(link))}

      {/* Collapsible Submenus */}
      {linkGroups.map((group) => {
        const GroupIcon = group.icon;
        const hasActiveChild = group.items.some(item => isLinkActive(item.href));
        const isOpen = !!openGroups[group.key];

        return (
          <div key={group.key} className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              className={clsx(
                'flex h-11 w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer border',
                hasActiveChild && !isOpen
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md font-bold'
                  : 'bg-white text-slate-900 border-slate-200/80 hover:bg-slate-100 hover:text-black'
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <GroupIcon className="h-5 w-5 shrink-0" />
                <span className="truncate text-sm font-semibold">{group.name}</span>
              </span>
              {isOpen ? (
                <ChevronDownIcon className={clsx('h-4 w-4 shrink-0', hasActiveChild && !isOpen ? 'text-white' : 'text-slate-500')} />
              ) : (
                <ChevronRightIcon className={clsx('h-4 w-4 shrink-0', hasActiveChild && !isOpen ? 'text-white' : 'text-slate-500')} />
              )}
            </button>

            {isOpen && (
              <div className="flex flex-col gap-1.5 pl-3 ml-2 border-l-2 border-slate-200">
                {group.items.map(item => renderLink(item))}
              </div>
            )}
          </div>
        );
      })}

      {/* Admin Link */}
      {isAdmin && renderLink({ name: 'Register User', href: '/admin/register', icon: UserPlusIcon })}
    </div>
  );
}
