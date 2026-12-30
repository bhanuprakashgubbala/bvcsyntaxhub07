'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  Users,
  Sparkles,
  Code2,
  Terminal,
  Trophy,
  BookOpen,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';

const SQUAD_MEMBERS = [
  {
    name: 'Jettiboyina V B S Sai Charan',
    role: 'Front End Designing & Data Analyst',
    initials: 'SC',
  },
  {
    name: 'Gubbala Bhanu Prakash',
    role: 'Front End Architecture & Database Management',
    initials: 'BP',
  },
  {
    name: 'Garikina Hemanth Kumar',
    role: 'Backend Developer & Cloud Operations',
    initials: 'HK',
  },
  {
    name: 'Devarapalli Ashish Kumar',
    role: 'Full Stack Developer & Technical Lead',
    initials: 'AK',
  },
  {
    name: 'Gedam Harshad',
    role: 'UI/UX Designer & Full Stack Developer',
    initials: 'GH',
  },
];

const PLATFORM_PILLARS = [
  {
    icon: Terminal,
    title: 'Multi-Language Code Space',
    desc: 'Integrated IDE supporting C, C++, Python, Java, JavaScript, TypeScript, Go, and Rust with resilient failover execution.',
  },
  {
    icon: Code2,
    title: 'CodeArena & Assessments',
    desc: 'Structured coding challenges, test-case evaluation, proctored assessments, and real-time student ranking.',
  },
  {
    icon: BookOpen,
    title: 'Digital Labs & Observations',
    desc: 'Paperless lab submissions, execution snapshots, faculty review workflows, and downloadable practical records.',
  },
  {
    icon: Trophy,
    title: 'Student-Only Leaderboard',
    desc: 'Transparent student ranking built strictly on student coding points, streaks, and academic participation.',
  },
];

export default function AboutBvcSyntaxHubPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 atlas-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/user"
            className="w-10 h-10 rounded-full atlas-glass flex items-center justify-center text-white/80 hover:text-white hover:border-[#D4EE37]/50 transition-all shrink-0"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#22A055]/20 border border-[#D4EE37]/30 text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#D4EE37] mb-1">
              <Sparkles className="w-3 h-3" /> About the Platform
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              About BVC Syntax Hub
            </h1>
            <p className="text-xs sm:text-sm text-white/65 mt-0.5">
              Bonam Venkatachalam Engineering College (Autonomous) • Odalarevu
            </p>
          </div>
        </div>
      </div>

      {/* Developers Banner Card */}
      <section className="atlas-glass-strong rounded-3xl overflow-hidden border border-white/15">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#22A055]/25 border border-[#D4EE37]/35 flex items-center justify-center text-[#D4EE37]">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Developed By — BVC Syntax Hub Squad
                </h2>
                <p className="text-xs text-white/60">
                  The core engineering squad behind BVC Syntax Hub
                </p>
              </div>
            </div>
            <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-white/8 border border-white/15 text-[11px] font-mono font-semibold text-[#D4EE37]">
              5 Squad Members
            </span>
          </div>

          {/* Exact Uploaded Squad Photo */}
          <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#050A14] shadow-2xl">
            <img
              src="/team/bvc-syntax-hub-squad.jpg"
              alt="BVC Syntax Hub Squad Members — Project Developers"
              className="w-full h-auto block object-contain"
            />
          </div>

          {/* Member Credits Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
            {SQUAD_MEMBERS.map((member, index) => (
              <div
                key={member.name}
                className="rounded-2xl bg-white/5 border border-white/12 hover:border-[#D4EE37]/40 hover:bg-white/8 transition-all p-3.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#22A055] to-[#D4EE37] text-[#0B1014] font-extrabold text-xs flex items-center justify-center">
                    {member.initials}
                  </div>
                  <span className="text-[10px] font-mono text-white/40">
                    0{index + 1}
                  </span>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white leading-snug">
                    {member.name}
                  </h3>
                  <p className="text-[11px] text-[#D4EE37]/90 leading-snug mt-1">
                    {member.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Overview */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PLATFORM_PILLARS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="atlas-glass rounded-3xl p-5 border border-white/12 flex items-start gap-4"
            >
              <div className="w-10 h-10 rounded-2xl bg-white/8 border border-white/15 flex items-center justify-center text-[#D4EE37] shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">{item.title}</h3>
                <p className="text-xs text-white/65 leading-relaxed mt-1">
                  {item.desc}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Institutional Footer Strip */}
      <div className="atlas-glass rounded-2xl px-5 py-4 border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-white/65">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-[#D4EE37]" />
          <span>Built for students and faculty of BVCEC (Autonomous), Odalarevu</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#D4EE37]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#22A055]" />
          <span>BVC SYNTAX HUB</span>
        </div>
      </div>
    </div>
  );
}
