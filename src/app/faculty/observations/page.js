'use client';

import { useState, useEffect } from 'react';
import { 
  FileText, 
  Search, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Eye, 
  Printer, 
  Download, 
  X, 
  Award, 
  MessageSquare, 
  Code2, 
  Terminal,
  Filter,
  Sparkles,
  AlertTriangle,
  History,
  Check,
  RotateCcw,
  BookOpen,
  User,
  ShieldCheck,
  ChevronRight,
  Bot
} from 'lucide-react';

function round2(val) {
  return Math.round((Number(val) || 0) * 100) / 100;
}

function getEffectiveRubric(obs, baseRubric) {
  const baseCategories = Array.isArray(baseRubric?.categories) && baseRubric.categories.length > 0
    ? baseRubric.categories
    : [
        { id: 'cat_logic', key: 'logic', name: 'Algorithm / Logic', maxMarks: 10 },
        { id: 'cat_execution', key: 'execution', name: 'Program Execution', maxMarks: 10 },
        { id: 'cat_output', key: 'output', name: 'Output / Accuracy', maxMarks: 10 },
        { id: 'cat_quality', key: 'quality', name: 'Code Quality', maxMarks: 10 },
      ];
  const baseTotal = baseCategories.reduce((sum, c) => sum + (Number(c.maxMarks) || 0), 0) || Number(baseRubric?.totalMarks) || 40;
  const taskMax = Number(obs?.task?.maxMarks);
  const maxTotal = Number.isFinite(taskMax) && taskMax > 0 ? taskMax : baseTotal;
  const scale = baseTotal > 0 ? maxTotal / baseTotal : 1;

  let running = 0;
  const categories = baseCategories.map((c, idx) => {
    const isLast = idx === baseCategories.length - 1;
    const scaledMax = isLast
      ? Math.max(0, round2(maxTotal - running))
      : Math.max(0, round2((Number(c.maxMarks) || 0) * scale));
    running += scaledMax;
    return { ...c, maxMarks: scaledMax };
  });

  return { totalMarks: maxTotal, categories };
}

function distributeTotalAcrossCategories(total, categories) {
  const maxTotal = categories.reduce((sum, c) => sum + (Number(c.maxMarks) || 0), 0);
  const clampedTotal = Math.max(0, Math.min(maxTotal, round2(total)));
  let remaining = clampedTotal;
  const scores = {};

  categories.forEach((c, idx) => {
    const isLast = idx === categories.length - 1;
    const share = isLast
      ? remaining
      : maxTotal > 0
        ? round2((Number(c.maxMarks) / maxTotal) * clampedTotal)
        : 0;
    const clampedShare = Math.max(0, Math.min(Number(c.maxMarks) || 0, share));
    scores[c.id] = clampedShare;
    remaining = round2(remaining - clampedShare);
  });

  // Ensure exact match if rounding left any remainder within category room
  if (Math.abs(remaining) > 0.001) {
    for (let i = categories.length - 1; i >= 0 && Math.abs(remaining) > 0.001; i--) {
      const c = categories[i];
      const current = scores[c.id] || 0;
      const max = Number(c.maxMarks) || 0;
      const adjusted = Math.max(0, Math.min(max, round2(current + remaining)));
      remaining = round2(remaining - (adjusted - current));
      scores[c.id] = adjusted;
    }
  }
  return scores;
}

