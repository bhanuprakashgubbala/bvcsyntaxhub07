import { SERVERS, SERVER_METADATA, normalizeLanguage, cleanSourceCode } from './constants.js';
import { executeDefaultServer } from './adapters/defaultAdapter.js';
import { executeCEJudge } from './adapters/ceJudgeAdapter.js';
import { executeCodapi } from './adapters/codapiAdapter.js';
import { executeJDoodle } from './adapters/jdoodleAdapter.js';
import { executeOnlineCompiler } from './adapters/onlineCompilerAdapter.js';
import { executeGodbolt } from './adapters/godboltAdapter.js';
import { executeWandbox } from './adapters/wandboxAdapter.js';
import { executeLocalCode, isLocalExecutionSupported } from './localRunner.js';

const ADAPTER_REGISTRY = {
  [SERVERS.DEFAULT]: executeDefaultServer,
  [SERVERS.ONLINECOMPILER]: executeOnlineCompiler,
  [SERVERS.JDOODLE]: executeJDoodle,
  [SERVERS.CODAPI]: executeCodapi,
  [SERVERS.CE_JUDGE]: executeCEJudge,
  godbolt: executeGodbolt,
  wandbox: executeWandbox,
  local: executeLocalCode,
};

function hasOnlineCompilerKey() {
  return Boolean(process.env.ONLINECOMPILER_API_KEY?.trim() || process.env.ONLINECOMPILER_IO_API_KEY?.trim());
}

function hasJDoodleKeys() {
  return Boolean(process.env.JDOODLE_CLIENT_ID?.trim() && process.env.JDOODLE_CLIENT_SECRET?.trim());
}

export function getServersStatus() {
  return SERVER_METADATA.map((server) => {
    const needsKey =
      (server.id === SERVERS.ONLINECOMPILER && !hasOnlineCompilerKey()) ||
      (server.id === SERVERS.JDOODLE && !hasJDoodleKeys());

    return {
      ...server,
      currentStatus: 'online',
      isConfigured: !needsKey,
      statusDetails: needsKey
        ? `${server.name} - Auto-Failover Active (optional API key not set)`
        : `${server.name} - Online & Active`,
    };
  });
}

function buildFallbackCandidates(excludedId, canonicalLang, stdin) {
  // If default server already ran the entire cascade, avoid duplicate waits
  if (excludedId === SERVERS.DEFAULT) return [];

  const hasStdin = Boolean(stdin && String(stdin).length > 0);
  const ordered = [];

  if (isLocalExecutionSupported(canonicalLang)) ordered.push('local');
  if (hasOnlineCompilerKey()) ordered.push(SERVERS.ONLINECOMPILER);
  ordered.push('godbolt');
  ordered.push('wandbox');
  ordered.push(SERVERS.CE_JUDGE);
  if (!hasStdin) ordered.push(SERVERS.CODAPI);
  if (hasJDoodleKeys()) ordered.push(SERVERS.JDOODLE);

  return Array.from(new Set(ordered)).filter((id) => id !== excludedId && ADAPTER_REGISTRY[id]);
}

