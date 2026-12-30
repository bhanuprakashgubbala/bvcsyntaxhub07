"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Code2,
  Users,
  FileCode,
  ShieldCheck,
  LogOut,
  ExternalLink,
} from "lucide-react";
import AtlasBackdrop from "@/components/atlas/AtlasBackdrop";
import AtlasLogo from "@/components/atlas/AtlasLogo";

const ADMIN_NAV = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "Problems Manager", href: "/admin/problems", icon: Code2 },
  { name: "Students & Scores", href: "/admin/students", icon: Users },
  { name: "Submissions Log", href: "/admin/submissions", icon: FileCode },
];

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adminUser, setAdminUser] = useState(null);

  useEffect(() => {
    if (pathname === "/admin/login") return;
    const token = localStorage.getItem("nextgen-admin-token");
    const userStr = localStorage.getItem("nextgen-admin-user");
    if (!token && pathname !== "/admin/login") { router.push("/admin/login"); return; }
    if (userStr) {
      try { setAdminUser(JSON.parse(userStr)); } catch (e) { setAdminUser({ name: "Administrator", role: "SuperAdmin" }); }
    }
  }, [pathname, router]);

  if (pathname === "/admin/login") return <>{children}</>;

  const handleSignOut = () => {
    localStorage.removeItem("nextgen-admin-token");
    localStorage.removeItem("nextgen-admin-user");
    router.push("/admin/login");
  };

  return (
    <div className="relative min-h-screen bg-[#0B1014] text-white font-sans flex">
      <AtlasBackdrop image="/showcase/visualizer.jpg" blur="lg" dim={0.78} />

      <aside className="fixed left-3 top-3 bottom-3 w-64 atlas-glass-strong rounded-3xl flex flex-col z-40 overflow-hidden">
        <div className="h-[3px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
        <div className="p-5 border-b border-white/12">
          <AtlasLogo size="md" showSub label="NextGen Admin" subLabel="ROOT CONSOLE" />
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1.5">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl font-semibold text-xs transition-all ${isActive ? 'atlas-btn-emerald' : 'text-white/75 hover:text-white hover:bg-white/10'}`}>
                <Icon className="w-4 h-4" /><span>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/12 space-y-2">
          <Link href="/user" className="atlas-pill-outline w-full flex items-center justify-between px-3.5 py-2 rounded-full text-xs font-semibold">
            <span className="flex items-center gap-2"><ExternalLink className="w-3.5 h-3.5" /> Student View</span>
            <span className="text-[10px] font-mono opacity-70">/user</span>
          </Link>
          <button onClick={handleSignOut} className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-full bg-rose-500/18 border border-rose-400/30 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 cursor-pointer">
            <LogOut className="w-3.5 h-3.5" /> Sign Out Admin
          </button>
        </div>
      </aside>

      <div className="relative z-10 ml-[276px] flex-1 flex flex-col min-h-screen pr-3">
        <header className="sticky top-3 z-30 mt-3 atlas-glass h-14 rounded-full flex items-center justify-between px-5">
          <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-[#22A055]/25 text-[#D4EE37] border border-[#D4EE37]/30 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Root Console Active
          </span>
          <div className="flex items-center gap-2.5 text-xs text-white">
            <div className="w-8 h-8 rounded-full bg-[#22A055] flex items-center justify-center font-bold text-xs">A</div>
            <span className="font-semibold hidden sm:inline">{adminUser?.name || "System Admin"}</span>
          </div>
        </header>
        <main className="flex-1 py-6 px-2 atlas-fade-in">{children}</main>
      </div>
    </div>
  );
}
