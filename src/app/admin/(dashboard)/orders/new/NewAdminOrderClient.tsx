"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    Search,
    User,
    Store,
    Calendar,
    Plus,
    Minus,
    Trash2,
    ShoppingBag,
    CheckCircle2,
    AlertCircle,
    Loader2,
    X,
    Phone,
    MapPin,
} from "lucide-react";
import { createAdminOrder } from "@/actions/admin/order-actions";

interface CustomerOption {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    assignedStore: string;
}

interface ProductOption {
    id: string;
    name: string;
    price: number;
    provider: string | null;
    packageType: string | null;
    packageQuantity: number | null;
    stock: number;
    isStockTracked: boolean;
}

interface CycleOption {
    id: string;
    name: string;
    status: string;
}

interface StoreOption {
    slug: string;
    name: string;
    isActive: boolean;
}

interface NewAdminOrderClientProps {
    customers: CustomerOption[];
    products: ProductOption[];
    cycles: CycleOption[];
    stores: StoreOption[];
}

export default function NewAdminOrderClient({
    customers,
    products,
    cycles,
    stores,
}: NewAdminOrderClientProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const defaultCycle = cycles.find((c) => c.status === "OPEN") || cycles[0] || null;
    const defaultStoreSlug = stores[0]?.slug || "alsina";

    // Customer selection state
    const [customerSearch, setCustomerSearch] = useState("");
    const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);
    const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);

    // Order settings
    const [storeSlug, setStoreSlug] = useState<string>(defaultStoreSlug);
    const [cycleId, setCycleId] = useState<string>(defaultCycle?.id || "");

    // Product picker & cart state
    const [productSearch, setProductSearch] = useState("");
    const [cart, setCart] = useState<Record<string, number>>({});
    const [error, setError] = useState<string | null>(null);

    const filteredCustomers = useMemo(() => {
        const q = customerSearch.trim().toLowerCase();
        if (!q) return customers.slice(0, 20);
        return customers
            .filter(
                (c) =>
                    c.name.toLowerCase().includes(q) ||
                    (c.email || "").toLowerCase().includes(q) ||
                    (c.phone || "").toLowerCase().includes(q) ||
                    (c.address || "").toLowerCase().includes(q)
            )
            .slice(0, 25);
    }, [customers, customerSearch]);

    const filteredProducts = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        if (!q) return products.slice(0, 40);
        return products
            .filter(
                (p) =>
                    p.name.toLowerCase().includes(q) ||
                    (p.provider || "").toLowerCase().includes(q)
            )
            .slice(0, 50);
    }, [products, productSearch]);

    const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

    const cartItems = useMemo(() => {
        return Object.entries(cart)
            .filter(([, qty]) => qty > 0)
            .map(([productId, quantity]) => {
                const product = productMap.get(productId);
                if (!product) return null;
                return {
                    product,
                    quantity,
                    subtotal: product.price * quantity,
                };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);
    }, [cart, productMap]);

    const totalAmount = useMemo(
        () => cartItems.reduce((sum, item) => sum + item.subtotal, 0),
        [cartItems]
    );

    const handleSelectCustomer = (customer: CustomerOption) => {
        setSelectedCustomer(customer);
        setCustomerSearch("");
        setIsCustomerDropdownOpen(false);
        setError(null);

        // Auto-select customer's assigned store if it's a valid store
        const validStore = stores.find((s) => s.slug === customer.assignedStore);
        if (validStore) {
            setStoreSlug(validStore.slug);
        }
    };

    const setProductQty = (productId: string, nextQty: number) => {
        setCart((prev) => {
            if (nextQty <= 0) {
                const copy = { ...prev };
                delete copy[productId];
                return copy;
            }
            return { ...prev, [productId]: nextQty };
        });
    };

    const handleSubmit = () => {
        setError(null);
        if (!selectedCustomer) {
            setError("Primero elegí a qué cliente querés asignarle el pedido.");
            return;
        }
        if (!cycleId) {
            setError("Seleccioná un ciclo comunitario.");
            return;
        }
        if (cartItems.length === 0) {
            setError("Agregá al menos un producto al pedido.");
            return;
        }

        startTransition(async () => {
            const res = await createAdminOrder({
                customerId: selectedCustomer.id,
                store: storeSlug,
                cycleId,
                status: "PENDING",
                items: cartItems.map((i) => ({
                    productId: i.product.id,
                    quantity: i.quantity,
                })),
            });

            if (!res.success || !res.orderId) {
                setError(res.error || "No se pudo crear el pedido.");
                return;
            }

            router.push(`/admin/orders/${res.orderId}`);
            router.refresh();
        });
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200/70 pb-5 dark:border-white/[0.06] animate-fade-up">
                <div className="flex items-center gap-3">
                    <Link
                        href="/admin/orders"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200/80 bg-white text-zinc-600 hover:border-indigo-500/30 hover:text-indigo-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <div>
                        <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
                            Nuevo Pedido Manual
                        </h1>
                        <p className="text-xs md:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                            Cargá un pedido a nombre de un cliente específico
                        </p>
                    </div>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Customer + Product Picker */}
                <div className="lg:col-span-7 space-y-6">
                    {/* Step 1: Customer & Order Settings */}
                    <section className="premium-card animate-fade-up stagger-1 rounded-2xl p-5 space-y-4 relative z-20">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300">
                                1
                            </span>
                            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                Cliente y Sucursal
                            </h2>
                        </div>

                        {selectedCustomer ? (
                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        <p className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                                            {selectedCustomer.name}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                                        {selectedCustomer.phone && (
                                            <span className="inline-flex items-center gap-1 font-mono">
                                                <Phone className="w-3 h-3" />
                                                {selectedCustomer.phone}
                                            </span>
                                        )}
                                        {selectedCustomer.address && (
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin className="w-3 h-3" />
                                                {selectedCustomer.address}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedCustomer(null)}
                                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-600 hover:bg-white/70 dark:text-zinc-300 dark:hover:bg-white/10 shrink-0"
                                >
                                    Cambiar
                                </button>
                            </div>
                        ) : (
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                                <input
                                    type="text"
                                    value={customerSearch}
                                    onFocus={() => setIsCustomerDropdownOpen(true)}
                                    onChange={(e) => {
                                        setCustomerSearch(e.target.value);
                                        setIsCustomerDropdownOpen(true);
                                    }}
                                    placeholder="Buscar cliente por nombre, teléfono, email o dirección..."
                                    className="w-full rounded-xl border border-zinc-200/80 bg-zinc-50/80 pl-10 pr-9 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                                />
                                {customerSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setCustomerSearch("")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}

                                {isCustomerDropdownOpen && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-10"
                                            onClick={() => setIsCustomerDropdownOpen(false)}
                                        />
                                        <div className="absolute left-0 right-0 top-full mt-2 z-20 max-h-64 overflow-y-auto rounded-xl border border-zinc-200/90 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#121521]">
                                            {filteredCustomers.length === 0 ? (
                                                <p className="p-4 text-center text-xs text-zinc-500">
                                                    No se encontraron clientes.
                                                </p>
                                            ) : (
                                                filteredCustomers.map((c) => (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => handleSelectCustomer(c)}
                                                        className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors"
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                                                {c.name}
                                                            </p>
                                                            <p className="text-[11px] text-zinc-400 truncate">
                                                                {c.address || c.email || c.phone || "Sin datos extra"}
                                                            </p>
                                                        </div>
                                                        <span className="shrink-0 rounded-full bg-zinc-100 dark:bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] capitalize text-zinc-600 dark:text-zinc-300">
                                                            {c.assignedStore}
                                                        </span>
                                                    </button>
                                                ))
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* Store & Cycle Selectors */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div className="space-y-1.5">
                                <label className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                                    <Store className="w-3.5 h-3.5" />
                                    Sucursal del pedido
                                </label>
                                <select
                                    value={storeSlug}
                                    onChange={(e) => setStoreSlug(e.target.value)}
                                    className="w-full rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                                >
                                    {stores.map((s) => (
                                        <option key={s.slug} value={s.slug} className="text-zinc-900">
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5" />
                                    Ciclo comunitario
                                </label>
                                <select
                                    value={cycleId}
                                    onChange={(e) => setCycleId(e.target.value)}
                                    className="w-full rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                                >
                                    {cycles.map((c) => (
                                        <option key={c.id} value={c.id} className="text-zinc-900">
                                            {c.name} {c.status === "OPEN" ? "(Abierto)" : "(Cerrado)"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </section>

                    {/* Step 2: Product Picker */}
                    <section className="premium-card animate-fade-up stagger-2 rounded-2xl p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300">
                                    2
                                </span>
                                <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                    Agregar Productos
                                </h2>
                            </div>
                            <span className="font-mono text-[11px] text-zinc-400">
                                {products.length} activos en catálogo
                            </span>
                        </div>

                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                            <input
                                type="text"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Buscar producto o proveedor..."
                                className="w-full rounded-xl border border-zinc-200/80 bg-zinc-50/80 pl-10 pr-9 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                            />
                            {productSearch && (
                                <button
                                    type="button"
                                    onClick={() => setProductSearch("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="max-h-[440px] overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05] rounded-xl border border-zinc-200/70 dark:border-white/[0.06]">
                            {filteredProducts.length === 0 ? (
                                <p className="p-8 text-center text-xs text-zinc-500">
                                    No se encontraron productos con esa búsqueda.
                                </p>
                            ) : (
                                filteredProducts.map((p) => {
                                    const qty = cart[p.id] || 0;
                                    return (
                                        <div
                                            key={p.id}
                                            className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                                                qty > 0
                                                    ? "bg-indigo-50/50 dark:bg-indigo-500/[0.08]"
                                                    : "hover:bg-zinc-50 dark:hover:bg-white/[0.02]"
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                                    {p.name}
                                                </p>
                                                <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-zinc-400">
                                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                                        ${p.price.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                                    </span>
                                                    {p.packageType && (
                                                        <span>
                                                            · {p.packageType}
                                                            {p.packageQuantity && p.packageQuantity > 1
                                                                ? ` ×${p.packageQuantity}`
                                                                : ""}
                                                        </span>
                                                    )}
                                                    {p.provider && <span>· {p.provider}</span>}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {qty > 0 ? (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => setProductQty(p.id, qty - 1)}
                                                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200"
                                                        >
                                                            <Minus className="w-3.5 h-3.5" />
                                                        </button>
                                                        <span className="w-7 text-center font-mono text-sm font-bold text-zinc-900 dark:text-white">
                                                            {qty}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setProductQty(p.id, qty + 1)}
                                                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-500"
                                                        >
                                                            <Plus className="w-3.5 h-3.5" />
                                                        </button>
                                                    </>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setProductQty(p.id, 1)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                        Agregar
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </section>
                </div>

                {/* Right Column: Sticky Order Summary */}
                <aside className="lg:col-span-5 lg:sticky lg:top-6">
                    <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-5 space-y-5">
                        <div className="flex items-center justify-between border-b border-zinc-200/70 pb-4 dark:border-white/[0.06]">
                            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                                <ShoppingBag className="w-5 h-5 text-indigo-500" />
                                Resumen del Pedido
                            </h2>
                            <span className="font-mono text-xs text-zinc-400">
                                {cartItems.length} {cartItems.length === 1 ? "ítem" : "ítems"}
                            </span>
                        </div>

                        {selectedCustomer ? (
                            <div className="flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-white/[0.03] rounded-xl px-3.5 py-2.5 border border-zinc-200/60 dark:border-white/[0.06]">
                                <User className="w-4 h-4 text-indigo-500 shrink-0" />
                                <span className="truncate">
                                    Para: <strong className="text-zinc-900 dark:text-white">{selectedCustomer.name}</strong>
                                </span>
                            </div>
                        ) : (
                            <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 rounded-xl px-3.5 py-2.5 border border-amber-500/20">
                                Elegí un cliente en el Paso 1 para asignar este pedido.
                            </p>
                        )}

                        {cartItems.length === 0 ? (
                            <div className="py-10 text-center text-xs text-zinc-400">
                                Todavía no agregaste productos.
                            </div>
                        ) : (
                            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-white/[0.05]">
                                {cartItems.map(({ product, quantity, subtotal }) => (
                                    <div
                                        key={product.id}
                                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                                {product.name}
                                            </p>
                                            <p className="font-mono text-[11px] text-zinc-400">
                                                {quantity} × $
                                                {product.price.toLocaleString("es-AR", {
                                                    maximumFractionDigits: 0,
                                                })}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-white">
                                                ${subtotal.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setProductQty(product.id, 0)}
                                                className="p-1 text-zinc-400 hover:text-rose-500 transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="border-t border-zinc-200/70 pt-4 dark:border-white/[0.06] space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="font-display text-base font-bold text-zinc-700 dark:text-zinc-300">
                                    Total
                                </span>
                                <span className="font-mono tabular-nums text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                                    ${totalAmount.toLocaleString("es-AR", { maximumFractionDigits: 0 })}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={isPending || !selectedCustomer || cartItems.length === 0}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-40 disabled:hover:translate-y-0"
                            >
                                {isPending ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <CheckCircle2 className="w-4 h-4" />
                                )}
                                {selectedCustomer
                                    ? `Crear Pedido para ${selectedCustomer.name.split(" ")[0]}`
                                    : "Crear Pedido"}
                            </button>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}
