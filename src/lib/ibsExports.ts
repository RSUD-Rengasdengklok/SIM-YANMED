import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  buildIbs12MonthMatrix,
  computeIbsTeamStats,
  exportIbsOperationsToCsv,
  formatPctOrTdd,
  getRecapExtractor,
  MONTH_SHORT_ID,
  type IbsKendalaRtl,
  type IbsLingkunganSkpLog,
  type IbsOperation,
  type IbsQualityIndicatorSummary,
  type IbsSdmRecord,
  type IbsShiftSensus,
  type IbsSignatories,
} from '../shared/ibs';

export interface IbsExportContext {
  periodeLabel: string;
  tahun: number;
  ksmLabel: string;
  periodOps: IbsOperation[];
  yearOps: IbsOperation[];
  indicators: IbsQualityIndicatorSummary[];
  shiftSensus: IbsShiftSensus[];
  lingkunganLogs: IbsLingkunganSkpLog[];
  sdmRecords: IbsSdmRecord[];
  kendalaRtl: IbsKendalaRtl[];
  signatories: IbsSignatories;
}

export function triggerCsvDownload(filename: string, content: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadIbsOperationsCsv(ops: IbsOperation[], periodeLabel: string): void {
  const csv = exportIbsOperationsToCsv(ops);
  const safe = periodeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  triggerCsvDownload(`SIM-IBS_Operasi_${safe}.csv`, csv);
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const d = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return d.lastAutoTable?.finalY ?? fallback;
}

export function exportIbsPdfA4(ctx: IbsExportContext): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const activeOps = ctx.periodOps.filter((o) => o.statusPelaksanaan !== 'Dibatalkan');
  const elektifCount = activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif')).length;
  const citoCount = activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length;
  const odcsCount = activeOps.filter((o) => o.sifatOperasi.includes('ODCS')).length;
  const tundaCount = ctx.periodOps.filter((o) => o.statusPelaksanaan === 'Ditunda' || o.isDitundaLebih1Jam).length;
  const batalCount = ctx.periodOps.filter((o) => o.statusPelaksanaan === 'Dibatalkan').length;
  const infeksiusCount = activeOps.filter((o) => o.statusInfeksi === 'Infeksius').length;
  const scKat1Count = activeOps.filter((o) => o.isScEmergensiKat1).length;

  // Kop Resmi RSUD
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('RSUD RENGASDENGKLOK — KABUPATEN KARAWANG', 14, 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('LAPORAN RESMI INSTALASI BEDAH SENTRAL (SIM-IBS) & 10 INDIKATOR MUTU', 14, 16);
  doc.setFontSize(8.5);
  doc.text(`Periode: ${ctx.periodeLabel}  |  KSM/SMF: ${ctx.ksmLabel}`, 14, 21);

  doc.setTextColor(15, 30, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('1. Ringkasan Eksekutif Operasional', 14, 32);

  autoTable(doc, {
    startY: 35,
    head: [['Total Terlaksana', 'Elektif', 'Cito', 'ODCS', 'SC Kat 1', 'Infeksius', 'Tunda', 'Batal']],
    body: [[
      String(activeOps.length),
      String(elektifCount),
      String(citoCount),
      String(odcsCount),
      String(scKat1Count),
      String(infeksiusCount),
      String(tundaCount),
      String(batalCount),
    ]],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 8, halign: 'center' },
    bodyStyles: { fontSize: 9, halign: 'center', fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });

  let y = getLastTableY(doc, 54) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('2. Capaian 10 Indikator Mutu Resmi IBS (Rumus Anti-Bug TDD)', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Kode', 'Indikator Mutu', 'Target', 'Num', 'Den', 'Capaian', 'Status']],
    body: ctx.indicators.map((ind) => [
      ind.code,
      ind.title,
      ind.targetLabel,
      String(ind.num),
      String(ind.den),
      formatPctOrTdd(ind.pct),
      ind.achieved === null ? 'TDD' : ind.achieved ? 'Tercapai' : 'Evaluasi',
    ]),
    theme: 'striped',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: {
      0: { cellWidth: 18 },
      2: { halign: 'center', cellWidth: 16 },
      3: { halign: 'right', cellWidth: 12 },
      4: { halign: 'right', cellWidth: 12 },
      5: { halign: 'right', cellWidth: 18, fontStyle: 'bold' },
      6: { halign: 'center', cellWidth: 18 },
    },
    margin: { left: 14, right: 14 },
  });

  y = getLastTableY(doc, 120) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('3. Distribusi KSM/SMF & Tim Dokter Operator', 14, y);
  const byOp = computeIbsTeamStats(activeOps, 'dokterOperator').slice(0, 8);
  autoTable(doc, {
    startY: y + 3,
    head: [['Dokter Operator', 'Elektif', 'Cito', 'Total Operasi']],
    body: byOp.length > 0
      ? byOp.map((r) => [r.nama, String(r.elektif), String(r.cito), String(r.total)])
      : [['Belum ada data operasi pada periode ini', '0', '0', '0']],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });

  // Page 2: Shift, Lingkungan OK, SKP, SDM, RTL & Pengesahan
  doc.addPage();
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`RSUD RENGASDENGKLOK — SIM-IBS  |  Periode: ${ctx.periodeLabel} (Halaman 2)`, 14, 8);

  doc.setTextColor(15, 30, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('4. Rekapitulasi Lingkungan Kamar OK & 6 SKP', 14, 22);

  const envOk = ctx.lingkunganLogs.filter((l) => l.statusSuhuKelembapan === 'Sesuai Standar').length;
  const skpTotals = ctx.lingkunganLogs.reduce(
    (acc, l) => ({
      s1n: acc.s1n + l.skp1Num, s1d: acc.s1d + l.skp1Den,
      s2n: acc.s2n + l.skp2Num, s2d: acc.s2d + l.skp2Den,
      s3n: acc.s3n + l.skp3Num, s3d: acc.s3d + l.skp3Den,
      s4n: acc.s4n + l.skp4Num, s4d: acc.s4d + l.skp4Den,
      s5n: acc.s5n + l.skp5Num, s5d: acc.s5d + l.skp5Den,
      s6n: acc.s6n + l.skp6Num, s6d: acc.s6d + l.skp6Den,
    }),
    { s1n: 0, s1d: 0, s2n: 0, s2d: 0, s3n: 0, s3d: 0, s4n: 0, s4d: 0, s5n: 0, s5d: 0, s6n: 0, s6d: 0 }
  );
  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : 'TDD');

  autoTable(doc, {
    startY: 25,
    head: [['Parameter', 'Capaian', 'Parameter', 'Capaian']],
    body: [
      ['Kepatuhan Suhu & Kelembapan OK', `${envOk}/${ctx.lingkunganLogs.length} (${pct(envOk, ctx.lingkunganLogs.length)})`, 'SKP 4 - Tepat Lokasi Op', `${skpTotals.s4n}/${skpTotals.s4d} (${pct(skpTotals.s4n, skpTotals.s4d)})`],
      ['SKP 1 - Identifikasi Pasien', `${skpTotals.s1n}/${skpTotals.s1d} (${pct(skpTotals.s1n, skpTotals.s1d)})`, 'SKP 5 - Hand Hygiene', `${skpTotals.s5n}/${skpTotals.s5d} (${pct(skpTotals.s5n, skpTotals.s5d)})`],
      ['SKP 2 - Komunikasi Efektif', `${skpTotals.s2n}/${skpTotals.s2d} (${pct(skpTotals.s2n, skpTotals.s2d)})`, 'SKP 6 - Cegah Pasien Jatuh', `${skpTotals.s6n}/${skpTotals.s6d} (${pct(skpTotals.s6n, skpTotals.s6d)})`],
      ['SKP 3 - Obat High Alert', `${skpTotals.s3n}/${skpTotals.s3d} (${pct(skpTotals.s3n, skpTotals.s3d)})`, 'Shift Tutup / Valid Nihil', `${ctx.shiftSensus.length} entri`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });

  y = getLastTableY(doc, 65) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('5. Permasalahan & Rencana Tindak Lanjut (PDSA)', 14, y);
  autoTable(doc, {
    startY: y + 3,
    head: [['Kategori', 'Permasalahan', 'Upaya / RTL', 'Target', 'Status']],
    body: ctx.kendalaRtl.length > 0
      ? ctx.kendalaRtl.slice(0, 8).map((r) => [r.kategori, r.masalah, r.upayaRtl, r.targetWaktu, r.statusRtl])
      : [['-', 'Belum ada kendala yang tercatat pada periode ini', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    margin: { left: 14, right: 14 },
  });

  y = getLastTableY(doc, 120) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Narasi Evaluasi PDSA & Rekomendasi:', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const pdsaLines = doc.splitTextToSize(
    `${ctx.signatories.narasiPdsa}\n\nRekomendasi: ${ctx.signatories.rekomendasiEksekutif}`,
    182
  );
  doc.text(pdsaLines, 14, y + 5);

  // Signatures
  const sigY = Math.max(getLastTableY(doc, 150) + 36, 225);
  doc.setFontSize(8.5);
  doc.text('Mengetahui,', 36, sigY, { align: 'center' });
  doc.text(ctx.signatories.mengetahuiJabatan, 36, sigY + 4.5, { align: 'center' });
  doc.text(ctx.signatories.mengetahuiNama, 36, sigY + 24, { align: 'center' });
  doc.text(`NIP. ${ctx.signatories.mengetahuiNip}`, 36, sigY + 28.5, { align: 'center' });

  doc.text('Rengasdengklok,', 170, sigY - 4.5, { align: 'center' });
  doc.text(ctx.signatories.kaInstalasiJabatan, 170, sigY + 4.5, { align: 'center' });
  doc.text(ctx.signatories.kaInstalasiNama, 170, sigY + 24, { align: 'center' });
  doc.text(`NIP. ${ctx.signatories.kaInstalasiNip}`, 170, sigY + 28.5, { align: 'center' });

  doc.text(ctx.signatories.koordinatorJabatan, 105, sigY + 4.5, { align: 'center' });
  doc.text(ctx.signatories.koordinatorNama, 105, sigY + 24, { align: 'center' });
  doc.text(`NIP. ${ctx.signatories.koordinatorNip}`, 105, sigY + 28.5, { align: 'center' });

  const safe = ctx.periodeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Laporan_Resmi_SIM-IBS_${safe}.pdf`);
}

export function exportIbsInmPdf(
  periodeLabel: string,
  dailyRows: Array<{
    tanggal: string;
    scTotal: number;
    scPatuh: number;
    elTotal: number;
    tundaGt1J: number;
    status: string;
  }>,
  signatories: IbsSignatories
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LAMPIRAN LOG VALIDASI INM — INSTALASI BEDAH SENTRAL (IBS)', 14, 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`RSUD Rengasdengklok  |  Periode: ${periodeLabel}  |  Termasuk Hari Valid Nihil`, 14, 15.5);

  autoTable(doc, {
    startY: 26,
    head: [['Tanggal', 'SC Kat 1', 'SC <=30 Mnt', 'Jadwal Elektif', 'Tunda >1 Jam', 'Keterangan']],
    body: dailyRows.map((r) => [
      r.tanggal,
      String(r.scTotal),
      String(r.scPatuh),
      String(r.elTotal),
      String(r.tundaGt1J),
      r.status,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    margin: { left: 14, right: 14 },
  });

  const sigY = Math.min(265, getLastTableY(doc, 220) + 12);
  doc.setTextColor(15, 30, 23);
  doc.setFontSize(8.5);
  doc.text(signatories.kaInstalasiJabatan, 165, sigY, { align: 'center' });
  doc.text(signatories.kaInstalasiNama, 165, sigY + 18, { align: 'center' });

  const safe = periodeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Lampiran_Validasi_INM_IBS_${safe}.pdf`);
}

export async function exportIbsPptx12Slides(ctx: IbsExportContext): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = `Laporan SIM-IBS ${ctx.periodeLabel}`;
  pptx.author = 'RSUD Rengasdengklok';

  const C_DARK = '064E3B';
  const C_MAIN = '15803D';
  const C_LIGHT = 'F6FAF7';
  const C_BORDER = 'DCE7DF';
  const C_TEXT = '0F1E17';
  const C_MUTED = '55695E';
  const C_WARN = 'D97706';
  const C_RED = 'DC2626';

  const activeOps = ctx.periodOps.filter((o) => o.statusPelaksanaan !== 'Dibatalkan');
  const elektif = activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif')).length;
  const cito = activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length;
  const odcs = activeOps.filter((o) => o.sifatOperasi.includes('ODCS')).length;
  const scKat1 = activeOps.filter((o) => o.isScEmergensiKat1).length;
  const infeksius = activeOps.filter((o) => o.statusInfeksi === 'Infeksius').length;
  const tunda = ctx.periodOps.filter((o) => o.statusPelaksanaan === 'Ditunda' || o.isDitundaLebih1Jam).length;
  const batal = ctx.periodOps.filter((o) => o.statusPelaksanaan === 'Dibatalkan').length;

  const addHeader = (slide: PptxGenJS.Slide, num: number, title: string, subtitle: string) => {
    slide.background = { color: C_LIGHT };
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.9, fill: { color: C_DARK } });
    slide.addText(title, { x: 0.55, y: 0.16, w: 10.6, h: 0.36, fontSize: 18, bold: true, color: 'FFFFFF', fontFace: 'Plus Jakarta Sans' });
    slide.addText(`${subtitle}  ·  ${ctx.periodeLabel}`, { x: 0.55, y: 0.52, w: 10.6, h: 0.26, fontSize: 10, color: 'D1FAE5', fontFace: 'Plus Jakarta Sans' });
    slide.addText(`${num} / 12`, { x: 11.7, y: 0.28, w: 1.1, h: 0.34, fontSize: 11, bold: true, color: 'FFFFFF', align: 'right' as const });
  };

  // SLIDE 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: C_DARK };
  s1.addShape(pptx.ShapeType.rect, { x: 0, y: 5.9, w: 13.33, h: 1.6, fill: { color: '04382A' } });
  s1.addText('RSUD RENGASDENGKLOK · KABUPATEN KARAWANG', { x: 0.8, y: 1.4, w: 11.7, h: 0.4, fontSize: 13, bold: true, color: '6EE7B7' });
  s1.addText('Laporan Eksekutif\nInstalasi Bedah Sentral (SIM-IBS)', { x: 0.8, y: 2.0, w: 11.7, h: 1.7, fontSize: 38, bold: true, color: 'FFFFFF' });
  s1.addText(`Periode Laporan: ${ctx.periodeLabel}  ·  Filter KSM: ${ctx.ksmLabel}`, { x: 0.8, y: 4.0, w: 11.7, h: 0.45, fontSize: 16, color: 'D1FAE5' });
  s1.addText('10 Indikator Mutu Resmi · Analitik 12 Bulan · Kepatuhan Shift & 6 SKP · PDSA', { x: 0.8, y: 6.3, w: 11.7, h: 0.4, fontSize: 12, color: 'A7F3D0' });

  // SLIDE 2: Executive Summary & 8 KPIs
  const s2 = pptx.addSlide();
  addHeader(s2, 2, 'Ringkasan Eksekutif & 8 KPI Utama', 'Volume dan distribusi status operasi');
  const kpis = [
    ['Total Terlaksana', String(activeOps.length), C_MAIN],
    ['Operasi Elektif', String(elektif), C_DARK],
    ['Operasi Cito', String(cito), C_RED],
    ['ODCS', String(odcs), '0369A1'],
    ['SC Emergensi Kat 1', String(scKat1), C_RED],
    ['Kasus Infeksius', String(infeksius), C_WARN],
    ['Tunda > 1 Jam', String(tunda), C_WARN],
    ['Dibatalkan', String(batal), C_MUTED],
  ];
  kpis.forEach(([label, val, col], idx) => {
    const cx = 0.55 + (idx % 4) * 3.12;
    const cy = 1.45 + Math.floor(idx / 4) * 2.1;
    s2.addShape(pptx.ShapeType.roundRect, { x: cx, y: cy, w: 2.9, h: 1.75, fill: { color: 'FFFFFF' }, line: { color: C_BORDER, width: 1 } });
    s2.addText(label, { x: cx + 0.25, y: cy + 0.3, w: 2.4, h: 0.35, fontSize: 11, color: C_MUTED });
    s2.addText(val, { x: cx + 0.25, y: cy + 0.72, w: 2.4, h: 0.75, fontSize: 34, bold: true, color: col });
  });
  s2.addText(`Catatan: Perhitungan persentase indikator mutu menggunakan agregasi Anti-Bug TDD (Total Numerator / Total Denominator).`, { x: 0.55, y: 6.1, w: 12.2, h: 0.4, fontSize: 10, color: C_MUTED });

  // SLIDE 3: 12-Month Trend
  const s3 = pptx.addSlide();
  addHeader(s3, 3, 'Tren Bulanan & Beban Shift 12 Bulan', `Tahun ${ctx.tahun}`);
  const byShift = buildIbs12MonthMatrix(ctx.yearOps, getRecapExtractor('shift'));
  const shiftRows: PptxGenJS.TableRow[] = [
    ['Shift', ...MONTH_SHORT_ID, 'Total'].map((h) => ({ text: h, options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 9, align: 'center' as const } })),
    ...byShift.map((r) => [
      { text: r.label, options: { fontSize: 9, color: C_TEXT } },
      ...r.months.map((v) => ({ text: String(v), options: { fontSize: 9, align: 'center' as const } })),
      { text: String(r.total), options: { fontSize: 9, bold: true, align: 'center' as const } },
    ]),
  ];
  s3.addTable(shiftRows, { x: 0.55, y: 1.5, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.48 });

  // SLIDE 4: Profile by Sifat, Golongan & Luka
  const s4 = pptx.addSlide();
  addHeader(s4, 4, 'Profil Operasi: Sifat, Golongan & Klasifikasi Luka', 'Distribusi kasus terlaksana');
  const buildMini = (title: string, data: Array<{ label: string; total: number }>, x: number) => {
    s4.addText(title, { x, y: 1.35, w: 3.9, h: 0.35, fontSize: 13, bold: true, color: C_DARK });
    const rows: PptxGenJS.TableRow[] = [
      [{ text: 'Kategori', options: { bold: true, fill: { color: C_MAIN }, color: 'FFFFFF', fontSize: 9 } }, { text: 'Jml', options: { bold: true, fill: { color: C_MAIN }, color: 'FFFFFF', fontSize: 9, align: 'right' as const } }],
      ...data.slice(0, 7).map((d) => [{ text: d.label, options: { fontSize: 9 } }, { text: String(d.total), options: { fontSize: 9, bold: true, align: 'right' as const } }]),
    ];
    s4.addTable(rows, { x, y: 1.8, w: 3.9, border: { pt: 0.5, color: C_BORDER }, rowH: 0.46 });
  };
  buildMini('Sifat Operasi', buildIbs12MonthMatrix(activeOps, getRecapExtractor('sifat')), 0.55);
  buildMini('Golongan Operasi', buildIbs12MonthMatrix(activeOps, getRecapExtractor('golongan')), 4.72);
  buildMini('Klasifikasi Luka', buildIbs12MonthMatrix(activeOps, getRecapExtractor('luka')), 8.88);

  // SLIDE 5: OK Utilization & KSM Distribution
  const s5 = pptx.addSlide();
  addHeader(s5, 5, 'Utilitas Kamar OK & Distribusi KSM/SMF', `Tahun ${ctx.tahun}`);
  const okMat = buildIbs12MonthMatrix(ctx.yearOps, getRecapExtractor('kamarOk'));
  const ksmMat = buildIbs12MonthMatrix(ctx.yearOps, getRecapExtractor('ksm'));
  const toSimpleTable = (label: string, mat: Array<{ label: string; months: number[]; total: number }>): PptxGenJS.TableRow[] => [
    [label, ...MONTH_SHORT_ID, 'Total'].map((h) => ({ text: h, options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 8, align: 'center' as const } })),
    ...mat.slice(0, 6).map((r) => [
      { text: r.label, options: { fontSize: 8.5 } },
      ...r.months.map((v) => ({ text: String(v), options: { fontSize: 8, align: 'center' as const } })),
      { text: String(r.total), options: { fontSize: 8.5, bold: true, align: 'center' as const } },
    ]),
  ];
  s5.addTable(toSimpleTable('Kamar OK', okMat), { x: 0.55, y: 1.4, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.4 });
  s5.addTable(toSimpleTable('KSM / SMF', ksmMat), { x: 0.55, y: 3.9, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.4 });

  // SLIDE 6 & 7: 10 Quality Indicators (5 each)
  const addMutuSlide = (num: number, title: string, slice: IbsQualityIndicatorSummary[]) => {
    const sl = pptx.addSlide();
    addHeader(sl, num, title, 'Rumus Anti-Bug TDD (0 denominator = TDD)');
    const rows: PptxGenJS.TableRow[] = [
      ['Kode', 'Indikator Mutu', 'Target', 'Num', 'Den', 'Capaian', 'Status'].map((h) => ({
        text: h,
        options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 9.5, align: 'center' as const },
      })),
      ...slice.map((ind) => [
        { text: ind.code, options: { fontSize: 9, bold: true, align: 'center' as const } },
        { text: ind.title, options: { fontSize: 9 } },
        { text: ind.targetLabel, options: { fontSize: 9, align: 'center' as const } },
        { text: String(ind.num), options: { fontSize: 9, align: 'right' as const } },
        { text: String(ind.den), options: { fontSize: 9, align: 'right' as const } },
        { text: formatPctOrTdd(ind.pct), options: { fontSize: 9.5, bold: true, align: 'right' as const } },
        {
          text: ind.achieved === null ? 'TDD' : ind.achieved ? 'Tercapai' : 'Evaluasi',
          options: { fontSize: 9, bold: true, align: 'center' as const, color: ind.achieved === null ? C_MUTED : ind.achieved ? C_MAIN : C_RED },
        },
      ]),
    ];
    sl.addTable(rows, { x: 0.55, y: 1.5, w: 12.2, colW: [1.1, 4.9, 1.3, 0.9, 0.9, 1.5, 1.6], border: { pt: 0.5, color: C_BORDER }, rowH: 0.72 });
  };
  addMutuSlide(6, 'Capaian 10 Indikator Mutu IBS (1 / 2)', ctx.indicators.slice(0, 5));
  addMutuSlide(7, 'Capaian 10 Indikator Mutu IBS (2 / 2)', ctx.indicators.slice(5, 10));

  // SLIDE 8: Delay, Cancellation & SC Kat 1
  const s8 = pptx.addSlide();
  addHeader(s8, 8, 'Analisis Penundaan, Pembatalan & SC Emergensi Kat 1', 'Validasi mutu ketepatan waktu');
  const delayed = ctx.periodOps.filter((o) => o.isDitundaLebih1Jam || o.statusPelaksanaan === 'Ditunda' || o.statusPelaksanaan === 'Dibatalkan');
  const dRows: PptxGenJS.TableRow[] = [
    ['Tanggal', 'Kamar', 'KSM', 'Status', 'Alasan Utama'].map((h) => ({ text: h, options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 9 } })),
    ...(delayed.length > 0
      ? delayed.slice(0, 9).map((o) => [
          { text: o.tglOperasi, options: { fontSize: 9 } },
          { text: o.kamarOk, options: { fontSize: 9 } },
          { text: o.ksmSmf, options: { fontSize: 9 } },
          { text: o.statusPelaksanaan, options: { fontSize: 9, bold: true } },
          { text: o.kategoriAlasanTundaBatal || '-', options: { fontSize: 9 } },
        ])
      : [[{ text: 'Nihil kasus tunda / batal', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }]]),
  ];
  s8.addTable(dRows, { x: 0.55, y: 1.45, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.48 });

  // SLIDE 9: SDM IBS Workload
  const s9 = pptx.addSlide();
  addHeader(s9, 9, 'SDM & Beban Kerja 10 Petugas Resmi IBS', 'Rekap absensi & tugas On-Call');
  const sdmRows: PptxGenJS.TableRow[] = [
    ['Nama Petugas', 'Jabatan', 'HK', 'S/I/C', 'Op', 'Cito Luar', 'On-Call'].map((h) => ({ text: h, options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 8.5, align: 'center' as const } })),
    ...ctx.sdmRecords.slice(0, 10).map((r) => [
      { text: r.nama, options: { fontSize: 8.5 } },
      { text: r.jabatan, options: { fontSize: 8.5 } },
      { text: String(r.hariKerja), options: { fontSize: 8.5, align: 'center' as const } },
      { text: `${r.sakit}/${r.izin}/${r.cuti}`, options: { fontSize: 8.5, align: 'center' as const } },
      { text: String(r.jmlOperasi), options: { fontSize: 8.5, bold: true, align: 'center' as const } },
      { text: String(r.dinasCitoLuarJam), options: { fontSize: 8.5, align: 'center' as const } },
      { text: String(r.jagaOnCall), options: { fontSize: 8.5, align: 'center' as const } },
    ]),
  ];
  s9.addTable(sdmRows, { x: 0.55, y: 1.35, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.45 });

  // SLIDE 10: Shift Closing, Env OK & 6 SKP
  const s10 = pptx.addSlide();
  addHeader(s10, 10, 'Kepatuhan Tutup Shift, Lingkungan OK & 6 SKP', 'Monitoring harian & sasaran keselamatan');
  const envOk = ctx.lingkunganLogs.filter((l) => l.statusSuhuKelembapan === 'Sesuai Standar').length;
  const shiftVerified = ctx.shiftSensus.filter((s) => s.statusKonfirmasi !== 'Menunggu').length;
  const t = ctx.lingkunganLogs.reduce(
    (a, l) => ({
      s1n: a.s1n + l.skp1Num, s1d: a.s1d + l.skp1Den,
      s2n: a.s2n + l.skp2Num, s2d: a.s2d + l.skp2Den,
      s3n: a.s3n + l.skp3Num, s3d: a.s3d + l.skp3Den,
      s4n: a.s4n + l.skp4Num, s4d: a.s4d + l.skp4Den,
      s5n: a.s5n + l.skp5Num, s5d: a.s5d + l.skp5Den,
      s6n: a.s6n + l.skp6Num, s6d: a.s6d + l.skp6Den,
    }),
    { s1n: 0, s1d: 0, s2n: 0, s2d: 0, s3n: 0, s3d: 0, s4n: 0, s4d: 0, s5n: 0, s5d: 0, s6n: 0, s6d: 0 }
  );
  const fPct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : 'TDD');
  const skpRows: PptxGenJS.TableRow[] = [
    ['Aspek Kepatuhan', 'Num / Den', 'Capaian'].map((h) => ({ text: h, options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 10, align: 'center' as const } })),
    ['Suhu & Kelembapan Kamar OK (19-24°C / 40-60%)', `${envOk} / ${ctx.lingkunganLogs.length}`, fPct(envOk, ctx.lingkunganLogs.length)],
    ['Tutup Shift Terverifikasi / Valid Nihil', `${shiftVerified} entri`, `${shiftVerified}`],
    ['SKP 1 — Ketepatan Identifikasi Pasien', `${t.s1n} / ${t.s1d}`, fPct(t.s1n, t.s1d)],
    ['SKP 2 — Komunikasi Efektif', `${t.s2n} / ${t.s2d}`, fPct(t.s2n, t.s2d)],
    ['SKP 3 — Keamanan Obat High Alert', `${t.s3n} / ${t.s3d}`, fPct(t.s3n, t.s3d)],
    ['SKP 4 — Tepat Lokasi, Prosedur, Pasien Op', `${t.s4n} / ${t.s4d}`, fPct(t.s4n, t.s4d)],
    ['SKP 5 — Kepatuhan Hand Hygiene', `${t.s5n} / ${t.s5d}`, fPct(t.s5n, t.s5d)],
    ['SKP 6 — Pencegahan Risiko Pasien Jatuh', `${t.s6n} / ${t.s6d}`, fPct(t.s6n, t.s6d)],
  ].map((row, i) =>
    i === 0
      ? (row as PptxGenJS.TableCell[])
      : (row as string[]).map((c, ci) => ({ text: c, options: { fontSize: 9.5, align: (ci === 0 ? 'left' : 'center') as 'left' | 'center', bold: ci === 2 } }))
  );
  s10.addTable(skpRows, { x: 0.55, y: 1.4, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.52 });

  // SLIDE 11: Permasalahan & RTL (PDSA)
  const s11 = pptx.addSlide();
  addHeader(s11, 11, 'Permasalahan & Rencana Tindak Lanjut (PDSA)', 'Tindak lanjut perbaikan mutu');
  const rtlRows: PptxGenJS.TableRow[] = [
    ['Kategori', 'Permasalahan', 'Upaya / RTL', 'Target', 'Status'].map((h) => ({ text: h, options: { bold: true, fill: { color: C_DARK }, color: 'FFFFFF', fontSize: 9.5 } })),
    ...(ctx.kendalaRtl.length > 0
      ? ctx.kendalaRtl.slice(0, 7).map((r) => [
          { text: r.kategori, options: { fontSize: 9 } },
          { text: r.masalah, options: { fontSize: 9 } },
          { text: r.upayaRtl, options: { fontSize: 9 } },
          { text: r.targetWaktu, options: { fontSize: 9, align: 'center' as const } },
          { text: r.statusRtl, options: { fontSize: 9, bold: true, align: 'center' as const } },
        ])
      : [[{ text: '-', options: { fontSize: 9 } }, { text: 'Belum ada kendala yang dicatat.', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }, { text: '-', options: { fontSize: 9 } }]]),
  ];
  s11.addTable(rtlRows, { x: 0.55, y: 1.45, w: 12.2, border: { pt: 0.5, color: C_BORDER }, rowH: 0.62 });

  // SLIDE 12: Conclusion & Signatories
  const s12 = pptx.addSlide();
  addHeader(s12, 12, 'Kesimpulan & Lembar Pengesahan', 'Rekomendasi eksekutif SIM-IBS');
  s12.addShape(pptx.ShapeType.roundRect, { x: 0.55, y: 1.4, w: 12.2, h: 2.3, fill: { color: 'FFFFFF' }, line: { color: C_BORDER, width: 1 } });
  s12.addText('Narasi Evaluasi PDSA', { x: 0.85, y: 1.6, w: 11.6, h: 0.3, fontSize: 12, bold: true, color: C_DARK });
  s12.addText(ctx.signatories.narasiPdsa, { x: 0.85, y: 1.95, w: 11.6, h: 0.9, fontSize: 10.5, color: C_TEXT });
  s12.addText(`Rekomendasi: ${ctx.signatories.rekomendasiEksekutif}`, { x: 0.85, y: 2.85, w: 11.6, h: 0.7, fontSize: 10, color: C_MAIN, italic: true });

  const sigs = [
    ['Mengetahui,', ctx.signatories.mengetahuiJabatan, ctx.signatories.mengetahuiNama, ctx.signatories.mengetahuiNip],
    ['Disusun oleh,', ctx.signatories.koordinatorJabatan, ctx.signatories.koordinatorNama, ctx.signatories.koordinatorNip],
    ['Rengasdengklok,', ctx.signatories.kaInstalasiJabatan, ctx.signatories.kaInstalasiNama, ctx.signatories.kaInstalasiNip],
  ];
  sigs.forEach(([prefix, jab, nama, nip], i) => {
    const sx = 0.7 + i * 4.15;
    s12.addText(prefix, { x: sx, y: 4.35, w: 3.6, h: 0.28, fontSize: 10, color: C_MUTED, align: 'center' as const });
    s12.addText(jab, { x: sx, y: 4.65, w: 3.6, h: 0.4, fontSize: 10, bold: true, color: C_TEXT, align: 'center' as const });
    s12.addText(nama, { x: sx, y: 5.95, w: 3.6, h: 0.3, fontSize: 10.5, bold: true, color: C_DARK, align: 'center' as const });
    s12.addText(`NIP. ${nip}`, { x: sx, y: 6.26, w: 3.6, h: 0.25, fontSize: 9, color: C_MUTED, align: 'center' as const });
  });

  const safe = ctx.periodeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  await pptx.writeFile({ fileName: `Presentasi_SIM-IBS_12_Slide_${safe}.pptx` });
}
