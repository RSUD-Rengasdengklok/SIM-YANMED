import { supabase } from './supabase';
import type { ServiceRecord, UserProfile } from '../shared/types';
import {
  AHRQ_QUESTIONS,
  computeAhrqAnalytics,
  computeIkpRiskGrading,
  evaluatePmkpTarget,
  PMKP_GOVERNANCE,
  PMKP_INDICATOR_MAP,
  PMKP_INDICATORS,
  PMKP_UNIT_MAP,
  type IkpInvestigationStatus,
  type IkpJenis,
  type PmkpAutoMetric,
  type PmkpComputedIndicator,
  type PmkpCultureSurveyResponse,
  type PmkpIkpReport,
  type PmkpMonthlyEntry,
  type PmkpPdsaDecision,
  type PmkpStateBundle,
  type PmkpValidationStatus,
} from '../shared/pmkp';
import { createInitialPmkpSeed } from '../shared/pmkpSeed';
import { computeRajalPmkpSyncMetrics } from '../shared/rajal';
import { getCachedRajalStateForPmkp } from './rajalSupabase';
import { computePonekPmkpSyncMetrics } from '../shared/ponek';
import { getCachedPonekStateForPmkp } from './ponekSupabase';

const LOCAL_FALLBACK_KEY = 'sim_yanmed_pmkp_local_fallback_v1';
const SEEDED_SB_KEY = 'sim_yanmed_pmkp_seeded_sb_v1';

const PMKP_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const PMKP_MONTH_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const PMKP_CHECK_TO_INDICATORS: Record<string, string[]> = {
  kebersihan_tangan: ['INM-01', 'IMPRS-05'],
  apd_patuh: ['INM-02'],
  identifikasi_pasien: ['INM-03', 'IMPRS-01'],
  sc_cito_30m: ['INM-04', 'IMPRS-07', 'IMU-VK-01'],
  rajal_tunggu_60m: ['INM-05', 'IMPRS-09', 'IMU-RJ-01'],
  rajal_buka_0800: ['IMU-RJ-02'],
  elektif_tunda_1j: ['INM-06'],
  visite_0600_1400: ['INM-07'],
  ranap_asesmen_24j: ['IMU-RI-01'],
  lab_kritis_30m: ['INM-08', 'IMPRS-02', 'IMU-LAB-01'],
  lab_tat_tepat: ['IMU-LAB-02'],
  lab_needlestick_nihil: ['IMU-LAB-03'],
  fornas_patuh: ['INM-09'],
  cp_patuh: ['INM-10'],
  jatuh_upaya_patuh: ['INM-11', 'IMPRS-06'],
  komplain_tepat: ['INM-12'],
  far_double_check: ['IMPRS-03', 'IMU-FAR-01'],
  far_zero_dispensing: ['IMU-FAR-02'],
  ibs_ssc_patuh: ['IMPRS-04', 'IMU-IBS-01'],
  ibs_no_benda_asing: ['IMU-IBS-02'],
  igd_respon_5m: ['IMU-IGD-01'],
  vk_peb_protap: ['IMU-VK-02'],
  giz_tepat_waktu: ['IMU-GIZ-01'],
  giz_tepat_diet: ['IMU-GIZ-02'],
  giz_sisa_20: ['IMU-GIZ-03'],
  rad_thorax_24h: ['IMU-RAD-01'],
  rad_reject_foto: ['IMU-RAD-02'],
  rm_resume_24j: ['IMU-RM-01'],
  rm_coding_harian: ['IMU-RM-02'],
  cssd_alkes_jadwal: ['IMU-CSSD-01'],
  pjz_dekontaminasi: ['IMU-PJZ-01'],
};

let fallbackActive = false;
let fallbackCache: PmkpStateBundle | null = null;

function isValidYearMonth(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(val);
}

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [yStr, mStr] = ym.split('-');
  const total = Number(yStr) * 12 + (Number(mStr) - 1) + deltaMonths;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

