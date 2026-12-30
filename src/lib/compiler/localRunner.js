import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { normalizeJavaCode } from './constants.js';

/**
 * Local Native High-Speed Isolated Execution Engine
 * Executes Python, Node.js, and Java natively on the host server
 * with stdin/stdout capture, timeouts, and path sanitization.
 */

export const SUPPORTED_LOCAL_LANGUAGES = ['python', 'py', 'javascript', 'js', 'typescript', 'ts', 'java', '1002', '1003', '1005', '1009'];

const NODE_SUPPORTS_TS = parseInt((process.versions.node || '0').split('.')[0], 10) >= 23;

export function isLocalExecutionSupported(langKey) {
  const norm = String(langKey || '').toLowerCase().trim();
  if ((norm === 'typescript' || norm === 'ts' || norm === '1009') && !NODE_SUPPORTS_TS) {
    return false;
  }
  return SUPPORTED_LOCAL_LANGUAGES.includes(norm);
}

function sanitizeStderrText(stderr, tempDir) {
  return String(stderr || '')
    .replace(/\r\n/g, '\n')
    .replace(/file:\/\/\/[A-Za-z]:\/[^\s:"]+\/([^\/\s:"]+)/g, '$1')
    .replaceAll(tempDir, '')
    .replace(/File ".*[\\\/]([^\\\/]+)",/g, 'File "$1",')
    .replace(/[A-Za-z]:\\[^ \n\r\t"]+[\\\/]([^\\\/]+)/g, '$1');
}

function runProcess(cmd, args, { cwd, stdin = '', timeoutMs = 6000, envExtra = {} }) {
  return new Promise((resolve, reject) => {
    let stdoutData = '';
    let stderrData = '';
    let isTimedOut = false;

    const child = spawn(cmd, args, {
      cwd,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...envExtra },
    });

    const timer = setTimeout(() => {
      isTimedOut = true;
      try { child.kill('SIGKILL'); } catch {}
    }, timeoutMs);

    if (stdin && stdin.length > 0) {
      child.stdin.write(stdin, 'utf8');
    }
    child.stdin.end();

    child.stdout.on('data', (chunk) => {
      if (stdoutData.length < 1024 * 1024) stdoutData += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      if (stderrData.length < 1024 * 1024) stderrData += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`Process Launch Error: ${err.message}`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        code: code ?? 0,
        stdout: stdoutData.replace(/\r\n/g, '\n'),
        stderr: stderrData.replace(/\r\n/g, '\n'),
        isTimedOut,
      });
    });
  });
}

