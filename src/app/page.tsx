import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Store,
  MapPin,
  ArrowRight,
  Lock,
  ShoppingBag,
  ShieldCheck,
  Star,
  Clock,
  Receipt,
  CheckCircle2,
} from "lucide-react";
import { getCurrentUser } from "@/lib/session";
import { UserMenu } from "@/components/user-menu";
import { PendingCartBanner } from "@/components/pending-cart-banner";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import { getUserCloudCart } from "@/actions/cart";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function getStoreTheme(slug: string) {
  if (slug === "malabia") {
    return {
      gradient:
        "from-indigo-600 via-violet-600 to-purple-700 shadow-indigo-600/20 hover:shadow-indigo-600/35",
      ctaText: "text-indigo-700",
      iconBg: "text-indigo-950/20",
    };
  }
  if (slug === "alsina") {
    return {
      gradient:
        "from-amber-500 via-orange-500 to-orange-600 shadow-orange-500/20 hover:shadow-orange-500/35",
      ctaText: "text-orange-700",
      iconBg: "text-orange-950/20",
    };
  }
  return {
    gradient:
      "from-blue-600 via-sky-600 to-cyan-600 shadow-blue-600/20 hover:shadow-blue-600/35",
    ctaText: "text-blue-700",
    iconBg: "text-blue-950/20",
  };
}

