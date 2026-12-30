"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ListTodo,
  Trophy,
  BookOpen,
  FileText,
  Code2,
  Terminal,
  Keyboard,
  Video,
  MonitorPlay,
  Sparkles,
  MoreVertical,
  Info,
} from 'lucide-react';
import AtlasLogo from '@/components/atlas/AtlasLogo';

const navSections = [
  {
    title: "ACADEMIC PORTAL",
    items: [
      { name: 'Dashboard', icon: LayoutDashboard, href: '/user' },
      { name: 'Tasks & Digital Labs', icon: ListTodo, href: '/user/tasks', badge: 'Active' },
      { name: 'Code Space', icon: Terminal, href: '/user/codespace', highlight: true },
      { name: 'Assessments', icon: FileText, href: '/user/assessments' },
    ]
  },
  {
    title: "CODING & ARENA",
    items: [
      { name: 'CodeArena', icon: Code2, href: '/user/codearena' },
      { name: 'Leaderboard', icon: Trophy, href: '/user/leaderboard' },
      { name: 'Practice', icon: Sparkles, href: '/user/practice' },
      { name: 'DSA Visualizer', icon: MonitorPlay, href: '/user/visualizer' },
      { name: 'Typing Test', icon: Keyboard, href: '/user/typing-test' },
    ]
  },
  {
    title: "LEARNING",
    items: [
      { name: 'Trainings', icon: Video, href: '/user/trainings' },
      { name: 'LSRW Skills', icon: BookOpen, href: '/user/lsrw' },
    ]
  },
  {
    title: "ABOUT",
    items: [
      { name: 'About BVC Syntax Hub', icon: Info, href: '/user/about' },
    ]
  }
];

export default function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div onClick={onClose} className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <aside className="relative w-72 h-[calc(100vh-16px)] m-2 rounded-3xl atlas-glass-strong flex flex-col z-10 overflow-y-auto [&::-webkit-scrollbar]:hidden select-none atlas-fade-in">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent shrink-0" />
        <div className="p-4 sticky top-0 bg-[#0B1014]/85 backdrop-blur-xl z-10 border-b border-white/12 flex items-center justify-between gap-2">
          <Link href="/user" onClick={onClose} className="flex-1 min-w-0">
            <AtlasLogo size="md" showSub label="BVC SYNTAX HUB" subLabel="Odalarevu • Autonomous" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 border border-white/20 text-white/80 hover:text-white cursor-pointer"
            aria-label="Collapse Navigation"
          >
            <MoreVertical className="w-4 h-4 text-[#D4EE37]" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-5">
          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              <div className="px-3 text-[10px] font-mono font-bold text-white/45 uppercase tracking-[0.16em]">
                {section.title}
              </div>
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href || (pathname?.startsWith(item.href) && item.href !== '/user');
                  return (
                    <li key={item.name}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                          isActive
                            ? 'atlas-btn-emerald'
                            : item.highlight
                              ? 'text-white bg-white/8 hover:bg-white/14 border border-[#D4EE37]/30'
                              : 'text-white/75 hover:text-white hover:bg-white/8'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-[#D4EE37]' : 'text-white/60'}`} />
                          <span className="truncate">{item.name}</span>
                        </div>
                        {item.badge && (
                          <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#22A055]/30 text-[#D4EE37] border border-[#D4EE37]/30">
                            {item.badge}
                          </span>
                        )}
                        {item.highlight && !isActive && (
                          <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#D4EE37]/20 text-[#D4EE37]">IDE</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-white/12 mt-auto">
          <div className="p-3 rounded-2xl bg-white/6 border border-white/12 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-white/60 uppercase">Student Portal</span>
              <span className="text-[#D4EE37] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22A055]" /> Online
              </span>
            </div>
            <p className="text-xs font-bold text-white">BVCEC Autonomous</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
