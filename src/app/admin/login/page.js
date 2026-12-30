"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  Mail,
  KeyRound,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  ChevronLeft,
  Server,
  Terminal,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import AtlasLogo from "@/components/atlas/AtlasLogo";

export default function AdminLoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState("credentials"); // 'credentials' | 'masterKey'
  const [email, setEmail] = useState("admin@nextgenlabs.co");
  const [password, setPassword] = useState("admin123");
  const [masterKey, setMasterKey] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const payload = authMode === "credentials"
        ? { email, password }
        : { masterKey };

      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok && data.success) {
        localStorage.setItem("nextgen-admin-token", data.token);
        localStorage.setItem("nextgen-admin-user", JSON.stringify(data.user));
        router.push("/admin");
      } else {
        setError(data.error || "Administrative authentication rejected.");
        setIsLoading(false);
      }
    } catch (err) {
      setError("Unable to reach administrative security gateway.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0B1014] text-white font-sans grid grid-cols-1 lg:grid-cols-12 relative overflow-hidden">
      {/* LEFT 7 COLS: Atmospheric Admin Security Anchor */}
      <div className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-10 xl:p-14 overflow-hidden">
        <img
          src="/showcase/visualizer.jpg"
          alt="Root Console Environment"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(8,13,17,0.68) 0%, rgba(8,13,17,0.34) 45%, rgba(8,13,17,0.92) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(8,13,17,0.45) 0%, transparent 55%, rgba(11,16,20,0.95) 100%)",
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <AtlasLogo size="md" showSub label="NEXTGEN ADMIN" subLabel="Root Operations Console" />
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/40 border border-white/18 backdrop-blur-md text-[11px] font-mono text-[#D4EE37]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Protected Route
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-4">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#D4EE37] rounded-full" />
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#D4EE37]">
              Internal Operations Gateway
            </span>
          </div>
          <h2 className="text-4xl xl:text-[46px] font-bold text-white leading-[1.1] tracking-[-0.025em]">
            Direct system control for problems, users, and audit logs.
          </h2>
          <p className="text-sm text-white/75 leading-relaxed">
            Bonam Venkatachalam Engineering College, Odalarevu — SuperAdmin Console.
          </p>
          <div className="pt-4 border-t border-white/16 flex flex-wrap gap-6 text-[11px] font-mono text-white/70">
            <span className="flex items-center gap-2"><Server className="w-3.5 h-3.5 text-[#D4EE37]" /> SQLite (dev.db)</span>
            <span className="flex items-center gap-2"><Terminal className="w-3.5 h-3.5 text-[#22A055]" /> Compiler Telemetry</span>
          </div>
        </div>
      </div>

      {/* RIGHT 5 COLS: Instant Admin Auth Dock */}
      <div className="lg:col-span-5 relative flex flex-col justify-between min-h-screen bg-[#0B1014] border-l border-white/10">
        <div className="relative z-10 h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />

        <div className="relative z-10 flex items-center justify-between px-6 pt-5">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/6 hover:bg-white/12 border border-white/14 text-[11px] font-semibold text-white/75 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back to Portal Login</span>
          </Link>
        </div>

        <main className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 xl:px-14 py-8 max-w-lg w-full mx-auto">
          <div className="mb-6">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#22A055]/20 border border-[#D4EE37]/30 flex items-center justify-center text-[#D4EE37]">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#D4EE37]">
                Root Authorization
              </span>
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Admin Sign In</h1>
            <p className="text-xs text-white/60 mt-1.5">
              Authenticate using credentials or your root master security key.
            </p>
          </div>

          {/* Sliding Mode Switcher */}
          <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-white/[0.06] border border-white/12 mb-6 select-none">
            <div
              aria-hidden="true"
              className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl bg-gradient-to-r from-[#22A055] to-[#1A8446] transition-transform duration-300 ease-out"
              style={{ transform: authMode === "credentials" ? "translateX(0)" : "translateX(calc(100% + 4px))" }}
            />
            <button
              type="button"
              onClick={() => { setAuthMode("credentials"); setError(null); }}
              className={`relative z-10 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${authMode === "credentials" ? "text-white" : "text-white/60 hover:text-white"}`}
            >
              Credentials
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode("masterKey"); setError(null); }}
              className={`relative z-10 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${authMode === "masterKey" ? "text-white" : "text-white/60 hover:text-white"}`}
            >
              Master Key
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-rose-100 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {authMode === "credentials" ? (
              <>
                <div>
                  <label className="block text-[10px] font-mono font-semibold text-white/70 uppercase tracking-[0.14em] mb-1.5">
                    Admin Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-white/40 absolute left-4 top-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@nextgenlabs.co"
                      required
                      className="atlas-input w-full rounded-2xl py-3 pl-11 pr-4 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono font-semibold text-white/70 uppercase tracking-[0.14em] mb-1.5">
                    Admin Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-white/40 absolute left-4 top-3.5 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      required
                      className="atlas-input w-full rounded-2xl py-3 pl-11 pr-11 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3.5 text-white/45 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="block text-[10px] font-mono font-semibold text-white/70 uppercase tracking-[0.14em] mb-1.5">
                  Master Security Key
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-white/40 absolute left-4 top-3.5 pointer-events-none" />
                  <input
                    type="password"
                    value={masterKey}
                    onChange={(e) => setMasterKey(e.target.value)}
                    placeholder="e.g. NGL-ROOT-ADMIN-2026"
                    required
                    className="atlas-input w-full rounded-2xl py-3 pl-11 pr-4 text-xs font-mono"
                  />
                </div>
                <p className="text-[10px] text-white/45 mt-1.5 font-mono">
                  Dev master key: <span className="text-[#D4EE37]">NGL-ROOT-ADMIN-2026</span>
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="atlas-btn-emerald w-full py-3.5 rounded-2xl text-xs font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 mt-1"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Authorizing...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Authorize Admin Session</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/10 text-center text-[11px] text-white/50 font-mono">
            Demo: <span className="text-white/85">admin@nextgenlabs.co</span> / <span className="text-white/85">admin123</span>
          </div>
        </main>

        <footer className="relative z-10 px-6 pb-5 text-[10px] font-mono text-white/40 flex items-center justify-between">
          <span>© {new Date().getFullYear()} BVC SYNTAX HUB</span>
          <span>Root Console</span>
        </footer>
      </div>
    </div>
  );
}
