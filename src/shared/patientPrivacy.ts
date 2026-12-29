export interface PiiVaultEntry {
  vaultKey: string;
  noRm?: string;
  namaPasien?: string;
  namaIbu?: string;
  namaBayi?: string;
  nik?: string;
  updatedAt: string;
}

export type PiiVaultMap = Record<string, PiiVaultEntry>;

const CLINICAL_PREFIXES = new Set([
  'tn',
  'tn.',
  'ny',
  'ny.',
  'nn',
  'nn.',
  'an',
  'an.',
  'by',
  'by.',
  'bayi',
  'sdr',
  'sdr.',
  'sdri',
  'sdri.',
  'h',
  'h.',
  'hj',
  'hj.',
  'bpk',
  'bpk.',
  'ibu',
  'dr',
  'dr.',
  'drg',
  'drg.',
  'prof',
  'prof.',
  'kh',
  'kh.',
  'ir',
  'ir.',
]);

const PLACEHOLDER_VALUES = new Set(['', '-', '--', 'nihil', 'kosong', 'n/a', 'na', 'tidak ada']);

const SKIP_CONTAINER_KEYS = new Set([
  'users',
  'rolePermissions',
  'master',
  'targets',
  'staff',
  'polis',
  'references',
  'referensi',
  'ref',
  'kamarOk',
  'tindakan',
  'masterTests',
  'masterRows',
  'signatories',
  'components',
  'utdSources',
  'settings',
  'dokterList',
  'staffList',
  'pemeriksaan',
  'modalitasList',
  'permissions',
  'byUnit',
  'top10Exams',
  'byAlasanReject',
]);

export function isAlreadyMasked(value: string | null | undefined): boolean {
  const s = String(value || '').trim();
  if (!s) return false;
  return /\*{2,}/.test(s) || /(?:^|\s)[A-Za-z]\*(?:\s|$)/.test(s);
}

export function isMeaningfulPii(value: string | null | undefined): boolean {
  const s = String(value || '').trim();
  if (!s) return false;
  if (PLACEHOLDER_VALUES.has(s.toLowerCase())) return false;
  return !isAlreadyMasked(s);
}

