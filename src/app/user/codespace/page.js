'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Editor from '@monaco-editor/react';
import {
  FilePlus,
  FolderPlus,
  Folder,
  FolderOpen,
  FileCode2,
  ChevronRight,
  ChevronDown,
  Trash2,
  Edit2,
  Play,
  Info,
  X,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eraser,
  Save,
  Check,
  Send,
  ClipboardList,
} from 'lucide-react';
import { extractInteractivePrompts, reconstructTerminalSession } from '@/lib/compiler/terminalInteractive';

const DEFAULT_LANGUAGES = [
  { id: 'python', name: 'Python', ext: 'py', starter: '# Write your Python code here\nprint("Hello, World!")\n' },
  { id: 'c', name: 'C', ext: 'c', starter: '#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}\n' },
  { id: 'cpp', name: 'C++', ext: 'cpp', starter: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}\n' },
  { id: 'java', name: 'Java', ext: 'java', starter: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n' },
  { id: 'javascript', name: 'JavaScript', ext: 'js', starter: '// Write your JavaScript code here\nconsole.log("Hello, World!");\n' },
  { id: 'typescript', name: 'TypeScript', ext: 'ts', starter: '// Write your TypeScript code here\nconsole.log("Hello, World!");\n' },
  { id: 'go', name: 'Go', ext: 'go', starter: 'package main\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, World!")\n}\n' },
  { id: 'rust', name: 'Rust', ext: 'rs', starter: 'fn main() {\n    println!("Hello, World!");\n}\n' },
];

const DEFAULT_SERVERS = [
  { id: 'default', name: 'Default Server' },
  { id: 'local', name: 'Host Native Sandbox' },
  { id: 'onlinecompiler', name: 'OnlineCompiler.io' },
  { id: 'jdoodle', name: 'JDoodle' },
  { id: 'codapi', name: 'Codapi' },
  { id: 'ce_judge', name: 'Judge0 CE' },
];

function inferLanguageFromFile(fileName) {
  const ext = (fileName || '').split('.').pop()?.toLowerCase();
  const map = { py: 'python', c: 'c', cpp: 'cpp', cc: 'cpp', java: 'java', js: 'javascript', ts: 'typescript', go: 'go', rs: 'rust' };
  return map[ext] || null;
}

function detectInputPrompts(code, language) {
  if (!code || typeof code !== 'string') return [];
  const lang = (language || '').toLowerCase();
  const uncommented = lang === 'python'
    ? code.replace(/#[^\n]*/g, '')
    : code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const extracted = extractInteractivePrompts(uncommented, lang);
  if (extracted.length > 0) return extracted;
  const needsStdin =
    (lang === 'python' && /\binput\s*\(/.test(uncommented)) ||
    (lang === 'c' && /\b(scanf|getchar|fgets|gets)\s*\(/.test(uncommented)) ||
    (lang === 'cpp' && (/\bcin\s*>>/.test(uncommented) || /\bgetline\s*\(\s*cin/.test(uncommented) || /\bscanf\s*\(/.test(uncommented))) ||
    (lang === 'java' && /\b(Scanner|BufferedReader|nextInt|nextDouble|nextLine|nextFloat|nextLong|readLine)\b/.test(uncommented)) ||
    (lang === 'go' && /\bfmt\.Scan/.test(uncommented)) ||
    (lang === 'rust' && /\bread_line\s*\(/.test(uncommented)) ||
    ((lang === 'javascript' || lang === 'typescript') && /\b(readline|readFileSync\s*\(\s*0|prompt\s*\()/.test(uncommented));
  return needsStdin ? ['Enter input value(s): '] : [];
}

function extractErrorLocation(stderr) {
  if (!stderr) return null;
  const lineCol = stderr.match(/(?:line\s+(\d+)|:(\d+):(\d+)|Line\s+(\d+))/i);
  if (!lineCol) return null;
  const line = lineCol[1] || lineCol[2] || lineCol[4];
  const col = lineCol[3];
  return col ? `Line ${line}, Column ${col}` : `Line ${line}`;
}

const INITIAL_TREE = [
  {
    id: 'folder-main',
    name: 'workspace',
    type: 'folder',
    isOpen: true,
    children: [
      { id: 'file-main-py', name: 'main.py', type: 'file', language: 'python', code: '' },
    ],
  },
];

function findFileById(nodes, id) {
  for (const node of nodes) {
    if (node.type === 'file' && node.id === id) return node;
    if (node.type === 'folder' && node.children) {
      const found = findFileById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

function findFirstFile(nodes) {
  for (const node of nodes) {
    if (node.type === 'file') return node;
    if (node.type === 'folder' && node.children) {
      const found = findFirstFile(node.children);
      if (found) return found;
    }
  }
  return null;
}

function updateFileInTree(nodes, id, updater) {
  return nodes.map(node => {
    if (node.id === id) return updater(node);
    if (node.type === 'folder' && node.children) {
      return { ...node, children: updateFileInTree(node.children, id, updater) };
    }
    return node;
  });
}

function deleteNodeInTree(nodes, id) {
  return nodes
    .filter(node => node.id !== id)
    .map(node => (node.type === 'folder' && node.children ? { ...node, children: deleteNodeInTree(node.children, id) } : node));
}

function folderExistsInTree(nodes, folderId) {
  if (!folderId) return false;
  for (const node of nodes) {
    if (node.type === 'folder' && node.id === folderId) return true;
    if (node.type === 'folder' && node.children && folderExistsInTree(node.children, folderId)) return true;
  }
  return false;
}

function findFirstFolder(nodes) {
  for (const node of nodes) {
    if (node.type === 'folder') return node;
  }
  return null;
}

function addNodeToFolder(nodes, folderId, newNode) {
  if (!folderId || !folderExistsInTree(nodes, folderId)) {
    return [...nodes, newNode];
  }
  return nodes.map(node => {
    if (node.type === 'folder' && node.id === folderId) {
      return { ...node, isOpen: true, children: [...(node.children || []), newNode] };
    }
    if (node.type === 'folder' && node.children) {
      return { ...node, children: addNodeToFolder(node.children, folderId, newNode) };
    }
    return node;
  });
}

function CodeSpaceInner() {
  const searchParams = useSearchParams();
  const taskId = searchParams?.get('taskId') || '';

  const [fileSystem, setFileSystem] = useState(INITIAL_TREE);
  const [activeFileId, setActiveFileId] = useState('file-main-py');
  const [selectedFolderId, setSelectedFolderId] = useState('folder-main');

  const [servers, setServers] = useState(DEFAULT_SERVERS);
  const [languages, setLanguages] = useState(DEFAULT_LANGUAGES);
  const [selectedServer, setSelectedServer] = useState('default');
  const [selectedLanguage, setSelectedLanguage] = useState('python');

  const [creatingType, setCreatingType] = useState(null);
  const [newItemName, setNewItemName] = useState('');
  const [explorerError, setExplorerError] = useState(null);
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const [taskInfo, setTaskInfo] = useState(null);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [obsForm, setObsForm] = useState({ aim: '', algorithm: '', result: '' });
  const [obsSubmitting, setObsSubmitting] = useState(false);
  const [obsFeedback, setObsFeedback] = useState(null);
  const [lastSuccessfulRun, setLastSuccessfulRun] = useState(null);

  const [stdinText, setStdinText] = useState('');
  const [terminalLines, setTerminalLines] = useState([]);
  const [execState, setExecState] = useState(null);
  const [obsSavedMsg, setObsSavedMsg] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [lastExecMeta, setLastExecMeta] = useState(null);
  const [interactiveSession, setInteractiveSession] = useState(null);
  const [interactiveValue, setInteractiveValue] = useState('');
  const [stdinHint, setStdinHint] = useState(null);

  const saveTimerRef = useRef(null);
  const terminalEndRef = useRef(null);
  const stdinBoxRef = useRef(null);
  const interactiveInputRef = useRef(null);
  const elapsedSecondsRef = useRef(0);
  const taskStartedAtRef = useRef(null);
  const activeFile = findFileById(fileSystem, activeFileId);
  const code = activeFile?.code ?? '';

  useEffect(() => {
    fetch('/api/codespace/config')
      .then(r => r.json())
      .then(data => {
        if (data?.success) {
          if (Array.isArray(data.servers) && data.servers.length > 0) {
            setServers(data.servers.map(s => ({ id: s.id, name: s.name })));
            const def = data.servers.find(s => s.isDefault) || data.servers[0];
            if (def) setSelectedServer(def.id);
          }
          if (Array.isArray(data.languages) && data.languages.length > 0) {
            setLanguages(
              data.languages.map(l => ({
                id: l.id,
                name: l.name,
                ext: DEFAULT_LANGUAGES.find(d => d.id === l.id)?.ext || 'txt',
                starter: l.defaultCode || DEFAULT_LANGUAGES.find(d => d.id === l.id)?.starter || '',
              }))
            );
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : null;
    const localKey = `codex-simple-ws-${userId || 'guest'}`;

    const applyWorkspace = (raw) => {
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed?.fileSystem) && parsed.fileSystem.length > 0) {
          setFileSystem(parsed.fileSystem);
          const targetId = parsed.activeFileId && findFileById(parsed.fileSystem, parsed.activeFileId)
            ? parsed.activeFileId
            : findFirstFile(parsed.fileSystem)?.id;
          if (targetId) {
            setActiveFileId(targetId);
            const f = findFileById(parsed.fileSystem, targetId);
            if (f?.language) setSelectedLanguage(f.language);
          }
          const firstFolder = findFirstFolder(parsed.fileSystem);
          setSelectedFolderId(firstFolder ? firstFolder.id : null);
          return true;
        }
      } catch {}
      return false;
    };

    try {
      const cached = localStorage.getItem(localKey);
      if (cached) applyWorkspace(cached);
    } catch {}

    if (userId) {
      fetch(`/api/workspace?userId=${encodeURIComponent(userId)}`)
        .then(r => r.json())
        .then(data => {
          if (data?.success && data.workspaceData) {
            applyWorkspace(data.workspaceData);
          }
        })
        .catch(() => {});
    }
  }, []);

  const loadTaskDetails = async (targetTaskId) => {
    if (!targetTaskId) {
      setTaskInfo(null);
      return;
    }
    try {
      const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : '';
      const r = await fetch(`/api/student/tasks?studentId=${encodeURIComponent(userId || '')}`, { cache: 'no-store' });
      const data = await r.json();
      if (data?.success && Array.isArray(data.tasks)) {
        const found = data.tasks.find(t => t.id === targetTaskId);
        if (found) {
          setTaskInfo(found);
          setObsForm({
            aim: found.observation?.aim || found.aim || '',
            algorithm: found.observation?.algorithm || '',
            result: found.observation?.result || '',
          });
          if (found.observation?.programCode && found.observation?.executionOutput) {
            setLastSuccessfulRun({
              code: found.observation.programCode,
              output: found.observation.executionOutput,
              language: (found.language || 'c').toLowerCase(),
              exitCode: 0,
            });
          }
          try {
            const rawReport = found.observation?.aiEvaluationReport;
            const parsedReport = typeof rawReport === 'string' ? JSON.parse(rawReport) : rawReport;
            const serverTracking = parsedReport?.timeTracking;
            if (serverTracking && typeof serverTracking === 'object') {
              const serverActive = Math.max(0, Math.round(Number(serverTracking.activeSeconds) || 0));
              const nextActive = Math.max(elapsedSecondsRef.current, serverActive);
              const localStartMs = taskStartedAtRef.current ? Date.parse(taskStartedAtRef.current) : Infinity;
              const serverStartMs = serverTracking.startedAt ? Date.parse(serverTracking.startedAt) : Infinity;
              const nextStartedAt = Number.isFinite(serverStartMs) && serverStartMs < localStartMs
                ? serverTracking.startedAt
                : (taskStartedAtRef.current || serverTracking.startedAt || new Date().toISOString());
              elapsedSecondsRef.current = nextActive;
              taskStartedAtRef.current = nextStartedAt;
              localStorage.setItem(
                `bvcec-task-timer-${userId || 'guest'}-${targetTaskId}`,
                JSON.stringify({ startedAt: nextStartedAt, activeSeconds: nextActive })
              );
            }
          } catch {}
          if (found.language) setSelectedLanguage(found.language.toLowerCase());
          if (found.starterCode) {
            setFileSystem(prev =>
              updateFileInTree(prev, activeFileId, f => ({
                ...f,
                code: f.code?.trim() ? f.code : found.starterCode,
                language: (found.language || f.language).toLowerCase(),
              }))
            );
          }
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (!taskId) {
      elapsedSecondsRef.current = 0;
      taskStartedAtRef.current = null;
      return;
    }
    const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : null;
    const key = `bvcec-task-timer-${userId || 'guest'}-${taskId}`;
    let initialSeconds = 0;
    let initialStartedAt = new Date().toISOString();
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && typeof saved === 'object') {
        if (Number.isFinite(Number(saved.activeSeconds)) && Number(saved.activeSeconds) > 0) {
          initialSeconds = Math.round(Number(saved.activeSeconds));
        }
        if (saved.startedAt && !Number.isNaN(Date.parse(saved.startedAt))) {
          initialStartedAt = saved.startedAt;
        }
      } else {
        localStorage.setItem(key, JSON.stringify({ startedAt: initialStartedAt, activeSeconds: 0 }));
      }
    } catch {}
    elapsedSecondsRef.current = initialSeconds;
    taskStartedAtRef.current = initialStartedAt;
  }, [taskId]);

  useEffect(() => {
    if (!taskId) return;
    const obsStatus = taskInfo?.observation?.status;
    if (obsStatus === 'APPROVED' || obsStatus === 'EVALUATED') return;
    const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : null;
    const key = `bvcec-task-timer-${userId || 'guest'}-${taskId}`;
    const persistTimer = () => {
      if (!taskStartedAtRef.current) return;
      try {
        localStorage.setItem(key, JSON.stringify({
          startedAt: taskStartedAtRef.current,
          activeSeconds: elapsedSecondsRef.current,
        }));
      } catch {}
    };
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      elapsedSecondsRef.current += 1;
      if (elapsedSecondsRef.current % 5 === 0) persistTimer();
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persistTimer();
    };
    window.addEventListener('beforeunload', persistTimer);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', persistTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      persistTimer();
    };
  }, [taskId, taskInfo?.observation?.status]);

  useEffect(() => {
    loadTaskDetails(taskId);
  }, [taskId]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLines]);

  const flushSaveNow = async (nextTree, nextActiveId) => {
    const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : null;
    const localKey = `codex-simple-ws-${userId || 'guest'}`;
    const payload = { fileSystem: nextTree, activeFileId: nextActiveId };
    try { localStorage.setItem(localKey, JSON.stringify(payload)); } catch {}
    if (!userId) {
      setSaveStatus('saved');
      return;
    }
    setSaveStatus('saving');
    try {
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, workspaceData: payload }),
      });
      setSaveStatus(res.ok ? 'saved' : 'error');
    } catch {
      setSaveStatus('error');
    }
  };

  const persistWorkspace = (nextTree, nextActiveId, immediate = false) => {
    const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : null;
    const localKey = `codex-simple-ws-${userId || 'guest'}`;
    const payload = { fileSystem: nextTree, activeFileId: nextActiveId };
    try { localStorage.setItem(localKey, JSON.stringify(payload)); } catch {}
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (immediate) {
      flushSaveNow(nextTree, nextActiveId);
      return;
    }
    if (userId) {
      setSaveStatus('saving');
      saveTimerRef.current = setTimeout(() => {
        flushSaveNow(nextTree, nextActiveId);
      }, 500);
    }
  };

  const handleCodeChange = (newValue) => {
    const val = newValue ?? '';
    setExecState(null);
    setObsSavedMsg(null);
    setFileSystem(prev => {
      const next = updateFileInTree(prev, activeFileId, f => ({ ...f, code: val }));
      persistWorkspace(next, activeFileId);
      return next;
    });
  };

  const handleLanguageChange = (nextLang) => {
    setSelectedLanguage(nextLang);
    setExecState(null);
    setObsSavedMsg(null);
    setFileSystem(prev => {
      const next = updateFileInTree(prev, activeFileId, f => ({ ...f, language: nextLang }));
      persistWorkspace(next, activeFileId);
      return next;
    });
  };

  const handleSelectFile = (file) => {
    setActiveFileId(file.id);
    setExecState(null);
    setObsSavedMsg(null);
    const inferred = file.language || inferLanguageFromFile(file.name);
    if (inferred) setSelectedLanguage(inferred);
    persistWorkspace(fileSystem, file.id);
  };

  const handleToggleFolder = (folderId) => {
    setSelectedFolderId(folderId);
    setFileSystem(prev => {
      const next = updateFileInTree(prev, folderId, f => ({ ...f, isOpen: !f.isOpen }));
      persistWorkspace(next, activeFileId);
      return next;
    });
  };

  const handleCreateItem = (e) => {
    e.preventDefault();
    setExplorerError(null);
    const clean = newItemName.trim();
    if (!clean) {
      setExplorerError('Name cannot be empty.');
      return;
    }
    if (/[\\/:*?"<>|]/.test(clean)) {
      setExplorerError('Invalid characters in name.');
      return;
    }
    const findFolderChildren = (nodes, folderId) => {
      if (!folderId) return nodes;
      for (const n of nodes) {
        if (n.type === 'folder' && n.id === folderId) return n.children || [];
        if (n.type === 'folder' && n.children) {
          const found = findFolderChildren(n.children, folderId);
          if (found) return found;
        }
      }
      return nodes;
    };
    const siblings = findFolderChildren(fileSystem, selectedFolderId);
    if (siblings.some(s => s.name.toLowerCase() === clean.toLowerCase())) {
      setExplorerError(`"${clean}" already exists here.`);
      return;
    }
    const id = `${creatingType}-${Date.now()}`;
    if (creatingType === 'folder') {
      const next = addNodeToFolder(fileSystem, selectedFolderId, { id, name: clean, type: 'folder', isOpen: true, children: [] });
      setFileSystem(next);
      setSelectedFolderId(id);
      persistWorkspace(next, activeFileId, true);
    } else {
      const lang = inferLanguageFromFile(clean) || selectedLanguage;
      const next = addNodeToFolder(fileSystem, selectedFolderId, { id, name: clean, type: 'file', language: lang, code: '' });
      setFileSystem(next);
      setActiveFileId(id);
      setSelectedLanguage(lang);
      persistWorkspace(next, id, true);
    }
    setNewItemName('');
    setCreatingType(null);
  };

  const handleStartRename = (node, e) => {
    e.stopPropagation();
    setRenamingId(node.id);
    setRenameValue(node.name);
  };

  const handleConfirmRename = (e) => {
    e.preventDefault();
    const clean = renameValue.trim();
    if (!clean || !renamingId) { setRenamingId(null); return; }
    setFileSystem(prev => {
      const next = updateFileInTree(prev, renamingId, node => {
        if (node.type === 'file') {
          const inferred = inferLanguageFromFile(clean) || node.language;
          if (node.id === activeFileId && inferred) setSelectedLanguage(inferred);
          return { ...node, name: clean, language: inferred };
        }
        return { ...node, name: clean };
      });
      persistWorkspace(next, activeFileId);
      return next;
    });
    setRenamingId(null);
    setRenameValue('');
  };

  const handleDeleteNode = (nodeId, e) => {
    e.stopPropagation();
    const next = deleteNodeInTree(fileSystem, nodeId);
    setFileSystem(next);
    const fallback = nodeId === activeFileId ? findFirstFile(next) : findFileById(next, activeFileId);
    const nextActive = fallback?.id || '';
    setActiveFileId(nextActive);
    if (nodeId === selectedFolderId) setSelectedFolderId(null);
    persistWorkspace(next, nextActive);
  };

  const submitObservation = async ({ isDraft }) => {
    if (!taskId) return;
    setObsFeedback(null);

    const effectiveCode = lastSuccessfulRun?.code || code;
    const effectiveOutput = lastSuccessfulRun?.output || '';
    const effectiveLang = lastSuccessfulRun?.language || selectedLanguage;

    if (!isDraft) {
      if (!effectiveCode.trim()) {
        setObsFeedback({ type: 'error', text: 'Write and execute your program before submitting.' });
        return;
      }
      if (!effectiveOutput.trim()) {
        setObsFeedback({ type: 'error', text: 'Run your program cleanly (0 errors) before submitting so output is captured.' });
        return;
      }
      if (!obsForm.aim.trim()) {
        setObsFeedback({ type: 'error', text: 'Please enter the Aim of the experiment.' });
        return;
      }
      if (!obsForm.algorithm.trim()) {
        setObsFeedback({ type: 'error', text: 'Please write the Algorithm / step-by-step logic.' });
        return;
      }
      if (!obsForm.result.trim()) {
        setObsFeedback({ type: 'error', text: 'Please enter the Result / conclusion.' });
        return;
      }
    }

    setObsSubmitting(true);
    try {
      const userId = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-id') : '';
      const rollNumber = typeof window !== 'undefined' ? localStorage.getItem('nextgen-user-studentid') || '' : '';
      const email = typeof window !== 'undefined' ? localStorage.getItem('bvcec-user-email') || '' : '';
      const activeSeconds = Math.max(0, Math.round(elapsedSecondsRef.current || 0));
      const startedAtIso = taskStartedAtRef.current || new Date().toISOString();
      try {
        localStorage.setItem(
          `bvcec-task-timer-${userId || 'guest'}-${taskId}`,
          JSON.stringify({ startedAt: startedAtIso, activeSeconds })
        );
      } catch {}
      const res = await fetch('/api/student/observation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          studentId: userId,
          rollNumber,
          email,
          aim: obsForm.aim,
          algorithm: obsForm.algorithm,
          result: obsForm.result,
          programCode: effectiveCode,
          executionOutput: effectiveOutput,
          executedCodeSnapshot: effectiveCode,
          executedOutputSnapshot: effectiveOutput,
          executedLanguage: effectiveLang,
          executionStatus: 'SUCCESS',
          exitCode: 0,
          isDraft,
          timeSpentSeconds: activeSeconds,
          startedAt: startedAtIso,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setObsFeedback({
          type: 'success',
          text: isDraft
            ? 'Draft saved privately! Write Aim, Algorithm & Result and click Submit to Faculty when ready.'
            : (json.message || 'Lab task submitted to faculty successfully!'),
        });
        setObsSavedMsg(
          isDraft
            ? 'Draft saved — not submitted to faculty yet.'
            : 'Submitted to faculty with Aim, Algorithm & Output!'
        );
        await loadTaskDetails(taskId);
      } else {
        setObsFeedback({ type: 'error', text: json.error || 'Could not save observation.' });
      }
    } catch (err) {
      setObsFeedback({ type: 'error', text: err.message || 'Network error while saving observation.' });
    } finally {
      setObsSubmitting(false);
    }
  };

  const executeWithStdin = async (stdinValue, promptPairs = []) => {
    setIsRunning(true);
    setExecState(null);
    setObsSavedMsg(null);
    setLastExecMeta(null);
    setStdinHint(null);
    setInteractiveSession(null);
    setInteractiveValue('');

    try {
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: selectedLanguage, code, stdin: stdinValue, serverId: 'default', autoFallback: true }),
      });
      const data = await res.json();
      const stdout = data?.run?.stdout ?? data?.stdout ?? '';
      const compileStderr = data?.compile?.stderr || data?.compileError || '';
      const runtimeStderr = data?.run?.stderr || '';
      const stderr = compileStderr || runtimeStderr || '';
      const exitCode = data?.exitCode ?? (res.ok ? 0 : 1);
      const hasError = !res.ok || data?.success === false || exitCode !== 0 || Boolean(compileStderr);

      const nextLines = [];
      if (hasError) {
        const location = extractErrorLocation(stderr);
        const detail = stderr || data?.error || data?.status?.description || data?.output || 'Execution failed with an unknown error.';
        setExecState({ ok: false, message: location ? `Error Occurred (${location})` : 'Error Occurred', location });
        nextLines.push({ type: 'errHeader', text: location ? `Error Occurred — Location: ${location}` : 'Error Occurred' });
        if (stdout) nextLines.push({ type: 'out', text: stdout });
        nextLines.push({ type: 'err', text: detail });

        const needsMoreInput = /EOFError|NoSuchElementException|InputMismatchException|EOF when reading|invalid literal for int\(\) with base 10: ''|segmentation/i.test(detail)
          || (!String(stdinValue || '').trim() && detectInputPrompts(code, selectedLanguage).length > 0);
        if (needsMoreInput) {
          setStdinHint('Your program expected runtime input (stdin). Enter each value on a new line in Input (stdin) above and click Execute Program.');
        }
      } else {
        const reconstructed = promptPairs.length > 0 ? reconstructTerminalSession(stdout, promptPairs) : stdout;
        setExecState({ ok: true, message: 'Executed successfully — 0 errors' });
        nextLines.push({ type: 'out', text: reconstructed || '(Program finished with no output)' });
        if (runtimeStderr.trim()) {
          nextLines.push({ type: 'warn', text: runtimeStderr.trim() });
        }
        // Store execution snapshot locally — NEVER auto-submit to faculty until student adds Aim & Algorithm
        setLastSuccessfulRun({
          code,
          output: reconstructed || stdout || '(Program finished with no output)',
          language: selectedLanguage,
          exitCode: 0,
        });
        if (taskId) {
          setObsSavedMsg('Code executed — click "Aim & Algorithm / Submit" above to write and submit.');
        }
      }

      setTerminalLines(nextLines);
      setLastExecMeta({
        exitCode,
        time: data?.executionTime || `${data?.executionTimeMs || 0}ms`,
        engine: data?.engineDetail || data?.usedServerName || '',
      });
    } catch (err) {
      setExecState({ ok: false, message: 'Error Occurred' });
      setTerminalLines([{ type: 'errHeader', text: 'Error Occurred' }, { type: 'err', text: err.message || 'Network error while executing code.' }]);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRun = async () => {
    if (!code.trim()) {
      setExecState({ ok: false, message: 'Error Occurred' });
      setTerminalLines([{ type: 'errHeader', text: 'Error Occurred' }, { type: 'err', text: 'Editor is empty. Please write your program before executing.' }]);
      return;
    }
    setTerminalLines([]);
    setExecState(null);
    setObsSavedMsg(null);
    setLastExecMeta(null);
    setStdinHint(null);

    if (!stdinText.trim()) {
      const prompts = detectInputPrompts(code, selectedLanguage);
      if (prompts.length > 0) {
        setInteractiveSession({ prompts, answers: [] });
        setInteractiveValue('');
        setTerminalLines([{ type: 'info', text: 'Interactive Runtime Input — enter values below (press Enter after each value; press Enter on a blank line or click Run to execute).' }]);
        setTimeout(() => interactiveInputRef.current?.focus(), 40);
        return;
      }
    }

    await executeWithStdin(stdinText, []);
  };

  const submitInteractiveValues = async (answersToRun, promptsToUse) => {
    const combinedStdin = answersToRun.join('\n') + (answersToRun.length > 0 ? '\n' : '');
    const pairs = answersToRun.map((ans, idx) => ({
      prompt: promptsToUse[idx] || '',
      answer: ans,
    }));
    if (combinedStdin.trim()) {
      setStdinText(answersToRun.join('\n'));
    }
    await executeWithStdin(combinedStdin, pairs);
  };

  const handleInteractiveKeyDown = async (e) => {
    if (!interactiveSession) return;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const nextAnswers = interactiveValue.trim() !== ''
        ? [...interactiveSession.answers, interactiveValue]
        : interactiveSession.answers;
      await submitInteractiveValues(nextAnswers, interactiveSession.prompts);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (interactiveValue === '' && interactiveSession.answers.length > 0) {
        await submitInteractiveValues(interactiveSession.answers, interactiveSession.prompts);
        return;
      }
      if (interactiveValue === '') return;

      const idx = interactiveSession.answers.length;
      const promptLabel = interactiveSession.prompts[idx] || `Input #${idx + 1}: `;
      const nextAnswers = [...interactiveSession.answers, interactiveValue];
      setInteractiveSession({ ...interactiveSession, answers: nextAnswers });
      setTerminalLines(prev => [...prev, { type: 'promptEcho', text: `${promptLabel.trimEnd()} ${interactiveValue}` }]);
      setInteractiveValue('');
      setTimeout(() => terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 20);
    }
  };

  const renderTree = (nodes, depth = 0) =>
    nodes.map(node => {
      const isRenaming = renamingId === node.id;
      if (node.type === 'folder') {
        return (
          <div key={node.id}>
            <div
              onClick={() => !isRenaming && handleToggleFolder(node.id)}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className={`group flex items-center justify-between pr-1.5 py-1 text-[12px] cursor-pointer select-none ${
                selectedFolderId === node.id ? 'bg-zinc-800/80 text-white' : 'text-zinc-300 hover:bg-zinc-800/50'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {node.isOpen ? <ChevronDown className="w-3.5 h-3.5 shrink-0 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0 text-zinc-500" />}
                {node.isOpen ? <FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" /> : <Folder className="w-3.5 h-3.5 shrink-0 text-amber-400" />}
                {isRenaming ? (
                  <form onSubmit={handleConfirmRename} className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                    <input autoFocus type="text" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onBlur={handleConfirmRename} onKeyDown={(e) => e.key === 'Escape' && setRenamingId(null)} className="w-full bg-zinc-950 border border-violet-500 rounded px-1 py-0.5 text-[11px] text-white focus:outline-none" />
                  </form>
                ) : (
                  <span className="truncate">{node.name}</span>
                )}
              </div>
              {!isRenaming && (
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 shrink-0">
                  <button type="button" onClick={(e) => handleStartRename(node, e)} className="text-zinc-500 hover:text-sky-400 p-0.5" title="Rename folder"><Edit2 className="w-3 h-3" /></button>
                  <button type="button" onClick={(e) => handleDeleteNode(node.id, e)} className="text-zinc-500 hover:text-rose-400 p-0.5" title="Delete folder"><Trash2 className="w-3 h-3" /></button>
                </div>
              )}
            </div>
            {node.isOpen && node.children && renderTree(node.children, depth + 1)}
          </div>
        );
      }

      return (
        <div
          key={node.id}
          onClick={() => !isRenaming && handleSelectFile(node)}
          style={{ paddingLeft: `${22 + depth * 12}px` }}
          className={`group flex items-center justify-between pr-1.5 py-1 text-[12px] cursor-pointer select-none ${
            activeFileId === node.id ? 'bg-violet-600/25 text-white border-l-2 border-violet-500' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <FileCode2 className="w-3.5 h-3.5 shrink-0 text-sky-400" />
            {isRenaming ? (
              <form onSubmit={handleConfirmRename} className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                <input autoFocus type="text" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onBlur={handleConfirmRename} onKeyDown={(e) => e.key === 'Escape' && setRenamingId(null)} className="w-full bg-zinc-950 border border-violet-500 rounded px-1 py-0.5 text-[11px] text-white focus:outline-none" />
              </form>
            ) : (
              <span className="truncate">{node.name}</span>
            )}
          </div>
          {!isRenaming && (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 shrink-0">
              <button type="button" onClick={(e) => handleStartRename(node, e)} className="text-zinc-500 hover:text-sky-400 p-0.5" title="Rename file"><Edit2 className="w-3 h-3" /></button>
              <button type="button" onClick={(e) => handleDeleteNode(node.id, e)} className="text-zinc-500 hover:text-rose-400 p-0.5" title="Delete file"><Trash2 className="w-3 h-3" /></button>
            </div>
          )}
        </div>
      );
    });

  return (
    <div className="h-[calc(100vh-56px)] w-full flex flex-col bg-[#0e0e14] text-zinc-100 text-[12px] overflow-hidden">
      <header className="h-10 shrink-0 flex items-center justify-between px-3 bg-[#14141d] border-b border-zinc-800">
        <div className="flex items-center gap-2 min-w-0">
          {taskInfo && (
            <Link href="/user/tasks" className="text-zinc-400 hover:text-white p-1 rounded" title="Back to Tasks">
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          )}
          <span className="text-[12px] font-semibold text-white truncate">
            {taskInfo ? `Exp ${taskInfo.experimentNumber}: ${taskInfo.title}` : 'Codespace'}
          </span>
          <button type="button" onClick={() => setIsInfoOpen(true)} className="w-5 h-5 rounded-full bg-violet-500/20 border border-violet-500/40 text-violet-300 hover:bg-violet-500/35 flex items-center justify-center shrink-0 cursor-pointer" title="View task aim, instructions & observation">
            <Info className="w-3 h-3" />
          </button>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {taskInfo && (
            <button
              type="button"
              onClick={() => { setObsFeedback(null); setIsSubmitOpen(true); }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/40 text-[11px] font-bold text-white cursor-pointer"
              title="Write Aim, Algorithm & Result and submit lab task to faculty"
            >
              <ClipboardList className="w-3 h-3" />
              <span>
                {taskInfo.observation?.status === 'SUBMITTED_FOR_EVALUATION' || taskInfo.observation?.status === 'RESUBMITTED'
                  ? 'Submitted (Edit)'
                  : taskInfo.observation?.status === 'APPROVED' || taskInfo.observation?.status === 'EVALUATED'
                    ? 'Approved'
                    : taskInfo.observation?.status === 'CORRECTION_REQUIRED'
                      ? 'Fix & Resubmit'
                      : 'Aim & Algorithm / Submit'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => flushSaveNow(fileSystem, activeFileId)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-200 cursor-pointer"
            title="Save workspace to database"
          >
            <Save className="w-3 h-3 text-emerald-400" />
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'error' ? 'Save failed' : 'Save'}
          </button>
          <span className="text-[11px] font-mono text-zinc-500 truncate max-w-[160px]">{activeFile?.name || 'No file selected'}</span>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <aside className="w-52 shrink-0 flex flex-col bg-[#111118] border-r border-zinc-800 overflow-hidden">
          <div className="h-9 shrink-0 flex items-center justify-between px-2.5 border-b border-zinc-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Explorer</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => { setCreatingType('file'); setNewItemName(''); }} className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer" title="Add File"><FilePlus className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => { setCreatingType('folder'); setNewItemName(''); }} className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer" title="Add Folder"><FolderPlus className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          {creatingType && (
            <form onSubmit={handleCreateItem} className="p-2 border-b border-zinc-800 bg-zinc-950/60 space-y-1">
              <div className="flex items-center gap-1">
                <input type="text" autoFocus value={newItemName} onChange={(e) => { setNewItemName(e.target.value); setExplorerError(null); }} placeholder={creatingType === 'file' ? 'filename.py' : 'folder-name'} className="flex-1 min-w-0 bg-zinc-900 border border-violet-500/60 rounded px-2 py-1 text-[11px] text-white focus:outline-none" />
                <button type="submit" className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer" title="Create"><Check className="w-3 h-3" /></button>
                <button type="button" onClick={() => { setCreatingType(null); setExplorerError(null); }} className="p-1 text-zinc-500 hover:text-white cursor-pointer" title="Cancel"><X className="w-3 h-3" /></button>
              </div>
              {explorerError && <p className="text-[10px] text-rose-400">{explorerError}</p>}
            </form>
          )}

          <div className="flex-1 overflow-y-auto py-1">
            {fileSystem.length === 0 ? <p className="px-3 py-4 text-[11px] text-zinc-500">Click + to add a file or folder.</p> : renderTree(fileSystem)}
          </div>
        </aside>

        <section className="flex-1 min-w-0 flex flex-col bg-[#0d0d13] overflow-hidden">
          <div className="h-9 shrink-0 flex items-center gap-2 px-3 border-b border-zinc-800 bg-[#14141d]">
            <label className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold shrink-0">Language</label>
            <select value={selectedLanguage} onChange={(e) => handleLanguageChange(e.target.value)} className="bg-transparent text-[12px] text-zinc-100 focus:outline-none cursor-pointer">
              {languages.map(l => <option key={l.id} value={l.id} className="bg-zinc-900 text-white">{l.name}</option>)}
            </select>
          </div>

          <div className="flex-1 min-h-0">
            <Editor height="100%" language={selectedLanguage} theme="vs-dark" value={code} onChange={handleCodeChange} options={{ fontSize: 13, minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true, wordWrap: 'on', tabSize: 4, padding: { top: 10 } }} />
          </div>
        </section>

        <aside className="w-[360px] lg:w-[420px] shrink-0 flex flex-col bg-[#111118] border-l border-zinc-800 overflow-hidden">
          <div className="h-9 shrink-0 flex items-center justify-between px-2.5 border-b border-zinc-800 bg-[#14141d]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Output</span>
            <button type="button" onClick={handleRun} disabled={isRunning} className="flex items-center gap-1.5 px-3.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer">
              <Play className="w-3 h-3" />
              {isRunning ? 'Executing...' : 'Execute Program'}
            </button>
          </div>

          {execState && (
            <div className={`px-3 py-2 border-b border-zinc-800 flex items-center gap-2 text-[11px] font-semibold ${execState.ok ? 'bg-emerald-950/40 text-emerald-300' : 'bg-rose-950/50 text-rose-300'}`}>
              {execState.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
              <span>{execState.message}</span>
            </div>
          )}

          {obsSavedMsg && (
            <div className="px-3 py-1.5 border-b border-zinc-800 bg-violet-950/40 text-violet-300 text-[10px] font-semibold flex items-center justify-between">
              <span>{obsSavedMsg}</span>
              <Link href="/user/tasks" className="underline hover:text-white">Open Tasks</Link>
            </div>
          )}

          <div className="p-2.5 border-b border-zinc-800 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Input (stdin)</label>
              <span className="text-[10px] text-zinc-500">Enter before Execute</span>
            </div>
            <textarea
              ref={stdinBoxRef}
              rows={4}
              value={stdinText}
              onChange={(e) => setStdinText(e.target.value)}
              placeholder={"Enter multiline input here, e.g.\n3\n10\n5\n8"}
              className="w-full resize-none bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-[12px] font-mono text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-violet-500/60"
            />
          </div>

          <div className="flex-1 min-h-0 flex flex-col p-2.5 space-y-1.5 overflow-hidden">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Terminal / Output</span>
              <div className="flex items-center gap-2 min-w-0">
                {lastExecMeta && (
                  <span className="text-[10px] font-mono text-zinc-500 truncate max-w-[230px]" title={lastExecMeta.engine}>
                    exit {lastExecMeta.exitCode} • {lastExecMeta.time}{lastExecMeta.engine ? ` • ${lastExecMeta.engine}` : ''}
                  </span>
                )}
                <button type="button" onClick={() => { setTerminalLines([]); setExecState(null); setObsSavedMsg(null); setLastExecMeta(null); setInteractiveSession(null); setInteractiveValue(''); setStdinHint(null); }} className="text-zinc-500 hover:text-zinc-200 p-0.5 cursor-pointer shrink-0" title="Clear terminal">
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto rounded-lg bg-zinc-950 border border-zinc-800 p-3 font-mono text-[12px] whitespace-pre-wrap break-words space-y-1">
              {terminalLines.length === 0 && !isRunning && !interactiveSession && (
                <span className="text-zinc-600">Enter any required input above or click Execute Program to enter runtime values interactively.</span>
              )}
              {terminalLines.map((line, idx) => {
                if (line.type === 'errHeader') return <div key={idx} className="text-rose-300 font-bold mb-1">{line.text}</div>;
                if (line.type === 'err') return <div key={idx} className="text-rose-400">{line.text}</div>;
                if (line.type === 'warn') return <div key={idx} className="text-amber-300 mt-1">{line.text}</div>;
                if (line.type === 'info') return <div key={idx} className="text-sky-300 text-[11px] mb-1">{line.text}</div>;
                if (line.type === 'promptEcho') return <div key={idx} className="text-zinc-200">{line.text}</div>;
                return <div key={idx} className="text-emerald-300">{line.text}</div>;
              })}

              {interactiveSession && !isRunning && (
                <div className="mt-2 pt-2 border-t border-zinc-800/80 space-y-2">
                  <div className="text-[11px] text-amber-300">
                    {interactiveSession.prompts[interactiveSession.answers.length] || `Additional value #${interactiveSession.answers.length + 1} (or press Enter / Run):`}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-emerald-400 shrink-0">&gt;</span>
                    <input
                      ref={interactiveInputRef}
                      type="text"
                      value={interactiveValue}
                      onChange={(e) => setInteractiveValue(e.target.value)}
                      onKeyDown={handleInteractiveKeyDown}
                      placeholder={interactiveSession.answers.length === 0 ? 'Type value & press Enter' : 'Another value, or blank + Enter to run'}
                      className="flex-1 min-w-0 bg-zinc-900 border border-emerald-500/40 rounded px-2 py-1 text-[12px] font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        const nextAnswers = interactiveValue.trim() !== ''
                          ? [...interactiveSession.answers, interactiveValue]
                          : interactiveSession.answers;
                        submitInteractiveValues(nextAnswers, interactiveSession.prompts);
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-[11px] font-sans font-bold text-white cursor-pointer"
                    >
                      Run Program ({interactiveSession.answers.length + (interactiveValue.trim() !== '' ? 1 : 0)})
                    </button>
                    <button
                      type="button"
                      onClick={() => executeWithStdin('', [])}
                      className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] font-sans text-zinc-200 cursor-pointer"
                    >
                      Run Without Input
                    </button>
                    <button
                      type="button"
                      onClick={() => { setInteractiveSession(null); setInteractiveValue(''); }}
                      className="px-2 py-1 rounded text-[11px] font-sans text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {stdinHint && !isRunning && (
                <div className="mt-2 p-2 rounded bg-amber-950/40 border border-amber-500/30 text-amber-200 font-sans text-[11px] flex flex-col gap-1.5">
                  <span>{stdinHint}</span>
                  <button
                    type="button"
                    onClick={() => stdinBoxRef.current?.focus()}
                    className="self-start text-[11px] font-semibold underline text-amber-300 hover:text-white cursor-pointer"
                  >
                    Focus Input (stdin)
                  </button>
                </div>
              )}

              {isRunning && <div className="text-zinc-500 mt-1">Executing program...</div>}
              <div ref={terminalEndRef} />
            </div>
          </div>
        </aside>
      </div>

      {isSubmitOpen && taskInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setIsSubmitOpen(false); }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-[#11131a] border border-emerald-500/35 p-5 sm:p-6 space-y-4 text-[12px] max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-3 gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-emerald-400" />
                  Submit Digital Lab Observation
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Exp {taskInfo.experimentNumber}: {taskInfo.title} • {taskInfo.subject} • Faculty: {taskInfo.facultyName}
                </p>
              </div>
              <button type="button" onClick={() => setIsSubmitOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {taskInfo.observation?.facultyRemarks && (
              <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-amber-200 text-[11px]">
                <strong className="block mb-0.5">Faculty Feedback:</strong>
                <span>{taskInfo.observation.facultyRemarks}</span>
              </div>
            )}

            {obsFeedback && (
              <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                obsFeedback.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
              }`}>
                {obsFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{obsFeedback.text}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300 mb-1">
                  Aim of the Experiment *
                </label>
                <textarea
                  rows={2}
                  value={obsForm.aim}
                  onChange={(e) => setObsForm(p => ({ ...p, aim: e.target.value }))}
                  placeholder="Write the aim / objective of this lab program..."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300 mb-1">
                  Algorithm (Step-by-Step) *
                </label>
                <textarea
                  rows={5}
                  value={obsForm.algorithm}
                  onChange={(e) => setObsForm(p => ({ ...p, algorithm: e.target.value }))}
                  placeholder={"Step 1: Start\nStep 2: Read input values\nStep 3: Perform computation\nStep 4: Display result\nStep 5: Stop"}
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 px-3 py-2 text-xs font-mono text-zinc-100 placeholder-zinc-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-300 mb-1">
                  Result / Conclusion *
                </label>
                <textarea
                  rows={2}
                  value={obsForm.result}
                  onChange={(e) => setObsForm(p => ({ ...p, result: e.target.value }))}
                  placeholder="e.g. The program was compiled and executed successfully and the expected output was verified."
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-zinc-400 mb-1">Captured Code Snapshot</p>
                  <pre className="text-[11px] font-mono text-zinc-300 max-h-24 overflow-y-auto whitespace-pre-wrap break-words">
                    {(lastSuccessfulRun?.code || code || '').slice(0, 500) || 'No code yet.'}
                  </pre>
                </div>
                <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-zinc-400 mb-1">Verified Execution Output</p>
                  {lastSuccessfulRun?.output ? (
                    <pre className="text-[11px] font-mono text-emerald-300 max-h-24 overflow-y-auto whitespace-pre-wrap break-words">
                      {lastSuccessfulRun.output}
                    </pre>
                  ) : (
                    <p className="text-[11px] text-amber-300">Execute your program cleanly first so output is captured.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800">
              <span className="text-[10px] font-mono text-zinc-500">
                Running code never auto-submits — submit here when Aim &amp; Algorithm are complete.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={obsSubmitting}
                  onClick={() => submitObservation({ isDraft: true })}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-200 disabled:opacity-50 cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={obsSubmitting}
                  onClick={() => submitObservation({ isDraft: false })}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {obsSubmitting ? 'Submitting...' : 'Submit to Faculty'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isInfoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-[#14141d] border border-zinc-700 p-5 space-y-4 text-[12px]">
            <div className="flex items-start justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">{taskInfo ? `Exp ${taskInfo.experimentNumber}: ${taskInfo.title}` : 'Task Information'}</h3>
                {taskInfo?.subject && <p className="text-[11px] text-violet-300 mt-0.5">{taskInfo.subject} • Max Marks: {taskInfo.maxMarks}</p>}
              </div>
              <button type="button" onClick={() => setIsInfoOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {taskInfo ? (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Aim</p>
                  <p className="text-zinc-200 leading-relaxed bg-zinc-950 border border-zinc-800 rounded-lg p-2.5">{taskInfo.aim || taskInfo.description || 'Not specified.'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Instructions</p>
                  <p className="text-zinc-200 leading-relaxed bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 whitespace-pre-wrap">{taskInfo.instructions || 'No additional instructions provided.'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Faculty Observation / Feedback</p>
                  <p className="text-zinc-200 leading-relaxed bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 whitespace-pre-wrap">{taskInfo.observation?.facultyRemarks || taskInfo.observation?.feedback || 'No faculty observation yet.'}</p>
                </div>
              </div>
            ) : (
              <p className="text-zinc-400 py-4 text-center">No specific task is attached. Open Codespace from a lab task to view its aim, instructions, and faculty observation here.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CodeSpacePage() {
  return (
    <Suspense fallback={<div className="h-screen flex items-center justify-center bg-[#0e0e14] text-zinc-400 text-xs">Loading Codespace...</div>}>
      <CodeSpaceInner />
    </Suspense>
  );
}
