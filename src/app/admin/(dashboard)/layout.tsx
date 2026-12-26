'use client';

import Sidebar from '../Sidebar';
import { useState, useEffect } from 'react';
import { Menu, X, Store } from 'lucide-react';
import { usePathname } from 'next/navigation';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const pathname = usePathname();

    // Close sidebar on path change (mobile)
    useEffect(() => {
        setSidebarOpen(false);
    }, [pathname]);

    // Prevent body scroll when sidebar is open on mobile
    useEffect(() => {
        if (sidebarOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [sidebarOpen]);

    return (
        <div className="flex min-h-screen flex-col md:flex-row admin-bg-mesh">
            {/* Mobile Top Bar */}
            <div className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200/80 bg-white/85 px-4 py-3.5 backdrop-blur-xl md:hidden dark:border-white/[0.07] dark:bg-[#0b0d14]/85">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-600 text-white shadow-md shadow-indigo-500/25">
                        <Store className="h-4 w-4" />
                    </div>
                    <span className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                        ComunitariasCaba
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    aria-label="Abrir menú"
                    className="rounded-lg border border-zinc-200/80 p-2 text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                >
                    {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
            </div>

            {/* Mobile Overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar Wrapper */}
            <div
                className={`fixed inset-y-0 left-0 z-50 h-screen transform transition-transform duration-300 ease-out md:sticky md:top-0 md:translate-x-0 ${
                    sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
                }`}
            >
                <Sidebar />
            </div>

            {/* Main Content */}
            <main className="flex-1 overflow-x-hidden pt-2 md:pt-0">
                {children}
            </main>
        </div>
    );
}
