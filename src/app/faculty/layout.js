'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Users,
  Layers,
  FileText,
  LogOut,
  LayoutDashboard,
  PlusCircle,
  ClipboardCheck,
  Bell,
  CheckCheck,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  X,
  Menu,
  MoreVertical,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import AtlasBackdrop from '@/components/atlas/AtlasBackdrop';
import AtlasLogo from '@/components/atlas/AtlasLogo';

const navItems = [
  { name: 'Dashboard', href: '/faculty', icon: LayoutDashboard, section: 'TEACHING' },
  { name: 'Classes', href: '/faculty/allocations', icon: Layers, section: 'TEACHING' },
  { name: 'Students', href: '/faculty/students', icon: Users, section: 'TEACHING' },
  { name: 'Create Task', href: '/faculty/tasks', icon: PlusCircle, section: 'EVALUATION' },
  { name: 'Observations', href: '/faculty/observations', icon: FileText, section: 'EVALUATION' },
  { name: 'Exams', href: '/faculty/exams', icon: ClipboardCheck, section: 'EVALUATION' },
];

const drawerGroups = [
  { title: 'TEACHING', items: navItems.filter((i) => i.section === 'TEACHING') },
  { title: 'EVALUATION', items: navItems.filter((i) => i.section === 'EVALUATION') },
];

