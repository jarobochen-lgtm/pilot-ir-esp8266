export const GITHUB_REPO = 'jarobochen-lgtm/pilot-ir-esp8266';
export const RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

export type AppUpdateResult =
  | {
      status: 'update_available';
      latestVersion: string;
      tagName: string;
      releaseUrl: string;
      apkUrl: string | null;
      releaseName: string;
      body: string;
      publishedAt: string | null;
    }
  | {
      status: 'up_to_date';
      latestVersion: string;
      tagName: string;
      releaseUrl: string;
    }
  | { status: 'no_release' }
  | { status: 'rate_limited' }
  | { status: 'error'; httpStatus?: number };

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '').split(/[-+]/)[0] || '0';
}

export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a)
    .split('.')
    .map((part) => {
      const n = Number.parseInt(part, 10);
      return Number.isNaN(n) ? 0 : n;
    });
  const pb = normalizeVersion(b)
    .split('.')
    .map((part) => {
      const n = Number.parseInt(part, 10);
      return Number.isNaN(n) ? 0 : n;
    });
  const maxLen = Math.max(pa.length, pb.length);
  for (let i = 0; i < maxLen; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function isSafeGithubUrl(url: string | undefined): url is string {
  if (!url) return false;
  return /^https:\/\/(github\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)\//i.test(
    url.trim()
  );
}

export async function checkForAppUpdate(
  currentVersion: string,
  timeoutMs = 8000
): Promise<AppUpdateResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(LATEST_RELEASE_API, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (res.status === 404) {
      return { status: 'no_release' };
    }
    if (res.status === 403 || res.status === 429) {
      return { status: 'rate_limited' };
    }
    if (!res.ok) {
      return { status: 'error', httpStatus: res.status };
    }

    const data = (await res.json()) as GitHubReleasePayload;
    const tagName = (data.tag_name ?? '').trim();
    if (!tagName) {
      return { status: 'no_release' };
    }

    const latestVersion = normalizeVersion(tagName);
    const releaseUrl = isSafeGithubUrl(data.html_url) ? data.html_url : RELEASES_PAGE_URL;

    if (compareVersions(latestVersion, currentVersion) > 0) {
      const apkAsset = Array.isArray(data.assets)
        ? data.assets.find(
            (asset) =>
              typeof asset.name === 'string' &&
              /\.apk$/i.test(asset.name) &&
              isSafeGithubUrl(asset.browser_download_url)
          )
        : undefined;

      return {
        status: 'update_available',
        latestVersion,
        tagName,
        releaseUrl,
        apkUrl: apkAsset?.browser_download_url ?? null,
        releaseName: (data.name ?? tagName).trim(),
        body: (data.body ?? '').trim(),
        publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
      };
    }

    return {
      status: 'up_to_date',
      latestVersion,
      tagName,
      releaseUrl,
    };
  } catch {
    return { status: 'error' };
  } finally {
    window.clearTimeout(timer);
  }
}