function maskSingleWord(token: string): string {
  if (!token) return token;
  if (isAlreadyMasked(token)) return token;
  const lower = token.toLowerCase();
  if (CLINICAL_PREFIXES.has(lower)) return token;

  // Preserve leading/trailing punctuation such as parentheses or commas
  const match = token.match(/^([^A-Za-z0-9]*)([A-Za-z0-9À-ÿ'-]+)([^A-Za-z0-9]*)$/);
  if (!match) return token;
  const [, lead, core, trail] = match;
  if (!core) return token;
  if (CLINICAL_PREFIXES.has(core.toLowerCase())) return token;

  const len = core.length;
  if (len === 1) return `${lead}${core}*${trail}`;
  if (len === 2) return `${lead}${core[0]}*${trail}`;
  const visible = core.slice(0, 2);
  return `${lead}${visible}${'*'.repeat(len - 2)}${trail}`;
}

/**
 * Sensor sebagian huruf nama pasien:
 * - Mempertahankan awalan klinis standar (Tn., Ny., An., By., Bayi, H., Hj., dll.)
 * - Menampilkan 2 huruf pertama tiap kata nama dan mengganti sisanya dengan '*'
 *   Contoh: "Tn. Ahmad Subarjo" -> "Tn. Ah*** Su*****"
 *           "By. Ny. Siti Aminah" -> "By. Ny. Si** Am****"
 */
export function maskPatientName(raw: string | null | undefined): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (PLACEHOLDER_VALUES.has(s.toLowerCase())) return s;
  if (isAlreadyMasked(s)) return s;

  const tokens = s.split(/\s+/);
  let maskedWordCount = 0;
  const out = tokens.map((tok, idx) => {
    // If token is a prefix and there are still tokens after it, keep prefix intact
    const isPrefix = CLINICAL_PREFIXES.has(tok.toLowerCase());
    if (isPrefix && idx < tokens.length - 1) {
      return tok;
    }
    // Keep Roman numerals or label suffixes like (Gemelli) partially masked too
    maskedWordCount += 1;
    return maskSingleWord(tok);
  });

  if (maskedWordCount === 0 && out.length > 0) {
    out[out.length - 1] = maskSingleWord(out[out.length - 1]);
  }
  return out.join(' ');
}

/**
 * Sensor NIK: tampilkan 4 digit awal & 4 digit akhir, sisanya disensor '*'
 * Contoh: "3215011205750001" -> "3215********0001"
 */
export function maskNik(raw: string | null | undefined): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (PLACEHOLDER_VALUES.has(s.toLowerCase())) return s;
  if (isAlreadyMasked(s)) return s;

  const compact = s.replace(/\s+/g, '');
  if (compact.length >= 10) {
    const start = compact.slice(0, 4);
    const end = compact.slice(-4);
    return `${start}${'*'.repeat(Math.max(4, compact.length - 8))}${end}`;
  }
  if (compact.length >= 5) {
    const start = compact.slice(0, 2);
    const end = compact.slice(-1);
    return `${start}${'*'.repeat(Math.max(2, compact.length - 3))}${end}`;
  }
  return '*'.repeat(Math.max(2, compact.length));
}

export function normalizeRmKey(noRm: string | null | undefined): string {
  const clean = String(noRm || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return clean ? `RM:${clean}` : '';
}

export function buildMaskFingerprintKey(maskedName: string, dob?: string | null): string {
  const m = String(maskedName || '').trim().toLowerCase();
  if (!m) return '';
  const d = String(dob || '').trim().slice(0, 10);
  return `MASK:${m}|${d}`;
}

export function isIgdPatientObject(obj: Record<string, unknown>): boolean {
  return (
    typeof obj.name === 'string' &&
    ('mrNumber' in obj || 'flowStage' in obj || 'triage' in obj || 'arrivalMode' in obj)
  );
}

export function isIpiActivePatientObject(obj: Record<string, unknown>): boolean {
  return (
    typeof obj.nama === 'string' &&
    'noRm' in obj &&
    ('idEpisode' in obj || 'bedId' in obj || 'alatBantu' in obj)
  );
}

function extractRecordId(obj: Record<string, unknown>): string {
  const candidates = [
    obj.id,
    obj.idEpisode,
    obj.idOperasi,
    obj.idTransaksi,
    obj.idPonek,
    obj.idVk,
    obj.idAsuhan,
    obj.idAudit,
    obj.idLog,
    obj.idKritis,
    obj.idRujukan,
    obj.idVisit,
    obj.idObservasi,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return '';
}

function extractNoRm(obj: Record<string, unknown>): string {
  const candidates = [obj.noRm, obj.mrNumber, obj.noRmPasien, obj.noRmIbu];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim() && !PLACEHOLDER_VALUES.has(c.trim().toLowerCase())) {
      return c.trim();
    }
  }
  return '';
}

function extractDob(obj: Record<string, unknown>): string {
  const candidates = [obj.tanggalLahir, obj.tglLahir];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return '';
}

export function mergeVaultEntries(target: PiiVaultMap, entries: PiiVaultEntry[]): boolean {
  let changed = false;
  for (const entry of entries) {
    if (!entry.vaultKey) continue;
    const prev = target[entry.vaultKey];
    const next: PiiVaultEntry = {
      vaultKey: entry.vaultKey,
      noRm: entry.noRm || prev?.noRm,
      namaPasien: isMeaningfulPii(entry.namaPasien) ? entry.namaPasien!.trim() : prev?.namaPasien,
      namaIbu: isMeaningfulPii(entry.namaIbu) ? entry.namaIbu!.trim() : prev?.namaIbu,
      namaBayi: isMeaningfulPii(entry.namaBayi) ? entry.namaBayi!.trim() : prev?.namaBayi,
      nik: isMeaningfulPii(entry.nik) ? entry.nik!.trim() : prev?.nik,
      updatedAt: entry.updatedAt || new Date().toISOString(),
    };
    if (!next.namaPasien && !next.namaIbu && !next.namaBayi && !next.nik) continue;
    if (
      !prev ||
      prev.namaPasien !== next.namaPasien ||
      prev.namaIbu !== next.namaIbu ||
      prev.namaBayi !== next.namaBayi ||
      prev.nik !== next.nik ||
      prev.noRm !== next.noRm
    ) {
      target[entry.vaultKey] = next;
      changed = true;
    }
  }
  return changed;
}

function processPatientObjectForMask(
  obj: Record<string, unknown>,
  collected: PiiVaultEntry[] | null,
  nowIso: string
): void {
  const igd = isIgdPatientObject(obj);
  const ipiActive = isIpiActivePatientObject(obj);
  const hasPatientFields =
    typeof obj.namaPasien === 'string' ||
    typeof obj.namaIbu === 'string' ||
    typeof obj.namaBayi === 'string' ||
    typeof obj.nik === 'string' ||
    igd ||
    ipiActive;

  if (!hasPatientFields) return;

  const recId = extractRecordId(obj);
  const noRm = extractNoRm(obj);
  const noRmIbu = typeof obj.noRmIbu === 'string' ? obj.noRmIbu.trim() : '';
  const noRmBayi = typeof obj.noRmBayi === 'string' ? obj.noRmBayi.trim() : '';
  const dob = extractDob(obj);

  const rawNamaPasien =
    typeof obj.namaPasien === 'string'
      ? obj.namaPasien
      : igd && typeof obj.name === 'string'
        ? obj.name
        : ipiActive && typeof obj.nama === 'string'
          ? obj.nama
          : '';
  const rawNamaIbu = typeof obj.namaIbu === 'string' ? obj.namaIbu : '';
  const rawNamaBayi = typeof obj.namaBayi === 'string' ? obj.namaBayi : '';
  const rawNik = typeof obj.nik === 'string' ? obj.nik : '';

  const maskedNamaPasien = rawNamaPasien ? maskPatientName(rawNamaPasien) : '';
  const maskedNamaIbu = rawNamaIbu ? maskPatientName(rawNamaIbu) : '';
  const maskedNamaBayi = rawNamaBayi ? maskPatientName(rawNamaBayi) : '';
  const maskedNik = rawNik ? maskNik(rawNik) : '';

  if (collected) {
    const hasRealMain =
      isMeaningfulPii(rawNamaPasien) ||
      isMeaningfulPii(rawNamaIbu) ||
      isMeaningfulPii(rawNamaBayi) ||
      isMeaningfulPii(rawNik);

    if (hasRealMain) {
      const baseFields = {
        noRm: noRm || noRmIbu || noRmBayi || undefined,
        namaPasien: isMeaningfulPii(rawNamaPasien) ? rawNamaPasien.trim() : undefined,
        namaIbu: isMeaningfulPii(rawNamaIbu) ? rawNamaIbu.trim() : undefined,
        namaBayi: isMeaningfulPii(rawNamaBayi) ? rawNamaBayi.trim() : undefined,
        nik: isMeaningfulPii(rawNik) ? rawNik.trim() : undefined,
        updatedAt: nowIso,
      };

      const keys = new Set<string>();
      if (recId) keys.add(`ID:${recId}`);
      const rmKey = normalizeRmKey(noRm);
      if (rmKey) keys.add(rmKey);
      if (maskedNamaPasien) {
        const fp = buildMaskFingerprintKey(maskedNamaPasien, dob);
        if (fp) keys.add(fp);
      }

      for (const vaultKey of keys) {
        collected.push({ vaultKey, ...baseFields });
      }

      if (noRmIbu && isMeaningfulPii(rawNamaIbu)) {
        const ibuKey = normalizeRmKey(noRmIbu);
        if (ibuKey) {
          collected.push({
            vaultKey: ibuKey,
            noRm: noRmIbu,
            namaIbu: rawNamaIbu.trim(),
            namaPasien: rawNamaIbu.trim(),
            nik: isMeaningfulPii(rawNik) ? rawNik.trim() : undefined,
            updatedAt: nowIso,
          });
        }
      }

      if (noRmBayi && isMeaningfulPii(rawNamaBayi)) {
        const bayiKey = normalizeRmKey(noRmBayi);
        if (bayiKey) {
          collected.push({
            vaultKey: bayiKey,
            noRm: noRmBayi,
            namaBayi: rawNamaBayi.trim(),
            namaPasien: rawNamaBayi.trim(),
            updatedAt: nowIso,
          });
        }
      }

      if (maskedNamaIbu && isMeaningfulPii(rawNamaIbu)) {
        const fpIbu = buildMaskFingerprintKey(maskedNamaIbu, dob);
        if (fpIbu) {
          collected.push({
            vaultKey: fpIbu,
            noRm: noRmIbu || noRm || undefined,
            namaIbu: rawNamaIbu.trim(),
            nik: isMeaningfulPii(rawNik) ? rawNik.trim() : undefined,
            updatedAt: nowIso,
          });
        }
      }

      if (maskedNamaBayi && isMeaningfulPii(rawNamaBayi)) {
        const fpBayi = buildMaskFingerprintKey(maskedNamaBayi, dob);
        if (fpBayi) {
          collected.push({
            vaultKey: fpBayi,
            noRm: noRmBayi || undefined,
            namaBayi: rawNamaBayi.trim(),
            updatedAt: nowIso,
          });
        }
      }
    }
  }

  if (typeof obj.namaPasien === 'string' && obj.namaPasien.trim()) {
    obj.namaPasien = maskedNamaPasien;
  }
  if (igd && typeof obj.name === 'string' && obj.name.trim()) {
    obj.name = maskedNamaPasien;
  }
  if (ipiActive && typeof obj.nama === 'string' && obj.nama.trim()) {
    obj.nama = maskedNamaPasien;
  }
  if (typeof obj.namaIbu === 'string' && obj.namaIbu.trim()) {
    obj.namaIbu = maskedNamaIbu;
  }
  if (typeof obj.namaBayi === 'string' && obj.namaBayi.trim()) {
    obj.namaBayi = maskedNamaBayi;
  }
  if (typeof obj.nik === 'string' && obj.nik.trim()) {
    obj.nik = maskedNik;
  }
}

export function collectAndMaskPiiInPlace(root: unknown, collected: PiiVaultEntry[] | null): void {
  const nowIso = new Date().toISOString();
  const seen = new WeakSet<object>();

  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if (seen.has(node as object)) return;
    seen.add(node as object);

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        walk(node[i]);
      }
      return;
    }

    const obj = node as Record<string, unknown>;
    processPatientObjectForMask(obj, collected, nowIso);

    for (const key of Object.keys(obj)) {
      if (SKIP_CONTAINER_KEYS.has(key)) continue;
      const child = obj[key];
      if (child && typeof child === 'object') {
        walk(child);
      }
    }
  };

  walk(root);
}

