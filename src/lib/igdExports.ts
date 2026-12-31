import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type { IgdBed, IgdDisposition, IgdPatient, IgdTriageLevel, IgdZoneCode } from '../shared/types';
import {
  computeIgdAnalytics,
  computeIgdSummaryKpis,
  formatIgdDispositionLabel,
  IGD_TRIAGE_LEVELS,
  IGD_ZONES,
} from '../shared/igd';
import {
  addOfficialPptxContentHeader,
  addOfficialPptxCoverLogos,
  addOfficialPptxFooter,
  drawOfficialRsudKopPdf,
  drawOfficialSignaturePdf,
  getOfficialLogosDataUrls,
  RSUD_KOP_TEXT,
  type OfficialSignatoryPair,
} from './officialLetterhead';

export interface IgdReportDataset {
  totalPatients: number;
  activeCount: number;
  completedCount: number;
  totalBeds: number;
  freeBeds: number;
  borPercent: number;
  avgDoorToTriage: number;
  avgDoorToDoctor: number;
  complianceRate: number;
  compliantCount: number;
  losOver6h: number;
  los4to6h: number;
  boardingCount: number;
  avgBoardingMin: number;
  triageRows: Array<{
    level: IgdTriageLevel;
    label: string;
    total: number;
    active: number;
    pct: number;
  }>;
  zoneRows: Array<{
    key: IgdZoneCode;
    label: string;
    total: number;
    active: number;
    bedCount: number;
  }>;
  dispositionRows: Array<{
    key: IgdDisposition;
    label: string;
    count: number;
    pct: number;
  }>;
  bottleneckRows: Array<{ reason: string; count: number }>;
  wardStats: Array<{ key: string; label: string; count: number; avgMin: number }>;
  supportSummary: Array<{
    label: string;
    ordered: number;
    inProgress: number;
    completed: number;
  }>;
  topDiagnoses: Array<{ kode: string; diagnosa: string; count: number }>;
}

const TRIAGE_LABELS: Record<IgdTriageLevel, string> = {
  MERAH: 'Merah (Resusitasi / Gawat Darurat)',
  KUNING: 'Kuning (Urgent / Observasi)',
  HIJAU: 'Hijau (Non-Urgent / Ringan)',
  HITAM: 'Hitam (DOA / Meninggal)',
};

const DISPOSITION_ORDER: IgdDisposition[] = [
  'PENDING',
  'RAWAT_INAP',
  'PULANG',
  'RUJUK',
  'MENINGGAL',
];

