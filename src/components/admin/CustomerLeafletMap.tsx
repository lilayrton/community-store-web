"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

export interface MapCustomerPoint {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    formattedAddress: string | null;
    neighborhood: string | null;
    assignedStore: string;
    lat: number;
    lng: number;
    orderedInCurrentCycle: boolean;
}

interface CustomerLeafletMapProps {
    customers: MapCustomerPoint[];
    colorMode: "store" | "activity";
    previewPoint?: { lat: number; lng: number; label: string } | null;
    heightClass?: string;
}

const CABA_CENTER: [number, number] = [-34.6037, -58.3816];

export default function CustomerLeafletMap({
    customers,
    colorMode,
    previewPoint = null,
    heightClass = "h-[540px]",
}: CustomerLeafletMapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<any>(null);
    const leafletRef = useRef<any>(null);
    const markersLayerRef = useRef<any>(null);
    const previewLayerRef = useRef<any>(null);
    const [mapReady, setMapReady] = useState(false);

    // Initialize Leaflet map and OpenStreetMap tile layer together (no race condition)
    useEffect(() => {
        let isCancelled = false;

        async function initMap() {
            if (!containerRef.current || mapRef.current) return;
            const L = (await import("leaflet")).default;
            if (isCancelled || !containerRef.current) return;

            leafletRef.current = L;

            const map = L.map(containerRef.current, {
                center: CABA_CENTER,
                zoom: 12,
                zoomControl: true,
            });

            L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: "&copy; OpenStreetMap contributors",
                maxZoom: 19,
            }).addTo(map);

            mapRef.current = map;
            markersLayerRef.current = L.layerGroup().addTo(map);
            previewLayerRef.current = L.layerGroup().addTo(map);
            setMapReady(true);
        }

        initMap();

        return () => {
            isCancelled = true;
            setMapReady(false);
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, []);

    // Render customer markers once map is ready
    useEffect(() => {
        if (!mapReady || !leafletRef.current || !markersLayerRef.current) return;
        const L = leafletRef.current;

        markersLayerRef.current.clearLayers();

        for (const c of customers) {
            const color =
                colorMode === "activity"
                    ? c.orderedInCurrentCycle
                        ? "#10b981" // emerald
                        : "#f43f5e" // rose
                    : c.assignedStore === "malabia"
                    ? "#8b5cf6" // violet
                    : "#f97316"; // orange

            const marker = L.circleMarker([c.lat, c.lng], {
                radius: 8,
                fillColor: color,
                color: "#ffffff",
                weight: 2,
                opacity: 1,
                fillOpacity: 0.92,
            });

            const safeName = (c.name || "Cliente").replace(/</g, "&lt;");
            const safeAddr = (c.formattedAddress || c.address || "").replace(/</g, "&lt;");
            const safePhone = (c.phone || "Sin teléfono").replace(/</g, "&lt;");
            const storeLabel = c.assignedStore === "malabia" ? "Malabia" : "Alsina";
            const statusBadge = c.orderedInCurrentCycle
                ? '<span style="color:#059669;font-weight:700;">● Pidió en este ciclo</span>'
                : '<span style="color:#e11d48;font-weight:600;">● Sin pedido en este ciclo</span>';

            marker.bindPopup(`
                <div style="min-width:200px;font-family:Inter,system-ui,sans-serif;line-height:1.4;">
                    <div style="font-weight:700;font-size:14px;margin-bottom:2px;color:#0f172a;">${safeName}</div>
                    <div style="font-size:12px;color:#475569;margin-bottom:6px;">${safeAddr}</div>
                    <div style="font-size:11px;color:#64748b;margin-bottom:4px;">Sucursal: <strong>${storeLabel}</strong> · ${safePhone}</div>
                    <div style="font-size:11px;margin-bottom:8px;">${statusBadge}</div>
                    <div style="display:flex;gap:8px;font-size:11px;font-weight:600;">
                        <a href="/admin/customers/${c.id}" style="color:#4f46e5;text-decoration:none;">Ver perfil →</a>
                        <a href="https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}" target="_blank" rel="noopener noreferrer" style="color:#0ea5e9;text-decoration:none;">Google Maps ↗</a>
                    </div>
                </div>
            `);

            marker.addTo(markersLayerRef.current);
        }
    }, [mapReady, customers, colorMode]);

    // Update preview pin & flyTo when normalizing an address
    useEffect(() => {
        if (!mapReady || !leafletRef.current || !mapRef.current || !previewLayerRef.current) return;
        const L = leafletRef.current;

        previewLayerRef.current.clearLayers();

        if (previewPoint) {
            const pin = L.circleMarker([previewPoint.lat, previewPoint.lng], {
                radius: 11,
                fillColor: "#6366f1",
                color: "#ffffff",
                weight: 3,
                opacity: 1,
                fillOpacity: 1,
            });
            pin.bindPopup(
                `<div style="font-weight:700;font-size:12px;color:#0f172a;">${previewPoint.label.replace(/</g, "&lt;")}</div>`
            ).openPopup();
            pin.addTo(previewLayerRef.current);

            mapRef.current.flyTo([previewPoint.lat, previewPoint.lng], 16, {
                duration: 0.7,
            });
        }
    }, [mapReady, previewPoint]);

    return (
        <div
            ref={containerRef}
            className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] z-0`}
        />
    );
}
