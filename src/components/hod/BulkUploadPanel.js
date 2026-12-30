'use client';

import { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, CheckCircle2, AlertCircle, FileSpreadsheet, RefreshCw, X } from 'lucide-react';

const TEMPLATES = {
  class: {
    filename: 'class_registration_template.xlsx',
    title: 'Class & Labs Bulk Upload',
    accent: 'violet',
    headers: ['Department', 'Academic Year', 'Year of Study', 'Semester', 'Section', 'Capacity', 'Labs'],
    sampleRows: [
      ['CSE', '2025-2026', 'II', 'IV Semester (2-2)', 'A', 60, 'Java Programming Lab, Python Programming Lab, DBMS Lab'],
      ['CSE', '2025-2026', 'II', 'IV Semester (2-2)', 'B', 60, 'Java Programming Lab, Data Structures Lab'],
    ],
    note: 'List multiple labs for a section separated by commas in the "Labs" column.',
  },
  faculty: {
    filename: 'faculty_registration_template.xlsx',
    title: 'Faculty & Allocations Bulk Upload',
    accent: 'indigo',
    headers: ['Faculty ID', 'Faculty Full Name', 'Password', 'Department', 'Email', 'Section', 'Lab', 'Subject'],
    sampleRows: [
      ['FAC-CSE-101', 'Prof. S. R. Sharma', '9876543210', 'CSE', 'fac101@bvcgroup.in', 'II-CSE-A', 'Java Programming Lab', 'Java Programming Lab'],
      ['FAC-CSE-101', 'Prof. S. R. Sharma', '9876543210', 'CSE', 'fac101@bvcgroup.in', 'II-CSE-B', 'Java Programming Lab', 'Java Programming Lab'],
    ],
    note: 'Password must be exactly 10 numeric digits. Repeat the same Faculty ID across rows to assign multiple sections/labs.',
  },
  student: {
    filename: 'student_registration_template.xlsx',
    title: 'Student Bulk Upload',
    accent: 'emerald',
    headers: ['Register Number', 'Student Full Name', 'Password', 'Email', 'Department', 'Academic Year', 'Semester', 'Section'],
    sampleRows: [
      ['24221A0501', 'A. Surya Teja', '1234567890', '24221a0501@bvcgroup.in', 'CSE', '2025-2026', 'IV Semester (2-2)', 'II-CSE-A'],
      ['24221A0502', 'K. Sai Kiran', '1234567891', '24221a0502@bvcgroup.in', 'CSE', '2025-2026', 'IV Semester (2-2)', 'II-CSE-A'],
    ],
    note: 'Works with our 8-column template OR any simple college Excel sheet (e.g. Register Number + Student Name). If Section or Password is missing in Excel, the defaults below are used automatically.',
  },
};

const HEADER_KEYWORDS = [
  'register', 'reg no', 'reg. no', 'regno', 'redg', 'roll', 'hall ticket', 'ht no',
  'student', 'faculty', 'name', 'section', 'department', 'branch', 'semester', 'email', 'employee',
];

