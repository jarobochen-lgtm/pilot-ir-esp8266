import { IrDatabaseSource, RemoteDevice, IRMacro } from '../types/ir';
import { parseImportedDevicesText } from './deviceTransfer';

export const DEFAULT_IR_DATABASES: IrDatabaseSource[] = [
  {
    id: 'db-flipper-lucas',
    name: 'Flipper-IRDB (Lucaslhm)',
    url: 'https://github.com/Lucaslhm/Flipper-IRDB',
  },
  {
    id: 'db-flipper-official',
    name: 'Flipper Official IRDB',
    url: 'https://github.com/flipperdevices/IRDB',
  },
];

export interface DatabaseTreeEntry {
  path: string;
  name: string;
  category: string;
  folder: string;
  rawUrl: string;
  format: 'ir' | 'json';
}

export type ParsedDatabaseUrl =
  | {
      kind: 'github_repo';
      owner: string;
      repo: string;
      branch?: string;
      subPath?: string;
    }
  | {
      kind: 'direct_file';
      url: string;
      fileName: string;
    }
  | {
      kind: 'invalid';
      error: string;
    };

export function parseDatabaseUrl(rawInput: string): ParsedDatabaseUrl {
  const input = rawInput.trim();
  if (!input) {
    return { kind: 'invalid', error: 'Podaj adres URL bazy pilotów lub repozytorium GitHub.' };
  }

  // Shorthand: owner/repo
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input)) {
    const [owner, repo] = input.split('/');
    return { kind: 'github_repo', owner, repo: repo.replace(/\.git$/i, '') };
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return {
      kind: 'invalid',
      error: 'Nieprawidłowy adres URL. Użyj np. https://github.com/Lucaslhm/Flipper-IRDB',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'invalid', error: 'Dozwolone są tylko adresy http:// lub https://.' };
  }

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);

  // GitHub repo / tree / blob URL
  if (host === 'github.com' || host === 'www.github.com') {
    if (segments.length < 2) {
      return { kind: 'invalid', error: 'Link GitHub musi wskazywać repozytorium (owner/repo).' };
    }
    const owner = segments[0];
    const repo = segments[1].replace(/\.git$/i, '');

    if (segments[2] === 'blob' && segments.length >= 5) {
      const branch = segments[3];
      const filePath = segments.slice(4).map(encodeURIComponent).join('/');
      const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${filePath}`;
      return {
        kind: 'direct_file',
        url: rawUrl,
        fileName: decodeURIComponent(segments[segments.length - 1]),
      };
    }

    if (segments[2] === 'tree' && segments.length >= 4) {
      const branch = decodeURIComponent(segments[3]);
      const subPath = segments.slice(4).map(decodeURIComponent).join('/');
      return {
        kind: 'github_repo',
        owner,
        repo,
        branch,
        subPath: subPath || undefined,
      };
    }

    return { kind: 'github_repo', owner, repo };
  }

  // Raw GitHub file or any direct .ir / .json link
  const lastSeg = segments[segments.length - 1] ?? '';
  if (/\.(ir|json)$/i.test(lastSeg) || host === 'raw.githubusercontent.com') {
    return {
      kind: 'direct_file',
      url: parsed.toString(),
      fileName: decodeURIComponent(lastSeg || 'remote.ir'),
    };
  }

  return {
    kind: 'invalid',
    error: 'Wprowadź link do repozytorium GitHub (np. github.com/owner/repo) lub bezpośredni plik .ir / .json.',
  };
}

interface CachedTree {
  ts: number;
  branch: string;
  entries: DatabaseTreeEntry[];
}

const TREE_CACHE_TTL_MS = 10 * 60 * 1000;
const treeCache = new Map<string, CachedTree>();

function encodePathSegments(path: string): string {
  return path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function buildEntry(
  owner: string,
  repo: string,
  branch: string,
  fullPath: string,
  stripPrefix?: string
): DatabaseTreeEntry {
  const relative = stripPrefix && fullPath.startsWith(stripPrefix + '/')
    ? fullPath.slice(stripPrefix.length + 1)
    : fullPath;
  const parts = relative.split('/');
  const fileName = parts[parts.length - 1];
  const category = parts.length >= 2 ? parts[0] : 'Inne';
  const folder = parts.length >= 2 ? parts.slice(0, -1).join(' / ') : '';
  const format: 'ir' | 'json' = fileName.toLowerCase().endsWith('.json') ? 'json' : 'ir';
  return {
    path: fullPath,
    name: fileName.replace(/\.(ir|json)$/i, '').replace(/[_-]+/g, ' '),
    category,
    folder,
    rawUrl: `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodePathSegments(fullPath)}`,
    format,
  };
}

async function resolveDefaultBranch(owner: string, repo: string): Promise<string> {
  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { headers: { Accept: 'application/vnd.github+json' } }
  );
  if (res.status === 403 || res.status === 429) {
    throw new Error('Przekroczono limit zapytań GitHub API (60/h). Odczekaj chwilę lub wklej bezpośredni link do pliku .ir.');
  }
  if (!res.ok) {
    throw new Error(`Nie znaleziono repozytorium ${owner}/${repo} (HTTP ${res.status}).`);
  }
  const meta = (await res.json()) as { default_branch?: string };
  return meta.default_branch || 'main';
}

export async function fetchDatabaseEntries(
  url: string,
  forceRefresh = false
): Promise<
  | {
      ok: true;
      mode: 'repo' | 'direct';
      branch?: string;
      entries: DatabaseTreeEntry[];
      truncated?: boolean;
    }
  | { ok: false; error: string }
> {
  const parsed = parseDatabaseUrl(url);
  if (parsed.kind === 'invalid') {
    return { ok: false, error: parsed.error };
  }

  if (parsed.kind === 'direct_file') {
    const lower = parsed.fileName.toLowerCase();
    return {
      ok: true,
      mode: 'direct',
      entries: [
        {
          path: parsed.fileName,
          name: parsed.fileName.replace(/\.(ir|json)$/i, '').replace(/[_-]+/g, ' '),
          category: 'Plik',
          folder: '',
          rawUrl: parsed.url,
          format: lower.endsWith('.json') ? 'json' : 'ir',
        },
      ],
    };
  }

  const cacheKey = `${parsed.owner}/${parsed.repo}::${parsed.branch ?? ''}::${parsed.subPath ?? ''}`;
  const cached = treeCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < TREE_CACHE_TTL_MS) {
    return { ok: true, mode: 'repo', branch: cached.branch, entries: cached.entries };
  }

  try {
    const branch = parsed.branch ?? (await resolveDefaultBranch(parsed.owner, parsed.repo));
    const treeRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (treeRes.status === 403 || treeRes.status === 429) {
      return {
        ok: false,
        error: 'Przekroczono limit zapytań GitHub API (60/h). Odczekaj chwilę lub użyj bezpośredniego linku raw .ir.',
      };
    }
    if (!treeRes.ok) {
      return {
        ok: false,
        error: `Nie udało się pobrać listy plików z GitHuba (HTTP ${treeRes.status}).`,
      };
    }

    const data = (await treeRes.json()) as {
      tree?: { path?: string; type?: string }[];
      truncated?: boolean;
    };
    const prefix = parsed.subPath?.replace(/^\/+|\/+$/g, '');
    const entries: DatabaseTreeEntry[] = [];

    for (const node of data.tree ?? []) {
      if (node.type !== 'blob' || typeof node.path !== 'string') continue;
      if (prefix && !node.path.startsWith(prefix + '/')) continue;
      if (!/\.(ir|json)$/i.test(node.path)) continue;
      // Skip common non-remote metadata JSON files
      const base = node.path.split('/').pop()?.toLowerCase() ?? '';
      if (base === 'package.json' || base === 'package-lock.json' || base === 'tsconfig.json' || base.startsWith('.')) {
        continue;
      }
      entries.push(buildEntry(parsed.owner, parsed.repo, branch, node.path, prefix));
    }

    if (entries.length === 0) {
      return {
        ok: false,
        error: 'W podanym repozytorium nie znaleziono plików .ir ani .json.',
      };
    }

    treeCache.set(cacheKey, { ts: Date.now(), branch, entries });
    return {
      ok: true,
      mode: 'repo',
      branch,
      entries,
      truncated: !!data.truncated,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Błąd połączenia z bazą online. Sprawdź internet lub adres URL.',
    };
  }
}

export async function fetchAndParseDatabaseEntry(
  entry: DatabaseTreeEntry
): Promise<
  | { ok: true; devices: RemoteDevice[]; macros: IRMacro[]; fileName: string }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch(entry.rawUrl);
    if (!res.ok) {
      return { ok: false, error: `Nie udało się pobrać pliku (HTTP ${res.status}).` };
    }
    const text = await res.text();
    const fileName = entry.path.split('/').pop() || `${entry.name}.${entry.format}`;
    const parsed = parseImportedDevicesText(text, fileName);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    return {
      ok: true,
      devices: parsed.data.devices,
      macros: parsed.data.macros,
      fileName,
    };
  } catch {
    return {
      ok: false,
      error: 'Nie udało się pobrać pliku z sieci (błąd połączenia lub blokada CORS).',
    };
  }
}