export default function FacultyLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [facultyUser, setFacultyUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [mounted, setMounted] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState(null);
  const [pwdSuccess, setPwdSuccess] = useState(null);

  useEffect(() => { setMounted(true); }, []);

  const fetchNotifications = async (targetId) => {
    if (!targetId) return;
    try {
      const res = await fetch(`/api/faculty/notifications?facultyId=${encodeURIComponent(targetId)}`);
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (e) { console.error('Failed to load notifications:', e); }
  };

  useEffect(() => {
    const role = (localStorage.getItem('bvcec-user-role') || localStorage.getItem('nextgen-user-role') || '').toUpperCase();
    const name = localStorage.getItem('bvcec-user-name');
    const email = localStorage.getItem('bvcec-user-email');
    const id = localStorage.getItem('bvcec-user-id');

    if (role === 'STUDENT') { router.replace('/user'); return; }
    if (!id && !role) { router.replace('/login?role=faculty'); return; }

    const currentId = id || 'faculty-java';
    setFacultyUser(name ? { id: currentId, name, email, role: role || 'FACULTY' } : { id: currentId, name: 'Prof. S. R. Sharma', email: 'faculty.java@bvcgroup.in', role: 'FACULTY' });
    fetchNotifications(currentId);
    const interval = setInterval(() => fetchNotifications(currentId), 20000);
    return () => clearInterval(interval);
  }, [router]);

  useEffect(() => {
    const handleClickOutside = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setIsNotifOpen(false); };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAllRead = async () => {
    if (!facultyUser?.id) return;
    try {
      await fetch('/api/faculty/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ facultyId: facultyUser.id, markAllRead: true }) });
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (e) {}
  };

  const handleLogout = () => {
    localStorage.clear();
    window.dispatchEvent(new Event('bvcec-auth-change'));
    window.location.href = '/login?logout=true&role=faculty';
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError(null); setPwdSuccess(null);
    if (pwdForm.newPassword.length < 6) { setPwdError("New password must be at least 6 characters long."); return; }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) { setPwdError("New Password and Confirm Password do not match."); return; }
    setPwdLoading(true);
    try {
      const storedId = localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id') || facultyUser?.id || '';
      const storedEmail = localStorage.getItem('bvcec-user-email') || facultyUser?.email || '';
      const res = await fetch('/api/user/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: storedId, email: storedEmail, currentPassword: pwdForm.currentPassword, newPassword: pwdForm.newPassword, confirmPassword: pwdForm.confirmPassword }) });
      const data = await res.json();
      if (res.ok && data.success) {
        setPwdSuccess(data.message || "Password updated successfully!");
        setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setTimeout(() => { setIsChangePasswordOpen(false); setPwdSuccess(null); }, 1500);
      } else { setPwdError(data.error || "Failed to update password."); }
    } catch (err) { setPwdError("Network error updating password."); } finally { setPwdLoading(false); }
  };

  return (
    <div className="relative min-h-screen bg-[#0B1014] text-white flex flex-col font-sans">
      <AtlasBackdrop image="/showcase/labs.jpg" blur="md" dim={0.74} />
      <div className="fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent z-50 pointer-events-none" />

      <header className="relative z-40 sticky top-0 px-3 sm:px-6 pt-3">
        <div className="atlas-glass max-w-7xl mx-auto rounded-full px-3.5 sm:px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors" aria-label="Open Faculty menu">
              <Menu className="w-4 h-4" />
            </button>
            <Link href="/faculty" className="shrink-0">
              <AtlasLogo size="sm" showSub label="BVC SYNTAX HUB" subLabel="Faculty Lab Desk" />
            </Link>
          </div>

          <nav className="hidden xl:flex items-center gap-1 p-1 rounded-full bg-black/25 border border-white/10 text-xs font-semibold">
            {navItems.map((item) => {
              const isActive = pathname === item.href || (pathname?.startsWith(item.href) && item.href !== '/faculty');
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#22A055]/30 text-[#D4EE37] border border-[#D4EE37]/30'
                      : 'text-white/75 hover:text-white hover:bg-white/8 border border-transparent'
                  }`}
                >
                  <span>{item.name}</span>
                  {item.href === '/faculty/observations' && unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#D4EE37] text-[#0B1014] text-[9px] font-bold leading-none">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative" ref={notifRef}>
              <button type="button" onClick={() => setIsNotifOpen(!isNotifOpen)} className="relative w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center cursor-pointer">
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#D4EE37] text-[10px] font-bold text-[#0B1014]">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>
              {isNotifOpen && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 atlas-glass-strong rounded-3xl z-50 overflow-hidden atlas-fade-in">
                  <div className="p-4 border-b border-white/12 flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-white uppercase tracking-wider">Observations Inbox</span>
                    {unreadCount > 0 && <button onClick={markAllRead} className="text-[11px] text-[#D4EE37] flex items-center gap-1 font-semibold cursor-pointer"><CheckCheck className="w-3.5 h-3.5" /> Mark read</button>}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-white/8 text-xs">
                    {notifications.length === 0 ? <div className="py-8 text-center text-white/50">No notifications yet</div> : notifications.slice(0, 15).map((n) => (
                      <Link key={n.id} href={`/faculty/observations?observationId=${n.id}`} onClick={() => setIsNotifOpen(false)} className={`block p-3.5 hover:bg-white/8 ${n.isRead ? 'opacity-65' : 'bg-[#22A055]/12'}`}>
                        <p className="font-semibold text-white">{n.studentName} {n.rollNumber && <span className="text-[10px] font-mono text-[#D4EE37] ml-1">{n.rollNumber}</span>}</p>
                        <p className="text-white/65 text-[11px] mt-0.5 line-clamp-1">Exp {n.experimentNumber}: {n.experimentTitle}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-[11px] font-bold text-white leading-none">{facultyUser?.name || 'Faculty'}</p>
              <p className="text-[10px] font-mono text-[#D4EE37] truncate max-w-[130px] leading-none mt-0.5">{facultyUser?.email}</p>
            </div>
            <button type="button" onClick={() => { setIsChangePasswordOpen(true); setPwdError(null); setPwdSuccess(null); }} className="hidden md:flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-xs font-semibold cursor-pointer">
              <Lock className="w-3.5 h-3.5 text-[#D4EE37]" />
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
          <div className="relative w-72 h-[calc(100vh-16px)] m-2 rounded-3xl atlas-glass-strong flex flex-col z-10 overflow-hidden atlas-fade-in">
            <div className="h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent shrink-0" />
            <div className="p-4 border-b border-white/12 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#D4EE37]" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white">Faculty Portal</p>
                  <p className="text-[10px] font-mono text-white/50">BVC Syntax Hub</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsSidebarOpen(false)} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"><MoreVertical className="w-4 h-4 text-[#D4EE37]" /></button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {drawerGroups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="px-3 text-[10px] font-mono font-bold text-white/45 uppercase tracking-[0.16em]">{group.title}</div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href || (pathname?.startsWith(item.href) && item.href !== '/faculty');
                    return (
                      <Link key={item.name} href={item.href} onClick={() => setIsSidebarOpen(false)} className={`flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all ${isActive ? 'atlas-btn-emerald' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
                        <div className="flex items-center gap-2.5"><Icon className="w-4 h-4" /><span>{item.name}</span></div>
                        {item.href === '/faculty/observations' && unreadCount > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#D4EE37] text-[#0B1014] text-[9px] font-bold">{unreadCount}</span>
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="p-3.5 border-t border-white/12">
              <button type="button" onClick={() => { setIsSidebarOpen(false); setIsChangePasswordOpen(true); }} className="atlas-pill-outline w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold cursor-pointer">
                <Lock className="w-3.5 h-3.5" /> Change Password
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 atlas-fade-in">{children}</main>

      <footer className="relative z-10 border-t border-white/10 py-4 text-center text-[11px] text-white/55 font-mono">
        Bonam Venkatachalam Engineering College, Odalarevu – 533210 • BVC Syntax Hub Digital Lab Suite
      </footer>

      {mounted && isChangePasswordOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md" onClick={(e) => { if (e.target === e.currentTarget) setIsChangePasswordOpen(false); }}>
          <div className="w-full max-w-md atlas-glass-strong rounded-3xl overflow-hidden atlas-fade-in">
            <div className="h-[3px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/12">
              <h3 className="text-sm font-bold text-white flex items-center gap-2"><Lock className="w-4 h-4 text-[#D4EE37]" /> Change Password</h3>
              <button type="button" onClick={() => setIsChangePasswordOpen(false)} className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleChangePasswordSubmit} className="p-6 space-y-4">
              {pwdError && <div className="p-3 bg-rose-500/15 border border-rose-500/35 rounded-2xl text-xs text-rose-200 flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{pwdError}</span></div>}
              {pwdSuccess && <div className="p-3 bg-[#22A055]/20 border border-[#D4EE37]/35 rounded-2xl text-xs text-[#D4EE37] flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{pwdSuccess}</span></div>}
              <div className="relative"><input type={showCurrentPwd ? "text" : "password"} value={pwdForm.currentPassword} onChange={(e) => setPwdForm(p => ({ ...p, currentPassword: e.target.value }))} placeholder="Current password" required className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" /><button type="button" onClick={() => setShowCurrentPwd(!showCurrentPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
              <div className="relative"><input type={showNewPwd ? "text" : "password"} value={pwdForm.newPassword} onChange={(e) => setPwdForm(p => ({ ...p, newPassword: e.target.value }))} placeholder="New password" required className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" /><button type="button" onClick={() => setShowNewPwd(!showNewPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
              <div className="relative"><input type={showConfirmPwd ? "text" : "password"} value={pwdForm.confirmPassword} onChange={(e) => setPwdForm(p => ({ ...p, confirmPassword: e.target.value }))} placeholder="Confirm new password" required className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" /><button type="button" onClick={() => setShowConfirmPwd(!showConfirmPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setIsChangePasswordOpen(false)} className="atlas-pill-outline px-4 py-2 rounded-full text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={pwdLoading} className="atlas-btn-emerald px-5 py-2 rounded-full text-xs font-bold disabled:opacity-50 cursor-pointer">{pwdLoading ? "Saving..." : "Save Changes"}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
