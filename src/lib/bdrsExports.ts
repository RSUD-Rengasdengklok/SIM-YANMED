import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type {
  BdrsAnalyticsResult,
  BdrsBootstrapBundle,
  BdrsRequestStatus,
  BloodGroup,
} from '../shared/types';
import {
  BDRS_REQUEST_STATUSES,
  BLOOD_COMPONENT_CODES,
  BLOOD_GROUPS,
  computeBdrsAnalytics,
  daysUntilExpiry,
  formatRupiah,
  getEffectiveBagStatus,
  getTodayIsoLocal,
} from '../shared/bdrs';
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

export interface BdrsReportFilters {
  year: number | 'ALL';
  startDate: string;
  endDate: string;
  statusFilter: 'ALL' | 'TERPENUHI' | 'AKTIF';
}

export interface BdrsStockGroupRow {
  golDarah: BloodGroup;
  available: number;
  minimum: number;
  nearExpiry: number;
  expired: number;
  used: number;
  status: 'Aman' | 'Waspada' | 'Kritis';
}

export interface BdrsReportDataset {
  analytics: BdrsAnalyticsResult;
  stockRows: BdrsStockGroupRow[];
  totalAvailableBags: number;
  totalNearExpiryBags: number;
  totalExpiredBags: number;
  totalUsedBags: number;
  statusCounts: Array<{ status: BdrsRequestStatus; count: number }>;
  roomRows: Array<{ ruangan: string; permintaan: number; kantong: number }>;
  restockEventsCount: number;
  restockBagsTotal: number;
  restockByUtd: Array<{ namaUtd: string; events: number; bags: number }>;
}

