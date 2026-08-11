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
    label?: string;
}
export default function Dropdown({ options, selected, onSelect, label }: DropdownProps) {

    const [isOpen, setIsOpen] = useState<Boolean>(false)
    const [query, setQuery] = useState<string>('')
    const dropdownRef = useRef<HTMLDivElement>(null)

    const filtered = options.filter(x =>
        x.label.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 5)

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
                onClick={() => setIsOpen(prev => !prev)}
                className="w-full bg-timer-surface border border-timer-highlight
                 rounded-md shadow-sm px-4 py-2 text-left cursor-pointer text-timer-text"
            >
                {selected ? selected.label : 'Select an option'}
            </button>

            {isOpen && (
                <div
                    className="w-full px-3.5 py-2.5 rounded-xl bg-timer-bg border 
                                    border-timer-highlight text-timer-text placeholder:text-timer-muted 
                                    focus:outline-none focus:ring-2 focus:ring-timer-accent/50 transition-all">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full px-3 py-2 border-b border-gray-200 outline-none"
                        placeholder="Search..."
                        autoFocus
                    />
                    <ul className="max-h-60 overflow-auto">
                        {filtered.length > 0 ? (
                            filtered.map((option) => (
                                <li
                                    key={option.value}
                                    onClick={() => {
                                        onSelect(option);
                                        setQuery('');
                                        setIsOpen(false);
                                    }}
                                    className="px-4 py-2 hover:bg-timer-highlight cursor-pointer"
                                >
                                    {option.label}
                                </li>
                            ))
                        ) : (
                            <li className="px-4 py-2 text-gray-500">No results</li>
                        )}
                    </ul>
                </div>
            )}
        </div>
    )

}