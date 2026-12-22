import * as XLSX from 'xlsx';
import {
  AhrqAnalyticsSummary,
  PMKP_GOVERNANCE,
  PMKP_UNIT_MAP,
  PmkpComputedIndicator,
  PmkpCultureSurveyResponse,
  PmkpIkpReport,
  formatPmkpValue,
  getPdsaDecisionMeta,
  getValidationStatusMeta,
  isIkpReportedWithin48h,
} from '../shared/pmkp';

export interface PmkpExportPayload {
  month: string;
  monthLabel: string;
  indicators: PmkpComputedIndicator[];
  ikpReports: PmkpIkpReport[];
  cultureResponses: PmkpCultureSurveyResponse[];
  cultureAnalytics: AhrqAnalyticsSummary;
}

function formatIndicatorRows(items: PmkpComputedIndicator[]) {
  return items.map((item, idx) => {
    const valMeta = getValidationStatusMeta(item.validationStatus);
    const pdsaMeta = getPdsaDecisionMeta(item.pdsaDecision);
    const unitInfo = PMKP_UNIT_MAP.get(item.def.unitCode);
    const targetStatus =
      item.meetsTarget === true
        ? 'Tercapai'
        : item.meetsTarget === false
          ? 'Belum Tercapai'
          : item.isZeroConfirmed
            ? 'TDD (0 Sampel)'
            : 'Belum Input';

    return {
      No: idx + 1,
      Kode: item.def.code,
      Kategori: item.def.category,
      'Sub Kategori': item.def.subCategory || '-',
      Unit: unitInfo ? unitInfo.shortName : item.def.unitLabel,
      'Khusus PMKP': unitInfo?.isPmkpOnly ? 'Ya' : 'Tidak',
      'Judul Indikator': item.def.title,
      Target: item.def.targetDisplay,
      Frekuensi: item.def.periodicity === 'SEMESTER' ? 'Semesteran' : 'Bulanan',
      Sumber: item.effectiveSource === 'AUTO' ? 'Otomatis Transaksi' : item.effectiveSource === 'MANUAL' ? 'Input Manual PMKP' : 'Belum Ada Data',
      Numerator: item.def.unitMeasure === 'INDEX' ? '-' : item.numerator ?? '-',
      Denominator: item.def.unitMeasure === 'INDEX' ? '-' : item.denominator ?? '-',
      Capaian: formatPmkpValue(item.achievedValue, item.def.unitMeasure, item.isZeroConfirmed),
      'Status Target': targetStatus,
      'Status Validasi': valMeta.label,
      'Keputusan PDSA': pdsaMeta.label,
      'Penanggung Jawab': item.def.profile.penanggungJawab,
      'Bukti / Catatan': item.entry?.evidenceNote || item.autoMetric.sourceDetail || '',
    };
  });
}

function autoFitColumns(ws: XLSX.WorkSheet, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  ws['!cols'] = keys.map((k) => {
    const maxLen = Math.max(
      k.length,
      ...rows.slice(0, 80).map((r) => String(r[k] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 10), 46) };
  });
}

