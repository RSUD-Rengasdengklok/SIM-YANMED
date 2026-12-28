import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type {
  RajalAnalyticsResult,
  RajalIdentifikasiSurvey,
  RajalPoli,
  RajalReportSignatories,
  RajalSkpKendalaLog,
  RajalVisit,
} from '../shared/types';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';

function fmtPct(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)}%`;
}

function fmtMin(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)} mnt`;
}

function safePdfFile(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_');
}

function sanitizeCsvCell(raw: unknown): string {
  const s = String(raw ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${trimmed.replace(/"/g, '""')}"`;
}

export function exportRajalPdfA4(
  analytics: RajalAnalyticsResult,
  polis: RajalPoli[],
  logs: RajalSkpKendalaLog[],
  signatories: RajalReportSignatories,
  periodLabel: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const selectedPoliObj =
    analytics.selectedPoli === 'ALL'
      ? null
      : polis.find((p) => p.kodePoli === analytics.selectedPoli);
  const scopeLabel = selectedPoliObj
    ? selectedPoliObj.namaPoli.toUpperCase()
    : 'SELURUH 9 POLIKLINIK & ADMISSION RAWAT JALAN';

  // Letterhead
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(21, 128, 61);
  doc.text('PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN', 105, 12, { align: 'center' });
  doc.setFontSize(14);
  doc.setTextColor(15, 30, 23);
  doc.text('RSUD RENGASDENGKLOK', 105, 18.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Jl. Tugu Proklamasi Desa Amansari, Kec. Rengasdengklok, Karawang · Data Agregat Teranonimisasi (Zero-PII)',
    105,
    23.5,
    { align: 'center' }
  );
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(0.7);
  doc.line(14, 26.5, 196, 26.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 30, 23);
  doc.text('LAPORAN KINERJA & MUTU INSTALASI RAWAT JALAN', 105, 33.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${scopeLabel}  |  Periode: ${periodLabel}  |  Dicetak: ${printedAt}`, 105, 38.5, {
    align: 'center',
  });

  // Table 1: KPI Utama
  autoTable(doc, {
    startY: 43,
    head: [['Indikator Utama Mutu Rawat Jalan', 'Capaian', 'Rincian (N/D)', 'Target Resmi', 'Status']],
    body: [
      [
        'Total Kunjungan Rawat Jalan',
        `${analytics.kpi.totalKunjungan} Kunj.`,
        `Baru ${analytics.kpi.pasienBaru} / Lama ${analytics.kpi.pasienLama}`,
        'Terdata 100%',
        'AKTIF',
      ],
      [
        'Waktu Tunggu Rawat Jalan ≤60 mnt (INM-05)',
        fmtPct(analytics.kpi.wtrjPercent),
        `${analytics.kpi.wtrjNum}/${analytics.kpi.wtrjDen} (rata ${fmtMin(analytics.kpi.avgWtrjMenit)})`,
        '≥ 80%',
        analytics.kpi.wtrjPercent === null
          ? '-'
          : analytics.kpi.wtrjPercent >= 80
            ? 'TERCAPAI'
            : 'EVALUASI',
      ],
      [
        'Kesesuaian Jam Buka Poli (IMU-RJ-02)',
        fmtPct(analytics.kpi.jamBukaPercent),
        `${analytics.kpi.jamBukaNum}/${analytics.kpi.jamBukaDen} hari`,
        '100%',
        analytics.kpi.jamBukaPercent === null
          ? '-'
          : analytics.kpi.jamBukaPercent >= 100
            ? 'TERCAPAI'
            : 'EVALUASI',
      ],
      [
        'Kepatuhan Identifikasi Pasien (INM-03)',
        fmtPct(analytics.kpi.idPercent),
        `${analytics.kpi.idNum}/${analytics.kpi.idDen} (target sampel ${analytics.kpi.idSampleTarget})`,
        '100%',
        analytics.kpi.idPercent === null
          ? '-'
          : analytics.kpi.idPercent >= 100
            ? 'TERCAPAI'
            : 'EVALUASI',
      ],
      [
        'Kelengkapan RME 24 Jam',
        fmtPct(analytics.clinicalStrip.rmeLengkapPercent),
        `${analytics.clinicalStrip.rmeNum}/${analytics.clinicalStrip.rmeDen}`,
        '100%',
        analytics.clinicalStrip.rmeLengkapPercent === null
          ? '-'
          : analytics.clinicalStrip.rmeLengkapPercent >= 100
            ? 'TERCAPAI'
            : 'EVALUASI',
      ],
      [
        'Asesmen Risiko Jatuh',
        fmtPct(analytics.clinicalStrip.risikoJatuhPercent),
        `${analytics.clinicalStrip.jatuhNum}/${analytics.clinicalStrip.jatuhDen}`,
        '100%',
        analytics.clinicalStrip.risikoJatuhPercent === null
          ? '-'
          : analytics.clinicalStrip.risikoJatuhPercent >= 100
            ? 'TERCAPAI'
            : 'EVALUASI',
      ],
    ],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.8, cellPadding: 2.2 },
  });

  // Table 2: Perbandingan 9 Poliklinik
  const y1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 95;
  autoTable(doc, {
    startY: y1 + 5,
    head: [['Poliklinik', 'Kunj.', 'Baru/Lama', 'WTRJ %', 'Rata mnt', 'Jam Buka %', 'ID INM %', 'RME %', 'Sensus']],
    body: analytics.poliComparison.map((r) => [
      r.namaPoli,
      String(r.kunjungan),
      `${r.pasienBaru}/${r.pasienLama}`,
      fmtPct(r.wtrjPercent),
      fmtMin(r.avgWtrj),
      fmtPct(r.jamBukaPercent),
      fmtPct(r.idPercent),
      fmtPct(r.rmePercent),
      String(r.sensusTutupCount),
    ]),
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.2, cellPadding: 1.8 },
  });

  // Table 3: Top Diagnosa ICD-10
  const y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155;
  autoTable(doc, {
    startY: y2 + 5,
    head: [['No', 'Kode ICD-10', 'Diagnosa', 'Jumlah Kasus']],
    body:
      analytics.topDiagnosa.length > 0
        ? analytics.topDiagnosa.map((d, i) => [String(i + 1), d.icd10, d.diagnosa, String(d.count)])
        : [['-', '-', 'Belum ada data diagnosa pada periode ini', '0']],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.4, cellPadding: 1.8 },
  });

  // Page 2: Matriks 12 Bulan, SKP, Kendala & Pengesahan
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(6, 78, 59);
  doc.text(`MATRIKS TREN BULANAN TAHUN ${analytics.year}`, 14, 15);

  autoTable(doc, {
    startY: 19,
    head: [['Bulan', 'Kunj.', 'Baru', 'Lama', 'WTRJ %', 'Jam Buka %', 'ID %', 'RME %', 'Jatuh %', 'IKM']],
    body: analytics.monthlyMatrix.map((m) => [
      m.label,
      String(m.kunjungan),
      String(m.pasienBaru),
      String(m.pasienLama),
      fmtPct(m.wtrjPercent),
      fmtPct(m.jamBukaPercent),
      fmtPct(m.idPercent),
      fmtPct(m.rmePercent),
      fmtPct(m.jatuhPercent),
      m.ikmScore === null ? '-' : m.ikmScore.toFixed(1),
    ]),
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.2, cellPadding: 1.8 },
  });

  const y3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
  autoTable(doc, {
    startY: y3 + 6,
    head: [['Sasaran Keselamatan Pasien (SKP)', 'Capaian', 'Jumlah Log']],
    body: analytics.skpSummary.map((s) => [
      `${s.subKategori} — ${s.label}`,
      fmtPct(s.percent),
      String(s.count),
    ]),
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.5, cellPadding: 2 },
  });

  const kendalaLogs = logs.filter((l) => l.kategori === 'KENDALA').slice(0, 8);
  const y4 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  autoTable(doc, {
    startY: y4 + 6,
    head: [['Tanggal', 'Unit', 'Kendala / Isu', 'RTL / PDSA', 'Status']],
    body:
      kendalaLogs.length > 0
        ? kendalaLogs.map((l) => [formatDmy(l.tanggal), l.kodePoli, l.judul, l.rtlPdsa || '-', l.status])
        : [['-', '-', 'Tidak ada kendala terbuka pada periode ini', '-', '-']],
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.2, cellPadding: 1.8 },
  });

  let y5 = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 195) + 8;
  if (y5 > 235) {
    doc.addPage();
    y5 = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 30, 23);
  doc.text('Rencana Tindak Lanjut (RTL) / Siklus PDSA:', 14, y5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  const rtlLines = doc.splitTextToSize(
    signatories.rtlPdsa.trim() || 'Melanjutkan monitoring harian WTRJ, kepatuhan jam buka poli, dan validasi observasi identifikasi pasien INM.',
    182
  );
  doc.text(rtlLines, 14, y5 + 5);

  const sigY = Math.min(252, y5 + 14 + rtlLines.length * 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 30, 23);
  doc.text(`Rengasdengklok, ${todayDmy}`, 152, sigY, { align: 'center' });
  doc.text(signatories.jabatanMengetahui || 'Mengetahui,', 50, sigY + 5, { align: 'center' });
  doc.text(signatories.jabatanPembuat || 'Pembuat Laporan,', 152, sigY + 5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(signatories.namaMengetahui || '(........................................)', 50, sigY + 22, { align: 'center' });
  doc.text(signatories.namaPembuat || '(........................................)', 152, sigY + 22, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  if (signatories.nipMengetahui) doc.text(`NIP. ${signatories.nipMengetahui}`, 50, sigY + 26, { align: 'center' });
  if (signatories.nipPembuat) doc.text(`NIP. ${signatories.nipPembuat}`, 152, sigY + 26, { align: 'center' });

  doc.save(`Laporan_Mutu_Rawat_Jalan_${safePdfFile(periodLabel)}.pdf`);
}

export async function exportRajalPptx11Slides(
  analytics: RajalAnalyticsResult,
  polis: RajalPoli[],
  logs: RajalSkpKendalaLog[],
  signatories: RajalReportSignatories,
  periodLabel: string
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'RSUD Rengasdengklok';
  pptx.subject = 'Laporan Eksekutif Instalasi Rawat Jalan';
  pptx.title = `Laporan Rawat Jalan ${periodLabel}`;

  const EMERALD = '064E3B';
  const GREEN = '15803D';
  const LIGHT_BG = 'F6FAF7';
  const TEXT = '0F1E17';
  const MUTED = '475569';
  const BORDER = 'DCE5DF';

  const selectedPoliObj =
    analytics.selectedPoli === 'ALL'
      ? null
      : polis.find((p) => p.kodePoli === analytics.selectedPoli);
  const scopeLabel = selectedPoliObj
    ? selectedPoliObj.namaPoli
    : '9 Poliklinik & Admission Rawat Jalan';

  const addHeader = (slide: PptxGenJS.Slide, num: number, title: string, subtitle?: string) => {
    slide.background = { color: LIGHT_BG };
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.72, fill: { color: EMERALD } });
    slide.addText(title, {
      x: 0.45,
      y: 0.14,
      w: 7.9,
      h: 0.42,
      fontSize: 18,
      bold: true,
      color: 'FFFFFF',
      fontFace: 'Arial',
    });
    slide.addText(`${num} / 11`, {
      x: 8.6,
      y: 0.2,
      w: 0.95,
      h: 0.3,
      fontSize: 10,
      bold: true,
      color: 'A7F3D0',
      align: 'right',
      fontFace: 'Arial',
    });
    if (subtitle) {
      slide.addText(subtitle, {
        x: 0.45,
        y: 0.84,
        w: 9.1,
        h: 0.28,
        fontSize: 10,
        color: MUTED,
        fontFace: 'Arial',
      });
    }
    slide.addText(`RSUD Rengasdengklok · Laporan Agregat Zero-PII · ${periodLabel}`, {
      x: 0.45,
      y: 5.28,
      w: 9.1,
      h: 0.25,
      fontSize: 8,
      color: MUTED,
      fontFace: 'Arial',
    });
  };

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: EMERALD };
  s1.addShape(pptx.ShapeType.rect, { x: 0, y: 4.95, w: 10, h: 0.68, fill: { color: GREEN } });
  s1.addText('PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN', {
    x: 0.7,
    y: 1.0,
    w: 8.6,
    h: 0.35,
    fontSize: 11,
    bold: true,
    color: 'A7F3D0',
    fontFace: 'Arial',
  });
  s1.addText('Laporan Eksekutif\nInstalasi Rawat Jalan', {
    x: 0.7,
    y: 1.5,
    w: 8.6,
    h: 1.7,
    fontSize: 36,
    bold: true,
    color: 'FFFFFF',
    fontFace: 'Arial',
  });
  s1.addText(`RSUD Rengasdengklok · ${scopeLabel}`, {
    x: 0.7,
    y: 3.35,
    w: 8.6,
    h: 0.4,
    fontSize: 16,
    color: 'ECFDF5',
    fontFace: 'Arial',
  });
  s1.addText(`Periode: ${periodLabel}   |   Selaras Pedoman PMKP 2025 & Zero-PII`, {
    x: 0.7,
    y: 5.12,
    w: 8.6,
    h: 0.3,
    fontSize: 11,
    bold: true,
    color: 'FFFFFF',
    fontFace: 'Arial',
  });

  // Slide 2: Ringkasan Eksekutif & 4 KPI Utama
  const s2 = pptx.addSlide();
  addHeader(s2, 2, 'Ringkasan Eksekutif & 4 KPI Utama', `Cakupan: ${scopeLabel} · Periode ${periodLabel}`);
  const kpiCards = [
    { label: 'Total Kunjungan', val: String(analytics.kpi.totalKunjungan), sub: `Baru ${analytics.kpi.pasienBaru} · Lama ${analytics.kpi.pasienLama}` },
    { label: 'WTRJ ≤60 mnt (INM-05)', val: fmtPct(analytics.kpi.wtrjPercent), sub: `${analytics.kpi.wtrjNum}/${analytics.kpi.wtrjDen} · Target ≥80%` },
    { label: 'Jam Buka Tepat Waktu', val: fmtPct(analytics.kpi.jamBukaPercent), sub: `${analytics.kpi.jamBukaNum}/${analytics.kpi.jamBukaDen} hari · Target 100%` },
    { label: 'Identifikasi Pasien INM', val: fmtPct(analytics.kpi.idPercent), sub: `${analytics.kpi.idNum}/${analytics.kpi.idDen} · Target sampel ${analytics.kpi.idSampleTarget}` },
  ];
  kpiCards.forEach((c, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 0.55 + col * 4.55;
    const y = 1.45 + row * 1.75;
    s2.addShape(pptx.ShapeType.roundRect, { x, y, w: 4.35, h: 1.45, fill: { color: 'FFFFFF' }, line: { color: BORDER, width: 1 } });
    s2.addText(c.label, { x: x + 0.25, y: y + 0.2, w: 3.85, h: 0.3, fontSize: 11, bold: true, color: MUTED, fontFace: 'Arial' });
    s2.addText(c.val, { x: x + 0.25, y: y + 0.52, w: 3.85, h: 0.5, fontSize: 28, bold: true, color: EMERALD, fontFace: 'Arial' });
    s2.addText(c.sub, { x: x + 0.25, y: y + 1.05, w: 3.85, h: 0.28, fontSize: 10, color: GREEN, fontFace: 'Arial' });
  });

  // Slide 3: Tren Kunjungan Baru vs Lama (12 Bulan)
  const s3 = pptx.addSlide();
  addHeader(s3, 3, 'Tren Kunjungan Pasien Baru vs Lama (12 Bulan)', `Tahun ${analytics.year}`);
  s3.addChart(
    pptx.ChartType.bar,
    [
      { name: 'Pasien Baru', labels: analytics.monthlyMatrix.map((m) => m.label), values: analytics.monthlyMatrix.map((m) => m.pasienBaru) },
      { name: 'Pasien Lama', labels: analytics.monthlyMatrix.map((m) => m.label), values: analytics.monthlyMatrix.map((m) => m.pasienLama) },
    ],
    {
      x: 0.5,
      y: 1.25,
      w: 9.0,
      h: 3.7,
      barGrouping: 'stacked',
      chartColors: [GREEN, '6EE7B7'],
      showLegend: true,
      legendPos: 'b',
      showValue: false,
    }
  );

  // Slide 4: WTRJ & Penyebab Tunggu Lama
  const s4 = pptx.addSlide();
  addHeader(s4, 4, 'Capaian Waktu Tunggu Rawat Jalan (INM-05)', 'Target Kemenkes & PMKP 2025: ≥80% dilayani ≤60 menit');
  s4.addChart(
    pptx.ChartType.line,
    [
      {
        name: 'WTRJ ≤60 mnt (%)',
        labels: analytics.monthlyMatrix.map((m) => m.label),
        values: analytics.monthlyMatrix.map((m) => m.wtrjPercent ?? 0),
      },
    ],
    {
      x: 0.5,
      y: 1.25,
      w: 5.7,
      h: 3.65,
      chartColors: [GREEN],
      showLegend: true,
      legendPos: 'b',
      valAxisMaxVal: 100,
    }
  );
  s4.addTable(
    [
      [
        { text: 'Penyebab Tunggu >60 mnt', options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD } } },
        { text: 'Kasus', options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD }, align: 'right' as const } },
      ],
      ...(analytics.penyebabLamaBreakdown.length > 0
        ? analytics.penyebabLamaBreakdown.slice(0, 6).map((b) => [
            { text: b.label, options: { fontSize: 9.5, color: TEXT } },
            { text: String(b.count), options: { fontSize: 9.5, color: TEXT, align: 'right' as const } },
          ])
        : [[{ text: 'Tidak ada keterlambatan tercatat', options: { fontSize: 9.5, color: MUTED } }, { text: '0', options: { align: 'right' as const, fontSize: 9.5 } }]]),
    ],
    { x: 6.4, y: 1.35, w: 3.15, fontSize: 9.5, border: { pt: 0.5, color: BORDER } }
  );

  // Slide 5: Kesesuaian Jam Buka Poliklinik
  const s5 = pptx.addSlide();
  addHeader(s5, 5, 'Kesesuaian Jam Buka Poliklinik (IMU-RJ-02)', 'Standar RSUD: Mulai pelayanan tepat pukul 07:30 / 08:00 WIB (Target 100%)');
  s5.addTable(
    [
      ['Poliklinik', 'Jam Buka %', 'Rata WTRJ', 'Kunjungan'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD }, fontSize: 10 } })),
      ...analytics.poliComparison.map((p) => [
        { text: p.namaPoli, options: { fontSize: 9.5, color: TEXT } },
        { text: fmtPct(p.jamBukaPercent), options: { fontSize: 9.5, color: TEXT, align: 'center' as const } },
        { text: fmtMin(p.avgWtrj), options: { fontSize: 9.5, color: TEXT, align: 'center' as const } },
        { text: String(p.kunjungan), options: { fontSize: 9.5, color: TEXT, align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.28, w: 9.0, border: { pt: 0.5, color: BORDER } }
  );

  // Slide 6: Survey INM Identifikasi Pasien
  const s6 = pptx.addSlide();
  addHeader(s6, 6, 'Survey INM Identifikasi Pasien (INM-03)', `Capaian: ${fmtPct(analytics.kpi.idPercent)} · Target Sampel INM: ${analytics.kpi.idSampleTarget} (Slovin: ${analytics.kpi.idSampleTargetSlovin})`);
  s6.addTable(
    [
      ['Profesi Petugas', 'Patuh', 'Total', '%'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD }, fontSize: 9.5 } })),
      ...(analytics.identifikasiByProfesi.length > 0
        ? analytics.identifikasiByProfesi.slice(0, 7).map((p) => [
            { text: p.profesi, options: { fontSize: 9 } },
            { text: String(p.patuh), options: { fontSize: 9, align: 'center' as const } },
            { text: String(p.total), options: { fontSize: 9, align: 'center' as const } },
            { text: `${p.percent.toFixed(1)}%`, options: { fontSize: 9, align: 'right' as const } },
          ])
        : [[
            { text: 'Belum ada observasi', options: { fontSize: 9 } },
            { text: '-', options: { fontSize: 9, align: 'center' as const } },
            { text: '-', options: { fontSize: 9, align: 'center' as const } },
            { text: '-', options: { fontSize: 9, align: 'right' as const } },
          ]]),
    ],
    { x: 0.45, y: 1.3, w: 4.35, border: { pt: 0.5, color: BORDER } }
  );
  s6.addTable(
    [
      ['Momen Identifikasi (6 Momen)', 'Patuh/Total', '%'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: GREEN }, fontSize: 9.5 } })),
      ...(analytics.identifikasiByMomen.length > 0
        ? analytics.identifikasiByMomen.slice(0, 6).map((m) => [
            { text: m.momen, options: { fontSize: 8.5 } },
            { text: `${m.patuh}/${m.total}`, options: { fontSize: 8.5, align: 'center' as const } },
            { text: `${m.percent.toFixed(1)}%`, options: { fontSize: 8.5, align: 'right' as const } },
          ])
        : [[
            { text: 'Belum ada observasi', options: { fontSize: 9 } },
            { text: '-', options: { fontSize: 9, align: 'center' as const } },
            { text: '-', options: { fontSize: 9, align: 'right' as const } },
          ]]),
    ],
    { x: 5.05, y: 1.3, w: 4.5, border: { pt: 0.5, color: BORDER } }
  );

  // Slide 7: Perbandingan Kinerja 9 Poliklinik
  const s7 = pptx.addSlide();
  addHeader(s7, 7, 'Perbandingan Kinerja 9 Poliklinik', 'Kunjungan, WTRJ, Jam Buka, RME 24 Jam, dan Asesmen Risiko Jatuh');
  s7.addTable(
    [
      ['Poliklinik', 'Kunj.', 'WTRJ %', 'Jam Buka %', 'ID %', 'RME %', 'Jatuh %'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD }, fontSize: 9 } })),
      ...analytics.poliComparison.map((p) => [
        { text: p.namaPoli, options: { fontSize: 8.5 } },
        { text: String(p.kunjungan), options: { fontSize: 8.5, align: 'right' as const } },
        { text: fmtPct(p.wtrjPercent), options: { fontSize: 8.5, align: 'center' as const } },
        { text: fmtPct(p.jamBukaPercent), options: { fontSize: 8.5, align: 'center' as const } },
        { text: fmtPct(p.idPercent), options: { fontSize: 8.5, align: 'center' as const } },
        { text: fmtPct(p.rmePercent), options: { fontSize: 8.5, align: 'center' as const } },
        { text: fmtPct(p.jatuhPercent), options: { fontSize: 8.5, align: 'center' as const } },
      ]),
    ],
    { x: 0.45, y: 1.3, w: 9.1, border: { pt: 0.5, color: BORDER } }
  );

  // Slide 8: Top 10 Diagnosa ICD-10 & Jaminan
  const s8 = pptx.addSlide();
  addHeader(s8, 8, '10 Besar Diagnosa (ICD-10) & Jaminan', 'Distribusi morbiditas rawat jalan dan komposisi penjamin');
  s8.addTable(
    [
      ['ICD-10', 'Diagnosa', 'Jml'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD }, fontSize: 9 } })),
      ...(analytics.topDiagnosa.length > 0
        ? analytics.topDiagnosa.slice(0, 10).map((d) => [
            { text: d.icd10, options: { fontSize: 8.5, bold: true } },
            { text: d.diagnosa, options: { fontSize: 8.5 } },
            { text: String(d.count), options: { fontSize: 8.5, align: 'right' as const } },
          ])
        : [[
            { text: '-', options: { fontSize: 9 } },
            { text: 'Belum ada diagnosa', options: { fontSize: 9 } },
            { text: '0', options: { fontSize: 9, align: 'right' as const } },
          ]]),
    ],
    { x: 0.45, y: 1.25, w: 5.7, border: { pt: 0.5, color: BORDER } }
  );
  s8.addTable(
    [
      ['Jenis Jaminan', 'Jml'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: GREEN }, fontSize: 9 } })),
      ...(analytics.jaminanBreakdown.length > 0
        ? analytics.jaminanBreakdown.slice(0, 8).map((j) => [
            { text: j.label, options: { fontSize: 9 } },
            { text: String(j.count), options: { fontSize: 9, align: 'right' as const } },
          ])
        : [[
            { text: '-', options: { fontSize: 9 } },
            { text: '0', options: { fontSize: 9, align: 'right' as const } },
          ]]),
    ],
    { x: 6.4, y: 1.25, w: 3.15, border: { pt: 0.5, color: BORDER } }
  );

  // Slide 9: Mutu Klinis
  const s9 = pptx.addSlide();
  addHeader(s9, 9, 'Mutu Klinis: RME 24 Jam, Risiko Jatuh & Penunjang', 'Ringkasan kelengkapan dokumentasi dan disposisi pasien');
  const clin = [
    ['Kelengkapan RME 24 Jam', fmtPct(analytics.clinicalStrip.rmeLengkapPercent), `${analytics.clinicalStrip.rmeNum}/${analytics.clinicalStrip.rmeDen}`],
    ['Asesmen Risiko Jatuh', fmtPct(analytics.clinicalStrip.risikoJatuhPercent), `${analytics.clinicalStrip.jatuhNum}/${analytics.clinicalStrip.jatuhDen}`],
    ['Order Penunjang (Lab/Rad/Farm)', `${analytics.clinicalStrip.penunjangOrderCount}`, fmtPct(analytics.clinicalStrip.penunjangPercent)],
    ['Rujuk Rawat Inap (SPRI)', `${analytics.clinicalStrip.rujukInapCount}`, 'kunjungan'],
    ['Rujuk Balik (PRB)', `${analytics.clinicalStrip.rujukBalikCount}`, 'kunjungan'],
    ['Kunjungan Batal', `${analytics.clinicalStrip.batalCount}`, 'kunjungan'],
  ];
  clin.forEach((c, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * 3.1;
    const y = 1.45 + row * 1.7;
    s9.addShape(pptx.ShapeType.roundRect, { x, y, w: 2.9, h: 1.4, fill: { color: 'FFFFFF' }, line: { color: BORDER, width: 1 } });
    s9.addText(c[0], { x: x + 0.18, y: y + 0.18, w: 2.54, h: 0.35, fontSize: 10, bold: true, color: MUTED, fontFace: 'Arial' });
    s9.addText(c[1], { x: x + 0.18, y: y + 0.62, w: 2.54, h: 0.42, fontSize: 24, bold: true, color: EMERALD, fontFace: 'Arial' });
    s9.addText(c[2], { x: x + 0.18, y: y + 1.05, w: 2.54, h: 0.25, fontSize: 9.5, color: GREEN, fontFace: 'Arial' });
  });

  // Slide 10: Kepatuhan Sensus & 6 SKP
  const s10 = pptx.addSlide();
  addHeader(s10, 10, 'Kepatuhan Sensus Harian & 6 Sasaran SKP', `Rata-rata Indeks IKM: ${analytics.ikmAvg === null ? '-' : analytics.ikmAvg.toFixed(2)}`);
  s10.addTable(
    [
      ['Kode', 'Sasaran Keselamatan Pasien', 'Capaian', 'Log'].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: EMERALD }, fontSize: 9.5 } })),
      ...analytics.skpSummary.map((s) => [
        { text: s.subKategori, options: { fontSize: 9, bold: true } },
        { text: s.label, options: { fontSize: 9 } },
        { text: fmtPct(s.percent), options: { fontSize: 9, align: 'center' as const } },
        { text: String(s.count), options: { fontSize: 9, align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.32, w: 9.0, border: { pt: 0.5, color: BORDER } }
  );

  // Slide 11: Kendala, RTL / PDSA & Tanda Tangan
  const s11 = pptx.addSlide();
  addHeader(s11, 11, 'Kendala Lapangan, RTL / PDSA & Pengesahan', 'Prioritas perbaikan berkelanjutan periode berikutnya');
  const openIssues = logs.filter((l) => l.kategori === 'KENDALA').slice(0, 4);
  s11.addShape(pptx.ShapeType.roundRect, { x: 0.5, y: 1.3, w: 9.0, h: 1.55, fill: { color: 'FFFFFF' }, line: { color: BORDER, width: 1 } });
  s11.addText('Rencana Tindak Lanjut (RTL) / PDSA:', { x: 0.72, y: 1.44, w: 8.5, h: 0.28, fontSize: 11, bold: true, color: EMERALD, fontFace: 'Arial' });
  s11.addText(
    signatories.rtlPdsa.trim() ||
      (openIssues.length > 0
        ? openIssues.map((l) => `• ${l.kodePoli}: ${l.judul} — ${l.rtlPdsa || 'Proses tindak lanjut'}`).join('\n')
        : 'Mempertahankan kepatuhan WTRJ ≥80%, jam buka poli 100%, serta verifikasi identifikasi pasien INM secara konsisten.'),
    { x: 0.72, y: 1.76, w: 8.55, h: 0.95, fontSize: 10, color: TEXT, fontFace: 'Arial', valign: 'top' }
  );

  s11.addText(`${signatories.jabatanMengetahui || 'Mengetahui,'}\n\n\n${signatories.namaMengetahui || '(............................)'}${signatories.nipMengetahui ? `\nNIP. ${signatories.nipMengetahui}` : ''}`, {
    x: 0.8,
    y: 3.35,
    w: 3.8,
    h: 1.5,
    fontSize: 10.5,
    align: 'center',
    color: TEXT,
    fontFace: 'Arial',
  });
  s11.addText(`${signatories.jabatanPembuat || 'Pembuat Laporan,'}\n\n\n${signatories.namaPembuat || '(............................)'}${signatories.nipPembuat ? `\nNIP. ${signatories.nipPembuat}` : ''}`, {
    x: 5.4,
    y: 3.35,
    w: 3.8,
    h: 1.5,
    fontSize: 10.5,
    align: 'center',
    color: TEXT,
    fontFace: 'Arial',
  });

  await pptx.writeFile({ fileName: `Presentasi_Rawat_Jalan_11_Slide_${safePdfFile(periodLabel)}.pptx` });
}

export function exportRajalVisitsCsv(visits: RajalVisit[], polis: RajalPoli[], label: string): void {
  const poliName = (kode: string) => polis.find((p) => p.kodePoli === kode)?.namaPoli ?? kode;
  const headers = [
    'ID',
    'Tanggal',
    'Sesi',
    'Poliklinik',
    'No. RM',
    'Nama Pasien',
    'JK',
    'Umur',
    'Jenis',
    'Cara Daftar',
    'Jaminan',
    'DPJP',
    'Jam Daftar',
    'Jam Dokter',
    'WTRJ (mnt)',
    'Status WTRJ',
    'Eksklusi',
    'ICD-10',
    'Diagnosa',
    'RME 24J',
    'Risiko Jatuh',
    'Status IKP',
    'Disposisi',
    'Status',
  ];
  const rows = visits.map((v) =>
    [
      v.id,
      v.tanggal,
      v.sesiPelayanan || 'Pagi',
      poliName(v.kodePoli),
      v.noRm,
      v.namaPasien,
      v.jk,
      v.umur,
      v.jenisPasien,
      v.caraDaftar,
      v.jaminan,
      v.dpjp,
      v.jamDaftar,
      v.jamDokter,
      v.wtrjMenit ?? '',
      v.statusWtrj,
      v.eksklusiWtrj ? 'Ya' : 'Tidak',
      v.icd10,
      v.diagnosa,
      v.rmeLengkap24j ? 'Ya' : 'Tidak',
      v.asesmenRisikoJatuh ? v.skriningRisikoJatuh : 'Belum',
      v.jenisInsiden || 'Tidak Cedera',
      v.disposisi,
      v.statusKunjungan,
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  const csv = ['\uFEFF' + headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Riwayat_Rawat_Jalan_${safePdfFile(label)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRajalSurveyInmCsv(
  surveys: RajalIdentifikasiSurvey[],
  polis: RajalPoli[],
  label: string
): void {
  const poliName = (kode: string) => polis.find((p) => p.kodePoli === kode)?.namaPoli ?? kode;
  const headers = [
    'ID Observasi',
    'Tanggal',
    'Poliklinik / Unit',
    'Profesi',
    'Nama Petugas',
    'Momen Identifikasi',
    'No. RM',
    'Tanya Nama',
    'Tanya Tgl Lahir',
    'Verbal',
    'Visual',
    'Status Kepatuhan',
    'Observer',
    'Catatan',
  ];
  const rows = surveys.map((s) =>
    [
      s.id,
      s.tanggal,
      poliName(s.kodePoli),
      s.profesi,
      s.namaPetugas,
      s.momen,
      s.noRm,
      s.tanyaNama,
      s.tanyaTglLahir,
      s.verbal,
      s.visual,
      s.patuh ? 'PATUH' : 'TIDAK PATUH',
      s.observer,
      s.catatan,
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  const csv = ['\uFEFF' + headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Survey_INM_Identifikasi_Rajal_${safePdfFile(label)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRajalSurveyInmPdf(
  analytics: RajalAnalyticsResult,
  surveys: RajalIdentifikasiSurvey[],
  polis: RajalPoli[],
  periodLabel: string,
  sampleInfo: { metodeLabel: string; populasiN: number; targetSampel: number },
  observerName: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const poliName = (kode: string) =>
    (polis.find((p) => p.kodePoli === kode)?.namaPoli ?? kode).replace('Poliklinik ', '');
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));

  const idPct = analytics.kpi.idPercent;
  const statusLabel = idPct === null ? 'TDD' : idPct >= 100 ? 'TERCAPAI' : 'EVALUASI';
  const gagal = analytics.identifikasiKomponenGagal;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(21, 128, 61);
  doc.text('PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN', 105, 12, { align: 'center' });
  doc.setFontSize(13.5);
  doc.setTextColor(15, 30, 23);
  doc.text('RSUD RENGASDENGKLOK', 105, 18, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Formulir Laporan INM-03 — Kepatuhan Identifikasi Pasien Instalasi Rawat Jalan (Zero-PII)',
    105,
    23,
    { align: 'center' }
  );
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(0.7);
  doc.line(14, 26, 196, 26);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 30, 23);
  doc.text(`DATA LAPORAN INM — PERIODE: ${periodLabel}`, 14, 32.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Metode Sampel: ${sampleInfo.metodeLabel}  |  Populasi N: ${sampleInfo.populasiN}  |  Target Sampel: ${sampleInfo.targetSampel}  |  Dicetak: ${printedAt}`,
    14,
    37
  );

  // Official 5-row summary table
  autoTable(doc, {
    startY: 40,
    head: [['Komponen Indikator INM-03 / IMPRS-01', 'Nilai']],
    body: [
      ['1. Numerator (Jumlah observasi patuh 4 kriteria)', String(analytics.kpi.idNum)],
      ['2. Denominator (Total observasi identifikasi pasien)', String(analytics.kpi.idDen)],
      ['3. Capaian Mutu (%)', idPct === null ? 'TDD' : `${idPct.toFixed(1)}%`],
      ['4. Standar Target Capaian Mutu (%)', '100%'],
      ['5. Status Capaian', statusLabel],
    ],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 8.2, cellPadding: 2.3 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold', cellWidth: 45 } },
  });

  const yAfter5 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 76;
  autoTable(doc, {
    startY: yAfter5 + 4,
    head: [['Analisis Komponen Tidak Patuh', 'Jumlah Gagal']],
    body: [
      ['Tidak Menanyakan Nama Lengkap', String(gagal.tanyaNama)],
      ['Tidak Menanyakan Tanggal Lahir', String(gagal.tanyaTglLahir)],
      ['Tidak Melakukan Verifikasi Verbal', String(gagal.verbal)],
      ['Tidak Melakukan Verifikasi Visual', String(gagal.visual)],
      ['Total Observasi Tidak Patuh', String(gagal.totalTidakPatuh)],
    ],
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.8, cellPadding: 2 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold', cellWidth: 35 } },
  });

  const yAfterFail = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 112;
  autoTable(doc, {
    startY: yAfterFail + 4,
    head: [['Unit / Poliklinik', 'Patuh', 'Total', '%'], ],
    body:
      analytics.identifikasiByUnit.length > 0
        ? analytics.identifikasiByUnit.map((u) => [u.namaPoli, String(u.patuh), String(u.total), `${u.percent.toFixed(1)}%`])
        : [['Belum ada data observasi pada periode ini', '0', '0', '-']],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.4, cellPadding: 1.8 },
  });

  const yAfterUnit = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;
  autoTable(doc, {
    startY: yAfterUnit + 4,
    head: [['Tgl', 'Unit', 'Profesi', 'Momen', 'Nama', 'Tgl Lhr', 'Verb', 'Vis', 'Hasil']],
    body:
      surveys.length > 0
        ? surveys.slice(0, 40).map((s) => [
            formatDmy(s.tanggal),
            poliName(s.kodePoli),
            s.profesi,
            s.momen.length > 26 ? `${s.momen.slice(0, 26)}…` : s.momen,
            s.tanyaNama,
            s.tanyaTglLahir,
            s.verbal,
            s.visual,
            s.patuh ? 'PATUH' : 'TIDAK',
          ])
        : [['-', '-', '-', 'Belum ada log observasi', '-', '-', '-', '-', '-']],
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 6.7, cellPadding: 1.4 },
  });

  const yEnd = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
  const sigY = yEnd > 245 ? (doc.addPage(), 25) : yEnd + 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(15, 30, 23);
  doc.text(`Rengasdengklok, ${todayDmy}`, 142, sigY);
  doc.text('Surveyor / Koordinator Mutu Rajal', 142, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(observerName || '____________________________', 142, sigY + 21);

  doc.save(`Form_PMKP_INM_Identifikasi_Rajal_${safePdfFile(periodLabel)}.pdf`);
}