export default function FacultyObservationsPage() {
  const [observations, setObservations] = useState([]);
  const [stats, setStats] = useState({ totalSubmissions: 0, approvedCount: 0, correctionCount: 0, pendingCount: 0 });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');

  // Modal State
  const [activeObs, setActiveObs] = useState(null);
  const [activeTab, setActiveTab] = useState('document'); // 'document' | 'aiReport' | 'history'
  const [evalMarks, setEvalMarks] = useState('');
  const [evalFeedback, setEvalFeedback] = useState('');

  // Dynamic Institutional 4-Category Rubric State
  const [rubricConfig, setRubricConfig] = useState({
    totalMarks: 40,
    categories: [
      { id: 'cat_logic', key: 'logic', name: 'Algorithm / Logic', maxMarks: 10 },
      { id: 'cat_execution', key: 'execution', name: 'Program Execution', maxMarks: 10 },
      { id: 'cat_output', key: 'output', name: 'Output / Accuracy', maxMarks: 10 },
      { id: 'cat_quality', key: 'quality', name: 'Code Quality', maxMarks: 10 }
    ]
  });
  const [rubricScores, setRubricScores] = useState({
    cat_logic: 10,
    cat_execution: 10,
    cat_output: 10,
    cat_quality: 10
  });

  const [submittingEval, setSubmittingEval] = useState(false);
  const [message, setMessage] = useState(null);
  const [viewCodeSnapshot, setViewCodeSnapshot] = useState(false);

  const effectiveRubric = getEffectiveRubric(activeObs, rubricConfig);

  const updateRubricScore = (catId, val) => {
    const cat = effectiveRubric.categories.find(c => c.id === catId);
    const maxAllowed = Number(cat?.maxMarks ?? effectiveRubric.totalMarks);
    const parsed = val === '' ? 0 : parseFloat(val);
    const safeVal = Number.isFinite(parsed) ? Math.max(0, Math.min(maxAllowed, round2(parsed))) : 0;
    const nextScores = { ...rubricScores, [catId]: safeVal };
    setRubricScores(nextScores);
    const sum = effectiveRubric.categories.reduce((acc, c) => acc + (Number(nextScores[c.id]) || 0), 0);
    setEvalMarks(String(round2(sum)));
  };

  const handleTotalMarksChange = (val) => {
    setEvalMarks(val);
    const parsed = parseFloat(val);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= effectiveRubric.totalMarks) {
      setRubricScores(distributeTotalAcrossCategories(parsed, effectiveRubric.categories));
    }
  };

  const loadObservations = async () => {
    try {
      setLoading(true);
      const facultyId = localStorage.getItem('bvcec-user-id') || '';
      const [obsRes, rubricRes] = await Promise.all([
        fetch(`/api/faculty/observations?facultyId=${facultyId}`),
        fetch('/api/faculty/rubric').catch(() => null)
      ]);
      const json = await obsRes.json();
      if (json.success) {
        setObservations(json.observations || []);
        if (json.stats) setStats(json.stats);
      }
      if (rubricRes) {
        const rJson = await rubricRes.json().catch(() => ({}));
        if (rJson.success && rJson.rubric?.categories) {
          setRubricConfig(rJson.rubric);
        }
      }
    } catch (err) {
      console.error('Error fetching observations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadObservations();
  }, []);

  const openEvaluationModal = (obs) => {
    setActiveObs(obs);
    setActiveTab('document');
    setViewCodeSnapshot(false);

    const effRubric = getEffectiveRubric(obs, rubricConfig);
    setEvalFeedback(obs.facultyRemarks || obs.feedback || '');

    let savedBreakdown = null;
    try {
      const rep = obs.aiEvaluationReport
        ? (typeof obs.aiEvaluationReport === 'string' ? JSON.parse(obs.aiEvaluationReport) : obs.aiEvaluationReport)
        : null;
      savedBreakdown = rep?.facultyEvaluation?.marksBreakdown || null;
    } catch (e) {}

    if (
      savedBreakdown?.categoryScores &&
      Number(savedBreakdown.maxTotal) === effRubric.totalMarks
    ) {
      const restored = {};
      let sum = 0;
      effRubric.categories.forEach(c => {
        const raw = Number(savedBreakdown.categoryScores[c.id]);
        const safe = Number.isFinite(raw) ? Math.max(0, Math.min(c.maxMarks, round2(raw))) : c.maxMarks;
        restored[c.id] = safe;
        sum += safe;
      });
      setRubricScores(restored);
      setEvalMarks(String(round2(sum)));
      return;
    }

    // Default marks scaled accurately to this task's maxMarks so category boxes and total ALWAYS match
    let initialTotal = effRubric.totalMarks;
    if (obs.facultyFinalMarks !== null && obs.facultyFinalMarks !== undefined) {
      initialTotal = Math.max(0, Math.min(effRubric.totalMarks, round2(Number(obs.facultyFinalMarks))));
    } else if (obs.aiRecommendedMarks !== null && obs.aiRecommendedMarks !== undefined) {
      initialTotal = round2((Number(obs.aiRecommendedMarks) / 10) * effRubric.totalMarks);
    } else if (obs.marksAwarded !== null && obs.marksAwarded !== undefined) {
      initialTotal = Math.max(0, Math.min(effRubric.totalMarks, round2(Number(obs.marksAwarded))));
    }

    setRubricScores(distributeTotalAcrossCategories(initialTotal, effRubric.categories));
    setEvalMarks(String(initialTotal));
  };

  const handleEvaluate = async (action = 'APPROVED') => {
    if (!activeObs) return;

    const maxAllowed = effectiveRubric.totalMarks;
    const numericMarks = parseFloat(evalMarks);

    if (action === 'APPROVED' || action === 'MODIFIED') {
      if (evalMarks === '' || !Number.isFinite(numericMarks) || numericMarks < 0 || numericMarks > maxAllowed) {
        alert(`Please enter valid numeric marks between 0 and ${maxAllowed}.`);
        return;
      }
    }

    if (action === 'CORRECTION_REQUIRED' && !evalFeedback.trim()) {
      alert('Please provide feedback explaining what corrections are needed from the student.');
      return;
    }

    const finalAwarded = action === 'REJECTED'
      ? 0
      : (Number.isFinite(numericMarks) ? Math.max(0, Math.min(maxAllowed, round2(numericMarks))) : 0);

    setSubmittingEval(true);
    const facultyId = localStorage.getItem('bvcec-user-id');

    try {
      const res = await fetch('/api/faculty/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          observationId: activeObs.id,
          marksAwarded: finalAwarded,
          facultyRemarks: evalFeedback,
          action,
          facultyId,
          marksBreakdown: {
            categoryScores: effectiveRubric.categories.reduce((acc, c) => {
              acc[c.id] = action === 'REJECTED' ? 0 : round2(rubricScores[c.id] ?? 0);
              return acc;
            }, {}),
            categories: effectiveRubric.categories.map(c => ({
              id: c.id,
              name: c.name,
              score: action === 'REJECTED' ? 0 : round2(rubricScores[c.id] ?? 0),
              maxMarks: c.maxMarks
            })),
            total: finalAwarded,
            maxTotal: maxAllowed,
            percentage: maxAllowed > 0 ? Math.round((finalAwarded / maxAllowed) * 100) : 0
          }
        })
      });

      const json = await res.json();
      if (json.success) {
        setMessage({ 
          type: 'success', 
          text: `Observation for ${activeObs.student?.fullName} updated successfully (${action})!` 
        });
        setActiveObs(null);
        loadObservations();
      } else {
        alert(json.error || 'Evaluation failed.');
      }
    } catch (err) {
      alert('Error updating evaluation.');
    } finally {
      setSubmittingEval(false);
    }
  };

  // Filtered observations
  const filtered = observations.filter(obs => {
    const studentMatch = !searchTerm || 
      obs.student?.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      obs.student?.rollNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      obs.experimentName?.toLowerCase().includes(searchTerm.toLowerCase());
      
    const sectionMatch = sectionFilter === 'ALL' || obs.section?.name === sectionFilter;

    let statusMatch = true;
    if (statusFilter === 'PENDING') {
      statusMatch = ['SUBMITTED_FOR_EVALUATION', 'RESUBMITTED', 'SUBMITTED'].includes(obs.status);
    } else if (statusFilter === 'APPROVED') {
      statusMatch = ['APPROVED', 'EVALUATED'].includes(obs.status);
    } else if (statusFilter === 'CORRECTION_REQUIRED') {
      statusMatch = obs.status === 'CORRECTION_REQUIRED';
    } else if (statusFilter === 'REJECTED') {
      statusMatch = obs.status === 'REJECTED';
    }

    return studentMatch && sectionMatch && statusMatch;
  });

  const uniqueSections = ['ALL', ...Array.from(new Set(observations.map(o => o.section?.name).filter(Boolean)))];

  // Parse AI evaluation report safely (ignore reports that only hold timeTracking/aiAssistance metadata)
  const parsedAiReport = (() => {
    if (!activeObs?.aiEvaluationReport) return null;
    try {
      const parsed = typeof activeObs.aiEvaluationReport === 'string'
        ? JSON.parse(activeObs.aiEvaluationReport)
        : activeObs.aiEvaluationReport;
      if (parsed && (parsed.totalMarks !== undefined && parsed.totalMarks !== null || parsed.criteria)) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
          <FileText className="w-6 h-6 text-indigo-400" />
          Digital Observation Evaluation
        </h2>
        <p className="text-xs md:text-sm text-zinc-400 mt-1">
          Review digital laboratory observations, inspect automated 10-mark AI recommendations, verify execution snapshots, award marks, or request student corrections.
        </p>
      </div>

      {message && (
        <div className={`p-4 rounded-xl border flex items-center justify-between text-sm ${
          message.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
        }`}>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="text-zinc-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#13131c] border border-zinc-800">
          <span className="text-xs text-zinc-400 uppercase font-semibold">Total Submissions</span>
          <div className="text-2xl md:text-3xl font-black text-white mt-1">{stats.totalSubmissions}</div>
          <p className="text-[11px] text-zinc-500 mt-1">Assigned lab experiments</p>
        </div>

        <div className="p-4 rounded-xl bg-[#13131c] border border-amber-500/30 bg-amber-500/5">
          <span className="text-xs text-amber-300 uppercase font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Pending Review
          </span>
          <div className="text-2xl md:text-3xl font-black text-amber-400 mt-1">{stats.pendingCount}</div>
          <p className="text-[11px] text-zinc-500 mt-1">Awaiting your evaluation</p>
        </div>

        <div className="p-4 rounded-xl bg-[#13131c] border border-emerald-500/30 bg-emerald-500/5">
          <span className="text-xs text-emerald-300 uppercase font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Approved / Evaluated
          </span>
          <div className="text-2xl md:text-3xl font-black text-emerald-400 mt-1">{stats.approvedCount}</div>
          <p className="text-[11px] text-zinc-500 mt-1">Academic marks finalized</p>
        </div>

        <div className="p-4 rounded-xl bg-[#13131c] border border-rose-500/30 bg-rose-500/5">
          <span className="text-xs text-rose-300 uppercase font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" /> Correction Required
          </span>
          <div className="text-2xl md:text-3xl font-black text-rose-400 mt-1">{stats.correctionCount}</div>
          <p className="text-[11px] text-zinc-500 mt-1">Returned for student revision</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-1 items-center gap-2 bg-[#13131c] border border-zinc-800 rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by student name, roll number, or experiment..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-xs md:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="text-zinc-500 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          {/* Section Filter */}
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="bg-[#13131c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500"
          >
            {uniqueSections.map(s => (
              <option key={s} value={s}>{s === 'ALL' ? 'All Sections' : `Section: ${s}`}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#13131c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved / Evaluated</option>
            <option value="CORRECTION_REQUIRED">Correction Required</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="rounded-xl bg-[#13131c] border border-zinc-800/80 overflow-hidden shadow-lg">
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm md:text-base font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-400" />
            Submitted Digital Observations ({filtered.length})
          </h3>
          <span className="text-xs font-mono text-zinc-400">
            Total {observations.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs md:text-sm">
            <thead className="bg-[#181824] text-zinc-400 font-mono text-[11px] uppercase tracking-wider border-b border-zinc-800">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Roll Number</th>
                <th className="py-3 px-4">Section</th>
                <th className="py-3 px-4">Experiment</th>
                <th className="py-3 px-4">Time Taken</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">AI Score</th>
                <th className="py-3 px-4">Final Marks</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-zinc-500">Loading student observations...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-zinc-500">No matching student observations found.</td>
                </tr>
              ) : (
                filtered.map((obs) => {
                  const isApproved = obs.status === 'APPROVED' || obs.status === 'EVALUATED';
                  const isCorrection = obs.status === 'CORRECTION_REQUIRED';
                  const isRejected = obs.status === 'REJECTED';
                  const isPending = ['SUBMITTED_FOR_EVALUATION', 'RESUBMITTED', 'SUBMITTED'].includes(obs.status);
                  const isResubmitted = obs.status === 'RESUBMITTED';

                  return (
                    <tr key={obs.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{obs.student?.fullName}</div>
                        <div className="text-[11px] text-zinc-400">{obs.subject?.name}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-indigo-300">
                        {obs.student?.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                          {obs.section?.name || 'CSE'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-zinc-200">Exp {obs.experimentNumber}</div>
                        <div className="text-[11px] text-zinc-400 truncate max-w-[150px]">{obs.experimentName}</div>
                      </td>
                      <td className="py-3 px-4">
                        {obs.timeSpentSeconds > 0 ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 whitespace-nowrap"
                            title={obs.totalElapsedLabel ? `Active task time: ${obs.timeTakenLabel} • Total elapsed wall time: ${obs.totalElapsedLabel}` : `Active task time: ${obs.timeTakenLabel}`}
                          >
                            <Clock className="w-3 h-3 shrink-0" /> {obs.timeTakenLabel}
                          </span>
                        ) : (
                          <span className="text-zinc-500 text-xs italic whitespace-nowrap">Not recorded</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isApproved && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Approved
                          </span>
                        )}
                        {isCorrection && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            <AlertTriangle className="w-3 h-3" /> Correction Req.
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-600/20 text-zinc-400 border border-zinc-700">
                            <XCircle className="w-3 h-3" /> Rejected
                          </span>
                        )}
                        {isPending && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <Clock className="w-3 h-3" /> {isResubmitted ? 'Resubmitted' : 'Pending Review'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {obs.aiRecommendedMarks !== null && obs.aiRecommendedMarks !== undefined ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-violet-300 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">
                            <Sparkles className="w-3 h-3" /> {obs.aiRecommendedMarks} / 10
                          </span>
                        ) : (
                          <span className="text-zinc-500 text-xs italic">N/A</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        {obs.facultyFinalMarks !== null && obs.facultyFinalMarks !== undefined ? (
                          <span className="text-emerald-400">{obs.facultyFinalMarks} / {obs.task?.maxMarks || rubricConfig.totalMarks || 40}</span>
                        ) : obs.marksAwarded !== null && obs.marksAwarded !== undefined ? (
                          <span className="text-emerald-400">{obs.marksAwarded} / {obs.task?.maxMarks || rubricConfig.totalMarks || 40}</span>
                        ) : (
                          <span className="text-zinc-500 text-xs italic">Pending</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => openEvaluationModal(obs)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-medium transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Evaluate & Review</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comprehensive Evaluation & Document Inspection Modal */}
      {activeObs && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 md:p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#12121c] border border-zinc-700 rounded-2xl max-w-5xl w-full p-4 md:p-6 space-y-5 max-h-[95vh] overflow-y-auto my-4 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-mono text-indigo-400 font-bold block">
                  BONAM VENKATACHALAM ENGINEERING COLLEGE, ODALARAVU • CSE DEPARTMENT
                </span>
                <h3 className="text-lg md:text-xl font-bold text-white mt-0.5 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-400" />
                  Digital Laboratory Observation Evaluation
                </h3>
              </div>
              <button
                onClick={() => setActiveObs(null)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student & Experiment Meta Strip */}
            <div className="bg-[#181824] p-3.5 rounded-xl border border-zinc-700/60 text-xs grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <span className="text-zinc-500 block">Student Name:</span>
                <span className="font-semibold text-white">{activeObs.student?.fullName}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Roll Number:</span>
                <span className="font-mono font-bold text-indigo-300">{activeObs.student?.rollNumber}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Class & Section:</span>
                <span className="text-zinc-200">{activeObs.section?.name || 'CSE-A'} • CSE</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Subject / Lab:</span>
                <span className="text-zinc-200">{activeObs.subject?.name}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Experiment:</span>
                <span className="font-mono font-bold text-zinc-100">Exp {activeObs.experimentNumber} - {activeObs.experimentName}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Date of Submission:</span>
                <span className="font-mono text-zinc-200">{activeObs.date || new Date(activeObs.submittedAt).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Started At:</span>
                <span className="font-mono text-zinc-200">
                  {activeObs.startedAt ? new Date(activeObs.startedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Not recorded'}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Time Taken:</span>
                <span className={`font-mono font-bold inline-flex items-center gap-1 ${activeObs.timeSpentSeconds > 0 ? 'text-sky-300' : 'text-zinc-500 italic'}`}>
                  <Clock className="w-3 h-3" /> {activeObs.timeTakenLabel || 'Not recorded'}
                </span>
                {activeObs.totalElapsedLabel && activeObs.totalElapsedSeconds > activeObs.timeSpentSeconds + 5 && (
                  <span className="block text-[10px] font-mono text-zinc-500">Elapsed: {activeObs.totalElapsedLabel}</span>
                )}
              </div>
              <div>
                <span className="text-zinc-500 block">Current Status:</span>
                <span className="font-bold text-indigo-400">{activeObs.status}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Submission History:</span>
                <span className="font-mono text-zinc-200">{activeObs.history?.length || 1} Version(s)</span>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-zinc-800 text-xs font-semibold">
              <button
                onClick={() => setActiveTab('document')}
                className={`px-4 py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
                  activeTab === 'document'
                    ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Observation Form</span>
              </button>

              <button
                onClick={() => setActiveTab('aiReport')}
                className={`px-4 py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
                  activeTab === 'aiReport'
                    ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                <span>AI 10-Mark Evaluation</span>
                {activeObs.aiRecommendedMarks !== null && (
                  <span className="px-1.5 py-0.2 rounded bg-violet-500/20 text-violet-300 font-mono text-[10px]">
                    {activeObs.aiRecommendedMarks}/10
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('history')}
                className={`px-4 py-2.5 border-b-2 flex items-center gap-1.5 transition-colors ${
                  activeTab === 'history'
                    ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>History ({activeObs.history?.length || 0})</span>
              </button>
            </div>

            {/* Tab 1: Observation Document */}
            {activeTab === 'document' && (
              <div className="space-y-4 text-xs md:text-sm">
                {/* Aim */}
                <div>
                  <h4 className="font-bold text-zinc-300 uppercase tracking-wider text-xs mb-1">1. Aim of the Experiment:</h4>
                  <div className="p-3 rounded-lg bg-[#0c0c14] border border-zinc-800 text-zinc-200">
                    {activeObs.aim || 'N/A'}
                  </div>
                </div>

                {/* Algorithm */}
                <div>
                  <h4 className="font-bold text-zinc-300 uppercase tracking-wider text-xs mb-1">2. Algorithm / Logic:</h4>
                  <div className="p-3 rounded-lg bg-[#0c0c14] border border-zinc-800 text-zinc-200 font-mono whitespace-pre-wrap text-xs">
                    {activeObs.algorithm || 'N/A'}
                  </div>
                </div>

                {/* Program Source Code */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-zinc-300 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-indigo-400" />
                      3. Program Source Code:
                    </h4>

                    {/* Modification Warning or Snapshot Switcher */}
                    {activeObs.hasManualModifications ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-amber-400 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded">
                          ⚠️ Student modified code after execution
                        </span>
                        <button
                          type="button"
                          onClick={() => setViewCodeSnapshot(!viewCodeSnapshot)}
                          className="text-[11px] text-indigo-400 hover:underline font-mono"
                        >
                          {viewCodeSnapshot ? 'View Submitted Code' : 'View Execution Snapshot'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Matches Executed Snapshot
                      </span>
                    )}
                  </div>

                  <pre className="p-3.5 rounded-lg bg-[#09090d] border border-zinc-800 text-emerald-400 font-mono text-xs overflow-x-auto whitespace-pre-wrap max-h-64 overflow-y-auto">
                    {viewCodeSnapshot ? activeObs.executedCodeSnapshot : activeObs.programCode}
                  </pre>
                </div>

                {/* Execution Output */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-zinc-300 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <Terminal className="w-4 h-4 text-emerald-400" />
                      4. Compiler Execution Output:
                    </h4>
                    <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Status: Successful (Exit Code: 0)
                    </span>
                  </div>
                  <pre className="p-3.5 rounded-lg bg-[#09090d] border border-zinc-800 text-zinc-200 font-mono text-xs overflow-x-auto whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {activeObs.executionOutput}
                  </pre>
                </div>

                {/* Result & Remarks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <h4 className="font-bold text-zinc-300 uppercase tracking-wider text-xs mb-1">5. Result:</h4>
                    <div className="p-3 rounded-lg bg-[#0c0c14] border border-zinc-800 text-zinc-200">
                      {activeObs.result || 'Executed successfully and verified.'}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-zinc-300 uppercase tracking-wider text-xs mb-1">6. Student Remarks:</h4>
                    <div className="p-3 rounded-lg bg-[#0c0c14] border border-zinc-800 text-zinc-300 italic">
                      {activeObs.studentRemarks || 'No additional remarks provided.'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: AI 10-Mark Evaluation Card */}
            {activeTab === 'aiReport' && (
              <div className="space-y-4">
                {parsedAiReport ? (
                  <div className="p-5 rounded-xl bg-gradient-to-br from-violet-950/40 via-zinc-900 to-indigo-950/30 border border-violet-500/30 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-violet-500/20 pb-3">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-violet-400" />
                        <h4 className="text-sm font-bold text-white">Automated AI 10-Mark Evaluation Breakdown</h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-400">Recommended Score:</span>
                        <span className="text-xl font-black text-violet-300 font-mono px-3 py-1 rounded-lg bg-violet-500/20 border border-violet-500/30">
                          {parsedAiReport.totalMarks || activeObs.aiRecommendedMarks} / 10
                        </span>
                      </div>
                    </div>

                    {/* Criteria Breakdown Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {parsedAiReport.criteria && Object.entries(parsedAiReport.criteria).map(([key, val]) => (
                        <div key={key} className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800 flex items-center justify-between">
                          <div>
                            <span className="text-xs font-semibold text-zinc-200 capitalize">
                              {key.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                            <div className="text-[11px] text-zinc-400 mt-0.5">{val.notes}</div>
                          </div>
                          <div className="text-sm font-mono font-bold text-violet-300 px-2 py-1 rounded bg-violet-500/10 ml-3">
                            {val.score} / {val.max}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Verification and Suggestions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800">
                        <span className="text-xs font-bold text-zinc-300 uppercase block mb-1">Execution Verification:</span>
                        <div className="text-xs text-zinc-400 space-y-1 font-mono">
                          <div>Compilation: <span className="text-emerald-400">{parsedAiReport.compilationStatus || 'Passed'}</span></div>
                          <div>Test Cases: <span className="text-emerald-400">{parsedAiReport.testCasesPassed ? 'All Passed' : 'Manual verification recommended'}</span></div>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800">
                        <span className="text-xs font-bold text-zinc-300 uppercase block mb-1">Identified Feedback & Suggestions:</span>
                        <ul className="text-xs text-zinc-400 list-disc list-inside space-y-0.5">
                          {parsedAiReport.suggestions && parsedAiReport.suggestions.length > 0 ? (
                            parsedAiReport.suggestions.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))
                          ) : (
                            <li>Observation is well structured and follows required laboratory standards.</li>
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="text-right pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          const aiRaw = Number(parsedAiReport.totalMarks ?? activeObs.aiRecommendedMarks ?? 0);
                          const scaledTotal = round2((aiRaw / 10) * effectiveRubric.totalMarks);
                          setRubricScores(distributeTotalAcrossCategories(scaledTotal, effectiveRubric.categories));
                          setEvalMarks(String(scaledTotal));
                          setActiveTab('document');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs shadow-md transition-all cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Apply AI Recommended Marks ({round2((Number(parsedAiReport.totalMarks ?? activeObs.aiRecommendedMarks ?? 0) / 10) * effectiveRubric.totalMarks)}/{effectiveRubric.totalMarks})</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center text-zinc-500 bg-[#0c0c14] rounded-xl border border-zinc-800">
                    No detailed AI evaluation report available for this submission.
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: History */}
            {activeTab === 'history' && (
              <div className="space-y-3">
                {activeObs.history && activeObs.history.length > 0 ? (
                  activeObs.history.map((h, idx) => (
                    <div key={h.id || idx} className="p-3.5 rounded-xl bg-[#0c0c14] border border-zinc-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white font-mono">
                          Revision #{h.version} • Action: {h.action}
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {new Date(h.submittedAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 grid grid-cols-2 gap-2">
                        <div>Status: <span className="text-indigo-400 font-semibold">{h.status}</span></div>
                        <div>Faculty Marks: <span className="text-emerald-400 font-bold">{h.facultyFinalMarks ?? 'Pending'}/{effectiveRubric.totalMarks}</span></div>
                      </div>
                      {h.facultyRemarks && (
                        <div className="text-xs p-2 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                          <span className="text-zinc-500 block text-[10px] uppercase font-bold">Faculty Remarks:</span>
                          {h.facultyRemarks}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-zinc-500 bg-[#0c0c14] rounded-xl border border-zinc-800 text-xs">
                    This is the initial submission (Version 1). No revision history yet.
                  </div>
                )}
              </div>
            )}

            {/* Faculty Evaluation Control & Action Panel with Dynamic 4-Category Rubric */}
            <div className="p-4 md:p-5 rounded-xl bg-[#181824] border border-indigo-500/30 space-y-4">
              {/* AI ASSISTANCE DISCLOSURE PANEL */}
              {(() => {
                const rep = activeObs?.aiEvaluationReport ? (typeof activeObs.aiEvaluationReport === 'string' ? (() => { try { return JSON.parse(activeObs.aiEvaluationReport); } catch { return null; } })() : activeObs.aiEvaluationReport) : null;
                const aiAssistance = rep?.aiAssistance || activeObs?.aiAssistance;
                const hasAi = Boolean(aiAssistance?.used);

                return (
                  <div className={`p-4 rounded-xl border transition-all ${
                    hasAi 
                      ? 'bg-amber-950/20 border-amber-500/40 text-amber-200' 
                      : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                  }`}>
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Bot className={`w-4 h-4 ${hasAi ? 'text-amber-400' : 'text-emerald-400'}`} />
                        <h5 className="font-bold text-xs uppercase tracking-wider text-white">
                          AI Assistance Disclosure & Academic Integrity Log
                        </h5>
                      </div>
                      <span className={`text-[11px] font-mono font-bold px-3 py-0.5 rounded-full border ${
                        hasAi 
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse' 
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}>
                        AI Assistance Used: {hasAi ? 'YES' : 'NO (Independently Authored)'}
                      </span>
                    </div>

                    {hasAi ? (
                      <div className="space-y-1.5 text-xs text-zinc-300 font-mono pt-2 border-t border-amber-500/20 bg-black/30 p-3 rounded-lg">
                        <div className="flex items-center gap-2">
                          <span className="text-zinc-500 w-32 shrink-0">Feature Used:</span>
                          <span className="font-bold text-amber-300 px-2 py-0.5 bg-amber-500/10 rounded border border-amber-500/30">
                            {aiAssistance.feature || 'Code Assistant'}
                          </span>
                        </div>
                        {aiAssistance.issue && (
                          <div className="flex items-start gap-2">
                            <span className="text-zinc-500 w-32 shrink-0">Issue Addressed:</span>
                            <span className="text-zinc-200">{aiAssistance.issue}</span>
                          </div>
                        )}
                        {aiAssistance.suggestion && (
                          <div className="flex items-start gap-2">
                            <span className="text-zinc-500 w-32 shrink-0">Applied Suggestion:</span>
                            <span className="text-emerald-300">{aiAssistance.suggestion}</span>
                          </div>
                        )}
                        {aiAssistance.timestamp && (
                          <div className="flex items-center gap-2">
                            <span className="text-zinc-500 w-32 shrink-0">Recorded At:</span>
                            <span className="text-zinc-400">{new Date(aiAssistance.timestamp).toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Student independently authored, compiled, and verified this observation without applying automated AI code corrections or optimizations.
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 className="font-bold text-white text-sm flex items-center gap-2">
                    <Award className="w-4 h-4 text-indigo-400" />
                    Academic Grading & Faculty Verification (Institutional 4-Category Rubric)
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    HOD-Configured 4 assessment categories. Allocate marks for each category individually or adjust total.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const fullScores = {};
                      effectiveRubric.categories.forEach(c => {
                        fullScores[c.id] = c.maxMarks;
                      });
                      setRubricScores(fullScores);
                      setEvalMarks(String(effectiveRubric.totalMarks));
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer"
                  >
                    <span>💯 {effectiveRubric.totalMarks}/{effectiveRubric.totalMarks} Full Marks</span>
                  </button>
                </div>
              </div>

              {/* Rubric Breakdown Grid (Scaled to Task Max Marks) */}
              <div className="p-3.5 rounded-xl bg-[#10101a] border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300 block">
                    Institutional 4-Category Rubric Breakdown
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    Total Max: {effectiveRubric.totalMarks} Marks
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {effectiveRubric.categories.map((cat, idx) => (
                    <div key={cat.id || idx} className="p-2.5 rounded-lg bg-[#151522] border border-zinc-700/80">
                      <label className="block text-[10px] font-bold text-zinc-300 uppercase mb-1 truncate" title={cat.name}>
                        {idx + 1}. {cat.name}
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max={cat.maxMarks}
                          step="any"
                          value={rubricScores[cat.id] ?? 0}
                          onChange={(e) => updateRubricScore(cat.id, e.target.value)}
                          className="w-full bg-[#0c0c14] border border-zinc-700 rounded px-2 py-1 text-sm text-center font-mono font-bold text-white focus:outline-none focus:border-indigo-500"
                        />
                        <span className="text-xs text-zinc-500 font-mono font-bold">/{cat.maxMarks}</span>
                      </div>
                    </div>
                  ))}

                  {/* Total Marks */}
                  <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/40 shadow-inner col-span-2 sm:col-span-1">
                    <label className="block text-[10px] font-bold text-indigo-300 uppercase mb-1">
                      Total Awarded *
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max={effectiveRubric.totalMarks}
                        step="any"
                        placeholder={String(effectiveRubric.totalMarks)}
                        value={evalMarks}
                        onChange={(e) => handleTotalMarksChange(e.target.value)}
                        className="w-full bg-[#0c0c14] border border-indigo-500/60 rounded px-2 py-1 text-sm text-center font-mono font-extrabold text-emerald-400 focus:outline-none focus:border-indigo-400"
                      />
                      <span className="text-xs text-indigo-300 font-mono font-bold">/{effectiveRubric.totalMarks}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Faculty Remarks & Verification */}
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1.5 uppercase">
                  Faculty Institutional Remarks & Verification Feedback *
                </label>
                <textarea
                  rows="2"
                  placeholder="e.g. Program logic and execution verified. Accurate test results."
                  value={evalFeedback}
                  onChange={(e) => setEvalFeedback(e.target.value)}
                  className="w-full bg-[#12121c] border border-zinc-700 rounded-lg px-3 py-2 text-xs md:text-sm text-zinc-100 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              {/* Quick Feedback Suggestions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-zinc-500 font-semibold mr-1">Quick Remarks:</span>
                {[
                  'Excellent logic and accurate output.',
                  'Well explained algorithm and correct execution.',
                  'Please provide a more detailed step-by-step algorithm.',
                  'Logic needs correction; check edge cases.'
                ].map((txt) => (
                  <button
                    key={txt}
                    type="button"
                    onClick={() => setEvalFeedback(txt)}
                    className="text-[11px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 transition-colors"
                  >
                    {txt}
                  </button>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 font-semibold transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download / Print Observation</span>
                </button>

                <div className="flex items-center gap-2">
                  {/* Correction Required */}
                  <button
                    type="button"
                    disabled={submittingEval}
                    onClick={() => handleEvaluate('CORRECTION_REQUIRED')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-colors"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>Request Correction</span>
                  </button>

                  {/* Reject */}
                  <button
                    type="button"
                    disabled={submittingEval}
                    onClick={() => handleEvaluate('REJECTED')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>

                  {/* Approve */}
                  <button
                    type="button"
                    disabled={submittingEval}
                    onClick={() => handleEvaluate('APPROVED')}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{submittingEval ? 'Saving...' : 'Approve & Finalize Marks'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
