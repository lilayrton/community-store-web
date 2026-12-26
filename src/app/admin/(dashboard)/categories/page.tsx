import PageHeader from "@/components/admin/PageHeader";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Tags, Layers, CheckCircle2, Pencil } from "lucide-react";

export const dynamic = "force-dynamic";

function toSlug(name: string) {
    return name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

const DOT_COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-sky-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
];

export default async function CategoriesPage() {
    const products = await prisma.product.findMany({
        select: { category: true, isArchived: true },
    });

    const categoryMap = new Map<string, { name: string; total: number; active: number }>();
    for (const p of products) {
        const name = (p.category || "General").trim() || "General";
        const current = categoryMap.get(name) || { name, total: 0, active: 0 };
        current.total += 1;
        if (!p.isArchived) current.active += 1;
        categoryMap.set(name, current);
    }

    const categories = Array.from(categoryMap.values()).sort((a, b) => b.active - a.active || b.total - a.total);
    const totalActiveProducts = categories.reduce((sum, c) => sum + c.active, 0);

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            <PageHeader
                title="Categorías"
                subtitle="Organización actual de las categorías de tu catálogo"
                actionLabel="+ Nueva Categoría"
                actionHref="/admin/categories/new"
            />

            {/* Compact KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="premium-card animate-fade-up stagger-1 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Categorías
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {categories.length}
                        </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <Tags className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-2 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                            Productos Activos
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {totalActiveProducts.toLocaleString("es-AR")}
                        </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-4 hidden md:flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Productos Totales
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {products.length.toLocaleString("es-AR")}
                        </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                        <Layers className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Premium Glass Table */}
            <div className="animate-fade-up stagger-2 rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-xl shadow-sm overflow-hidden dark:border-white/[0.07] dark:bg-[#0f111a]/80">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead>
                            <tr className="border-b border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] font-mono text-[10px] uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                                <th className="px-6 py-3.5 font-semibold">Nombre</th>
                                <th className="px-6 py-3.5 font-semibold">Slug</th>
                                <th className="px-6 py-3.5 font-semibold text-center">Activos</th>
                                <th className="px-6 py-3.5 font-semibold text-center">Total</th>
                                <th className="px-6 py-3.5 font-semibold text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100/90 dark:divide-white/[0.05]">
                            {categories.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-zinc-500 dark:text-zinc-400">
                                        No hay categorías registradas todavía.
                                    </td>
                                </tr>
                            ) : (
                                categories.map((cat, index) => {
                                    const slug = toSlug(cat.name);
                                    const dotColor = DOT_COLORS[index % DOT_COLORS.length];
                                    return (
                                        <tr
                                            key={cat.name}
                                            className="group transition-colors hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.06]"
                                        >
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
                                                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                                        {cat.name}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-white/[0.04] px-2 py-0.5 rounded-md">
                                                    {slug}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                                                    {cat.active}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center font-mono text-xs text-zinc-600 dark:text-zinc-400">
                                                {cat.total}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Link
                                                    href={`/admin/categories/${encodeURIComponent(slug)}`}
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

                <div className="px-6 py-3 border-t border-zinc-200/70 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-white/[0.02] font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {categories.length} categorías en el catálogo
                </div>
            </div>
        </div>
    );
}
