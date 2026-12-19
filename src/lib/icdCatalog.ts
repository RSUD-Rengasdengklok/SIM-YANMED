import { RANAP_ICD10_LIST } from '../shared/ranap';

export type IcdKind = 'icd10' | 'icd9';

export interface IcdEntry {
  code: string;
  display: string;
  /** Khusus ICD-9-CM untuk kode duplikat: 1 = Kelompok, 2 = Tindakan */
  groupKind?: 1 | 2;
  /** Label tambahan opsional (mis. spesialisasi pada 25 ICD-10 tersering) */
  meta?: string;
  /** Flag untuk entri tersering lokal */
  isFrequent?: boolean;
  /** Indeks internal huruf kecil untuk pencarian cepat */
  codeLower: string;
  displayLower: string;
}

export interface IcdDataset {
  kind: IcdKind;
  version: string;
  total: number;
  entries: IcdEntry[];
}

export interface IcdSearchOptions {
  limit?: number;
  prefixFilter?: string;
}

export interface IcdSearchResult {
  items: IcdEntry[];
  totalMatches: number;
}

type RawIcdRow = [string, string] | [string, string, 1 | 2];

interface RawIcdPayload {
  version: string;
  total: number;
  items: RawIcdRow[];
}

const CACHE_NAME = 'sim-yanmed-icd-v1';

const DATASET_FILE: Record<IcdKind, string> = {
  icd10: 'data/icd10-2010.json',
  icd9: 'data/icd9cm-2010.json',
};

export const ICD_META: Record<
  IcdKind,
  { label: string; version: string; expectedTotal: number; placeholder: string }
> = {
  icd10: {
    label: 'ICD-10',
    version: 'ICD10_2010',
    expectedTotal: 18542,
    placeholder: 'Cari kode (mis. A91) atau diagnosis (mis. dengue)...',
  },
  icd9: {
    label: 'ICD-9-CM',
    version: 'ICD9CM_2010',
    expectedTotal: 4626,
    placeholder: 'Cari kode (mis. 47.09) atau tindakan (mis. cesarean)...',
  },
};

const QUICK_ICD10_ENTRIES: IcdEntry[] = RANAP_ICD10_LIST.map((item) => ({
  code: item.kode,
  display: item.nama,
  meta: item.spesialisasi,
  isFrequent: true,
  codeLower: item.kode.toLowerCase(),
  displayLower: item.nama.toLowerCase(),
}));

const QUICK_ICD9_ENTRIES: IcdEntry[] = [
  { code: '38.93', display: 'Venous catheterization, not elsewhere classified' },
  { code: '39.95', display: 'Hemodialysis' },
  { code: '47.09', display: 'Other appendectomy' },
  { code: '73.59', display: 'Other manually assisted delivery' },
  { code: '74.1', display: 'Low cervical cesarean section' },
  { code: '86.59', display: 'Closure of skin and subcutaneous tissue of other sites' },
  { code: '87.44', display: 'Routine chest x-ray, so described' },
  { code: '88.72', display: 'Diagnostic ultrasound of heart' },
  { code: '93.96', display: 'Other oxygen enrichment', groupKind: 1 as const },
  { code: '96.71', display: 'Continuous invasive mechanical ventilation for less than 96 consecutive hours' },
  { code: '99.04', display: 'Transfusion of packed cells' },
  { code: '99.18', display: 'Injection or infusion of electrolytes' },
  { code: '99.21', display: 'Injection of antibiotic' },
  { code: '99.29', display: 'Injection or infusion of other therapeutic or prophylactic substance' },
].map((item) => ({
  ...item,
  isFrequent: true,
  codeLower: item.code.toLowerCase(),
  displayLower: item.display.toLowerCase(),
}));

export function getQuickIcdEntries(kind: IcdKind): IcdEntry[] {
  return kind === 'icd10' ? QUICK_ICD10_ENTRIES : QUICK_ICD9_ENTRIES;
}

const memoryCache = new Map<IcdKind, IcdDataset>();
const inflightCache = new Map<IcdKind, Promise<IcdDataset>>();

function buildAssetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\/+/, '')}`;
}

function hydratePayload(kind: IcdKind, payload: RawIcdPayload): IcdDataset {
  const entries: IcdEntry[] = payload.items.map((row) => {
    const code = String(row[0] ?? '').trim();
    const display = String(row[1] ?? '').trim();
    const groupKind = row[2] === 1 || row[2] === 2 ? row[2] : undefined;
    return {
      code,
      display,
      groupKind,
      codeLower: code.toLowerCase(),
      displayLower: display.toLowerCase(),
    };
  });

  return {
    kind,
    version: payload.version || ICD_META[kind].version,
    total: entries.length,
    entries,
  };
}

export function getCachedIcdDataset(kind: IcdKind): IcdDataset | null {
  return memoryCache.get(kind) ?? null;
}

export async function loadIcdCatalog(kind: IcdKind, forceRetry = false): Promise<IcdDataset> {
  if (!forceRetry) {
    const cached = memoryCache.get(kind);
    if (cached) return cached;
    const inflight = inflightCache.get(kind);
    if (inflight) return inflight;
  }

  const url = buildAssetUrl(DATASET_FILE[kind]);

  const promise = (async (): Promise<IcdDataset> => {
    let response: Response | null = null;

    if (!forceRetry && typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await window.caches.open(CACHE_NAME);
        const hit = await cache.match(url);
        if (hit && hit.ok) {
          response = hit;
        }
      } catch {
        // Cache API opsional; abaikan jika browser membatasi akses storage
      }
    }

    if (!response) {
      const fetched = await fetch(url, { cache: 'force-cache' });
      if (!fetched.ok) {
        throw new Error(`Gagal memuat data master ${ICD_META[kind].label} (HTTP ${fetched.status}).`);
      }
      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const cache = await window.caches.open(CACHE_NAME);
          await cache.put(url, fetched.clone());
        } catch {
          // Lanjut memakai respons jaringan walau cache gagal
        }
      }
      response = fetched;
    }

    const payload = (await response.json()) as RawIcdPayload;
    if (!payload || !Array.isArray(payload.items)) {
      throw new Error(`Format berkas master ${ICD_META[kind].label} tidak valid.`);
    }

    const dataset = hydratePayload(kind, payload);
    memoryCache.set(kind, dataset);
    return dataset;
  })();

  inflightCache.set(kind, promise);
  try {
    return await promise;
  } finally {
    inflightCache.delete(kind);
  }
}

export function searchIcdCatalog(
  entries: IcdEntry[],
  rawQuery: string,
  options: IcdSearchOptions = {}
): IcdSearchResult {
  const limit = options.limit ?? 50;
  const prefixFilter = (options.prefixFilter ?? '').trim().toLowerCase();
  const q = rawQuery.trim().toLowerCase();

  if (!q) {
    if (!prefixFilter) {
      return {
        items: entries.slice(0, limit),
        totalMatches: entries.length,
      };
    }
    const filtered: IcdEntry[] = [];
    let totalMatches = 0;
    for (let i = 0; i < entries.length; i++) {
      const item = entries[i];
      if (item.codeLower.startsWith(prefixFilter)) {
        totalMatches++;
        if (filtered.length < limit) {
          filtered.push(item);
        }
      }
    }
    return { items: filtered, totalMatches };
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const b0: IcdEntry[] = []; // exact code
  const b1: IcdEntry[] = []; // code prefix
  const b2: IcdEntry[] = []; // display starts with / word prefix
  const b3: IcdEntry[] = []; // substring match
  let totalMatches = 0;

  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    if (prefixFilter && !item.codeLower.startsWith(prefixFilter)) continue;

    if (item.codeLower === q) {
      totalMatches++;
      b0.push(item);
      continue;
    }

    if (item.codeLower.startsWith(q)) {
      totalMatches++;
      if (b1.length < limit) b1.push(item);
      continue;
    }

    let allMatch = true;
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (!item.codeLower.includes(tok) && !item.displayLower.includes(tok)) {
        allMatch = false;
        break;
      }
    }
    if (!allMatch) continue;

    totalMatches++;
    const idx = item.displayLower.indexOf(q);
    if (idx === 0 || (idx > 0 && /[\s(,/-]/.test(item.displayLower[idx - 1]))) {
      if (b2.length < limit) b2.push(item);
    } else if (b3.length < limit) {
      b3.push(item);
    }
  }

  const items: IcdEntry[] = [];
  for (const bucket of [b0, b1, b2, b3]) {
    for (let i = 0; i < bucket.length && items.length < limit; i++) {
      items.push(bucket[i]);
    }
    if (items.length >= limit) break;
  }

  return { items, totalMatches };
}

/**
 * Helper penanda terstruktur pada catatan/field eksisting (tanpa migrasi SQL baru):
 * - ICD-10 (semua unit di RecordModal): disimpan di awal `catatanKlinis` -> `[ICD-10: A91] ...`
 * - ICD-9-CM (khusus RM & IBS): disimpan di awal `nilaiTambahan` -> `[ICD-9-CM: 47.09] ...`
 */
const ICD10_TAG_RE = /^\[ICD-10:\s*([A-Za-z0-9.]+)\]\s*([^\n·|]*)(?:\s*[·|]\s*)?/;
const ICD9_TAG_RE = /^\[ICD-9-CM:\s*([A-Za-z0-9.]+)\]\s*([^\n·|]*)(?:\s*[·|]\s*)?/;

export function parseIcdTagFromText(
  kind: IcdKind,
  text: string
): { code: string; display: string; remainder: string } | null {
  if (!text) return null;
  const re = kind === 'icd10' ? ICD10_TAG_RE : ICD9_TAG_RE;
  const match = text.trim().match(re);
  if (!match) return null;
  return {
    code: match[1].trim(),
    display: match[2].trim(),
    remainder: text.trim().slice(match[0].length).trim(),
  };
}

export function applyIcdTagToText(
  kind: IcdKind,
  currentText: string,
  entry: { code: string; display: string } | null
): string {
  const existing = parseIcdTagFromText(kind, currentText);
  const baseText = existing ? existing.remainder : currentText.trim();
  if (!entry) return baseText;
  const prefix = kind === 'icd10' ? 'ICD-10' : 'ICD-9-CM';
  const tag = `[${prefix}: ${entry.code}] ${entry.display}`;
  return baseText ? `${tag} · ${baseText}` : tag;
}