export function collectAndMaskPiiClone<T>(value: T): { masked: T; entries: PiiVaultEntry[] } {
  const cloned = structuredClone(value);
  const entries: PiiVaultEntry[] = [];
  collectAndMaskPiiInPlace(cloned, entries);
  return { masked: cloned, entries };
}

export function maskPiiInPayload<T>(payload: T): T {
  if (!payload || typeof payload !== 'object') return payload;
  const cloned = structuredClone(payload);
  collectAndMaskPiiInPlace(cloned, null);
  return cloned;
}

function lookupVaultEntry(
  vaultMap: PiiVaultMap,
  recId: string,
  noRm: string,
  maskedName: string,
  dob: string
): PiiVaultEntry | undefined {
  if (recId && vaultMap[`ID:${recId}`]) return vaultMap[`ID:${recId}`];
  const rmKey = normalizeRmKey(noRm);
  if (rmKey && vaultMap[rmKey]) return vaultMap[rmKey];
  if (maskedName) {
    const fp = buildMaskFingerprintKey(maskedName, dob);
    if (fp && vaultMap[fp]) return vaultMap[fp];
    const fpNoDob = buildMaskFingerprintKey(maskedName, '');
    if (fpNoDob && vaultMap[fpNoDob]) return vaultMap[fpNoDob];
  }
  return undefined;
}

