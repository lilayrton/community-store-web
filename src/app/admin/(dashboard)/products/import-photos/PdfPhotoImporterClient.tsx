"use client";

import { useState, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import PageHeader from "@/components/admin/PageHeader";
import {
    PdfMatchCatalogProduct,
    revalidateAfterPhotoImport,
} from "@/actions/admin/pdf-photo-actions";
import {
    Upload,
    FileText,
    Loader2,
    CheckCircle2,
    Search,
    X,
    Sparkles,
    CheckSquare,
    Square,
    ImagePlus,
    AlertCircle,
    Scissors,
} from "lucide-react";

interface PdfPhotoImporterClientProps {
    catalog: PdfMatchCatalogProduct[];
    hasDraft: boolean;
    currentCatalogCount: number;
}

interface ParsedPdfPage {
    pageNumber: number;
    extractedText: string;
    previewUrl: string;
    blob: Blob;
    sizeKb: number;
    matchedProductId: string | null;
    matchedProductName: string | null;
    matchScore: number;
    selected: boolean;
    uploadStatus: "idle" | "uploading" | "done" | "error";
    errorMsg?: string;
}

function normalizeLabel(str: string): string {
    return str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\b0+(\d+)\b/g, "$1") // "01" -> "1"
        .replace(/\s+/g, " ")
        .trim();
}

function scoreProductMatch(pdfText: string, productName: string): number {
    const a = normalizeLabel(pdfText);
    const b = normalizeLabel(productName);
    if (!a || !b) return 0;
    if (a === b) return 100;
    if (b.includes(a) || a.includes(b)) return 88;

    const tokensA = a.split(" ").filter((t) => t.length >= 1);
    const tokensB = b.split(" ").filter((t) => t.length >= 1);
    if (tokensA.length === 0 || tokensB.length === 0) return 0;

    let hits = 0;
    for (const ta of tokensA) {
        if (
            tokensB.some(
                (tb) =>
                    tb === ta ||
                    (ta.length >= 3 && (tb.startsWith(ta) || ta.startsWith(tb)))
            )
        ) {
            hits++;
        }
    }

    const recall = hits / tokensA.length;
    const precision = hits / tokensB.length;
    return Math.round((recall * 0.72 + precision * 0.28) * 82);
}

function autoCropDarkBorders(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const ctx = sourceCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return sourceCanvas;

    const imgData = ctx.getImageData(0, 0, w, h).data;
    const threshold = 22; // pixels darker than this are treated as black background

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;

    // Sample every 2nd pixel for speed
    for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
            const idx = (y * w + x) * 4;
            const r = imgData[idx];
            const g = imgData[idx + 1];
            const b = imgData[idx + 2];
            if (r > threshold || g > threshold || b > threshold) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }

    if (maxX <= minX || maxY <= minY) return sourceCanvas;

    const pad = 24;
    const cropX = Math.max(0, minX - pad);
    const cropY = Math.max(0, minY - pad);
    const cropW = Math.min(w - cropX, maxX - minX + pad * 2);
    const cropH = Math.min(h - cropY, maxY - minY + pad * 2);

    // Only crop if we actually trim meaningful area
    if (cropW >= w * 0.92 && cropH >= h * 0.92) return sourceCanvas;

    const cropped = document.createElement("canvas");
    cropped.width = cropW;
    cropped.height = cropH;
    const cctx = cropped.getContext("2d");
    if (!cctx) return sourceCanvas;
    cctx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
    return cropped;
}

function canvasToWebpBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (blob) resolve(blob);
                else reject(new Error("No se pudo generar la imagen"));
            },
            "image/webp",
            0.82
        );
    });
}

