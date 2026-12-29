"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    Package,
    Calendar,
    Clock,
    MapPin,
    Store,
    Truck,
    CreditCard,
    CheckCircle2,
    Sparkles,
    XCircle,
    MessageSquare,
    ShoppingBag,
    Pencil,
    Plus,
    Minus,
    Trash2,
    Search,
    X,
    Loader2,
    AlertCircle,
    Check,
    Lock,
} from "lucide-react";
import { updateCustomerOrder } from "@/actions/customer-order-actions";

export interface OrderItemDTO {
    productId: string;
    name: string;
    image: string | null;
    format: string | null;
    quantity: number;
    price: number;
}

export interface CatalogProductDTO {
    id: string;
    name: string;
    category: string;
    price: number;
    image: string | null;
    format: string | null;
    isStockTracked: boolean;
    stock: number;
}

export interface CustomerOrderDetailProps {
    order: {
        id: string;
        createdAt: string;
        status: string;
        total: number;
        deliveryMethod: "pickup" | "delivery";
        note: string | null;
        store: string;
        customerAddress: string | null;
        items: OrderItemDTO[];
    };
    storeInfo: {
        name: string;
        address: string | null;
        hours: string | null;
    };
    canEdit: boolean;
    catalogProducts: CatalogProductDTO[];
}

const ORDER_STEPS = [
    { key: "PENDING", label: "Recibido" },
    { key: "PREPARING", label: "Preparando" },
    { key: "READY", label: "Listo" },
    { key: "COMPLETED", label: "Entregado" },
] as const;

function getStatusMeta(status: string, deliveryMethod: string) {
    switch (status) {
        case "PENDING":
            return {
                label: "Pendiente",
                description: "Recibimos tu pedido y pronto comenzaremos a prepararlo.",
                pill: "bg-amber-50 text-amber-800 border-amber-200/90",
                dot: "bg-amber-500",
                stepIndex: 0,
            };
        case "PREPARING":
            return {
                label: "En preparación",
                description: "Estamos armando tus productos en la sucursal.",
                pill: "bg-sky-50 text-sky-800 border-sky-200/90",
                dot: "bg-sky-500 animate-pulse",
                stepIndex: 1,
            };
        case "READY":
            return {
                label: deliveryMethod === "delivery" ? "Listo para enviar" : "Listo para retirar",
                description:
                    deliveryMethod === "delivery"
                        ? "Tu pedido está empaquetado y listo para coordinar el envío."
                        : "Ya podés pasar a retirar tu pedido por la sucursal.",
                pill: "bg-indigo-50 text-indigo-800 border-indigo-200/90",
                dot: "bg-indigo-500 animate-pulse",
                stepIndex: 2,
            };
        case "COMPLETED":
            return {
                label: "Entregado",
                description: "Este pedido fue entregado y finalizado con éxito.",
                pill: "bg-emerald-50 text-emerald-800 border-emerald-200/90",
                dot: "bg-emerald-500",
                stepIndex: 3,
            };
        case "CANCELLED":
            return {
                label: "Cancelado",
                description: "Este pedido fue cancelado.",
                pill: "bg-rose-50 text-rose-800 border-rose-200/90",
                dot: "bg-rose-500",
                stepIndex: -1,
            };
        default:
            return {
                label: status,
                description: "Estado actualizado de tu pedido.",
                pill: "bg-slate-100 text-slate-700 border-slate-200",
                dot: "bg-slate-400",
                stepIndex: 0,
            };
    }
}

const formatPrice = (value: number) =>
    value.toLocaleString("es-AR", { maximumFractionDigits: 0 });

