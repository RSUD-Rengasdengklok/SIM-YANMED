import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  formatPctTdd,
  formatRupiah,
  labRowsToCsv,
  type LabDashboardStats,
  type LabStateBundle,
  type LabTransaction,
} from '../shared/lab';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import {
  addOfficialPptxContentHeader,
  addOfficialPptxCoverLogos,
  addOfficialPptxFooter,
  drawOfficialRsudKopPdf,
  drawOfficialSignaturePdf,
  getOfficialLogosDataUrls,
} from './officialLetterhead';

export function downloadLabCsv(filename: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>) {
  const csv = '\uFEFF' + labRowsToCsv(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportLabRekapPdf(
  title: string,
  periodeLabel: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('RSUD RENGASDENGKLOK — INSTALASI LABORATORIUM', 12, 10);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${title} | Periode: ${periodeLabel}`, 12, 17);

  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows,
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 253, 244] },
    margin: { left: 10, right: 10 },
  });

  doc.save(`SIM-LAB_${title.replace(/[^a-z0-9]/gi, '_')}_${periodeLabel.replace(/\s+/g, '_')}.pdf`);
}

export async function exportLabExecutivePdfA4(
  stats: LabDashboardStats,
  state: LabStateBundle,
  txFiltered: LabTransaction[]
): Promise<void> {
  const sig = state.signatories;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logos = await getOfficialLogosDataUrls();
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const sumberLabel =
    stats.sumberData === 'NUHA_RIKJANG' ? 'Arsip NUHA Rikjang (File 3)' : 'Utilitas Harian Analis';

  const kopEndY = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: 'LAPORAN EKSEKUTIF MUTU & UTILITAS LABORATORIUM',
    unitName: 'INSTALASI LABORATORIUM',
    periodLabel: stats.periodeLabel,
    printedAt,
    extraMeta: `Sumber: ${sumberLabel} · Data Agregat Tanpa Identitas Pasien`,
  });

  // KPI Ringkasan
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Ringkasan Kinerja & Utilisasi', 14, kopEndY);

  autoTable(doc, {
    startY: kopEndY + 3,
    head: [['Total Kunjungan', 'Item Parameter', 'Request CITO', 'Rujukan Luar', 'Rata-rata TAT', 'Estimasi Omzet']],
    body: [[
      String(stats.kpis.totalKunjungan),
      String(stats.kpis.totalTestItem),
      String(stats.kpis.totalCito),
      String(stats.kpis.totalRujukan),
      stats.kpis.avgTatMenit === null ? 'TDD' : `${stats.kpis.avgTatMenit} mnt`,
      formatRupiah(stats.kpis.totalOmzetRp),
    ]],
    styles: { fontSize: 8.5, halign: 'center', cellPadding: 3 },
    headStyles: { fillColor: [21, 128, 61], textColor: 255 },
    margin: { left: 14, right: 14 },
  });

  // 6 Indikator Mutu
  const yAfterKpi = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 60;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('2. Capaian 6 Indikator Mutu Resmi (Anti-Bug TDD)', 14, yAfterKpi + 8);

  autoTable(doc, {
    startY: yAfterKpi + 11,
    head: [['Kode', 'Indikator Mutu', 'Target', 'Num / Den', 'Capaian', 'Status']],
    body: stats.indicators.map((ind) => [
      ind.code,
      ind.label,
      ind.targetLabel,
      `${ind.num} / ${ind.den}`,
      formatPctTdd(ind.pct),
      ind.status === 'TDD' ? 'TDD' : ind.status === 'TERCAPAI' ? 'Tercapai' : 'Perlu Evaluasi',
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [6, 78, 59], textColor: 255 },
    columnStyles: { 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' } },
    margin: { left: 14, right: 14 },
  });

  // PDSA Narasi
  const yAfterInd = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 125;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('3. Siklus Peningkatan Mutu (PDSA)', 14, yAfterInd + 8);

  autoTable(doc, {
    startY: yAfterInd + 11,
    head: [['Tahap', 'Uraian & Rencana Tindak Lanjut']],
    body: [
      ['PLAN', sig.narasiPdsaPlan],
      ['DO', sig.narasiPdsaDo],
      ['STUDY', sig.narasiPdsaStudy],
      ['ACT', sig.narasiPdsaAct],
    ],
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    columnStyles: { 0: { cellWidth: 22, fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  // Tanda Tangan Resmi (2 atau 3 kolom)
  const yAfterPdsa = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 195;
  drawOfficialSignaturePdf(
    doc,
    yAfterPdsa + 4,
    {
      mengetahuiJabatan: sig.pengetahuiLabel || 'Kepala Instalasi Laboratorium',
      mengetahuiNama: sig.pengetahuiNama || '-',
      mengetahuiNip: sig.pengetahuiNip || '',
      thirdJabatan: sig.pejabatMengetahuiLabel || 'Mengetahui',
      thirdNama: sig.pejabatMengetahuiNama || '',
      thirdNip: sig.pejabatMengetahuiNip || '',
      pembuatJabatan: sig.pembuatLabel || 'Pembuat Laporan',
      pembuatNama: sig.pembuatNama || '-',
      pembuatNip: sig.pembuatNip || '',
      kotaTanggal: sig.kotaTanggal,
    },
    todayDmy
  );

  // Halaman 2: Matriks 12 Bulan + Top 15
  doc.addPage();
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('LAMPIRAN: MATRIKS TREN 12 BULAN & TOP 15 PEMERIKSAAN', 14, 11.5);

  doc.setTextColor(15, 23, 42);
  autoTable(doc, {
    startY: 24,
    head: [['Bulan', 'Kunj.', 'Item', 'INM 1 (%)', 'Zero NSI', 'TAT (%)', 'Zero Salah', 'Reject (%)', 'PMI/QC (%)']],
    body: stats.monthlySeries.map((m) => [
      m.label,
      String(m.totalKunjungan),
      String(m.totalTest),
      formatPctTdd(m.inm1Pct),
      formatPctTdd(m.imu2Pct),
      formatPctTdd(m.tatPct),
      formatPctTdd(m.zeroSalahPct),
      formatPctTdd(m.rejectPct),
      formatPctTdd(m.pmiPct),
    ]),
    styles: { fontSize: 7.5, halign: 'center', cellPadding: 2 },
    headStyles: { fillColor: [6, 78, 59], textColor: 255 },
    margin: { left: 14, right: 14 },
  });

  const yAfterM = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 110;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Top 15 Pemeriksaan (${txFiltered.length} transaksi utilitas periode ini)`, 14, yAfterM + 8);
  autoTable(doc, {
    startY: yAfterM + 11,
    head: [['#', 'Nama Pemeriksaan', 'Kategori', 'Rujukan', 'Jumlah']],
    body: stats.top15Tests.map((t, i) => [
      String(i + 1),
      t.name,
      t.kategori,
      t.isRujukan ? 'Ya' : 'Internal',
      String(t.count),
    ]),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [21, 128, 61], textColor: 255 },
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' } },
    margin: { left: 14, right: 14 },
  });

  const yAfterTop = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 200;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Rincian TAT 8 Kategori Resmi (Target ≥${stats.tatBreakdown8.target}% · Status: ${stats.tatBreakdown8.status})`, 14, yAfterTop + 8);
  autoTable(doc, {
    startY: yAfterTop + 11,
    head: [['No', 'Kategori Resmi', 'Jumlah Item (Den)', 'Tepat Waktu (Num)', 'Capaian (%)']],
    body: [
      ...stats.tatBreakdown8.rows.map((r, i) => [
        String(i + 1),
        r.kategori,
        String(r.jumlahPemeriksaan),
        String(r.jumlahTepatWaktu),
        formatPctTdd(r.capaian),
      ]),
      [
        '',
        'TOTAL (8 KATEGORI)',
        String(stats.tatBreakdown8.totalPemeriksaan),
        String(stats.tatBreakdown8.totalTepatWaktu),
        formatPctTdd(stats.tatBreakdown8.capaian),
      ],
    ],
    styles: { fontSize: 7.2, cellPadding: 1.8 },
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' } },
    margin: { left: 14, right: 14 },
  });

  doc.save(`Laporan_SIM_LAB_${stats.periodeLabel.replace(/\s+/g, '_')}.pdf`);
}

export async function exportLabExecutivePptx12(
  stats: LabDashboardStats,
  state: LabStateBundle
) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = `Laporan Mutu Laboratorium ${stats.periodeLabel}`;
  const logos = await getOfficialLogosDataUrls();

  const EMERALD = '064E3B';
  const GREEN = '15803D';
  const DARK = '0F172A';
  const MUTED = '475569';
  const SOFT = 'ECFDF5';
  const sig = state.signatories;

  const addHeader = (slide: PptxGenJS.Slide, title: string, num: number) => {
    addOfficialPptxContentHeader(
      slide,
      logos,
      title,
      `Instalasi Laboratorium · Periode ${stats.periodeLabel}`
    );
    addOfficialPptxFooter(slide, 'Instalasi Laboratorium', stats.periodeLabel, num, 12);
  };

  // Slide 1: Cover
  {
    const s = pptx.addSlide();
    s.background = { color: EMERALD };
    addOfficialPptxCoverLogos(s, logos);
    s.addText('PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN', { x: 1.75, y: 0.52, w: 6.5, h: 0.3, fontSize: 10, bold: true, color: 'A7F3D0', align: 'center' });
    s.addText('RSUD RENGASDENGKLOK', { x: 1.75, y: 0.84, w: 6.5, h: 0.38, fontSize: 15, bold: true, color: 'FFFFFF', align: 'center' });
    s.addText('LAPORAN MUTU & UTILITAS\nINSTALASI LABORATORIUM', { x: 0.7, y: 1.85, w: 8.6, h: 1.5, fontSize: 30, bold: true, color: 'FFFFFF' });
    s.addText(`Periode: ${stats.periodeLabel}  ·  Sumber: ${stats.sumberData === 'NUHA_RIKJANG' ? 'Arsip NUHA Rikjang' : 'Utilitas Harian Analis'}`, { x: 0.7, y: 3.55, w: 8.6, h: 0.45, fontSize: 13, color: 'D1FAE5' });
    s.addText(`${sig.pengetahuiNama} — ${sig.pengetahuiLabel}`, { x: 0.7, y: 4.5, w: 8.6, h: 0.35, fontSize: 11, color: 'ECFDF5' });
  }

  // Slide 2: Ringkasan KPI
  {
    const s = pptx.addSlide();
    addHeader(s, 'Ringkasan Kinerja & Utilisasi', 2);
    const items = [
      { l: 'Total Kunjungan', v: String(stats.kpis.totalKunjungan) },
      { l: 'Total Item Parameter', v: String(stats.kpis.totalTestItem) },
      { l: 'Request CITO', v: String(stats.kpis.totalCito) },
      { l: 'Rujukan Luar', v: String(stats.kpis.totalRujukan) },
      { l: 'Rata-rata TAT', v: stats.kpis.avgTatMenit === null ? 'TDD' : `${stats.kpis.avgTatMenit} mnt` },
      { l: 'Estimasi Omzet', v: formatRupiah(stats.kpis.totalOmzetRp) },
    ];
    items.forEach((it, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      s.addShape(pptx.ShapeType.roundRect, { x: 0.45 + col * 3.1, y: 1.2 + row * 1.9, w: 2.85, h: 1.55, fill: { color: SOFT }, line: { color: 'A7F3D0', width: 1 } });
      s.addText(it.l, { x: 0.65 + col * 3.1, y: 1.45 + row * 1.9, w: 2.45, h: 0.35, fontSize: 11, color: MUTED });
      s.addText(it.v, { x: 0.65 + col * 3.1, y: 1.85 + row * 1.9, w: 2.45, h: 0.6, fontSize: 22, bold: true, color: EMERALD });
    });
  }

  // Slide 3: 6 Indikator Mutu Resmi (Anti-Bug TDD)
  {
    const s = pptx.addSlide();
    addHeader(s, 'Capaian 6 Indikator Mutu Resmi (TDD)', 3);
    const tableRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Kode', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' } },
        { text: 'Indikator Mutu', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' } },
        { text: 'Target', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const } },
        { text: 'Num/Den', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const } },
        { text: 'Capaian', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const } },
        { text: 'Status', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const } },
      ],
      ...stats.indicators.map((ind) => [
        { text: ind.code, options: { bold: true, color: DARK } },
        { text: ind.label, options: { color: DARK } },
        { text: ind.targetLabel, options: { align: 'center' as const, color: MUTED } },
        { text: `${ind.num}/${ind.den}`, options: { align: 'center' as const, color: DARK } },
        { text: formatPctTdd(ind.pct), options: { bold: true, align: 'center' as const, color: ind.status === 'PERLU_EVALUASI' ? 'B91C1C' : GREEN } },
        { text: ind.status === 'TDD' ? 'TDD' : ind.status === 'TERCAPAI' ? 'Tercapai' : 'Evaluasi', options: { align: 'center' as const, color: DARK } },
      ]),
    ];
    s.addTable(tableRows, { x: 0.4, y: 1.15, w: 9.2, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } });
  }

  // Slide 4: Matriks 12 Bulan
  {
    const s = pptx.addSlide();
    addHeader(s, 'Matriks Tren 12 Bulan Indikator Mutu', 4);
    const rows: PptxGenJS.TableRow[] = [
      ['Bulan', 'Kunj.', 'Item', 'INM 1', 'Zero NSI', 'TAT', 'Zero Salah', 'Reject', 'PMI/QC'].map((h) => ({
        text: h,
        options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const },
      })),
      ...stats.monthlySeries.map((m) => [
        { text: m.label, options: { bold: true, align: 'center' as const } },
        { text: String(m.totalKunjungan), options: { align: 'center' as const } },
        { text: String(m.totalTest), options: { align: 'center' as const } },
        { text: formatPctTdd(m.inm1Pct), options: { align: 'center' as const } },
        { text: formatPctTdd(m.imu2Pct), options: { align: 'center' as const } },
        { text: formatPctTdd(m.tatPct), options: { align: 'center' as const } },
        { text: formatPctTdd(m.zeroSalahPct), options: { align: 'center' as const } },
        { text: formatPctTdd(m.rejectPct), options: { align: 'center' as const } },
        { text: formatPctTdd(m.pmiPct), options: { align: 'center' as const } },
      ]),
    ];
    s.addTable(rows, { x: 0.35, y: 1.0, w: 9.3, fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.4 } });
  }

  // Slide 5: Distribusi 9 Kategori Pemeriksaan
  {
    const s = pptx.addSlide();
    addHeader(s, 'Distribusi per Kategori Pemeriksaan', 5);
    const rows: PptxGenJS.TableRow[] = [
      ['Kategori', 'Jumlah', 'Estimasi Omzet'].map((h) => ({
        text: h,
        options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' },
      })),
      ...stats.byCategory.slice(0, 9).map((c) => [
        { text: c.name },
        { text: String(c.count), options: { align: 'center' as const } },
        { text: formatRupiah(c.omzetRp), options: { align: 'right' as const } },
      ]),
    ];
    s.addTable(rows, { x: 0.5, y: 1.1, w: 9.0, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } });
  }

  // Slide 6: Instalasi Asal & Penjamin
  {
    const s = pptx.addSlide();
    addHeader(s, 'Sebaran Instalasi Asal & Penjamin', 6);
    s.addTable(
      [
        ['Instalasi Asal', 'Jumlah'].map((h) => ({ text: h, options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' } })),
        ...stats.byInstalasi.slice(0, 7).map((i) => [{ text: i.name }, { text: String(i.count), options: { align: 'center' as const } }]),
      ],
      { x: 0.45, y: 1.15, w: 4.3, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
    );
    s.addTable(
      [
        ['Asuransi / Penjamin', 'Jumlah'].map((h) => ({ text: h, options: { bold: true, fill: { color: GREEN }, color: 'FFFFFF' } })),
        ...stats.byAsuransi.slice(0, 7).map((a) => [{ text: a.name }, { text: String(a.count), options: { align: 'center' as const } }]),
      ],
      { x: 5.2, y: 1.15, w: 4.35, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
    );
  }

  // Slide 7: Top 15 Pemeriksaan
  {
    const s = pptx.addSlide();
    addHeader(s, 'Top 15 Pemeriksaan Terbanyak', 7);
    const rows: PptxGenJS.TableRow[] = [
      ['#', 'Pemeriksaan', 'Kategori', 'Jumlah'].map((h) => ({ text: h, options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' } })),
      ...stats.top15Tests.slice(0, 12).map((t, i) => [
        { text: String(i + 1), options: { align: 'center' as const } },
        { text: t.name },
        { text: t.kategori },
        { text: String(t.count), options: { align: 'center' as const, bold: true } },
      ]),
    ];
    s.addTable(rows, { x: 0.4, y: 0.98, w: 9.2, fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.4 } });
  }

  // Slide 8: Nilai Kritis TBAK (INM 1)
  {
    const s = pptx.addSlide();
    addHeader(s, 'Evaluasi Nilai Kritis TBAK (INM 1 ≤30 Menit)', 8);
    const krRows = state.kritisLogs.slice(0, 8);
    s.addTable(
      [
        ['Tanggal', 'Parameter Kritis', 'Nilai', 'Durasi', 'TBaK', 'Status'].map((h) => ({
          text: h,
          options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const },
        })),
        ...krRows.map((k) => [
          { text: k.tanggal, options: { align: 'center' as const } },
          { text: k.parameterKritis },
          { text: k.nilaiHasilKritis, options: { align: 'center' as const } },
          { text: `${k.durasiLaporMenit} mnt`, options: { align: 'center' as const } },
          { text: k.metodeTbakLengkap ? 'Lengkap' : 'Tidak', options: { align: 'center' as const } },
          { text: k.statusKepatuhan30Mnt, options: { align: 'center' as const, bold: true } },
        ]),
      ],
      { x: 0.4, y: 1.15, w: 9.2, fontSize: 9, border: { type: 'solid', color: 'CBD5E1', pt: 0.4 } }
    );
  }

  // Slide 9: PMI/QC & Suhu Kulkas Reagen 2-8°C
  {
    const s = pptx.addSlide();
    addHeader(s, 'PMI/QC Harian Alat & Suhu Kulkas Reagen (2–8°C)', 9);
    s.addTable(
      [
        ['Tanggal', 'SIF', 'Hema', 'Kimia', 'Urin', 'Imuno', 'Kulkas (°C)', 'NSI'].map((h) => ({
          text: h,
          options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const },
        })),
        ...state.pmiQcLogs.slice(0, 8).map((p) => [
          { text: p.tanggal, options: { align: 'center' as const } },
          { text: p.sif, options: { align: 'center' as const } },
          { text: p.qcHematologi === 'In-Control (OK)' ? 'OK' : p.qcHematologi, options: { align: 'center' as const } },
          { text: p.qcKimiaKlinik === 'In-Control (OK)' ? 'OK' : p.qcKimiaKlinik, options: { align: 'center' as const } },
          { text: p.qcUrinalisa === 'In-Control (OK)' ? 'OK' : p.qcUrinalisa, options: { align: 'center' as const } },
          { text: p.qcImunoserologi === 'In-Control (OK)' ? 'OK' : p.qcImunoserologi, options: { align: 'center' as const } },
          { text: `${p.suhuKulkasReagenC}°C`, options: { align: 'center' as const, bold: true } },
          { text: String(p.insidenTertusukJarumNsi), options: { align: 'center' as const } },
        ]),
      ],
      { x: 0.4, y: 1.15, w: 9.2, fontSize: 9, border: { type: 'solid', color: 'CBD5E1', pt: 0.4 } }
    );
  }

  // Slide 10: 6 Sasaran Keselamatan Pasien (SKP)
  {
    const s = pptx.addSlide();
    addHeader(s, 'Kepatuhan 6 Sasaran Keselamatan Pasien (SKP)', 10);
    s.addTable(
      [
        ['SKP', 'Uraian', 'Num / Den', 'Capaian'].map((h) => ({
          text: h,
          options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const },
        })),
        ...stats.skpSummary.map((sk) => [
          { text: sk.kode, options: { bold: true, align: 'center' as const } },
          { text: sk.label },
          { text: `${sk.num} / ${sk.den}`, options: { align: 'center' as const } },
          { text: formatPctTdd(sk.pct), options: { align: 'center' as const, bold: true, color: GREEN } },
        ]),
      ],
      { x: 0.5, y: 1.2, w: 9.0, fontSize: 10.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
    );
  }

  // Slide 11: Siklus PDSA & Kendala Reagen/Alat
  {
    const s = pptx.addSlide();
    addHeader(s, 'Siklus Peningkatan Mutu (PDSA)', 11);
    const blocks = [
      { k: 'PLAN', v: sig.narasiPdsaPlan },
      { k: 'DO', v: sig.narasiPdsaDo },
      { k: 'STUDY', v: sig.narasiPdsaStudy },
      { k: 'ACT', v: sig.narasiPdsaAct },
    ];
    blocks.forEach((b, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      s.addShape(pptx.ShapeType.roundRect, { x: 0.45 + col * 4.7, y: 1.15 + row * 2.0, w: 4.4, h: 1.75, fill: { color: SOFT }, line: { color: 'A7F3D0', width: 1 } });
      s.addText(b.k, { x: 0.65 + col * 4.7, y: 1.3 + row * 2.0, w: 3.8, h: 0.3, fontSize: 12, bold: true, color: EMERALD });
      s.addText(b.v, { x: 0.65 + col * 4.7, y: 1.65 + row * 2.0, w: 4.0, h: 1.1, fontSize: 10, color: DARK, valign: 'top' as const });
    });
  }

  // Slide 12: Pengesahan & Penutup
  {
    const s = pptx.addSlide();
    s.background = { color: EMERALD };
    addOfficialPptxCoverLogos(s, logos, { y: 0.35 });
    s.addText('PENGESAHAN LAPORAN MUTU LABORATORIUM', { x: 1.75, y: 0.65, w: 6.5, h: 0.45, fontSize: 17, bold: true, color: 'FFFFFF', align: 'center' });
    s.addText(sig.kotaTanggal, { x: 1.75, y: 1.15, w: 6.5, h: 0.3, fontSize: 11, color: 'A7F3D0', align: 'center' });
    if (sig.pejabatMengetahuiNama) {
      const cols = [
        { x: 0.45, lbl: sig.pembuatLabel, nama: sig.pembuatNama, nip: sig.pembuatNip },
        { x: 3.55, lbl: sig.pengetahuiLabel, nama: sig.pengetahuiNama, nip: sig.pengetahuiNip },
        { x: 6.65, lbl: sig.pejabatMengetahuiLabel || 'Mengetahui', nama: sig.pejabatMengetahuiNama, nip: sig.pejabatMengetahuiNip || '' },
      ];
      cols.forEach((c) => {
        s.addShape(pptx.ShapeType.roundRect, { x: c.x, y: 2.1, w: 2.9, h: 2.0, fill: { color: 'FFFFFF' } });
        s.addText(c.lbl, { x: c.x + 0.12, y: 2.35, w: 2.66, h: 0.35, fontSize: 9.5, color: MUTED, align: 'center' as const });
        s.addText(c.nama, { x: c.x + 0.12, y: 3.3, w: 2.66, h: 0.4, fontSize: 10.5, bold: true, color: DARK, align: 'center' as const });
        s.addText(c.nip, { x: c.x + 0.12, y: 3.72, w: 2.66, h: 0.28, fontSize: 9, color: MUTED, align: 'center' as const });
      });
    } else {
      s.addShape(pptx.ShapeType.roundRect, { x: 0.7, y: 2.1, w: 4.0, h: 2.0, fill: { color: 'FFFFFF' } });
      s.addShape(pptx.ShapeType.roundRect, { x: 5.3, y: 2.1, w: 4.0, h: 2.0, fill: { color: 'FFFFFF' } });
      s.addText(sig.pembuatLabel, { x: 0.9, y: 2.35, w: 3.6, h: 0.35, fontSize: 11, color: MUTED, align: 'center' as const });
      s.addText(sig.pembuatNama, { x: 0.9, y: 3.35, w: 3.6, h: 0.35, fontSize: 12, bold: true, color: DARK, align: 'center' as const });
      s.addText(sig.pembuatNip, { x: 0.9, y: 3.7, w: 3.6, h: 0.3, fontSize: 10, color: MUTED, align: 'center' as const });
      s.addText(sig.pengetahuiLabel, { x: 5.5, y: 2.35, w: 3.6, h: 0.35, fontSize: 11, color: MUTED, align: 'center' as const });
      s.addText(sig.pengetahuiNama, { x: 5.5, y: 3.35, w: 3.6, h: 0.35, fontSize: 12, bold: true, color: DARK, align: 'center' as const });
      s.addText(sig.pengetahuiNip, { x: 5.5, y: 3.7, w: 3.6, h: 0.3, fontSize: 10, color: MUTED, align: 'center' as const });
    }
    s.addText('Terima Kasih — RSUD Rengasdengklok · Instalasi Laboratorium', { x: 0.7, y: 4.85, w: 8.6, h: 0.35, fontSize: 11, color: 'D1FAE5', align: 'center' as const });
  }

  await pptx.writeFile({ fileName: `Presentasi_SIM_LAB_12Slide_${stats.periodeLabel.replace(/\s+/g, '_')}.pptx` });
}