export function exportPmkpWorkbook(payload: PmkpExportPayload): string {
  const wb = XLSX.utils.book_new();

  const inmItems = payload.indicators.filter((i) => i.def.category === 'INM');
  const imprsItems = payload.indicators.filter((i) => i.def.category === 'IMP_RS');
  const imuItems = payload.indicators.filter((i) => i.def.category === 'IMU');

  const countMet = (list: PmkpComputedIndicator[]) => list.filter((i) => i.meetsTarget === true).length;
  const countValid = (list: PmkpComputedIndicator[]) =>
    list.filter((i) => i.validationStatus === 'VALID' || i.validationStatus === 'VALID_DENGAN_CATATAN').length;
  const countEval = (list: PmkpComputedIndicator[]) => list.filter((i) => i.meetsTarget !== null).length;

  const summaryRows = [
    { Bagian: 'Identitas Pedoman', Parameter: 'Rumah Sakit', Nilai: 'RSUD Rengasdengklok Kabupaten Karawang' },
    { Bagian: 'Identitas Pedoman', Parameter: 'Nomor Dokumen Pedoman', Nilai: PMKP_GOVERNANCE.documentNumber },
    { Bagian: 'Identitas Pedoman', Parameter: 'Direktur', Nilai: PMKP_GOVERNANCE.direktur },
    { Bagian: 'Identitas Pedoman', Parameter: 'Ketua Komite Mutu & KP', Nilai: PMKP_GOVERNANCE.ketuaKomiteMutu },
    { Bagian: 'Identitas Pedoman', Parameter: 'Periode Laporan', Nilai: `${payload.monthLabel} (${payload.month})` },
    { Bagian: 'Capaian Indikator', Parameter: 'Total Indikator Mutu Resmi', Nilai: `${payload.indicators.length} Indikator (13 INM, 10 IMP-RS, 39 IMU)` },
    {
      Bagian: 'Capaian Indikator',
      Parameter: '13 INM (Nasional Permenkes 30/2022)',
      Nilai: `${countMet(inmItems)}/${countEval(inmItems)} tercapai · ${countValid(inmItems)}/${inmItems.length} tervalidasi PMKP`,
    },
    {
      Bagian: 'Capaian Indikator',
      Parameter: '10 IMP-RS (Prioritas RSUD)',
      Nilai: `${countMet(imprsItems)}/${countEval(imprsItems)} tercapai · ${countValid(imprsItems)}/${imprsItems.length} tervalidasi PMKP`,
    },
    {
      Bagian: 'Capaian Indikator',
      Parameter: '39 IMU (20 Unit Pelayanan)',
      Nilai: `${countMet(imuItems)}/${countEval(imuItems)} tercapai · ${countValid(imuItems)}/${imuItems.length} tervalidasi PMKP`,
    },
    {
      Bagian: 'Keselamatan Pasien',
      Parameter: 'Total Laporan IKP Tercatat',
      Nilai: `${payload.ikpReports.length} laporan (Merah: ${payload.ikpReports.filter((r) => r.riskBand === 'MERAH').length}, Kuning: ${payload.ikpReports.filter((r) => r.riskBand === 'KUNING').length}, Hijau: ${payload.ikpReports.filter((r) => r.riskBand === 'HIJAU').length}, Biru: ${payload.ikpReports.filter((r) => r.riskBand === 'BIRU').length})`,
    },
    {
      Bagian: 'Budaya Keselamatan',
      Parameter: 'Responden Survei Budaya AHRQ',
      Nilai: `${payload.cultureAnalytics.respondentCount} responden · % Respon Positif Keseluruhan: ${payload.cultureAnalytics.overallPositiveRate}% (${payload.cultureAnalytics.overallCategory.label})`,
    },
  ];

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  autoFitColumns(wsSummary, summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan_PMKP');

  const inmRows = formatIndicatorRows(inmItems);
  const wsInm = XLSX.utils.json_to_sheet(inmRows);
  autoFitColumns(wsInm, inmRows);
  XLSX.utils.book_append_sheet(wb, wsInm, '13_INM');

  const imprsRows = formatIndicatorRows(imprsItems);
  const wsImprs = XLSX.utils.json_to_sheet(imprsRows);
  autoFitColumns(wsImprs, imprsRows);
  XLSX.utils.book_append_sheet(wb, wsImprs, '10_IMP_RS');

  const imuRows = formatIndicatorRows(imuItems);
  const wsImu = XLSX.utils.json_to_sheet(imuRows);
  autoFitColumns(wsImu, imuRows);
  XLSX.utils.book_append_sheet(wb, wsImu, '39_IMU');

  const pdsaRows = payload.indicators.map((item, idx) => {
    const valMeta = getValidationStatusMeta(item.validationStatus);
    const pdsaMeta = getPdsaDecisionMeta(item.pdsaDecision);
    const pdsa = item.entry?.pdsa;
    return {
      No: idx + 1,
      Kode: item.def.code,
      Indikator: item.def.shortTitle,
      Unit: item.def.unitLabel,
      'Status Validasi': valMeta.label,
      'PIC Pengirim': item.entry?.picSubmittedBy || '-',
      'Verifikasi Karu': item.entry?.karuVerifiedBy || '-',
      'Catatan Karu': item.entry?.karuNote || '-',
      'Validator PMKP': item.entry?.pmkpValidatedBy || '-',
      'Catatan PMKP': item.entry?.pmkpValidationNote || '-',
      'PDSA Plan': pdsa?.plan || '-',
      'PDSA Do': pdsa?.doAction || '-',
      'Baseline (%)': pdsa?.baselineValue ?? '-',
      'Pasca Intervensi (%)': pdsa?.postValue ?? '-',
      'PDSA Study': pdsa?.studyAnalysis || '-',
      'Keputusan Act': pdsaMeta.label,
      'Catatan Act': pdsa?.actNote || '-',
    };
  });
  const wsPdsa = XLSX.utils.json_to_sheet(pdsaRows);
  autoFitColumns(wsPdsa, pdsaRows);
  XLSX.utils.book_append_sheet(wb, wsPdsa, 'Validasi_PDSA');

  const ikpRows = payload.ikpReports.map((r, idx) => ({
    No: idx + 1,
    'No. Laporan': r.reportNumber,
    'Tanggal Kejadian': r.incidentDate,
    'Jam WIB': r.incidentTime,
    'Dilaporkan <= 48 Jam': isIkpReportedWithin48h(r.incidentDate, r.incidentTime, r.reportedAt) ? 'Ya (Tepat Waktu)' : 'Terlambat (> 48 Jam)',
    'De-Identifikasi': r.patientDeidentified ? 'Ya (Disamarkan)' : 'Tidak',
    'Pasien / Inisial': r.patientName,
    'No. RM': r.medicalRecordNumber,
    Unit: r.unitName,
    'Jenis Insiden': r.jenisInsiden,
    'Judul Insiden': r.incidentTitle,
    'Akibat Insiden': r.outcomeSeverity,
    'Skor Dampak': r.dampakScore,
    'Skor Probabilitas': r.probabilitasScore,
    'Pita Risiko (Band)': r.riskBand,
    'Jenis Investigasi': r.investigationType,
    'Target SLA (Hari)': r.slaDays,
    'Penanggung Jawab': r.investigationPic,
    'Status Investigasi': r.investigationStatus,
    'Ringkasan Akar Masalah': r.rootCauseSummary || '-',
    'Rekomendasi CAPA': r.capaRecommendation || '-',
  }));
  const wsIkp = XLSX.utils.json_to_sheet(
    ikpRows.length ? ikpRows : [{ Keterangan: 'Belum ada laporan IKP pada periode ini.' }]
  );
  autoFitColumns(wsIkp, ikpRows);
  XLSX.utils.book_append_sheet(wb, wsIkp, 'Laporan_IKP_5x5');

  const cultureRows = [
    ...payload.cultureAnalytics.bySection.map((s) => ({
      Tipe: 'Ringkasan Bagian',
      Kode: `Bagian ${s.sectionId}`,
      Uraian: s.title,
      'Reverse Scored': '-',
      'Responden / Total Jawaban': `${s.positiveAnswers}/${s.totalAnswers}`,
      '% Respon Positif': `${s.positiveRate}%`,
      Kategori: s.category.label,
      'Tindak Lanjut': s.category.action,
    })),
    ...payload.cultureAnalytics.byUnit.map((u) => ({
      Tipe: 'Per Unit Utama',
      Kode: u.unitUtama,
      Uraian: `${u.respondents} responden`,
      'Reverse Scored': '-',
      'Responden / Total Jawaban': `${u.respondents} responden`,
      '% Respon Positif': `${u.positiveRate}%`,
      Kategori: u.category.label,
      'Tindak Lanjut': u.category.action,
    })),
    ...payload.cultureAnalytics.byQuestion.map((q) => ({
      Tipe: 'Per Butir Pertanyaan',
      Kode: q.id,
      Uraian: q.text,
      'Reverse Scored': q.isNegative ? 'Ya (6 - skor)' : 'Tidak',
      'Responden / Total Jawaban': `${payload.cultureResponses.length} responden`,
      '% Respon Positif': `${q.positiveRate}%`,
      Kategori: q.category.label,
      'Tindak Lanjut': q.category.action,
    })),
  ];
  const wsCulture = XLSX.utils.json_to_sheet(cultureRows);
  autoFitColumns(wsCulture, cultureRows);
  XLSX.utils.book_append_sheet(wb, wsCulture, 'Survei_Budaya_AHRQ');

  const filename = `Laporan_PMKP_RSUD_Rengasdengklok_${payload.month}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
