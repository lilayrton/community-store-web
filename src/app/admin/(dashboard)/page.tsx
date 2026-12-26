import { getDashboardStats } from "@/actions/get-dashboard-stats";
import { getActiveCycle, getPastCycles } from "@/actions/admin/cycle-actions";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
    const [stats, activeCycle, pastCycles] = await Promise.all([
        getDashboardStats("alsina"),
        getActiveCycle(),
        getPastCycles(1),
    ]);
    const latestClosedCycle = pastCycles.length > 0 ? pastCycles[0] : null;

    return (
        <DashboardClient
            initialStats={stats}
            activeCycle={activeCycle}
            latestClosedCycle={latestClosedCycle}
        />
    );
}
