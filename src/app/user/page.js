"use client";

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Terminal,
  Swords,
  ListTodo,
  FileText,
  BoxSelect,
  Crown,
  Target,
  Keyboard,
  Headphones,
  ShieldAlert,
  ArrowUpRight,
  Search,
  ChevronDown,
  Lock,
} from 'lucide-react';
import { useUser } from '@/context/UserContext';
import AtlasShowcaseCarousel from '@/components/atlas/AtlasShowcaseCarousel';
import {
  MasteryArcGauge,
  SkillRadarChart,
  ActivitySplineChart,
  CompilerConstellation,
} from '@/components/atlas/AtlasCharts';

const MODULE_SLIDES = [
  {
    id: 'codespace',
    href: '/user/codespace',
    category: 'CLOUD IDE • 6 COMPILERS',
    shortCategory: 'Cloud IDE',
    title: 'Code Space',
    description: 'Write, compile, and run Python, C, C++, Java, JS, TS, Go & Rust in a full Monaco IDE with live interactive terminal and failover.',
    shortDesc: 'Multi-file Monaco IDE & 6 compiler servers.',
    image: '/showcase/codespace.jpg',
    gradient: 'linear-gradient(135deg, #0D3A40 0%, #0C1A22 100%)',
    icon: Terminal,
    ctaLabel: 'Launch Code Space',
    meta: ['8 Languages', 'Auto Failover', 'Live Stdin'],
  },
  {
    id: 'codearena',
    href: '/user/codearena',
    category: 'COMPETITIVE CODING',
    shortCategory: 'Arena',
    title: 'CodeArena',
    description: 'Solve algorithmic challenges, run test suites, receive AI Socratic hints, and climb the institutional coding leaderboard.',
    shortDesc: 'Challenges, test cases & AI mentor.',
    image: '/showcase/codearena.jpg',
    gradient: 'linear-gradient(135deg, #1F2937 0%, #0E1726 100%)',
    icon: Swords,
    ctaLabel: 'Enter CodeArena',
    meta: ['AI Socratic Tutor', 'Big-O Score', 'Rankings'],
  },
  {
    id: 'tasks',
    href: '/user/tasks',
    category: 'DIGITAL LABORATORY',
    shortCategory: 'Lab Tasks',
    title: 'Tasks & Labs',
    description: 'Complete assigned lab experiments, submit verified code snapshots, and print official Digital Observation Books.',
    shortDesc: 'Lab records & printable PDF books.',
    image: '/showcase/labs.jpg',
    gradient: 'linear-gradient(135deg, #2D2118 0%, #111820 100%)',
    icon: ListTodo,
    ctaLabel: 'Open Lab Tasks',
    meta: ['Observation PDF', 'Faculty Review', 'Rubrics'],
  },
  {
    id: 'visualizer',
    href: '/user/visualizer',
    category: 'VISUAL LEARNING',
    shortCategory: 'Visualizer',
    title: 'DSA Visualizer',
    description: 'Watch sorting algorithms, trees, stacks, queues, and graphs come alive step-by-step with interactive visual transitions.',
    shortDesc: 'Step-by-step algorithm demos.',
    image: '/showcase/visualizer.jpg',
    gradient: 'linear-gradient(135deg, #231136 0%, #0E2922 100%)',
    icon: BoxSelect,
    ctaLabel: 'Launch Visualizer',
    meta: ['Animations', 'Data Structures', 'Interactive'],
  },
  {
    id: 'assessments',
    href: '/user/assessments',
    category: 'EVALUATIONS & EXAMS',
    shortCategory: 'Exams',
    title: 'Assessments',
    description: 'Take timed mock tests, video training quizzes, and proctored coding exams with fullscreen & tab-switch monitoring.',
    shortDesc: 'Mock tests & proctored exams.',
    image: '/showcase/assessments.jpg',
    gradient: 'linear-gradient(135deg, #102B24 0%, #0D161E 100%)',
    icon: FileText,
    ctaLabel: 'View Assessments',
    meta: ['Proctored HUD', 'Auto-Graded', 'Timed'],
  },
  {
    id: 'leaderboard',
    href: '/user/leaderboard',
    category: 'INSTITUTIONAL RANKING',
    shortCategory: 'Rankings',
    title: 'Leaderboard',
    description: 'Track top performers across CSE sections, compare solved problems, points earned, and daily coding streaks.',
    shortDesc: 'Live points & section rankings.',
    image: '/showcase/leaderboard.jpg',
    gradient: 'linear-gradient(135deg, #192420 0%, #0D1216 100%)',
    icon: Crown,
    ctaLabel: 'View Rankings',
    meta: ['Points', 'Streaks', 'Sections'],
  },
  {
    id: 'practice',
    href: '/user/practice',
    category: 'SKILL DRILLS',
    shortCategory: 'Practice',
    title: 'Practice',
    description: 'Sharpen your core CS concepts with topic-wise MCQ drills, auto-evaluation, and instant concept feedback.',
    shortDesc: 'Topic-wise MCQ practice drills.',
    image: '/showcase/practice.jpg',
    gradient: 'linear-gradient(135deg, #16222E 0%, #0B1218 100%)',
    icon: Target,
    ctaLabel: 'Start Practice',
    meta: ['MCQs', 'Instant Score', 'Topics'],
  },
  {
    id: 'typing-test',
    href: '/user/typing-test',
    category: 'SPEED & ACCURACY',
    shortCategory: 'Typing',
    title: 'Typing Test',
    description: 'Train coding speed and syntax accuracy using real Python, C, C++, and Java snippets under timed sessions.',
    shortDesc: 'WPM & code syntax accuracy.',
    image: '/showcase/typing-test.jpg',
    gradient: 'linear-gradient(135deg, #0E2F36 0%, #0C151B 100%)',
    icon: Keyboard,
    ctaLabel: 'Start Typing Test',
    meta: ['WPM', 'Accuracy', 'Code Snippets'],
  },
  {
    id: 'lsrw',
    href: '/user/lsrw',
    category: 'COMMUNICATION LAB',
    shortCategory: 'LSRW',
    title: 'LSRW Skills',
    description: 'Build listening, speaking, reading, and writing confidence with placement-ready language exercises.',
    shortDesc: 'Listening, speaking & writing.',
    image: '/showcase/lsrw.jpg',
    gradient: 'linear-gradient(135deg, #0F2722 0%, #0D1419 100%)',
    icon: Headphones,
    ctaLabel: 'Open LSRW Lab',
    meta: ['Listening', 'Speaking', 'Writing'],
  },
  {
    id: 'pentest',
    href: '/user/pentest',
    category: 'CYBERSECURITY LAB',
    shortCategory: 'Security',
    title: 'CS PenTest Lab',
    description: 'Explore ethical hacking fundamentals, vulnerability awareness, and defensive security labs safely.',
    shortDesc: 'Cybersecurity awareness lab.',
    image: '/showcase/pentest.jpg',
    gradient: 'linear-gradient(135deg, #121F24 0%, #0B1418 100%)',
    icon: ShieldAlert,
    ctaLabel: 'Enter PenTest Lab',
    meta: ['Cybersecurity', 'Defense Lab'],
  },
];

