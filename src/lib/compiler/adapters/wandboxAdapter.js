import { normalizeJavaCode } from '../constants.js';
import { safeParseJsonResponse } from './cloudFallback.js';

/**
 * Wandbox Execution Adapter
 * Verified live compiler IDs from https://wandbox.org/api/list.json
 * Supports C, C++, Go, Rust, Java, Python, JavaScript, TypeScript with full stdin piping.
 */
const WANDBOX_HEAD_COMPILERS = {
  c: 'gcc-13.2.0-c',
  '1001': 'gcc-13.2.0-c',
  cpp: 'gcc-13.2.0',
  'c++': 'gcc-13.2.0',
  '1004': 'gcc-13.2.0',
  go: 'go-1.23.12',
  '1012': 'go-1.23.12',
  rust: 'rust-1.97.1',
  java: 'openjdk-jdk-22+36',
  '1003': 'openjdk-jdk-22+36',
  python: 'cpython-3.14.10',
  py: 'cpython-3.14.10',
  '1002': 'cpython-3.14.10',
  javascript: 'nodejs-20.17.0',
  js: 'nodejs-20.17.0',
  '1005': 'nodejs-20.17.0',
  typescript: 'typescript-5.6.2',
  ts: 'typescript-5.6.2',
  '1009': 'typescript-5.6.2',
};

const WANDBOX_OPTIONS = {
  c: '-lm',
  '1001': '-lm',
  cpp: '-std=c++17',
  'c++': '-std=c++17',
  '1004': '-std=c++17',
};

export async function executeWandbox(code, langKey, stdin = '', { timeoutMs = 15000 } = {}) {
  const normKey = String(langKey).toLowerCase();
  const compiler = WANDBOX_HEAD_COMPILERS[normKey];
  if (!compiler) {
    throw new Error(`Wandbox adapter does not support '${langKey}'.`);
  }

  let processedCode = code;
  if (normKey === 'java' || normKey === '1003') {
    // Wandbox stores source as prog.java, so top-level class cannot be declared public
    processedCode = normalizeJavaCode(processedCode).replace(/\bpublic\s+class\s+Main\b/g, 'class Main');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const payload = {
    compiler,
    code: processedCode,
    stdin: stdin || '',
  };
  if (WANDBOX_OPTIONS[normKey]) {
    payload['compiler-option-raw'] = WANDBOX_OPTIONS[normKey];
  }

  let res;
  try {
    res = await fetch('https://wandbox.org/api/compile.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (netErr) {
    clearTimeout(timeoutId);
    if (netErr.name === 'AbortError') {
      throw new Error(`Wandbox timed out after ${timeoutMs / 1000}s.`);
    }
    throw new Error(`Wandbox connection failed: ${netErr.message}`);
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    throw new Error(`Wandbox HTTP ${res.status}`);
  }

  const data = await safeParseJsonResponse(res, 'Wandbox');
  const compilerErr = data.compiler_error || '';
  const programErr = data.program_error || '';
  const stdout = data.program_output || '';
  const exitCode = data.status !== undefined && data.status !== '' ? parseInt(data.status, 10) : (compilerErr ? 1 : 0);

  // Detect infrastructure OCI container errors so failover can rescue cleanly
  if (
    compilerErr.includes('OCI runtime error') ||
    programErr.includes('OCI runtime error') ||
    compilerErr.includes('Resource temporarily unavailable') ||
    programErr.includes('Resource temporarily unavailable')
  ) {
    throw new Error(`Wandbox container busy: ${(compilerErr || programErr).trim()}`);
  }

  const isCompileError = Boolean(compilerErr.trim() && exitCode !== 0 && !programErr.trim());
  const isSuccess = exitCode === 0 && !isCompileError;

  let status = 'success';
  let outputText = '';

  if (isCompileError) {
    status = 'compilation_error';
    outputText = `❌ Compilation Error:\n${compilerErr}`;
  } else if (!isSuccess) {
    status = 'runtime_error';
    const segfaultHint = exitCode === 139 ? 'Segmentation Fault (invalid memory access, e.g. NULL pointer or out-of-bounds array).' : '';
    const errDetails = programErr || segfaultHint || compilerErr || `Process exited with code ${exitCode}`;
    outputText = stdout ? `${stdout}\n❌ Runtime Error:\n${errDetails}` : `❌ Runtime Error:\n${errDetails}`;
  } else {
    outputText = stdout !== '' ? stdout : '✅ Program executed with no console output (exit code 0).';
  }

  return {
    serverId: 'wandbox',
    serverName: 'Wandbox Compiler Node',
    success: isSuccess,
    stdout,
    stderr: isCompileError ? compilerErr : programErr,
    compileError: isCompileError ? compilerErr : '',
    output: outputText,
    exitCode,
    status,
    engineDetail: `Wandbox (${compiler})`,
  };
}