export default function PdfPhotoImporterClient({
    catalog,
    hasDraft,
    currentCatalogCount,
}: PdfPhotoImporterClientProps) {
    const [pages, setPages] = useState<ParsedPdfPage[]>([]);
    const [fileName, setFileName] = useState<string | null>(null);
    const [autoCrop, setAutoCrop] = useState(true);
    const [matchScope, setMatchScope] = useState<"current" | "all">(
        currentCatalogCount > 0 ? "current" : "all"
    );
    const [isParsing, setIsParsing] = useState(false);
    const [parseProgress, setParseProgress] = useState({ current: 0, total: 0 });
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
    const [uploadSummary, setUploadSummary] = useState<string | null>(null);
    const [errorBanner, setErrorBanner] = useState<string | null>(null);

    const [filterMode, setFilterMode] = useState<"all" | "matched" | "unmatched">("all");
    const [searchText, setSearchText] = useState("");
    const [pickerPageNum, setPickerPageNum] = useState<number | null>(null);
    const [pickerSearch, setPickerSearch] = useState("");

    const fileInputRef = useRef<HTMLInputElement>(null);

    const activeCatalogPool = useMemo(() => {
        if (matchScope === "current") {
            return catalog.filter((p) => p.inCurrentCatalog);
        }
        return catalog;
    }, [catalog, matchScope]);

    const findBestCatalogMatch = (
        extractedText: string,
        pool: PdfMatchCatalogProduct[] = activeCatalogPool
    ) => {
        if (!extractedText.trim()) return { product: null, score: 0 };
        let best: PdfMatchCatalogProduct | null = null;
        let bestScore = 0;

        for (const p of pool) {
            const s = scoreProductMatch(extractedText, p.name);
            // Slight preference for active (non-archived) products on tie
            const effective = s + (p.isArchived ? 0 : 1);
            const bestEffective = bestScore + (best && !best.isArchived ? 1 : 0);
            if (effective > bestEffective && s >= 50) {
                bestScore = s;
                best = p;
            }
        }

        return { product: best, score: bestScore };
    };

    const handleScopeChange = (nextScope: "current" | "all") => {
        setMatchScope(nextScope);
        if (pages.length === 0) return;
        const nextPool =
            nextScope === "current"
                ? catalog.filter((p) => p.inCurrentCatalog)
                : catalog;
        setPages((prev) =>
            prev.map((page) => {
                if (page.uploadStatus === "done") return page;
                const { product, score } = findBestCatalogMatch(
                    page.extractedText,
                    nextPool
                );
                return {
                    ...page,
                    matchedProductId: product ? product.id : null,
                    matchedProductName: product ? product.name : null,
                    matchScore: score,
                    selected: Boolean(product && score >= 60),
                };
            })
        );
    };

    const handleFileSelected = async (file: File) => {
        if (!file.name.toLowerCase().endsWith(".pdf")) {
            setErrorBanner("Seleccioná un archivo PDF válido.");
            return;
        }

        // Cleanup old object URLs
        pages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        setPages([]);
        setFileName(file.name);
        setErrorBanner(null);
        setUploadSummary(null);
        setIsParsing(true);

        try {
            const pdfjs = await import("pdfjs-dist");
            pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

            const buffer = await file.arrayBuffer();
            const pdf = await pdfjs.getDocument({ data: buffer }).promise;
            const totalPages = pdf.numPages;
            setParseProgress({ current: 0, total: totalPages });

            const parsed: ParsedPdfPage[] = [];

            for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
                const page = await pdf.getPage(pageNum);

                // Extract selectable text from page
                const textContent = await page.getTextContent();
                const rawText = textContent.items
                    .map((item) => ("str" in item ? item.str : ""))
                    .join(" ")
                    .replace(/\s+/g, " ")
                    .trim();

                // Render page at crisp ~900px width
                const baseViewport = page.getViewport({ scale: 1 });
                const scale = Math.min(1.5, 900 / Math.max(baseViewport.width, 1));
                const viewport = page.getViewport({ scale });

                const canvas = document.createElement("canvas");
                canvas.width = Math.round(viewport.width);
                canvas.height = Math.round(viewport.height);
                const ctx = canvas.getContext("2d");

                if (ctx) {
                    await page.render({
                        canvasContext: ctx,
                        viewport,
                        canvas,
                    }).promise;
                }

                const finalCanvas = autoCrop ? autoCropDarkBorders(canvas) : canvas;
                const blob = await canvasToWebpBlob(finalCanvas);
                const previewUrl = URL.createObjectURL(blob);

                const { product, score } = findBestCatalogMatch(rawText);

                parsed.push({
                    pageNumber: pageNum,
                    extractedText: rawText || `Página ${pageNum}`,
                    previewUrl,
                    blob,
                    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
                    matchedProductId: product ? product.id : null,
                    matchedProductName: product ? product.name : null,
                    matchScore: score,
                    selected: Boolean(product && score >= 60),
                    uploadStatus: "idle",
                });

                setParseProgress({ current: pageNum, total: totalPages });
                // Update UI progressively every 8 pages so large PDFs feel super responsive
                if (pageNum % 8 === 0 || pageNum === totalPages) {
                    setPages([...parsed]);
                }
            }
        } catch (err: unknown) {
            console.error("Error parsing PDF:", err);
            setErrorBanner(
                err instanceof Error
                    ? `Error al leer el PDF: ${err.message}`
                    : "No se pudo procesar el PDF."
            );
        } finally {
            setIsParsing(false);
        }
    };

    const updatePage = (pageNumber: number, patch: Partial<ParsedPdfPage>) => {
        setPages((prev) =>
            prev.map((p) => (p.pageNumber === pageNumber ? { ...p, ...patch } : p))
        );
    };

    const visiblePages = useMemo(() => {
        const q = searchText.trim().toLowerCase();
        return pages.filter((p) => {
            if (filterMode === "matched" && !p.matchedProductId) return false;
            if (filterMode === "unmatched" && p.matchedProductId) return false;
            if (!q) return true;
            return (
                p.extractedText.toLowerCase().includes(q) ||
                (p.matchedProductName || "").toLowerCase().includes(q) ||
                String(p.pageNumber).includes(q)
            );
        });
    }, [pages, filterMode, searchText]);

    const pickerOptions = useMemo(() => {
        const q = pickerSearch.trim().toLowerCase();
        if (!q) return activeCatalogPool.slice(0, 60);
        return activeCatalogPool
            .filter(
                (p) =>
                    p.name.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q) ||
                    (p.provider || "").toLowerCase().includes(q)
            )
            .slice(0, 60);
    }, [activeCatalogPool, pickerSearch]);

    const stats = useMemo(() => {
        const matched = pages.filter((p) => Boolean(p.matchedProductId)).length;
        const readyToUpload = pages.filter(
            (p) => p.selected && Boolean(p.matchedProductId) && p.uploadStatus !== "done"
        ).length;
        const uploaded = pages.filter((p) => p.uploadStatus === "done").length;
        return { total: pages.length, matched, readyToUpload, uploaded };
    }, [pages]);

    const handleUploadSelected = async () => {
        const queue = pages.filter(
            (p) => p.selected && p.matchedProductId && p.uploadStatus !== "done"
        );
        if (queue.length === 0) return;

        setIsUploading(true);
        setUploadSummary(null);
        setErrorBanner(null);
        setUploadProgress({ current: 0, total: queue.length });

        let okCount = 0;
        let failCount = 0;

        // Upload in parallel chunks of 4 for speed without flooding the connection
        const CHUNK = 4;
        for (let i = 0; i < queue.length; i += CHUNK) {
            const batch = queue.slice(i, i + CHUNK);
            await Promise.all(
                batch.map(async (item) => {
                    updatePage(item.pageNumber, { uploadStatus: "uploading", errorMsg: undefined });
                    try {
                        const fd = new FormData();
                        fd.append("file", item.blob, `page-${item.pageNumber}.webp`);
                        fd.append("productId", item.matchedProductId!);

                        const res = await fetch("/api/admin/upload-product-image", {
                            method: "POST",
                            body: fd,
                        });
                        const json = await res.json();
                        if (!res.ok || !json.success) {
                            throw new Error(json.error || "Error al subir");
                        }
                        okCount++;
                        updatePage(item.pageNumber, { uploadStatus: "done" });
                    } catch (e: unknown) {
                        failCount++;
                        updatePage(item.pageNumber, {
                            uploadStatus: "error",
                            errorMsg: e instanceof Error ? e.message : "Error",
                        });
                    } finally {
                        setUploadProgress((prev) => ({
                            ...prev,
                            current: Math.min(prev.total, prev.current + 1),
                        }));
                    }
                })
            );
        }

        await revalidateAfterPhotoImport();
        setIsUploading(false);
        setUploadSummary(
            failCount === 0
                ? `¡Listo! Se subieron y asignaron ${okCount} fotos correctamente.`
                : `Se subieron ${okCount} fotos (${failCount} fallaron, podés reintentarlas).`
        );
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            <PageHeader
                title="Importador de Fotos desde PDF"
                subtitle="Extrae cada página del catálogo PDF, recorta bordes negros, comprime a WebP y asigna automáticamente cada foto a su producto"
                actionLabel="Volver a Productos"
                actionHref="/admin/products"
            />

            {/* Upload Dropzone */}
            <div className="premium-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="h-11 w-11 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                            <ImagePlus className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                                {fileName ? `Archivo cargado: ${fileName}` : "Seleccioná el PDF de fotos del proveedor"}
                            </h2>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                                Todo se procesa en tu navegador — podés subir PDFs de 100+ páginas sin problema.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Scope selector: Current catalog/draft vs Full archive */}
                        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                            <button
                                type="button"
                                disabled={isParsing || isUploading || currentCatalogCount === 0}
                                onClick={() => handleScopeChange("current")}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-40 ${
                                    matchScope === "current"
                                        ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                                }`}
                            >
                                {hasDraft ? "Catálogo en borrador" : "Catálogo actual"} ({currentCatalogCount})
                            </button>
                            <button
                                type="button"
                                disabled={isParsing || isUploading}
                                onClick={() => handleScopeChange("all")}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    matchScope === "all"
                                        ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                                }`}
                            >
                                Todo ({catalog.length})
                            </button>
                        </div>

                        <button
                            type="button"
                            disabled={isParsing}
                            onClick={() => setAutoCrop((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                                autoCrop
                                    ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                                    : "border-zinc-200 dark:border-white/10 text-zinc-500"
                            }`}
                        >
                            <Scissors className="w-3.5 h-3.5" />
                            Auto-recortar bordes negros
                        </button>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/pdf"
                            className="hidden"
                            onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleFileSelected(f);
                                e.target.value = "";
                            }}
                        />

                        <button
                            type="button"
                            disabled={isParsing || isUploading}
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-indigo-500/20 disabled:opacity-50 transition-all"
                        >
                            <Upload className="w-4 h-4" />
                            {fileName ? "Cargar otro PDF" : "Elegir PDF"}
                        </button>
                    </div>
                </div>

                {/* Parsing Progress */}
                {isParsing && (
                    <div className="mt-4 pt-4 border-t border-zinc-200/70 dark:border-white/10 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            <span className="inline-flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Procesando y cruzando páginas del PDF...
                            </span>
                            <span className="font-mono">
                                {parseProgress.current} / {parseProgress.total}
                            </span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-200"
                                style={{
                                    width: `${
                                        parseProgress.total > 0
                                            ? Math.round(
                                                  (parseProgress.current / parseProgress.total) * 100
                                              )
                                            : 0
                                    }%`,
                                }}
                            />
                        </div>
                    </div>
                )}

                {/* Upload Progress */}
                {isUploading && (
                    <div className="mt-4 pt-4 border-t border-zinc-200/70 dark:border-white/10 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            <span className="inline-flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Subiendo fotos optimizadas a Supabase Storage...
                            </span>
                            <span className="font-mono">
                                {uploadProgress.current} / {uploadProgress.total}
                            </span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-200"
                                style={{
                                    width: `${
                                        uploadProgress.total > 0
                                            ? Math.round(
                                                  (uploadProgress.current / uploadProgress.total) * 100
                                              )
                                            : 0
                                    }%`,
                                }}
                            />
                        </div>
                    </div>
                )}

                {errorBanner && (
                    <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {errorBanner}
                    </div>
                )}

                {uploadSummary && (
                    <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {uploadSummary}
                    </div>
                )}
            </div>

            {/* Review Toolbar + Grid */}
            {pages.length > 0 && (
                <>
                    <div className="premium-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <div className="relative min-w-[200px] sm:w-64">
                                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
                                <input
                                    type="text"
                                    value={searchText}
                                    onChange={(e) => setSearchText(e.target.value)}
                                    placeholder="Buscar PICA 01, pipa, página..."
                                    className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                />
                            </div>

                            <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-1 dark:border-white/[0.07] dark:bg-white/[0.03]">
                                {(
                                    [
                                        { id: "all", label: `Todas (${stats.total})` },
                                        { id: "matched", label: `Vinculadas (${stats.matched})` },
                                        {
                                            id: "unmatched",
                                            label: `Sin vincular (${stats.total - stats.matched})`,
                                        },
                                    ] as const
                                ).map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setFilterMode(tab.id)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                                            filterMode === tab.id
                                                ? "bg-white text-zinc-900 shadow-xs dark:bg-indigo-500/20 dark:text-indigo-200"
                                                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={isParsing || isUploading || stats.readyToUpload === 0}
                            onClick={handleUploadSelected}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-emerald-500/25 disabled:opacity-40 transition-all"
                        >
                            {isUploading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Subiendo ({uploadProgress.current}/{uploadProgress.total})
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="w-4 h-4" />
                                    Subir y asignar fotos ({stats.readyToUpload})
                                </>
                            )}
                        </button>
                    </div>

                    {/* Visual Pages Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {visiblePages.map((p) => {
                            const isDone = p.uploadStatus === "done";
                            return (
                                <div
                                    key={p.pageNumber}
                                    className={`rounded-2xl border overflow-hidden flex flex-col transition-all bg-white dark:bg-[#0f111a] ${
                                        isDone
                                            ? "border-emerald-500/40 ring-1 ring-emerald-500/20"
                                            : p.selected && p.matchedProductId
                                            ? "border-indigo-500/40 shadow-sm"
                                            : "border-zinc-200/80 dark:border-white/[0.08] opacity-85"
                                    }`}
                                >
                                    {/* Image Preview */}
                                    <div className="relative h-44 bg-black flex items-center justify-center overflow-hidden">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={p.previewUrl}
                                            alt={p.extractedText}
                                            className="w-full h-full object-contain"
                                        />
                                        <span className="absolute top-2 left-2 rounded-lg bg-black/75 backdrop-blur-sm px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                            Pág. {p.pageNumber} · {p.sizeKb} KB
                                        </span>

                                        <button
                                            type="button"
                                            disabled={!p.matchedProductId || isDone}
                                            onClick={() =>
                                                updatePage(p.pageNumber, { selected: !p.selected })
                                            }
                                            className="absolute top-2 right-2 p-1 rounded-lg bg-white/90 text-indigo-600 disabled:opacity-40 shadow-sm"
                                        >
                                            {p.selected && p.matchedProductId ? (
                                                <CheckSquare className="w-4 h-4" />
                                            ) : (
                                                <Square className="w-4 h-4 text-zinc-400" />
                                            )}
                                        </button>

                                        {isDone && (
                                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                                                <CheckCircle2 className="w-3 h-3" />
                                                Subida
                                            </span>
                                        )}
                                        {p.uploadStatus === "uploading" && (
                                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                                Subiendo...
                                            </span>
                                        )}
                                    </div>

                                    {/* Metadata & Product Link */}
                                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                                        <div>
                                            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                                                <FileText className="w-3 h-3" />
                                                Texto del PDF
                                            </p>
                                            <p className="font-bold text-sm text-zinc-900 dark:text-white truncate mt-0.5">
                                                {p.extractedText}
                                            </p>
                                        </div>

                                        {p.matchedProductId ? (
                                            <div className="space-y-1.5">
                                                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                                    <span className="truncate">
                                                        {p.matchedProductName}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between text-[11px]">
                                                    <button
                                                        type="button"
                                                        disabled={isDone}
                                                        onClick={() => {
                                                            setPickerPageNum(p.pageNumber);
                                                            setPickerSearch(
                                                                p.extractedText.split(" ")[0] || ""
                                                            );
                                                        }}
                                                        className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-40"
                                                    >
                                                        Cambiar producto
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isDone}
                                                        onClick={() =>
                                                            updatePage(p.pageNumber, {
                                                                matchedProductId: null,
                                                                matchedProductName: null,
                                                                selected: false,
                                                            })
                                                        }
                                                        className="font-semibold text-zinc-400 hover:text-red-500 disabled:opacity-40"
                                                    >
                                                        Desvincular
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPickerPageNum(p.pageNumber);
                                                    setPickerSearch(
                                                        p.extractedText.split(" ")[0] || ""
                                                    );
                                                }}
                                                className="w-full py-2 rounded-xl border border-amber-400/50 bg-amber-50/70 dark:bg-amber-500/10 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100/70 transition-colors flex items-center justify-center gap-1.5"
                                            >
                                                <Search className="w-3.5 h-3.5" />
                                                Vincular a producto
                                            </button>
                                        )}

                                        {p.uploadStatus === "error" && (
                                            <p className="text-[11px] font-semibold text-red-600">
                                                {p.errorMsg || "Error al subir"}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {/* Catalog Picker Portal Modal */}
            {pickerPageNum !== null &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm"
                        onClick={() => setPickerPageNum(null)}
                    >
                        <div
                            className="bg-white dark:bg-[#11131d] border border-zinc-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="px-5 py-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
                                <div>
                                    <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                                        Vincular foto a producto
                                    </h3>
                                    <p className="text-xs text-zinc-500">
                                        Página {pickerPageNum}:{" "}
                                        <strong>
                                            {
                                                pages.find((p) => p.pageNumber === pickerPageNum)
                                                    ?.extractedText
                                            }
                                        </strong>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setPickerPageNum(null)}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="p-4 border-b border-zinc-200 dark:border-white/10">
                                <div className="relative">
                                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                                    <input
                                        type="text"
                                        autoFocus
                                        value={pickerSearch}
                                        onChange={(e) => setPickerSearch(e.target.value)}
                                        placeholder="Buscar producto en tu catálogo..."
                                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-white outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.06]">
                                {pickerOptions.map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => {
                                            updatePage(pickerPageNum, {
                                                matchedProductId: opt.id,
                                                matchedProductName: opt.name,
                                                selected: true,
                                                uploadStatus: "idle",
                                            });
                                            setPickerPageNum(null);
                                        }}
                                        className="w-full px-5 py-3 text-left hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10 flex items-center justify-between gap-2"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                                                {opt.name}
                                            </p>
                                            <p className="text-[11px] text-zinc-500">
                                                {opt.category}
                                                {opt.provider ? ` · ${opt.provider}` : ""}
                                            </p>
                                        </div>
                                        {opt.image && (
                                            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                                                Ya tiene foto
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
