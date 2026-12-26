"use client";

import { useState, useMemo, useTransition } from "react";
import PageHeader from "@/components/admin/PageHeader";
import CustomerLeafletMap, { MapCustomerPoint } from "@/components/admin/CustomerLeafletMap";
import AddressAutocomplete from "@/components/admin/AddressAutocomplete";
import {
    AddressSuggestion,
    saveCustomerGeolocation,
} from "@/actions/admin/geocode-actions";
import {
    Map as MapIcon,
    Wand2,
    CheckCircle2,
    SkipForward,
    MapPin,
    Phone,
    Store,
    Loader2,
    Users,
    AlertCircle,
} from "lucide-react";

export interface CustomerMapItem {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    formattedAddress: string | null;
    neighborhood: string | null;
    lat: number | null;
    lng: number | null;
    assignedStore: string;
    isActive: boolean;
    orderedInCurrentCycle: boolean;
}

interface CustomersMapClientProps {
    initialCustomers: CustomerMapItem[];
    activeCycleName: string | null;
}

export default function CustomersMapClient({
    initialCustomers,
    activeCycleName,
}: CustomersMapClientProps) {
    const [customers, setCustomers] = useState<CustomerMapItem[]>(initialCustomers);
    const [activeTab, setActiveTab] = useState<"map" | "normalize">("map");

    // Map filters
    const [storeFilter, setStoreFilter] = useState<"all" | "alsina" | "malabia">("all");
    const [colorMode, setColorMode] = useState<"store" | "activity">("store");

    // Normalization assistant state
    const [queueIndex, setQueueIndex] = useState(0);
    const [selectedSuggestion, setSelectedSuggestion] = useState<AddressSuggestion | null>(null);
    const [isSaving, startTransition] = useTransition();
    const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const geocodedCustomers = useMemo<MapCustomerPoint[]>(() => {
        return customers
            .filter(
                (c): c is CustomerMapItem & { lat: number; lng: number } =>
                    typeof c.lat === "number" && typeof c.lng === "number"
            )
            .filter((c) => (storeFilter === "all" ? true : c.assignedStore === storeFilter));
    }, [customers, storeFilter]);

    const pendingCustomers = useMemo(() => {
        return customers.filter((c) => c.lat === null || c.lng === null);
    }, [customers]);

    const currentPending = pendingCustomers[queueIndex] || pendingCustomers[0] || null;
    const totalCount = customers.length;
    const geocodedTotal = customers.length - pendingCustomers.length;
    const progressPct = totalCount > 0 ? Math.round((geocodedTotal / totalCount) * 100) : 0;

    const handleConfirmNormalization = () => {
        if (!currentPending || !selectedSuggestion) return;
        setStatusMsg(null);

        startTransition(async () => {
            const res = await saveCustomerGeolocation(currentPending.id, {
                formattedAddress: selectedSuggestion.formattedAddress,
                neighborhood: selectedSuggestion.isCaba
                    ? "CABA"
                    : selectedSuggestion.partido || selectedSuggestion.locality,
                lat: selectedSuggestion.lat,
                lng: selectedSuggestion.lng,
                updateRawAddress: true,
            });

            if (!res.success) {
                setStatusMsg({ type: "error", text: res.error || "No se pudo guardar" });
                return;
            }

            setCustomers((prev) =>
                prev.map((c) =>
                    c.id === currentPending.id
                        ? {
                              ...c,
                              address: selectedSuggestion.formattedAddress,
                              formattedAddress: selectedSuggestion.formattedAddress,
                              neighborhood: selectedSuggestion.isCaba
                                  ? "CABA"
                                  : selectedSuggestion.partido || selectedSuggestion.locality,
                              lat: selectedSuggestion.lat,
                              lng: selectedSuggestion.lng,
                          }
                        : c
                )
            );
            setSelectedSuggestion(null);
            setStatusMsg({
                type: "success",
                text: `Ubicación guardada para ${currentPending.name}`,
            });
            // Keep index within bounds of remaining pending list
            setQueueIndex((prev) => (prev >= pendingCustomers.length - 1 ? 0 : prev));
        });
    };

    const handleSkip = () => {
        setSelectedSuggestion(null);
        setStatusMsg(null);
        if (pendingCustomers.length <= 1) return;
        setQueueIndex((prev) => (prev + 1) % pendingCustomers.length);
    };

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
            <PageHeader
                title="Mapa y Direcciones"
                subtitle="Normalizá direcciones con USIG (GCBA) y visualizá tus clientes en el mapa"
                actionLabel="Ver Lista de Clientes"
                actionHref="/admin/customers"
            />

            {/* KPI & Progress Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="premium-card animate-fade-up stagger-1 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Total Clientes
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {totalCount}
                        </p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <Users className="w-5 h-5" />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-2 rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                                Ubicados en Mapa
                            </p>
                            <p className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                                {geocodedTotal}{" "}
                                <span className="text-xs font-medium text-zinc-400">({progressPct}%)</span>
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="mt-3 h-1.5 w-full rounded-full bg-zinc-200/70 dark:bg-white/[0.06] overflow-hidden">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                </div>

                <div className="premium-card animate-fade-up stagger-3 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-amber-600 dark:text-amber-400">
                            Pendientes de Normalizar
                        </p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white mt-0.5">
                            {pendingCustomers.length}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setActiveTab("normalize")}
                        className="rounded-xl bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300 transition-colors"
                    >
                        Normalizar →
                    </button>
                </div>
            </div>

            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-white/80 p-1 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.04]">
                    <button
                        type="button"
                        onClick={() => setActiveTab("map")}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                            activeTab === "map"
                                ? "bg-indigo-600 text-white shadow-sm"
                                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        }`}
                    >
                        <MapIcon className="w-4 h-4" />
                        Mapa Interactivo ({geocodedTotal})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("normalize")}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                            activeTab === "normalize"
                                ? "bg-indigo-600 text-white shadow-sm"
                                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        }`}
                    >
                        <Wand2 className="w-4 h-4" />
                        Asistente de Direcciones ({pendingCustomers.length})
                    </button>
                </div>

                {activeTab === "map" && (
                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Store filter */}
                        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-white/80 p-1 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]">
                            {(
                                [
                                    { id: "all", label: "Todas" },
                                    { id: "alsina", label: "Alsina" },
                                    { id: "malabia", label: "Malabia" },
                                ] as const
                            ).map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setStoreFilter(f.id)}
                                    className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                                        storeFilter === f.id
                                            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                                            : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        {/* Color mode */}
                        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-white/80 p-1 text-xs dark:border-white/[0.08] dark:bg-white/[0.04]">
                            <button
                                type="button"
                                onClick={() => setColorMode("store")}
                                className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                                    colorMode === "store"
                                        ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                        : "text-zinc-500 dark:text-zinc-400"
                                }`}
                            >
                                Por Sucursal
                            </button>
                            <button
                                type="button"
                                onClick={() => setColorMode("activity")}
                                className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                                    colorMode === "activity"
                                        ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                        : "text-zinc-500 dark:text-zinc-400"
                                }`}
                            >
                                Por Ciclo {activeCycleName ? `(${activeCycleName})` : ""}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {activeTab === "map" ? (
                <div className="space-y-4 animate-fade-up">
                    {/* Legend */}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
                        {colorMode === "store" ? (
                            <>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-3 w-3 rounded-full bg-violet-500 ring-2 ring-white dark:ring-zinc-900" />
                                    Sucursal Malabia
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-3 w-3 rounded-full bg-orange-500 ring-2 ring-white dark:ring-zinc-900" />
                                    Sucursal Alsina
                                </span>
                            </>
                        ) : (
                            <>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-900" />
                                    Pidió en este ciclo
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-3 w-3 rounded-full bg-rose-500 ring-2 ring-white dark:ring-zinc-900" />
                                    Sin pedido en este ciclo
                                </span>
                            </>
                        )}
                        <span className="ml-auto font-mono text-[11px] text-zinc-400">
                            Mostrando {geocodedCustomers.length} pines en el mapa
                        </span>
                    </div>

                    <CustomerLeafletMap
                        customers={geocodedCustomers}
                        colorMode={colorMode}
                        heightClass="h-[560px]"
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-up">
                    {/* Left: Normalization Queue Card */}
                    <div className="lg:col-span-5 space-y-4">
                        {!currentPending ? (
                            <div className="premium-card rounded-2xl p-8 text-center">
                                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                                <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                                    ¡Todos los clientes están normalizados!
                                </h3>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                                    Ya podés ver a toda tu base ubicada en el mapa interactivo.
                                </p>
                            </div>
                        ) : (
                            <div className="premium-card rounded-2xl p-6 space-y-5">
                                <div className="flex items-center justify-between border-b border-zinc-200/70 pb-4 dark:border-white/[0.06]">
                                    <div>
                                        <span className="font-mono text-[10px] uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                                            Pendiente {Math.min(queueIndex + 1, pendingCustomers.length)} de{" "}
                                            {pendingCustomers.length}
                                        </span>
                                        <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-white mt-0.5">
                                            {currentPending.name}
                                        </h3>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold capitalize text-zinc-700 dark:bg-white/[0.06] dark:text-zinc-300">
                                        <Store className="w-3.5 h-3.5" />
                                        {currentPending.assignedStore}
                                    </span>
                                </div>

                                <div className="space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                                    <div className="flex items-center gap-2">
                                        <Phone className="w-3.5 h-3.5" />
                                        <span>{currentPending.phone || "Sin teléfono"}</span>
                                    </div>
                                    <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/80 p-3 dark:border-white/[0.06] dark:bg-white/[0.03]">
                                        <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400 block mb-1">
                                            Texto guardado actualmente
                                        </span>
                                        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                            {currentPending.address?.trim() || "(Sin dirección cargada)"}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                                        Buscar dirección exacta (USIG CABA / AMBA)
                                    </label>
                                    <AddressAutocomplete
                                        key={currentPending.id}
                                        initialQuery={currentPending.address || ""}
                                        autoSearchOnMount={Boolean(currentPending.address?.trim())}
                                        onSelect={(suggestion) => {
                                            setSelectedSuggestion(suggestion);
                                            setStatusMsg(null);
                                        }}
                                    />
                                </div>

                                {selectedSuggestion && (
                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
                                        <div className="flex items-start gap-2">
                                            <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                            <div>
                                                <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                                                    {selectedSuggestion.formattedAddress}
                                                </p>
                                                <p className="font-mono text-[10px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
                                                    Lat {selectedSuggestion.lat.toFixed(5)} · Lng{" "}
                                                    {selectedSuggestion.lng.toFixed(5)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {statusMsg && (
                                    <div
                                        className={`flex items-center gap-2 rounded-xl p-3 text-xs font-medium ${
                                            statusMsg.type === "success"
                                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                                : "bg-red-500/10 text-red-700 dark:text-red-300"
                                        }`}
                                    >
                                        {statusMsg.type === "success" ? (
                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                        ) : (
                                            <AlertCircle className="w-4 h-4 shrink-0" />
                                        )}
                                        {statusMsg.text}
                                    </div>
                                )}

                                <div className="flex items-center gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={handleConfirmNormalization}
                                        disabled={!selectedSuggestion || isSaving}
                                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white px-4 py-2.5 text-sm font-semibold shadow-md shadow-indigo-500/20 transition-all disabled:opacity-40"
                                    >
                                        {isSaving ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <CheckCircle2 className="w-4 h-4" />
                                        )}
                                        Confirmar y Siguiente
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSkip}
                                        disabled={pendingCustomers.length <= 1 || isSaving}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200/80 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 disabled:opacity-40"
                                    >
                                        Omitir
                                        <SkipForward className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right: Live Preview Map */}
                    <div className="lg:col-span-7">
                        <CustomerLeafletMap
                            customers={geocodedCustomers}
                            colorMode="store"
                            previewPoint={
                                selectedSuggestion
                                    ? {
                                          lat: selectedSuggestion.lat,
                                          lng: selectedSuggestion.lng,
                                          label: selectedSuggestion.formattedAddress,
                                      }
                                    : null
                            }
                            heightClass="h-[520px]"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