const ORDER_STATUS_MAP: Record<string, { label: string; badgeClass: string }> = {
  PENDING: {
    label: "Pendiente",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PREPARING: {
    label: "Preparando",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  READY: {
    label: "Listo para retirar",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  COMPLETED: {
    label: "Completado",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CANCELLED: {
    label: "Cancelado",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
};

export default async function StoreSelectionPage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    redirect("/login");
  }

  const [stores, activeCycle, dbUser, currentCycleOrder, cloudCart] = await Promise.all([
    prisma.store.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    prisma.communityCycle.findFirst({ where: { status: "OPEN" } }),
    sessionUser
      ? prisma.user.findUnique({
          where: { id: sessionUser.id },
          select: { assignedStore: true, name: true },
        })
      : Promise.resolve(null),
    sessionUser
      ? prisma.order.findFirst({
          where: {
            userId: sessionUser.id,
            status: { not: "CANCELLED" },
            cycle: { status: "OPEN" },
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            total: true,
            status: true,
            createdAt: true,
            store: true,
            _count: { select: { items: true } },
          },
        })
      : Promise.resolve(null),
    sessionUser ? getUserCloudCart() : Promise.resolve(null),
  ]);

  const pendingCartStore = cloudCart
    ? stores.find((s) => s.slug === cloudCart.storeSlug)
    : null;
  const pendingCartSummary =
    cloudCart && cloudCart.items.length > 0 && (!pendingCartStore || pendingCartStore.isActive)
      ? {
          storeSlug: cloudCart.storeSlug,
          storeName: pendingCartStore?.name || `Sucursal ${cloudCart.storeSlug}`,
          itemCount: cloudCart.items.length,
          totalUnits: cloudCart.items.reduce((acc, item) => acc + item.quantity, 0),
          totalPrice: cloudCart.items.reduce((acc, item) => acc + item.price * item.quantity, 0),
        }
      : null;

  const firstName = (dbUser?.name || sessionUser?.name || "").trim().split(" ")[0];
  const currentCycleStatus = currentCycleOrder
    ? ORDER_STATUS_MAP[currentCycleOrder.status] || {
        label: currentCycleOrder.status,
        badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
      }
    : null;

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900 relative overflow-hidden flex flex-col font-sans">
      {/* Subtle Ambient Background Mesh */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            "radial-gradient(at 10% 0%, rgba(99, 102, 241, 0.10) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(249, 115, 22, 0.08) 0px, transparent 45%)",
        }}
      />

      {/* Sticky Glass Header */}
      <header className="w-full h-16 px-4 md:px-8 flex justify-between items-center z-50 sticky top-0 bg-white/85 backdrop-blur-xl border-b border-slate-200/80">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-9 h-9 bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-500/20 transition-transform duration-300 group-hover:scale-105">
            <Store className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <span className="font-display font-bold text-lg md:text-xl tracking-tight text-slate-900 block">
              ComunitariasCaba
            </span>
          </div>
        </Link>
        <UserMenu user={sessionUser} />
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center px-4 py-8 md:py-12 w-full">
        <div className="w-full max-w-5xl space-y-8 md:space-y-10">
          {/* Hero Title & Community Status Pill */}
          <div className="text-center space-y-4 animate-fade-up">
            <div className="inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs md:text-sm font-semibold shadow-xs border bg-white/90 backdrop-blur-md">
              {activeCycle ? (
                <>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-emerald-700">
                    Comunitaria Abierta · {activeCycle.name}
                  </span>
                </>
              ) : (
                <>
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span className="text-slate-700">
                    Comunitaria cerrada por el momento
                  </span>
                </>
              )}
            </div>

            <div className="space-y-2">
              <h1 className="font-display font-extrabold text-slate-900 text-3xl sm:text-4xl md:text-5xl tracking-tight">
                {firstName ? `Hola, ${firstName}` : "Elegí tu sucursal"}
              </h1>
              <p className="text-slate-600 text-base md:text-lg max-w-xl mx-auto">
                Tocá en tu tienda para ver los productos y armar tu pedido.
              </p>
            </div>
          </div>

          {/* Pending Cloud Cart Banner */}
          {pendingCartSummary && (
            <PendingCartBanner
              storeSlug={pendingCartSummary.storeSlug}
              storeName={pendingCartSummary.storeName}
              itemCount={pendingCartSummary.itemCount}
              totalUnits={pendingCartSummary.totalUnits}
              totalPrice={pendingCartSummary.totalPrice}
            />
          )}

          {/* PWA Install & Push Notifications Banner */}
          <PwaInstallBanner />

          {/* Giant Store Cards (Primary Action) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-7 w-full">
            {stores.map((store, index) => {
              const displayTitle = store.name.replace(/^sucursal\s+/i, "").toUpperCase();
              const theme = getStoreTheme(store.slug);
              const isPreferred = dbUser?.assignedStore === store.slug;
              const staggerClass = index === 0 ? "stagger-1" : "stagger-2";

              if (!store.isActive) {
                return (
                  <div
                    key={store.id}
                    aria-disabled="true"
                    className={`animate-fade-up ${staggerClass} relative bg-gradient-to-br from-slate-600 to-slate-800 rounded-[2rem] p-7 md:p-9 shadow-lg opacity-80 overflow-hidden cursor-not-allowed select-none border border-white/10`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-8 relative z-10">
                      <div className="inline-flex items-center bg-black/30 text-white/95 rounded-full px-3.5 py-1.5 text-xs font-bold backdrop-blur-md border border-white/10">
                        <span className="w-2 h-2 rounded-full bg-red-400 mr-2" />
                        Tienda Deshabilitada
                      </div>
                    </div>

                    <Store className="absolute -top-6 -right-6 w-44 h-44 text-black/20 rotate-12 pointer-events-none" />

                    <div className="relative z-10 flex flex-col items-start text-left">
                      <p className="font-mono text-xs uppercase tracking-widest text-white/60 mb-1">
                        Sucursal
                      </p>
                      <h2 className="font-display text-4xl md:text-5xl font-extrabold text-white/90 mb-4 tracking-tight">
                        {displayTitle}
                      </h2>

                      <div className="flex items-center text-white/80 font-medium bg-black/20 px-4 py-2 rounded-xl text-sm mb-7 w-fit border border-white/10">
                        <MapPin className="w-4 h-4 mr-2 shrink-0 opacity-80" />
                        <span>{store.address || "Dirección por definir"}</span>
                      </div>

                      <div className="w-full rounded-2xl bg-white/10 border border-white/10 px-5 py-3.5 flex items-center justify-between text-white/80 font-semibold text-base">
                        <span>Temporalmente cerrada</span>
                        <Lock className="w-5 h-5 opacity-80" />
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <Link
                  key={store.id}
                  href={`/store/${store.slug}`}
                  className={`animate-fade-up ${staggerClass} group relative bg-gradient-to-br ${theme.gradient} rounded-[2rem] p-7 md:p-9 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-1.5 active:translate-y-0 active:scale-[0.99] overflow-hidden border border-white/20`}
                >
                  {/* Top Badges Row */}
                  <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 mb-8">
                    <div className="inline-flex items-center bg-black/20 text-white rounded-full px-3.5 py-1.5 text-xs font-bold backdrop-blur-md border border-white/15">
                      <span
                        className={`w-2 h-2 rounded-full mr-2 ${
                          activeCycle ? "bg-emerald-300 animate-pulse" : "bg-amber-300"
                        }`}
                      />
                      {activeCycle ? "Pedidos Abiertos" : "Comunitaria Cerrada"}
                    </div>

                    {isPreferred && (
                      <div className="inline-flex items-center gap-1.5 bg-white text-slate-900 rounded-full px-3 py-1 text-xs font-bold shadow-sm">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        Tu sucursal habitual
                      </div>
                    )}
                  </div>

                  {/* Decorative Background Elements */}
                  <Store
                    className={`absolute -top-6 -right-6 w-48 h-48 ${theme.iconBg} rotate-12 group-hover:rotate-6 group-hover:scale-110 transition-transform duration-500 pointer-events-none`}
                  />
                  <div className="absolute -bottom-20 -left-10 w-64 h-64 bg-white/15 rounded-full blur-3xl group-hover:scale-125 transition-transform duration-700 pointer-events-none" />

                  <div className="relative z-10 flex flex-col items-start text-left">
                    <p className="font-mono text-xs uppercase tracking-widest text-white/75 mb-1">
                      Sucursal
                    </p>
                    <h2 className="font-display text-4xl md:text-5xl font-extrabold text-white mb-4 tracking-tight">
                      {displayTitle}
                    </h2>

                    <div className="flex flex-col gap-2 mb-7 w-full">
                      <div className="flex items-center text-white font-medium bg-black/20 px-4 py-2 rounded-xl text-sm w-fit border border-white/10 backdrop-blur-xs">
                        <MapPin className="w-4 h-4 mr-2 shrink-0 opacity-90" />
                        <span>{store.address || "Dirección por definir"}</span>
                      </div>
                      {store.hours && (
                        <div className="flex items-center text-white/90 text-xs font-medium px-1">
                          <Clock className="w-3.5 h-3.5 mr-1.5 shrink-0 opacity-85" />
                          <span>{store.hours}</span>
                        </div>
                      )}
                    </div>

                    {/* High-Contrast Explicit CTA Button */}
                    <div
                      className={`w-full rounded-2xl bg-white px-5 py-3.5 flex items-center justify-between font-bold text-base shadow-lg shadow-black/10 transition-transform duration-200 group-hover:scale-[1.01] ${theme.ctaText}`}
                    >
                      <span>{activeCycle ? "Hacer pedido" : "Ver sucursal"}</span>
                      <ArrowRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Quick Access Section for Logged-in Customers */}
          {sessionUser && (
            <section
              className={`animate-fade-up stagger-3 rounded-2xl backdrop-blur-md shadow-sm p-5 md:p-6 border ${
                currentCycleOrder
                  ? "bg-emerald-50/75 border-emerald-200/90"
                  : "bg-white/90 border-slate-200/80"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                {/* Current Cycle Order Notice OR Generic Orders Access */}
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                      currentCycleOrder
                        ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                        : "bg-indigo-50 text-indigo-600 border-indigo-100"
                    }`}
                  >
                    {currentCycleOrder ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <Receipt className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {currentCycleOrder
                          ? "Ya tenés un pedido en esta comunitaria"
                          : "Mis pedidos"}
                      </h3>
                      {currentCycleStatus && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${currentCycleStatus.badgeClass}`}
                        >
                          {currentCycleStatus.label}
                        </span>
                      )}
                    </div>

                    {currentCycleOrder ? (
                      <div className="mt-1 space-y-1">
                        <p className="text-sm text-slate-700">
                          <span className="font-mono font-bold text-slate-900">
                            #{currentCycleOrder.id.slice(-6).toUpperCase()}
                          </span>
                          {" · "}
                          <span className="font-mono font-bold text-slate-900">
                            $
                            {currentCycleOrder.total.toNumber().toLocaleString("es-AR", {
                              maximumFractionDigits: 0,
                            })}
                          </span>
                          {" · "}
                          {currentCycleOrder._count.items}{" "}
                          {currentCycleOrder._count.items === 1 ? "producto" : "productos"}
                          {" · "}
                          <span className="capitalize">{currentCycleOrder.store}</span>
                        </p>
                        <p className="text-xs font-medium text-emerald-800/80">
                          Podés verlo o modificarlo mientras la comunitaria siga abierta.
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 mt-1">
                        Consultá tu historial y el estado de tus compras anteriores.
                      </p>
                    )}
                  </div>
                </div>

                {/* Clear Direct Buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  {currentCycleOrder ? (
                    <>
                      <Link
                        href={`/orders/${currentCycleOrder.id}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-3 text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        Ver mi pedido
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        href="/orders"
                        className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50/50 text-slate-700 px-4 py-3 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5"
                      >
                        Historial
                      </Link>
                    </>
                  ) : (
                    <Link
                      href="/orders"
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-3 text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Ver mis pedidos
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}

                  {sessionUser.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-3 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Panel Admin
                    </Link>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
