import { executeCEJudge } from './ceJudgeAdapter.js';
import { executeCodapi } from './codapiAdapter.js';
import { executeGodbolt } from './godboltAdapter.js';
import { executeWandbox } from './wandboxAdapter.js';
import { executeOnlineCompiler } from './onlineCompilerAdapter.js';
import { executeJDoodle } from './jdoodleAdapter.js';
import { executeLocalCode, isLocalExecutionSupported } from '../localRunner.js';
import { normalizeJavaCode } from '../constants.js';

/**
 * Server 1: Default Server Adapter (Blazing-Fast Resilient Cascade)
 * Priority order (benchmarked live):
 * 1. Host Native Sandbox (Python ~280ms, Node.js ~65ms, Java ~1.5s) — works 100% offline!
 * 2. OnlineCompiler.io (only when ONLINECOMPILER_API_KEY is set)
 * 3. Compiler Explorer / Godbolt (C ~1.2s, C++ ~1.7s, Java, Python, Rust — full stdin, zero key!)
 * 4. Wandbox (C, C++ gcc-13.2.0, TypeScript — full stdin, zero key!)
 * 5. Judge0 CE (ce.judge0.com — all languages + stdin, zero key!)
 * 6. Codapi (api.codapi.org — zero key, only when stdin is empty!)
 * 7. JDoodle (only when JDOODLE_CLIENT_ID & JDOODLE_CLIENT_SECRET are set)
 */
// Short cooldown after Judge0 CE returns 502/unavailable so failover is fast
let ceJudgeCooldownUntil = 0;

export async function executeDefaultServer(code, langKey, stdin = '', { timeoutMs = 12000 } = {}) {
  let processedCode = code;
  if (langKey === 'java' || langKey === '1003') {
    processedCode = normalizeJavaCode(processedCode);
  }

  const errors = [];
  const hasStdin = Boolean(stdin && String(stdin).length > 0);
  const hasOnlineKey = Boolean(process.env.ONLINECOMPILER_API_KEY?.trim() || process.env.ONLINECOMPILER_IO_API_KEY?.trim());
  const hasJDoodleKeys = Boolean(process.env.JDOODLE_CLIENT_ID?.trim() && process.env.JDOODLE_CLIENT_SECRET?.trim());

  // 1. Ultra-fast Native Host Sandbox (Python, Node.js, Java)
  if (isLocalExecutionSupported(langKey)) {
    try {
      const localRes = await executeLocalCode(processedCode, langKey, stdin, { timeoutMs: Math.min(timeoutMs, 8000) });
      if (localRes && !localRes.output?.includes('Process Launch Error')) {
        return {
          ...localRes,
          serverId: 'default',
          serverName: 'Default Server',
          engineDetail: localRes.engineDetail || 'Default Server (Native Host Sandbox)',
        };
      }
    } catch (err) {
      errors.push(`local: ${err.message}`);
      console.warn('[Default Server local fallback]:', err.message);
    }
  }

  // 2. OnlineCompiler.io (if API key configured)
  if (hasOnlineKey) {
    try {
      const ocRes = await executeOnlineCompiler(processedCode, langKey, stdin, { timeoutMs: Math.min(timeoutMs, 10000) });
      return { ...ocRes, serverId: 'default', serverName: 'Default Server' };
    } catch (err) {
      errors.push(`onlinecompiler: ${err.message}`);
      console.warn('[Default Server OnlineCompiler fallback]:', err.message);
    }
  }

  // 3. Godbolt / Compiler Explorer (fastest cloud runner for C/C++/Rust/Java/Python with full stdin!)
  try {
    const gbRes = await executeGodbolt(processedCode, langKey, stdin, { timeoutMs: Math.min(timeoutMs, 12000) });
    return {
      ...gbRes,
      serverId: 'default',
      serverName: 'Default Server',
      engineDetail: gbRes.engineDetail || 'Default Server (Compiler Explorer)',
    };
  } catch (err) {
    errors.push(`godbolt: ${err.message}`);
    console.warn('[Default Server Godbolt fallback]:', err.message);
  }

  // 4. Wandbox (free, supports C, C++ gcc-13.2.0, TypeScript + full stdin!)
  try {
    const wbRes = await executeWandbox(processedCode, langKey, stdin, { timeoutMs: Math.min(timeoutMs, 15000) });
    return {
      ...wbRes,
      serverId: 'default',
      serverName: 'Default Server',
      engineDetail: wbRes.engineDetail || 'Default Server (Wandbox)',
    };
  } catch (err) {
    errors.push(`wandbox: ${err.message}`);
    console.warn('[Default Server Wandbox fallback]:', err.message);
  }

  // 5. Judge0 CE open execution cluster (short timeout + 30s outage cooldown)
  if (Date.now() >= ceJudgeCooldownUntil) {
    try {
      const res = await executeCEJudge(processedCode, langKey, stdin, { timeoutMs: Math.min(timeoutMs, 4500) });
      return {
        ...res,
        serverId: 'default',
        serverName: 'Default Server',
        engineDetail: res.engineDetail || 'Default Server (Judge0 CE)',
      };
    } catch (err) {
      if (/unavailable|502|503|504|timed out/i.test(err.message || '')) {
        ceJudgeCooldownUntil = Date.now() + 30000;
      }
      errors.push(`ce_judge: ${err.message}`);
      console.warn('[Default Server CE.Judge fallback]:', err.message);
    }
  }

  // 6. Codapi (free sandbox, when stdin is not needed)
  if (!hasStdin) {
    try {
      const codapiRes = await executeCodapi(processedCode, langKey, stdin, { timeoutMs: 12000 });
      return {
        ...codapiRes,
        serverId: 'default',
        serverName: 'Default Server',
        engineDetail: codapiRes.engineDetail || 'Default Server (Codapi)',
      };
    } catch (err) {
      errors.push(`codapi: ${err.message}`);
      console.warn('[Default Server Codapi fallback]:', err.message);
    }
  }

  // 7. JDoodle (if keys configured)
  if (hasJDoodleKeys) {
    try {
      const jdRes = await executeJDoodle(processedCode, langKey, stdin, { timeoutMs: 12000 });
      return { ...jdRes, serverId: 'default', serverName: 'Default Server' };
    } catch (err) {
      errors.push(`jdoodle: ${err.message}`);
      console.warn('[Default Server JDoodle fallback]:', err.message);
    }
  }

  throw new Error(`All compiler runners unavailable (${errors.join('; ')})`);
}