export function computeIgdReportDataset(
  patients: IgdPatient[],
  beds: IgdBed[],
  nowMs = Date.now()
): IgdReportDataset {
  const totalBeds = beds.length || 19;
  const kpis = computeIgdSummaryKpis(patients, totalBeds, nowMs);
  const analytics = computeIgdAnalytics(patients, nowMs);
  const totalPatients = patients.length;
  const completedCount = patients.filter((p) => p.flowStage === 'COMPLETED').length;

  const triageRows = IGD_TRIAGE_LEVELS.map((level) => {
    const matched = patients.filter((p) => p.triage === level);
    const active = matched.filter((p) => p.flowStage !== 'COMPLETED').length;
    return {
      level,
      label: TRIAGE_LABELS[level],
      total: matched.length,
      active,
      pct: totalPatients > 0 ? Math.round((matched.length / totalPatients) * 100) : 0,
    };
  });

  const zoneRows = IGD_ZONES.map((z) => {
    const matched = patients.filter((p) => p.zone === z.key);
    const active = matched.filter((p) => p.flowStage !== 'COMPLETED').length;
    const bedCount = beds.filter((b) => b.zone === z.key).length;
    return {
      key: z.key,
      label: z.zoneLabel,
      total: matched.length,
      active,
      bedCount,
    };
  });

  const dispositionRows = DISPOSITION_ORDER.map((disp) => {
    const count = patients.filter((p) => p.disposition === disp).length;
    return {
      key: disp,
      label: formatIgdDispositionLabel(disp),
      count,
      pct: totalPatients > 0 ? Math.round((count / totalPatients) * 100) : 0,
    };
  });

  const bottleneckRows = [...analytics.bottleneckRows].sort((a, b) => b.count - a.count);

  const supportDefs: Array<{
    key: 'lab' | 'radiology' | 'pharmacy' | 'specialistConsult';
    label: string;
  }> = [
    { key: 'lab', label: 'Laboratorium' },
    { key: 'radiology', label: 'Radiologi' },
    { key: 'pharmacy', label: 'Farmasi' },
    { key: 'specialistConsult', label: 'Konsul DPJP' },
  ];

  const supportSummary = supportDefs.map(({ key, label }) => {
    let ordered = 0;
    let inProgress = 0;
    let completed = 0;
    for (const p of patients) {
      const st = p.supportServices?.[key]?.status;
      if (st === 'ORDERED') ordered += 1;
      else if (st === 'IN_PROGRESS') inProgress += 1;
      else if (st === 'COMPLETED') completed += 1;
    }
    return { label, ordered, inProgress, completed };
  });

  const diagMap = new Map<string, { kode: string; diagnosa: string; count: number }>();
  for (const p of patients) {
    const kode = (p.kodeIcd10 || '').trim().toUpperCase() || '-';
    const diag = (p.workingDiagnosis || p.chiefComplaint || 'Belum Tercatat').trim();
    const key = `${kode}|${diag.toLowerCase()}`;
    const existing = diagMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      diagMap.set(key, { kode, diagnosa: diag, count: 1 });
    }
  }
  const topDiagnoses = Array.from(diagMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    totalPatients,
    activeCount: kpis.activeCount,
    completedCount,
    totalBeds: kpis.totalBeds,
    freeBeds: kpis.freeBeds,
    borPercent: kpis.borPercent,
    avgDoorToTriage: analytics.avgDoorToTriage,
    avgDoorToDoctor: analytics.avgDoorToDoctor,
    complianceRate: analytics.complianceRate,
    compliantCount: analytics.compliantCount,
    losOver6h: kpis.losOver6h,
    los4to6h: kpis.los4to6h,
    boardingCount: kpis.boardingCount,
    avgBoardingMin: analytics.avgBoardingMin,
    triageRows,
    zoneRows,
    dispositionRows,
    bottleneckRows,
    wardStats: analytics.wardStats,
    supportSummary,
    topDiagnoses,
  };
}

export function buildIgdDefaultAnalysis(
  ds: IgdReportDataset,
  periodLabel: string
): string {
  const lines: string[] = [];
  lines.push(
    `Total kunjungan IGD pada periode ${periodLabel} tercatat ${ds.totalPatients} pasien (${ds.activeCount} aktif, ${ds.completedCount} selesai/keluar) dengan okupansi bed ${ds.borPercent}% (${ds.freeBeds} bed siap dari ${ds.totalBeds} bed).`
  );
  const triageOk = ds.avgDoorToTriage <= 5;
  const docOk = ds.avgDoorToDoctor <= 5;
  lines.push(
    `Rata-rata waktu Door-to-Triage ${ds.avgDoorToTriage.toFixed(1)} menit (${triageOk ? 'memenuhi' : 'melewati'} standar ≤ 5 menit) dan Respon Dokter ${ds.avgDoorToDoctor.toFixed(1)} menit (${docOk ? 'memenuhi' : 'perlu percepatan terhadap'} SPM ≤ 5 menit).`
  );
  lines.push(
    `Tingkat kepatuhan LOS ≤ 6 jam mencapai ${ds.complianceRate}% (${ds.compliantCount}/${ds.totalPatients} pasien), dengan ${ds.losOver6h} pasien aktif melewati 6 jam dan ${ds.los4to6h} pasien berada pada zona waspada 4–6 jam.`
  );
  const topBottleneck = ds.bottleneckRows.find((b) => b.count > 0);
  if (topBottleneck) {
    lines.push(
      `Hambatan alur (bottleneck) dominan adalah "${topBottleneck.reason}" (${topBottleneck.count} kasus) dengan rata-rata waktu boarding rawat inap ${ds.avgBoardingMin} menit; disarankan eskalasi koordinasi bed management dan percepatan verifikasi DPJP/penunjang.`
    );
  } else {
    lines.push(
      `Rata-rata waktu boarding rawat inap tercatat ${ds.avgBoardingMin} menit tanpa hambatan bottleneck kritis dominan; pertahankan koordinasi transfer ruang inap dan pemantauan 4 pilar penunjang.`
    );
  }
  return lines.join('\n');
}

