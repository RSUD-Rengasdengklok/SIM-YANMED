import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type {
  AnalyticsSummary,
  RadiologiSurveyIdentifikasiRecord,
} from '../shared/types';
import { formatDmy, formatIndoDateTime, formatPct } from '../shared/dateUtils';
import {
  formatRupiah,
  RAD_DEFAULT_SIGNATORIES,
  RAD_SURVEY_MOMEN_LIST,
  RAD_SURVEY_MOMEN_SHORT,
  type RadiologiSignatories,
} from '../shared/radiologi';

function safeFileSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

export interface RadiologiReportExportOptions {
  authorName?: string;
  analisisLines?: string[];
  signatories?: Partial<RadiologiSignatories>;
}

function resolveSignatories(opts?: RadiologiReportExportOptions): RadiologiSignatories {
  return {
    ...RAD_DEFAULT_SIGNATORIES,
    ...(opts?.signatories || {}),
    pembuatNama:
      opts?.signatories?.pembuatNama || opts?.authorName || RAD_DEFAULT_SIGNATORIES.pembuatNama,
  };
}

/**
 * Laporan formal PDF A4 berkop RSUD Rengasdengklok (data agregat tanpa identitas pasien — patuh UU PDP).
 */
export function exportRadiologiPdfA4(
  analytics: AnalyticsSummary,
  periodLabel: string,
  optionsOrAuthor: string | RadiologiReportExportOptions
): void {
  const opts: RadiologiReportExportOptions =
    typeof optionsOrAuthor === 'string' ? { authorName: optionsOrAuthor } : optionsOrAuthor;
  const sig = resolveSignatories(opts);
  const { kpi, targets } = analytics;
  const tot = Math.max(1, kpi.totalKunjungan);
  const totalRev = kpi.totalPendapatan || 0;
  const nowIso = new Date().toISOString();
  const todayDmy = formatDmy(nowIso.slice(0, 10));
  const printedAt = formatIndoDateTime(nowIso);
  const narasiLines =
    opts.analisisLines && opts.analisisLines.length > 0
      ? opts.analisisLines
      : analytics.narasi || [];

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(21, 128, 61);
  doc.text('PEMERINTAH KABUPATEN KARAWANG', 105, 13, { align: 'center' });
  doc.setFontSize(14);
  doc.setTextColor(15, 30, 23);
  doc.text('RSUD RENGASDENGKLOK — INSTALASI RADIOLOGI', 105, 19.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Jl. Raya Rengasdengklok, Kabupaten Karawang, Jawa Barat', 105, 24.5, { align: 'center' });
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(0.7);
  doc.line(14, 27.5, 196, 27.5);

  doc.setTextColor(15, 30, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('LAPORAN UTILITAS, PENDAPATAN & EVALUASI MUTU UNIT RADIOLOGI', 105, 35, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodLabel}  |  Dicetak: ${printedAt}`, 105, 40.5, { align: 'center' });
  doc.text('Dokumen hanya memuat statistik agregat tanpa identitas pasien (patuh UU PDP)', 105, 45, { align: 'center' });

  // 1. KPI Summary Table (including Total Pendapatan Perda 2025)
  autoTable(doc, {
    startY: 49,
    head: [['Indikator Utama', 'Capaian', 'Target Standar', 'Status']],
    body: [
      ['Total Kunjungan Pemeriksaan', `${kpi.totalKunjungan} Pasien`, 'Terdata 100%', 'AKTIF'],
      [
        `Waktu Tunggu Foto Thorax (<=${targets.thoraxMaxMinutes} mnt)`,
        `${formatPct(kpi.capaianThorax)} (${kpi.thoraxSesuai}/${kpi.thoraxTotal})`,
        `>= ${targets.thoraxTargetPercent}%`,
        kpi.thoraxStatus,
      ],
      [
        'Angka Reject / Pengulangan Film',
        `${formatPct(kpi.angkaReject)} (${kpi.totalFilmReject} lbr)`,
        `<= ${targets.rejectMaxPercent}%`,
        kpi.rejectStatus,
      ],
      ['Antrean Ekspertise Sp.Rad', `${kpi.menungguVerifikasi} Pemeriksaan`, 'Pemantauan Aktif', kpi.menungguVerifikasi === 0 ? 'TERCAPAI' : 'PROSES'],
      [
        'Total Pendapatan (Perda 2025)',
        `${formatRupiah(totalRev)}`,
        `Rata-rata ${formatRupiah(kpi.rataTarif || 0)}/tind.`,
        'PERDA 2025',
      ],
    ],
    headStyles: { fillColor: [21, 128, 61], fontSize: 8.5 },
    styles: { fontSize: 8.3, cellPadding: 2.4 },
    margin: { left: 14, right: 14 },
  });

  // 2. Asal Pasien & Jaminan (with Rp revenue)
  const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 95;
  const asalRows = Object.entries(analytics.byAsal || {}).map(([k, v]) => [k, String(v), `${((v / tot) * 100).toFixed(1)}%`]);
  const jamRows = Object.entries(analytics.byJaminan || {}).map(([k, v]) => [
    k,
    String(v),
    formatRupiah(analytics.pendapatanByJaminan?.[k] || 0),
  ]);

  autoTable(doc, {
    startY: afterKpiY + 5,
    head: [['Asal Pasien', 'Jml', '%']],
    body: asalRows.length ? asalRows : [['Belum ada data', '0', '0%']],
    headStyles: { fillColor: [6, 78, 59], fontSize: 7.8 },
    styles: { fontSize: 7.3, cellPadding: 1.9 },
    margin: { left: 14, right: 108 },
    tableWidth: 88,
  });
  const leftEndY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? afterKpiY + 40;

  autoTable(doc, {
    startY: afterKpiY + 5,
    head: [['Jenis Jaminan', 'Jml', 'Pendapatan']],
    body: jamRows.length ? jamRows : [['Belum ada data', '0', 'Rp 0']],
    headStyles: { fillColor: [30, 41, 59], fontSize: 7.8 },
    styles: { fontSize: 7.3, cellPadding: 1.9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    margin: { left: 108, right: 14 },
    tableWidth: 88,
  });
  const rightEndY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? afterKpiY + 40;
  let y = Math.max(leftEndY, rightEndY) + 6;

  // 2b. Pendapatan per Modalitas
  const modRows = Object.entries(analytics.pendapatanByModalitas || {})
    .sort((a, b) => b[1] - a[1])
    .map(([k, rev]) => [
      k,
      String(analytics.byModalitas?.[k] || 0),
      formatRupiah(rev),
      `${totalRev > 0 ? ((rev / totalRev) * 100).toFixed(1) : '0.0'}%`,
    ]);
  autoTable(doc, {
    startY: y,
    head: [['Modalitas Radiologi', 'Tindakan', 'Pendapatan (Rp)', 'Kontribusi']],
    body: modRows.length ? modRows : [['Belum ada data', '0', 'Rp 0', '0%']],
    headStyles: { fillColor: [5, 150, 105], fontSize: 7.8 },
    styles: { fontSize: 7.4, cellPadding: 1.9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 30) + 6;

  // 3. Rekapitulasi Top 15 Pemeriksaan Aktif (+ Tarif & Pendapatan)
  const topExams = (analytics.allActiveExams || []).slice(0, 15).map((ex, i) => [
    String(i + 1),
    ex.nama,
    formatRupiah(ex.tarif || 0),
    String(ex.jumlah),
    formatRupiah(ex.pendapatan || 0),
  ]);
  autoTable(doc, {
    startY: y,
    head: [['No', 'Jenis Pemeriksaan Aktif (Top 15)', 'Tarif Satuan', 'Jml', 'Pendapatan']],
    body: topExams.length ? topExams : [['-', 'Belum ada pemeriksaan pada periode ini', 'Rp 0', '0', 'Rp 0']],
    headStyles: { fillColor: [21, 128, 61], fontSize: 7.8 },
    styles: { fontSize: 7.2, cellPadding: 1.8 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      2: { cellWidth: 26, halign: 'right' },
      3: { cellWidth: 14, halign: 'right' },
      4: { cellWidth: 28, halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 40) + 7;

  if (y > 230) {
    doc.addPage();
    y = 18;
  }

  // 4. Narasi Analisis (Editable)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('Narasi Analisis Mutu & Rekomendasi:', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(30, 41, 59);
  narasiLines.forEach((n) => {
    const lines = doc.splitTextToSize(`- ${n}`, 180) as string[];
    if (y + lines.length * 4.2 > 270) {
      doc.addPage();
      y = 18;
    }
    doc.text(lines, 14, y);
    y += lines.length * 4.2 + 1.5;
  });

  // Signature block (editable defaults)
  const sigY = Math.max(y + 10, 238);
  const finalSigY = sigY > 260 ? (doc.addPage(), 28) : sigY;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', 50, finalSigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(sig.mengetahuiJabatan, 50, finalSigY + 4.5, { align: 'center' });
  doc.text(sig.mengetahuiNama, 50, finalSigY + 23, { align: 'center' });
  if (sig.mengetahuiNip) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text(sig.mengetahuiNip, 50, finalSigY + 27.5, { align: 'center' });
  }

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Karawang, ${todayDmy}`, 154, finalSigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(sig.pembuatJabatan, 154, finalSigY + 4.5, { align: 'center' });
  doc.text(sig.pembuatNama, 154, finalSigY + 23, { align: 'center' });
  if (sig.pembuatNip) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text(sig.pembuatNip, 154, finalSigY + 27.5, { align: 'center' });
  }

  doc.save(`Laporan_Radiologi_RSUD_${safeFileSlug(periodLabel)}.pdf`);
}

/**
 * Presentasi PowerPoint 8 Slide Rapat Mutu & Pendapatan Radiologi (16:9).
 */
export function exportRadiologiPptx8Slides(
  analytics: AnalyticsSummary,
  periodLabel: string,
  optionsOrAuthor: string | RadiologiReportExportOptions
): void {
  const opts: RadiologiReportExportOptions =
    typeof optionsOrAuthor === 'string' ? { authorName: optionsOrAuthor } : optionsOrAuthor;
  const sig = resolveSignatories(opts);
  const { kpi, targets, monthlyBreakdown, annualQualitySummary, annualYear } = analytics;
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const totalRev = kpi.totalPendapatan || 0;
  const narasiLines =
    opts.analisisLines && opts.analisisLines.length > 0
      ? opts.analisisLines
      : analytics.narasi || [];

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';

  const headerBand = (slide: PptxGenJS.Slide, title: string, slideNum: number) => {
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.72, fill: { color: '065F46' } });
    slide.addText(`Instalasi Radiologi RSUD Rengasdengklok  ·  ${periodLabel}`, {
      x: 0.45,
      y: 0.08,
      w: 7.5,
      h: 0.22,
      fontSize: 9,
      color: 'A7F3D0',
    });
    slide.addText(title, {
      x: 0.45,
      y: 0.29,
      w: 8.2,
      h: 0.35,
      fontSize: 16,
      bold: true,
      color: 'FFFFFF',
    });
    slide.addText(`Slide ${slideNum} / 8`, {
      x: 8.6,
      y: 0.22,
      w: 1.0,
      h: 0.3,
      fontSize: 10,
      align: 'right',
      color: 'D1FAE5',
    });
  };

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: '065239' };
  s1.addText('PEMERINTAH KABUPATEN KARAWANG', { x: 0.7, y: 0.7, w: 8.6, fontSize: 11, bold: true, color: 'A7F3D0' });
  s1.addText('LAPORAN UTILITAS, PENDAPATAN & EVALUASI MUTU', { x: 0.7, y: 1.8, w: 8.6, fontSize: 26, bold: true, color: 'FFFFFF' });
  s1.addText('INSTALASI RADIOLOGI RSUD RENGASDENGKLOK', { x: 0.7, y: 2.55, w: 8.6, fontSize: 19, bold: true, color: 'A7F3D0' });
  s1.addText(`Periode: ${periodLabel}  ·  Dicetak: ${printedAt}`, { x: 0.7, y: 3.45, w: 8.6, fontSize: 13, color: 'E2E8F0' });
  s1.addText(`Disusun oleh: ${sig.pembuatNama}  ·  Data Agregat (Patuh UU PDP)`, {
    x: 0.7,
    y: 4.85,
    w: 8.6,
    fontSize: 10.5,
    color: 'A7F3D0',
  });

  // Slide 2: Ringkasan 5 KPI Utama (termasuk Pendapatan Perda 2025)
  const s2 = pptx.addSlide();
  headerBand(s2, '2. Ringkasan 5 KPI Utama & Pendapatan Perda 2025', 2);
  const kpiCards = [
    { label: 'Total Kunjungan', val: `${kpi.totalKunjungan}`, sub: 'Pemeriksaan radiologi', x: 0.45, y: 1.15, w: 2.9 },
    {
      label: `Waktu Tunggu Thorax (<=${targets.thoraxMaxMinutes} mnt)`,
      val: formatPct(kpi.capaianThorax),
      sub: `${kpi.thoraxStatus} · Target >=${targets.thoraxTargetPercent}%`,
      x: 3.55,
      y: 1.15,
      w: 2.9,
    },
    {
      label: 'Angka Reject Film',
      val: formatPct(kpi.angkaReject),
      sub: `${kpi.rejectStatus} · Target <=${targets.rejectMaxPercent}%`,
      x: 6.65,
      y: 1.15,
      w: 2.9,
    },
    { label: 'Antrean Ekspertise', val: `${kpi.menungguVerifikasi}`, sub: 'Menunggu bacaan Sp.Rad', x: 0.45, y: 3.15, w: 4.4 },
    {
      label: 'Total Pendapatan (Perda 2025)',
      val: formatRupiah(totalRev),
      sub: `Rata-rata ${formatRupiah(kpi.rataTarif || 0)} / tindakan`,
      x: 5.15,
      y: 3.15,
      w: 4.4,
    },
  ];
  kpiCards.forEach((c) => {
    s2.addShape(pptx.ShapeType.roundRect, {
      x: c.x,
      y: c.y,
      w: c.w,
      h: 1.6,
      fill: { color: 'F6FAF7' },
      line: { color: 'CBE0D3', width: 1 },
      rectRadius: 0.12,
    });
    s2.addText(c.label, { x: c.x + 0.2, y: c.y + 0.18, w: c.w - 0.4, h: 0.3, fontSize: 10, color: '475569' });
    s2.addText(c.val, { x: c.x + 0.2, y: c.y + 0.56, w: c.w - 0.4, h: 0.55, fontSize: 21, bold: true, color: '064E3B' });
    s2.addText(c.sub, { x: c.x + 0.2, y: c.y + 1.15, w: c.w - 0.4, h: 0.3, fontSize: 9.5, bold: true, color: '15803D' });
  });

  // Slide 3: Profil Pasien & Rincian Pendapatan
  const s3 = pptx.addSlide();
  headerBand(s3, '3. Profil Pasien & Pendapatan per Modalitas / Jaminan', 3);
  const asalText = Object.entries(analytics.byAsal || {}).map(([k, v]) => `${k}: ${v}`).join('\n') || 'Belum ada data.';
  const jamText = Object.entries(analytics.byJaminan || {})
    .map(([k, v]) => `${k}: ${v} (${formatRupiah(analytics.pendapatanByJaminan?.[k] || 0)})`)
    .join('\n') || 'Belum ada data.';
  const modText = Object.entries(analytics.pendapatanByModalitas || {})
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k}: ${formatRupiah(v)}`)
    .join('\n') || 'Belum ada data.';
  s3.addText('Asal Pasien', { x: 0.45, y: 1.05, w: 2.8, fontSize: 12, bold: true, color: '065F46' });
  s3.addText(asalText, { x: 0.45, y: 1.45, w: 2.8, h: 3.6, fontSize: 10.5, color: '1E293B', lineSpacing: 20 });
  s3.addText('Jaminan & Pendapatan', { x: 3.4, y: 1.05, w: 3.1, fontSize: 12, bold: true, color: '065F46' });
  s3.addText(jamText, { x: 3.4, y: 1.45, w: 3.1, h: 3.6, fontSize: 10.5, color: '1E293B', lineSpacing: 20 });
  s3.addText('Pendapatan per Modalitas', { x: 6.7, y: 1.05, w: 2.9, fontSize: 12, bold: true, color: '065F46' });
  s3.addText(modText, { x: 6.7, y: 1.45, w: 2.9, h: 3.6, fontSize: 10.5, color: '1E293B', lineSpacing: 20 });

  // Slide 4: Demografi & Beban Shift
  const s4 = pptx.addSlide();
  headerBand(s4, '4. Demografi & Beban Kerja Shift', 4);
  const tot = Math.max(1, kpi.totalKunjungan);
  const cols = [
    { title: 'Beban SIF', data: analytics.byShift, x: 0.5 },
    { title: 'Kategori Usia', data: analytics.byUsia, x: 3.65 },
    { title: 'Jenis Kelamin', data: analytics.byGender, x: 6.8 },
  ];
  cols.forEach((col) => {
    s4.addText(col.title, { x: col.x, y: 1.1, w: 2.75, fontSize: 13, bold: true, color: '065F46' });
    const lines = Object.entries(col.data || {})
      .map(([k, v]) => `${k}: ${v} (${((v / tot) * 100).toFixed(0)}%)`)
      .join('\n');
    s4.addText(lines || '-', { x: col.x, y: 1.55, w: 2.75, h: 3.3, fontSize: 12.5, color: '1E293B', lineSpacing: 26 });
  });

  // Slide 5: Top 10 Jenis Pemeriksaan (+ Tarif & Pendapatan)
  const s5 = pptx.addSlide();
  headerBand(s5, '5. Top 10 Jenis Pemeriksaan & Pendapatan Radiologi', 5);
  const top10 = (analytics.top10Exams || []).map((ex, i) => [
    String(i + 1),
    ex.nama,
    formatRupiah(ex.tarif || 0),
    String(ex.jumlah),
    formatRupiah(ex.pendapatan || 0),
  ]);
  s5.addTable(
    [
      [
        { text: 'No', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF' } },
        { text: 'Nama Pemeriksaan', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF' } },
        { text: 'Tarif', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Jml', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Pendapatan', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...(top10.length ? top10 : [['-', 'Belum ada data', 'Rp 0', '0', 'Rp 0']]).map((r) => [
        { text: r[0] },
        { text: r[1] },
        { text: r[2], options: { align: 'right' as const } },
        { text: r[3], options: { align: 'right' as const, bold: true } },
        { text: r[4], options: { align: 'right' as const, bold: true, color: '065F46' } },
      ]),
    ],
    { x: 0.45, y: 1.0, w: 9.1, colW: [0.5, 4.7, 1.45, 0.7, 1.75], fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' } }
  );

  // Slide 6: Evaluasi Mutu 1 - Thorax
  const s6 = pptx.addSlide();
  headerBand(s6, `6. Mutu 1: Waktu Tunggu Thorax ${annualYear} (Target >=${targets.thoraxTargetPercent}%)`, 6);
  const thoraxRows = monthlyBreakdown.map((m) => [
    m.shortLabel,
    `${m.thoraxSesuai}/${m.thoraxTotal}`,
    formatPct(m.capaianThorax),
    m.thoraxStatus,
  ]);
  thoraxRows.push([
    'TOTAL',
    `${annualQualitySummary.thoraxSesuai}/${annualQualitySummary.thoraxTotal}`,
    formatPct(annualQualitySummary.capaianThorax),
    annualQualitySummary.thoraxStatus,
  ]);
  s6.addTable(
    [
      [
        { text: 'Bulan', options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF' } },
        { text: 'Sesuai/Total', options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF', align: 'center' } },
        { text: 'Capaian', options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Status', options: { bold: true, fill: { color: '1D4ED8' }, color: 'FFFFFF', align: 'center' } },
      ],
      ...thoraxRows.map((r) => [
        { text: r[0], options: { bold: r[0] === 'TOTAL' } },
        { text: r[1], options: { align: 'center' as const } },
        { text: r[2], options: { align: 'right' as const, bold: true } },
        {
          text: r[3],
          options: {
            align: 'center' as const,
            bold: true,
            color: 'FFFFFF',
            fill: { color: r[3] === 'TERCAPAI' ? '1D4ED8' : 'DC2626' },
          },
        },
      ]),
    ],
    { x: 0.7, y: 0.95, w: 8.6, fontSize: 9.2, border: { pt: 0.5, color: 'CBD5E1' } }
  );

  // Slide 7: Evaluasi Mutu 2 - Reject Film
  const s7 = pptx.addSlide();
  headerBand(s7, `7. Mutu 2: Angka Reject Film ${annualYear} (Target <=${targets.rejectMaxPercent}%)`, 7);
  const rejRows = monthlyBreakdown.map((m) => [
    m.shortLabel,
    `${m.filmReject}/${m.filmTotal}`,
    formatPct(m.angkaReject),
    m.rejectStatus,
  ]);
  rejRows.push([
    'TOTAL',
    `${annualQualitySummary.filmReject}/${annualQualitySummary.filmTotal}`,
    formatPct(annualQualitySummary.angkaReject),
    annualQualitySummary.rejectStatus,
  ]);
  s7.addTable(
    [
      [
        { text: 'Bulan', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF' } },
        { text: 'Reject/Total', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'center' } },
        { text: 'Angka Reject', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Status', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'center' } },
      ],
      ...rejRows.map((r) => [
        { text: r[0], options: { bold: r[0] === 'TOTAL' } },
        { text: r[1], options: { align: 'center' as const } },
        { text: r[2], options: { align: 'right' as const, bold: true } },
        {
          text: r[3],
          options: {
            align: 'center' as const,
            bold: true,
            color: 'FFFFFF',
            fill: { color: r[3] === 'TERCAPAI' ? '1D4ED8' : 'DC2626' },
          },
        },
      ]),
    ],
    { x: 0.7, y: 0.95, w: 8.6, fontSize: 9.2, border: { pt: 0.5, color: 'CBD5E1' } }
  );

  // Slide 8: Narasi Analisis & Rekomendasi (Editable) + Penandatangan
  const s8 = pptx.addSlide();
  headerBand(s8, '8. Analisis Mutu & Rekomendasi Tindak Lanjut', 8);
  const formattedNarasi = narasiLines.map((n, i) => `${i + 1}. ${n}`).join('\n\n');
  s8.addText(formattedNarasi || 'Belum ada narasi analisis.', {
    x: 0.6,
    y: 1.05,
    w: 8.8,
    h: 3.1,
    fontSize: 12.5,
    color: '1E293B',
    lineSpacing: 20,
  });
  s8.addText(
    `Mengetahui: ${sig.mengetahuiNama} (${sig.mengetahuiJabatan}${sig.mengetahuiNip ? ` · ${sig.mengetahuiNip}` : ''})\nPenyusun: ${sig.pembuatNama} (${sig.pembuatJabatan})`,
    { x: 0.6, y: 4.5, w: 8.8, h: 0.8, fontSize: 9.5, color: '475569' }
  );

  void pptx.writeFile({ fileName: `Presentasi_Mutu_Radiologi_${safeFileSlug(periodLabel)}.pptx` });
}

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * Ekspor CSV Survey Identifikasi Pasien (INM-03) Unit Radiologi.
 */
export function exportRadSurveyCsv(
  records: RadiologiSurveyIdentifikasiRecord[],
  rangeLabel: string
): void {
  const headers = [
    'ID_Observasi',
    'Tanggal',
    'Jam',
    'No_RM',
    'Nama_Pasien',
    'Nama_Petugas',
    'Profesi',
    'Unit_Ruangan',
    'Momen_Identifikasi',
    'Tanya_Nama',
    'Tanya_Tgl_Lahir',
    'Metode_Verbal',
    'Metode_Visual',
    'Catatan_Verbal_Visual',
    'Status_Kepatuhan',
    'Keterangan',
    'Observer',
  ];
  const lines = [
    headers.join(','),
    ...records.map((r) =>
      [
        r.idObservasi,
        formatDmy(r.tanggalObservasi),
        r.jamObservasi,
        r.noRm,
        r.namaPasien,
        r.namaPetugas,
        r.profesiPetugas,
        r.unitRuangan,
        r.momenIdentifikasi,
        r.tanyaNama ? 'Ya' : 'Tidak',
        r.tanyaTglLahir ? 'Ya' : 'Tidak',
        r.metodeVerbal ? 'Ya' : 'Tidak',
        r.metodeVisual ? 'Ya' : 'Tidak',
        r.catatanVerbalVisual,
        r.statusKepatuhan,
        r.keteranganTambahan,
        r.observerName,
      ]
        .map(csvCell)
        .join(',')
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Survey_INM_Identifikasi_Radiologi_${safeFileSlug(rangeLabel)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Formulir PMKP PDF (A4 Lanskap) Survey Kepatuhan Identifikasi Pasien Unit Radiologi.
 * Default penandatangan Kepala Instalasi Radiologi: dr. B Rexy Apriandi Wijaya, Sp.Rad (dapat diedit).
 */
export function exportRadSurveyPmkpPdf(
  records: RadiologiSurveyIdentifikasiRecord[],
  rangeLabel: string,
  options?: { kepalaNama?: string; kepalaNip?: string; observerName?: string }
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const denom = records.length;
  const num = records.filter((r) => r.statusKepatuhan === 'Patuh').length;
  const pct = denom > 0 ? (num / denom) * 100 : 0;
  const status = denom === 0 ? 'TDD' : pct >= 100 ? 'TERCAPAI' : 'TIDAK TERCAPAI';
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const kepalaNama = options?.kepalaNama?.trim() || RAD_DEFAULT_SIGNATORIES.pembuatNama;
  const kepalaNip = options?.kepalaNip?.trim() || '';

  // Kop Komite PMKP
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('KOMITE PENINGKATAN MUTU DAN KESELAMATAN PASIEN', 148.5, 12, { align: 'center' });
  doc.setFontSize(11);
  doc.text('RUMAH SAKIT UMUM DAERAH RENGASDENGKLOK', 148.5, 17, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'Jl. Tugu Proklamasi Desa Amansari Kec. Rengasdengklok Telp: (0267) 4866789 | Email: rsud.rengasdengklok@karawangkab.go.id',
    148.5,
    21.5,
    { align: 'center' }
  );
  doc.setLineWidth(0.5);
  doc.line(12, 24, 285, 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('FORMULIR PENGUKURAN KEPATUHAN IDENTIFIKASI PASIEN — UNIT RADIOLOGI', 148.5, 29.5, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Periode: ${rangeLabel}   |   Capaian INM-03: ${num}/${denom} (${denom > 0 ? pct.toFixed(2) : '0.00'}%) — ${status} (Target 100%)`,
    148.5,
    34.5,
    { align: 'center' }
  );

  // Matriks 9 Momen
  const byM: Record<string, { total: number; patuh: number; nama: number; tgl: number; verb: number; vis: number }> = {};
  RAD_SURVEY_MOMEN_LIST.forEach((m) => {
    byM[m] = { total: 0, patuh: 0, nama: 0, tgl: 0, verb: 0, vis: 0 };
  });
  records.forEach((r) => {
    const b = byM[r.momenIdentifikasi];
    if (!b) return;
    b.total++;
    if (r.statusKepatuhan === 'Patuh') b.patuh++;
    if (r.tanyaNama) b.nama++;
    if (r.tanyaTglLahir) b.tgl++;
    if (r.metodeVerbal) b.verb++;
    if (r.metodeVisual) b.vis++;
  });
  const cells = (fn: (b: { total: number; patuh: number; nama: number; tgl: number; verb: number; vis: number }) => string) =>
    RAD_SURVEY_MOMEN_LIST.map((m) => (byM[m].total > 0 ? fn(byM[m]) : '-'));

  autoTable(doc, {
    startY: 38,
    head: [['No', 'Komponen Pengukuran PMKP', ...RAD_SURVEY_MOMEN_SHORT]],
    body: [
      ['1', 'Total Observasi (Denominator)', ...cells((b) => String(b.total))],
      ['2', 'Tanya Nama Lengkap (Ya)', ...cells((b) => String(b.nama))],
      ['3', 'Tanya Tanggal Lahir (Ya)', ...cells((b) => String(b.tgl))],
      ['4', 'Metode Verbal (Ya)', ...cells((b) => String(b.verb))],
      ['5', 'Metode Visual (Ya)', ...cells((b) => String(b.vis))],
      ['6', 'Jumlah Patuh Lengkap (Numerator)', ...cells((b) => String(b.patuh))],
      ['7', 'Persentase Kepatuhan (%)', ...cells((b) => `${((b.patuh / b.total) * 100).toFixed(1)}%`)],
    ],
    headStyles: { fillColor: [15, 118, 110], fontSize: 6.8, halign: 'center' },
    styles: { fontSize: 6.8, cellPadding: 2, halign: 'center' },
    columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 52, halign: 'left' } },
    margin: { left: 12, right: 12 },
  });

  const sigY = Math.max(((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 110) + 14, 145);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', 60, sigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala Instalasi Radiologi', 60, sigY + 4.5, { align: 'center' });
  doc.text(kepalaNama, 60, sigY + 22, { align: 'center' });
  if (kepalaNip) {
    doc.setFont('helvetica', 'normal');
    doc.text(kepalaNip, 60, sigY + 26.5, { align: 'center' });
  }

  doc.setFont('helvetica', 'normal');
  doc.text(`Rengasdengklok, ${todayDmy}`, 230, sigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Observer / Koordinator Mutu', 230, sigY + 4.5, { align: 'center' });
  doc.text(options?.observerName || 'Koordinator Radiologi', 230, sigY + 22, { align: 'center' });

  // Page 2: Detail Log Observasi
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('LAMPIRAN DETAIL LOG OBSERVASI SURVEY IDENTIFIKASI PASIEN (INM-03)', 148.5, 13, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Periode: ${rangeLabel}  |  Total: ${records.length} observasi`, 148.5, 18, {
    align: 'center',
  });

  autoTable(doc, {
    startY: 22,
    head: [['ID', 'Tanggal', 'Unit', 'Petugas (Profesi)', 'Momen Identifikasi', 'N', 'T', 'Vb', 'Vs', 'Status']],
    body: records.length
      ? records.map((r) => [
          r.idObservasi,
          `${formatDmy(r.tanggalObservasi)} ${r.jamObservasi}`,
          r.unitRuangan,
          `${r.namaPetugas} (${r.profesiPetugas})`,
          r.momenIdentifikasi,
          r.tanyaNama ? 'Y' : 'T',
          r.tanyaTglLahir ? 'Y' : 'T',
          r.metodeVerbal ? 'Y' : 'T',
          r.metodeVisual ? 'Y' : 'T',
          r.statusKepatuhan,
        ])
      : [['-', '-', '-', 'Belum ada data observasi', '-', '-', '-', '-', '-', '-']],
    headStyles: { fillColor: [15, 118, 110], fontSize: 6.8 },
    styles: { fontSize: 6.6, cellPadding: 1.8 },
    margin: { left: 10, right: 10 },
  });

  doc.save(`Form_PMKP_Identifikasi_Radiologi_${safeFileSlug(rangeLabel)}.pdf`);
}
