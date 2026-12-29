"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import PageHeader from "@/components/admin/PageHeader";
import {
    Search,
    X,
    PhoneOff,
    Phone,
    MapPin,
    AlertTriangle,
    Users,
    Store,
    Pencil,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    ArrowUpDown,
} from "lucide-react";

export interface CustomerListItem {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    formattedAddress: string | null;
    lat: number | null;
    lng: number | null;
    assignedStore: string;
    isActive: boolean;
    createdAt: string;
    ordersCount: number;
    lastOrderAt: string | null;
}

type FilterTab = "all" | "malabia" | "alsina" | "sinclair" | "pendiente" | "no_phone" | "inactive_30";
type SortMode = "name" | "inactive_desc" | "recent_desc";

function getDaysSince(isoDate: string | null): number | null {
    if (!isoDate) return null;
    const diffMs = Date.now() - new Date(isoDate).getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

function formatInactivityLabel(days: number | null): string {
    if (days === null) return "Sin pedidos";
    if (days === 0) return "Hoy";
    if (days === 1) return "Hace 1 día";
    if (days < 30) return `Hace ${days} días`;
    const months = Math.floor(days / 30);
    if (months === 1) return "Hace 1 mes";
    if (months < 12) return `Hace ${months} meses`;
    const years = Math.floor(months / 12);
    return years === 1 ? "Hace +1 año" : `Hace +${years} años`;
}

function getInactivityBadgeClass(days: number | null): { pill: string; dot: string } {
    if (days === null) {
        return {
            pill: "bg-zinc-500/10 text-zinc-500 ring-zinc-500/20 dark:text-zinc-400",
            dot: "bg-zinc-400",
        };
    }
    if (days <= 14) {
        return {
            pill: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
            dot: "bg-emerald-500",
        };
    }
    if (days <= 45) {
        return {
            pill: "bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300",
            dot: "bg-amber-500",
        };
    }
    return {
        pill: "bg-rose-500/10 text-rose-700 ring-rose-500/25 dark:text-rose-300",
        dot: "bg-rose-500",
    };
}

interface CustomersClientProps {
    customers: CustomerListItem[];
}

const PAGE_SIZE = 40;

export default function CustomersClient({ customers }: CustomersClientProps) {
    const [search, setSearch] = useState("");
    const [activeTab, setActiveTab] = useState<FilterTab>("all");
    const [sortMode, setSortMode] = useState<SortMode>("name");
    const [currentPage, setCurrentPage] = useState(1);

    // Reset to page 1 whenever search, filter tab, or sort changes
    useEffect(() => {
        setCurrentPage(1);
    }, [search, activeTab, sortMode]);

    const counts = useMemo(() => {
        let malabia = 0;
        let alsina = 0;
        let sinclair = 0;
        let pendiente = 0;
        let noPhone = 0;
        let geocoded = 0;
        let inactive30 = 0;

        for (const c of customers) {
            if (c.assignedStore === "malabia") malabia++;
            else if (c.assignedStore === "alsina") alsina++;
            else if (c.assignedStore === "sinclair") sinclair++;
            else pendiente++;

            if (!c.phone || !c.phone.trim()) noPhone++;
            if (c.lat !== null && c.lng !== null) geocoded++;

            const days = getDaysSince(c.lastOrderAt);
            if (days !== null && days >= 30) inactive30++;
        }

        return { malabia, alsina, sinclair, pendiente, noPhone, geocoded, inactive30 };
    }, [customers]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = customers.filter((c) => {
            if (activeTab === "malabia" && c.assignedStore !== "malabia") return false;
            if (activeTab === "alsina" && c.assignedStore !== "alsina") return false;
            if (activeTab === "sinclair" && c.assignedStore !== "sinclair") return false;
            if (
                activeTab === "pendiente" &&
                c.assignedStore !== "pendiente" &&
                c.assignedStore !== "sinclair"
            ) {
                return false;
            }
            if (activeTab === "no_phone" && c.phone && c.phone.trim().length > 0) return false;
            if (activeTab === "inactive_30") {
                const days = getDaysSince(c.lastOrderAt);
                if (days === null || days < 30) return false;
            }

            if (!q) return true;
            return (
                c.name.toLowerCase().includes(q) ||
                (c.email || "").toLowerCase().includes(q) ||
                (c.phone || "").toLowerCase().includes(q) ||
                (c.formattedAddress || c.address || "").toLowerCase().includes(q)
            );
        });

        if (sortMode === "inactive_desc") {
            return [...list].sort((a, b) => {
                if (!a.lastOrderAt && !b.lastOrderAt) return a.name.localeCompare(b.name);
                if (!a.lastOrderAt) return 1;
                if (!b.lastOrderAt) return -1;
                return new Date(a.lastOrderAt).getTime() - new Date(b.lastOrderAt).getTime();
            });
        }
        if (sortMode === "recent_desc") {
            return [...list].sort((a, b) => {
                if (!a.lastOrderAt && !b.lastOrderAt) return a.name.localeCompare(b.name);
                if (!a.lastOrderAt) return 1;
                if (!b.lastOrderAt) return -1;
                return new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime();
            });
        }

        return list;
    }, [customers, search, activeTab, sortMode]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPages);
    const rangeStart = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
    const rangeEnd = Math.min(safePage * PAGE_SIZE, filtered.length);

    const paginatedCustomers = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE;
        return filtered.slice(start, start + PAGE_SIZE);
    }, [filtered, safePage]);

    const goToPage = (page: number) => {
        setCurrentPage(Math.max(1, Math.min(totalPages, page)));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const getStoreBadge = (store: string) => {
        if (store === "malabia") {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-500/20 dark:text-violet-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                    Malabia
                </span>
            );
        }
        if (store === "alsina") {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-xs font-semibold text-orange-700 ring-1 ring-inset ring-orange-500/20 dark:text-orange-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                    Alsina
                </span>
            );
        }
        if (store === "sinclair") {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-500/30 dark:text-amber-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Sinclair (revisar)
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-500/10 px-2.5 py-0.5 text-xs font-semibold text-zinc-600 ring-1 ring-inset ring-zinc-500/20 dark:text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
                Pendiente
            </span>
        );
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            <PageHeader
                title="Clientes"
                subtitle="Administrá tus clientes, teléfonos faltantes y sucursales asignadas"
                actionLabel="+ Nuevo Cliente"
                actionHref="/admin/customers/new"
            />

            {/* Alert Banners for Missing Phone & Sinclair */}
            {(counts.noPhone > 0 || counts.sinclair > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-fade-up">
                    {counts.noPhone > 0 && (
                        <button
                            type="button"
                            onClick={() => setActiveTab(activeTab === "no_phone" ? "all" : "no_phone")}
                            className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
                                activeTab === "no_phone"
                                    ? "border-rose-500/40 bg-rose-500/10 ring-2 ring-rose-500/20"
                                    : "border-rose-200/80 bg-rose-50/70 hover:border-rose-300 dark:border-rose-500/20 dark:bg-rose-500/10"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                    <PhoneOff className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-rose-800 dark:text-rose-300">
                                        {counts.noPhone} clientes sin teléfono
                                    </p>
                                    <p className="text-xs text-rose-700/80 dark:text-rose-400/80">
                                        Tocá acá para filtrarlos y cargarles su número
                                    </p>
                                </div>
                            </div>
                            <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-300 shrink-0">
                                {activeTab === "no_phone" ? "Ver todos" : "Filtrar →"}
                            </span>
                        </button>
                    )}

                    {counts.sinclair > 0 && (
                        <button
                            type="button"
                            onClick={() => setActiveTab(activeTab === "sinclair" ? "all" : "sinclair")}
                            className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
                                activeTab === "sinclair"
                                    ? "border-amber-500/40 bg-amber-500/15 ring-2 ring-amber-500/20"
                                    : "border-amber-200/80 bg-amber-50/70 hover:border-amber-300 dark:border-amber-500/20 dark:bg-amber-500/10"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-amber-900 dark:text-amber-300">
                                        {counts.sinclair} clientes ex-Sinclair (Palermo)
                                    </p>
                                    <p className="text-xs text-amber-800/80 dark:text-amber-400/80">
                                        Separados para que los reasignes a Malabia o Alsina
                                    </p>
                                </div>
                            </div>
                            <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 shrink-0">
                                {activeTab === "sinclair" ? "Ver todos" : "Revisar →"}
                            </span>
                        </button>
                    )}
                </div>
            )}

            {/* KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">Total</p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {customers.length}
                        </p>
                    </div>
                    <Users className="w-5 h-5 text-indigo-500" />
                </div>
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-violet-500">Malabia</p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {counts.malabia}
                        </p>
                    </div>
                    <Store className="w-5 h-5 text-violet-500" />
                </div>
                <div className="premium-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-orange-500">Alsina</p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {counts.alsina}
                        </p>
                    </div>
                    <Store className="w-5 h-5 text-orange-500" />
                </div>
                <Link
                    href="/admin/customers/map"
                    className="premium-card rounded-2xl p-4 flex items-center justify-between group"
                >
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                            En Mapa
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {counts.geocoded}
                        </p>
                    </div>
                    <MapPin className="w-5 h-5 text-emerald-500 transition-transform group-hover:scale-110" />
                </Link>
            </div>

            {/* Table Card */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden dark:border-white/[0.07] dark:bg-[#0f111a]/80">
                {/* Toolbar */}
                <div className="p-4 border-b border-zinc-200/70 dark:border-white/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="relative w-full lg:max-w-sm">
                        <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
                            size={16}
                        />
                        <input
                            type="text"
                            placeholder="Buscar nombre, email, teléfono o dirección..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-10 pr-9 py-2 bg-zinc-50/80 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 text-sm"
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                            {(
                                [
                                    { id: "all", label: `Todos (${customers.length})` },
                                    { id: "malabia", label: `Malabia (${counts.malabia})` },
                                    { id: "alsina", label: `Alsina (${counts.alsina})` },
                                    { id: "inactive_30", label: `Inactivos +30d (${counts.inactive30})` },
                                    { id: "sinclair", label: `Sinclair (${counts.sinclair})` },
                                    { id: "pendiente", label: `Sin asignar (${counts.pendiente + counts.sinclair})` },
                                    { id: "no_phone", label: `Sin tel. (${counts.noPhone})` },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                        activeTab === tab.id
                                            ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                            : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-white/[0.04]">
                            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <select
                                value={sortMode}
                                onChange={(e) => setSortMode(e.target.value as SortMode)}
                                aria-label="Ordenar clientes"
                                className="bg-transparent text-xs font-semibold text-zinc-700 dark:text-zinc-200 outline-none cursor-pointer"
                            >
                                <option value="name">Nombre (A–Z)</option>
                                <option value="inactive_desc">Más tiempo sin pedir</option>
                                <option value="recent_desc">Pedido más reciente</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead>
                            <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] font-mono text-[10px] uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                                <th className="px-5 py-3.5 font-semibold">Cliente</th>
                                <th className="px-5 py-3.5 font-semibold">Último pedido</th>
                                <th className="px-5 py-3.5 font-semibold">Teléfono</th>
                                <th className="px-5 py-3.5 font-semibold">Dirección</th>
                                <th className="px-5 py-3.5 font-semibold">Sucursal</th>
                                <th className="px-5 py-3.5 font-semibold text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                            {paginatedCustomers.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-zinc-500">
                                        No hay clientes que coincidan con este filtro.
                                    </td>
                                </tr>
                            ) : (
                                paginatedCustomers.map((c) => {
                                    const hasPhone = Boolean(c.phone && c.phone.trim());
                                    const hasGeo = c.lat !== null && c.lng !== null;
                                    const daysSince = getDaysSince(c.lastOrderAt);
                                    const inactivityStyle = getInactivityBadgeClass(daysSince);
                                    const formattedLastDate = c.lastOrderAt
                                        ? new Date(c.lastOrderAt).toLocaleDateString("es-AR", {
                                              day: "numeric",
                                              month: "short",
                                              year: "numeric",
                                          })
                                        : null;
                                    return (
                                        <tr
                                            key={c.id}
                                            className="group transition-colors hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.06]"
                                        >
                                            <td className="px-5 py-3.5">
                                                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                    {c.name}
                                                </div>
                                                <div className="text-xs text-zinc-400 mt-0.5">
                                                    {c.email || "Sin email"}
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex flex-col items-start gap-0.5">
                                                    <span
                                                        title={formattedLastDate ? `Último pedido: ${formattedLastDate}` : "Sin pedidos registrados"}
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${inactivityStyle.pill}`}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full ${inactivityStyle.dot}`} />
                                                        {formatInactivityLabel(daysSince)}
                                                    </span>
                                                    {formattedLastDate && (
                                                        <span className="font-mono text-[10px] text-zinc-400 pl-1">
                                                            {formattedLastDate}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                {hasPhone ? (
                                                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                                                        <Phone className="w-3.5 h-3.5 text-zinc-400" />
                                                        {c.phone}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-400">
                                                        <PhoneOff className="w-3 h-3" />
                                                        Sin teléfono
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 max-w-[260px]">
                                                <div className="flex items-center gap-1.5 truncate text-xs text-zinc-600 dark:text-zinc-300">
                                                    {hasGeo ? (
                                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                                    ) : (
                                                        <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
                                                    )}
                                                    <span className="truncate">
                                                        {c.formattedAddress || c.address || "Sin dirección"}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">{getStoreBadge(c.assignedStore)}</td>
                                            <td className="px-5 py-3.5 text-right">
                                                <Link
                                                    href={`/admin/customers/${c.id}`}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-all hover:border-indigo-500/40 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-indigo-400/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-200"
                                                >
                                                    <Pencil size={12} />
                                                    Editar
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Cards (< md): Zero horizontal scroll */}
                <div className="md:hidden divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                    {paginatedCustomers.length === 0 ? (
                        <div className="px-6 py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
                            No hay clientes que coincidan con este filtro.
                        </div>
                    ) : (
                        paginatedCustomers.map((c) => {
                            const hasPhone = Boolean(c.phone && c.phone.trim());
                            const hasGeo = c.lat !== null && c.lng !== null;
                            return (
                                <div key={`mobile-${c.id}`} className="p-4 space-y-3">
                                    {/* Top Row: Name + Store Badge */}
                                    <div className="flex items-start justify-between gap-2.5">
                                        <div className="min-w-0">
                                            <p className="font-semibold text-zinc-900 dark:text-white text-sm truncate">
                                                {c.name}
                                            </p>
                                            <p className="text-xs text-zinc-400 truncate mt-0.5">
                                                {c.email || "Sin email"}
                                            </p>
                                        </div>
                                        <div className="shrink-0">{getStoreBadge(c.assignedStore)}</div>
                                    </div>

                                    {/* Phone & Address */}
                                    <div className="space-y-2 text-xs">
                                        <div>
                                            {hasPhone ? (
                                                <a
                                                    href={`tel:${c.phone}`}
                                                    className="inline-flex items-center gap-1.5 font-mono text-zinc-700 dark:text-zinc-300"
                                                >
                                                    <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                                    <span>{c.phone}</span>
                                                </a>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-600 ring-1 ring-inset ring-rose-500/25 dark:text-rose-400">
                                                    <PhoneOff className="w-3 h-3" />
                                                    Sin teléfono
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-start gap-1.5 text-zinc-600 dark:text-zinc-300">
                                            {hasGeo ? (
                                                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-500" />
                                            ) : (
                                                <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-zinc-400" />
                                            )}
                                            <span className="break-words">
                                                {c.formattedAddress || c.address || "Sin dirección"}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Bottom Row: Last Order Inactivity + Edit CTA */}
                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-white/[0.05]">
                                        {(() => {
                                            const daysSince = getDaysSince(c.lastOrderAt);
                                            const inactivityStyle = getInactivityBadgeClass(daysSince);
                                            return (
                                                <span
                                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${inactivityStyle.pill}`}
                                                >
                                                    <Clock className="w-3 h-3" />
                                                    {formatInactivityLabel(daysSince)}
                                                </span>
                                            );
                                        })()}
                                        <Link
                                            href={`/admin/customers/${c.id}`}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200"
                                        >
                                            <Pencil size={12} />
                                            Editar perfil
                                        </Link>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="px-5 py-3.5 border-t border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <span className="font-mono text-zinc-500 dark:text-zinc-400">
                        Mostrando {rangeStart}–{rangeEnd} de {filtered.length} clientes
                    </span>

                    {totalPages > 1 && (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => goToPage(safePage - 1)}
                                disabled={safePage === 1}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:border-indigo-500/30 hover:text-indigo-600 disabled:opacity-40 transition-colors dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                            >
                                <ChevronLeft size={14} />
                                Anterior
                            </button>
                            <span className="font-mono text-zinc-500 dark:text-zinc-400 px-2">
                                {safePage} / {totalPages}
                            </span>
                            <button
                                type="button"
                                onClick={() => goToPage(safePage + 1)}
                                disabled={safePage >= totalPages}
                                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:border-indigo-500/30 hover:text-indigo-600 disabled:opacity-40 transition-colors dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                            >
                                Siguiente
                                <ChevronRight size={14} />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
