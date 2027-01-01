"use client";

import { useState } from "react";
import {
    User,
    Mail,
    Phone,
    MapPin,
    Save,
    ArrowLeft,
    CheckCircle2,
    AlertCircle,
    Loader2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateProfile } from "@/actions/update-profile";
import { PwaInstallBanner } from "@/components/pwa-install-banner";

interface ProfileFormProps {
    customer: {
        id: string;
        name: string | null;
        email: string | null;
        address: string | null;
        phone: string | null;
        role: string;
    };
}

export default function ProfileForm({ customer }: ProfileFormProps) {
    const router = useRouter();

    const nameParts = (customer.name || "").trim().split(/\s+/);
    const initialFirst = nameParts[0] || "";
    const initialLast = nameParts.slice(1).join(" ") || "";

    const [formData, setFormData] = useState({
        firstName: initialFirst,
        lastName: initialLast,
        email: customer.email || "",
        phone: customer.phone || "",
        address: customer.address || "",
    });

    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        if (message) setMessage(null);
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setMessage(null);

        try {
            const result = await updateProfile({
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                phone: formData.phone,
                address: formData.address,
            });

            if (result.success) {
                setMessage({ type: "success", text: result.message });
                router.refresh();
            } else {
                setMessage({ type: "error", text: result.message });
            }
        } catch {
            setMessage({ type: "error", text: "Ocurrió un error inesperado" });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Back Link & Page Title */}
            <div className="animate-fade-up">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 bg-white/85 hover:bg-white border border-slate-200/80 px-3.5 py-2 rounded-xl shadow-2xs transition-all mb-5"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Volver a las tiendas
                </Link>

                <div>
                    <p className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-500 mb-1">
                        Tu cuenta
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                        Mi Perfil
                    </h1>
                    <p className="text-slate-600 text-sm sm:text-base mt-1">
                        Mantené actualizados tus datos de contacto y dirección de entrega.
                    </p>
                </div>
            </div>

            {/* Profile Card */}
            <form
                onSubmit={handleSubmit}
                className="animate-fade-up stagger-1 bg-white/95 backdrop-blur-md rounded-3xl shadow-sm border border-slate-200/85 overflow-hidden"
            >
                {message && (
                    <div
                        className={`mx-6 sm:mx-8 mt-6 flex items-center gap-2.5 p-4 rounded-2xl text-sm font-semibold border ${
                            message.type === "success"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-rose-50 text-rose-800 border-rose-200"
                        }`}
                    >
                        {message.type === "success" ? (
                            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircle className="w-4.5 h-4.5 text-rose-600 shrink-0" />
                        )}
                        <span>{message.text}</span>
                    </div>
                )}

                <div className="p-6 sm:p-8 space-y-8">
                    {/* Personal Info Section */}
                    <div className="space-y-5">
                        <div className="border-b border-slate-100 pb-3">
                            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                                Datos personales
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div className="space-y-1.5">
                                <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                                    Nombre
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        name="firstName"
                                        value={formData.firstName}
                                        onChange={handleChange}
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none text-slate-900 font-medium text-sm sm:text-base transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                                    Apellido
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        name="lastName"
                                        value={formData.lastName}
                                        onChange={handleChange}
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none text-slate-900 font-medium text-sm sm:text-base transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                                    Email
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none text-slate-900 font-medium text-sm sm:text-base transition-all"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                                    Teléfono
                                </label>
                                <div className="relative">
                                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                    <input
                                        type="tel"
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleChange}
                                        placeholder="+54 11 ..."
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none text-slate-900 font-medium text-sm sm:text-base transition-all"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Delivery Address Section */}
                    <div className="space-y-4">
                        <div className="border-b border-slate-100 pb-3">
                            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                                Ubicación
                            </h2>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                                Dirección de entrega
                            </label>
                            <div className="relative">
                                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 pointer-events-none" />
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    placeholder="Ej. Av. Corrientes 1234"
                                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 outline-none text-slate-900 font-medium text-sm sm:text-base transition-all"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="px-6 sm:px-8 py-5 bg-slate-50 border-t border-slate-200/80 flex flex-col-reverse sm:flex-row justify-end gap-3">
                    <Link
                        href="/"
                        className="px-5 py-3 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 font-bold text-sm rounded-xl transition-colors text-center"
                    >
                        Cancelar
                    </Link>
                    <button
                        type="submit"
                        disabled={isSaving}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm shadow-orange-500/25 cursor-pointer"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Guardando...
                            </>
                        ) : (
                            <>
                                <Save className="w-4 h-4" />
                                Guardar cambios
                            </>
                        )}
                    </button>
                </div>
            </form>

            {/* Mobile Push Notification Control (tucked away cleanly here) */}
            <PwaInstallBanner mode="profile" />
        </div>
    );
}
