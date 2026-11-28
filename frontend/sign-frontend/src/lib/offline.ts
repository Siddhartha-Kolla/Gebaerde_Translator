import {
  deleteAsync,
  documentDirectory,
  downloadAsync,
  getInfoAsync,
  makeDirectoryAsync,
  moveAsync,
  readDirectoryAsync,
} from 'expo-file-system/legacy';

/** Videos of favourite translations, kept so they play without a connection. */
const DIR = documentDirectory ? `${documentDirectory}offline-videos/` : null;

/** Remote address -> local file, for every clip that is on the device. */
const local = new Map<string, string>();

/** The local copy of a clip, or null when it is not downloaded. */
export function localUriFor(url: string): string | null {
  return local.get(url) ?? null;
}

export type OfflineStats = { count: number; bytes: number; failed: number };

/** Stable file name for an address. Two 32-bit FNV-1a hashes make accidental clashes very unlikely. */
export function fileNameFor(url: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ url.length;
  for (let i = 0; i < url.length; i++) {
    const c = url.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x85ebca6b) >>> 0;
  }
  const extension = /\.(mp4|webm|mov)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase() ?? 'mp4';
  return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}.${extension}`;
}

/**
 * Make the device hold exactly the clips in `urls`: download what is missing, delete what is not
 * wanted any more (including half-finished downloads). Clips that fail to download are skipped and
 * tried again on the next call.
 */
export async function syncOfflineVideos(urls: string[]): Promise<OfflineStats> {
  if (!DIR) return { count: 0, bytes: 0, failed: 0 };

  await makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  const wanted = new Map(urls.map((url) => [fileNameFor(url), url]));
  const present = new Set(await readDirectoryAsync(DIR).catch(() => [] as string[]));

  for (const name of present) {
    if (!wanted.has(name)) await deleteAsync(`${DIR}${name}`, { idempotent: true }).catch(() => {});
  }

  let failed = 0;
  const missing = [...wanted].filter(([name]) => !present.has(name));
  // Two downloads at a time keeps the connection free for playback.
  for (let i = 0; i < missing.length; i += 2) {
    const results = await Promise.all(missing.slice(i, i + 2).map(([name, url]) => download(url, name)));
    failed += results.filter((ok) => !ok).length;
  }

  // Swap the lookup table in one step, so playback never sees a half-built one.
  const next = new Map<string, string>();
  let bytes = 0;
  for (const [name, url] of wanted) {
    const info = await getInfoAsync(`${DIR}${name}`).catch(() => null);
    if (info?.exists) {
      next.set(url, `${DIR}${name}`);
      bytes += info.size;
    }
  }
  local.clear();
  next.forEach((uri, url) => local.set(url, uri));
  return { count: next.size, bytes, failed };
}

async function download(url: string, name: string): Promise<boolean> {
  const part = `${DIR}${name}.part`;
  try {
    const result = await downloadAsync(url, part);
    if (result.status !== 200) throw new Error(`status ${result.status}`);
    await moveAsync({ from: part, to: `${DIR}${name}` });
    return true;
  } catch {
    await deleteAsync(part, { idempotent: true }).catch(() => {});
    return false;
  }
}
