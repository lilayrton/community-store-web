"use client";

import { useState, useEffect, useRef } from "react";
import { MapPin, Search, Loader2, CheckCircle2, X } from "lucide-react";
import { searchAddresses, AddressSuggestion } from "@/actions/admin/geocode-actions";

interface AddressAutocompleteProps {
    initialQuery?: string;
    placeholder?: string;
    onSelect: (suggestion: AddressSuggestion) => void;
    autoSearchOnMount?: boolean;
}

export default function AddressAutocomplete({
    initialQuery = "",
    placeholder = "Ej. Baez 356 o Av. Corrientes 1234...",
    onSelect,
    autoSearchOnMount = false,
}: AddressAutocompleteProps) {
    const [query, setQuery] = useState(initialQuery);
    const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setQuery(initialQuery);
        if (autoSearchOnMount && initialQuery.trim().length >= 3) {
            runSearch(initialQuery);
        } else {
            setSuggestions([]);
            setHasSearched(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialQuery]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const runSearch = async (value: string) => {
        const trimmed = value.trim();
        if (trimmed.length < 3) {
            setSuggestions([]);
            setHasSearched(false);
            return;
        }
        setLoading(true);
        try {
            const results = await searchAddresses(trimmed);
            setSuggestions(results);
            setHasSearched(true);
            setIsOpen(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            if (query.trim().length >= 3) {
                runSearch(query);
            } else {
                setSuggestions([]);
                setHasSearched(false);
            }
        }, 350);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query]);

    const handlePick = (item: AddressSuggestion) => {
        setQuery(item.formattedAddress);
        setIsOpen(false);
        onSelect(item);
    };

    return (
        <div ref={containerRef} className="relative w-full">
            <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                    type="text"
                    value={query}
                    onFocus={() => {
                        if (suggestions.length > 0) setIsOpen(true);
                    }}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder}
                    className="w-full rounded-xl border border-zinc-200/80 bg-white pl-10 pr-9 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
                {loading ? (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-indigo-500" />
                ) : query ? (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery("");
                            setSuggestions([]);
                            setHasSearched(false);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                ) : null}
            </div>

            {isOpen && (suggestions.length > 0 || (hasSearched && !loading)) && (
                <div className="absolute left-0 right-0 z-50 mt-2 max-h-72 overflow-y-auto rounded-xl border border-zinc-200/90 bg-white/95 p-1.5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#121521]/95">
                    {suggestions.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                            No se encontraron coincidencias en USIG. Probá escribir calle y altura (ej.{" "}
                            <span className="font-mono">Baez 356</span>).
                        </div>
                    ) : (
                        suggestions.map((item, idx) => (
                            <button
                                key={`${item.formattedAddress}-${idx}`}
                                type="button"
                                onClick={() => handlePick(item)}
                                className="group flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-500/15"
                            >
                                <div className="flex items-start gap-2.5 min-w-0">
                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-zinc-900 group-hover:text-indigo-700 dark:text-zinc-100 dark:group-hover:text-indigo-200">
                                            {item.formattedAddress}
                                        </p>
                                        <p className="font-mono text-[10px] text-zinc-400 mt-0.5">
                                            {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                        item.isCaba
                                            ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
                                            : "bg-zinc-500/10 text-zinc-500 dark:text-zinc-400"
                                    }`}
                                >
                                    {item.isCaba ? "CABA" : item.partido || item.locality}
                                </span>
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
