import { getExtractionData } from "@/actions/admin/extraction-actions";
import ExtractionClient from "./ExtractionClient";

export const dynamic = "force-dynamic";

export default async function ExtractionPage() {
    const initialData = await getExtractionData();
    return <ExtractionClient initialData={initialData} />;
}
