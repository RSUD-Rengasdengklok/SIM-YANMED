import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type { AnalyticsSummary } from '../shared/types';
import { formatDmy, formatIndoDateTime, formatPct } from '../shared/dateUtils';

function safeFileSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

/**
 * Laporan formal PDF A4 berkop RSUD Rengasdengklok (data agregat tanpa identitas pasien — patuh UU PDP).
 */
export function exportRadiologiPdfA4(
  analytics: AnalyticsSummary,
  periodLabel: string,
  authorName: string
): void {
  const { kpi, targets } = analytics;
  const tot = Math.max(1, kpi.totalKunjungan);
  const nowIso = new Date().toISOString();
  const todayDmy = formatDmy(nowIso.slice(0, 10));
  const printedAt = formatIndoDateTime(nowIso);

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
  doc.text('LAPORAN UTILITAS & EVALUASI INDIKATOR MUTU UNIT RADIOLOGI', 105, 35, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${periodLabel}  |  Dicetak: ${printedAt}`, 105, 40.5, { align: 'center' });
  doc.text('Dokumen hanya memuat statistik agregat tanpa identitas pasien (patuh UU PDP)', 105, 45, { align: 'center' });

  // 1. KPI Summary Table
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
    ],
    headStyles: { fillColor: [21, 128, 61], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.6 },
    margin: { left: 14, right: 14 },
  });

  // 2. Asal Pasien & Jaminan
  const afterKpiY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 95;
  const asalRows = Object.entries(analytics.byAsal || {}).map(([k, v]) => [k, String(v), `${((v / tot) * 100).toFixed(1)}%`]);
  const jamRows = Object.entries(analytics.byJaminan || {}).map(([k, v]) => [k, String(v), `${((v / tot) * 100).toFixed(1)}%`]);

  autoTable(doc, {
    startY: afterKpiY + 6,
    head: [['Asal Pasien', 'Jumlah', '%']],
    body: asalRows.length ? asalRows : [['Belum ada data', '0', '0%']],
    headStyles: { fillColor: [6, 78, 59], fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2 },
    margin: { left: 14, right: 108 },
    tableWidth: 88,
  });

  const leftEndY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? afterKpiY + 40;

  autoTable(doc, {
    startY: afterKpiY + 6,
    head: [['Jenis Jaminan', 'Jumlah', '%']],
    body: jamRows.length ? jamRows : [['Belum ada data', '0', '0%']],
    headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2 },
    margin: { left: 108, right: 14 },
    tableWidth: 88,
  });

  const rightEndY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? afterKpiY + 40;
  let y = Math.max(leftEndY, rightEndY) + 7;

  // 3. Rekapitulasi Top 15 Pemeriksaan Aktif
  const topExams = (analytics.allActiveExams || []).slice(0, 15).map((ex, i) => [String(i + 1), ex.nama, String(ex.jumlah)]);
  autoTable(doc, {
    startY: y,
    head: [['No', 'Jenis Pemeriksaan Aktif (Top 15)', 'Jumlah']],
    body: topExams.length ? topExams : [['-', 'Belum ada pemeriksaan pada periode ini', '0']],
    headStyles: { fillColor: [21, 128, 61], fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 1.9 },
    columnStyles: { 0: { cellWidth: 12, halign: 'center' }, 2: { cellWidth: 24, halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 40) + 7;

  if (y > 235) {
    doc.addPage();
    y = 18;
  }

  // 4. Narasi Analisis
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('Narasi Analisis Mutu & Rekomendasi:', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  (analytics.narasi || []).forEach((n) => {
    const lines = doc.splitTextToSize(`- ${n}`, 180) as string[];
    doc.text(lines, 14, y);
    y += lines.length * 4.2 + 1.5;
  });

  // Signature block
  const sigY = Math.max(y + 10, 240);
  if (sigY > 265) {
    doc.addPage();
  }
  const finalSigY = sigY > 265 ? 30 : sigY;
  doc.setFontSize(8.5);
  doc.text('Mengetahui,', 48, finalSigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala Bidang Pelayanan Medis', 48, finalSigY + 4.5, { align: 'center' });
  doc.text('( .............................. )', 48, finalSigY + 23, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.text(`Karawang, ${todayDmy}`, 152, finalSigY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala Unit Instalasi Radiologi', 152, finalSigY + 4.5, { align: 'center' });
  doc.text(`( ${authorName || 'Kepala Unit Radiologi'} )`, 152, finalSigY + 23, { align: 'center' });

  doc.save(`Laporan_Radiologi_RSUD_${safeFileSlug(periodLabel)}.pdf`);
}

/**
 * Presentasi PowerPoint 8 Slide Rapat Mutu Radiologi (16:9).
 */
export function exportRadiologiPptx8Slides(
  analytics: AnalyticsSummary,
  periodLabel: string,
  authorName: string
): void {
  const { kpi, targets, monthlyBreakdown, annualQualitySummary, annualYear } = analytics;
  const printedAt = formatIndoDateTime(new Date().toISOString());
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
  s1.addText('LAPORAN UTILITAS & EVALUASI MUTU', { x: 0.7, y: 1.85, w: 8.6, fontSize: 28, bold: true, color: 'FFFFFF' });
  s1.addText('INSTALASI RADIOLOGI RSUD RENGASDENGKLOK', { x: 0.7, y: 2.55, w: 8.6, fontSize: 19, bold: true, color: 'A7F3D0' });
  s1.addText(`Periode: ${periodLabel}  ·  Dicetak: ${printedAt}`, { x: 0.7, y: 3.45, w: 8.6, fontSize: 13, color: 'E2E8F0' });
  s1.addText(`Disusun oleh: ${authorName || 'Kepala Unit Radiologi'}  ·  Data Agregat (Patuh UU PDP)`, {
    x: 0.7,
    y: 4.85,
    w: 8.6,
    fontSize: 10.5,
    color: 'A7F3D0',
  });

  // Slide 2: Ringkasan 4 KPI Utama
  const s2 = pptx.addSlide();
  headerBand(s2, '2. Ringkasan 4 KPI Utama', 2);
  const kpiCards = [
    { label: 'Total Kunjungan', val: `${kpi.totalKunjungan}`, sub: 'Pemeriksaan radiologi', x: 0.5, y: 1.2 },
    {
      label: `Waktu Tunggu Thorax (<=${targets.thoraxMaxMinutes} mnt)`,
      val: formatPct(kpi.capaianThorax),
      sub: `${kpi.thoraxStatus} · Target >=${targets.thoraxTargetPercent}%`,
      x: 5.15,
      y: 1.2,
    },
    {
      label: 'Angka Reject Film',
      val: formatPct(kpi.angkaReject),
      sub: `${kpi.rejectStatus} · Target <=${targets.rejectMaxPercent}%`,
      x: 0.5,
      y: 3.25,
    },
    { label: 'Antrean Ekspertise', val: `${kpi.menungguVerifikasi}`, sub: 'Menunggu bacaan Sp.Rad', x: 5.15, y: 3.25 },
  ];
  kpiCards.forEach((c) => {
    s2.addShape(pptx.ShapeType.roundRect, {
      x: c.x,
      y: c.y,
      w: 4.35,
      h: 1.65,
      fill: { color: 'F6FAF7' },
      line: { color: 'CBE0D3', width: 1 },
      rectRadius: 0.12,
    });
    s2.addText(c.label, { x: c.x + 0.25, y: c.y + 0.2, w: 3.9, h: 0.3, fontSize: 11, color: '475569' });
    s2.addText(c.val, { x: c.x + 0.25, y: c.y + 0.58, w: 3.9, h: 0.55, fontSize: 28, bold: true, color: '064E3B' });
    s2.addText(c.sub, { x: c.x + 0.25, y: c.y + 1.18, w: 3.9, h: 0.3, fontSize: 10.5, bold: true, color: '15803D' });
  });

  // Slide 3: Profil Pasien (Asal & Jaminan)
  const s3 = pptx.addSlide();
  headerBand(s3, '3. Profil Pasien (Asal & Jenis Jaminan)', 3);
  const asalText = Object.entries(analytics.byAsal || {}).map(([k, v]) => `${k}: ${v}`).join('\n') || 'Belum ada data.';
  const jamText = Object.entries(analytics.byJaminan || {}).map(([k, v]) => `${k}: ${v}`).join('\n') || 'Belum ada data.';
  s3.addText('Asal Pasien', { x: 0.55, y: 1.05, w: 4.2, fontSize: 13, bold: true, color: '065F46' });
  s3.addText(asalText, { x: 0.55, y: 1.45, w: 4.2, h: 3.6, fontSize: 12, color: '1E293B', lineSpacing: 22 });
  s3.addText('Jenis Jaminan', { x: 5.2, y: 1.05, w: 4.2, fontSize: 13, bold: true, color: '065F46' });
  s3.addText(jamText, { x: 5.2, y: 1.45, w: 4.2, h: 3.6, fontSize: 12, color: '1E293B', lineSpacing: 22 });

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

  // Slide 5: Top 10 Jenis Pemeriksaan
  const s5 = pptx.addSlide();
  headerBand(s5, '5. Top 10 Jenis Pemeriksaan Radiologi', 5);
  const top10 = (analytics.top10Exams || []).map((ex, i) => [String(i + 1), ex.nama, String(ex.jumlah)]);
  s5.addTable(
    [
      [
        { text: 'No', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF' } },
        { text: 'Nama Pemeriksaan', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF' } },
        { text: 'Jumlah', options: { bold: true, fill: { color: '065F46' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...(top10.length ? top10 : [['-', 'Belum ada data', '0']]).map((r) => [
        { text: r[0] },
        { text: r[1] },
        { text: r[2], options: { align: 'right' as const, bold: true } },
      ]),
    ],
    { x: 0.55, y: 1.05, w: 8.9, colW: [0.65, 6.95, 1.3], fontSize: 10.5, border: { pt: 0.5, color: 'CBD5E1' } }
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

  // Slide 8: Narasi Analisis & Rekomendasi
  const s8 = pptx.addSlide();
  headerBand(s8, '8. Analisis Mutu & Rekomendasi Tindak Lanjut', 8);
  const narasiLines = (analytics.narasi || []).map((n, i) => `${i + 1}. ${n}`).join('\n\n');
  s8.addText(narasiLines || 'Belum ada narasi analisis.', {
    x: 0.65,
    y: 1.25,
    w: 8.7,
    h: 3.6,
    fontSize: 13.5,
    color: '1E293B',
    lineSpacing: 22,
  });

  void pptx.writeFile({ fileName: `Presentasi_Mutu_Radiologi_${safeFileSlug(periodLabel)}.pptx` });
}