function parseSmartSheet(ws) {
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  if (!matrix.length) return [];

  // Detect the real header row (handles college title/banner rows above the table)
  let headerRowIdx = 0;
  let bestScore = -1;
  const scanLimit = Math.min(matrix.length, 15);
  for (let i = 0; i < scanLimit; i++) {
    const cells = (matrix[i] || []).map(c => String(c || '').trim().toLowerCase()).filter(Boolean);
    if (cells.length < 2) continue;
    const score = cells.reduce(
      (acc, cell) => acc + (HEADER_KEYWORDS.some(kw => cell.includes(kw)) ? 1 : 0),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  const rawHeaders = (matrix[headerRowIdx] || []).map((h, idx) => {
    const clean = String(h || '').trim();
    return clean || `Column_${idx + 1}`;
  });

  const rows = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const hasAnyValue = line.some(cell => String(cell ?? '').trim() !== '');
    if (!hasAnyValue) continue;
    const obj = {};
    rawHeaders.forEach((h, cIdx) => {
      obj[h] = String(line[cIdx] ?? '').trim();
    });
    rows.push(obj);
  }
  return rows;
}

export default function BulkUploadPanel({ type, onImported }) {
  const cfg = TEMPLATES[type];
  const fileRef = useRef(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  // Student-only defaults for simplified college spreadsheets
  const [sections, setSections] = useState([]);
  const [defaultSectionId, setDefaultSectionId] = useState('');
  const [defaultPassword, setDefaultPassword] = useState('');

  useEffect(() => {
    if (type !== 'student') return;
    fetch('/api/hod/sections?activeOnly=true', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (d?.success && Array.isArray(d.sections)) {
          setSections(d.sections);
          if (d.sections.length === 1) setDefaultSectionId(d.sections[0].id);
        }
      })
      .catch(() => {});
  }, [type]);

  const handleDownloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([cfg.headers, ...cfg.sampleRows]);
    ws['!cols'] = cfg.headers.map(h => ({ wch: Math.max(18, h.length + 4) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, type.toUpperCase());
    XLSX.writeFile(wb, cfg.filename);
  };

  const handleDownloadCredentials = () => {
    const okRows = (report?.results || []).filter(r => r.ok && r.password);
    if (!okRows.length) return;
    const ws = XLSX.utils.aoa_to_sheet([
      ['Register Number', 'Student Name', 'Email', 'Section', 'Initial Password'],
      ...okRows.map(r => [r.key, r.name || '', r.email || '', r.section || '', r.password]),
    ]);
    ws['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 28 }, { wch: 14 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'CREDENTIALS');
    XLSX.writeFile(wb, 'registered_student_credentials.xlsx');
  };

  const handleFileChange = async (e) => {
    setError(null);
    setReport(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setError('The uploaded spreadsheet contains no sheets.');
        setParsedRows([]);
        return;
      }
      const rows = parseSmartSheet(wb.Sheets[firstSheet]);
      if (!rows.length) {
        setError('The uploaded file contains no data rows. Please check the sheet headers and try again.');
        setParsedRows([]);
        return;
      }
      setParsedRows(rows);
    } catch {
      setError('Could not read file. Please upload a valid .xlsx, .xls, or .csv file.');
      setParsedRows([]);
    }
  };

  const handleClear = () => {
    setParsedRows([]);
    setFileName('');
    setReport(null);
    setError(null);
    setProgressText('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleImport = async () => {
    if (!parsedRows.length || importing) return;
    if (type === 'student' && defaultPassword.trim() && defaultPassword.trim().length < 6) {
      setError('Default password must be at least 6 characters (or leave blank to auto-generate).');
      return;
    }

    setImporting(true);
    setError(null);
    setReport(null);

    const CHUNK_SIZE = 20;
    const allResults = [];
    const totals = { total: 0, succeeded: 0, duplicates: 0, invalid: 0, failed: 0 };

    try {
      const totalBatches = Math.ceil(parsedRows.length / CHUNK_SIZE);
      for (let start = 0; start < parsedRows.length; start += CHUNK_SIZE) {
        const batchNum = Math.floor(start / CHUNK_SIZE) + 1;
        setProgressText(`Batch ${batchNum}/${totalBatches}`);
        const chunk = parsedRows.slice(start, start + CHUNK_SIZE);
        const res = await fetch('/api/hod/registration/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type,
            rows: chunk,
            rowOffset: start,
            ...(type === 'student'
              ? { defaultSectionId, defaultPassword: defaultPassword.trim() }
              : {}),
          }),
        });

        const rawText = await res.text();
        let data = null;
        try {
          data = rawText ? JSON.parse(rawText) : null;
        } catch {
          setError(`Server returned HTTP ${res.status} (non-JSON response). Please check server logs or try a smaller batch.`);
          return;
        }

        if (!res.ok || !data?.success) {
          setError(data?.error || `Bulk import failed (HTTP ${res.status}).`);
          return;
        }

        const s = data.summary || {};
        totals.total += s.total || chunk.length;
        totals.succeeded += s.succeeded || 0;
        totals.duplicates += s.duplicates || 0;
        totals.invalid += s.invalid || 0;
        totals.failed += s.failed || 0;
        if (Array.isArray(data.results)) allResults.push(...data.results);
      }

      setReport({
        success: true,
        summary: totals,
        results: allResults,
        message: `Bulk import complete: ${totals.succeeded} registered, ${totals.duplicates} duplicate, ${totals.invalid} invalid, ${totals.failed} failed.`,
      });
      if (onImported) onImported();
    } catch (err) {
      setError(`Bulk import request failed: ${err?.message || 'Connection interrupted.'}`);
    } finally {
      setImporting(false);
      setProgressText('');
    }
  };

  const previewHeaders = parsedRows.length > 0 ? Object.keys(parsedRows[0]) : cfg.headers;
  const hasCredentialsExport = type === 'student' && (report?.results || []).some(r => r.ok && r.password);

  return (
    <div className="rounded-2xl bg-[#13131c] border border-zinc-800/80 p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            {cfg.title}
          </h3>
          <p className="text-xs text-zinc-400 mt-1">{cfg.note}</p>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-white cursor-pointer"
        >
          <Download className="w-4 h-4 text-emerald-400" />
          Download Excel Template
        </button>
      </div>

      {/* Student Defaults for Simplified Excel Sheets */}
      {type === 'student' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-zinc-950/70 border border-zinc-800">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
              Default Section (used when Excel has no Section column)
            </label>
            <select
              value={defaultSectionId}
              onChange={(e) => setDefaultSectionId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="">Use Section column from Excel...</option>
              {sections.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.academicYear} ({s.semester})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
              Default Password (optional — used when blank in Excel)
            </label>
            <input
              type="text"
              value={defaultPassword}
              onChange={(e) => setDefaultPassword(e.target.value)}
              placeholder="Min 6 chars, or blank to auto-generate PINs"
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      )}

      {/* Required Columns Preview */}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Accepted Template Columns</p>
        <div className="flex flex-wrap gap-1.5">
          {cfg.headers.map(h => (
            <span key={h} className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-200">
              {h}
            </span>
          ))}
        </div>
      </div>

      {/* File Upload Dropzone */}
      <div className="rounded-2xl border-2 border-dashed border-zinc-700 bg-zinc-950/60 p-6 text-center space-y-3">
        <Upload className="w-8 h-8 mx-auto text-zinc-400" />
        <div>
          <p className="text-sm font-semibold text-white">
            {fileName ? `Selected: ${fileName} (${parsedRows.length} rows detected)` : 'Upload filled Excel or CSV template'}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Supports .xlsx, .xls, and .csv (up to 500 rows per upload • auto-detects header row)</p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
          >
            Choose File
          </button>
          {fileName && (
            <button
              type="button"
              onClick={handleClear}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-700/50 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Preview Table */}
      {parsedRows.length > 0 && !report && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
              Decoded Preview ({Math.min(parsedRows.length, 10)} of {parsedRows.length} rows)
            </h4>
            <button
              type="button"
              disabled={importing}
              onClick={handleImport}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {importing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {importing ? `Registering... ${progressText}` : `Register All ${parsedRows.length} Row(s)`}
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-zinc-800">
                <tr>
                  {previewHeaders.map(h => (
                    <th key={h} className="px-3 py-2 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {parsedRows.slice(0, 10).map((row, idx) => (
                  <tr key={idx} className="hover:bg-zinc-900/40">
                    {previewHeaders.map(h => (
                      <td key={h} className="px-3 py-2 text-zinc-200 whitespace-nowrap font-mono text-[11px]">
                        {h.toLowerCase().includes('password') && row[h] ? '••••••••••' : String(row[h] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Import Report */}
      {report && (
        <div className="space-y-3">
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>{report.message}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="text-emerald-300">Registered: {report.summary.succeeded}</span>
              <span className="text-amber-300">Duplicate: {report.summary.duplicates || 0}</span>
              <span className="text-orange-300">Invalid: {report.summary.invalid || 0}</span>
              <span className="text-rose-300">Failed: {report.summary.failed || 0}</span>
              {hasCredentialsExport && (
                <button
                  type="button"
                  onClick={handleDownloadCredentials}
                  className="px-3 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Credentials (.xlsx)
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-zinc-800 divide-y divide-zinc-800/60 text-xs">
            {(report.results || []).map((r, idx) => (
              <div key={idx} className="px-3.5 py-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-zinc-500">Row {r.row}</span>
                  <span className="font-bold text-white truncate">{r.key}</span>
                  <span className={r.ok ? 'text-emerald-300' : 'text-rose-300'}>{r.message}</span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                  r.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                }`}>
                  {r.ok ? 'OK' : r.status || 'FAILED'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
