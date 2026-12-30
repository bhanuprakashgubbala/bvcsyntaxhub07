'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Layers,
  FileText,
  PlusCircle,
  CheckCircle2,
  ArrowUpRight,
  Lock,
  Award,
  Target,
  ClipboardCheck,
  Clock,
  Users,
  Search,
  Sparkles,
} from 'lucide-react';
import { MasteryArcGauge, EvaluationFunnel, SensoryPips } from '@/components/atlas/AtlasCharts';

export default function FacultyDashboardPage() {
  const [allocations, setAllocations] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [observations, setObservations] = useState([]);
  const [learningHubData, setLearningHubData] = useState(null);
  const [activeLearningTab, setActiveLearningTab] = useState('drills');
  const [obsFilter, setObsFilter] = useState('ALL');
  const [obsQuery, setObsQuery] = useState('');
  const [facultyProfile, setFacultyProfile] = useState({
    name: 'Faculty Member',
    employeeId: '',
    email: '',
    phone: '',
    department: 'Computer Science & Engineering',
    designation: 'Assistant Professor',
  });

  useEffect(() => {
    const name = localStorage.getItem('bvcec-user-name') || 'Faculty Member';
    const email = localStorage.getItem('bvcec-user-email') || '';
    const id = localStorage.getItem('bvcec-user-id');
    const empId = localStorage.getItem('nextgen-user-studentid') || '';
    setFacultyProfile((prev) => ({ ...prev, name, email, employeeId: empId }));

    async function loadData() {
      try {
        if (id) {
          fetch(`/api/user/me?userId=${id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.success && d.user) {
                const u = d.user;
                setFacultyProfile({
                  name: u.fullName || name,
                  employeeId: u.employeeId || empId || 'FAC-CSE-101',
                  email: u.email || email,
                  phone: u.phone || '9848011221',
                  department: u.department || 'Computer Science & Engineering',
                  designation: u.designation || 'Assistant Professor',
                });
              }
            })
            .catch(() => {});
        }
        const [a, t, o] = await Promise.all([
          fetch(`/api/faculty/allocations?facultyId=${id || ''}`).then((r) => r.json()),
          fetch(`/api/faculty/tasks?facultyId=${id || ''}`).then((r) => r.json()),
          fetch(`/api/faculty/observations?facultyId=${id || ''}`).then((r) => r.json()),
        ]);
        if (a.success) setAllocations(a.allocations || []);
        if (t.success) setTasks(t.tasks || []);
        if (o.success) setObservations(o.observations || []);
        fetch('/api/learning-hub/content')
          .then((r) => r.json())
          .then((d) => {
            if (d?.success) setLearningHubData(d);
          })
          .catch(() => {});
      } catch (err) {
        console.error(err);
      }
    }
    loadData();
  }, []);

  const isObsEvaluated = (o) => o.status === 'APPROVED' || o.status === 'EVALUATED';
  const pendingObs = observations.filter((o) => !isObsEvaluated(o) && o.status !== 'REJECTED' && o.status !== 'OBSERVATION_PENDING').length;
  const evaluatedObs = observations.filter(isObsEvaluated).length;
  const activeTasks = tasks.filter((t) => t.computedStatus === 'ACTIVE').length;
  const totalObs = observations.length;

  const initials = useMemo(() => {
    const parts = (facultyProfile.name || 'F').split(' ').filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return (facultyProfile.name || 'F').slice(0, 2).toUpperCase();
  }, [facultyProfile.name]);

  const filteredObservations = useMemo(() => {
    const q = obsQuery.trim().toLowerCase();
    return observations.filter((obs) => {
      if (obsFilter === 'PENDING' && (isObsEvaluated(obs) || obs.status === 'REJECTED' || obs.status === 'OBSERVATION_PENDING')) return false;
      if (obsFilter === 'EVALUATED' && !isObsEvaluated(obs)) return false;
      if (!q) return true;
      return (
        (obs.student?.fullName || '').toLowerCase().includes(q) ||
        (obs.student?.rollNumber || '').toLowerCase().includes(q) ||
        (obs.task?.title || obs.experimentName || '').toLowerCase().includes(q)
      );
    });
  }, [observations, obsFilter, obsQuery]);

  const kpis = [
    { label: 'Pending Reviews', value: pendingObs, sub: pendingObs > 0 ? 'Needs grading' : 'All caught up', icon: Clock, href: '/faculty/observations', accent: pendingObs > 0 },
    { label: 'Evaluated', value: evaluatedObs, sub: `of ${totalObs} submitted`, icon: CheckCircle2, href: '/faculty/observations' },
    { label: 'Active Tasks', value: activeTasks, sub: `${tasks.length} total created`, icon: PlusCircle, href: '/faculty/tasks' },
    { label: 'Assigned Classes', value: allocations.length, sub: 'Manage students', icon: Layers, href: '/faculty/allocations' },
  ];

  return (
    <div className="space-y-6 pb-6">
      {/* Executive Faculty Hero */}
      <section className="atlas-glass-strong rounded-3xl overflow-hidden border border-white/15">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#D4EE37] via-[#22A055] to-transparent" />
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="h-[2px] w-6 bg-[#D4EE37]" />
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/80">
                BVC Syntax Hub • Faculty Evaluation Desk
              </span>
              <Link
                href="/faculty/observations"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                  pendingObs > 0
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                    : 'bg-[#22A055]/20 text-[#D4EE37] border-[#D4EE37]/30'
                }`}
              >
                {pendingObs > 0 ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                {pendingObs > 0 ? `${pendingObs} Pending Review` : 'Inbox Clear'}
              </Link>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Welcome back, <span className="text-[#D4EE37]">{facultyProfile.name}</span>
            </h1>
            <p className="text-sm text-white/75 max-w-2xl leading-relaxed">
              Create lab assignments, monitor student rosters, inspect code execution snapshots with AI recommendations, and manage exams seamlessly.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link href="/faculty/tasks" className="atlas-btn-emerald flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold">
                <PlusCircle className="w-4 h-4" /> Create Lab Task
              </Link>
              <Link href="/faculty/observations" className="atlas-pill-outline flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold">
                <FileText className="w-3.5 h-3.5 text-[#D4EE37]" /> Evaluate Observations
              </Link>
              <Link href="/faculty/exams" className="atlas-pill-outline flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold">
                <ClipboardCheck className="w-3.5 h-3.5 text-[#D4EE37]" /> Exams
              </Link>
              <Link href="/faculty/students" className="atlas-pill-outline flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold">
                <Users className="w-3.5 h-3.5 text-[#D4EE37]" /> Students
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:border-l lg:border-white/12 lg:pl-6">
            <MasteryArcGauge
              value={evaluatedObs}
              max={Math.max(1, totalObs)}
              label="Graded"
              centerValue={totalObs > 0 ? `${Math.round((evaluatedObs / totalObs) * 100)}%` : '0%'}
              subText={`${evaluatedObs} of ${totalObs} evaluated`}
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
              className={`group atlas-glass rounded-3xl p-5 border transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3 ${
                k.accent ? 'border-amber-400/35 hover:border-amber-300/60' : 'border-white/12 hover:border-[#D4EE37]/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-white/60">{k.label}</span>
                <div className="w-8 h-8 rounded-xl bg-white/8 border border-white/12 group-hover:bg-[#22A055]/25 group-hover:border-[#D4EE37]/40 flex items-center justify-center transition-colors">
                  <Icon className={`w-4 h-4 ${k.accent ? 'text-amber-300' : 'text-[#D4EE37]'}`} />
                </div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-white tracking-tight">{k.value}</div>
                <div className="flex items-center justify-between text-[11px] text-white/55 mt-1">
                  <span>{k.sub}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#D4EE37] opacity-60 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Evaluation Funnel + Faculty Profile */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 atlas-glass rounded-3xl p-6 border border-white/12">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37]">Pipeline</p>
          <h3 className="text-xl font-bold text-white mb-5">Evaluation Funnel</h3>
          <EvaluationFunnel pending={pendingObs} evaluated={evaluatedObs} activeTasks={activeTasks} />
        </div>

        <div className="lg:col-span-7 atlas-glass rounded-3xl p-6 border border-white/12 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/12">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#22A055] to-[#D4EE37] text-[#0B1014] font-extrabold text-base flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div>
                <p className="text-[10px] font-mono text-white/55 uppercase flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Verified Faculty Profile
                </p>
                <h3 className="text-xl font-bold text-white flex items-center gap-2 mt-0.5">
                  <Award className="w-4 h-4 text-[#D4EE37]" /> {facultyProfile.name}
                </h3>
                <p className="text-[11px] text-white/55">{facultyProfile.department}</p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-[11px] font-mono bg-[#22A055]/25 text-[#D4EE37] border border-[#D4EE37]/30">
              {facultyProfile.designation}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
              <p className="text-[10px] font-mono text-white/55 uppercase">Employee ID</p>
              <p className="font-mono font-bold text-[#D4EE37] mt-1">{facultyProfile.employeeId || '—'}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
              <p className="text-[10px] font-mono text-white/55 uppercase">Active Sections</p>
              <p className="font-bold text-xl text-white mt-0.5">{allocations.length}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
              <p className="text-[10px] font-mono text-white/55 uppercase">Email</p>
              <p className="font-mono text-white/90 truncate mt-1">{facultyProfile.email || '—'}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
              <p className="text-[10px] font-mono text-white/55 uppercase">Phone</p>
              <p className="font-mono text-white/90 mt-1">{facultyProfile.phone || '—'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filterable Student Observations Queue */}
      <section className="atlas-glass rounded-3xl overflow-hidden border border-white/12">
        <div className="p-5 border-b border-white/12 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D4EE37]" /> Recent Student Observations
              </h3>
              <p className="text-[11px] font-mono text-white/55">
                Showing {Math.min(filteredObservations.length, 6)} of {filteredObservations.length} matching records
              </p>
            </div>
            <Link href="/faculty/observations" className="atlas-pill-outline px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1">
              All ({observations.length}) <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={obsQuery}
                onChange={(e) => setObsQuery(e.target.value)}
                placeholder="Search student name, roll number, or experiment..."
                className="atlas-input w-full rounded-full pl-9 pr-4 py-1.5 text-xs"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-full bg-black/30 border border-white/12 shrink-0">
              {['ALL', 'PENDING', 'EVALUATED'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setObsFilter(tab)}
                  className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold cursor-pointer transition-all ${
                    obsFilter === tab ? 'atlas-btn-emerald' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="p-5 space-y-3">
          {filteredObservations.length === 0 ? (
            <p className="py-8 text-center text-sm text-white/55">
              {observations.length === 0 ? 'No observations submitted yet.' : 'No observations match your current filter.'}
            </p>
          ) : (
            filteredObservations.slice(0, 6).map((obs) => {
              const aiLevel = obs.aiRecommendedMarks != null ? Math.max(1, Math.min(5, Math.round(obs.aiRecommendedMarks / 2))) : 0;
              const isEvaluated = isObsEvaluated(obs);
              const badgeLabel = isEvaluated
                ? 'Approved'
                : obs.status === 'CORRECTION_REQUIRED'
                  ? 'Correction Req.'
                  : obs.status === 'REJECTED'
                    ? 'Rejected'
                    : obs.status === 'OBSERVATION_PENDING'
                      ? 'Draft'
                      : 'Pending';
              return (
                <div
                  key={obs.id}
                  className="p-4 rounded-2xl bg-black/25 hover:bg-white/6 border border-white/12 hover:border-[#D4EE37]/35 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white text-sm">{obs.student?.fullName || 'Student'}</span>
                      <span className="text-[11px] font-mono text-[#D4EE37] px-2 py-0.5 rounded-full bg-white/10">
                        {obs.student?.rollNumber || 'N/A'}
                      </span>
                      <span
                        className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded-full border ${
                          isEvaluated
                            ? 'bg-[#22A055]/20 text-emerald-300 border-[#22A055]/40'
                            : obs.status === 'CORRECTION_REQUIRED' || obs.status === 'REJECTED'
                              ? 'bg-rose-500/15 text-rose-200 border-rose-400/35'
                              : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                        }`}
                      >
                        {badgeLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap mt-1">
                      <p className="text-xs text-white/70">{obs.task?.title || obs.experimentName || 'Lab Experiment'}</p>
                      {obs.timeSpentSeconds > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          <Clock className="w-2.5 h-2.5" /> {obs.timeTakenLabel}
                        </span>
                      )}
                    </div>
                    {aiLevel > 0 && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px] font-mono text-white/50 uppercase flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-[#D4EE37]" /> AI Score
                        </span>
                        <SensoryPips level={aiLevel} max={5} tone="lime" />
                        <span className="text-[11px] font-mono text-[#D4EE37]">{obs.aiRecommendedMarks}/10</span>
                      </div>
                    )}
                  </div>
                  <Link
                    href={`/faculty/observations?observationId=${obs.id}`}
                    className={`${isEvaluated ? 'atlas-pill-outline' : 'atlas-btn-emerald'} px-4 py-2 rounded-full text-xs font-bold shrink-0 flex items-center gap-1 self-start md:self-auto`}
                  >
                    {isEvaluated ? 'Review' : 'Evaluate'} <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Learning & Practice Oversight */}
      <section className="atlas-glass rounded-3xl p-5 border border-white/12 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/12">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-[#D4EE37]" /> Learning & Practice Oversight
          </h3>
          <div className="flex items-center gap-1 p-1 rounded-full bg-black/30 border border-white/12">
            {['drills', 'codearena', 'typing'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveLearningTab(tab)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  activeLearningTab === tab ? 'atlas-btn-emerald' : 'text-white/65 hover:text-white'
                }`}
              >
                {tab === 'drills' ? 'Drills' : tab === 'codearena' ? 'Arena' : 'Typing'}
              </button>
            ))}
          </div>
        </div>
        {activeLearningTab === 'drills' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(learningHubData?.practiceArena?.activities || []).map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-black/25 border border-white/10 hover:border-[#D4EE37]/30 transition-colors">
                <p className="text-[10px] font-mono text-[#D4EE37]">{a.category}</p>
                <h4 className="font-bold text-white text-sm mt-1">{a.title}</h4>
                <p className="text-xs text-white/60 mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#22A055]" /> {a.questions?.length || 0} Qs
                </p>
              </div>
            ))}
          </div>
        )}
        {activeLearningTab === 'codearena' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-black/25 border border-white/10 text-center">
              <p className="text-[10px] font-mono text-white/55 uppercase">Problems</p>
              <p className="text-3xl font-bold text-white mt-1">{learningHubData?.codeArena?.problems?.length || 0}</p>
            </div>
            <div className="p-4 rounded-2xl bg-black/25 border border-white/10 text-center">
              <p className="text-[10px] font-mono text-white/55 uppercase">Categories</p>
              <p className="text-3xl font-bold text-[#D4EE37] mt-1">{learningHubData?.codeArena?.categories?.length || 0}</p>
            </div>
            <div className="p-4 rounded-2xl bg-black/25 border border-white/10 text-center">
              <p className="text-[10px] font-mono text-white/55 uppercase">Engine</p>
              <p className="text-lg font-bold text-emerald-300 mt-2">Universal Failover</p>
            </div>
          </div>
        )}
        {activeLearningTab === 'typing' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(learningHubData?.typingTests?.tests || []).map((tt) => (
              <div key={tt.id} className="p-4 rounded-2xl bg-black/25 border border-white/10 hover:border-[#D4EE37]/30 transition-colors">
                <p className="text-[10px] font-mono text-[#D4EE37]">{tt.language} • {tt.duration}s</p>
                <h4 className="font-bold text-white text-sm mt-1">{tt.title}</h4>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Assigned Subjects */}
      <section className="atlas-glass rounded-3xl p-5 border border-white/12">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#D4EE37]" /> Assigned Subjects
          </h3>
          <Link href="/faculty/allocations" className="text-xs font-semibold text-[#D4EE37] hover:underline">
            View All →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {allocations.length === 0 ? (
            <p className="col-span-full text-sm text-white/55">No allocations yet.</p>
          ) : (
            allocations.map((al) => (
              <Link
                key={al.id}
                href="/faculty/allocations"
                className="p-4 rounded-2xl bg-black/25 hover:bg-white/8 border border-white/10 hover:border-[#D4EE37]/40 transition-all"
              >
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#22A055]/25 text-[#D4EE37] border border-[#D4EE37]/20">
                  {al.section?.name}
                </span>
                <h4 className="font-bold text-white mt-2">{al.subject?.name}</h4>
                <p className="text-xs font-mono text-white/55 mt-0.5">
                  {al.subject?.code} • {al.section?._count?.students || 0} students
                </p>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
