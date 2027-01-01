"use client";

import { useState } from "react";
import {
    Lock,
    User,
    ArrowRight,
    Loader2,
    AlertCircle,
    Eye,
    EyeOff,
    ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { login } from "@/actions/auth";

export default function CustomerLoginPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formDataState, setFormDataState] = useState({
        identifier: "",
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
        formData.append("email", formDataState.identifier.trim());
        formData.append("password", formDataState.password);

        try {
            const result = await login(formData);

            if (result.success) {
                const params = new URLSearchParams(window.location.search);
                const rawNext = params.get("next") || "";
                const safeNext =
                    rawNext.startsWith("/") &&
                    !rawNext.startsWith("//") &&
                    !rawNext.startsWith("/login") &&
                    !rawNext.startsWith("/admin/login")
                        ? rawNext
                        : null;

                const destination =
                    safeNext || (result.role === "ADMIN" ? "/admin" : "/");
                router.push(destination);
                router.refresh();
            } else {
                setError(result.error || "Credenciales inválidas. Revisá tus datos.");
                setIsLoading(false);
            }
        } catch {
            setError("Error de conexión. Intentá nuevamente.");
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#f6f7fb] flex font-sans text-slate-900 relative overflow-hidden">
            {/* Ambient Background Mesh (mobile & right side) */}
            <div
                className="pointer-events-none fixed inset-0 z-0"
                style={{
                    backgroundImage:
                        "radial-gradient(at 15% 0%, rgba(99, 102, 241, 0.08) 0px, transparent 50%), radial-gradient(at 90% 10%, rgba(245, 158, 11, 0.08) 0px, transparent 45%)",
                }}
            />

            {/* Left Brand Panel (Desktop) */}
            <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-zinc-950 text-white p-12 flex-col justify-between z-10">
                {/* Subtle ambient amber/indigo glows */}
                <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-indigo-500/15 blur-3xl" />

                {/* Top Brand Mark */}
                <div className="relative z-10 flex items-center gap-3.5">
                    <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 ring-1 ring-white/15 shadow-lg">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            className="h-6 w-6 text-white"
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
                    <div>
                        <span className="font-display text-xl font-bold tracking-tight block">
                            ComunitariasCaba
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                            Portal Mayorista
                        </span>
                    </div>
                </div>

                {/* Main Editorial Copy */}
                <div className="relative z-10 space-y-5 max-w-md">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-amber-300">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Acceso exclusivo para clientes registrados
                    </div>
                    <h1 className="font-display text-5xl font-extrabold tracking-tight leading-[1.08]">
                        Tu mercadería,
                        <br />
                        <span className="text-amber-400">a un toque</span> de distancia.
                    </h1>
                    <p className="text-zinc-400 text-base leading-relaxed">
                        Ingresá con tu cuenta para ver el catálogo activo, armar tus pedidos en
                        Alsina o Malabia y seguir el estado de cada comunitaria.
                    </p>
                </div>

                {/* Bottom Subtle Footer */}
                <div className="relative z-10 flex items-center gap-3 text-xs text-zinc-500 font-mono">
                    <span>ALSINA</span>
                    <span className="h-1 w-1 rounded-full bg-amber-500" />
                    <span>MALABIA</span>
                    <span className="h-1 w-1 rounded-full bg-amber-500" />
                    <span>CABA</span>
                </div>
            </div>

            {/* Right Side - Login Card */}
            <div className="relative z-10 flex-1 flex items-center justify-center p-5 sm:p-8">
                <div className="w-full max-w-md animate-fade-up">
                    {/* Mobile Brand Header */}
                    <div className="lg:hidden flex flex-col items-center text-center mb-7">
                        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-950 text-white shadow-xl ring-1 ring-zinc-900/10 mb-3.5">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                className="h-7 w-7"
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
                        <span className="font-display text-xl font-extrabold tracking-tight text-slate-900">
                            ComunitariasCaba
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500 mt-0.5">
                            Portal Exclusivo
                        </span>
                    </div>

                    {/* Form Card */}
                    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/85 shadow-xl shadow-slate-900/[0.04] p-6 sm:p-8 space-y-6">
                        <div className="space-y-1.5">
                            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                                Iniciar sesión
                            </h2>
                            <p className="text-slate-500 text-sm sm:text-base">
                                Ingresá tu email o usuario para entrar a la tienda.
                            </p>
                        </div>

                        {error && (
                            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-800">
                                <AlertCircle className="w-4.5 h-4.5 text-rose-600 shrink-0 mt-0.5" />
                                <span>{error}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="identifier"
                                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500"
                                >
                                    Email o Usuario
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                    <input
                                        id="identifier"
                                        type="text"
                                        name="identifier"
                                        autoComplete="username"
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        value={formDataState.identifier}
                                        onChange={handleChange}
                                        placeholder="ejemplo@correo.com o tu usuario"
                                        required
                                        className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none transition-all font-medium text-slate-900 placeholder:text-slate-400 text-sm sm:text-base"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="password"
                                    className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500"
                                >
                                    Contraseña
                                </label>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                    <input
                                        id="password"
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        autoComplete="current-password"
                                        value={formDataState.password}
                                        onChange={handleChange}
                                        placeholder="••••••••"
                                        required
                                        className="w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none transition-all font-medium text-slate-900 placeholder:text-slate-400 text-sm sm:text-base"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={
                                            showPassword
                                                ? "Ocultar contraseña"
                                                : "Mostrar contraseña"
                                        }
                                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="w-4.5 h-4.5" />
                                        ) : (
                                            <Eye className="w-4.5 h-4.5" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full h-13 bg-zinc-950 hover:bg-zinc-800 text-white rounded-xl font-bold text-base transition-all active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2 shadow-lg shadow-zinc-950/15 cursor-pointer"
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Ingresando...
                                    </>
                                ) : (
                                    <>
                                        Ingresar
                                        <ArrowRight className="w-5 h-5 text-amber-400" />
                                    </>
                                )}
                            </button>
                        </form>

                        <div className="pt-4 border-t border-slate-100 text-center">
                            <p className="text-xs text-slate-500 leading-relaxed">
                                Acceso exclusivo para clientes registrados.
                                <br />
                                ¿No recordás tu clave? Escribinos por WhatsApp.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
