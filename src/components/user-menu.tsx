"use client";

import { useState } from "react";
import Link from "next/link";
import { User, LogOut, ShoppingBag, ChevronDown, ShieldCheck } from "lucide-react";
import { logout } from "@/actions/auth";

interface UserMenuProps {
    user: {
        name: string | null;
        email: string;
        role: string;
    } | null;
}

export function UserMenu({ user }: UserMenuProps) {
    const [isOpen, setIsOpen] = useState(false);

    if (!user) {
        return (
            <Link
                href="/login"
                className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-sm font-semibold transition-all duration-200 shadow-sm shadow-indigo-500/20 hover:-translate-y-0.5 active:scale-[0.98]"
            >
                Iniciar Sesión
            </Link>
        );
    }

    const getInitials = (name: string | null) => {
        if (!name) return "U";
        return name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);
    };

    const handleLogout = async () => {
        await logout();
        window.location.href = "/login";
    };

    return (
        <div className="relative">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 sm:gap-3 p-1 sm:pl-1.5 sm:pr-3.5 sm:py-1 rounded-full bg-white border border-slate-200/90 hover:border-indigo-300 transition-all duration-200 shadow-xs"
            >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                    {getInitials(user.name)}
                </div>
                <div className="text-left hidden sm:block">
                    <p className="text-sm font-semibold text-slate-900 leading-none">
                        {user.name || "Usuario"}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-none mt-1">
                        {user.role === "ADMIN" ? "Administrador" : "Cliente"}
                    </p>
                </div>
                <ChevronDown
                    className={`hidden sm:block w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                    }`}
                />
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden z-50 animate-fade-up">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/60">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                            {user.name || "Usuario"}
                        </p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                            {user.email}
                        </p>
                    </div>

                    <div className="p-2 space-y-0.5">
                        {user.role === "ADMIN" && (
                            <Link
                                href="/admin"
                                className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-indigo-700 font-semibold hover:bg-indigo-50 rounded-xl transition-colors"
                                onClick={() => setIsOpen(false)}
                            >
                                <ShieldCheck className="w-4 h-4" />
                                Panel de Admin
                            </Link>
                        )}
                        <Link
                            href="/orders"
                            className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-slate-700 font-medium hover:bg-slate-100 rounded-xl transition-colors"
                            onClick={() => setIsOpen(false)}
                        >
                            <ShoppingBag className="w-4 h-4 text-slate-500" />
                            Mis Pedidos
                        </Link>
                        <Link
                            href="/profile"
                            className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-slate-700 font-medium hover:bg-slate-100 rounded-xl transition-colors"
                            onClick={() => setIsOpen(false)}
                        >
                            <User className="w-4 h-4 text-slate-500" />
                            Mi Información
                        </Link>
                    </div>

                    <div className="p-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            Cerrar Sesión
                        </button>
                    </div>
                </div>
            )}

            {/* Backdrop to close */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsOpen(false)}
                />
            )}
        </div>
    );
}
