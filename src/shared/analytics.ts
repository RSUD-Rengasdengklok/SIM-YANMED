import {
  AnalyticsSummary,
  ExamMasterItem,
  MonthlyBreakdownPoint,
  PeriodFilter,
  QualityTargets,
  ServiceRecord,
  UnitCode,
} from './types.ts';
import {
  ASAL_PASIEN_DEFAULT,
  HOSPITAL_UNITS,
  JAMINAN_DEFAULT,
  MONTH_NAMES_ID,
  MONTH_SHORTS_ID,
  UNIT_MAP,
} from './unitsData.ts';
import { buildRadiologyTarifLookup } from './radiologyCatalog.ts';

export function computeAnalytics(
  allRecords: ServiceRecord[],
  targets: QualityTargets,
  unitScope: UnitCode | 'ALL',
  filter: PeriodFilter,
  examListInput?: ExamMasterItem[]
): AnalyticsSummary {
  const scopeRecords =
    unitScope === 'ALL' ? allRecords : allRecords.filter((r) => r.unitCode === unitScope);
  const { getTarif } = buildRadiologyTarifLookup(
    examListInput ? examListInput.filter((e) => e.unitCode === 'RAD') : undefined
  );

  let annualYear = Number(filter.tahun) || new Date().getFullYear();
  if (filter.periodeTipe === 'Bulanan' && filter.periodeBulan) {
    annualYear = Number(filter.periodeBulan.slice(0, 4)) || annualYear;
  } else if (filter.periodeTipe === 'Kustom' && filter.endDate) {
    annualYear = Number(filter.endDate.slice(0, 4)) || annualYear;
  }

  const filtered = scopeRecords.filter((t) => {
    if (filter.periodeTipe === 'Bulanan' && filter.periodeBulan) {
      return t.periodeBulan === filter.periodeBulan;
    }
    if (filter.periodeTipe === 'Triwulan' && filter.tahun && filter.triwulan) {
      return Number(t.tahun) === Number(filter.tahun) && t.periodeTriwulan === filter.triwulan;
    }
    if (filter.periodeTipe === 'Tahunan' && filter.tahun) {
      return Number(t.tahun) === Number(filter.tahun);
    }
    if (filter.periodeTipe === 'Kustom' && filter.startDate && filter.endDate) {
      return t.tanggalMasuk >= filter.startDate && t.tanggalMasuk <= filter.endDate;
    }
    return true;
  });

  const monthlyBreakdown: MonthlyBreakdownPoint[] = MONTH_NAMES_ID.map((lbl, idx) => {
    const byJaminan: Record<string, number> = {};
    JAMINAN_DEFAULT.forEach((k) => { byJaminan[k] = 0; });
    const byAsal: Record<string, number> = {};
    ASAL_PASIEN_DEFAULT.forEach((k) => { byAsal[k] = 0; });
    return {
      monthIndex: idx + 1,
      bulanKey: `${annualYear}-${String(idx + 1).padStart(2, '0')}`,
      label: lbl,
      shortLabel: MONTH_SHORTS_ID[idx],
      total: 0,
      byShift: { 'SIF 1': 0, 'SIF 2': 0, 'SIF 3': 0 },
      byUsia: { Balita: 0, Anak: 0, Dewasa: 0, Lansia: 0 },
      byGender: { 'Laki-laki': 0, Perempuan: 0 },
      byJaminan,
      byAsal,
      thoraxTotal: 0,
      thoraxSesuai: 0,
      capaianThorax: 0,
      thoraxStatus: 'EVALUASI',
      filmTotal: 0,
      filmReject: 0,
      angkaReject: 0,
      rejectStatus: 'TERCAPAI',
      slaTotal: 0,
      slaSesuai: 0,
      capaianSla: 0,
      pendapatan: 0,
    };
  });

  let annThoraxTotal = 0;
  let annThoraxSesuai = 0;
  let annFilmTotal = 0;
  let annFilmReject = 0;
  let annTotalPendapatan = 0;

  scopeRecords.forEach((t) => {
    if (Number(t.tahun) !== annualYear) return;
    const mp = parseInt(String(t.periodeBulan || '').split('-')[1] || '0', 10);
    if (mp < 1 || mp > 12) return;
    const row = monthlyBreakdown[mp - 1];
    const txTarif = t.unitCode === 'RAD' ? getTarif(t.jenisPemeriksaan) : 0;
    row.total++;
    row.pendapatan = (row.pendapatan || 0) + txTarif;
    annTotalPendapatan += txTarif;
    row.byShift[t.sif] = (row.byShift[t.sif] || 0) + 1;
    row.byUsia[t.kategoriUsia] = (row.byUsia[t.kategoriUsia] || 0) + 1;
    row.byGender[t.jenisKelamin] = (row.byGender[t.jenisKelamin] || 0) + 1;
    row.byJaminan[t.jenisJaminan] = (row.byJaminan[t.jenisJaminan] || 0) + 1;
    row.byAsal[t.asalPasien] = (row.byAsal[t.asalPasien] || 0) + 1;

    const fTot = Number(t.jmlFilmTerpakai || 0) + Number(t.jmlFilmDitolak || 0);
    const fRej = Number(t.jmlFilmDitolak || 0);
    row.filmTotal += fTot;
    row.filmReject += fRej;
    annFilmTotal += fTot;
    annFilmReject += fRej;

    const isDone = t.statusWaktuTunggu !== 'Menunggu Ekspertise' && t.statusWaktuTunggu !== 'Menunggu Verifikasi';
    if (isDone) {
      row.slaTotal++;
      if (t.statusWaktuTunggu === 'Sesuai Standar' || t.statusWaktuTunggu === 'Selesai (Non-Thorax)') {
        row.slaSesuai++;
      }
    }

    if (t.isThorax && isDone) {
      row.thoraxTotal++;
      annThoraxTotal++;
      if (t.statusWaktuTunggu === 'Sesuai Standar') {
        row.thoraxSesuai++;
        annThoraxSesuai++;
      }
    }
  });

  monthlyBreakdown.forEach((row) => {
    row.capaianThorax = row.thoraxTotal > 0 ? Math.round((row.thoraxSesuai / row.thoraxTotal) * 10000) / 100 : 0;
    row.thoraxStatus = row.thoraxTotal > 0 && row.capaianThorax >= targets.thoraxTargetPercent ? 'TERCAPAI' : 'EVALUASI';
    row.angkaReject = row.filmTotal > 0 ? Math.round((row.filmReject / row.filmTotal) * 10000) / 100 : 0;
    row.rejectStatus = row.angkaReject <= targets.rejectMaxPercent ? 'TERCAPAI' : 'EVALUASI';
    row.capaianSla = row.slaTotal > 0 ? Math.round((row.slaSesuai / row.slaTotal) * 10000) / 100 : 0;
  });

  const annCapaianThorax = annThoraxTotal > 0 ? Math.round((annThoraxSesuai / annThoraxTotal) * 10000) / 100 : 0;
  const annAngkaReject = annFilmTotal > 0 ? Math.round((annFilmReject / annFilmTotal) * 10000) / 100 : 0;

  const totalKunjungan = filtered.length;
  const menungguVerifikasi = filtered.filter(
    (t) => t.statusWaktuTunggu === 'Menunggu Ekspertise' || t.statusWaktuTunggu === 'Menunggu Verifikasi'
  ).length;
  const selesaiRecords = filtered.filter(
    (t) => t.statusWaktuTunggu !== 'Menunggu Ekspertise' && t.statusWaktuTunggu !== 'Menunggu Verifikasi'
  );
  const slaSesuaiRecords = selesaiRecords.filter(
    (t) => t.statusWaktuTunggu === 'Sesuai Standar' || t.statusWaktuTunggu === 'Selesai (Non-Thorax)'
  );
  const capaianSla = selesaiRecords.length > 0
    ? Math.round((slaSesuaiRecords.length / selesaiRecords.length) * 10000) / 100
    : 0;
  const unitTargetPct = unitScope === 'ALL' ? 85 : UNIT_MAP[unitScope].targetPercent;
  const slaStatus: 'TERCAPAI' | 'EVALUASI' = selesaiRecords.length > 0 && capaianSla >= unitTargetPct ? 'TERCAPAI' : 'EVALUASI';

  const thoraxSelesai = filtered.filter(
    (t) => t.isThorax && t.statusWaktuTunggu !== 'Menunggu Ekspertise'
  );
  const thoraxSesuai = thoraxSelesai.filter((t) => t.statusWaktuTunggu === 'Sesuai Standar');
  const capaianThorax = thoraxSelesai.length > 0
    ? Math.round((thoraxSesuai.length / thoraxSelesai.length) * 10000) / 100
    : 0;

  let totalFilmTerpakai = 0;
  let totalFilmReject = 0;
  let totalPendapatan = 0;
  let kasusKritis = 0;
  let durSum = 0;
  let durCount = 0;

  const byAsal: Record<string, number> = {};
  const byJaminan: Record<string, number> = {};
  const byUsia = { Balita: 0, Anak: 0, Dewasa: 0, Lansia: 0 };
  const byGender = { 'Laki-laki': 0, Perempuan: 0 };
  const byShift = { 'SIF 1': 0, 'SIF 2': 0, 'SIF 3': 0 };
  const byModalitas: Record<string, number> = {};
  const byPemeriksaan: Record<string, number> = {};
  const byAlasanReject: Record<string, number> = {};
  const pendapatanByModalitas: Record<string, number> = {};
  const pendapatanByJaminan: Record<string, number> = {};
  const byDay: Record<string, { total: number; sif1: number; sif2: number; sif3: number; thorax: number; reject: number }> = {};

  filtered.forEach((t) => {
    const txTarif = t.unitCode === 'RAD' ? getTarif(t.jenisPemeriksaan) : 0;
    totalPendapatan += txTarif;
    totalFilmTerpakai += Number(t.jmlFilmTerpakai || 0);
    totalFilmReject += Number(t.jmlFilmDitolak || 0);
    if (t.prioritas === 'Kritis') kasusKritis++;
    if (t.durasiMenit !== null && !isNaN(t.durasiMenit)) {
      durSum += t.durasiMenit;
      durCount++;
    }
    byAsal[t.asalPasien] = (byAsal[t.asalPasien] || 0) + 1;
    byJaminan[t.jenisJaminan] = (byJaminan[t.jenisJaminan] || 0) + 1;
    byUsia[t.kategoriUsia] = (byUsia[t.kategoriUsia] || 0) + 1;
    byGender[t.jenisKelamin] = (byGender[t.jenisKelamin] || 0) + 1;
    byShift[t.sif] = (byShift[t.sif] || 0) + 1;
    byModalitas[t.modalitas] = (byModalitas[t.modalitas] || 0) + 1;
    byPemeriksaan[t.jenisPemeriksaan] = (byPemeriksaan[t.jenisPemeriksaan] || 0) + 1;
    if (t.unitCode === 'RAD') {
      pendapatanByModalitas[t.modalitas || 'Lainnya'] =
        (pendapatanByModalitas[t.modalitas || 'Lainnya'] || 0) + txTarif;
      pendapatanByJaminan[t.jenisJaminan || 'Lainnya'] =
        (pendapatanByJaminan[t.jenisJaminan || 'Lainnya'] || 0) + txTarif;
    }
    if (t.statusFilm === 'Reject' && t.alasanReject) {
      byAlasanReject[t.alasanReject] = (byAlasanReject[t.alasanReject] || 0) + Math.max(1, Number(t.jmlFilmDitolak || 1));
    }

    const dk = t.tanggalMasuk.slice(0, 10);
    if (!byDay[dk]) byDay[dk] = { total: 0, sif1: 0, sif2: 0, sif3: 0, thorax: 0, reject: 0 };
    byDay[dk].total++;
    if (t.sif === 'SIF 1') byDay[dk].sif1++;
    else if (t.sif === 'SIF 2') byDay[dk].sif2++;
    else byDay[dk].sif3++;
    if (t.isThorax) byDay[dk].thorax++;
    if (t.statusFilm === 'Reject') byDay[dk].reject += Math.max(1, Number(t.jmlFilmDitolak || 1));
  });

  const denomFilm = totalFilmTerpakai + totalFilmReject;
  const angkaReject = denomFilm > 0 ? Math.round((totalFilmReject / denomFilm) * 10000) / 100 : 0;
  const thoraxStatus: 'TERCAPAI' | 'EVALUASI' = thoraxSelesai.length > 0 && capaianThorax >= targets.thoraxTargetPercent ? 'TERCAPAI' : 'EVALUASI';
  const rejectStatus: 'TERCAPAI' | 'EVALUASI' = angkaReject <= targets.rejectMaxPercent ? 'TERCAPAI' : 'EVALUASI';

  const dailyTrend = Object.keys(byDay)
    .sort()
    .slice(-31)
    .map((iso) => {
      const p = iso.split('-');
      return {
        tanggal: iso,
        label: p.length === 3 ? `${p[2]}/${p[1]}` : iso,
        fullDate: p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso,
        ...byDay[iso],
      };
    });

  const filteredAll = allRecords.filter((t) => {
    if (filter.periodeTipe === 'Bulanan' && filter.periodeBulan) return t.periodeBulan === filter.periodeBulan;
    if (filter.periodeTipe === 'Triwulan' && filter.tahun && filter.triwulan) {
      return Number(t.tahun) === Number(filter.tahun) && t.periodeTriwulan === filter.triwulan;
    }
    if (filter.periodeTipe === 'Tahunan' && filter.tahun) return Number(t.tahun) === Number(filter.tahun);
    if (filter.periodeTipe === 'Kustom' && filter.startDate && filter.endDate) {
      return t.tanggalMasuk >= filter.startDate && t.tanggalMasuk <= filter.endDate;
    }
    return true;
  });

  const byUnit = HOSPITAL_UNITS.map((u) => {
    const recs = filteredAll.filter((r) => r.unitCode === u.code);
    const pending = recs.filter(
      (r) => r.statusWaktuTunggu === 'Menunggu Ekspertise' || r.statusWaktuTunggu === 'Menunggu Verifikasi'
    ).length;
    const done = recs.filter(
      (r) => r.statusWaktuTunggu !== 'Menunggu Ekspertise' && r.statusWaktuTunggu !== 'Menunggu Verifikasi'
    );
    const ok = done.filter(
      (r) => r.statusWaktuTunggu === 'Sesuai Standar' || r.statusWaktuTunggu === 'Selesai (Non-Thorax)'
    );
    const pct = done.length > 0 ? Math.round((ok.length / done.length) * 1000) / 10 : 0;
    const durs = done.map((r) => r.durasiMenit).filter((v): v is number => v !== null);
    const avg = durs.length > 0 ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;
    const targetPct = targets.byUnit[u.code]?.targetPercent ?? u.targetPercent;
    return {
      unitCode: u.code,
      unitName: u.name,
      shortName: u.shortName,
      category: u.category,
      total: recs.length,
      pending,
      capaianSla: pct,
      targetPercent: targetPct,
      status: (done.length > 0 && pct >= targetPct ? 'TERCAPAI' : 'EVALUASI') as 'TERCAPAI' | 'EVALUASI',
      avgMinutes: avg,
      kritis: recs.filter((r) => r.prioritas === 'Kritis').length,
    };
  });

  const examList = Object.keys(byPemeriksaan)
    .map((nama) => {
      const jumlah = byPemeriksaan[nama];
      const tarif = unitScope === 'RAD' ? getTarif(nama) : 0;
      return { nama, jumlah, tarif, pendapatan: jumlah * tarif };
    })
    .sort((a, b) => b.jumlah - a.jumlah);

  const narasi: string[] = [];
  if (unitScope === 'RAD' || unitScope === 'ALL') {
    if (thoraxStatus === 'TERCAPAI') {
      narasi.push(
        `Indikator Waktu Tunggu Foto Thorax mencapai ${capaianThorax.toFixed(2)}% (TERCAPAI, melampaui target >=${targets.thoraxTargetPercent}% dengan batas <=${targets.thoraxMaxMinutes} menit).`
      );
    } else {
      narasi.push(
        `PERLU EVALUASI: Capaian Waktu Tunggu Foto Thorax sebesar ${capaianThorax.toFixed(2)}%, di bawah target >=${targets.thoraxTargetPercent}%. Direkomendasikan percepatan ekspertise dokter spesialis radiologi terutama pada SIF 2 dan SIF 3.`
      );
    }
    if (rejectStatus === 'TERCAPAI') {
      narasi.push(
        `Indikator Angka Reject Film terkendali pada ${angkaReject.toFixed(2)}% (TERCAPAI, di bawah batas <=${targets.rejectMaxPercent}%).`
      );
    } else {
      narasi.push(
        `PERLU EVALUASI: Angka Reject Film sebesar ${angkaReject.toFixed(2)}% melebihi ambang <=${targets.rejectMaxPercent}%. Disarankan supervisi teknik posisi dan kalibrasi mesin/printer.`
      );
    }
  }
  if (unitScope !== 'RAD') {
    narasi.push(
      `Capaian SLA ${unitScope === 'ALL' ? 'Lintas 14 Unit' : UNIT_MAP[unitScope]?.name || unitScope} tercatat ${capaianSla.toFixed(2)}% (${slaStatus}) dari ${totalKunjungan} layanan dengan ${menungguVerifikasi} antrean aktif dan ${kasusKritis} kasus prioritas kritis.`
    );
  }

  return {
    unitScope,
    annualYear,
    targets,
    kpi: {
      totalKunjungan,
      menungguVerifikasi,
      slaTotal: selesaiRecords.length,
      slaSesuai: slaSesuaiRecords.length,
      capaianSla,
      slaStatus,
      thoraxTotal: thoraxSelesai.length,
      thoraxSesuai: thoraxSesuai.length,
      capaianThorax,
      thoraxStatus,
      totalFilmTerpakai,
      totalFilmReject,
      angkaReject,
      rejectStatus,
      kasusKritis,
      rataDurasiMenit: durCount > 0 ? Math.round(durSum / durCount) : 0,
      totalPendapatan,
      rataTarif: totalKunjungan > 0 ? Math.round(totalPendapatan / totalKunjungan) : 0,
    },
    annualQualitySummary: {
      thoraxTotal: annThoraxTotal,
      thoraxSesuai: annThoraxSesuai,
      capaianThorax: annCapaianThorax,
      thoraxStatus: annThoraxTotal > 0 && annCapaianThorax >= targets.thoraxTargetPercent ? 'TERCAPAI' : 'EVALUASI',
      filmTotal: annFilmTotal,
      filmReject: annFilmReject,
      angkaReject: annAngkaReject,
      rejectStatus: annAngkaReject <= targets.rejectMaxPercent ? 'TERCAPAI' : 'EVALUASI',
      totalPendapatan: annTotalPendapatan,
    },
    dailyTrend,
    monthlyBreakdown,
    byAsal,
    byJaminan,
    byUsia,
    byGender,
    byShift,
    byModalitas,
    byAlasanReject,
    pendapatanByModalitas,
    pendapatanByJaminan,
    byUnit,
    top10Exams: examList.slice(0, 10),
    allActiveExams: examList,
    narasi,
  };
}
