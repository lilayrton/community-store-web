"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { revalidatePath } from "next/cache";

export interface AddressSuggestion {
    formattedAddress: string;
    street: string;
    locality: string;
    partido: string;
    lat: number;
    lng: number;
    isCaba: boolean;
}

/**
 * Searches and normalizes Argentine addresses using GCBA's official free USIG API.
 * Prioritizes CABA matches and returns exact WGS84 (lat/lng) coordinates.
 */
export async function searchAddresses(query: string): Promise<AddressSuggestion[]> {
    const trimmed = query.trim();
    if (trimmed.length < 3) return [];

    try {
        const url = `https://servicios.usig.buenosaires.gob.ar/normalizar/?direccion=${encodeURIComponent(
            trimmed
        )}&geocodificar=true&maxOptions=8`;

        const res = await fetch(url, {
            headers: { Accept: "application/json" },
            cache: "no-store",
        });

        if (!res.ok) return [];
        const data = await res.json();
        const list = Array.isArray(data?.direccionesNormalizadas)
            ? data.direccionesNormalizadas
            : [];

        const suggestions: AddressSuggestion[] = list
            .filter(
                (item: any) =>
                    item?.coordenadas &&
                    item.coordenadas.x !== undefined &&
                    item.coordenadas.y !== undefined &&
                    !Number.isNaN(Number(item.coordenadas.x)) &&
                    !Number.isNaN(Number(item.coordenadas.y))
            )
            .map((item: any) => ({
                formattedAddress: String(item.direccion || ""),
                street: String(item.nombre_calle || ""),
                locality: String(item.nombre_localidad || item.nombre_partido || ""),
                partido: String(item.nombre_partido || ""),
                lat: Number(item.coordenadas.y),
                lng: Number(item.coordenadas.x),
                isCaba: String(item.cod_partido || "").toLowerCase() === "caba",
            }))
            // Sort CABA results first
            .sort((a: AddressSuggestion, b: AddressSuggestion) => Number(b.isCaba) - Number(a.isCaba));

        return suggestions;
    } catch (error) {
        console.error("Error searching USIG addresses:", error);
        return [];
    }
}

export async function saveCustomerGeolocation(
    customerId: string,
    payload: {
        formattedAddress: string;
        neighborhood?: string | null;
        lat: number;
        lng: number;
        updateRawAddress?: boolean;
    }
) {
    try {
        const currentUser = await getCurrentUser();
        if (!currentUser || currentUser.role !== "ADMIN") {
            return { success: false, error: "No autorizado" };
        }

        await prisma.user.update({
            where: { id: customerId },
            data: {
                formattedAddress: payload.formattedAddress,
                neighborhood: payload.neighborhood || null,
                lat: payload.lat,
                lng: payload.lng,
                ...(payload.updateRawAddress ? { address: payload.formattedAddress } : {}),
            },
        });

        revalidatePath("/admin/customers");
        revalidatePath("/admin/customers/map");
        revalidatePath(`/admin/customers/${customerId}`);

        return { success: true };
    } catch (error) {
        console.error("Error saving customer geolocation:", error);
        return { success: false, error: "Error al guardar la ubicación del cliente" };
    }
}

export async function clearCustomerGeolocation(customerId: string) {
    try {
        const currentUser = await getCurrentUser();
        if (!currentUser || currentUser.role !== "ADMIN") {
            return { success: false, error: "No autorizado" };
        }

        await prisma.user.update({
            where: { id: customerId },
            data: {
                formattedAddress: null,
                neighborhood: null,
                lat: null,
                lng: null,
            },
        });

        revalidatePath("/admin/customers");
        revalidatePath("/admin/customers/map");
        revalidatePath(`/admin/customers/${customerId}`);

        return { success: true };
    } catch (error) {
        console.error("Error clearing customer geolocation:", error);
        return { success: false, error: "Error al quitar la ubicación" };
    }
}
