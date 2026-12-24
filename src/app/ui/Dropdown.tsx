'use client'

import { useState, useRef, useEffect } from "react";

export type Option = {
    id?: number;
    label: string;
    value: string;
}
type DropdownProps = {
    options: Option[];
    selected: Option | null;
    onSelect: (option: Option) => void;
    onDelete?: (option: Option) => void | null;
    label?: string;
}
export default function Dropdown({ options, selected, onSelect, label, onDelete }: DropdownProps) {

    const [isOpen, setIsOpen] = useState<boolean>(false)
    const [query, setQuery] = useState<string>('')
    const dropdownRef = useRef<HTMLDivElement>(null)

    const filtered = options.filter(x => {
        if (x && x.label) {
            return x.label.toLowerCase().includes(query.toLowerCase())
        }
        return false
    })

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    });
    return (
        <div
            className="relative inline-block w-full text-left text-gray-600"
            ref={dropdownRef}>
            {label && <label className="block mb-1 text-sm font-medium">{label}</label>}

            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="w-full bg-timer-surface border border-timer-highlight
             rounded-md shadow-sm px-4 py-2 text-left cursor-pointer text-timer-text"
            >
                {selected ? selected.label : 'Select an option'}
            </button>

            {isOpen && (
                <div
                    className="absolute z-50 mt-1 w-full px-3.5 py-2.5 rounded-xl bg-timer-bg border
                border-timer-highlight text-timer-text shadow-lg transition-all "
                >
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full px-3 py-2 mb-1 border-b border-gray-200 outline-none
                     placeholder:text-timer-muted focus:ring-2 focus:ring-timer-accent/50"
                        placeholder="Search..."
                        autoFocus
                    />
                    <ul className="max-h-55 overflow-y-auto">
                        {filtered.length > 0 ? (
                            filtered.map((option) => (
                                <li
                                    key={option.value}
                                    onClick={() => {
                                        onSelect(option);
                                        setQuery('');
                                        setIsOpen(false);
                                    }}
                                    className="flex items-center justify-between gap-2 px-4 py-2 hover:bg-timer-highlight rounded-md"
                                >
                                    <span className="flex-1 truncate py-0.5 cursor-default select-none">
                                        {option.label}
                                    </span>
                                    {onDelete && (
                                         <span
                                        role="button"
                                        tabIndex={0}
                                        title={`Delete ${option.label}`}
                                        aria-label={`Delete ${option.label}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDelete(option);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                onDelete(option);
                                            }
                                        }}
                                        className="shrink-0 p-1.5 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-500/15 transition-colors cursor-pointer"
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="w-4 h-4"
                                            aria-hidden="true"
                                        >
                                            <path d="M3 6h18" />
                                            <path d="M8 6V4h8v2" />
                                            <path d="M19 6l-1 14H6L5 6" />
                                            <path d="M10 11v6" />
                                            <path d="M14 11v6" />
                                        </svg>
                                    </span>
                                    )}
                                   
                                </li>
                            ))
                        ) : (
                            <li className="px-4 py-2 text-gray-500">No results</li>
                        )}
                    </ul>
                </div>
            )}
        </div>
    );

}