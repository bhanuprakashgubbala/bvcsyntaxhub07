'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FileText,
  LogOut,
  ShieldCheck,
  LayoutDashboard,
  UserPlus,
  Upload,
  Sliders,
  Layers,
  Users,
  BarChart3,
  BookOpen,
  Terminal,
  Menu,
  X,
  MoreVertical,
  User,
  Lock,
  Mail,
  Key,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  ChevronRight,
  Search
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import AtlasBackdrop from '@/components/atlas/AtlasBackdrop';
import AtlasLogo from '@/components/atlas/AtlasLogo';

const primaryNavItems = [
  { name: 'Overview', href: '/hod', icon: LayoutDashboard },
  { name: 'Allocations', href: '/hod/allocations', icon: BookOpen },
  { name: 'Registrations', href: '/hod/registration', icon: UserPlus },
  { name: 'Submissions', href: '/hod/submissions', icon: FileText },
  { name: 'Analytics', href: '/hod/analytics', icon: BarChart3 },
];

const drawerSections = [
  {
    title: 'DEPARTMENT CONTROL',
    items: [
      { name: 'Overview', href: '/hod', icon: LayoutDashboard },
      { name: 'Faculty Directory', href: '/hod/faculty', icon: Users },
      { name: 'Sections', href: '/hod/sections', icon: Layers },
      { name: 'Allocations', href: '/hod/allocations', icon: BookOpen },
    ],
  },
  {
    title: 'OPERATIONS & RECORDS',
    items: [
      { name: 'Registrations', href: '/hod/registration', icon: UserPlus },
      { name: 'Bulk Registration', href: '/hod/bulk-registration', icon: Upload },
      { name: 'Submissions', href: '/hod/submissions', icon: FileText },
      { name: 'Analytics', href: '/hod/analytics', icon: BarChart3 },
      { name: 'Code Space', href: '/hod/codespace', icon: Terminal },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { name: 'Customization', href: '/hod/customization', icon: Sliders },
    ],
  },
];

const allQuickRoutes = drawerSections.flatMap((s) => s.items);

