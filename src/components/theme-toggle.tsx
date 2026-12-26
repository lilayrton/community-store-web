"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
    const { resolvedTheme, setTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);

    React.useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return (
            <div className="h-9 w-full rounded-xl bg-zinc-100 dark:bg-white/[0.04] animate-pulse" />
        );
    }

    const isDark = resolvedTheme === "dark";

    return (
        <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="group flex w-full items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-100/70 px-3 py-2 text-xs font-medium text-zinc-700 transition-all duration-200 hover:border-indigo-500/30 hover:bg-white dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-indigo-400/30 dark:hover:bg-white/[0.06] dark:hover:text-white"
        >
            <span className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-amber-500 shadow-xs transition-transform duration-300 group-hover:rotate-12 dark:bg-indigo-500/15 dark:text-indigo-400">
                    {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                </span>
                <span>{isDark ? "Modo Oscuro" : "Modo Claro"}</span>
            </span>

            <span
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-300 ${
                    isDark ? "bg-indigo-500/30" : "bg-zinc-300/80"
                }`}
            >
                <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-300 ${
                        isDark ? "translate-x-4.5 bg-indigo-400" : "translate-x-1"
                    }`}
                />
            </span>
        </button>
    );
}
