"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { CatalogProduct, updateProductDetails } from "@/actions/admin/catalog-actions";
import PremiumSelect from "@/components/admin/PremiumSelect";
import { X, Loader2, Save, Upload, Trash2, ImageIcon } from "lucide-react";

interface Props {
    product: CatalogProduct;
    onClose: () => void;
    onSave: (updatedProduct: CatalogProduct) => void;
}

async function compressImageToWebp(file: Blob): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const maxDim = 900;
            let w = img.width;
            let h = img.height;
            if (w > maxDim || h > maxDim) {
                if (w >= h) {
                    h = Math.round((h * maxDim) / w);
                    w = maxDim;
                } else {
                    w = Math.round((w * maxDim) / h);
                    h = maxDim;
                }
            }
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                resolve(file);
                return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            canvas.toBlob(
                (blob) => {
                    if (blob) resolve(blob);
                    else resolve(file);
                },
                "image/webp",
                0.84
            );
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("No se pudo leer la imagen"));
        };
        img.src = url;
    });
}

export default function EditProductModal({ product, onClose, onSave }: Props) {
    const [formData, setFormData] = useState({
        name: product.name,
        category: product.category,
        provider: product.provider || "",
        price: product.price.toString(),
        packageType: product.packageType || "Unidad",
        packageQuantity: product.packageQuantity?.toString() || "1",
    });

    const [imageUrl, setImageUrl] = useState<string | null>(product.image || null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [imageError, setImageError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleUploadBlob = async (file: Blob) => {
        setUploadingImage(true);
        setImageError(null);
        try {
            const compressed = await compressImageToWebp(file);
            const fd = new FormData();
            fd.append("file", compressed, `${product.id}.webp`);
            fd.append("productId", product.id);

            const res = await fetch("/api/admin/upload-product-image", {
                method: "POST",
                body: fd,
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json.error || "Error al subir la foto");
            }
            setImageUrl(json.url);
        } catch (err: unknown) {
            setImageError(err instanceof Error ? err.message : "Error al subir la foto");
        } finally {
            setUploadingImage(false);
        }
    };

    // Support Ctrl+V image paste while modal is open
    useEffect(() => {
        const handlePaste = (e: ClipboardEvent) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of Array.from(items)) {
                if (item.type.startsWith("image/")) {
                    const blob = item.getAsFile();
                    if (blob) {
                        e.preventDefault();
                        handleUploadBlob(blob);
                        break;
                    }
                }
            }
        };
        window.addEventListener("paste", handlePaste);
        return () => window.removeEventListener("paste", handlePaste);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [product.id]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        const priceNum = parseFloat(formData.price) || 0;
        const qtyNum = parseInt(formData.packageQuantity) || 1;

        const res = await updateProductDetails(product.id, {
            name: formData.name,
            category: formData.category,
            provider: formData.provider || null,
            price: priceNum,
            packageType: formData.packageType,
            packageQuantity: qtyNum,
            image: imageUrl,
        });

        if (res.success && res.product) {
            onSave(res.product);
        } else {
            alert("Error al actualizar el producto");
        }

        setSaving(false);
    };

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 bg-black/55 z-[100] flex items-center justify-center p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-zinc-200 dark:border-zinc-800 flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex justify-between items-center bg-zinc-50/50 dark:bg-zinc-800/50">
                    <h3 className="font-bold text-lg text-zinc-900 dark:text-zinc-100">Editar Producto</h3>
                    <button
                        onClick={onClose}
                        type="button"
                        className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col flex-1">
                    <div className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
                        {/* Product Photo Upload / Paste */}
                        <div>
                            <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                                Foto del producto (opcional · podés subir o pegar con Ctrl+V)
                            </label>
                            <div className="flex items-center gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/60 dark:bg-zinc-800/40">
                                <div className="h-16 w-16 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 overflow-hidden flex items-center justify-center shrink-0">
                                    {uploadingImage ? (
                                        <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                                    ) : imageUrl ? (
                                        /* eslint-disable-next-line @next/next/no-img-element */
                                        <img
                                            src={imageUrl}
                                            alt={formData.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <ImageIcon className="w-6 h-6 text-zinc-400" />
                                    )}
                                </div>

                                <div className="flex-1 min-w-0 space-y-1.5">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleUploadBlob(f);
                                            e.target.value = "";
                                        }}
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={uploadingImage}
                                            onClick={() => fileInputRef.current?.click()}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                                        >
                                            <Upload className="w-3.5 h-3.5" />
                                            {imageUrl ? "Cambiar foto" : "Subir foto"}
                                        </button>

                                        {imageUrl && (
                                            <button
                                                type="button"
                                                disabled={uploadingImage}
                                                onClick={() => setImageUrl(null)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-semibold transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                Quitar
                                            </button>
                                        )}
                                    </div>
                                    {imageError && (
                                        <p className="text-[11px] font-semibold text-red-600">
                                            {imageError}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-zinc-500 mb-1">
                                Nombre del producto
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                        </div>

                        <div className="flex gap-4">
                            <div className="flex-1">
                                <label className="block text-xs font-medium text-zinc-500 mb-1">
                                    Categoría
                                </label>
                                <PremiumSelect
                                    fullWidth
                                    value={formData.category}
                                    onChange={(val) => setFormData({ ...formData, category: val })}
                                    options={[
                                        { value: "General", label: "General" },
                                        { value: "Almacen", label: "Almacén" },
                                        { value: "Bebidas", label: "Bebidas" },
                                        { value: "Frescos", label: "Frescos" },
                                        { value: "Limpieza", label: "Limpieza" },
                                        { value: "Kiosco", label: "Kiosco" },
                                        { value: "Quintero", label: "Quintero" },
                                    ]}
                                />
                            </div>
                            <div className="flex-1">
                                <label className="block text-xs font-medium text-zinc-500 mb-1">
                                    Proveedor (Opcional)
                                </label>
                                <input
                                    type="text"
                                    name="provider"
                                    value={formData.provider}
                                    onChange={handleChange}
                                    placeholder="Ej: Mayorista X"
                                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-zinc-500 mb-1">
                                Precio Total (Venta al público)
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
                                    $
                                </span>
                                <input
                                    type="number"
                                    name="price"
                                    value={formData.price}
                                    onChange={handleChange}
                                    step="0.01"
                                    required
                                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold text-blue-600 dark:text-blue-400 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <div className="flex-1">
                                <label className="block text-xs font-medium text-zinc-500 mb-1">
                                    Tipo de Empaque
                                </label>
                                <PremiumSelect
                                    fullWidth
                                    value={formData.packageType}
                                    onChange={(val) => setFormData({ ...formData, packageType: val })}
                                    options={[
                                        { value: "Unidad", label: "Unidad" },
                                        { value: "Fraccion", label: "Fracción" },
                                        { value: "Display", label: "Display" },
                                        { value: "Tira", label: "Tira" },
                                        { value: "Bolsa", label: "Bolsa" },
                                        { value: "Caja", label: "Caja" },
                                        { value: "Carton", label: "Cartón" },
                                    ]}
                                />
                            </div>
                            <div className="w-1/3">
                                <label className="block text-xs font-medium text-zinc-500 mb-1">
                                    Unidades
                                </label>
                                <input
                                    type="number"
                                    name="packageQuantity"
                                    value={formData.packageQuantity}
                                    onChange={handleChange}
                                    min="1"
                                    required
                                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        </div>

                        <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border border-blue-100 dark:border-blue-800/50 flex justify-between items-center mt-2">
                            <span className="text-sm font-medium text-blue-800 dark:text-blue-300">
                                Precio Unitario Calculado:
                            </span>
                            <span className="text-lg font-black text-blue-600 dark:text-blue-400">
                                $
                                {(
                                    parseFloat(formData.price) /
                                        (parseInt(formData.packageQuantity) || 1) || 0
                                ).toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                            </span>
                        </div>
                    </div>

                    <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/30 flex justify-end gap-2 mt-auto">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving || uploadingImage}
                            className="flex items-center gap-2 px-6 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 transition-colors shadow-sm"
                        >
                            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            Guardar Cambios
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
