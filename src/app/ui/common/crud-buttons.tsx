'use client';

import clsx from 'clsx';
import { EyeIcon, PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { ActionButton, ActionLink } from './action-button';

export function CreateButton({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <ActionLink
      href={href}
      title={label}
      className={clsx(
        'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-3 sm:px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 no-print',
        className,
      )}
    >
      <span className="md:inline">{label}</span>
      <PlusIcon className="h-5 w-5 shrink-0" />
    </ActionLink>
  );
}

export function EditIconButton({
  href,
  title = 'Edit',
  className,
}: {
  href: string;
  title?: string;
  className?: string;
}) {
  return (
    <ActionLink
      href={href}
      title={title}
      className={clsx(
        'inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200',
        className,
      )}
    >
      <PencilIcon className="h-4 w-4 sm:h-5 sm:w-5" />
    </ActionLink>
  );
}

export function ViewIconButton({
  href,
  title = 'View',
  className,
}: {
  href: string;
  title?: string;
  className?: string;
}) {
  return (
    <ActionLink
      href={href}
      title={title}
      className={clsx(
        'inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900',
        className,
      )}
    >
      <EyeIcon className="h-4 w-4 sm:h-5 sm:w-5" />
    </ActionLink>
  );
}

export function DeleteIconButton({
  onDelete,
  confirmMessage = 'Are you sure you want to delete this item?',
  title = 'Delete',
  className,
}: {
  onDelete: () => Promise<any> | void;
  confirmMessage?: string;
  title?: string;
  className?: string;
}) {
  const handleClick = async () => {
    if (confirmMessage && !confirm(confirmMessage)) return;
    await onDelete();
  };

  return (
    <ActionButton
      onClick={handleClick}
      title={title}
      className={clsx(
        'inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 hover:border-red-200 cursor-pointer',
        className,
      )}
    >
      <span className="sr-only">{title}</span>
      <TrashIcon className="h-4 w-4 sm:h-5 sm:w-5" />
    </ActionButton>
  );
}
