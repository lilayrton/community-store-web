export default function AdminLoading() {
    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 animate-pulse">
            {/* Header Skeleton */}
            <div className="flex items-center justify-between border-b border-zinc-200/70 pb-6 dark:border-white/[0.06]">
                <div className="space-y-2.5">
                    <div className="h-8 w-52 rounded-xl bg-zinc-200/80 dark:bg-white/[0.06]" />
                    <div className="h-4 w-72 rounded-lg bg-zinc-200/60 dark:bg-white/[0.04]" />
                </div>
                <div className="h-10 w-36 rounded-xl bg-zinc-200/70 dark:bg-white/[0.06]" />
            </div>

            {/* KPI Cards Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[0, 1, 2].map((i) => (
                    <div
                        key={i}
                        className="h-24 rounded-2xl border border-zinc-200/70 bg-white/70 p-5 dark:border-white/[0.06] dark:bg-white/[0.03]"
                    >
                        <div className="h-3 w-24 rounded bg-zinc-200/80 dark:bg-white/[0.06]" />
                        <div className="mt-3 h-7 w-32 rounded-lg bg-zinc-200/80 dark:bg-white/[0.07]" />
                    </div>
                ))}
            </div>

            {/* Main Content Skeleton */}
            <div className="rounded-2xl border border-zinc-200/70 bg-white/70 p-6 space-y-4 dark:border-white/[0.06] dark:bg-white/[0.03]">
                <div className="h-10 w-full max-w-sm rounded-xl bg-zinc-200/70 dark:bg-white/[0.05]" />
                <div className="space-y-3 pt-2">
                    {[0, 1, 2, 3, 4, 5].map((row) => (
                        <div
                            key={row}
                            className="h-12 w-full rounded-xl bg-zinc-100/80 dark:bg-white/[0.03]"
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
