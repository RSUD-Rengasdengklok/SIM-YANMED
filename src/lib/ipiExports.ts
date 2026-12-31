import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type { IpiAnalyticsResult, IpiLifeSupportSummary } from '../shared/types';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import {
  addOfficialPptxContentHeader,
  addOfficialPptxCoverLogos,
  addOfficialPptxFooter,
  drawOfficialRsudKopPdf,
  drawOfficialSignaturePdf,
  getOfficialLogosDataUrls,
  type OfficialSignatoryPair,
} from './officialLetterhead';

function fmtImuPct(val: number | null): string {
  return val === null ? 'TDD' : `${val.toFixed(1)}%`;
}

export async function exportIpiPdfA4(
  analytics: IpiAnalyticsResult,
  lifeSupport: IpiLifeSupportSummary,
  signatories: OfficialSignatoryPair,
  analisisText: string
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const sum = analytics.summary;

  const startY = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: 'Laporan Kinerja & Mutu Pelayanan Intensif & Perinatologi',
    unitName: `Instalasi Pelayanan Intensif & Perinatologi · ${analytics.meta.cakupanLabel}`,
    periodLabel: analytics.meta.periodeLabel,
    printedAt,
    extraMeta: `Kapasitas ${sum.kapasitasBed} Bed · Data Agregat Tanpa Identitas Pasien`,
  });

  // 1. Ringkasan Efisiensi & Life-Support
  autoTable(doc, {
    startY,
    head: [['Indikator Utama Intensif & Perinatologi', 'Capaian', 'Keterangan']],
    body: [
      ['BOR (Bed Occupancy Rate)', `${sum.bor.toFixed(1)}%`, `Status: ${sum.borStatus} · Ideal 60–85%`],
      ['ALOS / TOI / BTO', `${sum.alos.toFixed(1)} hr / ${sum.toi.toFixed(1)} hr / ${sum.bto.toFixed(1)}x`, `HP: ${sum.hp} hari · LD: ${sum.ld} hari`],
      ['NDR / GDR', `${sum.ndr.toFixed(1)}‰ / ${sum.gdr.toFixed(1)}‰`, `Masuk: ${sum.masuk} · Keluar: ${sum.keluar}`],
      ['Ventilator Utilization Rate (VUR)', `${sum.vur.toFixed(1)}%`, `Hari Ventilator: ${sum.ventDays} hari`],
      ['Alat Kritis Aktif (Vent / Inkubator / CPAP)', `${lifeSupport.ventilator.used}/${lifeSupport.ventilator.total} · ${lifeSupport.incubator.used}/${lifeSupport.incubator.total} · ${lifeSupport.cpap.used}/${lifeSupport.cpap.total}`, `Monitor ${lifeSupport.monitor.used}/${lifeSupport.monitor.total}`],
    ],
    headStyles: { fillColor: [6, 78, 59], fontSize: 8 },
    bodyStyles: { fontSize: 7.8, cellPadding: 1.8 },
    margin: { left: 14, right: 14 },
  });

  const y1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;

  // 2. Perbandingan Unit
  autoTable(doc, {
    startY: y1 + 4.5,
    head: [['Unit', 'Bed', 'Masuk', 'Keluar', 'HP', 'BOR %', 'ALOS', 'TOI', 'VUR %', 'NDR ‰']],
    body: analytics.unitComparison.map((u) => [
      u.kodeUnit,
      String(u.kapasitasBed),
      String(u.masuk),
      String(u.keluar),
      String(u.hp),
      `${u.bor.toFixed(1)}%`,
      u.alos.toFixed(1),
      u.toi.toFixed(1),
      `${u.vur.toFixed(1)}%`,
      u.ndr.toFixed(1),
    ]),
    headStyles: { fillColor: [21, 128, 61], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.4, cellPadding: 1.6 },
    margin: { left: 14, right: 14 },
  });

  const y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  // 3. Indikator Mutu Unit (IMU)
  autoTable(doc, {
    startY: y2 + 4.5,
    head: [['Kode', 'Unit', 'Indikator Mutu Unit (IMU)', 'N / D', 'Capaian', 'Target', 'Status']],
    body: analytics.imuList.map((m) => [
      m.kode,
      m.unit,
      m.nama,
      `${m.numerator}/${m.denominator}`,
      fmtImuPct(m.capaian),
      m.targetText,
      m.status,
    ]),
    headStyles: { fillColor: [6, 78, 59], fontSize: 7.3 },
    bodyStyles: { fontSize: 7.1, cellPadding: 1.5 },
    margin: { left: 14, right: 14 },
  });

  // Page 2: 6 SKP, Top 10 ICD-10, Analisis & Tanda Tangan
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(6, 78, 59);
  doc.text('6 SASARAN KESELAMATAN PASIEN (SKP) & TOP 10 ICD-10', 14, 16);

  autoTable(doc, {
    startY: 20,
    head: [['SKP', 'Sasaran Keselamatan Pasien', 'N / D', 'Capaian', 'Target', 'Status']],
    body: analytics.skpSummary.map((s) => [
      s.key,
      s.nama,
      `${s.num}/${s.den}`,
      fmtImuPct(s.capaian),
      `>= ${s.target}%`,
      s.status,
    ]),
    headStyles: { fillColor: [21, 128, 61], fontSize: 7.6 },
    bodyStyles: { fontSize: 7.5, cellPadding: 1.7 },
    margin: { left: 14, right: 14 },
  });

  const y3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 80;
  autoTable(doc, {
    startY: y3 + 5,
    head: [['No', 'Top 10 Diagnosis ICD-10 Kritis & Neonatal', 'Jumlah Kasus']],
    body: (analytics.top10Icd.length ? analytics.top10Icd : [{ label: 'Belum ada data diagnosis', jumlah: 0 }]).map((d, idx) => [
      String(idx + 1),
      d.label,
      String(d.jumlah),
    ]),
    headStyles: { fillColor: [6, 78, 59], fontSize: 7.6 },
    bodyStyles: { fontSize: 7.5, cellPadding: 1.6 },
    columnStyles: { 2: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  const y4 = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('ANALISIS MUTU & REKOMENDASI (PDSA)', 14, y4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  const lines = doc.splitTextToSize((analisisText || analytics.pdsaNarrative || '-').trim(), 182);
  doc.text(lines.slice(0, 10), 14, y4 + 5);

  drawOfficialSignaturePdf(doc, y4 + 8 + Math.min(lines.length, 10) * 4, signatories, todayDmy);

  const safePeriod = analytics.meta.periodeLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Laporan_IPI_${analytics.meta.cakupan}_${safePeriod}.pdf`);
}

export async function exportIpiPptx8Slides(
  analytics: IpiAnalyticsResult,
  lifeSupport: IpiLifeSupportSummary,
  signatories: OfficialSignatoryPair,
  analisisText: string
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  const sum = analytics.summary;
  const PRIMARY = '064E3B';
  const ACCENT = '15803D';
  const TOTAL_SLIDES = 8;
  const unitLabel = `IPI · ${analytics.meta.cakupanLabel}`;

  // Slide 1: Cover dengan 2 Logo Resmi
  const s1 = pptx.addSlide();
  s1.background = { color: PRIMARY };
  addOfficialPptxCoverLogos(s1, logos);
  s1.addText('PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN', {
    x: 1.75,
    y: 0.5,
    w: 6.5,
    h: 0.3,
    fontSize: 10.5,
    bold: true,
    color: 'A7F3D0',
    align: 'center',
  });
  s1.addText('RSUD RENGASDENGKLOK', {
    x: 1.75,
    y: 0.82,
    w: 6.5,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
  });
  s1.addText('Laporan Kinerja & Mutu\nPelayanan Intensif & Perinatologi', {
    x: 0.65,
    y: 1.85,
    w: 8.7,
    h: 1.45,
    fontSize: 30,
    bold: true,
    color: 'FFFFFF',
  });
  s1.addText(`${analytics.meta.cakupanLabel} · Periode ${analytics.meta.periodeLabel}`, {
    x: 0.65,
    y: 3.45,
    w: 8.7,
    h: 0.4,
    fontSize: 14,
    color: 'D1FAE5',
  });
  s1.addText(`Disusun oleh: ${signatories.pembuatNama} (${signatories.pembuatJabatan})`, {
    x: 0.65,
    y: 4.88,
    w: 8.7,
    h: 0.35,
    fontSize: 10,
    color: 'A7F3D0',
  });

  // Slide 2: Ringkasan Eksekutif & Alat Kritis
  const s2 = pptx.addSlide();
  addOfficialPptxContentHeader(s2, logos, 'Ringkasan Eksekutif & Kesiapan Alat Kritis', `${analytics.meta.cakupanLabel} · ${analytics.meta.periodeLabel}`);
  const kpis = [
    ['BOR', `${sum.bor.toFixed(1)}%`, `Status ${sum.borStatus} · ${sum.kapasitasBed} Bed`],
    ['ALOS / TOI', `${sum.alos.toFixed(1)} / ${sum.toi.toFixed(1)} hr`, `BTO ${sum.bto.toFixed(1)}x · HP ${sum.hp}`],
    ['NDR / GDR', `${sum.ndr.toFixed(1)} / ${sum.gdr.toFixed(1)}‰`, `Masuk ${sum.masuk} · Keluar ${sum.keluar}`],
    ['VUR (Ventilator)', `${sum.vur.toFixed(1)}%`, `${sum.ventDays} hari pemakaian`],
    ['Ventilator / CPAP', `${lifeSupport.ventilator.used}/${lifeSupport.ventilator.total} · ${lifeSupport.cpap.used}/${lifeSupport.cpap.total}`, 'Terpakai / Total Unit'],
    ['Inkubator / Monitor', `${lifeSupport.incubator.used}/${lifeSupport.incubator.total} · ${lifeSupport.monitor.used}/${lifeSupport.monitor.total}`, 'Kesiapan Perangkat Kritis'],
  ];
  kpis.forEach(([k, v, sub], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * 3.05;
    const y = 1.15 + row * 1.75;
    s2.addShape('roundRect', { x, y, w: 2.85, h: 1.5, fill: { color: 'F3FAF5' }, line: { color: 'C6E4D0', width: 1 } });
    s2.addText(k, { x: x + 0.16, y: y + 0.14, w: 2.5, h: 0.28, fontSize: 10.5, bold: true, color: ACCENT });
    s2.addText(v, { x: x + 0.16, y: y + 0.48, w: 2.5, h: 0.5, fontSize: 20, bold: true, color: '0F1E17' });
    s2.addText(sub, { x: x + 0.16, y: y + 1.08, w: 2.5, h: 0.26, fontSize: 9.5, color: '55695E' });
  });
  addOfficialPptxFooter(s2, unitLabel, analytics.meta.periodeLabel, 2, TOTAL_SLIDES);

  // Slide 3: Perbandingan Unit Intensif & Perinatologi
  const s3 = pptx.addSlide();
  addOfficialPptxContentHeader(s3, logos, 'Performa Unit Intensif & Perinatologi', 'Perbandingan utilisasi, BOR, ALOS, TOI, VUR, dan NDR');
  s3.addTable(
    [
      ['Unit', 'Bed', 'Masuk', 'Keluar', 'HP', 'BOR %', 'ALOS', 'TOI', 'VUR %', 'NDR ‰'],
      ...analytics.unitComparison.map((u) => [
        u.kodeUnit, String(u.kapasitasBed), String(u.masuk), String(u.keluar), String(u.hp),
        `${u.bor.toFixed(1)}%`, u.alos.toFixed(1), u.toi.toFixed(1), `${u.vur.toFixed(1)}%`, u.ndr.toFixed(1),
      ]),
    ].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {} }))
    ),
    { x: 0.5, y: 1.15, w: 9.0, fontSize: 10, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s3, unitLabel, analytics.meta.periodeLabel, 3, TOTAL_SLIDES);

  // Slide 4: Indikator Mutu Unit (IMU)
  const s4 = pptx.addSlide();
  addOfficialPptxContentHeader(s4, logos, 'Capaian Indikator Mutu Unit (IMU)', 'Evaluasi standar pelayanan ICU, PICU, NICU, Perinatologi & HCU');
  s4.addTable(
    [
      ['Kode', 'Unit', 'Indikator Mutu', 'N / D', 'Capaian', 'Target', 'Status'],
      ...analytics.imuList.slice(0, 10).map((m) => [
        m.kode, m.unit, m.nama, `${m.numerator}/${m.denominator}`, fmtImuPct(m.capaian), m.targetText, m.status,
      ]),
    ].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: ACCENT }, color: 'FFFFFF' } : {} }))
    ),
    { x: 0.5, y: 1.05, w: 9.0, fontSize: 8.8, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s4, unitLabel, analytics.meta.periodeLabel, 4, TOTAL_SLIDES);

  // Slide 5: 6 Sasaran Keselamatan Pasien (SKP)
  const s5 = pptx.addSlide();
  addOfficialPptxContentHeader(s5, logos, '6 Sasaran Keselamatan Pasien (SKP)', 'Kepatuhan keselamatan pasien area kritis & perinatologi');
  s5.addTable(
    [
      ['SKP', 'Sasaran Keselamatan Pasien', 'N / D', 'Capaian', 'Target', 'Status'],
      ...analytics.skpSummary.map((s) => [s.key, s.nama, `${s.num}/${s.den}`, fmtImuPct(s.capaian), `>= ${s.target}%`, s.status]),
    ].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {} }))
    ),
    { x: 0.5, y: 1.15, w: 9.0, fontSize: 10.5, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s5, unitLabel, analytics.meta.periodeLabel, 5, TOTAL_SLIDES);

  // Slide 6: Top 10 ICD-10 & Distribusi Jaminan
  const s6 = pptx.addSlide();
  addOfficialPptxContentHeader(s6, logos, 'Top Diagnosis ICD-10 & Distribusi Jaminan', 'Profil kasus kritis dan pembiayaan pasien (agregat bebas PII)');
  s6.addTable(
    [
      ['Top ICD-10 Kritis / Neonatal', 'Kasus'],
      ...(analytics.top10Icd.length ? analytics.top10Icd.slice(0, 7).map((d) => [d.label, String(d.jumlah)]) : [['Belum ada data', '0']]),
    ].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {} }))
    ),
    { x: 0.5, y: 1.1, w: 5.3, fontSize: 9.5, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  const jamEntries = Object.entries(analytics.distributions.jaminan).sort((a, b) => b[1] - a[1]).slice(0, 7);
  s6.addTable(
    [
      ['Jaminan', 'Jumlah'],
      ...(jamEntries.length ? jamEntries.map(([k, v]) => [k, String(v)]) : [['Belum ada data', '0']]),
    ].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: ACCENT }, color: 'FFFFFF' } : {} }))
    ),
    { x: 6.0, y: 1.1, w: 3.5, fontSize: 9.5, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s6, unitLabel, analytics.meta.periodeLabel, 6, TOTAL_SLIDES);

  // Slide 7: Profil Neonatal & Readmisi Agregat (Zero-PII)
  const s7 = pptx.addSlide();
  addOfficialPptxContentHeader(s7, logos, 'Profil Neonatal & Ringkasan Readmisi (Agregat)', 'Distribusi Berat Badan Lahir, APGAR, dan jumlah readmisi tanpa identitas');
  const bblRows = analytics.neonatalAnalytics.bblKeys.map((k) => [k, String(analytics.neonatalAnalytics.bblTotals[k] || 0)]);
  s7.addTable(
    [['Kategori Berat Badan Lahir', 'Jumlah'], ...(bblRows.length ? bblRows : [['Belum ada data', '0']])].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {} }))
    ),
    { x: 0.5, y: 1.15, w: 4.4, fontSize: 9.5, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  const apgarRows = analytics.neonatalAnalytics.apgarKeys.map((k) => [
    k,
    String(analytics.neonatalAnalytics.apgar1Totals[k] || 0),
    String(analytics.neonatalAnalytics.apgar5Totals[k] || 0),
  ]);
  s7.addTable(
    [['Kategori APGAR', 'Menit 1', 'Menit 5'], ...(apgarRows.length ? apgarRows : [['Belum ada data', '0', '0']])].map((r, idx) =>
      r.map((c) => ({ text: c, options: idx === 0 ? { bold: true, fill: { color: ACCENT }, color: 'FFFFFF' } : {} }))
    ),
    { x: 5.1, y: 1.15, w: 4.4, fontSize: 9.5, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  s7.addShape('roundRect', { x: 0.5, y: 3.9, w: 9.0, h: 0.95, fill: { color: 'F3FAF5' }, line: { color: 'C6E4D0', width: 1 } });
  s7.addText(
    `Ringkasan Readmisi Periode Aktif: ${analytics.readmissionCases.length} kasus readmisi terdeteksi (ICU <72 jam / PICU <48 jam) · Laporan disajikan secara agregat tanpa PII pasien sesuai UU PDP.`,
    { x: 0.7, y: 4.08, w: 8.6, h: 0.6, fontSize: 10.5, bold: true, color: '064E3B' }
  );
  addOfficialPptxFooter(s7, unitLabel, analytics.meta.periodeLabel, 7, TOTAL_SLIDES);

  // Slide 8: Analisis & Rekomendasi PDSA + Pengesahan
  const s8 = pptx.addSlide();
  addOfficialPptxContentHeader(s8, logos, 'Analisis Mutu, Rekomendasi PDSA & Pengesahan', 'Tindak lanjut peningkatan keselamatan pasien dan efisiensi ruang intensif');
  const lines = (analisisText || analytics.pdsaNarrative || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  lines.slice(0, 6).forEach((line, idx) => {
    s8.addText(`• ${line}`, { x: 0.55, y: 1.1 + idx * 0.52, w: 8.9, h: 0.46, fontSize: 10.5, color: '0F1E17' });
  });
  s8.addShape('roundRect', { x: 0.5, y: 4.35, w: 9.0, h: 0.72, fill: { color: 'F8FAFC' }, line: { color: 'CBD5E1', pt: 0.75 } });
  s8.addText(
    `Mengetahui: ${signatories.mengetahuiNama} (${signatories.mengetahuiJabatan})   |   Pembuat: ${signatories.pembuatNama} (${signatories.pembuatJabatan})`,
    { x: 0.65, y: 4.52, w: 8.7, h: 0.38, fontSize: 9.5, bold: true, color: '0F172A', align: 'center' }
  );
  addOfficialPptxFooter(s8, unitLabel, analytics.meta.periodeLabel, 8, TOTAL_SLIDES);

  const safePeriod = analytics.meta.periodeLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  await pptx.writeFile({ fileName: `Presentasi_IPI_${analytics.meta.cakupan}_${safePeriod}_8Slide.pptx` });
}