export function hydratePiiInPayload<T>(payload: T, vaultMap: PiiVaultMap): T {
  if (!payload || typeof payload !== 'object') return payload;
  if (!vaultMap || Object.keys(vaultMap).length === 0) return payload;

  const cloned = structuredClone(payload);
  const seen = new WeakSet<object>();

  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if (seen.has(node as object)) return;
    seen.add(node as object);

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        walk(node[i]);
      }
      return;
    }

    const obj = node as Record<string, unknown>;
    const igd = isIgdPatientObject(obj);
    const ipiActive = isIpiActivePatientObject(obj);
    const hasPatientFields =
      typeof obj.namaPasien === 'string' ||
      typeof obj.namaIbu === 'string' ||
      typeof obj.namaBayi === 'string' ||
      typeof obj.nik === 'string' ||
      igd ||
      ipiActive;

    if (hasPatientFields) {
      const recId = extractRecordId(obj);
      const noRm = extractNoRm(obj);
      const noRmIbu = typeof obj.noRmIbu === 'string' ? obj.noRmIbu.trim() : '';
      const noRmBayi = typeof obj.noRmBayi === 'string' ? obj.noRmBayi.trim() : '';
      const dob = extractDob(obj);

      const mainMasked =
        typeof obj.namaPasien === 'string'
          ? obj.namaPasien
          : igd && typeof obj.name === 'string'
            ? obj.name
            : ipiActive && typeof obj.nama === 'string'
              ? obj.nama
              : '';

      const entry = lookupVaultEntry(vaultMap, recId, noRm, mainMasked, dob);

      if (entry) {
        const realMain = entry.namaPasien || entry.namaIbu || entry.namaBayi;
        if (typeof obj.namaPasien === 'string' && realMain) {
          obj.namaPasien = realMain;
        }
        if (igd && typeof obj.name === 'string' && realMain) {
          obj.name = realMain;
        }
        if (ipiActive && typeof obj.nama === 'string' && realMain) {
          obj.nama = realMain;
        }
        if (typeof obj.nik === 'string' && obj.nik.trim() && entry.nik) {
          obj.nik = entry.nik;
        }
      }

      if (typeof obj.namaIbu === 'string' && obj.namaIbu.trim()) {
        const ibuEntry =
          lookupVaultEntry(vaultMap, recId, noRmIbu || noRm, obj.namaIbu, dob) || entry;
        const realIbu = ibuEntry?.namaIbu || ibuEntry?.namaPasien;
        if (realIbu) obj.namaIbu = realIbu;
        if (typeof obj.nik === 'string' && obj.nik.trim() && ibuEntry?.nik) {
          obj.nik = ibuEntry.nik;
        }
      }

      if (typeof obj.namaBayi === 'string' && obj.namaBayi.trim()) {
        const bayiEntry =
          lookupVaultEntry(vaultMap, recId, noRmBayi, obj.namaBayi, dob) || entry;
        const realBayi = bayiEntry?.namaBayi || bayiEntry?.namaPasien;
        if (realBayi) obj.namaBayi = realBayi;
      }
    }

    for (const key of Object.keys(obj)) {
      if (SKIP_CONTAINER_KEYS.has(key)) continue;
      const child = obj[key];
      if (child && typeof child === 'object') {
        walk(child);
      }
    }
  };

  walk(cloned);
  return cloned;
}