export function computeBdrsReportDataset(
  bundle: BdrsBootstrapBundle,
  filters: BdrsReportFilters
): BdrsReportDataset {
  const analytics = computeBdrsAnalytics(
    bundle.requests,
    bundle.components,
    bundle.settings,
    filters
  );

  const todayIso = getTodayIsoLocal();
  const minMap: Record<BloodGroup, number> = {
    A: bundle.settings.minStokA,
    B: bundle.settings.minStokB,
    AB: bundle.settings.minStokAb,
    O: bundle.settings.minStokO,
  };

  let totalAvailableBags = 0;
  let totalNearExpiryBags = 0;
  let totalExpiredBags = 0;
  let totalUsedBags = 0;

  const stockRows: BdrsStockGroupRow[] = BLOOD_GROUPS.map((gol) => {
    const matched = bundle.bags.filter((b) => b.golDarah === gol);
    let available = 0;
    let nearExpiry = 0;
    let expired = 0;
    let used = 0;
    for (const bag of matched) {
      const eff = getEffectiveBagStatus(bag, todayIso);
      if (eff === 'Tersedia') {
        available += 1;
        const left = daysUntilExpiry(bag.tglKadaluarsa, todayIso);
        if (left !== null && left <= 5) nearExpiry += 1;
      } else if (eff === 'Kadaluarsa') {
        expired += 1;
      } else if (eff === 'Terpakai') {
        used += 1;
      }
    }
    totalAvailableBags += available;
    totalNearExpiryBags += nearExpiry;
    totalExpiredBags += expired;
    totalUsedBags += used;

    const min = minMap[gol];
    const status: 'Aman' | 'Waspada' | 'Kritis' =
      available >= min
        ? 'Aman'
        : available <= Math.max(2, Math.floor(min * 0.4))
          ? 'Kritis'
          : 'Waspada';

    return { golDarah: gol, available, minimum: min, nearExpiry, expired, used, status };
  });

  // Aggregate status & room distribution (Zero-PII)
  const hasRange = Boolean(filters.startDate || filters.endDate);
  const scopedRequests = bundle.requests.filter((req) => {
    const iso = String(req.tglPermintaan || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    if (hasRange) {
      if (filters.startDate && iso < filters.startDate) return false;
      if (filters.endDate && iso > filters.endDate) return false;
      return true;
    }
    if (filters.year !== 'ALL' && Number(iso.slice(0, 4)) !== filters.year) return false;
    return true;
  });

  const statusCounts = BDRS_REQUEST_STATUSES.map((st) => ({
    status: st,
    count: scopedRequests.filter((r) => r.status === st).length,
  }));

  const roomMap = new Map<string, { ruangan: string; permintaan: number; kantong: number }>();
  for (const row of analytics.registerRows) {
    const room = (row.ruangan || 'Tidak Tercatat').trim();
    const cur = roomMap.get(room) || { ruangan: room, permintaan: 0, kantong: 0 };
    cur.permintaan += 1;
    cur.kantong += row.jumlahKantong;
    roomMap.set(room, cur);
  }
  const roomRows = Array.from(roomMap.values())
    .sort((a, b) => b.kantong - a.kantong)
    .slice(0, 8);

  // Scoped restocks
  const scopedRestocks = bundle.restocks.filter((rst) => {
    const iso = String(rst.tglRestok || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return true;
    if (hasRange) {
      if (filters.startDate && iso < filters.startDate) return false;
      if (filters.endDate && iso > filters.endDate) return false;
      return true;
    }
    if (filters.year !== 'ALL' && Number(iso.slice(0, 4)) !== filters.year) return false;
    return true;
  });

  const utdMap = new Map<string, { namaUtd: string; events: number; bags: number }>();
  let restockBagsTotal = 0;
  for (const rst of scopedRestocks) {
    const key = (rst.namaUtd || 'UTD PMI').trim();
    const qty = Math.max(0, Number(rst.jumlahKantong) || 0);
    restockBagsTotal += qty;
    const cur = utdMap.get(key) || { namaUtd: key, events: 0, bags: 0 };
    cur.events += 1;
    cur.bags += qty;
    utdMap.set(key, cur);
  }
  const restockByUtd = Array.from(utdMap.values()).sort((a, b) => b.bags - a.bags);

  return {
    analytics,
    stockRows,
    totalAvailableBags,
    totalNearExpiryBags,
    totalExpiredBags,
    totalUsedBags,
    statusCounts,
    roomRows,
    restockEventsCount: scopedRestocks.length,
    restockBagsTotal,
    restockByUtd,
  };
}

export function buildBdrsDefaultAnalysis(
  ds: BdrsReportDataset,
  periodLabel: string
): string {
  const { totals } = ds.analytics;
  const lines: string[] = [];
  lines.push(
    `Pelayanan BDRS periode ${periodLabel} melayani ${totals.pasienUnik} pasien unik (${totals.lakiUnik} L / ${totals.perempuanUnik} P) dengan ${totals.jumlahKunjungan} permintaan dan ${totals.jumlahKantong} kolf darah keluar.`
  );
  const lowGroups = ds.stockRows.filter((s) => s.status !== 'Aman');
  if (lowGroups.length > 0) {
    lines.push(
      `Terdapat ${lowGroups.length} golongan darah di bawah batas stok minimum (${lowGroups.map((g) => `Gol ${g.golDarah}: ${g.available}/${g.minimum}`).join(', ')}); disarankan penjadwalan droping restok segera ke UTD PMI.`
    );
  } else {
    lines.push(
      `Seluruh stok darah aktif (${ds.totalAvailableBags} kolf) berada pada status Aman terhadap batas minimum; pertahankan rotasi disiplin FEFO.`
    );
  }
  if (ds.totalNearExpiryBags > 0 || ds.totalExpiredBags > 0) {
    lines.push(
      `Pemantauan masa simpan FEFO mencatat ${ds.totalNearExpiryBags} kolf mendekati kadaluarsa (≤ 5 hari) dan ${ds.totalExpiredBags} kolf kadaluarsa; prioritaskan alokasi kantong H-5 dan evaluasi buffer stok per komponen.`
    );
  }
  lines.push(
    `Realisasi keuangan tercatat pengeluaran pembelian PMI sebesar ${formatRupiah(totals.pengeluaran)}, pendapatan RS ${formatRupiah(totals.pendapatan)}, dengan selisih/gap ${formatRupiah(totals.selisihGap)}.`
  );
  return lines.join('\n');
}

export interface BdrsExportOptions {
  dataset: BdrsReportDataset;
  periodLabel: string;
  todayDmy: string;
  printedAt: string;
  analisisLines: string[];
  signatories: OfficialSignatoryPair;
}

export async function exportBdrsPdfA4(opts: BdrsExportOptions): Promise<void> {
  const { dataset: ds, periodLabel, todayDmy, printedAt, analisisLines, signatories } = opts;
  const { totals, byBloodGroup, byComponent, months } = ds.analytics;
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  let y = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: 'LAPORAN KINERJA, STOK FEFO & KEUANGAN BANK DARAH',
    unitName: 'BANK DARAH RUMAH SAKIT (BDRS)',
    periodLabel,
    printedAt,
    extraMeta: RSUD_KOP_TEXT.pdpNote,
  });

  // 1. Ringkasan Kinerja & Keuangan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('1. RINGKASAN KINERJA PELAYANAN & KEUANGAN BDRS', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.2 },
    head: [['Indikator Operasional & Keuangan', 'Capaian', 'Rincian Agregat']],
    body: [
      ['Pasien Unik Terlayani', `${totals.pasienUnik} pasien`, `Laki-laki: ${totals.lakiUnik} · Perempuan: ${totals.perempuanUnik}`],
      ['Jumlah Permintaan & Crossmatch', `${totals.jumlahKunjungan} permintaan`, `Total Kantong Keluar: ${totals.jumlahKantong} kolf`],
      ['Stok Kantong Aktif (FEFO)', `${ds.totalAvailableBags} kolf`, `Hampir ED (≤5 hr): ${ds.totalNearExpiryBags} · Kadaluarsa: ${ds.totalExpiredBags}`],
      ['Realisasi Restok UTD PMI', `${ds.restockBagsTotal} kolf`, `${ds.restockEventsCount} kali penerimaan droping`],
      ['Total Pengeluaran Pembelian PMI', formatRupiah(totals.pengeluaran), 'Berdasarkan tarif komponen PMI'],
      ['Total Pendapatan RS & Selisih/Gap', formatRupiah(totals.pendapatan), `Selisih/Gap: ${formatRupiah(totals.selisihGap)}`],
    ],
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 34) + 6;

  // 2. Status Stok Aktif FEFO vs Minimum
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('2. STATUS STOK KANTONG AKTIF (FEFO) PER GOLONGAN DARAH', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Golongan', 'Tersedia', 'Batas Min', 'Hampir ED (≤5 hr)', 'Kadaluarsa', 'Status']],
    body: ds.stockRows.map((s) => [
      `Golongan ${s.golDarah}`,
      `${s.available} kolf`,
      `${s.minimum} kolf`,
      `${s.nearExpiry}`,
      `${s.expired}`,
      s.status,
    ]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 6;

  // 3. Distribusi Pemakaian Golongan & Komponen
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('3. DISTRIBUSI PEMAKAIAN GOLONGAN DARAH & KOMPONEN (KOLF)', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Kategori', 'Rincian', 'Total Kolf Keluar', 'Proporsi (%)']],
    body: [
      ...BLOOD_GROUPS.map((g) => {
        const val = byBloodGroup[g] || 0;
        const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
        return ['Golongan Darah', `Golongan ${g}`, `${val}`, `${pct}%`];
      }),
      ...BLOOD_COMPONENT_CODES.map((c) => {
        const val = byComponent[c] || 0;
        const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
        return ['Komponen Darah', c, `${val}`, `${pct}%`];
      }),
    ],
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 32) + 6;

  if (y > 215) {
    doc.addPage();
    y = 18;
  }

  // 4. Rekap Bulanan 12 Bulan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('4. REKAPITULASI BULANAN PELAYANAN & KEUANGAN (12 BULAN)', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 7.5 },
    styles: { fontSize: 7.5, cellPadding: 1.7 },
    head: [['Bulan', 'Pasien', 'Minta', 'Kolf', 'A', 'B', 'AB', 'O', 'Pengeluaran PMI', 'Pendapatan RS']],
    body: months.map((m) => [
      m.shortLabel,
      `${m.pasienUnik}`,
      `${m.jumlahKunjungan}`,
      `${m.jumlahKantong}`,
      `${m.golA}`,
      `${m.golB}`,
      `${m.golAB}`,
      `${m.golO}`,
      formatRupiah(m.pengeluaran),
      formatRupiah(m.pendapatan),
    ]),
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40) + 6;

  if (y > 225) {
    doc.addPage();
    y = 18;
  }

  // 5. Pemakaian per Ruangan & Restok UTD PMI
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('5. REKAP PEMAKAIAN PER RUANGAN & RESTOK UTD PMI', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Ruangan Peminta Darah', 'Permintaan', 'Total Kolf']],
    body:
      ds.roomRows.length > 0
        ? ds.roomRows.map((r) => [r.ruangan, `${r.permintaan}`, `${r.kantong} kolf`])
        : [['Belum ada data pemakaian pada periode ini', '0', '0 kolf']],
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 25) + 4;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: [180, 83, 9], textColor: 255, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Sumber Droping UTD PMI', 'Frekuensi Restok', 'Total Kolf Diterima']],
    body:
      ds.restockByUtd.length > 0
        ? ds.restockByUtd.map((u) => [u.namaUtd, `${u.events} kali`, `${u.bags} kolf`])
        : [['Belum ada catatan restok pada periode ini', '0', '0 kolf']],
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 22) + 6;

  if (y > 225) {
    doc.addPage();
    y = 18;
  }

  // 6. Analisis Mutu & Rekomendasi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('6. ANALISIS MUTU & REKOMENDASI TINDAK LANJUT', 14, y);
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
  doc.save(`Laporan_Resmi_BDRS_${safePeriod}.pdf`);
}

