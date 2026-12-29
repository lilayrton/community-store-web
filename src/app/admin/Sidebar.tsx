'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { logout } from '@/actions/auth';
import { ThemeToggle } from '@/components/theme-toggle';
import {
    LayoutDashboard,
    Store,
    MapPin,
    Tags,
    ShoppingBag,
    ClipboardList,
    Activity,
    CreditCard,
    Settings,
    Users,
    User,
    ChevronDown,
    LogOut,
    PackageOpen,
    Box,
    Sparkles,
    ExternalLink,
    FileSpreadsheet,
    Bell,
} from 'lucide-react';

interface NavItem {
    href: string;
    label: string;
    subtitle?: string;
    badge?: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
}

const storeItems: NavItem[] = [
    {
        href: '/admin/products/setup',
        label: 'Editor de Catálogo',
        subtitle: 'Armar catálogo',
        badge: 'Pro',
        icon: Sparkles,
        exact: true,
    },
    { href: '/admin/locations', label: 'Ubicaciones', icon: MapPin },
    { href: '/admin/products', label: 'Productos', icon: Box, exact: true },
    { href: '/admin/categories', label: 'Categorías', icon: Tags },
    { href: '/admin/inventory', label: 'Gestión Quintero', icon: PackageOpen },
];

const salesItems: NavItem[] = [
    { href: '/admin/orders', label: 'Pedidos', icon: ClipboardList, exact: true },
    {
        href: '/admin/orders/extraction',
        label: 'Extracción',
        subtitle: 'Listas por proveedor',
        badge: 'Nuevo',
        icon: FileSpreadsheet,
    },
    { href: '/admin/order-statuses', label: 'Estados', icon: Activity },
    { href: '/admin/payments', label: 'Pagos', icon: CreditCard },
];

const systemItems: NavItem[] = [
    { href: '/admin/notifications', label: 'Notificaciones', badge: 'Nuevo', icon: Bell },
    { href: '/admin/settings', label: 'Configuración', icon: Settings },
    { href: '/admin/users', label: 'Usuarios', icon: Users },
];

function isPathActive(pathname: string, item: NavItem) {
    if (item.exact) {
        return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function groupContainsPath(pathname: string, items: NavItem[]) {
    return items.some((item) => isPathActive(pathname, item));
}

export default function Sidebar() {
    const pathname = usePathname();

    const [openGroups, setOpenGroups] = useState({
        store: true,
        sales: true,
        system: false,
    });

    // Automatically expand whichever section owns the active route
    useEffect(() => {
        setOpenGroups((prev) => ({
            store: prev.store || groupContainsPath(pathname, storeItems),
            sales: prev.sales || groupContainsPath(pathname, salesItems),
            system: prev.system || groupContainsPath(pathname, systemItems),
        }));
    }, [pathname]);

    const toggleGroup = (key: 'store' | 'sales' | 'system') => {
        setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const isDashboardActive = pathname === '/admin';
    const isCustomersMapActive = pathname === '/admin/customers/map';
    const isCustomersActive =
        pathname === '/admin/customers' ||
        (pathname.startsWith('/admin/customers/') && !isCustomersMapActive);

    return (
        <aside className="flex h-screen w-72 flex-col border-r border-zinc-200/80 bg-white/90 text-zinc-700 backdrop-blur-xl transition-colors duration-300 dark:border-white/[0.07] dark:bg-[#0b0d14]/90 dark:text-zinc-300">
            {/* Brand Header */}
            <div className="flex items-center justify-between border-b border-zinc-200/70 px-5 py-5 dark:border-white/[0.06]">
                <Link href="/admin" className="group flex items-center gap-3">
                    <div className="relative flex h-9 w-9 items-center justify-center rounded-[10px] bg-zinc-950 text-white shadow-[0_2px_10px_-2px_rgba(0,0,0,0.45)] ring-1 ring-zinc-900/10 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_6px_16px_-4px_rgba(245,158,11,0.28)] dark:bg-[#12141c] dark:ring-white/12">
                        {/* Subtle top metallic sheen */}
                        <span className="pointer-events-none absolute inset-0 rounded-[10px] bg-gradient-to-b from-white/[0.12] via-transparent to-transparent" />
                        {/* Custom geometric "C" monogram + amber hub diamond */}
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            className="relative h-5 w-5"
                            aria-hidden="true"
                        >
                            {/* Outer architectural C bracket */}
                            <path
                                d="M16.5 6.75A6.5 6.5 0 1 0 16.5 17.25"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                            />
                            {/* Inner fine arc accent */}
                            <path
                                d="M14.2 9.4A3.4 3.4 0 1 0 14.2 14.6"
                                stroke="currentColor"
                                strokeOpacity="0.35"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                            />
                            {/* Warm amber diamond hub */}
                            <rect
                                x="14.75"
                                y="9.75"
                                width="4.5"
                                height="4.5"
                                rx="1"
                                transform="rotate(45 17 12)"
                                className="fill-amber-400 transition-transform duration-300 origin-[17px_12px] group-hover:scale-110"
                            />
                        </svg>
                    </div>
                    <div>
                        <span className="font-display block text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                            Comunitarias
                        </span>
                        <span className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                            <span>CABA</span>
                            <span className="h-1 w-1 rounded-full bg-amber-500" />
                            <span>Admin</span>
                        </span>
                    </div>
                </Link>

                <Link
                    href="/"
                    title="Abrir tienda pública"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200/80 text-zinc-500 transition-all duration-200 hover:border-indigo-500/30 hover:bg-indigo-50 hover:text-indigo-600 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:border-indigo-400/30 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
                >
                    <ExternalLink className="h-3.5 w-3.5" />
                </Link>
            </div>

            {/* Navigation */}
            <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-5">
                {/* Main Section */}
                <div className="space-y-1">
                    <p className="px-3 pb-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
                        General
                    </p>
                    <Link
                        href="/admin"
                        className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                            isDashboardActive
                                ? 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-700 shadow-xs dark:border-indigo-400/20 dark:bg-indigo-500/15 dark:text-indigo-300'
                                : 'border border-transparent text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
                        }`}
                    >
                        {isDashboardActive && (
                            <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-indigo-500 dark:bg-indigo-400" />
                        )}
                        <LayoutDashboard
                            className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                                isDashboardActive
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200'
                            }`}
                        />
                        <span>Dashboard</span>
                    </Link>

                    <Link
                        href="/admin/customers"
                        className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                            isCustomersActive
                                ? 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-700 shadow-xs dark:border-indigo-400/20 dark:bg-indigo-500/15 dark:text-indigo-300'
                                : 'border border-transparent text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
                        }`}
                    >
                        {isCustomersActive && (
                            <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-indigo-500 dark:bg-indigo-400" />
                        )}
                        <User
                            className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                                isCustomersActive
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200'
                            }`}
                        />
                        <span>Clientes</span>
                    </Link>

                    <Link
                        href="/admin/customers/map"
                        className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                            isCustomersMapActive
                                ? 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-700 shadow-xs dark:border-indigo-400/20 dark:bg-indigo-500/15 dark:text-indigo-300'
                                : 'border border-transparent text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
                        }`}
                    >
                        {isCustomersMapActive && (
                            <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-indigo-500 dark:bg-indigo-400" />
                        )}
                        <span className="flex items-center gap-3">
                            <MapPin
                                className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                                    isCustomersMapActive
                                        ? 'text-indigo-600 dark:text-indigo-400'
                                        : 'text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200'
                                }`}
                            />
                            <span>Mapa de Clientes</span>
                        </span>
                        <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                            Nuevo
                        </span>
                    </Link>
                </div>

                {/* Collapsible Groups */}
                <SidebarGroup
                    title="Tienda"
                    icon={Store}
                    items={storeItems}
                    isOpen={openGroups.store}
                    onToggle={() => toggleGroup('store')}
                    pathname={pathname}
                />

                <SidebarGroup
                    title="Ventas"
                    icon={ShoppingBag}
                    items={salesItems}
                    isOpen={openGroups.sales}
                    onToggle={() => toggleGroup('sales')}
                    pathname={pathname}
                />

                <SidebarGroup
                    title="Sistema"
                    icon={Settings}
                    items={systemItems}
                    isOpen={openGroups.system}
                    onToggle={() => toggleGroup('system')}
                    pathname={pathname}
                />
            </nav>

            {/* Footer Controls */}
            <div className="space-y-2 border-t border-zinc-200/70 p-3.5 dark:border-white/[0.06]">
                <ThemeToggle />
                <button
                    type="button"
                    onClick={async () => {
                        await logout().then(() => {
                            window.location.href = '/login';
                        });
                    }}
                    className="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-500 transition-all duration-200 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                >
                    <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                    <span>Cerrar Sesión</span>
                </button>
            </div>
        </aside>
    );
}

