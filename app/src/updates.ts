import { APP_VERSION, REPO_URL } from './about';

/** The newest published release of Tally on GitHub. */
/** `apk` is there only when the release has an .apk file with a published SHA-256 to check it against. */
export type Release = { version: string; name: string; notes: string; url: string; apk?: { url: string; sha256: string; size: number } };

const API = `https://api.github.com/repos/${REPO_URL.replace('https://github.com/', '')}/releases/latest`;

/** 1 when `a` is newer than `b`, -1 when older, 0 when the same. Ignores a leading "v" and anything after a dash. */
export function cmpVersion(a: string, b: string): number {
  const p = (v: string) => v.replace(/^v/i, '').split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}
export const isNewer = (v: string) => cmpVersion(v, APP_VERSION) > 0;

/** Release notes are Markdown. Show them as plain, readable lines. */
export function plainNotes(md: string): string {
  return md.replace(/\r/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s*(.+)$/gm, (_, h: string) => h.toUpperCase())
    .replace(/(\*\*|__|`)/g, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 4000);
}

/**
 * Asks GitHub for the latest release. This is the only network call in the app: a plain GET with nothing from the phone in it
 * (GitHub sees an IP address, as for any web request). Resolves to the release, 'none' when there is no release to read
 * (also what a private repo looks like), or 'error' when it could not be reached.
 */
export async function latestRelease(): Promise<Release | 'none' | 'error'> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(API, { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } });
    if (res.status === 404) return 'none';
    if (!res.ok) return 'error';
    const j = await res.json();
    const version = typeof j?.tag_name === 'string' ? j.tag_name.replace(/^v/i, '') : '';
    if (!/^\d+(\.\d+){0,3}/.test(version)) return 'none';
    // Only ever send the user to this project's own release page.
    const own = (u: unknown): u is string => typeof u === 'string' && u.toLowerCase().startsWith(`${REPO_URL.toLowerCase()}/`);
    const url = own(j.html_url) ? j.html_url : `${REPO_URL}/releases/latest`;
    const asset = Array.isArray(j.assets) ? j.assets.find((a: any) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk') && own(a.browser_download_url)) : undefined;
    const sha = typeof asset?.digest === 'string' ? /^sha256:([0-9a-f]{64})$/i.exec(asset.digest)?.[1] : undefined;
    return { version, name: typeof j.name === 'string' && j.name ? j.name : `Tally ${version}`, notes: plainNotes(typeof j.body === 'string' ? j.body : ''), url, ...(asset && sha ? { apk: { url: asset.browser_download_url, sha256: sha.toLowerCase(), size: Number(asset.size) || 0 } } : {}) };
  } catch { return 'error'; } finally { clearTimeout(timer); }
}
