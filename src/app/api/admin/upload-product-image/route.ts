import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
    try {
        const user = await getCurrentUser();
        if (!user || user.role !== "ADMIN") {
            return NextResponse.json({ error: "No autorizado" }, { status: 401 });
        }

        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

        if (!supabaseUrl || !supabaseKey) {
            return NextResponse.json(
                { error: "Falta configurar NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY" },
                { status: 500 }
            );
        }

        const formData = await req.formData();
        const file = formData.get("file");
        const productId = formData.get("productId") as string | null;

        if (!file || !(file instanceof Blob)) {
            return NextResponse.json({ error: "Archivo inválido" }, { status: 400 });
        }

        const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
        if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
            return NextResponse.json(
                { error: "La imagen debe pesar menos de 5 MB" },
                { status: 400 }
            );
        }

        const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
        const contentType = (file.type || "").toLowerCase();
        if (!ALLOWED_TYPES.has(contentType)) {
            return NextResponse.json(
                { error: "Formato no permitido. Usá JPG, PNG o WebP." },
                { status: 400 }
            );
        }

        const ext = contentType.includes("png")
            ? "png"
            : contentType.includes("jpeg") || contentType.includes("jpg")
            ? "jpg"
            : "webp";

        const safeId = productId
            ? productId.replace(/[^a-zA-Z0-9_-]/g, "")
            : `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const objectPath = `products/${safeId}.${ext}`;

        const arrayBuffer = await file.arrayBuffer();

        const uploadRes = await fetch(
            `${supabaseUrl}/storage/v1/object/product-images/${objectPath}`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${supabaseKey}`,
                    apikey: supabaseKey,
                    "Content-Type": contentType,
                    "x-upsert": "true",
                    "Cache-Control": "public, max-age=31536000, immutable",
                },
                body: arrayBuffer,
            }
        );

        if (!uploadRes.ok) {
            const errText = await uploadRes.text();
            console.error("Supabase Storage upload error:", uploadRes.status, errText);
            return NextResponse.json(
                { error: `Error subiendo imagen a Storage (${uploadRes.status})` },
                { status: 502 }
            );
        }

        // Cache-busting version query param so updated product photos refresh immediately
        const publicUrl = `${supabaseUrl}/storage/v1/object/public/product-images/${objectPath}?v=${Date.now()}`;

        if (productId) {
            await prisma.product.update({
                where: { id: productId },
                data: { image: publicUrl },
            });
        }

        return NextResponse.json({ success: true, url: publicUrl });
    } catch (error: unknown) {
        console.error("Upload product image error:", error);
        const msg = error instanceof Error ? error.message : "Error al subir la imagen";
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
