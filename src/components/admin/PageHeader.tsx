import Link from 'next/link';

interface PageHeaderProps {
    title: string;
    subtitle?: string;
    actionLabel?: string;
    actionHref?: string;
}

export default function PageHeader({ title, subtitle, actionLabel, actionHref }: PageHeaderProps) {
    return (
        <div className="mb-8 flex flex-col items-start justify-between gap-4 border-b border-zinc-200/70 pb-6 md:flex-row md:items-center dark:border-white/[0.06] animate-fade-up">
            <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
                    {title}
                </h1>
                {subtitle && (
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {subtitle}
                    </p>
                )}
            </div>
            {actionLabel && actionHref && (
                <Link
                    href={actionHref}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 hover:shadow-lg hover:shadow-indigo-500/30 active:translate-y-0 active:scale-[0.98]"
                >
                    {actionLabel}
                </Link>
            )}
        </div>
    );
}
