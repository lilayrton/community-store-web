"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import { saveUserCart, clearUserCart } from "@/actions/cart";
import { createOrder } from "@/actions/create-order";
import {
    Plus,
    Minus,
    ShoppingBag,
    Truck,
    Store as StoreIcon,
    Search,
    Trash2,
    X,
    Info,
    CheckCircle2,
    Loader2,
    MapPin,
    MessageSquare,
    Home,
    Receipt,
    AlertCircle,
    ArrowLeft,
} from "lucide-react";
import Link from "next/link";

export type Product = {
    id: string;
    name: string;
    description: string | null;
    price: number;
    category: string;
    image?: string | null;
};

type CartItem = Product & {
    quantity: number;
};

type DeliveryMethod = "pickup" | "delivery";

export type CustomerProfile = {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    isAdmin: boolean;
};

interface StoreClientProps {
    products: Product[];
    storeName: string;
    activeCycleId: string;
    isLoggedIn?: boolean;
    customerProfile?: CustomerProfile | null;
    initialCloudCart?: CartItem[];
    initialDeliveryMethod?: DeliveryMethod;
}

const formatPrice = (value: number) =>
    value.toLocaleString("es-AR", { maximumFractionDigits: 0 });

export default function StoreClient({
    products,
    storeName,
    activeCycleId,
    isLoggedIn = false,
    customerProfile = null,
    initialCloudCart = [],
    initialDeliveryMethod,
}: StoreClientProps) {
    const params = useParams();
    const router = useRouter();
    const slug = params.slug as string;

    const [cart, setCart] = useState<CartItem[]>([]);
    const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
        initialDeliveryMethod || "pickup"
    );
    const [deliveryAddress, setDeliveryAddress] = useState(
        customerProfile?.address || ""
    );
    const [orderNote, setOrderNote] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [isCartVisible, setIsCartVisible] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);

    // Direct order confirmation states
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [confirmedOrder, setConfirmedOrder] = useState<{
        orderId: string;
        total: number;
        deliveryMethod: DeliveryMethod;
        itemCount: number;
    } | null>(null);

    const cartRef = useRef<HTMLDivElement>(null);
    const hasInitializedRef = useRef(false);
    const skipFirstCloudSync = useRef(true);
    const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Inicializar carrito UNA SOLA VEZ al montar (evita que re-renders o sync en segundo plano pisen los clicks del usuario)
    useEffect(() => {
        if (hasInitializedRef.current) return;
        hasInitializedRef.current = true;

        const savedCycleId = localStorage.getItem("checkout_cycle_id");
        if (savedCycleId && savedCycleId !== activeCycleId) {
            localStorage.removeItem("checkout_cart");
            localStorage.removeItem("checkout_delivery");
        }
        localStorage.setItem("checkout_cycle_id", activeCycleId);

        if (isLoggedIn && initialCloudCart.length > 0) {
            setCart(initialCloudCart);
            if (initialDeliveryMethod) {
                setDeliveryMethod(initialDeliveryMethod);
            }
            localStorage.setItem("checkout_cart", JSON.stringify(initialCloudCart));
            if (initialDeliveryMethod) {
                localStorage.setItem("checkout_delivery", initialDeliveryMethod);
            }
            setIsInitialized(true);
            return;
        }

        const savedCart = localStorage.getItem("checkout_cart");
        const savedDelivery = localStorage.getItem("checkout_delivery");
        if (savedCart) {
            try {
                const parsed = JSON.parse(savedCart);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setCart(parsed);
                    skipFirstCloudSync.current = false; // subir carrito local a la nube si está logueado
                }
            } catch (e) {
                console.error("Error al cargar carrito", e);
            }
        }
        if (savedDelivery === "pickup" || savedDelivery === "delivery") {
            setDeliveryMethod(savedDelivery);
        }
        setIsInitialized(true);
    }, [activeCycleId, initialCloudCart, initialDeliveryMethod, isLoggedIn]);

    // Guardar pedido cada vez que cambia (localStorage + nube con debounce sin revalidar la ruta)
    useEffect(() => {
        if (!isInitialized || confirmedOrder) return;

        localStorage.setItem("checkout_cart", JSON.stringify(cart));
        localStorage.setItem("checkout_delivery", deliveryMethod);

        if (!isLoggedIn) return;

        if (skipFirstCloudSync.current) {
            skipFirstCloudSync.current = false;
            return;
        }

        if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
        }

        syncTimerRef.current = setTimeout(() => {
            saveUserCart(
                slug,
                cart.map((item) => ({ productId: item.id, quantity: item.quantity })),
                deliveryMethod
            );
        }, 600);

        return () => {
            if (syncTimerRef.current) {
                clearTimeout(syncTimerRef.current);
            }
        };
    }, [cart, deliveryMethod, isInitialized, isLoggedIn, slug, confirmedOrder]);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                setIsCartVisible(entry.isIntersecting);
            },
            {
                root: null,
                rootMargin: "0px",
                threshold: 0.1,
            }
        );

        if (cartRef.current) {
            observer.observe(cartRef.current);
        }

        return () => {
            observer.disconnect();
        };
    }, [confirmedOrder]);

    const filteredProducts = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return products;
        return products.filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q)
        );
    }, [searchTerm, products]);

    const cartQuantityMap = useMemo(() => {
        const map = new Map<string, number>();
        for (const item of cart) {
            map.set(item.id, item.quantity);
        }
        return map;
    }, [cart]);

    const cartTotal = useMemo(() => {
        return cart.reduce((total, item) => total + item.price * item.quantity, 0);
    }, [cart]);

    const totalItemsCount = useMemo(() => {
        return cart.reduce((acc, item) => acc + item.quantity, 0);
    }, [cart]);

    const finalTotal = cartTotal;

    const addToCart = (product: Product) => {
        setSubmitError(null);
        setCart((prev) => {
            const existing = prev.find((item) => item.id === product.id);
            if (existing) {
                return prev.map((item) =>
                    item.id === product.id
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }
            return [...prev, { ...product, quantity: 1 }];
        });
        if (selectedProduct) setSelectedProduct(null);
    };

    const removeFromCart = (productId: string) => {
        setSubmitError(null);
        setCart((prev) => {
            const existing = prev.find((item) => item.id === productId);
            if (existing && existing.quantity > 1) {
                return prev.map((item) =>
                    item.id === productId
                        ? { ...item, quantity: item.quantity - 1 }
                        : item
                );
            }
            return prev.filter((item) => item.id !== productId);
        });
    };

    const clearCart = () => {
        if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
            syncTimerRef.current = null;
        }
        setSubmitError(null);
        setCart([]);
        localStorage.removeItem("checkout_cart");
        if (isLoggedIn) {
            clearUserCart();
        }
    };

    const scrollToCart = () => {
        document.getElementById("cart-section")?.scrollIntoView({ behavior: "smooth" });
    };

    const handleConfirmOrderClick = () => {
        if (cart.length === 0 || isSubmitting) return;

        // Si es invitado (no logueado), lo mandamos al formulario de checkout para que cargue sus datos
        if (!isLoggedIn || !customerProfile) {
            localStorage.setItem("checkout_cart", JSON.stringify(cart));
            localStorage.setItem("checkout_delivery", deliveryMethod);
            router.push(`/store/${slug}/checkout`);
            return;
        }

        // Si eligió delivery y no tiene dirección cargada, pedir que la complete
        if (deliveryMethod === "delivery" && !deliveryAddress.trim()) {
            setSubmitError("Ingresá tu dirección para poder enviarte el pedido.");
            return;
        }

        setSubmitError(null);
        setShowConfirmModal(true);
    };

    const submitConfirmedOrder = async () => {
        if (cart.length === 0 || isSubmitting || !customerProfile) return;

        // Cancelar cualquier sync pendiente del carrito para que no pise el borrado
        if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
            syncTimerRef.current = null;
        }

        setSubmitError(null);
        setIsSubmitting(true);

        try {
            const result = await createOrder(
                cart.map((item) => ({
                    id: item.id,
                    quantity: item.quantity,
                    price: item.price,
                })),
                {
                    firstName: customerProfile.firstName,
                    lastName: customerProfile.lastName,
                    email: customerProfile.email,
                    phone: customerProfile.phone,
                    address:
                        deliveryMethod === "delivery"
                            ? deliveryAddress.trim()
                            : customerProfile.address,
                    deliveryMethod,
                    store: slug,
                    note: orderNote.trim() || undefined,
                }
            );

            if (result.success && result.orderId) {
                const summary = {
                    orderId: result.orderId,
                    total: finalTotal,
                    deliveryMethod,
                    itemCount: totalItemsCount,
                };
                localStorage.removeItem("checkout_cart");
                localStorage.removeItem("checkout_delivery");
                setShowConfirmModal(false);
                setCart([]);
                setOrderNote("");
                setConfirmedOrder(summary);
                window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
                setShowConfirmModal(false);
                setSubmitError(result.error || "Hubo un error al confirmar el pedido.");
            }
        } catch {
            setShowConfirmModal(false);
            setSubmitError("Error de conexión. Intentá nuevamente.");
        } finally {
            setIsSubmitting(false);
        }
    };

    // Pantalla de Pedido Confirmado (sin saltos a otra URL)
    if (confirmedOrder) {
        return (
            <div className="min-h-screen bg-[#f6f7fb] font-sans p-4 flex items-center justify-center relative overflow-hidden">
                <div
                    className="pointer-events-none fixed inset-0 z-0"
                    style={{
                        backgroundImage:
                            "radial-gradient(at 15% 0%, rgba(16, 185, 129, 0.08) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(245, 158, 11, 0.07) 0px, transparent 45%)",
                    }}
                />
                <div className="relative z-10 max-w-md w-full bg-white/95 backdrop-blur-md p-7 sm:p-9 rounded-3xl shadow-xl border border-slate-200/85 text-center animate-fade-up">
                    <div className="w-18 h-18 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-5">
                        <CheckCircle2 className="w-10 h-10" />
                    </div>

                    <h1 className="font-display text-3xl font-extrabold text-slate-900 mb-2 tracking-tight">
                        ¡Pedido Confirmado!
                    </h1>
                    <p className="text-slate-600 text-sm sm:text-base mb-6 leading-relaxed">
                        {customerProfile?.firstName ? (
                            <>
                                Gracias <strong>{customerProfile.firstName}</strong>. Recibimos tu pedido en{" "}
                                <strong>{storeName}</strong>.
                            </>
                        ) : (
                            <>Recibimos tu pedido correctamente en <strong>{storeName}</strong>.</>
                        )}
                    </p>

                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 mb-6 text-left space-y-2.5 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">N° de Pedido</span>
                            <span className="font-mono font-bold text-slate-900">
                                #{confirmedOrder.orderId.slice(-6).toUpperCase()}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">Entrega</span>
                            <span className="font-bold text-slate-800">
                                {confirmedOrder.deliveryMethod === "delivery"
                                    ? "Envío a domicilio"
                                    : `Retiro en ${storeName}`}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">Productos</span>
                            <span className="font-bold text-slate-800">
                                {confirmedOrder.itemCount}{" "}
                                {confirmedOrder.itemCount === 1 ? "unidad" : "unidades"}
                            </span>
                        </div>
                        <div className="flex justify-between items-baseline pt-2.5 border-t border-slate-200">
                            <span className="font-bold text-slate-900">Total</span>
                            <span className="font-display text-2xl font-black text-slate-900 tabular-nums">
                                ${formatPrice(confirmedOrder.total)}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-2.5">
                        <button
                            type="button"
                            onClick={() => router.push(`/orders/${confirmedOrder.orderId}`)}
                            className="w-full flex items-center justify-center gap-2 py-3.5 bg-orange-500 text-white rounded-xl font-bold text-sm sm:text-base hover:bg-orange-600 transition-colors shadow-md shadow-orange-500/25 touch-manipulation cursor-pointer"
                        >
                            <Receipt className="w-4.5 h-4.5" />
                            Ver mi pedido
                        </button>
                        <button
                            type="button"
                            onClick={() => router.push("/")}
                            className="w-full flex items-center justify-center gap-2 py-3 bg-slate-100 text-slate-800 rounded-xl font-bold text-sm sm:text-base hover:bg-slate-200/80 transition-colors touch-manipulation cursor-pointer"
                        >
                            <Home className="w-4.5 h-4.5" />
                            Volver al inicio
                        </button>
                        <button
                            type="button"
                            onClick={() => setConfirmedOrder(null)}
                            className="w-full py-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors touch-manipulation cursor-pointer"
                        >
                            Hacer otro pedido
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f6f7fb] font-sans text-slate-900 pb-24 lg:pb-8">
            {/* Header */}
            <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3 md:gap-4">
                    <div className="flex items-center gap-2.5 md:gap-3 shrink-0">
                        <Link
                            href="/"
                            title="Volver al inicio"
                            aria-label="Volver al inicio"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-950 font-semibold text-sm transition-all touch-manipulation shadow-2xs"
                        >
                            <ArrowLeft className="w-4 h-4 shrink-0" />
                            <span className="hidden sm:inline">Inicio</span>
                        </Link>

                        <h1 className="font-display text-lg md:text-xl font-extrabold text-slate-900 tracking-tight hidden md:flex items-center gap-2">
                            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs">
                                <StoreIcon className="w-4 h-4" />
                            </span>
                            {storeName}
                        </h1>
                    </div>

                    <div className="flex-1 max-w-lg relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            placeholder="Buscar productos..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-10 py-2.5 bg-slate-100/90 rounded-xl border border-transparent focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 outline-none transition-all text-slate-900 font-medium placeholder:text-slate-400 text-sm sm:text-base"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm("")}
                                aria-label="Limpiar búsqueda"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-lg touch-manipulation cursor-pointer"
                            >
                                <X className="w-4.5 h-4.5" />
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: Product List */}
                <div className="lg:col-span-2 space-y-4">
                    {/* Compact Onboarding Tip */}
                    <div className="bg-orange-50/75 border border-orange-200/80 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs">
                        <div className="bg-orange-500 text-white p-2 rounded-xl shrink-0 shadow-xs">
                            <Info className="w-4.5 h-4.5" />
                        </div>
                        <p className="text-orange-950/90 text-sm font-medium leading-snug">
                            Tocá{" "}
                            <strong className="inline-flex items-center gap-0.5 bg-orange-500 text-white px-2 py-0.5 rounded-md text-xs mx-0.5 shadow-2xs">
                                <Plus className="w-3 h-3" /> Agregar
                            </strong>{" "}
                            en cada producto que quieras sumar a tu pedido en{" "}
                            <strong className="text-orange-950">{storeName}</strong>.
                        </p>
                    </div>

                    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/85 shadow-sm overflow-hidden">
                        {filteredProducts.length === 0 ? (
                            <div className="p-12 text-center text-slate-500 font-medium">
                                No se encontraron productos.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {filteredProducts.map((product) => {
                                    const quantityInCart = cartQuantityMap.get(product.id) || 0;

                                    return (
                                        <div
                                            key={product.id}
                                            className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                                        >
                                            {/* Product Info */}
                                            <div className="flex-1 flex gap-4 w-full">
                                                {product.image && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedProduct(product)}
                                                        className="flex-shrink-0 w-20 h-20 sm:w-22 sm:h-22 rounded-2xl bg-slate-100 overflow-hidden cursor-pointer hover:opacity-90 transition-opacity border border-slate-200/80 touch-manipulation"
                                                    >
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={product.image}
                                                            alt={product.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </button>
                                                )}

                                                <div className="flex-1 min-w-0">
                                                    <h3 className="font-display font-bold text-slate-900 text-base sm:text-lg leading-snug">
                                                        {product.name}
                                                    </h3>
                                                    {product.description && (
                                                        <p className="text-sm text-slate-500 line-clamp-2 mt-0.5">
                                                            {product.description}
                                                        </p>
                                                    )}
                                                    <div className="mt-2 font-display font-black text-slate-900 text-xl tabular-nums">
                                                        ${formatPrice(product.price)}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Add/Remove Controls */}
                                            <div className="w-full sm:w-auto flex items-center justify-end gap-3 mt-1 sm:mt-0 shrink-0">
                                                {quantityInCart > 0 ? (
                                                    <div className="flex items-center gap-2.5 bg-orange-50/80 border border-orange-200 rounded-2xl p-1 select-none">
                                                        <button
                                                            type="button"
                                                            aria-label={`Restar ${product.name}`}
                                                            onClick={() => removeFromCart(product.id)}
                                                            className="w-10 h-10 flex items-center justify-center bg-white rounded-xl text-orange-600 border border-orange-300 shadow-2xs hover:bg-orange-50 active:scale-95 transition-transform touch-manipulation select-none cursor-pointer"
                                                        >
                                                            <Minus className="w-4.5 h-4.5" />
                                                        </button>
                                                        <span className="font-display font-black text-slate-900 text-lg min-w-[2rem] text-center tabular-nums">
                                                            {quantityInCart}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            aria-label={`Sumar ${product.name}`}
                                                            onClick={() => addToCart(product)}
                                                            className="w-10 h-10 flex items-center justify-center bg-orange-500 text-white rounded-xl shadow-sm shadow-orange-500/25 hover:bg-orange-600 active:scale-95 transition-transform touch-manipulation select-none cursor-pointer"
                                                        >
                                                            <Plus className="w-4.5 h-4.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => addToCart(product)}
                                                        className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 bg-orange-500 text-white hover:bg-orange-600 active:scale-[0.98] font-bold text-sm rounded-xl transition-all shadow-sm shadow-orange-500/25 touch-manipulation select-none cursor-pointer"
                                                    >
                                                        <Plus className="w-4 h-4" />
                                                        <span>Agregar</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column: Cart Sidebar + Direct Confirmation */}
                <div id="cart-section" ref={cartRef} className="lg:col-span-1 scroll-mt-24">
                    <div className="lg:sticky lg:top-20 bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/85 shadow-lg shadow-slate-900/[0.04] flex flex-col lg:max-h-[calc(100vh-6rem)] overflow-hidden">
                        {/* Cart Header */}
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-orange-50/40">
                            <h2 className="font-display font-extrabold text-lg flex items-center gap-2.5 text-slate-900">
                                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs">
                                    <ShoppingBag className="w-4 h-4" />
                                </span>
                                Tu Pedido
                            </h2>
                            {cart.length > 0 && (
                                <button
                                    type="button"
                                    onClick={clearCart}
                                    className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 transition-colors touch-manipulation cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Vaciar
                                </button>
                            )}
                        </div>

                        {/* Delivery Method Selector */}
                        <div className="p-4 border-b border-slate-100 space-y-3">
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDeliveryMethod("pickup");
                                        setSubmitError(null);
                                    }}
                                    className={`p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all touch-manipulation select-none cursor-pointer ${
                                        deliveryMethod === "pickup"
                                            ? "border-orange-500 bg-orange-50 text-orange-800 shadow-2xs"
                                            : "border-slate-200 hover:border-slate-300 text-slate-500 hover:bg-slate-50"
                                    }`}
                                >
                                    <StoreIcon
                                        className={`w-5 h-5 ${
                                            deliveryMethod === "pickup"
                                                ? "text-orange-600"
                                                : "text-slate-400"
                                        }`}
                                    />
                                    <span className="text-xs font-bold uppercase tracking-wider">
                                        Retiro
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDeliveryMethod("delivery");
                                        setSubmitError(null);
                                    }}
                                    className={`p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all touch-manipulation select-none cursor-pointer ${
                                        deliveryMethod === "delivery"
                                            ? "border-orange-500 bg-orange-50 text-orange-800 shadow-2xs"
                                            : "border-slate-200 hover:border-slate-300 text-slate-500 hover:bg-slate-50"
                                    }`}
                                >
                                    <Truck
                                        className={`w-5 h-5 ${
                                            deliveryMethod === "delivery"
                                                ? "text-orange-600"
                                                : "text-slate-400"
                                        }`}
                                    />
                                    <span className="text-xs font-bold uppercase tracking-wider">
                                        Envío
                                    </span>
                                </button>
                            </div>

                            {/* Inline address preview/edit when delivery is selected for logged-in user */}
                            {isLoggedIn && deliveryMethod === "delivery" && (
                                <div className="space-y-1.5 pt-1">
                                    <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                                        Dirección de envío
                                    </label>
                                    <input
                                        type="text"
                                        value={deliveryAddress}
                                        onChange={(e) => {
                                            setDeliveryAddress(e.target.value);
                                            if (submitError) setSubmitError(null);
                                        }}
                                        placeholder="Ej. Av. Corrientes 1234"
                                        className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none transition-all font-medium text-slate-900"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Cart Items List */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[160px] max-h-[42vh] lg:max-h-none">
                            {cart.length === 0 ? (
                                <div className="h-full py-10 flex flex-col items-center justify-center text-slate-400 space-y-2.5">
                                    <ShoppingBag className="w-11 h-11 opacity-50" />
                                    <p className="font-medium text-sm">Tu pedido está vacío</p>
                                </div>
                            ) : (
                                cart.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-col gap-2 p-3 bg-slate-50/70 rounded-2xl border border-slate-200/70"
                                    >
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="min-w-0">
                                                <p className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                                                    {item.name}
                                                </p>
                                                <p className="text-slate-500 text-xs font-mono font-medium mt-0.5">
                                                    ${formatPrice(item.price)} c/u
                                                </p>
                                            </div>
                                            <span className="font-mono font-bold text-slate-900 text-sm shrink-0 tabular-nums">
                                                ${formatPrice(item.price * item.quantity)}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-end">
                                            <div className="flex items-center gap-2 bg-orange-50/70 border border-orange-200 rounded-xl p-0.5 select-none">
                                                <button
                                                    type="button"
                                                    aria-label={`Restar ${item.name}`}
                                                    onClick={() => removeFromCart(item.id)}
                                                    className="w-7 h-7 flex items-center justify-center bg-white rounded-lg text-orange-600 border border-orange-200 hover:bg-orange-50 active:scale-95 transition-transform touch-manipulation select-none cursor-pointer"
                                                >
                                                    <Minus className="w-3.5 h-3.5" />
                                                </button>
                                                <span className="font-mono font-bold text-slate-900 text-xs min-w-[1.25rem] text-center tabular-nums">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    aria-label={`Sumar ${item.name}`}
                                                    onClick={() => addToCart(item)}
                                                    className="w-7 h-7 flex items-center justify-center bg-orange-500 text-white rounded-lg hover:bg-orange-600 active:scale-95 transition-transform touch-manipulation select-none cursor-pointer"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Optional Note + Totals + Confirm Button */}
                        <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200/80 space-y-3.5">
                            {isLoggedIn && cart.length > 0 && (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                                        <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                                        Nota para el pedido (opcional)
                                    </label>
                                    <textarea
                                        value={orderNote}
                                        onChange={(e) => setOrderNote(e.target.value)}
                                        rows={2}
                                        placeholder="Ej. Aclaración de horario, timbre, etc."
                                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none resize-none transition-all font-medium text-slate-900 placeholder:text-slate-400"
                                    />
                                </div>
                            )}

                            <div className="flex justify-between items-baseline">
                                <span className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500">
                                    Total Final
                                </span>
                                <span className="font-display text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                                    ${formatPrice(finalTotal)}
                                </span>
                            </div>

                            {submitError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>{submitError}</span>
                                </div>
                            )}

                            <button
                                type="button"
                                disabled={cart.length === 0 || isSubmitting}
                                onClick={handleConfirmOrderClick}
                                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-base transition-all disabled:opacity-45 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 active:scale-[0.98] flex items-center justify-center gap-2 touch-manipulation select-none cursor-pointer"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Confirmando...
                                    </>
                                ) : (
                                    "Confirmar Pedido"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </main>

            {/* Product Detail Modal via Portal */}
            {selectedProduct &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-900/50 backdrop-blur-sm"
                        onClick={() => setSelectedProduct(null)}
                    >
                        <div
                            className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="relative h-72 w-full bg-zinc-100">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={selectedProduct.image || ""}
                                    alt={selectedProduct.name}
                                    className="w-full h-full object-cover"
                                />
                                <button
                                    type="button"
                                    onClick={() => setSelectedProduct(null)}
                                    className="absolute top-4 right-4 p-2 bg-white/90 hover:bg-white text-zinc-900 rounded-full shadow-md backdrop-blur-md transition-colors touch-manipulation"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="p-8 space-y-5">
                                <div>
                                    <div className="mb-2">
                                        <span className="font-mono text-3xl font-black text-slate-900">
                                            ${formatPrice(selectedProduct.price)}
                                        </span>
                                    </div>
                                    <h2 className="text-2xl font-black text-zinc-900 mb-2 leading-tight">
                                        {selectedProduct.name}
                                    </h2>
                                    <p className="text-zinc-500 font-medium leading-relaxed">
                                        {selectedProduct.description}
                                    </p>
                                </div>

                                <div className="pt-4 flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedProduct(null)}
                                        className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors touch-manipulation cursor-pointer"
                                    >
                                        Volver
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => addToCart(selectedProduct)}
                                        className="flex-[2] py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl shadow-md shadow-orange-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-base touch-manipulation cursor-pointer"
                                    >
                                        <ShoppingBag className="w-5 h-5" />
                                        Sumar al Pedido
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {/* Order Confirmation Safeguard Modal */}
            {showConfirmModal &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
                        onClick={() => !isSubmitting && setShowConfirmModal(false)}
                    >
                        <div
                            className="bg-white rounded-3xl shadow-2xl border border-zinc-200 max-w-md w-full p-6 sm:p-7 space-y-5"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                                        <ShoppingBag className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h2 className="font-display text-xl font-extrabold text-slate-900">
                                            ¿Confirmar pedido?
                                        </h2>
                                        <p className="text-sm text-zinc-500 font-medium">
                                            Revisá los datos antes de enviarlo
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => setShowConfirmModal(false)}
                                    className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer disabled:opacity-40"
                                    aria-label="Cerrar"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="bg-zinc-50 border border-zinc-200/80 rounded-2xl p-4 space-y-2.5 text-sm">
                                <div className="flex justify-between gap-2">
                                    <span className="text-zinc-500 font-medium">Sucursal</span>
                                    <span className="font-bold text-slate-900">{storeName}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <span className="text-zinc-500 font-medium">Productos</span>
                                    <span className="font-bold text-slate-900">
                                        {cart.length} {cart.length === 1 ? "ítem" : "ítems"} ({totalItemsCount}{" "}
                                        {totalItemsCount === 1 ? "u." : "u."})
                                    </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <span className="text-zinc-500 font-medium">Modalidad</span>
                                    <span className="font-bold text-slate-900">
                                        {deliveryMethod === "delivery"
                                            ? "Envío a domicilio"
                                            : "Retiro en sucursal"}
                                    </span>
                                </div>
                                {deliveryMethod === "delivery" && deliveryAddress.trim() && (
                                    <div className="flex justify-between gap-2">
                                        <span className="text-zinc-500 font-medium shrink-0">Dirección</span>
                                        <span className="font-semibold text-slate-800 text-right">
                                            {deliveryAddress.trim()}
                                        </span>
                                    </div>
                                )}
                                {orderNote.trim() && (
                                    <div className="flex justify-between gap-2">
                                        <span className="text-zinc-500 font-medium shrink-0">Nota</span>
                                        <span className="font-medium text-slate-700 text-right line-clamp-2">
                                            {orderNote.trim()}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between items-baseline pt-2.5 border-t border-zinc-200">
                                    <span className="font-bold text-slate-900 text-base">Total Final</span>
                                    <span className="font-mono text-2xl font-black text-emerald-700">
                                        ${formatPrice(finalTotal)}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => setShowConfirmModal(false)}
                                    className="flex-1 py-3 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
                                >
                                    Volver a revisar
                                </button>
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={submitConfirmedOrder}
                                    className="flex-[1.4] py-3 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-sm shadow-md shadow-green-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Confirmando...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="w-4 h-4" />
                                            Sí, confirmar pedido
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {/* Floating Mobile Cart Bar */}
            {cart.length > 0 && !isCartVisible && (
                <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
                    <button
                        type="button"
                        onClick={scrollToCart}
                        className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-2xl shadow-2xl shadow-orange-500/30 p-3.5 flex items-center justify-between transition-all active:scale-[0.98] border border-orange-400/50 touch-manipulation select-none cursor-pointer"
                    >
                        <div className="flex items-center gap-3">
                            <div className="bg-white text-orange-600 px-3 py-1 rounded-xl font-display font-black text-sm shadow-xs">
                                {totalItemsCount} {totalItemsCount === 1 ? "ítem" : "ítems"}
                            </div>
                            <span className="font-display font-bold text-base">Ver Pedido</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <span className="font-display font-black text-xl tracking-tight tabular-nums">
                                ${formatPrice(finalTotal)}
                            </span>
                            <div className="bg-white/20 p-2 rounded-xl hidden sm:block">
                                <ShoppingBag className="w-4.5 h-4.5 text-white" />
                            </div>
                        </div>
                    </button>
                </div>
            )}
        </div>
    );
}
