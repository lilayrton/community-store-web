import { getQuinteroDashboardData } from "@/actions/admin/quintero-actions";
import QuinteroClient from "./QuinteroClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
    const initialData = await getQuinteroDashboardData();
    return <QuinteroClient initialData={initialData} />;
}