export async function executeCode({
  serverId,
  server,
  language,
  code,
  stdin = '',
  autoFallback = true,
}) {
  const chosenServer = serverId || server || SERVERS.DEFAULT;
  const normalizedServerId = String(chosenServer).toLowerCase().trim();
  const canonicalLang = normalizeLanguage(language);

  if (!code || !code.trim()) {
    throw new Error('No source code provided for execution.');
  }
  if (!canonicalLang) {
    throw new Error('Programming language must be specified.');
  }

  const sanitizedCode = cleanSourceCode(code, canonicalLang);
  const adapter = ADAPTER_REGISTRY[normalizedServerId] || ADAPTER_REGISTRY[SERVERS.DEFAULT];
  const targetServerMeta = SERVER_METADATA.find((s) => s.id === normalizedServerId) || SERVER_METADATA[0];

  try {
    if (normalizedServerId === SERVERS.ONLINECOMPILER && !hasOnlineCompilerKey()) {
      throw new Error('ONLINECOMPILER_API_KEY not configured — routing to live backup cluster.');
    }
    if (normalizedServerId === SERVERS.JDOODLE && !hasJDoodleKeys()) {
      throw new Error('JDOODLE credentials not configured — routing to live backup cluster.');
    }

    const result = await adapter(sanitizedCode, canonicalLang, stdin);

    return {
      success: result.success,
      requestedServer: normalizedServerId,
      usedServer: result.serverId || normalizedServerId,
      usedServerName: result.serverName || targetServerMeta.name,
      fallbackOccurred: false,
      fallbackReason: null,
      warning: null,
      stdout: result.stdout || '',
      stderr: result.stderr || '',
      compileError: result.compileError || '',
      output: result.output || '',
      exitCode: result.exitCode ?? (result.success ? 0 : 1),
      time: result.time,
      memory: result.memory,
      engineDetail: result.engineDetail,
      status: result.status || (result.success ? 'success' : result.compileError ? 'compilation_error' : 'runtime_error'),
    };
  } catch (primaryError) {
    const isMissingConfig = /not configured|API key/i.test(primaryError.message || '');
    console.warn(`[Execution issue on '${targetServerMeta.name}']:`, primaryError.message);

    // Always rescue unconfigured API-key errors even if a stale client sends autoFallback=false
    if (!autoFallback && !isMissingConfig) {
      throw primaryError;
    }

    const fallbackCandidates = buildFallbackCandidates(normalizedServerId, canonicalLang, stdin);
    let fallbackResult = null;
    let fallbackServerId = null;
    const errors = [`${targetServerMeta.name}: ${primaryError.message}`];

    for (const candId of fallbackCandidates) {
      try {
        const candAdapter = ADAPTER_REGISTRY[candId];
        fallbackResult = await candAdapter(sanitizedCode, canonicalLang, stdin);
        fallbackServerId = candId;
        break;
      } catch (fbErr) {
        errors.push(`${candId}: ${fbErr.message}`);
        console.warn(`[Fallback server '${candId}' error]:`, fbErr.message);
      }
    }

    if (fallbackResult) {
      const nameMap = { godbolt: 'Compiler Explorer (Godbolt)', wandbox: 'Wandbox Compiler Node', local: 'Host Native Sandbox' };
      const fallbackMeta = SERVER_METADATA.find((s) => s.id === fallbackServerId) || { name: nameMap[fallbackServerId] || 'Cloud Backup Node' };

      return {
        success: fallbackResult.success,
        requestedServer: normalizedServerId,
        usedServer: fallbackResult.serverId || fallbackServerId,
        usedServerName: fallbackResult.serverName || fallbackMeta.name,
        fallbackOccurred: true,
        fallbackReason: primaryError.message,
        warning: `Executed via ${fallbackMeta.name}`,
        stdout: fallbackResult.stdout || '',
        stderr: fallbackResult.stderr || '',
        compileError: fallbackResult.compileError || '',
        output: fallbackResult.output || '',
        exitCode: fallbackResult.exitCode ?? (fallbackResult.success ? 0 : 1),
        time: fallbackResult.time,
        memory: fallbackResult.memory,
        engineDetail: fallbackResult.engineDetail,
        status: fallbackResult.status || (fallbackResult.success ? 'success' : fallbackResult.compileError ? 'compilation_error' : 'runtime_error'),
      };
    }

    const summary = errors.join(' | ');
    return {
      success: false,
      requestedServer: normalizedServerId,
      usedServer: normalizedServerId,
      usedServerName: targetServerMeta.name,
      fallbackOccurred: false,
      fallbackReason: primaryError.message,
      output: `❌ All compiler servers failed:\n${summary}`,
      error: summary,
      status: 'server_error',
      exitCode: 1,
    };
  }
}