export interface IgdExportOptions {
  dataset: IgdReportDataset;
  periodLabel: string;
  todayDmy: string;
  printedAt: string;
  analisisLines: string[];
  signatories: OfficialSignatoryPair;
}

export async function exportIgdPdfA4(opts: IgdExportOptions): Promise<void> {
  const { dataset: ds, periodLabel, todayDmy, printedAt, analisisLines, signatories } = opts;
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  let y = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: 'LAPORAN KINERJA & MUTU PELAYANAN GAWAT DARURAT',
    unitName: 'INSTALASI GAWAT DARURAT (IGD UMUM)',
    periodLabel,
    printedAt,
    extraMeta: RSUD_KOP_TEXT.pdpNote,
  });

  // 1. Ringkasan KPI & SPM IGD
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('1. RINGKASAN KINERJA & STANDAR PELAYANAN MINIMAL (SPM) IGD', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.2 },
    head: [['Indikator Layanan & Mutu IGD', 'Capaian', 'Target / Acuan', 'Keterangan']],
    body: [
      ['Total Kunjungan Tercatat', `${ds.totalPatients} pasien`, 'Agregat Periode', `Aktif: ${ds.activeCount} · Selesai: ${ds.completedCount}`],
      ['Okupansi Bed IGD (BOR)', `${ds.borPercent}%`, 'Kapasitas 19 Bed', `${ds.freeBeds} bed siap dari ${ds.totalBeds} total bed`],
      ['Door-to-Triage (Rata-rata)', `${ds.avgDoorToTriage.toFixed(1)} menit`, '≤ 5 menit', ds.avgDoorToTriage <= 5 ? 'Memenuhi Target' : 'Perlu Evaluasi'],
      ['Respon Dokter IGD (Rata-rata)', `${ds.avgDoorToDoctor.toFixed(1)} menit`, '≤ 5 menit (SPM)', ds.avgDoorToDoctor <= 5 ? 'Memenuhi SPM' : 'Melewati SPM'],
      ['Kepatuhan LOS IGD ≤ 6 Jam', `${ds.complianceRate}%`, '≥ 85%', `${ds.compliantCount}/${ds.totalPatients} pasien (LOS > 6j aktif: ${ds.losOver6h})`],
      ['Boarding Rawat Inap', `${ds.boardingCount} pasien`, 'Rata-rata ≤ 120 mnt', `Rata-rata tunggu: ${ds.avgBoardingMin} menit`],
    ],
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 32) + 6;

  // 2. Distribusi Triase & 6 Zona IGD
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('2. DISTRIBUSI TRIASE & BEBAN 6 ZONA PELAYANAN IGD', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Kategori Triase', 'Total Pasien', 'Pasien Aktif', 'Proporsi (%)']],
    body: ds.triageRows.map((t) => [t.label, `${t.total}`, `${t.active}`, `${t.pct}%`]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Zona Layanan IGD', 'Kapasitas Bed', 'Total Pasien', 'Sedang Aktif']],
    body: ds.zoneRows.map((z) => [z.label, `${z.bedCount}`, `${z.total}`, `${z.active}`]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 30) + 6;

  if (y > 235) {
    doc.addPage();
    y = 18;
  }

  // 3. Disposisi, Boarding & Bottleneck
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('3. DISTRIBUSI DISPOSISI, BOARDING RUANG TUJUAN & HAMBATAN ALUR', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Disposisi Akhir', 'Jumlah Pasien', 'Proporsi (%)']],
    body: ds.dispositionRows.map((d) => [d.label, `${d.count}`, `${d.pct}%`]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [180, 83, 9], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Ruang Tujuan Boarding Rawat Inap', 'Jumlah Kasus', 'Rata-rata Tunggu (Menit)']],
    body: ds.wardStats.map((w) => [w.label, `${w.count}`, `${w.avgMin} mnt`]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Penyebab Hambatan (Bottleneck)', 'Jumlah Kejadian']],
    body: ds.bottleneckRows.map((b) => [b.reason, `${b.count}`]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 6;

  if (y > 235) {
    doc.addPage();
    y = 18;
  }

  // 4. Top 10 Diagnosa ICD-10 (Agregat)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('4. TOP 10 DIAGNOSA KERJA / ICD-10 (DATA AGREGAT)', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['No', 'Kode ICD-10', 'Diagnosa Kerja / Keluhan Utama', 'Jumlah Kasus']],
    body:
      ds.topDiagnoses.length > 0
        ? ds.topDiagnoses.map((d, idx) => [`${idx + 1}`, d.kode, d.diagnosa, `${d.count}`])
        : [['-', '-', 'Belum ada data diagnosa pada periode ini', '0']],
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 6;

  if (y > 225) {
    doc.addPage();
    y = 18;
  }

  // 5. Analisis Mutu & Rekomendasi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('5. ANALISIS MUTU & REKOMENDASI TINDAK LANJUT', 14, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const bullets = analisisLines.length > 0 ? analisisLines : ['Belum ada catatan analisis.'];
  for (const line of bullets) {
    const wrapped = doc.splitTextToSize(`• ${line}`, 180) as string[];
    if (y + wrapped.length * 4.5 > 270) {
      doc.addPage();
      y = 18;
    }
    doc.text(wrapped, 15, y);
    y += wrapped.length * 4.3 + 1.2;
  }

  drawOfficialSignaturePdf(doc, y, signatories, todayDmy);

  const safePeriod = periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Laporan_Resmi_IGD_${safePeriod}.pdf`);
}

export async function exportIgdPptx8Slides(opts: IgdExportOptions): Promise<void> {
  const { dataset: ds, periodLabel, todayDmy, analisisLines, signatories } = opts;
  const logos = await getOfficialLogosDataUrls();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'RSUD Rengasdengklok';
  pptx.subject = `Laporan IGD Umum - ${periodLabel}`;
  pptx.title = `Laporan Kinerja IGD Umum - ${periodLabel}`;

  const totalSlides = 8;
  const unitName = 'Instalasi Gawat Darurat (IGD Umum)';

  // SLIDE 1: COVER
  const s1 = pptx.addSlide();
  s1.background = { color: '064E3B' };
  addOfficialPptxCoverLogos(s1, logos);
  s1.addText(`${RSUD_KOP_TEXT.pemerintah} · ${RSUD_KOP_TEXT.dinas}`, {
    x: 1.7,
    y: 0.48,
    w: 6.6,
    h: 0.3,
    fontSize: 10,
    bold: true,
    color: 'A7F3D0',
    align: 'center',
  });
  s1.addText(RSUD_KOP_TEXT.rumahSakit, {
    x: 1.7,
    y: 0.78,
    w: 6.6,
    h: 0.38,
    fontSize: 13.5,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
  });
  s1.addText('LAPORAN KINERJA & MUTU\nINSTALASI GAWAT DARURAT (IGD UMUM)', {
    x: 0.7,
    y: 1.85,
    w: 8.6,
    h: 1.3,
    fontSize: 24,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
  });
  s1.addText(`Periode Laporan: ${periodLabel} · Tanggal Cetak: ${todayDmy}`, {
    x: 0.8,
    y: 3.35,
    w: 8.4,
    h: 0.4,
    fontSize: 12,
    color: 'D1FAE5',
    align: 'center',
  });
  s1.addText(`${RSUD_KOP_TEXT.alamat} · ${RSUD_KOP_TEXT.pdpNote}`, {
    x: 0.6,
    y: 5.05,
    w: 8.8,
    h: 0.3,
    fontSize: 8.5,
    color: 'A7F3D0',
    align: 'center',
  });

  // SLIDE 2: RINGKASAN EKSEKUTIF & KPI SPM
  const s2 = pptx.addSlide();
  addOfficialPptxContentHeader(s2, logos, 'Ringkasan Eksekutif & KPI SPM IGD', `${unitName} · ${periodLabel}`);
  const kpiCards = [
    { label: 'Total Kunjungan', val: `${ds.totalPatients}`, sub: `Aktif ${ds.activeCount} · Selesai ${ds.completedCount}`, color: '064E3B' },
    { label: 'Okupansi Bed (BOR)', val: `${ds.borPercent}%`, sub: `${ds.freeBeds} kosong / ${ds.totalBeds} bed`, color: '15803D' },
    { label: 'Respon Dokter (SPM)', val: `${ds.avgDoorToDoctor.toFixed(1)} mnt`, sub: 'Target ≤ 5 menit', color: ds.avgDoorToDoctor <= 5 ? '047857' : 'B45309' },
    { label: 'Kepatuhan LOS ≤ 6 Jam', val: `${ds.complianceRate}%`, sub: `${ds.compliantCount}/${ds.totalPatients} pasien patuh`, color: ds.complianceRate >= 85 ? '047857' : 'B91C1C' },
    { label: 'Door-to-Triage', val: `${ds.avgDoorToTriage.toFixed(1)} mnt`, sub: 'Target ≤ 5 menit', color: '0F766E' },
    { label: 'Antre Boarding', val: `${ds.boardingCount} pasien`, sub: `Rata-rata ${ds.avgBoardingMin} menit`, color: 'B45309' },
  ];
  kpiCards.forEach((c, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.55 + col * 3.05;
    const y = 1.15 + row * 1.95;
    s2.addShape('roundRect', {
      x,
      y,
      w: 2.85,
      h: 1.65,
      fill: { color: 'F8FAFC' },
      line: { color: 'CBD5E1', pt: 0.75 },
      rectRadius: 0.1,
    });
    s2.addText(c.label.toUpperCase(), { x: x + 0.15, y: y + 0.15, w: 2.55, h: 0.3, fontSize: 8.5, bold: true, color: '64748B' });
    s2.addText(c.val, { x: x + 0.15, y: y + 0.5, w: 2.55, h: 0.55, fontSize: 22, bold: true, color: c.color });
    s2.addText(c.sub, { x: x + 0.15, y: y + 1.15, w: 2.55, h: 0.3, fontSize: 9, color: '475569' });
  });
  addOfficialPptxFooter(s2, unitName, periodLabel, 2, totalSlides);

  // SLIDE 3: DISTRIBUSI TRIASE & 6 ZONA
  const s3 = pptx.addSlide();
  addOfficialPptxContentHeader(s3, logos, 'Distribusi Triase & Beban 6 Zona IGD', `${unitName} · ${periodLabel}`);
  s3.addTable(
    [
      [
        { text: 'Triase', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Total', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Aktif', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: '%', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...ds.triageRows.map((t) => [
        { text: t.level, options: { bold: true } },
        { text: `${t.total}`, options: { align: 'right' as const } },
        { text: `${t.active}`, options: { align: 'right' as const } },
        { text: `${t.pct}%`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.15, w: 4.1, fontSize: 9.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  s3.addTable(
    [
      [
        { text: 'Zona IGD', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF' } },
        { text: 'Bed', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Total', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Aktif', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...ds.zoneRows.map((z) => [
        { text: z.label },
        { text: `${z.bedCount}`, options: { align: 'right' as const } },
        { text: `${z.total}`, options: { align: 'right' as const } },
        { text: `${z.active}`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 4.85, y: 1.15, w: 4.65, fontSize: 9, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s3, unitName, periodLabel, 3, totalSlides);

  // SLIDE 4: KEPATUHAN WAKTU RESPON & 4 PILAR PENUNJANG
  const s4 = pptx.addSlide();
  addOfficialPptxContentHeader(s4, logos, 'Kepatuhan Waktu Respon, LOS & 4 Pilar Penunjang', `${unitName} · ${periodLabel}`);
  s4.addTable(
    [
      [
        { text: 'Indikator Waktu', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Capaian', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Standar', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      [{ text: 'Door-to-Triage' }, { text: `${ds.avgDoorToTriage.toFixed(1)} mnt`, options: { align: 'right' } }, { text: '≤ 5 mnt', options: { align: 'right' } }],
      [{ text: 'Door-to-Doctor (SPM)' }, { text: `${ds.avgDoorToDoctor.toFixed(1)} mnt`, options: { align: 'right' } }, { text: '≤ 5 mnt', options: { align: 'right' } }],
      [{ text: 'Kepatuhan LOS ≤ 6 Jam' }, { text: `${ds.complianceRate}%`, options: { align: 'right' } }, { text: '≥ 85%', options: { align: 'right' } }],
      [{ text: 'Aktif LOS > 6 Jam' }, { text: `${ds.losOver6h} pasien`, options: { align: 'right' } }, { text: '0 pasien', options: { align: 'right' } }],
      [{ text: 'Aktif Waspada 4–6 Jam' }, { text: `${ds.los4to6h} pasien`, options: { align: 'right' } }, { text: 'Pantau ketat', options: { align: 'right' } }],
    ],
    { x: 0.5, y: 1.15, w: 4.4, fontSize: 9.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  s4.addTable(
    [
      [
        { text: '4 Pilar Penunjang', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF' } },
        { text: 'Order', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Proses', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Selesai', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...ds.supportSummary.map((sp) => [
        { text: sp.label },
        { text: `${sp.ordered}`, options: { align: 'right' as const } },
        { text: `${sp.inProgress}`, options: { align: 'right' as const } },
        { text: `${sp.completed}`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 5.1, y: 1.15, w: 4.4, fontSize: 9.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s4, unitName, periodLabel, 4, totalSlides);

  // SLIDE 5: BOARDING PER RUANG TUJUAN
  const s5 = pptx.addSlide();
  addOfficialPptxContentHeader(s5, logos, 'Analisis Boarding Rawat Inap per Ruang Tujuan', `${unitName} · ${periodLabel}`);
  s5.addTable(
    [
      [
        { text: 'Ruang Tujuan Rawat Inap', options: { bold: true, fill: { color: 'B45309' }, color: 'FFFFFF' } },
        { text: 'Jumlah Kasus Boarding', options: { bold: true, fill: { color: 'B45309' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Rata-rata Tunggu (Menit)', options: { bold: true, fill: { color: 'B45309' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...ds.wardStats.map((w) => [
        { text: w.label },
        { text: `${w.count} kasus`, options: { align: 'right' as const } },
        { text: `${w.avgMin} menit`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.15, w: 9.0, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s5, unitName, periodLabel, 5, totalSlides);

  // SLIDE 6: DISPOSISI & BOTTLENECK
  const s6 = pptx.addSlide();
  addOfficialPptxContentHeader(s6, logos, 'Distribusi Disposisi & Penyebab Hambatan (Bottleneck)', `${unitName} · ${periodLabel}`);
  s6.addTable(
    [
      [
        { text: 'Disposisi Akhir', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Pasien', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: '%', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...ds.dispositionRows.map((d) => [
        { text: d.label },
        { text: `${d.count}`, options: { align: 'right' as const } },
        { text: `${d.pct}%`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.15, w: 4.1, fontSize: 9.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  s6.addTable(
    [
      [
        { text: 'Faktor Hambatan (Bottleneck)', options: { bold: true, fill: { color: '475569' }, color: 'FFFFFF' } },
        { text: 'Kejadian', options: { bold: true, fill: { color: '475569' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...ds.bottleneckRows.map((b) => [
        { text: b.reason },
        { text: `${b.count}`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 4.85, y: 1.15, w: 4.65, fontSize: 9.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s6, unitName, periodLabel, 6, totalSlides);

  // SLIDE 7: TOP 10 DIAGNOSA ICD-10
  const s7 = pptx.addSlide();
  addOfficialPptxContentHeader(s7, logos, 'Top 10 Diagnosa Kerja / ICD-10 (Agregat)', `${unitName} · ${periodLabel}`);
  s7.addTable(
    [
      [
        { text: 'No', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'center' } },
        { text: 'ICD-10', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Diagnosa Kerja / Keluhan Utama', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Kasus', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...(ds.topDiagnoses.length > 0
        ? ds.topDiagnoses.map((d, idx) => [
            { text: `${idx + 1}`, options: { align: 'center' as const } },
            { text: d.kode, options: { bold: true } },
            { text: d.diagnosa },
            { text: `${d.count}`, options: { align: 'right' as const } },
          ])
        : [[{ text: '-' }, { text: '-' }, { text: 'Belum ada data diagnosa pada periode ini' }, { text: '0', options: { align: 'right' as const } }]]),
    ],
    { x: 0.5, y: 1.05, w: 9.0, colW: [0.6, 1.2, 6.2, 1.0], fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s7, unitName, periodLabel, 7, totalSlides);

  // SLIDE 8: ANALISIS MUTU & PENGESAHAN
  const s8 = pptx.addSlide();
  addOfficialPptxContentHeader(s8, logos, 'Analisis Mutu, Rekomendasi & Pengesahan', `${unitName} · ${periodLabel}`);
  const bulletText = (analisisLines.length > 0 ? analisisLines : ['Belum ada catatan analisis.'])
    .map((l) => `• ${l}`)
    .join('\n\n');
  s8.addText(bulletText, {
    x: 0.55,
    y: 1.05,
    w: 8.9,
    h: 2.55,
    fontSize: 10,
    color: '1E293B',
    valign: 'top',
  });
  s8.addShape('line', { x: 0.55, y: 3.75, w: 8.9, h: 0, line: { color: 'CBD5E1', pt: 0.75 } });
  s8.addText(`Mengetahui,\n${signatories.mengetahuiJabatan || '-'}\n\n\n${signatories.mengetahuiNama || '-'}${signatories.mengetahuiNip ? `\n${signatories.mengetahuiNip}` : ''}`, {
    x: 0.6,
    y: 3.88,
    w: 4.0,
    h: 1.25,
    fontSize: 9,
    align: 'center',
    color: '0F172A',
  });
  s8.addText(`Karawang, ${todayDmy}\n${signatories.pembuatJabatan || '-'}\n\n\n${signatories.pembuatNama || '-'}${signatories.pembuatNip ? `\n${signatories.pembuatNip}` : ''}`, {
    x: 5.4,
    y: 3.88,
    w: 4.0,
    h: 1.25,
    fontSize: 9,
    align: 'center',
    color: '0F172A',
  });
  addOfficialPptxFooter(s8, unitName, periodLabel, 8, totalSlides);

  const safePeriod = periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  await pptx.writeFile({ fileName: `Presentasi_IGD_8Slide_${safePeriod}.pptx` });
}
