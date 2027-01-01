import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Store } from "lucide-react";
import { UserMenu } from "@/components/user-menu";
import ProfileForm from "./ProfileForm";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
    const sessionUser = await getCurrentUser();

    if (!sessionUser) {
        redirect("/login");
    }

    const customer = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: {
            id: true,
            name: true,
            email: true,
            address: true,
            phone: true,
            role: true,
        },
    });

    if (!customer) {
        redirect("/login");
    }

    return (
        <div className="min-h-screen bg-[#f6f7fb] text-slate-900 relative overflow-hidden flex flex-col font-sans">
            {/* Ambient Background Mesh matching storefront */}
            <div
                className="pointer-events-none fixed inset-0 z-0"
                style={{
                    backgroundImage:
                        "radial-gradient(at 10% 0%, rgba(99, 102, 241, 0.09) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(249, 115, 22, 0.07) 0px, transparent 45%)",
                }}
            />

            {/* Sticky Glass Header */}
            <header className="w-full h-16 px-4 md:px-8 flex justify-between items-center z-50 sticky top-0 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="w-9 h-9 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
                        <Store className="w-4.5 h-4.5 text-white" />
                    </div>
                    <span className="font-display font-bold text-lg md:text-xl tracking-tight text-slate-900">
                        ComunitariasCaba
                    </span>
                </Link>
                <UserMenu user={sessionUser} />
            </header>

            <main className="relative z-10 flex-1 w-full max-w-3xl mx-auto px-4 md:px-8 py-8 md:py-10">
                <ProfileForm customer={customer} />
            </main>
        </div>
    );
}