function formatMonthLabelIndo(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${PMKP_MONTH_LONG[idx] || m} ${y}`;
}

function maskPatientName(name: string): string {
  const clean = name.trim();
  if (!clean) return 'Anonim';
  if (/^(Tn|Ny|An|By|Sdr|Sdri)\.\s*[A-Z]\./i.test(clean)) return clean;
  const parts = clean.split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 3)
    .map((p) => `${p[0].toUpperCase()}.`)
    .join('');
  return `Pasien ${initials}`;
}

function maskMrNumber(mr: string): string {
  const clean = mr.trim();
  if (!clean) return 'RM-****';
  if (clean.includes('****')) return clean;
  const tail = clean.slice(-2);
  return `RM-****${tail}`;
}

function isMissingRelation(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42501' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('permission denied')
  );
}

function loadFallbackState(): PmkpStateBundle {
  if (fallbackCache) return fallbackCache;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PmkpStateBundle;
        if (parsed && parsed.entries && Array.isArray(parsed.ikpReports) && Array.isArray(parsed.cultureSurveys)) {
          fallbackCache = parsed;
          return fallbackCache;
        }
      }
    } catch {
      // ignore corrupted cache and reseed
    }
  }
  fallbackCache = createInitialPmkpSeed();
  saveFallbackState(fallbackCache);
  return fallbackCache;
}

function saveFallbackState(next: PmkpStateBundle): void {
  fallbackCache = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
}

async function loadStateFromSupabase(): Promise<PmkpStateBundle> {
  if (fallbackActive || !supabase) return loadFallbackState();

  const [entriesRes, ikpRes, cultureRes] = await Promise.all([
    supabase.from('pmkp_entries').select('id, payload'),
    supabase.from('pmkp_ikp_reports').select('id, payload'),
    supabase.from('pmkp_culture_surveys').select('id, payload'),
  ]);

  if (isMissingRelation(entriesRes.error) || isMissingRelation(ikpRes.error) || isMissingRelation(cultureRes.error)) {
    fallbackActive = true;
    return loadFallbackState();
  }

  if (entriesRes.error) throw new Error(entriesRes.error.message);
  if (ikpRes.error) throw new Error(ikpRes.error.message);
  if (cultureRes.error) throw new Error(cultureRes.error.message);

  const entryRows = (entriesRes.data || []) as Array<{ id: string; payload: PmkpMonthlyEntry }>;
  const ikpRows = (ikpRes.data || []) as Array<{ id: string; payload: PmkpIkpReport }>;
  const cultureRows = (cultureRes.data || []) as Array<{ id: string; payload: PmkpCultureSurveyResponse }>;

  const isEmpty = entryRows.length === 0 && ikpRows.length === 0 && cultureRows.length === 0;
  const alreadySeeded = typeof window !== 'undefined' && window.localStorage.getItem(SEEDED_SB_KEY) === '1';

  if (isEmpty && !alreadySeeded) {
    const seed = createInitialPmkpSeed();
    const entryInserts = Object.values(seed.entries).map((e) => ({
      id: e.id,
      indicator_id: e.indicatorId,
      month: e.month,
      payload: e,
      updated_at: e.updatedAt || new Date().toISOString(),
    }));
    const ikpInserts = seed.ikpReports.map((r) => ({
      id: r.id,
      incident_date: r.incidentDate,
      risk_band: r.riskBand,
      investigation_status: r.investigationStatus,
      payload: r,
      updated_at: r.updatedAt || new Date().toISOString(),
    }));
    const cultureInserts = seed.cultureSurveys.map((c) => ({
      id: c.id,
      period_year: c.periodYear,
      payload: c,
      submitted_at: c.submittedAt,
    }));

    const [eSeed, iSeed, cSeed] = await Promise.all([
      supabase.from('pmkp_entries').upsert(entryInserts),
      supabase.from('pmkp_ikp_reports').upsert(ikpInserts),
      supabase.from('pmkp_culture_surveys').upsert(cultureInserts),
    ]);

    if (isMissingRelation(eSeed.error) || isMissingRelation(iSeed.error) || isMissingRelation(cSeed.error)) {
      fallbackActive = true;
      return loadFallbackState();
    }

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SEEDED_SB_KEY, '1');
    }
    return seed;
  }

  const entries: Record<string, PmkpMonthlyEntry> = {};
  for (const row of entryRows) {
    if (row?.payload && row.id) entries[row.id] = row.payload;
  }
  return {
    entries,
    ikpReports: ikpRows.map((r) => r.payload).filter(Boolean),
    cultureSurveys: cultureRows.map((c) => c.payload).filter(Boolean),
  };
}

async function upsertEntry(entry: PmkpMonthlyEntry): Promise<void> {
  if (fallbackActive || !supabase) {
    const st = loadFallbackState();
    st.entries[entry.id] = entry;
    saveFallbackState(st);
    return;
  }
  const { error } = await supabase.from('pmkp_entries').upsert({
    id: entry.id,
    indicator_id: entry.indicatorId,
    month: entry.month,
    payload: entry,
    updated_at: entry.updatedAt || new Date().toISOString(),
  });
  if (isMissingRelation(error)) {
    fallbackActive = true;
    const st = loadFallbackState();
    st.entries[entry.id] = entry;
    saveFallbackState(st);
    return;
  }
  if (error) throw new Error(error.message);
}

async function deleteEntry(key: string): Promise<void> {
  if (fallbackActive || !supabase) {
    const st = loadFallbackState();
    delete st.entries[key];
    saveFallbackState(st);
    return;
  }
  const { error } = await supabase.from('pmkp_entries').delete().eq('id', key);
  if (isMissingRelation(error)) {
    fallbackActive = true;
    const st = loadFallbackState();
    delete st.entries[key];
    saveFallbackState(st);
    return;
  }
  if (error) throw new Error(error.message);
}

async function upsertIkp(report: PmkpIkpReport): Promise<void> {
  if (fallbackActive || !supabase) {
    const st = loadFallbackState();
    const idx = st.ikpReports.findIndex((r) => r.id === report.id);
    if (idx === -1) st.ikpReports.unshift(report);
    else st.ikpReports[idx] = report;
    saveFallbackState(st);
    return;
  }
  const { error } = await supabase.from('pmkp_ikp_reports').upsert({
    id: report.id,
    incident_date: report.incidentDate,
    risk_band: report.riskBand,
    investigation_status: report.investigationStatus,
    payload: report,
    updated_at: report.updatedAt || new Date().toISOString(),
  });
  if (isMissingRelation(error)) {
    fallbackActive = true;
    const st = loadFallbackState();
    const idx = st.ikpReports.findIndex((r) => r.id === report.id);
    if (idx === -1) st.ikpReports.unshift(report);
    else st.ikpReports[idx] = report;
    saveFallbackState(st);
    return;
  }
  if (error) throw new Error(error.message);
}

async function deleteIkp(id: string): Promise<void> {
  if (fallbackActive || !supabase) {
    const st = loadFallbackState();
    st.ikpReports = st.ikpReports.filter((r) => r.id !== id);
    saveFallbackState(st);
    return;
  }
  const { error } = await supabase.from('pmkp_ikp_reports').delete().eq('id', id);
  if (isMissingRelation(error)) {
    fallbackActive = true;
    const st = loadFallbackState();
    st.ikpReports = st.ikpReports.filter((r) => r.id !== id);
    saveFallbackState(st);
    return;
  }
  if (error) throw new Error(error.message);
}

async function insertCulture(resp: PmkpCultureSurveyResponse): Promise<void> {
  if (fallbackActive || !supabase) {
    const st = loadFallbackState();
    st.cultureSurveys.unshift(resp);
    saveFallbackState(st);
    return;
  }
  const { error } = await supabase.from('pmkp_culture_surveys').insert({
    id: resp.id,
    period_year: resp.periodYear,
    payload: resp,
    submitted_at: resp.submittedAt,
  });
  if (isMissingRelation(error)) {
    fallbackActive = true;
    const st = loadFallbackState();
    st.cultureSurveys.unshift(resp);
    saveFallbackState(st);
    return;
  }
  if (error) throw new Error(error.message);
}

async function deleteCulture(id: string): Promise<void> {
  if (fallbackActive || !supabase) {
    const st = loadFallbackState();
    st.cultureSurveys = st.cultureSurveys.filter((c) => c.id !== id);
    saveFallbackState(st);
    return;
  }
  const { error } = await supabase.from('pmkp_culture_surveys').delete().eq('id', id);
  if (isMissingRelation(error)) {
    fallbackActive = true;
    const st = loadFallbackState();
    st.cultureSurveys = st.cultureSurveys.filter((c) => c.id !== id);
    saveFallbackState(st);
    return;
  }
  if (error) throw new Error(error.message);
}

function computePmkpAutoMetricsForMonth(month: string, records: ServiceRecord[]): Map<string, PmkpAutoMetric> {
  const acc = new Map<string, { num: number; den: number; sources: Set<string> }>();
  const add = (id: string, numInc: number, denInc: number, src: string) => {
    const cur = acc.get(id) || { num: 0, den: 0, sources: new Set<string>() };
    cur.num += numInc;
    cur.den += denInc;
    cur.sources.add(src);
    acc.set(id, cur);
  };

  const monthRecords = records.filter((r) => String(r.tanggalMasuk || '').startsWith(month));

  for (const r of monthRecords) {
    if (r.pmkpChecks && typeof r.pmkpChecks === 'object') {
      for (const [checkKey, val] of Object.entries(r.pmkpChecks)) {
        if (typeof val !== 'boolean') continue;
        const targets = PMKP_CHECK_TO_INDICATORS[checkKey];
        if (!targets) continue;
        for (const indId of targets) {
          add(indId, val ? 1 : 0, 1, `Ceklis transaksi ${r.unitCode}`);
        }
      }
    }

    if (r.unitCode === 'RAD') {
      const isThorax = Boolean(r.isThorax) || String(r.jenisPemeriksaan || '').toLowerCase().includes('thorax');
      if (isThorax && !(r.pmkpChecks && 'rad_thorax_24h' in r.pmkpChecks)) {
        const within24h = Number(r.durasiMenit || 0) <= 1440;
        add('IMU-RAD-01', within24h ? 1 : 0, 1, 'Transaksi Radiologi (Thorax)');
      }
      if (!(r.pmkpChecks && 'rad_reject_foto' in r.pmkpChecks)) {
        const isReject = r.statusFilm === 'Reject';
        add('IMU-RAD-02', isReject ? 1 : 0, 1, 'Transaksi Radiologi (Reject)');
      }
    } else if (r.unitCode === 'LAB') {
      if (!(r.pmkpChecks && 'lab_tat_tepat' in r.pmkpChecks)) {
        const onTime = Number(r.durasiMenit || 0) <= 120;
        add('IMU-LAB-02', onTime ? 1 : 0, 1, 'Transaksi Laboratorium (TAT)');
      }
    }
  }

  // Sync live Rawat Jalan data (Survey Identifikasi, WTRJ <=60m, Jam Buka Poli)
  const rajalState = getCachedRajalStateForPmkp();
  if (rajalState) {
    const [yStr, mStr] = month.split('-');
    const sync = computeRajalPmkpSyncMetrics(rajalState, Number(yStr), Number(mStr));
    if (sync.wtrj.hasData) {
      add('INM-05', sync.wtrj.numerator, sync.wtrj.denominator, 'Modul Rawat Jalan (WTRJ ≤60 mnt)');
      add('IMPRS-09', sync.wtrj.numerator, sync.wtrj.denominator, 'Modul Rawat Jalan (WTRJ ≤60 mnt)');
      add('IMU-RJ-01', sync.wtrj.numerator, sync.wtrj.denominator, 'Modul Rawat Jalan (WTRJ ≤60 mnt)');
    }
    if (sync.jamBuka.hasData) {
      add('IMU-RJ-02', sync.jamBuka.numerator, sync.jamBuka.denominator, 'Modul Rawat Jalan (Jam Buka Poli)');
    }
    if (sync.identifikasi.hasData) {
      add('INM-03', sync.identifikasi.numerator, sync.identifikasi.denominator, 'Survey INM Identifikasi Rajal');
      add('IMPRS-01', sync.identifikasi.numerator, sync.identifikasi.denominator, 'Survey INM Identifikasi Rajal');
    }
  }

  // Sync live PONEK & VK data (SC Cito <=30 mnt & PEB/Eklamsia sesuai SPO)
  const ponekState = getCachedPonekStateForPmkp();
  if (ponekState) {
    const [yStr, mStr] = month.split('-');
    const pSync = computePonekPmkpSyncMetrics(ponekState, Number(yStr), Number(mStr));
    if (pSync.scCito.hasData) {
      add('INM-04', pSync.scCito.numerator, pSync.scCito.denominator, 'Modul PONEK & VK (SC Cito ≤30 mnt)');
      add('IMPRS-07', pSync.scCito.numerator, pSync.scCito.denominator, 'Modul PONEK & VK (SC Cito ≤30 mnt)');
      add('IMU-VK-01', pSync.scCito.numerator, pSync.scCito.denominator, 'Modul PONEK & VK (SC Cito ≤30 mnt)');
    }
    if (pSync.pebSpo.hasData) {
      add('IMU-VK-02', pSync.pebSpo.numerator, pSync.pebSpo.denominator, 'Modul PONEK & VK (PEB/Eklamsia SPO)');
    }
  }

  const out = new Map<string, PmkpAutoMetric>();
  for (const def of PMKP_INDICATORS) {
    const bucket = acc.get(def.id);
    if (bucket && bucket.den > 0) {
      out.set(def.id, {
        numerator: bucket.num,
        denominator: bucket.den,
        indexScore: null,
        sourceDetail: `Agregasi otomatis (${Array.from(bucket.sources).join(', ')}): ${bucket.num}/${bucket.den}`,
        hasLiveSignal: true,
      });
    } else {
      out.set(def.id, {
        numerator: 0,
        denominator: 0,
        indexScore: null,
        sourceDetail:
          def.dataMode === 'AUTO_HYBRID'
            ? 'Belum ada transaksi tercatat bulan ini — dapat diinput manual atau konfirmasi nihil (0/TDD).'
            : 'Indikator input manual bulanan/semesteran.',
        hasLiveSignal: false,
      });
    }
  }
  return out;
}

function resolveIndicatorSnapshot(
  def: (typeof PMKP_INDICATORS)[number],
  month: string,
  pmkp: PmkpStateBundle,
  autoMap: Map<string, PmkpAutoMetric>
) {
  const autoMetric = autoMap.get(def.id) || {
    numerator: 0,
    denominator: 0,
    indexScore: null,
    sourceDetail: '',
    hasLiveSignal: false,
  };
  const entry = pmkp.entries[`${month}__${def.id}`] || null;
  const forceManual = def.dataMode === 'MANUAL' || Boolean(entry?.useManualOverride);

  let effectiveSource: 'AUTO' | 'MANUAL' | 'NONE' = 'NONE';
  let numerator: number | null = null;
  let denominator: number | null = null;
  let achievedValue: number | null = null;
  let isZeroConfirmed = false;

  if (forceManual && entry) {
    effectiveSource = 'MANUAL';
    isZeroConfirmed = Boolean(entry.isZeroConfirmed);
    if (isZeroConfirmed) {
      numerator = 0;
      denominator = 0;
      achievedValue = null;
    } else if (def.unitMeasure === 'INDEX') {
      achievedValue =
        entry.indexScore !== null && entry.indexScore !== undefined && Number.isFinite(entry.indexScore)
          ? Number(Number(entry.indexScore).toFixed(2))
          : null;
    } else {
      numerator = entry.numerator ?? null;
      denominator = entry.denominator ?? null;
      if (numerator !== null && denominator !== null && denominator > 0) {
        achievedValue = Number(((numerator / denominator) * 100).toFixed(2));
      }
    }
  } else if (def.dataMode === 'AUTO_HYBRID' && autoMetric.hasLiveSignal) {
    effectiveSource = 'AUTO';
    numerator = autoMetric.numerator;
    denominator = autoMetric.denominator;
    achievedValue = denominator > 0 ? Number(((numerator / denominator) * 100).toFixed(2)) : null;
  } else if (entry) {
    effectiveSource = 'MANUAL';
    isZeroConfirmed = Boolean(entry.isZeroConfirmed);
    numerator = entry.numerator ?? null;
    denominator = entry.denominator ?? null;
    if (def.unitMeasure === 'INDEX') {
      achievedValue = entry.indexScore ?? null;
    } else if (!isZeroConfirmed && numerator !== null && denominator !== null && denominator > 0) {
      achievedValue = Number(((numerator / denominator) * 100).toFixed(2));
    }
  }

  const meetsTarget = evaluatePmkpTarget(achievedValue, def.targetValue, def.targetOperator);
  const validationStatus: PmkpValidationStatus = entry?.validationStatus || 'BELUM_INPUT';
  const pdsaDecision: PmkpPdsaDecision = entry?.pdsa?.decision || 'BELUM';

  return {
    autoMetric,
    entry,
    effectiveSource,
    numerator,
    denominator,
    achievedValue,
    isZeroConfirmed,
    meetsTarget,
    validationStatus,
    pdsaDecision,
  };
}

function buildPmkpSummaryPayload(pmkp: PmkpStateBundle, month: string, records: ServiceRecord[]) {
  const autoCache = new Map<string, Map<string, PmkpAutoMetric>>();
  const getAuto = (ym: string) => {
    let cached = autoCache.get(ym);
    if (!cached) {
      cached = computePmkpAutoMetricsForMonth(ym, records);
      autoCache.set(ym, cached);
    }
    return cached;
  };

  const trendMonths = Array.from({ length: 12 }, (_, idx) => shiftYearMonth(month, idx - 11));
  const currentAuto = getAuto(month);

  const indicators: PmkpComputedIndicator[] = PMKP_INDICATORS.map((def) => {
    const snap = resolveIndicatorSnapshot(def, month, pmkp, currentAuto);
    const trend12Months = trendMonths.map((ym) => {
      const mSnap = ym === month ? snap : resolveIndicatorSnapshot(def, ym, pmkp, getAuto(ym));
      const mIdx = Number(ym.split('-')[1]) - 1;
      return {
        month: ym,
        label: PMKP_MONTH_SHORT[mIdx] || ym,
        value: mSnap.achievedValue,
        meetsTarget: mSnap.meetsTarget,
        validationStatus: mSnap.validationStatus,
      };
    });

    return {
      def,
      month,
      ...snap,
      trend12Months,
    };
  });

  const evaluatedCount = indicators.filter((i) => i.meetsTarget !== null).length;
  const metCount = indicators.filter((i) => i.meetsTarget === true).length;
  const belowTargetCount = indicators.filter((i) => i.meetsTarget === false).length;
  const validatedCount = indicators.filter(
    (i) => i.validationStatus === 'VALID' || i.validationStatus === 'VALID_DENGAN_CATATAN'
  ).length;
  const pendingValidationCount = indicators.filter(
    (i) => i.validationStatus === 'MENUNGGU_KARU' || i.validationStatus === 'MENUNGGU_PMKP'
  ).length;
  const pdsaCount = indicators.filter((i) => i.pdsaDecision !== 'BELUM').length;

  const ikpReports = [...pmkp.ikpReports].sort((a, b) =>
    `${b.incidentDate} ${b.incidentTime}`.localeCompare(`${a.incidentDate} ${a.incidentTime}`)
  );
  const ikpHighExtremeCount = ikpReports.filter(
    (r) => (r.riskBand === 'KUNING' || r.riskBand === 'MERAH') && r.investigationStatus !== 'SELESAI'
  ).length;

  const cultureResponses = [...pmkp.cultureSurveys].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const cultureAnalytics = computeAhrqAnalytics(cultureResponses);

  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const currentDayOfMonth = wibNow.getUTCDate();
  const mutuFasyankesDueSoon = currentDayOfMonth < PMKP_GOVERNANCE.kemenkesDeadlineDay;

  return {
    month,
    monthLabel: formatMonthLabelIndo(month),
    currentDayOfMonth,
    mutuFasyankesDueSoon,
    governance: PMKP_GOVERNANCE,
    indicators,
    kpi: {
      totalIndicators: indicators.length,
      evaluatedCount,
      metCount,
      belowTargetCount,
      validatedCount,
      pendingValidationCount,
      pdsaCount,
      ikpCount: ikpReports.length,
      ikpHighExtremeCount,
      cultureRespondents: cultureResponses.length,
      culturePositiveRate: cultureAnalytics.overallPositiveRate,
    },
    ikpReports,
    cultureResponses,
    cultureAnalytics,
  };
}

export async function handlePmkpSupabaseRequest<T>(
  rawPath: string,
  params: URLSearchParams,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile | null,
  records: ServiceRecord[]
): Promise<T | null> {
  if (!rawPath.startsWith('/api/pmkp')) return null;
  if (!user) {
    throw new Error('Sesi tidak aktif. Silakan login terlebih dahulu.');
  }

  // GET /api/pmkp/summary?month=YYYY-MM
  if (rawPath === '/api/pmkp/summary' && method === 'GET') {
    const qMonth = params.get('month');
    const month = isValidYearMonth(qMonth) ? qMonth : '2026-12';
    const pmkp = await loadStateFromSupabase();
    return buildPmkpSummaryPayload(pmkp, month, records) as unknown as T;
  }

  // PUT /api/pmkp/entries/:indicatorId
  const entryMatch = rawPath.match(/^\/api\/pmkp\/entries\/([^/]+)$/);
  if (entryMatch && method === 'PUT') {
    const indicatorId = decodeURIComponent(entryMatch[1]);
    const def = PMKP_INDICATOR_MAP.get(indicatorId);
    if (!def) throw new Error('Indikator PMKP tidak ditemukan.');

    const month = isValidYearMonth(body.month) ? body.month : '2026-12';
    const pmkp = await loadStateFromSupabase();
    const key = `${month}__${indicatorId}`;
    const nowIso = new Date().toISOString();

    if (body.resetToAuto === true) {
      if (pmkp.entries[key]) {
        await deleteEntry(key);
      }
      return { ok: true, month, indicatorId } as unknown as T;
    }

    const isZeroConfirmed = Boolean(body.isZeroConfirmed);
    const useManualOverride = def.dataMode === 'MANUAL' ? true : Boolean(body.useManualOverride);
    const submitToKaru = Boolean(body.submitToKaru);

    let numerator: number | null = null;
    let denominator: number | null = null;
    let indexScore: number | null = null;

    if (isZeroConfirmed) {
      numerator = 0;
      denominator = 0;
      indexScore = null;
    } else if (def.unitMeasure === 'INDEX') {
      if (body.indexScore !== null && body.indexScore !== undefined && body.indexScore !== '') {
        const val = Number(body.indexScore);
        if (!Number.isFinite(val) || val < 0 || val > 100) {
          throw new Error('Skor indeks harus berupa angka antara 0 hingga 100.');
        }
        indexScore = Number(val.toFixed(2));
      }
    } else {
      if (body.numerator !== null && body.numerator !== undefined && body.numerator !== '') {
        const n = Number(body.numerator);
        if (!Number.isFinite(n) || n < 0) throw new Error('Numerator harus angka >= 0.');
        numerator = Math.round(n);
      }
      if (body.denominator !== null && body.denominator !== undefined && body.denominator !== '') {
        const d = Number(body.denominator);
        if (!Number.isFinite(d) || d < 0) throw new Error('Denominator harus angka >= 0.');
        denominator = Math.round(d);
      }
    }

    const existing = pmkp.entries[key];
    const nextStatus: PmkpValidationStatus = submitToKaru
      ? 'MENUNGGU_KARU'
      : existing?.validationStatus === 'TIDAK_VALID' || !existing
        ? 'DRAFT_UNIT'
        : existing.validationStatus;

    const entry: PmkpMonthlyEntry = {
      ...(existing || {}),
      id: key,
      indicatorId,
      month,
      useManualOverride,
      isZeroConfirmed,
      numerator,
      denominator,
      indexScore,
      evidenceNote: String(body.evidenceNote ?? existing?.evidenceNote ?? '').slice(0, 1000),
      validationStatus: nextStatus,
      ...(submitToKaru
        ? {
            picSubmittedAt: nowIso,
            picSubmittedBy: user.namaLengkap,
          }
        : {}),
      updatedAt: nowIso,
      updatedBy: user.namaLengkap,
    };

    await upsertEntry(entry);
    return { entry } as unknown as T;
  }

  // POST /api/pmkp/entries/:indicatorId/verify-karu
  const karuMatch = rawPath.match(/^\/api\/pmkp\/entries\/([^/]+)\/verify-karu$/);
  if (karuMatch && method === 'POST') {
    if (!['KEPALA_UNIT', 'MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
      throw new Error('Hanya Kepala Unit, Manajemen, atau Super Admin yang dapat memverifikasi Tahap 2.');
    }
    const indicatorId = decodeURIComponent(karuMatch[1]);
    const def = PMKP_INDICATOR_MAP.get(indicatorId);
    if (!def) throw new Error('Indikator PMKP tidak ditemukan.');

    const month = isValidYearMonth(body.month) ? body.month : '2026-12';
    const approved = body.approved !== false;
    const karuNote = String(body.karuNote || '').slice(0, 500);
    const pmkp = await loadStateFromSupabase();
    const key = `${month}__${indicatorId}`;
    const nowIso = new Date().toISOString();
    const existing = pmkp.entries[key];
    const autoSnap = !existing ? computePmkpAutoMetricsForMonth(month, records).get(indicatorId) : null;

    const entry: PmkpMonthlyEntry = {
      ...(existing || {
        id: key,
        indicatorId,
        month,
        useManualOverride: def.dataMode === 'MANUAL',
        isZeroConfirmed: false,
        numerator: autoSnap?.hasLiveSignal ? autoSnap.numerator : null,
        denominator: autoSnap?.hasLiveSignal ? autoSnap.denominator : null,
        indexScore: null,
        evidenceNote: autoSnap?.sourceDetail || '',
      }),
      validationStatus: approved ? 'MENUNGGU_PMKP' : 'DRAFT_UNIT',
      karuVerifiedAt: nowIso,
      karuVerifiedBy: user.namaLengkap,
      karuNote,
      updatedAt: nowIso,
      updatedBy: user.namaLengkap,
    };

    await upsertEntry(entry);
    return { entry } as unknown as T;
  }

  // POST /api/pmkp/entries/:indicatorId/validate-pmkp
  const pmkpValMatch = rawPath.match(/^\/api\/pmkp\/entries\/([^/]+)\/validate-pmkp$/);
  if (pmkpValMatch && method === 'POST') {
    if (!['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
      throw new Error('Hanya Komite PMKP (Manajemen) atau Super Admin yang dapat melakukan validasi Tahap 3.');
    }
    const indicatorId = decodeURIComponent(pmkpValMatch[1]);
    const def = PMKP_INDICATOR_MAP.get(indicatorId);
    if (!def) throw new Error('Indikator PMKP tidak ditemukan.');

    const month = isValidYearMonth(body.month) ? body.month : '2026-12';
    const decision = String(body.decision || '');
    if (!['VALID', 'VALID_DENGAN_CATATAN', 'TIDAK_VALID'].includes(decision)) {
      throw new Error('Keputusan validasi PMKP tidak valid.');
    }

    const pmkpValidationNote = String(body.pmkpValidationNote || '').slice(0, 500);
    const pmkp = await loadStateFromSupabase();
    const key = `${month}__${indicatorId}`;
    const nowIso = new Date().toISOString();
    const existing = pmkp.entries[key];
    const autoSnap = !existing ? computePmkpAutoMetricsForMonth(month, records).get(indicatorId) : null;

    const entry: PmkpMonthlyEntry = {
      ...(existing || {
        id: key,
        indicatorId,
        month,
        useManualOverride: def.dataMode === 'MANUAL',
        isZeroConfirmed: false,
        numerator: autoSnap?.hasLiveSignal ? autoSnap.numerator : null,
        denominator: autoSnap?.hasLiveSignal ? autoSnap.denominator : null,
        indexScore: null,
        evidenceNote: autoSnap?.sourceDetail || '',
      }),
      validationStatus: decision as PmkpValidationStatus,
      pmkpValidatedAt: nowIso,
      pmkpValidatedBy: user.namaLengkap,
      pmkpValidationNote,
      updatedAt: nowIso,
      updatedBy: user.namaLengkap,
    };

    await upsertEntry(entry);
    return { entry } as unknown as T;
  }

  // PUT /api/pmkp/entries/:indicatorId/pdsa
  const pdsaMatch = rawPath.match(/^\/api\/pmkp\/entries\/([^/]+)\/pdsa$/);
  if (pdsaMatch && method === 'PUT') {
    const indicatorId = decodeURIComponent(pdsaMatch[1]);
    const def = PMKP_INDICATOR_MAP.get(indicatorId);
    if (!def) throw new Error('Indikator PMKP tidak ditemukan.');

    const month = isValidYearMonth(body.month) ? body.month : '2026-12';
    const decisionRaw = String(body.decision || 'BELUM');
    if (!['BELUM', 'ADOPSI', 'ADAPTASI', 'ABANDON'].includes(decisionRaw)) {
      throw new Error('Keputusan Act PDSA tidak valid.');
    }

    const baselineVal =
      body.baselineValue === null || body.baselineValue === undefined || body.baselineValue === ''
        ? null
        : Number(body.baselineValue);
    const postVal =
      body.postValue === null || body.postValue === undefined || body.postValue === ''
        ? null
        : Number(body.postValue);

    if (baselineVal !== null && !Number.isFinite(baselineVal)) {
      throw new Error('Nilai baseline tidak valid.');
    }
    if (postVal !== null && !Number.isFinite(postVal)) {
      throw new Error('Nilai pasca-intervensi tidak valid.');
    }

    const pmkp = await loadStateFromSupabase();
    const key = `${month}__${indicatorId}`;
    const nowIso = new Date().toISOString();
    const existing = pmkp.entries[key];

    const entry: PmkpMonthlyEntry = {
      ...(existing || {
        id: key,
        indicatorId,
        month,
        useManualOverride: def.dataMode === 'MANUAL',
        isZeroConfirmed: false,
        numerator: null,
        denominator: null,
        indexScore: null,
        evidenceNote: '',
        validationStatus: 'BELUM_INPUT' as PmkpValidationStatus,
      }),
      pdsa: {
        plan: String(body.plan || '').slice(0, 1000),
        doAction: String(body.doAction || '').slice(0, 1000),
        baselineValue: baselineVal,
        postValue: postVal,
        studyAnalysis: String(body.studyAnalysis || '').slice(0, 1000),
        decision: decisionRaw as PmkpPdsaDecision,
        actNote: String(body.actNote || '').slice(0, 1000),
        updatedAt: nowIso,
        updatedBy: user.namaLengkap,
      },
      updatedAt: nowIso,
      updatedBy: user.namaLengkap,
    };

    await upsertEntry(entry);
    return { entry } as unknown as T;
  }

  // POST /api/pmkp/ikp
  if (rawPath === '/api/pmkp/ikp' && method === 'POST') {
    const incidentDate = String(body.incidentDate || '');
    const incidentTime = String(body.incidentTime || '08:00');
    const incidentTitle = String(body.incidentTitle || '').trim();
    const chronology = String(body.chronology || '').trim();
    const jenisRaw = String(body.jenisInsiden || 'KNC');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate)) {
      throw new Error('Tanggal kejadian wajib berformat YYYY-MM-DD.');
    }
    if (!incidentTitle || !chronology) {
      throw new Error('Judul insiden dan kronologis singkat wajib diisi.');
    }
    if (!['KPC', 'KNC', 'KTC', 'KTD', 'SENTINEL'].includes(jenisRaw)) {
      throw new Error('Jenis insiden tidak valid.');
    }

    const dampakScore = Math.round(Number(body.dampakScore));
    const probabilitasScore = Math.round(Number(body.probabilitasScore));
    if (!Number.isFinite(dampakScore) || dampakScore < 1 || dampakScore > 5) {
      throw new Error('Skor dampak harus antara 1 dan 5.');
    }
    if (!Number.isFinite(probabilitasScore) || probabilitasScore < 1 || probabilitasScore > 5) {
      throw new Error('Skor probabilitas harus antara 1 dan 5.');
    }

    const grading = computeIkpRiskGrading(dampakScore, probabilitasScore);
    const pmkp = await loadStateFromSupabase();
    const nowIso = new Date().toISOString();
    const unitCode = String(body.unitCode || 'RI');
    const unitMeta = PMKP_UNIT_MAP.get(unitCode);
    const patientDeidentified = body.patientDeidentified !== false;
    const rawName = String(body.patientName || '').trim();
    const rawRm = String(body.medicalRecordNumber || '').trim();

    const seq = pmkp.ikpReports.length + 1;
    const ymPart = incidentDate.slice(0, 7).replace('-', '/');
    const id = `IKP-${Date.now()}`;

    const genderRaw = String(body.patientGender || 'Laki-laki');
    const patientGender = (['Laki-laki', 'Perempuan', 'Tidak Diketahui'].includes(genderRaw)
      ? genderRaw
      : 'Tidak Diketahui') as PmkpIkpReport['patientGender'];

    const payerRaw = String(body.payerType || 'BPJS');
    const payerType = (['Umum', 'BPJS', 'Asuransi Lain'].includes(payerRaw)
      ? payerRaw
      : 'BPJS') as PmkpIkpReport['payerType'];

    const targetRaw = String(body.affectedTarget || 'Pasien');
    const affectedTarget = (['Pasien', 'Keluarga', 'Karyawan', 'Pengunjung'].includes(targetRaw)
      ? targetRaw
      : 'Pasien') as PmkpIkpReport['affectedTarget'];

    const severityRaw = String(body.outcomeSeverity || 'Tidak ada cedera');
    const outcomeSeverity = ([
      'Tidak ada cedera',
      'Cedera Ringan',
      'Cedera Sedang',
      'Cedera Berat / Meninggal',
    ].includes(severityRaw)
      ? severityRaw
      : 'Tidak ada cedera') as PmkpIkpReport['outcomeSeverity'];

    const report: PmkpIkpReport = {
      id,
      reportNumber: `IKP/${ymPart}/${String(seq).padStart(3, '0')}`,
      incidentDate,
      incidentTime: /^\d{2}:\d{2}$/.test(incidentTime) ? incidentTime : '08:00',
      reportedAt: nowIso,
      patientDeidentified,
      patientName: patientDeidentified ? maskPatientName(rawName) : rawName || 'Anonim',
      medicalRecordNumber: patientDeidentified ? maskMrNumber(rawRm) : rawRm || '-',
      patientAge: String(body.patientAge || '').slice(0, 20),
      patientGender,
      payerType,
      unitCode,
      unitName: unitMeta?.name || String(body.unitName || unitCode),
      incidentTitle: incidentTitle.slice(0, 250),
      chronology: chronology.slice(0, 2000),
      jenisInsiden: jenisRaw as IkpJenis,
      firstReporterRole: String(body.firstReporterRole || 'Perawat').slice(0, 80),
      affectedTarget,
      outcomeSeverity,
      immediateAction: String(body.immediateAction || '').slice(0, 1000),
      actionProvider: String(body.actionProvider || '').slice(0, 120),
      dampakScore,
      probabilitasScore,
      riskBand: grading.band,
      slaDays: grading.slaDays,
      investigationType: grading.investigationType,
      investigationPic: grading.pic,
      investigationStatus: 'DILAPORKAN',
      rootCauseSummary: '',
      capaRecommendation: '',
      createdBy: user.namaLengkap,
      updatedAt: nowIso,
    };

    await upsertIkp(report);
    return { report } as unknown as T;
  }

  // PUT /api/pmkp/ikp/:id
  const ikpItemMatch = rawPath.match(/^\/api\/pmkp\/ikp\/([^/]+)$/);
  if (ikpItemMatch && method === 'PUT') {
    if (!['KEPALA_UNIT', 'MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
      throw new Error('Hanya Kepala Unit, Manajemen, atau Super Admin yang dapat memperbarui investigasi IKP.');
    }
    const id = decodeURIComponent(ikpItemMatch[1]);
    const pmkp = await loadStateFromSupabase();
    const existing = pmkp.ikpReports.find((r) => r.id === id);
    if (!existing) throw new Error('Laporan IKP tidak ditemukan.');

    const dampakScore = body.dampakScore !== undefined ? Math.round(Number(body.dampakScore)) : existing.dampakScore;
    const probabilitasScore =
      body.probabilitasScore !== undefined ? Math.round(Number(body.probabilitasScore)) : existing.probabilitasScore;

    if (
      !Number.isFinite(dampakScore) ||
      dampakScore < 1 ||
      dampakScore > 5 ||
      !Number.isFinite(probabilitasScore) ||
      probabilitasScore < 1 ||
      probabilitasScore > 5
    ) {
      throw new Error('Skor dampak dan probabilitas harus antara 1 dan 5.');
    }

    const statusRaw = body.investigationStatus !== undefined ? String(body.investigationStatus) : existing.investigationStatus;
    if (!['DILAPORKAN', 'INVESTIGASI_SEDERHANA', 'PROSES_RCA', 'SELESAI'].includes(statusRaw)) {
      throw new Error('Status investigasi IKP tidak valid.');
    }

    const grading = computeIkpRiskGrading(dampakScore, probabilitasScore);
    const nowIso = new Date().toISOString();
    const updated: PmkpIkpReport = {
      ...existing,
      dampakScore,
      probabilitasScore,
      riskBand: grading.band,
      slaDays: grading.slaDays,
      investigationType: grading.investigationType,
      investigationPic: grading.pic,
      investigationStatus: statusRaw as IkpInvestigationStatus,
      rootCauseSummary: body.rootCauseSummary !== undefined ? String(body.rootCauseSummary).slice(0, 2000) : existing.rootCauseSummary,
      capaRecommendation: body.capaRecommendation !== undefined ? String(body.capaRecommendation).slice(0, 2000) : existing.capaRecommendation,
      completedAt: statusRaw === 'SELESAI' ? existing.completedAt || nowIso : undefined,
      updatedAt: nowIso,
    };

    await upsertIkp(updated);
    return { report: updated } as unknown as T;
  }

  // DELETE /api/pmkp/ikp/:id
  if (ikpItemMatch && method === 'DELETE') {
    if (!['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
      throw new Error('Hanya Manajemen atau Super Admin yang dapat menghapus laporan IKP.');
    }
    const id = decodeURIComponent(ikpItemMatch[1]);
    await deleteIkp(id);
    return { ok: true } as unknown as T;
  }

  // POST /api/pmkp/culture (strictly anonymous: NEVER store user identity)
  if (rawPath === '/api/pmkp/culture' && method === 'POST') {
    const unitUtama = String(body.unitUtama || '').trim();
    const masaKerja = String(body.masaKerja || '').trim();
    const profesi = String(body.profesi || '').trim();
    const profesiLainnya = body.profesiLainnya ? String(body.profesiLainnya).trim().slice(0, 80) : undefined;
    const rawAnswers = body.answers;

    if (!unitUtama || !masaKerja || !profesi) {
      throw new Error('Data demografi wajib (unit utama, masa kerja, dan profesi) harus lengkap.');
    }
    if (!rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
      throw new Error('Jawaban kuesioner AHRQ tidak valid.');
    }

    const cleanAnswers: Record<string, number> = {};
    for (const q of AHRQ_QUESTIONS) {
      const val = Number((rawAnswers as Record<string, unknown>)[q.id]);
      if (!Number.isInteger(val) || val < 1 || val > 5) {
        throw new Error(`Pertanyaan ${q.id} wajib diisi dengan skor bulat 1 sampai 5.`);
      }
      cleanAnswers[q.id] = val;
    }

    const periodYearRaw = Number(body.periodYear || 2026);
    const response: PmkpCultureSurveyResponse = {
      id: `AHRQ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      submittedAt: new Date().toISOString(),
      periodYear: Number.isFinite(periodYearRaw) ? Math.round(periodYearRaw) : 2026,
      unitUtama: unitUtama.slice(0, 100),
      masaKerja: masaKerja.slice(0, 50),
      profesi: profesi.slice(0, 100),
      ...(profesi === 'Lainnya' && profesiLainnya ? { profesiLainnya } : {}),
      answers: cleanAnswers,
    };

    await insertCulture(response);
    return { ok: true, id: response.id } as unknown as T;
  }

  // DELETE /api/pmkp/culture/:id
  const cultureItemMatch = rawPath.match(/^\/api\/pmkp\/culture\/([^/]+)$/);
  if (cultureItemMatch && method === 'DELETE') {
    if (!['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role)) {
      throw new Error('Hanya Manajemen atau Super Admin yang dapat menghapus respons survei AHRQ.');
    }
    const id = decodeURIComponent(cultureItemMatch[1]);
    await deleteCulture(id);
    return { ok: true } as unknown as T;
  }

  return null;
}