export async function executeLocalCode(code, langKey, stdin = '', { timeoutMs = 6000 } = {}) {
  const norm = String(langKey || '').toLowerCase().trim();
  const isPython = norm === 'python' || norm === 'py' || norm === '1002';
  const isJS = norm === 'javascript' || norm === 'js' || norm === '1005';
  const isTS = norm === 'typescript' || norm === 'ts' || norm === '1009';
  const isJava = norm === 'java' || norm === '1003';

  if (!isPython && !isJS && !isTS && !isJava) {
    throw new Error(`Local native execution not supported for '${langKey}'.`);
  }
  if (isTS && !NODE_SUPPORTS_TS) {
    throw new Error(`Local TypeScript execution requires Node.js 23+ (found ${process.versions.node}).`);
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bvc_exec_'));
  const startTime = performance.now();

  try {
    if (isJava) {
      const processedJava = normalizeJavaCode(code);
      const classMatch = processedJava.match(/\bpublic\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
      const mainClass = classMatch ? classMatch[1] : 'Main';
      const javaFile = path.join(tempDir, `${mainClass}.java`);
      await fs.writeFile(javaFile, processedJava, 'utf8');

      // Compile with javac
      const compileRes = await runProcess('javac', [`${mainClass}.java`], {
        cwd: tempDir,
        timeoutMs: Math.max(timeoutMs, 8000),
      });

      if (compileRes.code !== 0) {
        const cleanErr = sanitizeStderrText(compileRes.stderr || compileRes.stdout, tempDir);
        const elapsedSec = ((performance.now() - startTime) / 1000).toFixed(3) + 's';
        return {
          serverId: 'local',
          serverName: 'Local Native Sandboxed Engine',
          success: false,
          stdout: '',
          stderr: cleanErr,
          compileError: cleanErr,
          output: `❌ Compilation Error:\n${cleanErr}`,
          exitCode: compileRes.code || 1,
          time: elapsedSec,
          status: 'compilation_error',
          engineDetail: 'Host Native Runner (OpenJDK javac)',
        };
      }

      // Run with java
      const execRes = await runProcess('java', ['-cp', tempDir, mainClass], {
        cwd: tempDir,
        stdin: stdin || '',
        timeoutMs,
      });
      const elapsedSec = ((performance.now() - startTime) / 1000).toFixed(3) + 's';
      const cleanErr = sanitizeStderrText(execRes.stderr, tempDir);

      if (execRes.isTimedOut) {
        return {
          serverId: 'local',
          serverName: 'Local Native Sandboxed Engine',
          success: false,
          stdout: execRes.stdout,
          stderr: `Time Limit Exceeded (${timeoutMs / 1000}s)`,
          compileError: '',
          output: `❌ Time Limit Exceeded (Execution exceeded ${timeoutMs / 1000}s limit)`,
          exitCode: 124,
          time: elapsedSec,
          status: 'time_limit_exceeded',
          engineDetail: 'Host Native Runner (Java)',
        };
      }

      const isSuccess = execRes.code === 0;
      return {
        serverId: 'local',
        serverName: 'Local Native Sandboxed Engine',
        success: isSuccess,
        stdout: execRes.stdout,
        stderr: isSuccess ? '' : cleanErr,
        compileError: '',
        output: !isSuccess
          ? (execRes.stdout ? `${execRes.stdout}\n❌ Runtime Error:\n${cleanErr}` : `❌ Runtime Error:\n${cleanErr}`)
          : (execRes.stdout !== '' ? execRes.stdout : '✅ Program executed with no console output (exit code 0).'),
        exitCode: execRes.code,
        time: elapsedSec,
        status: isSuccess ? 'success' : 'runtime_error',
        engineDetail: 'Host Native Runner (Java)',
      };
    }

    // Python, Node.js, or TypeScript (Node 23+ native strip-types)
    const filename = isPython ? 'solution.py' : (isTS ? 'solution.ts' : 'solution.js');
    const filePath = path.join(tempDir, filename);
    await fs.writeFile(filePath, code, 'utf8');

    const cmd = isPython ? (process.platform === 'win32' ? 'python' : 'python3') : process.execPath;
    const args = isPython ? ['-u', filePath] : (isTS ? ['--no-warnings', filePath] : [filePath]);
    const engineLabel = isPython ? 'Python 3' : (isTS ? 'Node.js TypeScript' : 'Node.js');
    const effectiveStdin = stdin || '';

    const execRes = await runProcess(cmd, args, {
      cwd: tempDir,
      stdin: effectiveStdin,
      timeoutMs,
      envExtra: {
        PYTHONIOENCODING: 'utf-8',
        PYTHONUNBUFFERED: '1',
        NODE_OPTIONS: '--no-deprecation',
      },
    });

    const elapsedSec = ((performance.now() - startTime) / 1000).toFixed(3) + 's';
    const sanitizedStderr = sanitizeStderrText(execRes.stderr, tempDir);

    if (execRes.isTimedOut) {
      return {
        serverId: 'local',
        serverName: 'Local Native Sandboxed Engine',
        success: false,
        stdout: execRes.stdout,
        stderr: `Time Limit Exceeded (${timeoutMs / 1000}s)`,
        compileError: '',
        output: `❌ Time Limit Exceeded (Execution exceeded ${timeoutMs / 1000}s limit)`,
        exitCode: 124,
        time: elapsedSec,
        status: 'time_limit_exceeded',
        engineDetail: `Host Native Runner (${engineLabel})`,
      };
    }

    const isSuccess = execRes.code === 0;
    const isSyntaxError = Boolean(
      !isSuccess &&
      sanitizedStderr &&
      (sanitizedStderr.includes('SyntaxError') ||
        sanitizedStderr.includes('IndentationError') ||
        sanitizedStderr.includes('TabError'))
    );

    const status = isSuccess ? 'success' : (isSyntaxError ? 'compilation_error' : 'runtime_error');
    let outputText = '';
    if (sanitizedStderr && !isSuccess) {
      const errorType = isSyntaxError ? 'Syntax / Compilation Error' : 'Runtime Error';
      outputText = execRes.stdout ? `${execRes.stdout}\n❌ ${errorType}:\n${sanitizedStderr}` : `❌ ${errorType}:\n${sanitizedStderr}`;
    } else if (!isSuccess) {
      outputText = execRes.stdout ? `${execRes.stdout}\n❌ Runtime Error (exit code ${execRes.code})` : `❌ Runtime Error (exit code ${execRes.code})`;
    } else {
      outputText = execRes.stdout !== '' ? execRes.stdout : '✅ Program executed with no console output (exit code 0).';
    }

    return {
      serverId: 'local',
      serverName: 'Local Native Sandboxed Engine',
      success: isSuccess,
      stdout: execRes.stdout,
      stderr: isSuccess ? '' : sanitizedStderr,
      compileError: (!isSuccess && isSyntaxError) ? sanitizedStderr : '',
      output: outputText,
      exitCode: execRes.code,
      time: elapsedSec,
      status,
      engineDetail: `Host Native Runner (${engineLabel})`,
    };
  } finally {
    await cleanupTemp(tempDir);
  }
}

async function cleanupTemp(dirPath) {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch {}
}
