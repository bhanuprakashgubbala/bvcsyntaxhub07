'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Users,
  Layers,
  FileCheck2,
  BookOpen,
  ArrowUpRight,
  Plus,
  GraduationCap,
  Search,
  UserPlus,
  Upload,
  BarChart3,
  Sliders,
  Terminal,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SectionBarChart, MasteryArcGauge } from '@/components/atlas/AtlasCharts';

const HOD_MODULES = [
  { title: 'Registrations', desc: 'Approve & onboard students or faculty', href: '/hod/registration', icon: UserPlus, tag: 'Access' },
  { title: 'Bulk Import', desc: 'Upload CSV/Excel rosters in one step', href: '/hod/bulk-registration', icon: Upload, tag: 'Fast' },
  { title: 'Allocations', desc: 'Assign faculty to subjects & sections', href: '/hod/allocations', icon: BookOpen, tag: 'Core' },
  { title: 'Sections', desc: 'Create & manage CSE class sections', href: '/hod/sections', icon: Layers, tag: 'Structure' },
  { title: 'Faculty', desc: 'Inspect department faculty directory', href: '/hod/faculty', icon: Users, tag: 'Staff' },
  { title: 'Submissions', desc: 'Track digital lab records & reviews', href: '/hod/submissions', icon: FileCheck2, tag: 'Live' },
  { title: 'Analytics', desc: 'Department performance & trends', href: '/hod/analytics', icon: BarChart3, tag: 'Insights' },
  { title: 'Code Space', desc: 'Review IDE compiler environment', href: '/hod/codespace', icon: Terminal, tag: 'IDE' },
  { title: 'Customization', desc: 'Configure modules & platform toggles', href: '/hod/customization', icon: Sliders, tag: 'Config' },
];

