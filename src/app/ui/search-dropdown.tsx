'use client'
import { Input } from '@/app/ui/common/input';
import Link from 'next/link';
import { useEffect, useRef, useState, useMemo, memo } from 'react';
import { UserCircleIcon, XMarkIcon } from '@heroicons/react/24/outline';

export interface DropdownItem {
    id: string | number;
    label: string;
}

interface SearchDropdownProps {
    items: DropdownItem[];
    onSelect: (item: DropdownItem | null) => void;
    label?: string;
    placeholder?: string;
    /** Optional "+ create" link shown beside the input */
    createLink?: string;
    /** Optional controlled value — syncs the displayed text from outside */
    value?: string;
    hideLabel?: boolean;
    showUserIcon?: boolean;
    className?: string;
    disabled?: boolean;
}

function SearchDropdown({
    items,
    onSelect,
    label = 'Choose an option',
    placeholder = 'Search...',
    createLink,
    value,
    hideLabel = false,
    showUserIcon = true,
    className,
    disabled = false,
}: SearchDropdownProps) {
    const [search, setSearch] = useState(value ?? '');
    const [showDropdown, setShowDropdown] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
    const ref = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);

    // Keep internal text in sync when the parent changes `value`
    useEffect(() => {
        if (value !== undefined) setSearch(value ?? '');
    }, [value]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filtered = useMemo(() => {
        return items.filter(item =>
            item.label.toLowerCase().includes(search.toLowerCase())
        );
    }, [items, search]);

    const remainingFiltered = useMemo(() => {
        if (!search) return [];
        const query = search.toLowerCase();
        return items.filter(item =>
            !item.label.toLowerCase().includes(query)
        );
    }, [items, search]);

    // Reset highlight when filtered list changes or dropdown opens
    useEffect(() => {
        if (showDropdown && filtered.length > 0) {
            setHighlightedIndex(0);
        } else {
            setHighlightedIndex(-1);
        }
    }, [search, showDropdown, filtered.length]);

    // Scroll highlighted item into view when navigating with arrow keys
    useEffect(() => {
        if (!showDropdown || highlightedIndex < 0 || !listRef.current) return;
        const activeEl = listRef.current.children[highlightedIndex] as HTMLElement | undefined;
        if (activeEl) {
            activeEl.scrollIntoView({ block: 'nearest' });
        }
    }, [highlightedIndex, showDropdown]);

    const handleSelectItem = (item: DropdownItem) => {
        onSelect(item);
        setSearch(item.label);
        setShowDropdown(false);
        setHighlightedIndex(-1);
        // Keep focus on the input after selection
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleClear = () => {
        setSearch('');
        onSelect(null);
        setHighlightedIndex(-1);
        setShowDropdown(true);
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!showDropdown) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setShowDropdown(true);
            }
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (filtered.length > 0) {
                setHighlightedIndex((prev) => (prev + 1) % filtered.length);
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (filtered.length > 0) {
                setHighlightedIndex((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
            }
        } else if (e.key === 'Enter') {
            if (filtered.length > 0) {
                e.preventDefault();
                const idx = highlightedIndex >= 0 && highlightedIndex < filtered.length ? highlightedIndex : 0;
                handleSelectItem(filtered[idx]);
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            setShowDropdown(false);
        }
    };

    return (
        <div className={`${className || (hideLabel ? "" : "")}`} >
            {!hideLabel && (
                <label htmlFor="searchDropdownInput" className="mb-2 block text-sm font-medium">
                    {label}
                </label>
            )}
            <div className="flex mr-3">
                <div className={`relative flex-1 ${createLink ? 'mr-3' : ''}`} ref={ref}>
                    {showUserIcon && (
                        <UserCircleIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-gray-500 z-10" />
                    )}
                    <Input
                        ref={inputRef}
                        id="searchDropdownInput"
                        type="text"
                        autoComplete="off"
                        disabled={disabled}
                        placeholder={placeholder}
                        value={search}
                        onChange={(e) => {
                            if (disabled) return;
                            setSearch(e.target.value);
                            setShowDropdown(true);
                            if (!e.target.value) onSelect(null);
                        }}
                        onFocus={() => { if (!disabled) setShowDropdown(true); }}
                        onKeyDown={handleKeyDown}
                        className={`peer block w-full rounded-md border border-gray-200 py-2 ${showUserIcon ? 'pl-10' : 'pl-3'} pr-8 text-sm outline-2 placeholder:text-gray-500 h-10 ${disabled ? 'bg-gray-100 cursor-not-allowed text-gray-500' : 'bg-white cursor-pointer'}`}
                    />
                    {search.length > 0 && !disabled && (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleClear}
                            aria-label="Clear selection"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                        >
                            <XMarkIcon className="h-4 w-4" />
                        </button>
                    )}
                    {showDropdown && (
                        <ul
                            ref={listRef}
                            className="absolute z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border border-gray-400 shadow-lg text-sm bg-white"
                        >
                            {filtered.map((item, index) => (
                                <li
                                    key={item.id}
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        handleSelectItem(item);
                                    }}
                                    onMouseEnter={() => setHighlightedIndex(index)}
                                    className={`cursor-pointer px-4 py-2 ${index === highlightedIndex
                                        ? 'bg-blue-100 text-blue-900 font-semibold'
                                        : 'bg-white hover:bg-blue-50'
                                        }`}
                                >
                                    {item.label}
                                </li>
                            ))}
                            {filtered.length === 0 && (
                                <li className="px-4 py-2 text-gray-400">No results found</li>
                            )}
                            {search.length > 0 && remainingFiltered.length > 0 && (
                                remainingFiltered.map((item, index) => (
                                    <li
                                        key={item.id}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleSelectItem(item);
                                        }}
                                        onMouseEnter={() => setHighlightedIndex(-1)}
                                        className={`cursor-pointer px-4 py-2 bg-white hover:bg-blue-50 ${index === 0 ? 'border-t border-gray-300' : ''}`}
                                    >
                                        {item.label}
                                    </li>
                                ))
                            )}
                        </ul>
                    )}
                </div>

                {createLink && (
                    <Link
                        href={createLink}
                        className="flex h-10 items-center rounded-lg bg-blue-400 px-4 text-2xl font-medium text-white"
                    >
                        +
                    </Link>
                )}
            </div>
        </div>
    );
}

export default memo(SearchDropdown);
