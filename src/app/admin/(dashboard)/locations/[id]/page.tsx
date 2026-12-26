import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import LocationForm from "@/components/admin/LocationForm";

export const dynamic = "force-dynamic";

export default async function EditLocationPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const store = await prisma.store.findUnique({
        where: { id },
    });

    if (!store) {
        notFound();
    }

    return <LocationForm mode="edit" store={store} />;
}