export default function HodDashboardPage() {
  const [data, setData] = useState({ allocations: [], faculties: [], sections: [], subjects: [] });
  const [loading, setLoading] = useState(true);
  const [allocQuery, setAllocQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [hodName, setHodName] = useState('Dr. B S N Murthy');

  useEffect(() => {
    const storedName = localStorage.getItem('bvcec-user-name');
    if (storedName) setHodName(storedName);
    async function loadData() {
      try {
        const res = await fetch('/api/hod/allocations');
        const json = await res.json();
        if (json.success) setData(json);
      } catch (err) {
        console.error('Failed to load HOD data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const totalStudents = data.sections.reduce((acc, s) => acc + (s._count?.students || 0), 0);
  const sectionChartItems = useMemo(
    () => (data.sections || []).map((s) => ({ label: s.name, value: s._count?.students || 0, unit: 'students' })),
    [data.sections]
  );
  const maxStudents = Math.max(1, ...sectionChartItems.map((i) => i.value));

  const sectionNames = useMemo(() => {
    const set = new Set((data.allocations || []).map((a) => a.section?.name).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [data.allocations]);

  const filteredAllocations = useMemo(() => {
    const q = allocQuery.trim().toLowerCase();
    return (data.allocations || []).filter((alloc) => {
      const matchesSection = sectionFilter === 'ALL' || alloc.section?.name === sectionFilter;
      if (!matchesSection) return false;
      if (!q) return true;
      return (
        (alloc.faculty?.fullName || '').toLowerCase().includes(q) ||
        (alloc.faculty?.email || '').toLowerCase().includes(q) ||
        (alloc.subject?.name || '').toLowerCase().includes(q) ||
        (alloc.subject?.code || '').toLowerCase().includes(q) ||
        (alloc.section?.name || '').toLowerCase().includes(q)
      );
    });
  }, [data.allocations, allocQuery, sectionFilter]);

  const kpis = [
    { label: 'Faculty Members', value: data.faculties?.length || 0, sub: 'Manage directory', icon: Users, href: '/hod/faculty' },
    { label: 'Active Sections', value: data.sections?.length || 0, sub: 'View cohorts', icon: Layers, href: '/hod/sections' },
    { label: 'Total Enrolled', value: totalStudents, sub: 'Student rosters', icon: GraduationCap, href: '/hod/registration' },
    { label: 'Allocations', value: data.allocations?.length || 0, sub: `${data.subjects?.length || 0} subjects mapped`, icon: BookOpen, href: '/hod/allocations' },
  ];

  return (
    <div className="space-y-6 pb-6">
      {/* Executive Command Hero */}
      <section className="atlas-glass-strong rounded-3xl overflow-hidden border border-white/15">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="h-[2px] w-6 bg-[#D4EE37]" />
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/80">
                BVC Syntax Hub • Department Command Center
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#22A055]/20 border border-[#D4EE37]/30 text-[10px] font-mono font-bold text-[#D4EE37]">
                <ShieldCheck className="w-3 h-3" /> HOD Active
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Welcome, <span className="text-[#D4EE37]">{hodName}</span>
            </h1>
            <p className="text-sm text-white/75 max-w-2xl leading-relaxed">
              Manage faculty allocations, sections, student onboarding, digital lab observations, and live analytics from one unified console.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link href="/hod/registration" className="atlas-btn-emerald flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold">
                <Plus className="w-4 h-4" /> Registrations
              </Link>
              <Link href="/hod/allocations" className="atlas-pill-outline flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold">
                <BookOpen className="w-3.5 h-3.5 text-[#D4EE37]" /> Allocations
              </Link>
              <Link href="/hod/submissions" className="atlas-pill-outline flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold">
                <FileCheck2 className="w-3.5 h-3.5 text-[#D4EE37]" /> Submissions
              </Link>
              <Link href="/hod/analytics" className="atlas-pill-outline flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold">
                <BarChart3 className="w-3.5 h-3.5 text-[#D4EE37]" /> Analytics
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:border-l lg:border-white/12 lg:pl-6">
            <MasteryArcGauge
              value={data.allocations?.length || 0}
              max={Math.max(1, (data.sections?.length || 1) * 3)}
              label="Coverage"
              centerValue={`${data.allocations?.length || 0}`}
              subText={`${data.faculties?.length || 0} faculty • ${data.sections?.length || 0} sections`}
              size={175}
            />
          </div>
        </div>
      </section>

      {/* Actionable KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              href={k.href}
              className="group atlas-glass rounded-3xl p-5 border border-white/12 hover:border-[#D4EE37]/50 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-white/60">{k.label}</span>
                <div className="w-8 h-8 rounded-xl bg-white/8 border border-white/12 group-hover:bg-[#22A055]/25 group-hover:border-[#D4EE37]/40 flex items-center justify-center transition-colors">
                  <Icon className="w-4 h-4 text-[#D4EE37]" />
                </div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-white tracking-tight">{loading ? '—' : k.value}</div>
                <div className="flex items-center justify-between text-[11px] text-white/55 mt-1">
                  <span>{k.sub}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#D4EE37] opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
              </div>
            </Link>
          );
        })}
      </section>

      {/* All HOD Modules Quick-Access Dock */}
      <section className="atlas-glass rounded-3xl p-5 sm:p-6 border border-white/12 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37] flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" /> Quick Access
            </p>
            <h2 className="text-lg font-bold text-white">Department Modules</h2>
          </div>
          <span className="text-[11px] font-mono text-white/50 hidden sm:inline">Press Ctrl+K anywhere to jump</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {HOD_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-2xl bg-black/25 hover:bg-white/8 border border-white/10 hover:border-[#D4EE37]/45 p-4 flex items-start gap-3.5 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-white/8 border border-white/12 group-hover:bg-[#22A055]/25 group-hover:border-[#D4EE37]/35 flex items-center justify-center shrink-0 transition-colors">
                  <Icon className="w-4 h-4 text-[#D4EE37]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white truncate">{mod.title}</h3>
                    <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/8 text-[#D4EE37] border border-white/10 shrink-0">
                      {mod.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/60 mt-1 line-clamp-1">{mod.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Chart + Searchable Allocations Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 atlas-glass rounded-3xl p-6 border border-white/12">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37]">Enrollment</p>
          <h3 className="text-xl font-bold text-white mb-5">Students by Section</h3>
          <SectionBarChart items={sectionChartItems} />
        </div>

        <div className="lg:col-span-8 atlas-glass rounded-3xl overflow-hidden border border-white/12 flex flex-col">
          <div className="p-5 border-b border-white/12 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">Faculty & Section Allocations</h3>
                <p className="text-[11px] text-white/55 font-mono">
                  Showing {filteredAllocations.length} of {data.allocations.length} mappings
                </p>
              </div>
              <Link href="/hod/allocations" className="atlas-pill-outline flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold">
                Modify <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={allocQuery}
                  onChange={(e) => setAllocQuery(e.target.value)}
                  placeholder="Filter by faculty, subject code, or section..."
                  className="atlas-input w-full rounded-full pl-9 pr-4 py-1.5 text-xs"
                />
              </div>
              {sectionNames.length > 2 && (
                <div className="flex gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden">
                  {sectionNames.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSectionFilter(sec)}
                      className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold whitespace-nowrap cursor-pointer transition-all ${
                        sectionFilter === sec
                          ? 'bg-[#22A055]/35 text-[#D4EE37] border border-[#D4EE37]/40'
                          : 'bg-white/6 text-white/65 border border-white/10 hover:text-white'
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/6 text-[#D4EE37] font-mono text-[10px] uppercase tracking-wider border-b border-white/10">
                <tr>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Strength</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {loading ? (
                  <tr><td colSpan="4" className="py-10 text-center text-white/50">Loading allocations...</td></tr>
                ) : filteredAllocations.length === 0 ? (
                  <tr><td colSpan="4" className="py-10 text-center text-white/50">{data.allocations.length === 0 ? 'No allocations yet.' : 'No allocations match your filter.'}</td></tr>
                ) : (
                  filteredAllocations.map((alloc) => {
                    const count = alloc.section?._count?.students || 0;
                    const pct = Math.max(6, Math.round((count / maxStudents) * 100));
                    return (
                      <tr key={alloc.id} className="hover:bg-white/6 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{alloc.faculty?.fullName}</div>
                          <div className="text-[10px] text-white/50 font-mono">{alloc.faculty?.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-white/90">{alloc.subject?.name}</div>
                          <div className="text-[10px] text-white/50 font-mono">{alloc.subject?.code}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#22A055]/25 text-[#D4EE37] border border-[#D4EE37]/20">
                            {alloc.section?.name}
                          </span>
                        </td>
                        <td className="py-3 px-4 min-w-[115px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-white/12 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-[#22A055] to-[#D4EE37]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="font-mono font-bold text-white">{count}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
