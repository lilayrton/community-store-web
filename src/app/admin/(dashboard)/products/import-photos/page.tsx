import { getCatalogForPdfMatching } from "@/actions/admin/pdf-photo-actions";
import PdfPhotoImporterClient from "./PdfPhotoImporterClient";

export const dynamic = "force-dynamic";

export default async function ImportPhotosPage() {
    const context = await getCatalogForPdfMatching();
    return (
        <PdfPhotoImporterClient
            catalog={context.products}
            hasDraft={context.hasDraft}
            currentCatalogCount={context.currentCatalogCount}
        />
    );
}