export default function HodLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hodUser, setHodUser] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState('');

  const filteredSections = useMemo(() => {
    const q = drawerQuery.trim().toLowerCase();
    if (!q) return drawerSections;
    return drawerSections
      .map((s) => ({ ...s, items: s.items.filter((i) => i.name.toLowerCase().includes(q)) }))
      .filter((s) => s.items.length > 0);
  }, [drawerQuery]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ userId: 'bsnmurthy@bvcgroup.in', currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);

  useEffect(() => {
    const role = (localStorage.getItem('bvcec-user-role') || localStorage.getItem('nextgen-user-role') || '').toUpperCase();
    const name = localStorage.getItem('bvcec-user-name');
    const email = localStorage.getItem('bvcec-user-email');
    const id = localStorage.getItem('bvcec-user-id');

    if (role === 'STUDENT') { router.replace('/user'); return; }
    if (role === 'FACULTY') { router.replace('/faculty'); return; }
    if (!id && !role) { router.replace('/login?role=hod'); return; }

    const currentEmail = email || 'bsnmurthy@bvcgroup.in';
    setHodUser({ name: name || 'Dr. B S N Murthy', email: currentEmail, role: role || 'HOD' });
    setProfileForm(prev => ({ ...prev, userId: currentEmail }));
  }, [router]);

  const handleLogout = () => {
    localStorage.clear();
    window.dispatchEvent(new Event('bvcec-auth-change'));
    window.location.href = '/login?logout=true&role=hod';
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileError(null); setProfileSuccess(null);
    if (profileForm.newPassword) {
      if (profileForm.newPassword.length < 6) { setProfileError('New password must be at least 6 characters long.'); return; }
      if (profileForm.newPassword !== profileForm.confirmPassword) { setProfileError('Passwords do not match.'); return; }
    }
    if (!profileForm.userId.toLowerCase().endsWith('@bvcgroup.in')) { setProfileError('Must end with @bvcgroup.in'); return; }
    setProfileLoading(true);
    try {
      const res = await fetch('/api/hod/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ newEmail: profileForm.userId.trim().toLowerCase(), newPassword: profileForm.newPassword ? profileForm.newPassword.trim() : undefined, currentPassword: profileForm.currentPassword ? profileForm.currentPassword.trim() : undefined }) });
      const data = await res.json();
      if (res.ok && data.success) {
        setProfileSuccess('HOD credentials updated successfully!');
        localStorage.setItem('bvcec-user-email', profileForm.userId.trim().toLowerCase());
        setHodUser(prev => ({ ...prev, email: profileForm.userId.trim().toLowerCase() }));
        setProfileForm(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));
        setTimeout(() => { setIsProfileOpen(false); setProfileSuccess(null); }, 2000);
      } else { setProfileError(data.error || 'Failed to update HOD profile.'); }
    } catch (err) { setProfileError('Network error while updating credentials.'); } finally { setProfileLoading(false); }
  };

  return (
    <div className="relative min-h-screen bg-[#0B1014] text-white flex flex-col font-sans">
      <AtlasBackdrop image="/showcase/campus.jpg" blur="md" dim={0.74} />
      <div className="fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent z-50 pointer-events-none" />

      <header className="relative z-40 sticky top-0 px-3 sm:px-6 pt-3">
        <div className="atlas-glass max-w-7xl mx-auto rounded-full px-3.5 sm:px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              aria-label="Open HOD navigation drawer"
              title="All HOD Modules (Ctrl+K)"
            >
              <Menu className="w-4 h-4" />
            </button>
            <Link href="/hod" className="shrink-0">
              <AtlasLogo size="sm" showSub label="BVC SYNTAX HUB" subLabel="HOD Control • Odalarevu" />
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-black/25 border border-white/10 text-xs font-semibold">
            {primaryNavItems.map((item) => {
              const isActive = pathname === item.href || (pathname?.startsWith(item.href) && item.href !== '/hod');
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#22A055]/30 text-[#D4EE37] border border-[#D4EE37]/30'
                      : 'text-white/75 hover:text-white hover:bg-white/8 border border-transparent'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-mono text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Quick Jump to any HOD module"
            >
              <Search className="w-3.5 h-3.5 text-[#D4EE37]" />
              <span>Modules</span>
              <span className="px-1.5 py-0.5 rounded bg-black/35 text-[9px] text-white/55">Ctrl K</span>
            </button>
            <button type="button" onClick={() => setIsProfileOpen(true)} className="flex items-center gap-2 p-1 sm:pl-3 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 cursor-pointer transition-colors">
              <div className="text-right hidden sm:block">
                <p className="text-[11px] font-bold text-white leading-none">{hodUser?.name || 'Dr. B S N Murthy'}</p>
                <p className="text-[10px] font-mono text-[#D4EE37] truncate max-w-[130px] leading-none mt-0.5">{hodUser?.email}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#22A055] to-[#D4EE37] flex items-center justify-center text-[#0B1014] font-extrabold text-[10px]">HOD</div>
            </button>
            <button onClick={handleLogout} className="atlas-pill-outline flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer">
              <LogOut className="w-3.5 h-3.5" /><span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {isSidebarOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative w-76 max-w-[88vw] h-[calc(100vh-16px)] m-2 rounded-3xl atlas-glass-strong flex flex-col z-10 overflow-hidden atlas-fade-in">
            <div className="h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent shrink-0" />
            <div className="p-4 border-b border-white/12 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#D4EE37]" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-white">HOD Console</p>
                    <p className="text-[10px] font-mono text-white/50">{allQuickRoutes.length} Department Modules</p>
                  </div>
                </div>
                <button type="button" onClick={() => setIsSidebarOpen(false)} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer" aria-label="Close drawer">
                  <MoreVertical className="w-4 h-4 text-[#D4EE37]" />
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={drawerQuery}
                  onChange={(e) => setDrawerQuery(e.target.value)}
                  placeholder="Jump to module..."
                  className="atlas-input w-full rounded-xl pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-4 [&::-webkit-scrollbar]:hidden">
              {filteredSections.map((section) => (
                <div key={section.title} className="space-y-1">
                  <div className="px-3 text-[10px] font-mono font-bold text-white/45 uppercase tracking-[0.16em]">
                    {section.title}
                  </div>
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href || (pathname?.startsWith(item.href) && item.href !== '/hod');
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => { setIsSidebarOpen(false); setDrawerQuery(''); }}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                          isActive ? 'atlas-btn-emerald' : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-white/60'}`} />
                          <span>{item.name}</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                      </Link>
                    );
                  })}
                </div>
              ))}
              {filteredSections.length === 0 && (
                <p className="text-center text-xs text-white/50 py-6">No matching modules.</p>
              )}
            </nav>

            <div className="p-3.5 border-t border-white/12 space-y-2">
              <button type="button" onClick={() => { setIsSidebarOpen(false); setIsProfileOpen(true); }} className="atlas-pill-outline w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold cursor-pointer">
                <User className="w-3.5 h-3.5" /> HOD Profile & Security
              </button>
            </div>
          </div>
        </div>
      )}

      {isProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="relative w-full max-w-md atlas-glass-strong rounded-3xl p-6 sm:p-7 overflow-hidden atlas-fade-in">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
            <button type="button" onClick={() => setIsProfileOpen(false)} className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
            <h3 className="text-lg font-bold text-white mb-1 flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-[#D4EE37]" /> HOD Account & Security</h3>
            <p className="text-xs text-white/60 mb-4">Update Institutional User ID and Password</p>
            {profileError && <div className="p-3 mb-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{profileError}</span></div>}
            {profileSuccess && <div className="p-3 mb-3 rounded-2xl bg-[#22A055]/20 border border-[#D4EE37]/35 text-xs text-[#D4EE37] flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{profileSuccess}</span></div>}
            <form onSubmit={handleUpdateProfile} className="space-y-3.5">
              <div className="relative"><input type="email" required value={profileForm.userId} onChange={(e) => setProfileForm(p => ({ ...p, userId: e.target.value }))} className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pl-9" /><Mail className="w-4 h-4 text-white/45 absolute left-3 top-2.5" /></div>
              <div className="relative"><input type={showCurrentPwd ? "text" : "password"} value={profileForm.currentPassword} onChange={(e) => setProfileForm(p => ({ ...p, currentPassword: e.target.value }))} placeholder="Current password" className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pl-9 pr-10" /><Key className="w-4 h-4 text-white/45 absolute left-3 top-2.5" /><button type="button" onClick={() => setShowCurrentPwd(!showCurrentPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
              <div className="relative"><input type={showNewPwd ? "text" : "password"} value={profileForm.newPassword} onChange={(e) => setProfileForm(p => ({ ...p, newPassword: e.target.value }))} placeholder="New password (optional)" minLength={6} className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pl-9 pr-10" /><Lock className="w-4 h-4 text-white/45 absolute left-3 top-2.5" /><button type="button" onClick={() => setShowNewPwd(!showNewPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
              {profileForm.newPassword && (
                <div className="relative"><input type={showConfirmPwd ? "text" : "password"} value={profileForm.confirmPassword} onChange={(e) => setProfileForm(p => ({ ...p, confirmPassword: e.target.value }))} placeholder="Confirm new password" required minLength={6} className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pl-9 pr-10" /><Lock className="w-4 h-4 text-white/45 absolute left-3 top-2.5" /><button type="button" onClick={() => setShowConfirmPwd(!showConfirmPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
              )}
              <button type="submit" disabled={profileLoading} className="atlas-btn-emerald w-full py-3 rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                {profileLoading ? (<><RefreshCw className="w-4 h-4 animate-spin" /><span>Saving...</span></>) : (<><ShieldCheck className="w-4 h-4" /><span>Update HOD Credentials</span></>)}
              </button>
            </form>
          </div>
        </div>
      )}

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 atlas-fade-in">{children}</main>

      <footer className="relative z-10 border-t border-white/10 py-4 text-center text-[11px] text-white/55 font-mono">
        Bonam Venkatachalam Engineering College • Autonomous • Odalarevu – 533210
      </footer>
    </div>
  );
}