interface SidebarGroupProps {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    items: NavItem[];
    isOpen: boolean;
    onToggle: () => void;
    pathname: string;
}

function SidebarGroup({ title, icon: GroupIcon, items, isOpen, onToggle, pathname }: SidebarGroupProps) {
    const hasActive = groupContainsPath(pathname, items);

    return (
        <div>
            <button
                type="button"
                onClick={onToggle}
                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors duration-200 ${
                    hasActive
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300'
                }`}
            >
                <span className="flex items-center gap-2 font-mono text-[10px] tracking-widest">
                    <GroupIcon className="h-3.5 w-3.5" />
                    {title}
                </span>
                <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
            >
                <div className="overflow-hidden">
                    <div className="mt-1 space-y-0.5 pl-1">
                        {items.map((item) => {
                            const Icon = item.icon;
                            const active = isPathActive(pathname, item);

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`group relative flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                                        active
                                            ? 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-700 shadow-xs dark:border-indigo-400/20 dark:bg-indigo-500/15 dark:text-indigo-300'
                                            : 'border border-transparent text-zinc-600 hover:translate-x-0.5 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
                                    }`}
                                >
                                    {active && (
                                        <span className="absolute left-0 top-1/2 h-4 w-1 -translate-y-1/2 rounded-r-full bg-indigo-500 dark:bg-indigo-400" />
                                    )}
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <Icon
                                            className={`h-4 w-4 shrink-0 transition-colors ${
                                                active
                                                    ? 'text-indigo-600 dark:text-indigo-400'
                                                    : 'text-zinc-400 group-hover:text-zinc-700 dark:text-zinc-500 dark:group-hover:text-zinc-200'
                                            }`}
                                        />
                                        <span className="truncate">
                                            <span className="block truncate">{item.label}</span>
                                            {item.subtitle && (
                                                <span className="block text-[10px] font-normal text-zinc-400 dark:text-zinc-500 -mt-0.5">
                                                    {item.subtitle}
                                                </span>
                                            )}
                                        </span>
                                    </span>

                                    {item.badge && (
                                        <span className="ml-2 shrink-0 rounded-md bg-gradient-to-r from-indigo-500/15 to-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-600 ring-1 ring-inset ring-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-400/25">
                                            {item.badge}
                                        </span>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