export async function exportBdrsPptx8Slides(opts: BdrsExportOptions): Promise<void> {
  const { dataset: ds, periodLabel, todayDmy, analisisLines, signatories } = opts;
  const { totals, byBloodGroup, byComponent, months } = ds.analytics;
  const logos = await getOfficialLogosDataUrls();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'RSUD Rengasdengklok';
  pptx.subject = `Laporan BDRS - ${periodLabel}`;
  pptx.title = `Laporan Kinerja BDRS - ${periodLabel}`;

  const totalSlides = 8;
  const unitName = 'Bank Darah Rumah Sakit (BDRS)';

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
  s1.addText('LAPORAN KINERJA, STOK FEFO &\nKEUANGAN BANK DARAH (BDRS)', {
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

  // SLIDE 2: RINGKASAN OPERASIONAL & KEUANGAN
  const s2 = pptx.addSlide();
  addOfficialPptxContentHeader(s2, logos, 'Ringkasan Operasional & Keuangan BDRS', `${unitName} · ${periodLabel}`);
  const cards = [
    { label: 'Pasien Unik', val: `${totals.pasienUnik}`, sub: `L: ${totals.lakiUnik} · P: ${totals.perempuanUnik}`, color: '064E3B' },
    { label: 'Permintaan & Kolf', val: `${totals.jumlahKantong} kolf`, sub: `${totals.jumlahKunjungan} permintaan darah`, color: '15803D' },
    { label: 'Stok Aktif FEFO', val: `${ds.totalAvailableBags} kolf`, sub: `Hampir ED: ${ds.totalNearExpiryBags} · ED: ${ds.totalExpiredBags}`, color: '0F766E' },
    { label: 'Pengeluaran PMI', val: formatRupiah(totals.pengeluaran), sub: 'Biaya pembelian darah PMI', color: 'B45309' },
    { label: 'Pendapatan RS', val: formatRupiah(totals.pendapatan), sub: 'Berdasarkan tarif RS', color: '1D4ED8' },
    { label: 'Selisih / Gap', val: formatRupiah(totals.selisihGap), sub: `Restok PMI: ${ds.restockBagsTotal} kolf`, color: totals.selisihGap >= 0 ? '047857' : 'B91C1C' },
  ];
  cards.forEach((c, i) => {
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
    s2.addText(c.val, { x: x + 0.15, y: y + 0.5, w: 2.55, h: 0.55, fontSize: 17, bold: true, color: c.color });
    s2.addText(c.sub, { x: x + 0.15, y: y + 1.15, w: 2.55, h: 0.3, fontSize: 8.5, color: '475569' });
  });
  addOfficialPptxFooter(s2, unitName, periodLabel, 2, totalSlides);

  // SLIDE 3: STOK AKTIF FEFO VS MINIMUM
  const s3 = pptx.addSlide();
  addOfficialPptxContentHeader(s3, logos, 'Stok Aktif FEFO vs Batas Minimum (A/B/AB/O)', `${unitName} · ${periodLabel}`);
  s3.addTable(
    [
      [
        { text: 'Golongan Darah', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Tersedia', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Batas Min', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Hampir ED (≤5 hr)', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Kadaluarsa', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Status', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'center' } },
      ],
      ...ds.stockRows.map((s) => [
        { text: `Golongan ${s.golDarah}`, options: { bold: true } },
        { text: `${s.available} kolf`, options: { align: 'right' as const } },
        { text: `${s.minimum} kolf`, options: { align: 'right' as const } },
        { text: `${s.nearExpiry}`, options: { align: 'right' as const } },
        { text: `${s.expired}`, options: { align: 'right' as const } },
        {
          text: s.status,
          options: {
            align: 'center' as const,
            bold: true,
            color: s.status === 'Aman' ? '047857' : s.status === 'Waspada' ? 'B45309' : 'B91C1C',
          },
        },
      ]),
    ],
    { x: 0.5, y: 1.2, w: 9.0, fontSize: 10.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s3, unitName, periodLabel, 3, totalSlides);

  // SLIDE 4: DISTRIBUSI GOLONGAN & KOMPONEN
  const s4 = pptx.addSlide();
  addOfficialPptxContentHeader(s4, logos, 'Distribusi Pemakaian Golongan Darah & Komponen', `${unitName} · ${periodLabel}`);
  s4.addTable(
    [
      [
        { text: 'Golongan Darah', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Kolf Keluar', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Proporsi', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...BLOOD_GROUPS.map((g) => {
        const val = byBloodGroup[g] || 0;
        const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
        return [
          { text: `Golongan ${g}`, options: { bold: true } },
          { text: `${val} kolf`, options: { align: 'right' as const } },
          { text: `${pct}%`, options: { align: 'right' as const } },
        ];
      }),
    ],
    { x: 0.5, y: 1.2, w: 4.3, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  s4.addTable(
    [
      [
        { text: 'Komponen Darah', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF' } },
        { text: 'Kolf Keluar', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Proporsi', options: { bold: true, fill: { color: '15803D' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...BLOOD_COMPONENT_CODES.map((c) => {
        const val = byComponent[c] || 0;
        const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
        return [
          { text: c, options: { bold: true } },
          { text: `${val} kolf`, options: { align: 'right' as const } },
          { text: `${pct}%`, options: { align: 'right' as const } },
        ];
      }),
    ],
    { x: 5.2, y: 1.2, w: 4.3, fontSize: 10, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s4, unitName, periodLabel, 4, totalSlides);

  // SLIDE 5: TREN BULANAN 12 BULAN
  const s5 = pptx.addSlide();
  addOfficialPptxContentHeader(s5, logos, 'Rekap Tren Bulanan Pelayanan Darah (12 Bulan)', `${unitName} · ${periodLabel}`);
  s5.addTable(
    [
      [
        { text: 'Bulan', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Pasien', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Minta', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Kolf', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'A', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'B', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'AB', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'O', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'PRC', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'WB', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...months.map((m) => [
        { text: m.shortLabel, options: { bold: true } },
        { text: `${m.pasienUnik}`, options: { align: 'right' as const } },
        { text: `${m.jumlahKunjungan}`, options: { align: 'right' as const } },
        { text: `${m.jumlahKantong}`, options: { align: 'right' as const } },
        { text: `${m.golA}`, options: { align: 'right' as const } },
        { text: `${m.golB}`, options: { align: 'right' as const } },
        { text: `${m.golAB}`, options: { align: 'right' as const } },
        { text: `${m.golO}`, options: { align: 'right' as const } },
        { text: `${m.prc}`, options: { align: 'right' as const } },
        { text: `${m.wb}`, options: { align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.02, w: 9.0, fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s5, unitName, periodLabel, 5, totalSlides);

  // SLIDE 6: RINGKASAN KEUANGAN BULANAN
  const s6 = pptx.addSlide();
  addOfficialPptxContentHeader(s6, logos, 'Ringkasan Keuangan BDRS (Pengeluaran PMI vs Pendapatan RS)', `${unitName} · ${periodLabel}`);
  s6.addTable(
    [
      [
        { text: 'Bulan', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF' } },
        { text: 'Kolf', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Pengeluaran PMI', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Pendapatan RS', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Selisih / Gap', options: { bold: true, fill: { color: '0F766E' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...months.map((m) => [
        { text: m.shortLabel, options: { bold: true } },
        { text: `${m.jumlahKantong}`, options: { align: 'right' as const } },
        { text: formatRupiah(m.pengeluaran), options: { align: 'right' as const } },
        { text: formatRupiah(m.pendapatan), options: { align: 'right' as const } },
        { text: formatRupiah(m.selisihGap), options: { align: 'right' as const } },
      ]),
    ],
    { x: 0.5, y: 1.02, w: 9.0, fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  addOfficialPptxFooter(s6, unitName, periodLabel, 6, totalSlides);

  // SLIDE 7: RESTOK UTD PMI & PEMAKAIAN PER RUANGAN
  const s7 = pptx.addSlide();
  addOfficialPptxContentHeader(s7, logos, 'Rekap Restok UTD PMI & Pemakaian per Ruangan', `${unitName} · ${periodLabel}`);
  s7.addTable(
    [
      [
        { text: 'Ruangan Peminta', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF' } },
        { text: 'Minta', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Kolf', options: { bold: true, fill: { color: '064E3B' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...(ds.roomRows.length > 0
        ? ds.roomRows.map((r) => [
            { text: r.ruangan },
            { text: `${r.permintaan}`, options: { align: 'right' as const } },
            { text: `${r.kantong}`, options: { align: 'right' as const } },
          ])
        : [[{ text: 'Belum ada data pemakaian' }, { text: '0', options: { align: 'right' as const } }, { text: '0', options: { align: 'right' as const } }]]),
    ],
    { x: 0.5, y: 1.15, w: 4.8, fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
  );
  s7.addTable(
    [
      [
        { text: 'Sumber UTD PMI', options: { bold: true, fill: { color: 'B45309' }, color: 'FFFFFF' } },
        { text: 'Restok', options: { bold: true, fill: { color: 'B45309' }, color: 'FFFFFF', align: 'right' } },
        { text: 'Kolf', options: { bold: true, fill: { color: 'B45309' }, color: 'FFFFFF', align: 'right' } },
      ],
      ...(ds.restockByUtd.length > 0
        ? ds.restockByUtd.map((u) => [
            { text: u.namaUtd },
            { text: `${u.events}x`, options: { align: 'right' as const } },
            { text: `${u.bags}`, options: { align: 'right' as const } },
          ])
        : [[{ text: 'Belum ada data restok' }, { text: '0', options: { align: 'right' as const } }, { text: '0', options: { align: 'right' as const } }]]),
    ],
    { x: 5.5, y: 1.15, w: 4.0, fontSize: 8.5, border: { type: 'solid', color: 'CBD5E1', pt: 0.5 } }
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
  await pptx.writeFile({ fileName: `Presentasi_BDRS_8Slide_${safePeriod}.pptx` });
}
