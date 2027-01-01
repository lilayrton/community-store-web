"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Eye, EyeOff, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { login } from "@/actions/auth";

export default function AdminLoginPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formDataState, setFormDataState] = useState({
        username: "",
        password: "",
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (error) setError(null);
        setFormDataState((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData();
        formData.append("username", formDataState.username.trim());
        formData.append("password", formDataState.password);

        try {
            const result = await login(formData);

            if (result.success) {
                const params = new URLSearchParams(window.location.search);
                const rawNext = params.get("next") || "";
                const safeNext =
                    rawNext.startsWith("/admin") && !rawNext.startsWith("/admin/login")
                        ? rawNext
                        : "/admin";
                router.push(safeNext);
                router.refresh();
            } else {
                setError(result.error || "Error al iniciar sesión");
                setIsLoading(false);
            }
        } catch {
            setError("Error de conexión. Intentá nuevamente.");
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#07080d] flex items-center justify-center p-4 relative overflow-hidden font-sans">
            {/* Subtle ambient glows */}
            <div className="pointer-events-none fixed -top-32 left-1/4 w-96 h-96 rounded-full bg-indigo-500/10 blur-3xl" />
            <div className="pointer-events-none fixed -bottom-32 right-1/4 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />

            <div className="relative z-10 w-full max-w-sm bg-[#0f111a]/95 backdrop-blur-xl border border-white/[0.08] rounded-3xl p-7 sm:p-8 shadow-2xl">
                <div className="text-center mb-8">
                    <div className="relative inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-zinc-950 ring-1 ring-white/15 shadow-lg mb-4">
                        <span className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-b from-white/[0.12] via-transparent to-transparent" />
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            className="relative h-7 w-7 text-white"
                            aria-hidden="true"
                        >
                            <path
                                d="M16.5 6.75A6.5 6.5 0 1 0 16.5 17.25"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                            />
                            <path
                                d="M14.2 9.4A3.4 3.4 0 1 0 14.2 14.6"
                                stroke="currentColor"
                                strokeOpacity="0.35"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                            />
                            <rect
                                x="14.75"
                                y="9.75"
                                width="4.5"
                                height="4.5"
                                rx="1"
                                transform="rotate(45 17 12)"
                                className="fill-amber-400"
                            />
                        </svg>
                    </div>
                    <h1 className="font-display text-2xl font-bold text-white tracking-tight">
                        Comunitarias
                    </h1>
                    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-zinc-400 mt-1">
                        <span>CABA</span>
                        <span className="h-1 w-1 rounded-full bg-amber-500" />
                        <span>Panel Admin</span>
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className="flex items-start gap-2 p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-200 text-xs font-semibold">
                            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="space-y-4">
                        <div>
                            <label className="block font-mono text-[11px] font-semibold text-zinc-400 mb-1.5 uppercase tracking-widest">
                                Usuario o Email
                            </label>
                            <input
                                type="text"
                                name="username"
                                autoComplete="username"
                                autoCapitalize="none"
                                value={formDataState.username}
                                onChange={handleChange}
                                required
                                className="w-full px-4 py-3 bg-[#090a10] border border-white/[0.1] rounded-xl text-white text-sm focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400/60 outline-none transition-all placeholder:text-zinc-600"
                                placeholder="admin"
                            />
                        </div>
                        <div>
                            <label className="block font-mono text-[11px] font-semibold text-zinc-400 mb-1.5 uppercase tracking-widest">
                                Contraseña
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    autoComplete="current-password"
                                    value={formDataState.password}
                                    onChange={handleChange}
                                    required
                                    className="w-full pl-4 pr-11 py-3 bg-[#090a10] border border-white/[0.1] rounded-xl text-white text-sm focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400/60 outline-none transition-all placeholder:text-zinc-600"
                                    placeholder="••••••••"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={
                                        showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                                    }
                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-4 h-4" />
                                    ) : (
                                        <Eye className="w-4 h-4" />
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full h-11 bg-white text-zinc-950 rounded-xl font-bold text-sm hover:bg-zinc-200 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-6 cursor-pointer"
                    >
                        {isLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <>
                                Ingresar al Panel
                                <ArrowRight className="w-4 h-4" />
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
