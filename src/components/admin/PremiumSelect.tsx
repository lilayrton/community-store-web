"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";

export interface SelectOption {
    value: string;
    label: string;
    badge?: string;
    dotClassName?: string;
    sublabel?: string;
}

interface PremiumSelectProps {
    value: string;
    onChange: (value: string) => void;
    options: SelectOption[];
    placeholder?: string;
    disabled?: boolean;
    className?: string;
    buttonClassName?: string;
    size?: "sm" | "md";
    fullWidth?: boolean;
}

export default function PremiumSelect({
    value,
    onChange,
    options,
    placeholder = "Seleccionar...",
    disabled = false,
    className = "",
    buttonClassName = "",
    size = "md",
    fullWidth = false,
}: PremiumSelectProps) {
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState<{
        top: number;
        left: number;
        width: number;
        openUp: boolean;
    } | null>(null);

    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const selected = options.find((o) => o.value === value);

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const estimatedHeight = Math.min(options.length * 42 + 12, 272);
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUp = spaceBelow < estimatedHeight + 16 && rect.top > estimatedHeight;

        setCoords({
            top: openUp ? rect.top - 6 : rect.bottom + 6,
            left: rect.left,
            width: Math.max(rect.width, 180),
            openUp,
        });
    }, [options.length]);

    const toggleOpen = () => {
        if (disabled) return;
        if (!open) {
            updatePosition();
            setOpen(true);
        } else {
            setOpen(false);
        }
    };

    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                triggerRef.current?.contains(target) ||
                menuRef.current?.contains(target)
            ) {
                return;
            }
            setOpen(false);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };

        const handleScrollOrResize = () => {
            updatePosition();
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        window.addEventListener("scroll", handleScrollOrResize, true);
        window.addEventListener("resize", handleScrollOrResize);

        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("scroll", handleScrollOrResize, true);
            window.removeEventListener("resize", handleScrollOrResize);
        };
    }, [open, updatePosition]);

    const sizeClasses =
        size === "sm"
            ? "px-3 py-1.5 text-xs gap-2 rounded-xl"
            : "px-3.5 py-2 text-sm gap-2.5 rounded-xl";

    return (
        <div className={`relative ${fullWidth ? "w-full" : "inline-block"} ${className}`}>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                onClick={toggleOpen}
                aria-haspopup="listbox"
                aria-expanded={open}
                className={`${
                    fullWidth ? "w-full" : "min-w-[160px]"
                } inline-flex items-center justify-between border font-semibold transition-all duration-150 outline-none select-none touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${
                    open
                        ? "border-indigo-500 ring-2 ring-indigo-500/20 bg-white dark:bg-[#151826] text-zinc-900 dark:text-white shadow-sm"
                        : "border-zinc-200/90 dark:border-white/[0.1] bg-white/95 dark:bg-white/[0.04] hover:border-indigo-400/60 dark:hover:border-indigo-400/40 hover:bg-white dark:hover:bg-white/[0.06] text-zinc-900 dark:text-zinc-100 shadow-2xs"
                } ${buttonClassName}`}
            >
                <span className="flex items-center gap-2 min-w-0 truncate">
                    {selected?.dotClassName && (
                        <span
                            className={`h-2 w-2 rounded-full shrink-0 ${selected.dotClassName}`}
                        />
                    )}
                    <span className="truncate">
                        {selected ? selected.label : placeholder}
                    </span>
                    {selected?.badge && (
                        <span className="rounded-md bg-indigo-500/10 dark:bg-indigo-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
                            {selected.badge}
                        </span>
                    )}
                </span>
                <ChevronDown
                    className={`w-4 h-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                        open ? "rotate-180 text-indigo-500 dark:text-indigo-400" : ""
                    }`}
                />
            </button>

            {open &&
                coords &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="listbox"
                        style={{
                            position: "fixed",
                            top: coords.top,
                            left: Math.min(coords.left, window.innerWidth - coords.width - 12),
                            width: coords.width,
                            transform: coords.openUp ? "translateY(-100%)" : undefined,
                        }}
                        className="z-[130] rounded-2xl border border-zinc-200/90 dark:border-white/[0.12] bg-white/95 dark:bg-[#131624]/95 backdrop-blur-xl shadow-2xl shadow-zinc-950/20 dark:shadow-black/60 p-1.5 max-h-64 overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
                    >
                        {options.length === 0 ? (
                            <div className="px-3 py-2.5 text-xs text-zinc-400 text-center">
                                Sin opciones
                            </div>
                        ) : (
                            options.map((opt) => {
                                const isSelected = opt.value === value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => {
                                            onChange(opt.value);
                                            setOpen(false);
                                        }}
                                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm transition-colors touch-manipulation ${
                                            isSelected
                                                ? "bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 font-bold"
                                                : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-white/[0.06] font-medium"
                                        }`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            {opt.dotClassName && (
                                                <span
                                                    className={`h-2 w-2 rounded-full shrink-0 ${opt.dotClassName}`}
                                                />
                                            )}
                                            <span className="truncate">{opt.label}</span>
                                            {opt.badge && (
                                                <span className="rounded-md bg-zinc-100 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-300 shrink-0">
                                                    {opt.badge}
                                                </span>
                                            )}
                                        </span>
                                        {isSelected && (
                                            <Check className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                                        )}
                                    </button>
                                );
                            })
                        )}
                    </div>,
                    document.body
                )}
        </div>
    );
}
