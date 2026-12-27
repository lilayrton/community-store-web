"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
    History,
    FilePlus,
    ChevronRight,
    Loader2,
    PackageOpen,
    Sparkles,
    FileSpreadsheet,
    ArrowRight,
    Layers,
    CheckCircle2,
    Play,
    Upload,
} from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import {
    getProductsFromCycle,
    publishCatalog,
    getRecentCycles,
    getQuinteroProducts,
    clearCatalogDraft,
    getActiveCatalogProducts,
    CatalogProduct,
} from "@/actions/admin/catalog-actions";
import {
    listCsvFilesInListas,
    importMenuCsvFromListas,
    importMenuCsvContent,
} from "@/actions/admin/csv-import-actions";
import { getActiveCycle, openCycle } from "@/actions/admin/cycle-actions";
import CatalogEditor from "@/components/admin/CatalogEditor";

type Step = "source" | "editor" | "summary";
type SourceType = number | "blank" | "quintero" | "active" | string;

export default function ProductSetupPage() {
    const router = useRouter();
    const [step, setStep] = useState<Step>("source");
    const [products, setProducts] = useState<CatalogProduct[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingSource, setLoadingSource] = useState<SourceType | null>(null);
    const [isPublishing, setIsPublishing] = useState(false);
    const [recentCycles, setRecentCycles] = useState<any[]>([]);
    const [loadingCycles, setLoadingCycles] = useState(true);
    const [csvFiles, setCsvFiles] = useState<string[]>([]);

    // Post-publish modal to immediately open a new community cycle if closed
    const [postPublishInfo, setPostPublishInfo] = useState<{ count: number } | null>(null);
    const [newCycleName, setNewCycleName] = useState("");
    const [isOpeningCycle, startOpeningCycle] = useTransition();
    const [openCycleError, setOpenCycleError] = useState<string | null>(null);

    useEffect(() => {
        Promise.all([getRecentCycles(), listCsvFilesInListas()]).then(([cycles, files]) => {
            setRecentCycles(cycles);
            setCsvFiles(files);
            setLoadingCycles(false);
        });
    }, []);

    const handleSourceSelect = async (source: SourceType) => {
        setLoading(true);
        setLoadingSource(source);
        try {
            let fetchedProducts: CatalogProduct[] = [];
            if (source === "blank") {
                fetchedProducts = [];
            } else if (source === "quintero") {
                fetchedProducts = await getQuinteroProducts();
            } else if (source === "active") {
                fetchedProducts = await getActiveCatalogProducts();
            } else if (typeof source === "string" && source.startsWith("csv:")) {
                const filename = source.slice(4);
                const res = await importMenuCsvFromListas(filename);
                fetchedProducts = res.products;
            } else {
                fetchedProducts = await getProductsFromCycle(source as number);
            }

            setProducts(fetchedProducts);
            setStep("editor");
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
            setLoadingSource(null);
        }
    };

    const handleUploadCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setLoading(true);
        setLoadingSource("upload-csv");
        try {
            const text = await file.text();
            const res = await importMenuCsvContent(text);
            if (res.products.length === 0) {
                alert("No se encontraron productos válidos en ese CSV.");
                return;
            }
            setProducts(res.products);
            setStep("editor");
        } catch (error) {
            console.error(error);
            alert("Error al leer el archivo CSV.");
        } finally {
            setLoading(false);
            setLoadingSource(null);
            e.target.value = "";
        }
    };

    const handlePublish = async (finalProducts: CatalogProduct[]) => {
        if (
            !confirm(
                "¿Seguro que querés guardar este catálogo? Estos serán los productos disponibles cuando abras una comunitaria."
            )
        )
            return;

        setIsPublishing(true);
        try {
            const result = await publishCatalog(finalProducts);
            if (result.success && "count" in result) {
                localStorage.removeItem("catalog-editor-draft");
                clearCatalogDraft();
                const activeCycle = await getActiveCycle();
                getRecentCycles().then(setRecentCycles);

                if (activeCycle) {
                    alert(
                        `¡Catálogo actualizado con ${result.count} productos activos en la comunitaria "${activeCycle.name}"!`
                    );
                    setStep("source");
                } else {
                    // Community is currently closed -> offer to open it right away!
                    setPostPublishInfo({ count: result.count });
                    setNewCycleName("");
                    setOpenCycleError(null);
                }
            } else {
                alert("Hubo un error al guardar. Revisá la consola.");
            }
        } catch (error) {
            console.error(error);
            alert("Error de conexión.");
        } finally {
            setIsPublishing(false);
        }
    };

    const handleOpenCycleNow = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCycleName.trim()) return;
        setOpenCycleError(null);

        startOpeningCycle(async () => {
            const res = await openCycle(newCycleName.trim());
            if (res.success) {
                setPostPublishInfo(null);
                router.push("/admin");
                router.refresh();
            } else {
                setOpenCycleError(res.error || "No se pudo abrir la comunitaria.");
            }
        });
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
            {step === "source" && (
                <>
                    <PageHeader
                        title="Editor de Catálogo"
                        subtitle="Elegí desde qué base querés armar o actualizar los productos de la próxima comunitaria"
                    />

                    <div className="space-y-8">
                        {/* Featured Hero Card: Edit Current Active Catalog */}
                        <button
                            type="button"
                            onClick={() => handleSourceSelect("active")}
                            disabled={loading}
                            className="animate-fade-up group relative w-full overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 p-6 md:p-7 text-left text-white shadow-xl shadow-indigo-500/20 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-indigo-500/30 disabled:opacity-60"
                        >
                            <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-3xl transition-transform duration-500 group-hover:scale-125" />
                            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-start gap-4">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md ring-1 ring-inset ring-white/25">
                                        {loadingSource === "active" ? (
                                            <Loader2 className="w-6 h-6 animate-spin" />
                                        ) : (
                                            <Sparkles className="w-6 h-6" />
                                        )}
                                    </div>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight">
                                                Editar Catálogo Actual
                                            </h2>
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md">
                                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                                                Activo en tienda
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm text-indigo-100/90">
                                            Abrí los productos publicados actualmente para ajustar precios, orden o agregar novedades sin empezar de cero.
                                        </p>
                                    </div>
                                </div>

                                <div className="inline-flex items-center gap-2 self-start md:self-center rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-md transition-transform duration-200 group-hover:translate-x-0.5">
                                    <span>Abrir editor</span>
                                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                                </div>
                            </div>
                        </button>

                        {/* Historical Cycles */}
                        <section className="animate-fade-up stagger-1 space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                        <History size={15} />
                                    </span>
                                    Plantillas de Ciclos Recientes
                                </h2>
                                <span className="font-mono text-[11px] text-zinc-400">
                                    {recentCycles.length} disponibles
                                </span>
                            </div>

                            {loadingCycles ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                    {Array.from({ length: 4 }).map((_, i) => (
                                        <div
                                            key={i}
                                            className="h-28 rounded-2xl bg-zinc-200/60 dark:bg-white/[0.04] animate-pulse"
                                        />
                                    ))}
                                </div>
                            ) : recentCycles.length === 0 ? (
                                <div className="premium-card rounded-2xl p-8 text-center">
                                    <Layers className="w-8 h-8 text-zinc-400 mx-auto mb-2 opacity-60" />
                                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                        Todavía no hay ciclos anteriores guardados.
                                    </p>
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                        Cuando guardes y cierres ciclos, van a aparecer acá como plantillas reutilizables.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {recentCycles.map((cycle, index) => (
                                        <button
                                            key={cycle.id}
                                            type="button"
                                            onClick={() => handleSourceSelect(index + 1)}
                                            disabled={loading}
                                            className="premium-card group rounded-2xl p-5 text-left flex flex-col justify-between disabled:opacity-50"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between gap-2 mb-2">
                                                    <span className="font-mono text-[11px] text-zinc-400">
                                                        {new Date(cycle.createdAt).toLocaleDateString("es-AR")}
                                                    </span>
                                                    {loadingSource === index + 1 && (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                                                    )}
                                                </div>
                                                <div className="font-display text-base font-bold text-zinc-900 dark:text-white truncate">
                                                    {cycle.name}
                                                </div>
                                            </div>
                                            <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 opacity-80 group-hover:opacity-100">
                                                <span>Usar plantilla</span>
                                                <ChevronRight
                                                    size={14}
                                                    className="transition-transform group-hover:translate-x-0.5"
                                                />
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Other Starting Sources */}
                        <section className="animate-fade-up stagger-2 space-y-4">
                            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                Otras fuentes de inicio
                            </h2>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {/* Blank Canvas */}
                                <button
                                    type="button"
                                    onClick={() => handleSourceSelect("blank")}
                                    disabled={loading}
                                    className="premium-card group rounded-2xl p-5 text-left flex items-start gap-4 disabled:opacity-50"
                                >
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400 transition-transform group-hover:scale-105">
                                        {loadingSource === "blank" ? (
                                            <Loader2 size={20} className="animate-spin" />
                                        ) : (
                                            <FilePlus size={20} />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-display font-bold text-zinc-900 dark:text-white">
                                            Lienzo en Blanco
                                        </h3>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                            Armar un catálogo limpio desde cero agregando productos a mano.
                                        </p>
                                    </div>
                                </button>

                                {/* Import Quintero */}
                                <button
                                    type="button"
                                    onClick={() => handleSourceSelect("quintero")}
                                    disabled={loading}
                                    className="premium-card group rounded-2xl p-5 text-left flex items-start gap-4 disabled:opacity-50"
                                >
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 ring-1 ring-inset ring-rose-500/20 dark:text-rose-400 transition-transform group-hover:scale-105">
                                        {loadingSource === "quintero" ? (
                                            <Loader2 size={20} className="animate-spin" />
                                        ) : (
                                            <PackageOpen size={20} />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-display font-bold text-zinc-900 dark:text-white">
                                            Importar Quintero
                                        </h3>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                            Cargar todos los productos con stock controlado de Quintero.
                                        </p>
                                    </div>
                                </button>

                                {/* Upload any CSV */}
                                <label className="premium-card group rounded-2xl p-5 text-left flex items-start gap-4 cursor-pointer">
                                    <input
                                        type="file"
                                        accept=".csv,text/csv"
                                        onChange={handleUploadCsv}
                                        disabled={loading}
                                        className="hidden"
                                    />
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 ring-1 ring-inset ring-sky-500/20 dark:text-sky-400 transition-transform group-hover:scale-105">
                                        {loadingSource === "upload-csv" ? (
                                            <Loader2 size={20} className="animate-spin" />
                                        ) : (
                                            <Upload size={20} />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-display font-bold text-zinc-900 dark:text-white">
                                            Subir archivo CSV
                                        </h3>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                            Cargá cualquier lista CSV (detecta empaques y recuerda proveedores ya asignados).
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </section>

                        {/* Local CSVs in listas/ folder */}
                        {csvFiles.length > 0 && (
                            <section className="animate-fade-up stagger-3 space-y-4">
                                <div className="flex items-center justify-between">
                                    <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                            <FileSpreadsheet size={15} />
                                        </span>
                                        Listas CSV en carpeta <span className="font-mono text-sm text-zinc-400">listas/</span>
                                    </h2>
                                    <span className="font-mono text-[11px] text-zinc-400">
                                        Mantiene proveedores ya asignados
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {csvFiles.map((file) => {
                                        const sourceKey = `csv:${file}`;
                                        return (
                                            <button
                                                key={file}
                                                type="button"
                                                onClick={() => handleSourceSelect(sourceKey)}
                                                disabled={loading}
                                                className="premium-card group rounded-2xl p-4 text-left flex items-center justify-between gap-3 disabled:opacity-50"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                                        {loadingSource === sourceKey ? (
                                                            <Loader2 size={18} className="animate-spin" />
                                                        ) : (
                                                            <FileSpreadsheet size={18} />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-semibold text-sm text-zinc-900 dark:text-white truncate">
                                                            {file}
                                                        </p>
                                                        <p className="text-[11px] text-zinc-400">
                                                            Cargar al lienzo del editor
                                                        </p>
                                                    </div>
                                                </div>
                                                <ChevronRight
                                                    size={16}
                                                    className="shrink-0 text-zinc-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all"
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        )}
                    </div>
                </>
            )}

            {step === "editor" && (
                <CatalogEditor
                    initialProducts={products}
                    onPublish={handlePublish}
                    onBack={() => setStep("source")}
                />
            )}

            {/* Post-Publish Modal: Offer to open the new Community Cycle immediately */}
            {postPublishInfo && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                    <div className="animate-fade-up w-full max-w-md rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#11131d]">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                    ¡Catálogo guardado!
                                </h3>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Quedaron{" "}
                                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                        {postPublishInfo.count}
                                    </span>{" "}
                                    productos activos listos para vender.
                                </p>
                            </div>
                        </div>

                        <p className="text-sm text-zinc-600 dark:text-zinc-300 mb-4">
                            Actualmente la comunitaria está <strong>cerrada</strong>. ¿Querés abrirla ahora mismo con este catálogo?
                        </p>

                        <form onSubmit={handleOpenCycleNow} className="space-y-4">
                            <input
                                type="text"
                                value={newCycleName}
                                onChange={(e) => setNewCycleName(e.target.value)}
                                placeholder="Nombre del ciclo (ej: Comunitaria Enero #1)"
                                autoFocus
                                disabled={isOpeningCycle}
                                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                            />

                            {openCycleError && (
                                <p className="text-xs text-red-500 font-medium">{openCycleError}</p>
                            )}

                            <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPostPublishInfo(null);
                                        setStep("source");
                                    }}
                                    disabled={isOpeningCycle}
                                    className="w-full sm:w-auto rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                                >
                                    Solo guardar por ahora
                                </button>
                                <button
                                    type="submit"
                                    disabled={isOpeningCycle || !newCycleName.trim()}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-40"
                                >
                                    {isOpeningCycle ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Play className="w-3.5 h-3.5" fill="currentColor" />
                                    )}
                                    Abrir Comunitaria ahora
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