export function CustomerOrderDetail({
    order,
    storeInfo,
    canEdit,
    catalogProducts,
}: CustomerOrderDetailProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const [isEditing, setIsEditing] = useState(false);
    const [draftItems, setDraftItems] = useState<OrderItemDTO[]>(order.items);
    const [draftDelivery, setDraftDelivery] = useState<"pickup" | "delivery">(
        order.deliveryMethod
    );
    const [draftNote, setDraftNote] = useState(order.note || "");

    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string>("Todas");

    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const activeItems = isEditing ? draftItems : order.items;
    const activeDelivery = isEditing ? draftDelivery : order.deliveryMethod;
    const activeNote = isEditing ? draftNote : order.note || "";

    const activeTotal = useMemo(
        () => activeItems.reduce((sum, item) => sum + item.quantity * item.price, 0),
        [activeItems]
    );
    const totalUnits = useMemo(
        () => activeItems.reduce((sum, item) => sum + item.quantity, 0),
        [activeItems]
    );

    const categories = useMemo(() => {
        const set = new Set<string>();
        catalogProducts.forEach((p) => {
            if (p.category) set.add(p.category);
        });
        return ["Todas", ...Array.from(set)];
    }, [catalogProducts]);

    const filteredCatalog = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return catalogProducts.filter((p) => {
            if (selectedCategory !== "Todas" && p.category !== selectedCategory) {
                return false;
            }
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                (p.format || "").toLowerCase().includes(q)
            );
        });
    }, [catalogProducts, searchQuery, selectedCategory]);

    const statusMeta = getStatusMeta(order.status, activeDelivery);
    const isDelivery = activeDelivery === "delivery";
    const storeSlug = order.store.toLowerCase();
    const storeAccent =
        storeSlug === "malabia"
            ? "bg-indigo-50 text-indigo-600 border-indigo-200/70"
            : storeSlug === "alsina"
              ? "bg-orange-50 text-orange-600 border-orange-200/70"
              : "bg-slate-100 text-slate-700 border-slate-200";

    const formattedDate = new Date(order.createdAt).toLocaleDateString("es-AR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });
    const formattedTime = new Date(order.createdAt).toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
    });

    const handleStartEditing = () => {
        setDraftItems(order.items);
        setDraftDelivery(order.deliveryMethod);
        setDraftNote(order.note || "");
        setErrorMessage(null);
        setSuccessMessage(null);
        setIsEditing(true);
    };

    const handleCancelEditing = () => {
        setDraftItems(order.items);
        setDraftDelivery(order.deliveryMethod);
        setDraftNote(order.note || "");
        setErrorMessage(null);
        setIsEditing(false);
        setIsAddModalOpen(false);
    };

    const handleQuantityChange = (productId: string, delta: number) => {
        setErrorMessage(null);
        setDraftItems((prev) =>
            prev.map((item) => {
                if (item.productId !== productId) return item;
                const nextQty = Math.max(1, item.quantity + delta);
                return { ...item, quantity: nextQty };
            })
        );
    };

    const handleRemoveItem = (productId: string) => {
        if (draftItems.length <= 1) {
            setErrorMessage("El pedido debe tener al menos un producto.");
            return;
        }
        setErrorMessage(null);
        setDraftItems((prev) => prev.filter((item) => item.productId !== productId));
    };

    const handleAddProduct = (product: CatalogProductDTO) => {
        setErrorMessage(null);
        setDraftItems((prev) => {
            const existing = prev.find((i) => i.productId === product.id);
            if (existing) {
                return prev.map((i) =>
                    i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
                );
            }
            return [
                ...prev,
                {
                    productId: product.id,
                    name: product.name,
                    image: product.image,
                    format: product.format,
                    quantity: 1,
                    price: product.price,
                },
            ];
        });
    };

    const handleSave = () => {
        if (draftItems.length === 0) {
            setErrorMessage("El pedido debe tener al menos un producto.");
            return;
        }
        setErrorMessage(null);
        startTransition(async () => {
            const result = await updateCustomerOrder(order.id, {
                items: draftItems.map((i) => ({
                    productId: i.productId,
                    quantity: i.quantity,
                })),
                deliveryMethod: draftDelivery,
                note: draftNote.trim() ? draftNote.trim() : null,
            });

            if (!result.success) {
                setErrorMessage(result.error || "No se pudieron guardar los cambios.");
                return;
            }

            setIsEditing(false);
            setIsAddModalOpen(false);
            setSuccessMessage("¡Listo! Guardamos los cambios en tu pedido.");
            router.refresh();
        });
    };

    return (
        <div className={isEditing ? "space-y-6 pb-28" : "space-y-6"}>
            {/* Top Navigation & Edit CTA */}
            <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
                <Link
                    href="/orders"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 bg-white/85 hover:bg-white border border-slate-200/80 px-3.5 py-2 rounded-xl shadow-2xs transition-all"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Volver a mis pedidos
                </Link>

                {canEdit && !isEditing && (
                    <button
                        type="button"
                        onClick={handleStartEditing}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-sm transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
                    >
                        <Pencil className="w-4 h-4 text-amber-400" />
                        Modificar pedido
                    </button>
                )}

                {!canEdit && order.status !== "COMPLETED" && order.status !== "CANCELLED" && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 bg-white/80 border border-slate-200/80 px-3 py-2 rounded-xl">
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        Comunitaria cerrada · Solo lectura
                    </span>
                )}
            </div>

            {/* Feedback Banners */}
            {successMessage && !isEditing && (
                <div className="animate-fade-up flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-5 py-4 shadow-2xs">
                    <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        <p className="text-sm sm:text-base font-semibold">{successMessage}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setSuccessMessage(null)}
                        className="p-1 text-emerald-700 hover:text-emerald-900 cursor-pointer"
                        aria-label="Cerrar aviso"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {errorMessage && (
                <div className="animate-fade-up flex items-center gap-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-2xl px-5 py-4 shadow-2xs">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    <p className="text-sm sm:text-base font-semibold">{errorMessage}</p>
                </div>
            )}

            {isEditing && (
                <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3 bg-amber-50/90 border border-amber-200 text-amber-950 rounded-2xl px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                        <Pencil className="w-4 h-4 text-amber-600 shrink-0" />
                        <p className="text-sm font-semibold">
                            Estás editando tu pedido. Podés cambiar cantidades, agregar o quitar
                            productos, cambiar la modalidad y actualizar tu nota.
                        </p>
                    </div>
                </div>
            )}

            {/* Hero Summary Card */}
            <section className="animate-fade-up stagger-1 bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/85 shadow-sm overflow-hidden">
                <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <span
                                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border ${statusMeta.pill}`}
                            >
                                <span className={`h-2 w-2 rounded-full ${statusMeta.dot}`} />
                                {statusMeta.label}
                            </span>
                        </div>

                        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                            Pedido #{order.id.slice(-6).toUpperCase()}
                        </h1>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 text-sm sm:text-base font-medium">
                            <span className="inline-flex items-center gap-1.5 capitalize">
                                <Calendar className="w-4 h-4 text-slate-400" />
                                {formattedDate}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Clock className="w-4 h-4 text-slate-400" />
                                {formattedTime} hs
                            </span>
                        </div>

                        <p className="text-sm sm:text-base text-slate-500 max-w-xl">
                            {statusMeta.description}
                        </p>
                    </div>

                    {/* Big Prominent Total Box */}
                    <div className="md:text-right bg-slate-950 text-white rounded-2xl p-5 sm:p-6 md:min-w-[230px] shadow-md">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-400 mb-1">
                            {isEditing ? "Nuevo total" : "Total del pedido"}
                        </p>
                        <p className="font-display text-4xl sm:text-5xl font-black tracking-tight tabular-nums">
                            ${formatPrice(activeTotal)}
                        </p>
                        <p className="text-xs font-medium text-slate-400 mt-1.5">
                            {activeItems.length}{" "}
                            {activeItems.length === 1 ? "producto" : "productos"} · {totalUnits}{" "}
                            {totalUnits === 1 ? "unidad" : "unidades"}
                        </p>
                    </div>
                </div>

                {/* Visual Progress Bar */}
                {order.status === "CANCELLED" ? (
                    <div className="border-t border-rose-100 bg-rose-50/70 px-6 sm:px-8 py-4 flex items-center gap-3 text-rose-800">
                        <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                        <p className="text-sm font-semibold">
                            Este pedido fue cancelado y no se encuentra en curso.
                        </p>
                    </div>
                ) : (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-6 sm:px-8 py-5">
                        <div className="grid grid-cols-4 gap-2 sm:gap-4">
                            {ORDER_STEPS.map((step, idx) => {
                                const isDone = idx <= statusMeta.stepIndex;
                                const isCurrent = idx === statusMeta.stepIndex;
                                return (
                                    <div key={step.key} className="space-y-2">
                                        <div
                                            className={`h-2 rounded-full transition-all ${
                                                isDone
                                                    ? order.status === "COMPLETED"
                                                        ? "bg-emerald-500"
                                                        : "bg-slate-900"
                                                    : "bg-slate-200"
                                            }`}
                                        />
                                        <div className="flex items-center gap-1.5">
                                            {isDone ? (
                                                <CheckCircle2
                                                    className={`w-3.5 h-3.5 shrink-0 ${
                                                        order.status === "COMPLETED"
                                                            ? "text-emerald-600"
                                                            : "text-slate-900"
                                                    }`}
                                                />
                                            ) : (
                                                <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0 ml-0.5" />
                                            )}
                                            <span
                                                className={`text-xs sm:text-sm truncate ${
                                                    isCurrent
                                                        ? "font-bold text-slate-900"
                                                        : isDone
                                                          ? "font-semibold text-slate-700"
                                                          : "font-medium text-slate-400"
                                                }`}
                                            >
                                                {step.label}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </section>

            {/* Key Info Grid */}
            <section className="animate-fade-up stagger-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Branch */}
                <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-slate-200/85 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2.5 mb-3">
                            <div
                                className={`w-9 h-9 rounded-xl border flex items-center justify-center ${storeAccent}`}
                            >
                                <Store className="w-4.5 h-4.5" />
                            </div>
                            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">
                                Sucursal
                            </span>
                        </div>
                        <p className="font-display text-2xl font-extrabold text-slate-900 capitalize">
                            {storeInfo.name.replace(/^sucursal\s+/i, "")}
                        </p>
                    </div>
                    {(storeInfo.address || storeInfo.hours) && (
                        <div className="mt-3 pt-3 border-t border-slate-100 space-y-1 text-sm text-slate-600">
                            {storeInfo.address && (
                                <p className="flex items-start gap-1.5 font-medium">
                                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                    <span>{storeInfo.address}</span>
                                </p>
                            )}
                            {storeInfo.hours && (
                                <p className="flex items-start gap-1.5 text-xs text-slate-500">
                                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                    <span>{storeInfo.hours}</span>
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* Delivery Method (interactive when editing) */}
                <div
                    className={`bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 border shadow-xs flex flex-col justify-between transition-colors ${
                        isEditing ? "border-amber-300 ring-2 ring-amber-400/20" : "border-slate-200/85"
                    }`}
                >
                    <div>
                        <div className="flex items-center gap-2.5 mb-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center">
                                {isDelivery ? (
                                    <Truck className="w-4.5 h-4.5" />
                                ) : (
                                    <ShoppingBag className="w-4.5 h-4.5" />
                                )}
                            </div>
                            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">
                                Modalidad
                            </span>
                        </div>

                        {isEditing ? (
                            <div className="grid grid-cols-2 gap-2 mt-1">
                                <button
                                    type="button"
                                    onClick={() => setDraftDelivery("pickup")}
                                    className={`px-3 py-2.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                        draftDelivery === "pickup"
                                            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    }`}
                                >
                                    <ShoppingBag className="w-4 h-4" />
                                    Retiro
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDraftDelivery("delivery")}
                                    className={`px-3 py-2.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                        draftDelivery === "delivery"
                                            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    }`}
                                >
                                    <Truck className="w-4 h-4" />
                                    Envío
                                </button>
                            </div>
                        ) : (
                            <p className="font-display text-2xl font-extrabold text-slate-900">
                                {isDelivery ? "Envío a domicilio" : "Retiro en local"}
                            </p>
                        )}
                    </div>
                    <p className="mt-3 pt-3 border-t border-slate-100 text-sm text-slate-600 font-medium">
                        {isDelivery
                            ? order.customerAddress || "Se coordina la entrega a tu dirección."
                            : "Retirás personalmente por la sucursal elegida."}
                    </p>
                </div>

                {/* Payment */}
                <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-slate-200/85 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center gap-2.5 mb-3">
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center">
                                <CreditCard className="w-4.5 h-4.5" />
                            </div>
                            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">
                                Pago
                            </span>
                        </div>
                        <p className="font-display text-2xl font-extrabold text-slate-900">
                            Al recibir
                        </p>
                    </div>
                    <p className="mt-3 pt-3 border-t border-slate-100 text-sm text-slate-600 font-medium">
                        Se abona al momento de retirar o recibir el pedido.
                    </p>
                </div>
            </section>

            {/* Order Note (shown in view mode if present, or always editable in edit mode) */}
            {(isEditing || activeNote) && (
                <section
                    className={`animate-fade-up stagger-2 rounded-2xl p-5 border transition-colors ${
                        isEditing
                            ? "bg-white border-amber-300 ring-2 ring-amber-400/20"
                            : "bg-amber-50/75 border-amber-200/80"
                    }`}
                >
                    <div className="flex items-start gap-3.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <MessageSquare className="w-4.5 h-4.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-700 mb-1.5">
                                Nota de tu pedido
                            </p>
                            {isEditing ? (
                                <textarea
                                    rows={2}
                                    value={draftNote}
                                    onChange={(e) => setDraftNote(e.target.value)}
                                    placeholder="Agregá una aclaración para tu pedido (opcional)..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none resize-none"
                                />
                            ) : (
                                <p className="text-base font-medium text-amber-950 whitespace-pre-wrap">
                                    {activeNote}
                                </p>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* Products Breakdown */}
            <section className="animate-fade-up stagger-3 bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/85 shadow-sm overflow-hidden">
                <div className="px-6 sm:px-8 py-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
                        <Package className="w-6 h-6 text-slate-400" />
                        Detalle de productos
                    </h2>

                    <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
                            {totalUnits} {totalUnits === 1 ? "unidad" : "unidades"}
                        </span>

                        {isEditing && (
                            <button
                                type="button"
                                onClick={() => setIsAddModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-xs transition-all cursor-pointer"
                            >
                                <Plus className="w-4 h-4 text-amber-400" />
                                Agregar producto
                            </button>
                        )}
                    </div>
                </div>

                <div className="divide-y divide-slate-100 px-6 sm:px-8">
                    {activeItems.map((item) => {
                        const subtotal = item.quantity * item.price;

                        return (
                            <div
                                key={item.productId}
                                className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                                <div className="flex items-center gap-4 min-w-0">
                                    {item.image ? (
                                        <img
                                            src={item.image}
                                            alt={item.name}
                                            className="hidden sm:block w-14 h-14 rounded-2xl object-cover border border-slate-200/80 bg-slate-50 shrink-0"
                                        />
                                    ) : (
                                        <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200/70 items-center justify-center shrink-0">
                                            <Sparkles className="w-5 h-5 text-slate-400" />
                                        </div>
                                    )}

                                    {!isEditing && (
                                        <div className="bg-slate-900 text-white font-display font-black px-3.5 py-2 rounded-xl text-lg sm:text-xl tabular-nums shrink-0 min-w-[3.25rem] text-center">
                                            {item.quantity}×
                                        </div>
                                    )}

                                    <div className="min-w-0">
                                        <p className="font-display font-bold text-slate-900 text-lg sm:text-xl leading-snug">
                                            {item.name}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2 mt-1">
                                            <span className="text-sm sm:text-base font-medium text-slate-500 tabular-nums">
                                                ${formatPrice(item.price)} c/u
                                            </span>
                                            {item.format && (
                                                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                                    {item.format}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                                    {isEditing && (
                                        <div className="flex items-center gap-2">
                                            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleQuantityChange(item.productId, -1)
                                                    }
                                                    disabled={item.quantity <= 1}
                                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white hover:shadow-2xs disabled:opacity-35 transition-all cursor-pointer"
                                                    aria-label="Restar cantidad"
                                                >
                                                    <Minus className="w-4 h-4" />
                                                </button>
                                                <span className="w-9 text-center font-display font-black text-lg text-slate-900 tabular-nums">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleQuantityChange(item.productId, 1)
                                                    }
                                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white hover:shadow-2xs transition-all cursor-pointer"
                                                    aria-label="Sumar cantidad"
                                                >
                                                    <Plus className="w-4 h-4" />
                                                </button>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleRemoveItem(item.productId)}
                                                disabled={draftItems.length <= 1}
                                                title={
                                                    draftItems.length <= 1
                                                        ? "El pedido debe tener al menos un producto"
                                                        : "Quitar producto"
                                                }
                                                className="w-9 h-9 rounded-xl border border-rose-200/80 bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-35 flex items-center justify-center transition-all cursor-pointer"
                                                aria-label="Quitar producto"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    )}

                                    <div className="font-display font-black text-xl sm:text-2xl text-slate-900 tabular-nums min-w-[90px] text-right">
                                        ${formatPrice(subtotal)}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* High-Contrast Total Footer */}
                <div className="px-6 sm:px-8 py-6 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">
                            Total a abonar
                        </p>
                        <p className="text-sm text-slate-500 font-medium">
                            Incluye los {activeItems.length}{" "}
                            {activeItems.length === 1 ? "producto" : "productos"} detallados arriba
                        </p>
                    </div>
                    <p className="font-display text-4xl sm:text-5xl font-black tracking-tight text-slate-900 tabular-nums">
                        ${formatPrice(activeTotal)}
                    </p>
                </div>
            </section>

            {/* Sticky Bottom Save Bar when Editing */}
            {isEditing && (
                <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 shadow-[0_-8px_30px_rgba(15,23,42,0.08)]">
                    <div className="max-w-4xl mx-auto px-4 md:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                                Total actualizado
                            </p>
                            <p className="font-display text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                                ${formatPrice(activeTotal)}
                            </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={handleCancelEditing}
                                disabled={isPending}
                                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-all cursor-pointer disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={isPending}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                            >
                                {isPending ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Guardando...
                                    </>
                                ) : (
                                    <>
                                        <Check className="w-4 h-4 text-amber-400" />
                                        Guardar cambios
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Product Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
                    <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h3 className="font-display text-xl font-extrabold text-slate-900">
                                    Agregar productos
                                </h3>
                                <p className="text-xs text-slate-500 font-medium">
                                    Tocá en un producto para sumarlo a tu pedido
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsAddModalOpen(false)}
                                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Search & Category Filters */}
                        <div className="px-6 py-3.5 border-b border-slate-100 space-y-3 bg-slate-50/70">
                            <div className="relative">
                                <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Buscar producto..."
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                                />
                            </div>

                            {categories.length > 2 && (
                                <div className="flex gap-1.5 overflow-x-auto pb-1">
                                    {categories.map((cat) => (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => setSelectedCategory(cat)}
                                            className={`shrink-0 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                                selectedCategory === cat
                                                    ? "bg-slate-900 text-white"
                                                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                                            }`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Product List */}
                        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-6">
                            {filteredCatalog.length === 0 ? (
                                <div className="py-12 text-center text-slate-500 text-sm">
                                    No se encontraron productos con esa búsqueda.
                                </div>
                            ) : (
                                filteredCatalog.map((product) => {
                                    const inOrder = draftItems.find(
                                        (i) => i.productId === product.id
                                    );
                                    const outOfStock = product.isStockTracked && product.stock <= 0;

                                    return (
                                        <div
                                            key={product.id}
                                            className="py-3.5 flex items-center justify-between gap-3"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                {product.image ? (
                                                    <img
                                                        src={product.image}
                                                        alt={product.name}
                                                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                                                        <Package className="w-4.5 h-4.5 text-slate-400" />
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-slate-900 text-sm sm:text-base truncate">
                                                        {product.name}
                                                    </p>
                                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                                        <span className="font-mono font-bold text-slate-800">
                                                            ${formatPrice(product.price)}
                                                        </span>
                                                        {product.format && (
                                                            <span>· {product.format}</span>
                                                        )}
                                                        {outOfStock && (
                                                            <span className="text-rose-600 font-semibold">
                                                                · Sin stock
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                disabled={outOfStock}
                                                onClick={() => handleAddProduct(product)}
                                                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                                    inOrder
                                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                                        : "bg-slate-900 text-white hover:bg-slate-800"
                                                }`}
                                            >
                                                <Plus className="w-4 h-4" />
                                                {inOrder ? `En pedido (${inOrder.quantity})` : "Agregar"}
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 cursor-pointer"
                            >
                                Listo
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
