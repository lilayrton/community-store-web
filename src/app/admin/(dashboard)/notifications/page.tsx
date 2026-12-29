import { getPushStats } from "@/actions/admin/push-actions";
import NotificationsClient from "./NotificationsClient";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
    const stats = await getPushStats();
    return <NotificationsClient initialStats={stats} />;
}
