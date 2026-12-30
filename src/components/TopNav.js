"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  LogOut,
  Code2,
  Trophy,
  ChevronDown,
  Mail,
  Building2,
  BookOpen,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
  Menu,
  Terminal,
  Bell,
  CheckCheck,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Trash2,
  RotateCcw,
  Check
} from "lucide-react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import AtlasLogo from "@/components/atlas/AtlasLogo";

export default function TopNav({ onToggleSidebar, overlay = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user: authUser, logout: authLogout } = useUser();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const dropdownRef = useRef(null);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const [studentTasks, setStudentTasks] = useState([]);
  const [readTaskIds, setReadTaskIds] = useState([]);
  const [dismissedTaskIds, setDismissedTaskIds] = useState([]);

  const [mounted, setMounted] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Load lecturer-assigned tasks for student notification bell & bar
  useEffect(() => {
    if (!mounted) return;
    const role = (localStorage.getItem('bvcec-user-role') || localStorage.getItem('nextgen-user-role') || '').toUpperCase();
    if (role && role !== 'STUDENT') return;
    const uid = localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id') || '';
    const roll = localStorage.getItem('bvcec-user-roll') || '';
    if (!uid && !roll) return;

    const readKey = `bvcec-read-tasks-${uid || roll}`;
    const dismissedKey = `bvcec-dismissed-tasks-${uid || roll}`;
    try {
      const saved = JSON.parse(localStorage.getItem(readKey) || '[]');
      if (Array.isArray(saved)) setReadTaskIds(saved);
    } catch {}
    try {
      const savedDismissed = JSON.parse(localStorage.getItem(dismissedKey) || '[]');
      if (Array.isArray(savedDismissed)) setDismissedTaskIds(savedDismissed);
    } catch {}

    const fetchTasks = () => {
      fetch(`/api/student/tasks?studentId=${encodeURIComponent(uid)}&rollNumber=${encodeURIComponent(roll)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(d => {
          if (d?.success && Array.isArray(d.tasks)) {
            setStudentTasks(d.tasks);
          }
        })
        .catch(() => {});
    };

    fetchTasks();
    const interval = setInterval(fetchTasks, 60000);
    return () => clearInterval(interval);
  }, [mounted, authUser?.id]);

  const allNotificationItems = mounted
    ? studentTasks
        .filter(t => {
          const st = t.observation?.status;
          const isApproved = st === 'APPROVED' || st === 'EVALUATED';
          const isCorrection = st === 'CORRECTION_REQUIRED';
          const isSubmitted = st === 'SUBMITTED_FOR_EVALUATION' || st === 'RESUBMITTED' || st === 'SUBMITTED';
          // Notify on corrections, newly assigned unstarted/draft tasks, or approved tasks
          return isCorrection || isApproved || (!isSubmitted && t.availability !== 'CLOSED');
        })
        .map(t => {
          const st = t.observation?.status;
          const isCorrection = st === 'CORRECTION_REQUIRED';
          const isApproved = st === 'APPROVED' || st === 'EVALUATED';
          const isDraft = st === 'OBSERVATION_PENDING';
          const key = `${t.id}:${st || 'NEW'}`;
          const due = t.closeTime ? new Date(t.closeTime) : null;
          const hoursLeft = due ? Math.ceil((due.getTime() - Date.now()) / 3600000) : null;
          const dueLabel = due
            ? hoursLeft < 0
              ? 'Closed'
              : hoursLeft <= 24
                ? `Due in ${Math.max(1, hoursLeft)}h`
                : `Due ${due.toLocaleDateString([], { month: 'short', day: 'numeric' })}`
            : '';
          return {
            id: t.id,
            key,
            title: `Exp ${t.experimentNumber}: ${t.title}`,
            subject: t.subject,
            facultyName: t.facultyName,
            dueLabel,
            priority: isCorrection ? 0 : !st || isDraft ? 1 : 2,
            badge: isCorrection ? 'Correction' : isApproved ? 'Approved' : isDraft ? 'Draft' : 'New Task',
            isCorrection,
            isApproved,
            isUnread: !readTaskIds.includes(key),
            isDismissed: dismissedTaskIds.includes(key),
          };
        })
        .sort((a, b) => a.priority - b.priority)
    : [];

  const notificationItems = allNotificationItems.filter(n => !n.isDismissed);
  const dismissedNotifCount = allNotificationItems.filter(n => n.isDismissed).length;
  const unreadNotifCount = notificationItems.filter(n => n.isUnread).length;
  const topBannerTask = notificationItems.find(n => n.isUnread && !n.isApproved) || null;

  const getNotifStorageUser = () =>
    localStorage.getItem('bvcec-user-id') || localStorage.getItem('bvcec-user-roll') || '';

  const markTaskRead = (key) => {
    const readKey = `bvcec-read-tasks-${getNotifStorageUser()}`;
    setReadTaskIds(prev => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try { localStorage.setItem(readKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const markAllNotifsRead = () => {
    const readKey = `bvcec-read-tasks-${getNotifStorageUser()}`;
    const allKeys = Array.from(new Set([...readTaskIds, ...notificationItems.map(n => n.key)]));
    setReadTaskIds(allKeys);
    try { localStorage.setItem(readKey, JSON.stringify(allKeys)); } catch {}
  };

  const dismissTaskNotif = (key) => {
    const uid = getNotifStorageUser();
    const dismissedKey = `bvcec-dismissed-tasks-${uid}`;
    const readKey = `bvcec-read-tasks-${uid}`;
    setDismissedTaskIds(prev => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try { localStorage.setItem(dismissedKey, JSON.stringify(next)); } catch {}
      return next;
    });
    setReadTaskIds(prev => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try { localStorage.setItem(readKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const clearAllNotifs = () => {
    const uid = getNotifStorageUser();
    const dismissedKey = `bvcec-dismissed-tasks-${uid}`;
    const readKey = `bvcec-read-tasks-${uid}`;
    const nextDismissed = Array.from(new Set([...dismissedTaskIds, ...notificationItems.map(n => n.key)]));
    const nextRead = Array.from(new Set([...readTaskIds, ...notificationItems.map(n => n.key)]));
    setDismissedTaskIds(nextDismissed);
    setReadTaskIds(nextRead);
    try {
      localStorage.setItem(dismissedKey, JSON.stringify(nextDismissed));
      localStorage.setItem(readKey, JSON.stringify(nextRead));
    } catch {}
  };

  const restoreDismissedNotifs = () => {
    const uid = getNotifStorageUser();
    const dismissedKey = `bvcec-dismissed-tasks-${uid}`;
    setDismissedTaskIds([]);
    try { localStorage.setItem(dismissedKey, JSON.stringify([])); } catch {}
  };

  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState(null);
  const [pwdSuccess, setPwdSuccess] = useState(null);

  const computeInitials = (name, email) => {
    if (name && name !== "Student" && name !== "BVC Student") {
      const parts = name.split(" ").filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return name.slice(0, 2).toUpperCase();
    }
    if (email) return email.split("@")[0].slice(0, 2).toUpperCase();
    return "ST";
  };

  const resolvedName = authUser?.fullName || authUser?.name || (mounted ? localStorage.getItem('bvcec-user-name') : '') || "Student";
  const resolvedEmail = authUser?.email || (mounted ? localStorage.getItem('bvcec-user-email') : '') || "";
  const resolvedRoll = authUser?.rollNumber || authUser?.studentId || (mounted ? localStorage.getItem('bvcec-user-roll') : '') || "";

  const userData = {
    name: resolvedName,
    email: resolvedEmail,
    studentId: resolvedRoll,
    department: authUser?.department || "Computer Science & Engineering",
    batchYear: authUser?.batchYear || "2029",
    organization: authUser?.organization || "BVCEC Odalarevu",
    points: authUser?.points ?? authUser?.totalPoints ?? 0,
    initials: computeInitials(resolvedName, resolvedEmail),
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = () => {
    if (authLogout) authLogout();
    if (typeof window !== 'undefined') {
      localStorage.clear();
      window.dispatchEvent(new Event('bvcec-auth-change'));
      window.location.href = "/login?role=student";
    } else {
      router.push("/login?role=student");
    }
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (pwdForm.newPassword.length < 6) {
      setPwdError("New password must be at least 6 characters long.");
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError("New Password and Confirm Password do not match.");
      return;
    }

    setPwdLoading(true);
    try {
      const storedId = localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id') || '';
      const storedEmail = localStorage.getItem('bvcec-user-email') || userData.email || '';

      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: storedId,
          email: storedEmail,
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
          confirmPassword: pwdForm.confirmPassword
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPwdSuccess(data.message || "Password updated successfully!");
        setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setTimeout(() => { setIsChangePasswordOpen(false); setPwdSuccess(null); }, 1500);
      } else {
        setPwdError(data.error || "Failed to update password.");
      }
    } catch (err) {
      setPwdError("Network error updating password. Please try again.");
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <header className={`${overlay ? 'relative z-40 px-4 sm:px-10 pt-5' : 'sticky top-0 z-30 px-3 sm:px-6 pt-3 pb-1'} print:hidden`}>
      <div className={`${overlay ? 'max-w-[1440px] mx-auto px-2 py-1' : 'atlas-glass max-w-[1440px] mx-auto rounded-full px-4 h-14'} flex items-center justify-between gap-4`}>
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 backdrop-blur-md text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title="Toggle Navigation Menu"
            aria-label="Toggle Side Navigation"
          >
            <Menu className="w-4 h-4" />
          </button>
          <Link href="/user" className="shrink-0">
            <AtlasLogo size="sm" label="BVC SYNTAX HUB" />
          </Link>
        </div>

        {/* Clean Floating Nav Links matching reference video */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-white/85">
          <Link href="/user" className="hover:text-[#D4EE37] transition-colors">Dashboard</Link>
          <Link href="/user/tasks" className="hover:text-[#D4EE37] transition-colors">Labs</Link>
          <Link href="/user/codespace" className="hover:text-[#D4EE37] transition-colors flex items-center gap-1">
            <Terminal className="w-3.5 h-3.5 text-[#D4EE37]" /> Code Space
          </Link>
          <Link href="/user/codearena" className="hover:text-[#D4EE37] transition-colors">CodeArena</Link>
          <Link href="/user/assessments" className="hover:text-[#D4EE37] transition-colors">Assessments</Link>
          <Link href="/user/leaderboard" className="hover:text-[#D4EE37] transition-colors">Leaderboard</Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Student Task Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => { setIsNotifOpen(!isNotifOpen); setIsProfileOpen(false); }}
              className="relative w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Task Notifications"
              aria-label="Task Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#D4EE37] text-[10px] font-bold text-[#0B1014]">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 mt-3 w-80 sm:w-96 atlas-glass-strong rounded-3xl overflow-hidden z-50 atlas-fade-in">
                <div className="p-4 border-b border-white/12 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-mono font-bold text-white uppercase tracking-wider">Lab Task Alerts</span>
                    <p className="text-[10px] text-white/55">{unreadNotifCount} unread notification{unreadNotifCount === 1 ? '' : 's'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotifsRead}
                        className="text-[10px] text-[#D4EE37] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                        title="Mark all as read"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Read all
                      </button>
                    )}
                    {notificationItems.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllNotifs}
                        className="text-[10px] text-rose-300 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                        title="Remove all notifications"
                      >
                        <Trash2 className="w-3 h-3" /> Clear all
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-white/8 text-xs">
                  {notificationItems.length === 0 ? (
                    <div className="py-8 px-4 text-center space-y-2">
                      <p className="text-white/55">No notifications right now.</p>
                      {dismissedNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={restoreDismissedNotifs}
                          className="inline-flex items-center gap-1 text-[11px] text-[#D4EE37] hover:underline font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore {dismissedNotifCount} removed
                        </button>
                      )}
                    </div>
                  ) : (
                    notificationItems.slice(0, 12).map((n) => (
                      <div
                        key={n.key}
                        className={`group flex items-start gap-2 p-3.5 hover:bg-white/10 transition-colors ${n.isUnread ? 'bg-[#22A055]/12' : 'opacity-75'}`}
                      >
                        <Link
                          href={`/user/codespace?taskId=${n.id}`}
                          onClick={() => { markTaskRead(n.key); setIsNotifOpen(false); }}
                          className="flex-1 min-w-0"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-white leading-snug">{n.title}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold shrink-0 ${
                                n.isCorrection
                                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
                                  : n.isApproved
                                    ? 'bg-[#22A055]/25 text-emerald-300 border border-emerald-400/30'
                                    : 'bg-[#D4EE37]/20 text-[#D4EE37] border border-[#D4EE37]/30'
                              }`}
                            >
                              {n.badge}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-white/60 mt-1 gap-2">
                            <span className="truncate">{n.subject} • {n.facultyName}</span>
                            {n.dueLabel && (
                              <span className="font-mono text-[#D4EE37] shrink-0 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {n.dueLabel}
                              </span>
                            )}
                          </div>
                        </Link>
                        <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                          {n.isUnread && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); markTaskRead(n.key); }}
                              className="p-1 rounded-full bg-white/8 hover:bg-[#22A055]/30 text-white/60 hover:text-[#D4EE37] cursor-pointer"
                              title="Mark as read"
                              aria-label="Mark notification as read"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); dismissTaskNotif(n.key); }}
                            className="p-1 rounded-full bg-white/8 hover:bg-rose-500/25 text-white/55 hover:text-rose-200 cursor-pointer"
                            title="Remove notification"
                            aria-label="Remove notification"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="p-2.5 border-t border-white/12 flex items-center justify-between px-4 gap-2">
                  <Link
                    href="/user/tasks"
                    onClick={() => setIsNotifOpen(false)}
                    className="text-[11px] font-semibold text-[#D4EE37] hover:underline"
                  >
                    Open All Lab Tasks →
                  </Link>
                  {notificationItems.length > 0 && dismissedNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={restoreDismissedNotifs}
                      className="text-[10px] text-white/60 hover:text-[#D4EE37] inline-flex items-center gap-1 cursor-pointer"
                      title="Restore removed notifications"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore ({dismissedNotifCount})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-2 p-1 pr-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 backdrop-blur-md transition-all cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-[#22A055] flex items-center justify-center text-white font-bold text-[11px]">
                {userData.initials}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-[11px] font-bold text-white leading-none truncate max-w-[110px]">{userData.name}</p>
                <p className="text-[9px] font-mono text-[#D4EE37] leading-none mt-0.5">{userData.studentId || "STUDENT"}</p>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-white/75 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-3 w-80 atlas-glass-strong rounded-3xl overflow-hidden z-50 atlas-fade-in">
                <div className="p-4 border-b border-white/12">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#22A055] to-[#D4EE37] flex items-center justify-center text-[#0B1014] font-extrabold text-base">
                      {userData.initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm truncate">{userData.name}</h3>
                      <p className="text-xs text-[#D4EE37] flex items-center gap-1 font-mono mt-0.5">
                        <Trophy className="w-3 h-3" /> {userData.points} Points
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[11px] text-white/75">
                    <div className="flex items-center gap-2 bg-black/30 px-3 py-2 rounded-xl border border-white/10">
                      <Mail className="w-3.5 h-3.5 text-[#D4EE37] shrink-0" />
                      <span className="truncate font-mono">{userData.email}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-black/30 px-3 py-2 rounded-xl border border-white/10">
                      <Building2 className="w-3.5 h-3.5 text-[#22A055] shrink-0" />
                      <span className="truncate">{userData.organization}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-black/30 px-3 py-2 rounded-xl border border-white/10">
                      <BookOpen className="w-3.5 h-3.5 text-white/70 shrink-0" />
                      <span className="truncate font-mono">Batch {userData.batchYear} • {userData.studentId}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-b border-white/12 space-y-2.5">
                  <h4 className="text-[10px] font-mono text-white/55 uppercase tracking-[0.14em] flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-[#D4EE37]" /> Language Proficiency
                  </h4>
                  <div>
                    <div className="flex justify-between text-xs mb-1"><span className="text-white/90">Python</span><span className="text-[#D4EE37] font-mono">92%</span></div>
                    <div className="h-1.5 bg-white/12 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-[#22A055] to-[#D4EE37]" style={{ width: "92%" }} /></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1"><span className="text-white/90">C / C++</span><span className="text-emerald-300 font-mono">84%</span></div>
                    <div className="h-1.5 bg-white/12 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-emerald-500 to-[#D4EE37]" style={{ width: "84%" }} /></div>
                  </div>
                </div>

                <div className="p-2.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => { setIsChangePasswordOpen(true); setIsProfileOpen(false); setPwdError(null); setPwdSuccess(null); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 rounded-xl cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#D4EE37]" /> Change Password
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 rounded-xl cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Student Task Notification Bar (shown when lecturer assigned new task or requested correction) */}
      {mounted && topBannerTask && pathname !== '/user/codespace' && (
        <div className="max-w-[1440px] mx-auto mt-2 px-2">
          <div
            className={`rounded-2xl px-4 py-2 backdrop-blur-xl border flex flex-wrap items-center justify-between gap-2 text-xs shadow-lg ${
              topBannerTask.isCorrection
                ? 'bg-rose-950/75 border-rose-400/40 text-rose-100'
                : 'bg-[#0B1410]/80 border-[#D4EE37]/35 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {topBannerTask.isCorrection ? (
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
              ) : (
                <Bell className="w-4 h-4 text-[#D4EE37] shrink-0" />
              )}
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-white/12 text-[#D4EE37] shrink-0">
                {topBannerTask.badge}
              </span>
              <span className="font-semibold truncate">
                {topBannerTask.title}
              </span>
              <span className="hidden md:inline text-white/60 truncate">
                — {topBannerTask.subject} ({topBannerTask.facultyName})
              </span>
              {topBannerTask.dueLabel && (
                <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-[#D4EE37] shrink-0">
                  <Clock className="w-3 h-3" /> {topBannerTask.dueLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/user/codespace?taskId=${topBannerTask.id}`}
                onClick={() => markTaskRead(topBannerTask.key)}
                className="atlas-btn-emerald px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1"
              >
                Open Task <ArrowUpRight className="w-3 h-3" />
              </Link>
              <Link
                href="/user/tasks"
                className="hidden sm:inline text-[11px] text-white/75 hover:text-[#D4EE37] font-semibold"
              >
                All ({unreadNotifCount})
              </Link>
              <button
                type="button"
                onClick={() => dismissTaskNotif(topBannerTask.key)}
                className="p-1 rounded-full hover:bg-white/15 text-white/70 hover:text-white cursor-pointer"
                title="Remove notification"
                aria-label="Remove notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {mounted && isChangePasswordOpen && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          onClick={(e) => { if (e.target === e.currentTarget) setIsChangePasswordOpen(false); }}
        >
          <div className="w-full max-w-md atlas-glass-strong rounded-3xl overflow-hidden max-h-[90vh] overflow-y-auto atlas-fade-in">
            <div className="h-[3px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/12">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#22A055]/25 border border-[#D4EE37]/30 flex items-center justify-center text-[#D4EE37]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Change Password</h3>
                  <p className="text-[11px] text-white/60">Update your account credentials</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsChangePasswordOpen(false)} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleChangePasswordSubmit} className="p-6 space-y-4">
              {pwdError && <div className="p-3 bg-rose-500/15 border border-rose-500/35 rounded-2xl flex items-center gap-2.5 text-xs text-rose-200"><AlertCircle className="w-4 h-4 shrink-0" /><span>{pwdError}</span></div>}
              {pwdSuccess && <div className="p-3 bg-[#22A055]/20 border border-[#D4EE37]/35 rounded-2xl flex items-center gap-2.5 text-xs text-[#D4EE37]"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{pwdSuccess}</span></div>}
              <div className="relative">
                <input type={showCurrentPwd ? "text" : "password"} value={pwdForm.currentPassword} onChange={(e) => setPwdForm(prev => ({ ...prev, currentPassword: e.target.value }))} placeholder="Current password" className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" />
                <button type="button" onClick={() => setShowCurrentPwd(!showCurrentPwd)} className="absolute right-3 top-2.5 text-white/50 hover:text-white cursor-pointer">{showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
              <div className="relative">
                <input type={showNewPwd ? "text" : "password"} value={pwdForm.newPassword} onChange={(e) => setPwdForm(prev => ({ ...prev, newPassword: e.target.value }))} required placeholder="New password (min 6 chars)" className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" />
                <button type="button" onClick={() => setShowNewPwd(!showNewPwd)} className="absolute right-3 top-2.5 text-white/50 hover:text-white cursor-pointer">{showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
              <div className="relative">
                <input type={showConfirmPwd ? "text" : "password"} value={pwdForm.confirmPassword} onChange={(e) => setPwdForm(prev => ({ ...prev, confirmPassword: e.target.value }))} required placeholder="Confirm new password" className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" />
                <button type="button" onClick={() => setShowConfirmPwd(!showConfirmPwd)} className="absolute right-3 top-2.5 text-white/50 hover:text-white cursor-pointer">{showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setIsChangePasswordOpen(false)} className="atlas-pill-outline px-4 py-2 rounded-full text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={pwdLoading} className="atlas-btn-emerald px-5 py-2 rounded-full text-xs font-bold disabled:opacity-50 cursor-pointer">{pwdLoading ? "Saving..." : "Save Changes"}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
}
