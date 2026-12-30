"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Swords,
  CheckCircle2,
  ChevronRight,
  Award,
  Brain,
  Circle,
  Search,
  RefreshCw
} from "lucide-react";
import { MasteryArcGauge, SensoryPips } from "@/components/atlas/AtlasCharts";

export default function CodeArenaPage() {
  const [problems, setProblems] = useState([]);
  const [categories, setCategories] = useState(["All Problems", "Algorithms", "Data Structures"]);
  const [selectedCategory, setSelectedCategory] = useState("All Problems");
  const [searchQuery, setSearchQuery] = useState("");
  const [stats, setStats] = useState({ solved: 0, rank: 42 });
  const [loading, setLoading] = useState(true);

  const loadProblems = async () => {
    try {
      setLoading(true);
      const studentId = typeof window !== 'undefined' ? (localStorage.getItem('bvcec-user-id') || localStorage.getItem('nextgen-user-id') || '') : '';
      const branch = typeof window !== 'undefined' ? (localStorage.getItem('bvcec-user-branch') || '') : '';
      const section = typeof window !== 'undefined' ? (localStorage.getItem('bvcec-user-section') || '') : '';
      const res = await fetch(`/api/learning-hub/content?module=codeArena&studentId=${encodeURIComponent(studentId)}&branch=${encodeURIComponent(branch)}&section=${encodeURIComponent(section)}`);
      const data = await res.json();
      if (data.success && data.codeArena) {
        setProblems(data.codeArena.problems || []);
        if (data.codeArena.categories) setCategories(data.codeArena.categories);
        if (data.codeArena.stats) setStats({ solved: data.codeArena.stats.solved || 0, rank: data.codeArena.stats.rank || 42 });
      }
    } catch (err) { console.error('Error fetching code arena problems:', err); } finally { setLoading(false); }
  };

  useEffect(() => { loadProblems(); }, []);

  const difficultyCounts = useMemo(() => {
    const counts = { Easy: 0, Medium: 0, Hard: 0 };
    problems.forEach((p) => { if (counts[p.difficulty] !== undefined) counts[p.difficulty] += 1; });
    return counts;
  }, [problems]);

  const getDiff = (d) => {
    if (d === 'Easy') return { badge: 'text-emerald-200 bg-emerald-500/20 border-emerald-400/35', pips: 2, tone: 'emerald' };
    if (d === 'Medium') return { badge: 'text-[#D4EE37] bg-[#D4EE37]/15 border-[#D4EE37]/35', pips: 3, tone: 'lime' };
    if (d === 'Hard') return { badge: 'text-rose-200 bg-rose-500/20 border-rose-400/35', pips: 5, tone: 'rose' };
    return { badge: 'text-white/80 bg-white/10 border-white/20', pips: 2, tone: 'emerald' };
  };

  const filteredProblems = problems.filter((p) => {
    const matchesCat = selectedCategory === "All Problems" || p.category === selectedCategory;
    const matchesQ = !searchQuery.trim() || p.title?.toLowerCase().includes(searchQuery.toLowerCase()) || p.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQ;
  });

  const totalProblems = Math.max(1, problems.length);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="atlas-glass rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center gap-2"><span className="h-[2px] w-6 bg-[#D4EE37]" /><span className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/80">Competitive Arena</span></div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white flex items-center gap-3"><Swords className="w-8 h-8 text-[#D4EE37]" /> CodeArena</h1>
          <p className="text-sm text-white/75">Solve algorithmic challenges across 6 compiler runtimes with Socratic AI guidance.</p>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-mono text-[#D4EE37]"><Award className="w-3.5 h-3.5" /> Rank #{stats.rank}</span>
        </div>
        <div className="lg:col-span-3 flex justify-center lg:border-x lg:border-white/12">
          <MasteryArcGauge value={stats.solved} max={totalProblems} label="Solved" centerValue={`${stats.solved}`} subText={`of ${problems.length} problems`} size={165} />
        </div>
        <div className="lg:col-span-4 space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#D4EE37]">Difficulty Balance</p>
          {[
            { label: 'Easy', count: difficultyCounts.Easy, color: 'from-[#22A055] to-emerald-300' },
            { label: 'Medium', count: difficultyCounts.Medium, color: 'from-[#D4EE37] to-amber-300' },
            { label: 'Hard', count: difficultyCounts.Hard, color: 'from-rose-500 to-rose-300' },
          ].map((d) => (
            <div key={d.label} className="space-y-1">
              <div className="flex justify-between text-xs font-mono"><span className="text-white/80">{d.label}</span><span className="text-white font-bold">{d.count}</span></div>
              <div className="h-1.5 bg-white/12 rounded-full overflow-hidden"><div className={`h-full rounded-full bg-gradient-to-r ${d.color} atlas-bar-grow`} style={{ width: `${Math.max(d.count > 0 ? 8 : 0, Math.round((d.count / totalProblems) * 100))}%` }} /></div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 rounded-full atlas-glass overflow-x-auto max-w-full [&::-webkit-scrollbar]:hidden">
          {categories.map((cat) => (
            <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-4 py-2 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer transition-all ${selectedCategory === cat ? 'atlas-btn-emerald' : 'text-white/75 hover:text-white'}`}>
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search problems..." className="atlas-input w-full text-xs rounded-full py-2.5 pl-4 pr-10" />
          <Search className="w-4 h-4 text-white/45 absolute right-3.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {loading ? (
        <div className="atlas-glass rounded-3xl py-20 flex flex-col items-center gap-3"><RefreshCw className="w-7 h-7 text-[#D4EE37] animate-spin" /><p className="text-xs font-mono text-white/65">Loading problems...</p></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProblems.map((p) => {
            const diff = getDiff(p.difficulty);
            return (
              <div key={p.id} className="atlas-glass rounded-3xl p-5 hover:border-[#D4EE37]/60 transition-all hover:-translate-y-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="space-y-1.5">
                      <span className={`inline-flex px-3 py-0.5 rounded-full text-[10px] font-mono font-bold border ${diff.badge}`}>{p.difficulty}</span>
                      <div><SensoryPips level={diff.pips} max={5} tone={diff.tone} /></div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-white/10 text-[#D4EE37] flex items-center gap-1"><Award className="w-3.5 h-3.5" />{p.points} pts</span>
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1 line-clamp-1">{p.title}</h3>
                  <p className="text-xs font-mono text-white/55 mb-4">{p.category}</p>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-white/12">
                  <span className={`flex items-center gap-1.5 text-xs font-semibold ${p.isSolved ? 'text-[#D4EE37]' : 'text-white/55'}`}>
                    {p.isSolved ? <><CheckCircle2 className="w-4 h-4 text-[#22A055]" /> Solved</> : <><Circle className="w-4 h-4" /> Unsolved</>}
                  </span>
                  <Link href={`/user/codearena/${p.id}`} className="atlas-pill-outline flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-semibold">Open <ChevronRight className="w-3.5 h-3.5" /></Link>
                </div>
              </div>
            );
          })}
          {filteredProblems.length === 0 && (
            <div className="col-span-full atlas-glass rounded-3xl p-12 text-center text-white/60 flex flex-col items-center"><Brain className="w-12 h-12 mb-3 opacity-50" /><p>No matching problems found.</p></div>
          )}
        </div>
      )}
    </div>
  );
}
