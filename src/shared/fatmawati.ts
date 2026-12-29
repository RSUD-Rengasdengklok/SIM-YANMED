import type {
  FatmawatiAsuhanJenis,
  FatmawatiAsuhanKinerjaResult,
  FatmawatiAsuhanPrefill,
  FatmawatiAsuhanRecord,
  FatmawatiAsuhanStatus,
  FatmawatiKinerjaBidanRow,
  FatmawatiKinerjaDef,
  FatmawatiKinerjaItemSummary,
  FatmawatiKinerjaKey,
  RanapBayiRawatGabung,
  RanapBootstrapBundle,
  RanapEpisode,
  ShiftCode,
} from './types.ts';

export const FATMAWATI_ASUHAN_LABELS: Record<
  FatmawatiAsuhanJenis,
  { label: string; shortLabel: string; subtitle: string; badgeClass: string }
> = {
  HAMIL: {
    label: 'Asuhan Pasien Hamil',
    shortLabel: 'Hamil',
    subtitle: 'Observasi ANC rawat inap, pemantauan janin, dan pencegahan risiko obstetri',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  NIFAS: {
    label: 'Asuhan Pasien Nifas',
    shortLabel: 'Nifas',
    subtitle: 'Pemantauan involusi uterus, lokia, luka perineum/SC, penyulit & KB pasca nifas',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
  },
  BAYI_SEHAT: {
    label: 'Asuhan Bayi Sehat',
    shortLabel: 'Bayi Sehat',
    subtitle: 'Asuhan neonatus normal, termoregulasi, tali pusat, ASI eksklusif & rawat gabung Z01',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  },
};

export const FATMAWATI_ASUHAN_CHECKLISTS: Record<
  FatmawatiAsuhanJenis,
  Array<{ key: string; label: string }>
> = {
  HAMIL: [
    { key: 'h_ttv', label: 'Pemantauan TTV & keluhan obstetri ibu per shift' },
    { key: 'h_djj_tfu', label: 'Pemeriksaan TFU, presentasi & DJJ janin terpantau' },
    { key: 'h_his_bahaya', label: 'Skrining tanda bahaya kehamilan (perdarahan, PEB, KPD)' },
    { key: 'h_terapi_gizi', label: 'Pemberian terapi kolaborasi, hidrasi & nutrisi sesuai order' },
    { key: 'h_edukasi_tanda', label: 'Edukasi gerak janin, tanda persalinan & istirahat miring kiri' },
    { key: 'h_soap_sbar', label: 'Dokumentasi SOAP lengkap & komunikasi SBAR ke DPJP' },
  ],
  NIFAS: [
    { key: 'n_ttv', label: 'Pemantauan TTV ibu & tingkat nyeri pasca salin/SC' },
    { key: 'n_tfu_kontraksi', label: 'Evaluasi TFU, kontraksi uterus & pencegahan HPP sekunder' },
    { key: 'n_lokia_luka', label: 'Observasi lokia serta perawatan luka perineum / luka SC' },
    { key: 'n_mobilisasi_bak', label: 'Mobilisasi dini, evaluasi eliminasi BAK/BAB & nutrisi' },
    { key: 'n_laktasi', label: 'Pendampingan menyusui dini / teknik perlekatan ASI eksklusif' },
    { key: 'n_kb_edukasi', label: 'Konseling tanda bahaya nifas & layanan KB pasca nifas' },
  ],
  BAYI_SEHAT: [
    { key: 'b_ttv_suhu', label: 'Pemantauan suhu tubuh (36,5–37,5°C), nadi & napas bayi' },
    { key: 'b_termo_gabung', label: 'Termoregulasi & pelaksanaan rawat gabung bersama ibu' },
    { key: 'b_asi', label: 'Observasi refleks hisap, perlekatan & pemberian ASI on demand' },
    { key: 'b_tali_pusat', label: 'Perawatan tali pusat bersih-kering & skrining tanda infeksi' },
    { key: 'b_bak_bab_ikterik', label: 'Pemantauan eliminasi BAK/BAB & skrining ikterik Kramer' },
    { key: 'b_vitk_hb0', label: 'Verifikasi Vit K1, salep mata, imunisasi HB0 & edukasi ibu' },
  ],
};

export const FATMAWATI_KB_METHODS: readonly string[] = [
  'IUD Pasca Salin',
  'Implan',
  'Suntik KB',
  'Pil Laktasi',
  'Kondom',
  'MOW / Tubektomi',
  'Konseling Saja',
];

export const FATMAWATI_KINERJA_DEFS: FatmawatiKinerjaDef[] = [
  {
    key: 'asuhan_hamil',
    nomor: 1,
    label: 'Melakukan asuhan kebidanan pada pasien hamil',
    shortLabel: 'Asuhan Hamil',
    sumber: 'Asuhan Z01 (Hamil)',
  },
  {
    key: 'asuhan_nifas_normal',
    nomor: 2,
    label: 'Melakukan asuhan kebidanan pada nifas normal',
    shortLabel: 'Nifas Normal',
    sumber: 'Asuhan Z01 (Nifas Normal)',
  },
  {
    key: 'obs_nifas_penyulit',
    nomor: 3,
    label: 'Melakukan observasi pasien nifas dengan penyulit',
    shortLabel: 'Nifas Penyulit',
    sumber: 'Asuhan Z01 (Nifas Penyulit)',
  },
  {
    key: 'kb_pasca_nifas',
    nomor: 4,
    label: 'Melakukan pelayanan KB pasca nifas',
    shortLabel: 'KB Pasca Nifas',
    sumber: 'Asuhan Z01 (Flag KB = Ya)',
  },
  {
    key: 'asuhan_bayi_sehat',
    nomor: 5,
    label: 'Melakukan asuhan pada bayi sehat',
    shortLabel: 'Bayi Sehat',
    sumber: 'Asuhan Z01 + Bayi Gabung Z01',
  },
];

export function generateFatmawatiSeqId(existingIds: string[], tahun: number): string {
  const head = `FTM-${tahun}-`;
  let maxNum = 0;
  for (const id of existingIds) {
    if (id.startsWith(head)) {
      const n = Number(id.slice(head.length).split('-')[0]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${head}${String(maxNum + 1).padStart(5, '0')}`;
}

export function getFatmawatiWibToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function computeFatmawatiChecklistStats(rec: {
  jenisAsuhan: FatmawatiAsuhanJenis;
  checklist?: Record<string, boolean>;
  soapS?: string;
  soapO?: string;
  soapA?: string;
  soapP?: string;
}): { checked: number; total: number; pct: number; soapComplete: boolean } {
  const defs = FATMAWATI_ASUHAN_CHECKLISTS[rec.jenisAsuhan] || [];
  const total = defs.length || 6;
  const checked = defs.filter((d) => Boolean(rec.checklist?.[d.key])).length;
  const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
  const soapComplete =
    Boolean(String(rec.soapS || '').trim()) &&
    Boolean(String(rec.soapO || '').trim()) &&
    Boolean(String(rec.soapA || '').trim()) &&
    Boolean(String(rec.soapP || '').trim());
  return { checked, total, pct, soapComplete };
}

export function suggestFatmawatiFromEpisode(
  ep: RanapEpisode,
  targetJenis?: FatmawatiAsuhanJenis
): FatmawatiAsuhanPrefill {
  const dx = `${ep.kodeIcd10 || ''} ${ep.diagnosisMasuk || ''}`.toLowerCase();
  const isNifas =
    dx.includes('post') ||
    dx.includes('nifas') ||
    dx.includes('partus') ||
    dx.includes('sc') ||
    dx.includes('seksio') ||
    dx.includes('o80') ||
    dx.includes('o82') ||
    dx.includes('puerp');
  const isPenyulit =
    dx.includes('peb') ||
    dx.includes('eklamsia') ||
    dx.includes('hpp') ||
    dx.includes('perdarahan') ||
    dx.includes('sepsis') ||
    dx.includes('infeksi') ||
    dx.includes('anemia');
  const jenis: FatmawatiAsuhanJenis = targetJenis || (isNifas ? 'NIFAS' : 'HAMIL');
  return {
    jenisAsuhan: jenis,
    noKamar: ep.noKamar || '',
    noBed: ep.noBed || '',
    noRm: ep.noRm || '',
    namaPasien: ep.namaPasien || '',
    linkedEpisodeId: ep.id,
    linkedBayiId: '',
    bidanPenanggungJawab: ep.petugasInput || '',
    statusKondisi: isPenyulit ? 'DENGAN_PENYULIT' : 'NORMAL',
    parameterKhusus: {
      diagnosis: ep.diagnosisMasuk || '',
      dpjp: ep.dpjp || '',
    },
  };
}

export function suggestFatmawatiFromBayi(bayi: RanapBayiRawatGabung): FatmawatiAsuhanPrefill {
  return {
    jenisAsuhan: 'BAYI_SEHAT',
    noKamar: bayi.noKamar || '',
    noBed: bayi.noBed || '',
    noRm: bayi.noRmBayi || bayi.noRmIbu || '',
    namaPasien: bayi.namaBayi || `By. ${bayi.namaIbu}`,
    linkedEpisodeId: bayi.episodeIbuId || '',
    linkedBayiId: bayi.id,
    bidanPenanggungJawab: bayi.petugasInput || '',
    statusKondisi: 'NORMAL',
    parameterKhusus: {
      beratLahir: bayi.beratLahirGram ? `${bayi.beratLahirGram}` : '',
      caraLahir: bayi.caraLahir || '',
      jenisKelamin: bayi.jenisKelamin || '',
      dpjpAnak: bayi.dpjpAnak || '',
    },
  };
}

function emptyFatmawatiKinerjaMap(): Record<FatmawatiKinerjaKey, number> {
  return {
    asuhan_hamil: 0,
    asuhan_nifas_normal: 0,
    obs_nifas_penyulit: 0,
    kb_pasca_nifas: 0,
    asuhan_bayi_sehat: 0,
  };
}

export function computeFatmawatiKinerja(
  ranap: RanapBootstrapBundle,
  filters: {
    tglAwal?: string;
    tglAkhir?: string;
    jenisAsuhan?: FatmawatiAsuhanJenis | 'ALL';
    statusAsuhan?: FatmawatiAsuhanStatus | 'ALL';
  } = {}
): FatmawatiAsuhanKinerjaResult {
  const matchDate = (ymd: string) => {
    const d = String(ymd || '').slice(0, 10);
    if (filters.tglAwal && d < filters.tglAwal) return false;
    if (filters.tglAkhir && d > filters.tglAkhir) return false;
    return true;
  };

  const allAsuhan = Array.isArray(ranap.asuhanFatmawati) ? ranap.asuhanFatmawati : [];
  const scopeAsuhan = allAsuhan.filter((a) => matchDate(a.tanggal));
  const filteredAsuhan = scopeAsuhan
    .filter((a) => {
      if (filters.jenisAsuhan && filters.jenisAsuhan !== 'ALL' && a.jenisAsuhan !== filters.jenisAsuhan) {
        return false;
      }
      if (filters.statusAsuhan && filters.statusAsuhan !== 'ALL' && a.statusAsuhan !== filters.statusAsuhan) {
        return false;
      }
      return true;
    })
    .sort((a, b) => `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`));

  const bayiZ01 = (Array.isArray(ranap.bayiRawatGabung) ? ranap.bayiRawatGabung : []).filter(
    (b) => b.kodeZona === 'Z01' && matchDate(b.tglGabung || b.tglLahir)
  );

  const totals = emptyFatmawatiKinerjaMap();
  const byJenis: Record<FatmawatiAsuhanJenis, number> = { HAMIL: 0, NIFAS: 0, BAYI_SEHAT: 0 };
  const byStatus: Record<FatmawatiAsuhanStatus, number> = { PEMANTAUAN: 0, SELESAI: 0, DIRUJUK: 0 };
  const kbMethodMap: Record<string, number> = {};

  const bidanMap: Record<
    string,
    {
      row: FatmawatiKinerjaBidanRow;
      ckSum: number;
      ckCount: number;
      soapOk: number;
      soapTotal: number;
    }
  > = {};

  const ensureBidan = (namaRaw: string) => {
    const nama = String(namaRaw || '').trim() || 'Bidan Fatmawati';
    if (!bidanMap[nama]) {
      bidanMap[nama] = {
        row: {
          nama,
          totalAsuhan: 0,
          hamil: 0,
          nifasNormal: 0,
          nifasPenyulit: 0,
          bayiSehat: 0,
          checklistPct: null,
          soapLengkapPct: null,
          kinerja: emptyFatmawatiKinerjaMap(),
          totalKinerja: 0,
        },
        ckSum: 0,
        ckCount: 0,
        soapOk: 0,
        soapTotal: 0,
      };
    }
    return bidanMap[nama];
  };

  const addKinerja = (bidan: string, key: FatmawatiKinerjaKey, inc = 1) => {
    totals[key] += inc;
    const entry = ensureBidan(bidan);
    entry.row.kinerja[key] += inc;
    entry.row.totalKinerja += inc;
  };

  const linkedBayiIds = new Set<string>();
  let ckPctSum = 0;
  let ckCountAll = 0;
  let soapCompleteAll = 0;

  for (const a of scopeAsuhan) {
    byJenis[a.jenisAsuhan] += 1;
    byStatus[a.statusAsuhan] += 1;
    const stats = computeFatmawatiChecklistStats(a);
    ckPctSum += stats.pct;
    ckCountAll += 1;
    if (stats.soapComplete) soapCompleteAll += 1;

    const entry = ensureBidan(a.bidanPenanggungJawab);
    entry.row.totalAsuhan += 1;
    entry.ckSum += stats.pct;
    entry.ckCount += 1;
    entry.soapTotal += 1;
    if (stats.soapComplete) entry.soapOk += 1;

    if (a.jenisAsuhan === 'HAMIL') {
      entry.row.hamil += 1;
      addKinerja(a.bidanPenanggungJawab, 'asuhan_hamil');
    } else if (a.jenisAsuhan === 'NIFAS') {
      if (a.statusKondisi === 'DENGAN_PENYULIT') {
        entry.row.nifasPenyulit += 1;
        addKinerja(a.bidanPenanggungJawab, 'obs_nifas_penyulit');
      } else {
        entry.row.nifasNormal += 1;
        addKinerja(a.bidanPenanggungJawab, 'asuhan_nifas_normal');
      }
      if (a.kbPascaNifas === 'Ya') {
        addKinerja(a.bidanPenanggungJawab, 'kb_pasca_nifas');
        const m = String(a.metodeKb || 'Konseling Saja').trim() || 'Konseling Saja';
        kbMethodMap[m] = (kbMethodMap[m] || 0) + 1;
      }
    } else if (a.jenisAsuhan === 'BAYI_SEHAT') {
      entry.row.bayiSehat += 1;
      addKinerja(a.bidanPenanggungJawab, 'asuhan_bayi_sehat');
      if (a.linkedBayiId) linkedBayiIds.add(a.linkedBayiId);
    }
  }

  // Deduplicated count from Bayi Rawat Gabung Z01
  let bayiLinkedCount = 0;
  for (const b of bayiZ01) {
    if (linkedBayiIds.has(b.id)) {
      bayiLinkedCount += 1;
      continue;
    }
    const bidan = b.petugasInput || 'Bidan Jaga Fatmawati';
    const entry = ensureBidan(bidan);
    entry.row.bayiSehat += 1;
    addKinerja(bidan, 'asuhan_bayi_sehat');
  }

  const targets = ranap.fatmawatiTargets || {};
  const kinerjaItems: FatmawatiKinerjaItemSummary[] = FATMAWATI_KINERJA_DEFS.map((def) => {
    const realisasi = totals[def.key];
    const rawTarget = targets[def.key];
    const target = typeof rawTarget === 'number' && rawTarget > 0 ? rawTarget : null;
    const capaianPct = target !== null ? Math.round((realisasi / target) * 1000) / 10 : null;
    const status: FatmawatiKinerjaItemSummary['status'] =
      target === null ? 'TDD' : realisasi >= target ? 'TERCAPAI' : 'EVALUASI';
    return {
      key: def.key,
      nomor: def.nomor,
      label: def.label,
      shortLabel: def.shortLabel,
      realisasi,
      target,
      capaianPct,
      status,
    };
  });

  const bidanRows: FatmawatiKinerjaBidanRow[] = Object.values(bidanMap)
    .map((e) => ({
      ...e.row,
      checklistPct: e.ckCount > 0 ? Math.round((e.ckSum / e.ckCount) * 10) / 10 : null,
      soapLengkapPct: e.soapTotal > 0 ? Math.round((e.soapOk / e.soapTotal) * 1000) / 10 : null,
    }))
    .sort((a, b) => b.totalKinerja - a.totalKinerja || a.nama.localeCompare(b.nama));

  const kbByMetode = Object.entries(kbMethodMap)
    .map(([metode, count]) => ({ metode, count }))
    .sort((a, b) => b.count - a.count);

  const totalKinerja = Object.values(totals).reduce((acc, n) => acc + n, 0);

  return {
    totalAsuhan: scopeAsuhan.length,
    byJenis,
    byStatus,
    avgChecklistPct: ckCountAll > 0 ? Math.round((ckPctSum / ckCountAll) * 10) / 10 : null,
    soapLengkapPct: ckCountAll > 0 ? Math.round((soapCompleteAll / ckCountAll) * 1000) / 10 : null,
    kbByMetode,
    bayiGabungZ01Count: bayiZ01.length,
    bayiLinkedCount,
    kinerjaItems,
    bidanRows,
    totalKinerja,
    filteredAsuhan,
  };
}

function allChecked(jenis: FatmawatiAsuhanJenis, skipLast = false): Record<string, boolean> {
  const defs = FATMAWATI_ASUHAN_CHECKLISTS[jenis];
  const out: Record<string, boolean> = {};
  defs.forEach((d, idx) => {
    out[d.key] = skipLast && idx === defs.length - 1 ? false : true;
  });
  return out;
}

export function buildInitialFatmawatiSeed(
  episodes: RanapEpisode[],
  bayiList: RanapBayiRawatGabung[],
  todayIso?: string
): FatmawatiAsuhanRecord[] {
  const today = todayIso || getFatmawatiWibToday();
  const tahun = Number(today.slice(0, 4));
  const periodeBulan = today.slice(0, 7);
  const nowIso = new Date().toISOString();

  const z01Eps = episodes.filter((e) => e.kodeZona === 'Z01');
  const z01Bayi = bayiList.filter((b) => b.kodeZona === 'Z01');
  const ep0 = z01Eps[0];
  const ep1 = z01Eps[1];
  const ep2 = z01Eps[2];
  const bayi0 = z01Bayi[0];

  const makeShift = (s: ShiftCode): ShiftCode => s;

  return [
    {
      idAsuhan: `FTM-${tahun}-00001`,
      timestampInput: nowIso,
      tanggal: today,
      jam: '08:15',
      periodeBulan,
      tahun,
      shift: makeShift('SIF 1'),
      jenisAsuhan: 'HAMIL',
      statusAsuhan: 'PEMANTAUAN',
      statusKondisi: 'NORMAL',
      kbPascaNifas: 'Tidak',
      metodeKb: '',
      linkedEpisodeId: ep0?.id || '',
      linkedBayiId: '',
      noKamar: ep0?.noKamar || '301',
      noBed: ep0?.noBed || 'Bed 1',
      noRm: ep0?.noRm || '310401',
      namaPasien: ep0?.namaPasien || 'Ny. Rina Kartika',
      bidanPenanggungJawab: 'Bd. Ratna Sari',
      tdSistolik: '120',
      tdDiastolik: '80',
      nadi: '82',
      suhu: '36.6',
      rr: '18',
      parameterKhusus: {
        gpa: 'G2P1A0',
        ukMgg: '34',
        tfu: '29 cm',
        djj: '142 x/mnt',
        diagnosis: ep0?.diagnosisMasuk || 'Observasi kehamilan risiko sedang',
      },
      soapS: 'Ibu mengatakan gerak janin aktif, tidak ada nyeri kepala maupun perdarahan.',
      soapO: 'KU baik, CM, TD 120/80 mmHg, DJJ 142 x/mnt reguler, TFU 29 cm, edema (-).',
      soapA: 'G2P1A0 hamil 34 minggu janin tunggal hidup intrauterin, kondisi stabil.',
      soapP: 'Lanjutkan observasi TTV & DJJ per shift, edukasi istirahat miring kiri dan tanda bahaya.',
      checklist: allChecked('HAMIL'),
      catatanTambahan: 'Koordinasi kontrol DPJP Sp.OG saat visite pagi.',
    },
    {
      idAsuhan: `FTM-${tahun}-00002`,
      timestampInput: nowIso,
      tanggal: today,
      jam: '10:30',
      periodeBulan,
      tahun,
      shift: makeShift('SIF 1'),
      jenisAsuhan: 'NIFAS',
      statusAsuhan: 'SELESAI',
      statusKondisi: 'NORMAL',
      kbPascaNifas: 'Ya',
      metodeKb: 'IUD Pasca Salin',
      linkedEpisodeId: ep1?.id || '',
      linkedBayiId: '',
      noKamar: ep1?.noKamar || '302',
      noBed: ep1?.noBed || 'Bed 1',
      noRm: ep1?.noRm || '310402',
      namaPasien: ep1?.namaPasien || 'Ny. Siti Aminah',
      bidanPenanggungJawab: 'Bd. Ratna Sari',
      tdSistolik: '116',
      tdDiastolik: '74',
      nadi: '78',
      suhu: '36.5',
      rr: '18',
      parameterKhusus: {
        hariNifas: 'Hari ke-1',
        tfu: '2 jari bawah pusat',
        kontraksi: 'Baik / Keras',
        lokia: 'Rubra normal (±50 cc)',
        luka: 'Perineum utuh, bersih',
        laktasi: 'ASI mulai keluar lancar',
      },
      soapS: 'Ibu mengatakan sudah bisa duduk dan menyusui bayi, tidak ada perdarahan banyak.',
      soapO: 'KU baik, TD 116/74 mmHg, TFU 2 jari bawah pusat, kontraksi keras, lokia rubra normal.',
      soapA: 'P2A0 nifas hari ke-1 normal dengan akseptor KB IUD pasca salin.',
      soapP: 'Edukasi perawatan perineum, nutrisi tinggi protein, jadwal kontrol benang IUD 1 minggu.',
      checklist: allChecked('NIFAS'),
      catatanTambahan: 'Persetujuan tindakan KB IUD terdokumentasi.',
    },
    {
      idAsuhan: `FTM-${tahun}-00003`,
      timestampInput: nowIso,
      tanggal: today,
      jam: '14:40',
      periodeBulan,
      tahun,
      shift: makeShift('SIF 2'),
      jenisAsuhan: 'NIFAS',
      statusAsuhan: 'PEMANTAUAN',
      statusKondisi: 'DENGAN_PENYULIT',
      kbPascaNifas: 'Ya',
      metodeKb: 'Konseling Saja',
      linkedEpisodeId: ep2?.id || '',
      linkedBayiId: '',
      noKamar: ep2?.noKamar || '303',
      noBed: ep2?.noBed || 'Bed 2',
      noRm: ep2?.noRm || '310403',
      namaPasien: ep2?.namaPasien || 'Ny. Dewi Lestari',
      bidanPenanggungJawab: 'Bd. Nurhayati',
      tdSistolik: '150',
      tdDiastolik: '95',
      nadi: '90',
      suhu: '36.9',
      rr: '20',
      parameterKhusus: {
        hariNifas: 'Hari ke-2',
        tfu: '2 jari bawah pusat',
        kontraksi: 'Keras',
        lokia: 'Rubra sedang',
        luka: 'Luka post-SC bersih, kering',
        laktasi: 'Didampingi perlekatan',
      },
      soapS: 'Ibu mengeluh nyeri kepala ringan, nyeri luka operasi skala 3/10.',
      soapO: 'TD 150/95 mmHg, nadi 90 x/mnt, suhu 36,9°C, kontraksi baik, balutan SC bersih.',
      soapA: 'P1A0 nifas hari ke-2 post-SC dengan penyulit hipertensi pasca salin.',
      soapP: 'Observasi TD tiap 4 jam, lanjutkan antihipertensi sesuai instruksi Sp.OG, konseling KB pasca stabil.',
      checklist: allChecked('NIFAS', true),
      catatanTambahan: 'Monitoring ketat balans cairan & tanda bahaya PEB.',
    },
    {
      idAsuhan: `FTM-${tahun}-00004`,
      timestampInput: nowIso,
      tanggal: today,
      jam: '16:10',
      periodeBulan,
      tahun,
      shift: makeShift('SIF 2'),
      jenisAsuhan: 'BAYI_SEHAT',
      statusAsuhan: 'PEMANTAUAN',
      statusKondisi: 'NORMAL',
      kbPascaNifas: 'Tidak',
      metodeKb: '',
      linkedEpisodeId: bayi0?.episodeIbuId || ep1?.id || '',
      linkedBayiId: bayi0?.id || '',
      noKamar: bayi0?.noKamar || ep1?.noKamar || '302',
      noBed: bayi0?.noBed || ep1?.noBed || 'Bed 1',
      noRm: bayi0?.noRmBayi || '310402-B',
      namaPasien: bayi0?.namaBayi || 'By. Ny. Siti Aminah',
      bidanPenanggungJawab: 'Bd. Nurhayati',
      tdSistolik: '',
      tdDiastolik: '',
      nadi: '132',
      suhu: '36.8',
      rr: '44',
      parameterKhusus: {
        beratLahir: bayi0?.beratLahirGram ? `${bayi0.beratLahirGram}` : '3150',
        caraLahir: bayi0?.caraLahir || 'Normal / Spontan',
        jenisKelamin: bayi0?.jenisKelamin || 'Perempuan',
        ikterik: 'Tidak ada',
        taliPusat: 'Bersih, kering',
      },
      soapS: 'Ibu mengatakan bayi aktif menyusu setiap 2–3 jam, BAK/BAB lancar.',
      soapO: 'Suhu 36,8°C, HR 132 x/mnt, RR 44 x/mnt, gerak aktif, tangis kuat, ikterik (-).',
      soapA: 'Neonatus cukup bulan sesuai masa kehamilan, kondisi sehat rawat gabung Z01.',
      soapP: 'Lanjutkan rawat gabung, ASI eksklusif on demand, perawatan tali pusat & edukasi tanda bahaya bayi.',
      checklist: allChecked('BAYI_SEHAT'),
      catatanTambahan: 'Imunisasi HB0 dan Vit K1 terverifikasi lengkap.',
    },
  ];
}
