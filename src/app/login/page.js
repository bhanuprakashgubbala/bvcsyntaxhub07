"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  GraduationCap, 
  Users, 
  ShieldCheck, 
  Lock, 
  Mail, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  ArrowRight, 
  Sparkles, 
  CheckCircle2,
  X,
  Phone,
  ChevronRight,
  Check,
  RefreshCw,
  Terminal,
  Cpu,
  FileCheck2,
  Zap,
  Search,
  User,
  Swords,
  BookOpen,
  BoxSelect
} from "lucide-react";
import AtlasLogo from "@/components/atlas/AtlasLogo";

export default function LoginPage() {
  const router = useRouter();

  // Active Login Role Card: 'STUDENT' | 'FACULTY' | 'HOD'
  const [activeRole, setActiveRole] = useState("STUDENT");

  // Existing Login Form States
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Mandatory First-Login Password Change Modal States
  const [isFirstLoginModalOpen, setIsFirstLoginModalOpen] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const [firstLoginNewPwd, setFirstLoginNewPwd] = useState("");
  const [firstLoginConfirmPwd, setFirstLoginConfirmPwd] = useState("");
  const [showFirstLoginPwd, setShowFirstLoginPwd] = useState(false);
  const [showFirstLoginConfirmPwd, setShowFirstLoginConfirmPwd] = useState(false);
  const [firstLoginLoading, setFirstLoginLoading] = useState(false);
  const [firstLoginError, setFirstLoginError] = useState(null);

  // Forgot Password Modal States
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotMethod, setForgotMethod] = useState("EMAIL"); // 'EMAIL' | 'PHONE'
  const [forgotStep, setForgotStep] = useState("INPUT"); // 'INPUT' | 'OTP' | 'RESET' | 'SUCCESS'
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [forgotPhone, setForgotPhone] = useState("");
  const [forgotTargetEmail, setForgotTargetEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotResetToken, setForgotResetToken] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [showForgotNewPwd, setShowForgotNewPwd] = useState(false);
  const [showForgotConfirmPwd, setShowForgotConfirmPwd] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState(null);
  const [forgotSuccess, setForgotSuccess] = useState(null);
  const [forgotCooldown, setForgotCooldown] = useState(0);

  // Cooldown timers
  useEffect(() => {
    let interval = null;
    if (forgotCooldown > 0) {
      interval = setInterval(() => setForgotCooldown(c => Math.max(0, c - 1)), 1000);
    }
    return () => clearInterval(interval);
  }, [forgotCooldown]);

  // On mount: check URL query params and clear stale sessions if arriving at login
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const roleParam = params.get("role")?.toUpperCase();
        if (roleParam === "STUDENT" || roleParam === "FACULTY" || roleParam === "HOD") {
          handleRoleSelect(roleParam);
        } else {
          // Default to student on fresh landing
          setActiveRole("STUDENT");
        }

        // If logging out or explicitly visiting login, clear stale user credentials
        if (params.get("logout") === "true") {
          localStorage.removeItem("bvcec-user-id");
          localStorage.removeItem("bvcec-user-email");
          localStorage.removeItem("bvcec-user-name");
          localStorage.removeItem("bvcec-user-role");
          localStorage.removeItem("bvcec-user-roll");
          localStorage.removeItem("nextgen-user-id");
          localStorage.removeItem("nextgen-user-role");
        }
      }
    } catch (e) {}
  }, []);

  // Alt+1/2/3 keyboard role shortcuts for ultra-fast login
  useEffect(() => {
    const onShortcut = (e) => {
      if (!e.altKey) return;
      if (e.key === "1") { e.preventDefault(); handleRoleSelect("STUDENT", false); }
      if (e.key === "2") { e.preventDefault(); handleRoleSelect("FACULTY", false); }
      if (e.key === "3") { e.preventDefault(); handleRoleSelect("HOD", false); }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  const formCardRef = useRef(null);
  const identifierInputRef = useRef(null);

  // Switch Active Role & Smooth Scroll to Form
  const handleRoleSelect = (role, shouldScroll = true) => {
    setActiveRole(role);
    setLoginIdentifier("");
    setPassword("");
    setError(null);
    setSuccessMsg(null);
    if (shouldScroll && formCardRef.current) {
      formCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        identifierInputRef.current?.focus();
      }, 400);
    }
  };

  // Auto-detect role when typing identifier
  const handleIdentifierChange = (val) => {
    setLoginIdentifier(val);
    const clean = val.trim().toLowerCase();
    // Student roll number pattern (10 chars or starts with admission year)
    if (
      /^\d{2}[a-z0-9]/i.test(clean) ||
      clean.startsWith('25') ||
      clean.startsWith('24') ||
      clean.startsWith('23') ||
      clean.startsWith('22')
    ) {
      if (activeRole !== "STUDENT") {
        setActiveRole("STUDENT");
      }
    } else if (clean.startsWith('faculty.') || clean.includes('faculty') || clean.startsWith('prof.')) {
      if (activeRole !== "FACULTY") {
        setActiveRole("FACULTY");
      }
    } else if (clean.startsWith('hod.') || clean.includes('hod') || clean.startsWith('dr.')) {
      if (activeRole !== "HOD") {
        setActiveRole("HOD");
      }
    }
  };

  // Persist session keys for all parts of the application
  const persistSessionAndRedirect = (user) => {
    const genuineRole = (user.role || activeRole || "STUDENT").toUpperCase();
    try {
      // 1. Wipe previous session to guarantee no cross-user or demo contamination
      localStorage.removeItem("bvcec-user-id");
      localStorage.removeItem("bvcec-user-email");
      localStorage.removeItem("bvcec-user-name");
      localStorage.removeItem("bvcec-user-role");
      localStorage.removeItem("bvcec-user-roll");
      localStorage.removeItem("bvcec-user-phone");
      localStorage.removeItem("bvcec-user-section");
      localStorage.removeItem("bvcec-user-section-id");
      localStorage.removeItem("nextgen-user-id");
      localStorage.removeItem("nextgen-user-email");
      localStorage.removeItem("nextgen-user-name");
      localStorage.removeItem("nextgen-user-role");
      localStorage.removeItem("nextgen-user-studentid");
      localStorage.removeItem("nextgen-user-dept");
      localStorage.removeItem("nextgen-user-section");
      localStorage.removeItem("nextgen-user-section-id");
      localStorage.removeItem("nextgen-user-batch");
      localStorage.removeItem("nextgen-user-points");

      // 2. Set new verified institutional session storage
      localStorage.setItem("bvcec-user-id", user.id);
      localStorage.setItem("bvcec-user-email", user.email);
      localStorage.setItem("bvcec-user-name", user.fullName || "User");
      localStorage.setItem("bvcec-user-role", genuineRole);
      localStorage.setItem("bvcec-user-roll", user.rollNumber || user.studentId || "");
      if (user.phone) localStorage.setItem("bvcec-user-phone", user.phone);
      localStorage.setItem("bvcec-user-section", user.sectionName || "CSE-A");
      localStorage.setItem("bvcec-user-section-id", user.sectionId || "");

      // 3. NextGen Lab Workspace Session Storage
      localStorage.setItem("nextgen-user-id", user.id);
      localStorage.setItem("nextgen-user-email", user.email);
      localStorage.setItem("nextgen-user-name", user.fullName || "User");
      localStorage.setItem("nextgen-user-role", genuineRole);
      localStorage.setItem("nextgen-user-studentid", user.rollNumber || user.studentId || user.employeeId || "");
      localStorage.setItem("nextgen-user-dept", user.department || "Computer Science & Engineering");
      localStorage.setItem("nextgen-user-section", user.sectionName || "CSE-A");
      localStorage.setItem("nextgen-user-section-id", user.sectionId || "");
      localStorage.setItem("nextgen-user-batch", user.batchYear || "2029");
      localStorage.setItem("nextgen-user-points", String(user.totalPoints || 0));

      if (rememberMe) {
        localStorage.setItem("codex_remembered_role", genuineRole);
        localStorage.setItem("codex_remembered_email", user.email);
      }

      window.dispatchEvent(new Event("bvcec-auth-change"));
    } catch (e) {
      console.warn("Storage warning:", e);
    }

    // Role-based portal routing: perform clean navigation to target portal
    const targetUrl = genuineRole === "HOD" ? "/hod" : genuineRole === "FACULTY" ? "/faculty" : "/user";
    if (typeof window !== "undefined") {
      window.location.href = targetUrl;
    } else {
      router.push(targetUrl);
    }
  };

  // Standard Login (Student, Faculty, HOD)
  const handleLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return; // Prevent duplicate rapid submissions
    setError(null);
    setSuccessMsg(null);

    const trimmed = loginIdentifier.trim();
    // STRICT COLLEGE EMAIL RESTRICTION: Only @bvcgroup.in allowed
    if (trimmed.includes('@') && !trimmed.toLowerCase().endsWith('@bvcgroup.in')) {
      setError("Access restricted. Please use your official college email ending with @bvcgroup.in.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmed,
          password: password,
          role: activeRole,
          requestedRole: activeRole
        })
      });

      const rawText = await res.text();
      let data = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        setError(`Server returned HTTP ${res.status} (non-JSON response). Please try again.`);
        setIsLoading(false);
        return;
      }

      if (res.ok && data?.success && data.user) {
        if (data.requirePasswordChange) {
          setPendingUser(data.user);
          setFirstLoginNewPwd("");
          setFirstLoginConfirmPwd("");
          setFirstLoginError(null);
          setIsFirstLoginModalOpen(true);
          setIsLoading(false);
          return;
        }

        setSuccessMsg(`Welcome, ${data.user.fullName}! Entering ${data.user.role} Portal...`);
        persistSessionAndRedirect(data.user);
      } else {
        setError(data?.error || `Authentication failed (HTTP ${res.status}). Please verify your credentials.`);
        setIsLoading(false);
      }
    } catch (err) {
      setError("Network or security gateway error. Please try again.");
      setIsLoading(false);
    }
  };

  // Mandatory First-Login Password Change Handler
  const handleFirstLoginPasswordChange = async (e) => {
    e.preventDefault();
    setFirstLoginError(null);

    if (!firstLoginNewPwd || firstLoginNewPwd.length < 6) {
      setFirstLoginError("New password must be at least 6 characters long.");
      return;
    }

    if (firstLoginNewPwd !== firstLoginConfirmPwd) {
      setFirstLoginError("New Password and Confirm Password do not match.");
      return;
    }

    if (firstLoginNewPwd === password) {
      setFirstLoginError("New password must be different from your current default password.");
      return;
    }

    setFirstLoginLoading(true);

    try {
      const res = await fetch("/api/user/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: pendingUser?.id,
          email: pendingUser?.email,
          currentPassword: password,
          newPassword: firstLoginNewPwd,
          confirmPassword: firstLoginConfirmPwd
        })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setIsFirstLoginModalOpen(false);
        setSuccessMsg("Default password updated successfully! Entering your portal...");
        setPassword(firstLoginNewPwd);
        setTimeout(() => {
          persistSessionAndRedirect(pendingUser);
        }, 500);
      } else {
        setFirstLoginError(data.error || "Failed to update password. Please try again.");
      }
    } catch (err) {
      setFirstLoginError("Network error while updating password. Please try again.");
    } finally {
      setFirstLoginLoading(false);
    }
  };

  // Handle Forgot Password Flows
  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);
    setForgotLoading(true);

    try {
      if (forgotStep === "INPUT") {
        const action = forgotMethod === "EMAIL" ? "REQUEST_EMAIL_OTP" : "REQUEST_PHONE_OTP";
        const payload = forgotMethod === "EMAIL"
          ? { action, email: forgotIdentifier }
          : { action, identifier: forgotIdentifier, phone: forgotPhone };

        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setForgotTargetEmail(data.target || forgotIdentifier);
          setForgotStep("OTP");
          setForgotCooldown(60);
          setForgotSuccess(data.message || "A recovery code has been sent.");
        } else {
          setForgotError(data.error || "Unable to process recovery request.");
          if (data.suggestEmail) {
            setForgotMethod("EMAIL");
          }
        }
      } else if (forgotStep === "OTP") {
        const cleanCode = forgotOtp.trim();
        if (!cleanCode || cleanCode.length !== 6) {
          setForgotError("Please enter the 6-digit recovery code.");
          setForgotLoading(false);
          return;
        }

        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "VERIFY_OTP",
            email: forgotTargetEmail,
            code: cleanCode
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setForgotResetToken(data.resetToken);
          setForgotStep("RESET");
          setForgotSuccess("Code verified! Please enter your new password.");
        } else {
          setForgotError(data.error || "Invalid or expired recovery code.");
        }
      } else if (forgotStep === "RESET") {
        if (!forgotNewPassword || forgotNewPassword.length < 6) {
          setForgotError("New password must be at least 6 characters long.");
          setForgotLoading(false);
          return;
        }

        if (forgotNewPassword !== forgotConfirmPassword) {
          setForgotError("New Password and Confirm Password do not match.");
          setForgotLoading(false);
          return;
        }

        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "RESET_PASSWORD",
            email: forgotTargetEmail,
            resetToken: forgotResetToken,
            newPassword: forgotNewPassword,
            confirmPassword: forgotConfirmPassword
          })
        });

        const data = await res.json();
        if (res.ok && data.success) {
          setForgotStep("SUCCESS");
          setForgotSuccess(data.message || "Password reset successfully!");
          setPassword(forgotNewPassword);
          if (forgotTargetEmail) setLoginIdentifier(forgotTargetEmail);
        } else {
          setForgotError(data.error || "Failed to reset password.");
        }
      }
    } catch (err) {
      setForgotError("Network error during password recovery. Please try again.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResendForgotOtp = async () => {
    if (forgotCooldown > 0 || !forgotTargetEmail) return;
    setForgotLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST_EMAIL_OTP",
          email: forgotTargetEmail
        })
      });
      const data = await res.json();
      if (data.success) {
        setForgotCooldown(60);
        setForgotSuccess(`A new recovery code has been sent to ${forgotTargetEmail}.`);
      } else {
        setForgotError(data.error || "Failed to resend code.");
      }
    } catch (e) {
      setForgotError("Network error resending recovery code.");
    } finally {
      setForgotLoading(false);
    }
  };

  const ROLE_CONFIG = {
    STUDENT: {
      index: 0,
      label: "Student",
      keyHint: "Alt+1",
      heading: "Student Sign In",
      sub: "Enter your register number or @bvcgroup.in email to access labs, Code Space, and CodeArena.",
      idLabel: "Register Number / Email",
      idPlaceholder: "e.g. 25221A0501",
      cta: "Enter Student Portal",
      image: "/showcase/campus.jpg",
      badge: "UG Academic Access",
      headline: "One quiet workspace for every lab, compiler, and record.",
      detail: "Bonam Venkatachalam Engineering College (Autonomous) — Odalarevu",
      icon: GraduationCap,
    },
    FACULTY: {
      index: 1,
      label: "Faculty",
      keyHint: "Alt+2",
      heading: "Faculty Sign In",
      sub: "Sign in with your registered mobile number or faculty email to manage tasks and observations.",
      idLabel: "Phone Number / Faculty Email",
      idPlaceholder: "e.g. faculty.java@bvcgroup.in",
      cta: "Enter Faculty Desk",
      image: "/showcase/labs.jpg",
      badge: "Faculty Evaluation Desk",
      headline: "Review code snapshots, AI insights, and rubrics in seconds.",
      detail: "Department of Computer Science & Engineering — Lab Supervision",
      icon: Users,
    },
    HOD: {
      index: 2,
      label: "HOD",
      keyHint: "Alt+3",
      heading: "HOD Sign In",
      sub: "Access departmental governance, allocations, bulk registrations, and platform customization.",
      idLabel: "HOD Institutional Email",
      idPlaceholder: "e.g. hod.cse@bvcgroup.in",
      cta: "Enter HOD Console",
      image: "/showcase/codespace.jpg",
      badge: "Department Governance",
      headline: "Full clarity across sections, faculty loads, and submissions.",
      detail: "Administrative Head Console — CSE Curriculum & Analytics",
      icon: ShieldCheck,
    },
  };

  const currentRole = ROLE_CONFIG[activeRole] || ROLE_CONFIG.STUDENT;
  const ActiveRoleIcon = currentRole.icon;

  return (
    <div className="min-h-screen w-full bg-[#0B1014] text-white font-sans grid grid-cols-1 lg:grid-cols-12 relative overflow-hidden">
      {/* ================================================================ */}
      {/* LEFT 7 COLS: CALM ATMOSPHERIC VISUAL ANCHOR (NO CAROUSEL!)       */}
      {/* ================================================================ */}
      <div className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-10 xl:p-14 overflow-hidden">
        {/* Role-reactive architectural backdrop with soft crossfade */}
        {Object.entries(ROLE_CONFIG).map(([key, cfg]) => (
          <img
            key={key}
            src={cfg.image}
            alt={cfg.badge}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out ${
              activeRole === key ? "opacity-100 scale-100" : "opacity-0 scale-105"
            }`}
          />
        ))}

        {/* Clean dark atmospheric vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(8,13,17,0.62) 0%, rgba(8,13,17,0.28) 42%, rgba(8,13,17,0.88) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(8,13,17,0.45) 0%, transparent 60%, rgba(11,16,20,0.92) 100%)",
          }}
        />

        {/* Top Bar: Brand Crest + Live Status */}
        <div className="relative z-10 flex items-center justify-between">
          <AtlasLogo size="md" showSub label="BVC SYNTAX HUB" subLabel="Autonomous • Odalarevu" />
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/35 border border-white/18 backdrop-blur-md text-[11px] font-mono text-white/85">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D4EE37] shadow-[0_0_8px_#D4EE37]" />
            Gateway Online
          </span>
        </div>

        {/* Bottom Statement (Changes smoothly per selected role) */}
        <div className="relative z-10 max-w-xl space-y-5">
          <div key={activeRole} className="atlas-fade-in space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-[2px] w-7 bg-[#D4EE37] rounded-full" />
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#D4EE37]">
                {currentRole.badge}
              </span>
            </div>
            <h2 className="text-4xl xl:text-[46px] font-bold text-white leading-[1.1] tracking-[-0.025em] drop-shadow-lg">
              {currentRole.headline}
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              {currentRole.detail}
            </p>
          </div>

          {/* Minimal horizontal trust strip */}
          <div className="pt-5 border-t border-white/16 flex flex-wrap items-center gap-6 text-[11px] font-mono text-white/70">
            <span className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#D4EE37]" /> 6 Compiler Servers
            </span>
            <span className="flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-[#22A055]" /> AI Socratic Tutor
            </span>
            <span className="flex items-center gap-2">
              <FileCheck2 className="w-3.5 h-3.5 text-[#D4EE37]" /> Verified Lab Books
            </span>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* RIGHT 5 COLS: ULTRA-EFFICIENT INSTANT AUTH DOCK (NO MODAL!)      */}
      {/* ================================================================ */}
      <div className="lg:col-span-5 relative flex flex-col justify-between min-h-screen bg-[#0B1014] border-l border-white/10">
        {/* Mobile-only subtle backdrop */}
        <div className="lg:hidden absolute inset-0 z-0 pointer-events-none">
          <img src={currentRole.image} alt="" className="w-full h-full object-cover opacity-20 blur-sm" />
          <div className="absolute inset-0 bg-[#0B1014]/82" />
        </div>

        {/* Luminous top hairline */}
        <div className="relative z-10 h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />

        {/* Mobile Brand Header */}
        <div className="relative z-10 flex items-center justify-between px-6 pt-5 lg:justify-end">
          <div className="lg:hidden">
            <AtlasLogo size="sm" label="BVC SYNTAX HUB" />
          </div>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/6 hover:bg-white/12 border border-white/14 text-[11px] font-mono text-white/75 hover:text-[#D4EE37] transition-colors"
          >
            <Lock className="w-3 h-3" />
            <span>Admin Console</span>
          </Link>
        </div>

        {/* Main Instant Login Form */}
        <main ref={formCardRef} className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 xl:px-14 py-8 max-w-lg w-full mx-auto">
          {/* Heading */}
          <div className="mb-6">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#22A055]/20 border border-[#D4EE37]/30 flex items-center justify-center text-[#D4EE37]">
                <ActiveRoleIcon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#D4EE37]">
                Institutional Sign In
              </span>
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">
              {currentRole.heading}
            </h1>
            <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
              {currentRole.sub}
            </p>
          </div>

          {/* Sliding Segmented Role Switcher */}
          <div className="relative grid grid-cols-3 p-1 rounded-2xl bg-white/[0.06] border border-white/12 mb-6 select-none">
            <div
              aria-hidden="true"
              className="absolute top-1 bottom-1 w-[calc(33.333%-3px)] rounded-xl bg-gradient-to-r from-[#22A055] to-[#1A8446] shadow-[0_6px_18px_-6px_rgba(34,160,85,0.85)] transition-transform duration-300 ease-out"
              style={{
                transform: `translateX(calc(${currentRole.index * 100}% + ${currentRole.index * 3}px))`,
              }}
            />
            {["STUDENT", "FACULTY", "HOD"].map((role) => {
              const cfg = ROLE_CONFIG[role];
              const isAct = activeRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleRoleSelect(role, false)}
                  className={`relative z-10 py-2.5 px-2 rounded-xl text-xs font-bold transition-colors flex flex-col items-center gap-0.5 cursor-pointer ${
                    isAct ? "text-white" : "text-white/60 hover:text-white"
                  }`}
                >
                  <span>{cfg.label}</span>
                  <span className={`text-[9px] font-mono hidden sm:block ${isAct ? "text-[#D4EE37]" : "text-white/35"}`}>
                    {cfg.keyHint}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Error / Success Alerts */}
          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-rose-100 text-xs flex items-start gap-2.5 atlas-fade-in">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3.5 rounded-2xl bg-[#22A055]/22 border border-[#D4EE37]/40 text-[#D4EE37] text-xs flex items-start gap-2.5 atlas-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-semibold">{successMsg}</span>
            </div>
          )}

          {/* Direct Login Form (Zero Modal, Zero Extra Clicks) */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-mono font-semibold text-white/70 uppercase tracking-[0.14em]">
                  {currentRole.idLabel}
                </label>
                {loginIdentifier.trim() && (
                  <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#D4EE37]/15 text-[#D4EE37] border border-[#D4EE37]/30">
                    {activeRole} DETECTED
                  </span>
                )}
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-white/40 absolute left-4 top-3.5 pointer-events-none" />
                <input
                  ref={identifierInputRef}
                  type="text"
                  value={loginIdentifier}
                  onChange={(e) => handleIdentifierChange(e.target.value)}
                  placeholder={currentRole.idPlaceholder}
                  autoComplete="username"
                  autoFocus
                  required
                  className="atlas-input w-full rounded-2xl py-3 pl-11 pr-10 text-xs font-mono"
                />
                {loginIdentifier && (
                  <button
                    type="button"
                    onClick={() => {
                      setLoginIdentifier("");
                      identifierInputRef.current?.focus();
                    }}
                    aria-label="Clear identifier"
                    className="absolute right-3.5 top-3.5 text-white/40 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-mono font-semibold text-white/70 uppercase tracking-[0.14em]">
                  Password
                </label>
                {capsLockOn && (
                  <span className="text-[9px] font-mono font-semibold text-amber-300">
                    CAPS LOCK ON
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-white/40 absolute left-4 top-3.5 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsLockOn(Boolean(e.getModifierState && e.getModifierState("CapsLock")))}
                  onKeyDown={(e) => setCapsLockOn(Boolean(e.getModifierState && e.getModifierState("CapsLock")))}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="atlas-input w-full rounded-2xl py-3 pl-11 pr-11 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-3.5 text-white/45 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me + Forgot Password */}
            <div className="flex items-center justify-between pt-0.5 text-xs">
              <label className="inline-flex items-center gap-2 text-white/70 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#22A055] cursor-pointer"
                />
                <span>Keep me signed in</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setForgotIdentifier(loginIdentifier || "");
                  setForgotStep("INPUT");
                  setForgotError(null);
                  setForgotSuccess(null);
                  setIsForgotModalOpen(true);
                }}
                className="font-semibold text-[#D4EE37] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            {/* Primary Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="atlas-btn-emerald w-full py-3.5 rounded-2xl text-xs font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 mt-1"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>{currentRole.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Compact Helper Note */}
          <div className="mt-6 pt-5 border-t border-white/10 text-[11px] text-white/50 flex items-center justify-between gap-3">
            <span>Accounts provisioned by CSE HOD</span>
            <span className="font-mono text-white/35 hidden sm:inline">Tab • Enter</span>
          </div>
        </main>

        {/* Bottom Legal Line */}
        <footer className="relative z-10 px-6 pb-5 text-[10px] font-mono text-white/40 flex items-center justify-between">
          <span>© {new Date().getFullYear()} BVC SYNTAX HUB</span>
          <span>Odalarevu • 533210</span>
        </footer>
      </div>

      {/* 1. MANDATORY FIRST-LOGIN PASSWORD CHANGE MODAL */}
      {isFirstLoginModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md atlas-glass-strong rounded-3xl p-6 overflow-hidden atlas-fade-in">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#22A055]/25 border border-[#D4EE37]/35 flex items-center justify-center text-[#D4EE37]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white">Mandatory Password Setup</h4>
                <p className="text-xs text-white/60">BVCEC Autonomous Security Compliance</p>
              </div>
            </div>
            <div className="p-3 mb-4 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-100 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>You are logging in with an institutional default password. Please set a secure personal password.</span>
            </div>
            {firstLoginError && <div className="p-3 mb-4 rounded-2xl bg-rose-500/18 border border-rose-400/35 text-rose-100 text-xs flex items-start gap-2"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{firstLoginError}</span></div>}
            <form onSubmit={handleFirstLoginPasswordChange} className="space-y-4">
              <div className="relative">
                <input type={showFirstLoginPwd ? "text" : "password"} value={firstLoginNewPwd} onChange={(e) => setFirstLoginNewPwd(e.target.value)} placeholder="New password (min 6 chars)" required minLength={6} autoFocus className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" />
                <button type="button" onClick={() => setShowFirstLoginPwd(!showFirstLoginPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showFirstLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
              <div className="relative">
                <input type={showFirstLoginConfirmPwd ? "text" : "password"} value={firstLoginConfirmPwd} onChange={(e) => setFirstLoginConfirmPwd(e.target.value)} placeholder="Confirm new password" required minLength={6} className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" />
                <button type="button" onClick={() => setShowFirstLoginConfirmPwd(!showFirstLoginConfirmPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showFirstLoginConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
              {firstLoginNewPwd && firstLoginConfirmPwd && (
                <div className="text-[11px] font-medium flex items-center gap-1.5">
                  {firstLoginNewPwd === firstLoginConfirmPwd ? <span className="text-[#D4EE37] flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Passwords match</span> : <span className="text-rose-300 flex items-center gap-1"><X className="w-3.5 h-3.5" /> Passwords do not match</span>}
                </div>
              )}
              <button type="submit" disabled={firstLoginLoading || !firstLoginNewPwd || firstLoginNewPwd !== firstLoginConfirmPwd} className="atlas-btn-emerald w-full py-3 rounded-2xl text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer">
                {firstLoginLoading ? (<><RefreshCw className="w-4 h-4 animate-spin" /><span>Updating...</span></>) : (<><ShieldCheck className="w-4 h-4" /><span>Set New Password & Enter</span></>)}
              </button>
              <div className="flex items-center justify-between pt-3 border-t border-white/12">
                <button type="button" onClick={() => setIsFirstLoginModalOpen(false)} className="text-xs text-white/55 hover:text-white cursor-pointer">Cancel</button>
                <button type="button" onClick={() => { setIsFirstLoginModalOpen(false); setSuccessMsg(`Welcome, ${pendingUser?.fullName}!`); persistSessionAndRedirect(pendingUser); }} className="text-xs text-[#D4EE37] hover:underline font-semibold cursor-pointer">Skip & Update Later</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. FORGOT PASSWORD MODAL */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md atlas-glass-strong rounded-3xl p-6 overflow-hidden atlas-fade-in">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
            <button onClick={() => setIsForgotModalOpen(false)} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer" aria-label="Close"><X className="w-4 h-4" /></button>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#22A055]/25 border border-[#D4EE37]/35 flex items-center justify-center text-[#D4EE37]"><Lock className="w-5 h-5" /></div>
              <div>
                <h4 className="text-base font-bold text-white">Reset Account Password</h4>
                <p className="text-xs text-white/60">Institutional Recovery</p>
              </div>
            </div>
            {forgotError && <div className="p-3 mb-3 rounded-2xl bg-rose-500/18 border border-rose-400/35 text-rose-100 text-xs flex items-start gap-2"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{forgotError}</span></div>}
            {forgotSuccess && forgotStep !== "SUCCESS" && <div className="p-3 mb-3 rounded-2xl bg-[#22A055]/20 border border-[#D4EE37]/35 text-[#D4EE37] text-xs flex items-start gap-2"><CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /><span>{forgotSuccess}</span></div>}
            {forgotStep === "INPUT" && (
              <div>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-black/35 border border-white/12 rounded-full mb-4">
                  <button type="button" onClick={() => { setForgotMethod("EMAIL"); setForgotError(null); }} className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold cursor-pointer ${forgotMethod === "EMAIL" ? "atlas-btn-emerald" : "text-white/65"}`}><Mail className="w-3.5 h-3.5" /><span>Email</span></button>
                  <button type="button" onClick={() => { setForgotMethod("PHONE"); setForgotError(null); }} className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold cursor-pointer ${forgotMethod === "PHONE" ? "atlas-btn-emerald" : "text-white/65"}`}><Phone className="w-3.5 h-3.5" /><span>Phone</span></button>
                </div>
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <input type="text" value={forgotIdentifier} onChange={(e) => setForgotIdentifier(e.target.value)} placeholder="Username or Register Number" required className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs font-mono" />
                  {forgotMethod === "PHONE" && <input type="tel" value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value)} placeholder="10-digit registered mobile" required className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs font-mono" />}
                  <button type="submit" disabled={forgotLoading || !forgotIdentifier.trim()} className="atlas-btn-emerald w-full py-3 rounded-2xl text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer">
                    {forgotLoading ? (<><RefreshCw className="w-4 h-4 animate-spin" /><span>Sending...</span></>) : (<><ArrowRight className="w-4 h-4" /><span>Send Recovery Code</span></>)}
                  </button>
                </form>
              </div>
            )}
            {forgotStep === "OTP" && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-white/75">Code sent to <strong className="text-[#D4EE37] font-mono">{forgotTargetEmail}</strong></p>
                <input type="text" maxLength={6} value={forgotOtp} onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ""))} placeholder="• • • • • •" required autoFocus className="atlas-input w-full rounded-2xl px-4 py-3 text-center text-xl font-mono tracking-widest" />
                <button type="submit" disabled={forgotLoading || forgotOtp.trim().length !== 6} className="atlas-btn-emerald w-full py-3 rounded-2xl text-xs font-bold disabled:opacity-50 cursor-pointer">{forgotLoading ? "Verifying..." : "Verify Code"}</button>
                <div className="flex justify-between pt-2 border-t border-white/12 text-xs">
                  <button type="button" onClick={() => { setForgotStep("INPUT"); setForgotError(null); }} className="text-white/60 cursor-pointer">← Change Method</button>
                  <button type="button" disabled={forgotCooldown > 0 || forgotLoading} onClick={() => { setForgotStep("INPUT"); handleForgotSubmit(new Event("submit")); }} className="text-[#D4EE37] font-semibold disabled:opacity-50 cursor-pointer">{forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : "Resend"}</button>
                </div>
              </form>
            )}
            {forgotStep === "RESET" && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="relative"><input type={showForgotNewPwd ? "text" : "password"} value={forgotNewPassword} onChange={(e) => setForgotNewPassword(e.target.value)} placeholder="New password" required minLength={6} className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" /><button type="button" onClick={() => setShowForgotNewPwd(!showForgotNewPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showForgotNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
                <div className="relative"><input type={showForgotConfirmPwd ? "text" : "password"} value={forgotConfirmPassword} onChange={(e) => setForgotConfirmPassword(e.target.value)} placeholder="Confirm new password" required minLength={6} className="atlas-input w-full rounded-2xl px-4 py-2.5 text-xs pr-10" /><button type="button" onClick={() => setShowForgotConfirmPwd(!showForgotConfirmPwd)} className="absolute right-3 top-2.5 text-white/50 cursor-pointer">{showForgotConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>
                <button type="submit" disabled={forgotLoading || !forgotNewPassword || forgotNewPassword !== forgotConfirmPassword} className="atlas-btn-emerald w-full py-3 rounded-2xl text-xs font-bold disabled:opacity-50 cursor-pointer">{forgotLoading ? "Updating..." : "Set New Password"}</button>
              </form>
            )}
            {forgotStep === "SUCCESS" && (
              <div className="text-center py-4 space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#22A055]/25 border border-[#D4EE37]/40 flex items-center justify-center text-[#D4EE37]"><CheckCircle2 className="w-8 h-8" /></div>
                <h4 className="text-lg font-bold text-white">Password Updated</h4>
                <button type="button" onClick={() => setIsForgotModalOpen(false)} className="atlas-btn-emerald w-full py-3 rounded-2xl text-xs font-bold cursor-pointer">Back to Sign In</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
