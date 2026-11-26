import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isPidAlive } from '../shared.mjs';

const ACCOUNT_RPC = '/exa.language_server_pb.LanguageServerService/';
const groupLabels = { 'Gemini Models': 'Gemini', 'Claude and GPT models': 'Claude / GPT' };
const windowLabels = { '5h': '5 小时', weekly: '每周' };

export function readQuotaRows(response) {
  const groups = (response?.response ?? response)?.groups;
  if (!Array.isArray(groups)) return [];

  const rows = [];
  for (const group of groups) {
    if (typeof group?.displayName !== 'string' || !Array.isArray(group.buckets)) continue;
    const name = Object.hasOwn(groupLabels, group.displayName) ? groupLabels[group.displayName] : group.displayName;
    for (const bucket of group.buckets) {
      if (!Number.isFinite(bucket?.remainingFraction)) continue;
      const period = Object.hasOwn(windowLabels, bucket.window) ? windowLabels[bucket.window] : bucket.displayName;
      const resetAt = typeof bucket.resetTime === 'string' ? Date.parse(bucket.resetTime) : NaN;
      rows.push({
        label: typeof period === 'string' && period ? `${name} · ${period}` : name,
        remaining: Math.round(Math.min(1, Math.max(0, bucket.remainingFraction)) * 100),
        resetAt: Number.isFinite(resetAt) ? resetAt : null
      });
    }
  }
  return rows;
}

function readProfile(response) {
  const status = response?.userStatus;
  const name = typeof status?.name === 'string' ? status.name.trim() : '';
  const plan = [status?.userTier?.name, status?.planStatus?.planInfo?.planName]
    .find((value) => typeof value === 'string' && value.trim())?.trim() ?? '';
  return name || plan ? { name, plan } : null;
}

const emptyAccount = { profile: null, rows: [] };

async function fetchAccountQuota(channel) {
  const subdir = channel === 'insiders' ? 'antigravity-insiders' : 'antigravity';
  const dir = path.join(os.homedir(), '.gemini', subdir, 'daemon');
  const files = (await fs.readdir(dir)).filter((name) => /^hub_\d+\.json$/.test(name));
  const candidates = await Promise.all(files.map(async (name) => {
    const file = path.join(dir, name);
    const stat = await fs.stat(file).catch(() => null);
    return { file, mtime: stat?.mtimeMs ?? 0 };
  }));
  candidates.sort((a, b) => b.mtime - a.mtime);

  for (const { file } of candidates) {
    try {
      const { pid, httpPort, csrfToken } = JSON.parse(await fs.readFile(file, 'utf8'));
      if (!Number.isInteger(pid) || pid <= 0 || !isPidAlive(pid)) continue;
      if (!Number.isInteger(httpPort) || httpPort < 1 || httpPort > 65535 || !csrfToken || typeof csrfToken !== 'string') continue;
      const rpc = async (method) => {
        const response = await fetch(`http://127.0.0.1:${httpPort}${ACCOUNT_RPC}${method}`, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(3000),
          headers: {
            'Content-Type': 'application/json',
            'Connect-Protocol-Version': '1',
            'X-Codeium-Csrf-Token': csrfToken
          },
          body: '{}'
        });
        if (response.ok) return response.json();
        await response.body?.cancel();
        return null;
      };
      const [user, quota] = await Promise.all([
        rpc('GetUserStatus').catch(() => null),
        rpc('RetrieveUserQuotaSummary').catch(() => null)
      ]);
      if (user || quota) return { profile: readProfile(user), rows: readQuotaRows(quota) };
    } catch {}
  }
  return emptyAccount;
}

export function createAccountQuotaReader() {
  const cache = new Map();
  return (channel) => {
    const entry = cache.get(channel);
    if (entry?.pending || (entry && Date.now() < entry.expiresAt)) return entry.result;

    const next = { pending: true, expiresAt: 0 };
    next.result = fetchAccountQuota(channel).catch(() => emptyAccount).then((account) => {
      next.expiresAt = Date.now() + (account.rows.length ? 60_000 : 10_000);
      next.pending = false;
      return account;
    });
    cache.set(channel, next);
    return next.result;
  };
}