export default function UserDashboard() {
  const { user: authUser } = useUser();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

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
  const resolvedPhone = authUser?.phone || (mounted ? localStorage.getItem('bvcec-user-phone') : '') || "";

  const userData = {
    name: resolvedName,
    email: resolvedEmail,
    studentId: resolvedRoll,
    phone: resolvedPhone,
    branchShort: authUser?.branchShort || "CSE",
    studyingYear: authUser?.studyingYear || "II Year (2-2)",
    section: authUser?.section || (mounted ? localStorage.getItem('bvcec-user-section') : '') || "CSE-A",
    points: authUser?.points ?? authUser?.totalPoints ?? 0,
    initials: computeInitials(resolvedName, resolvedEmail),
  };

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MODULE_SLIDES;
    return MODULE_SLIDES.filter((m) => m.title.toLowerCase().includes(q) || m.shortDesc.toLowerCase().includes(q) || m.category.toLowerCase().includes(q));
  }, [searchQuery]);

  return (
    <div className="w-full bg-[#0B1014] text-white">
      {/* 1. EXACT VIDEO EXPANDING-CARD FULL-BLEED CAROUSEL WITH ALL 10 MODULES */}
      <AtlasShowcaseCarousel
        slides={MODULE_SLIDES}
        autoPlayMs={7500}
        onPrimaryAction={(slide) => router.push(slide.href)}
        heroExtraSlot={
          <a
            href="#analytics"
            className="px-4 py-2.5 rounded-full text-xs font-semibold text-white/80 hover:text-[#D4EE37] flex items-center gap-1.5 transition-colors"
          >
            <span>Profile & Analytics</span>
            <ChevronDown className="w-4 h-4" />
          </a>
        }
      />

      {/* 2. TRANSLUCENT FROSTED STUDENT DOSSIER + LIVE VISUALIZATIONS BELOW THE FOLD */}
      <section id="analytics" className="relative px-4 sm:px-8 py-14 overflow-hidden">
        <img src="/showcase/campus.jpg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-20 blur-md scale-105 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1014] via-[#0B1014]/88 to-[#0B1014] pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto space-y-8">
          {/* Student Profile Banner */}
          <div className="atlas-glass rounded-3xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#22A055] to-[#D4EE37] flex items-center justify-center text-[#0B1014] font-extrabold text-2xl shrink-0 shadow-xl">
                {userData.initials}
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full bg-[#22A055]/25 text-[#D4EE37] border border-[#D4EE37]/30">
                    {userData.branchShort} • {userData.section}
                  </span>
                  <span className="text-[10px] font-mono text-white/60 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Official Profile
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white truncate">{userData.name}</h2>
                <p className="text-xs font-mono text-white/70 truncate">
                  {userData.studentId || "—"} • {userData.email || "—"} {userData.phone ? `• ${userData.phone}` : ''}
                </p>
              </div>
            </div>
            <div className="lg:col-span-4 flex justify-center lg:border-l lg:border-white/12">
              <MasteryArcGauge
                value={userData.points}
                max={99}
                label="Tier I → II"
                centerValue={String(userData.points)}
                subText={`${Math.max(0, 99 - userData.points)} pts to Novice Lv2`}
                size={170}
              />
            </div>
          </div>

          {/* 3-Chart Live Visualization Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="atlas-glass rounded-3xl p-6">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37] mb-1">Domain Mastery</p>
              <h3 className="text-lg font-bold text-white mb-2">Skill Profile Radar</h3>
              <SkillRadarChart size={220} />
            </div>
            <div className="atlas-glass rounded-3xl p-6 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37] mb-1">Weekly Velocity</p>
                  <h3 className="text-lg font-bold text-white">Practice Momentum</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#22A055]/25 text-[#D4EE37]">+18%</span>
              </div>
              <ActivitySplineChart height={150} />
            </div>
            <div className="atlas-glass rounded-3xl p-6">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37] mb-1">Live Infrastructure</p>
              <h3 className="text-lg font-bold text-white mb-2">6-Server Compiler Grid</h3>
              <CompilerConstellation />
            </div>
          </div>

          {/* All 10 Modules Quick Directory with Search */}
          <div className="atlas-glass rounded-3xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-white/12">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37]">All Modules</p>
                <h3 className="text-xl font-bold text-white">Complete Platform Index</h3>
              </div>
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all 10 modules..."
                  className="atlas-input w-full rounded-full py-2 pl-4 pr-10 text-xs"
                />
                <Search className="w-4 h-4 text-white/50 absolute right-3.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredModules.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Link
                    key={mod.id}
                    href={mod.href}
                    className="group relative h-36 rounded-2xl overflow-hidden border border-white/15 hover:border-[#D4EE37]/70 transition-all"
                  >
                    <img src={mod.image} alt={mod.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
                    <div className="absolute top-3 left-3 w-8 h-8 rounded-full bg-black/45 border border-white/25 flex items-center justify-center text-white group-hover:bg-[#22A055] transition-colors">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-white/60 group-hover:text-[#D4EE37] absolute top-3.5 right-3.5 transition-colors" />
                    <div className="absolute bottom-3 left-3.5 right-3.5">
                      <p className="text-[9px] font-mono uppercase tracking-wider text-[#D4EE37]">{mod.shortCategory}</p>
                      <h4 className="text-sm font-bold text-white leading-tight">{mod.title}</h4>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
