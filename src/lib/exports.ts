import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import {
  AnalyticsSummary,
  AuditLogItem,
  PeriodFilter,
  ServiceRecord,
  UserProfile,
} from '../shared/types';
import { formatDmy, formatIndoDateTime, formatPct } from '../shared/dateUtils';
import { UNIT_MAP } from '../shared/unitsData';

export function getPeriodLabel(filter: PeriodFilter): string {
  if (filter.periodeTipe === 'Bulanan') return `Bulan ${filter.periodeBulan}`;
  if (filter.periodeTipe === 'Triwulan') return `Triwulan ${filter.triwulan} Tahun ${filter.tahun}`;
  if (filter.periodeTipe === 'Tahunan') return `Tahun ${filter.tahun}`;
  return `${formatDmy(filter.startDate)} s.d. ${formatDmy(filter.endDate)}`;
}

function getScopeTitle(analytics: AnalyticsSummary): string {
  return analytics.unitScope === 'ALL'
    ? 'LINTAS 14 UNIT PELAYANAN MEDIS & PENUNJANG MEDIS'
    : UNIT_MAP[analytics.unitScope]?.name.toUpperCase() || analytics.unitScope;
}

export function exportReportPdf(
  analytics: AnalyticsSummary,
  filter: PeriodFilter,
  user: UserProfile,
  narrativeOverride?: string[]
): void {
  const lbl = getPeriodLabel(filter);
  const scopeTitle = getScopeTitle(analytics);
  const kpi = analytics.kpi;
  const t = analytics.targets;
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const narrative = narrativeOverride && narrativeOverride.length > 0 ? narrativeOverride : analytics.narasi;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Kop Surat RSUD Rengasdengklok
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(21, 128, 61);
  doc.text('PEMERINTAH KABUPATEN KARAWANG', 105, 13, { align: 'center' });
  doc.setFontSize(14);
  doc.setTextColor(15, 30, 23);
  doc.text('RSUD RENGASDENGKLOK', 105, 19.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Jl. Raya Rengasdengklok, Kabupaten Karawang, Jawa Barat · Data Agregat Teranonimisasi (Patuh UU PDP)', 105, 24.5, { align: 'center' });
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(0.7);
  doc.line(14, 27.5, 196, 27.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 30, 23);
  doc.text(`LAPORAN UTILITAS & INDIKATOR MUTU — ${scopeTitle}`, 105, 35, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Periode: ${lbl}  |  Dicetak: ${printedAt}`, 105, 40.5, { align: 'center' });

  // Tabel 1: Ringkasan KPI
  autoTable(doc, {
    startY: 46,
    head: [['Indikator Utama', 'Capaian', 'Target Standar', 'Status']],
    body: [
      ['Total Volume Pelayanan / Kunjungan', `${kpi.totalKunjungan} Layanan`, 'Terdata 100%', 'AKTIF'],
      ['Capaian SLA Waktu Tunggu Unit', formatPct(kpi.capaianSla), `>= ${analytics.unitScope === 'ALL' ? 85 : UNIT_MAP[analytics.unitScope].targetPercent}%`, kpi.slaStatus],
      ['Waktu Tunggu Foto Thorax (<= ' + t.thoraxMaxMinutes + ' mnt)', `${formatPct(kpi.capaianThorax)} (${kpi.thoraxSesuai}/${kpi.thoraxTotal})`, `>= ${t.thoraxTargetPercent}%`, kpi.thoraxStatus],
      ['Angka Reject / Pengulangan Film', `${formatPct(kpi.angkaReject)} (${kpi.totalFilmReject} lbr)`, `<= ${t.rejectMaxPercent}%`, kpi.rejectStatus],
      ['Antrean Aktif / Kasus Kritis', `${kpi.menungguVerifikasi} Antrean · ${kpi.kasusKritis} Kritis`, 'Pemantauan Real-Time', 'MONITORING'],
    ],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  // Tabel 2: Perbandingan Unit (untuk lintas unit) atau Top Tindakan
  const yAfterKpi = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 95;
  if (analytics.unitScope === 'ALL') {
    autoTable(doc, {
      startY: yAfterKpi + 6,
      head: [['Unit', 'Kategori', 'Total', 'Antrean', 'SLA %', 'Target %', 'Status']],
      body: analytics.byUnit.map((u) => [
        u.shortName,
        u.category === 'Pelayanan Medis' ? 'Yanmed' : 'Penunjang',
        String(u.total),
        String(u.pending),
        formatPct(u.capaianSla),
        `${u.targetPercent}%`,
        u.status,
      ]),
      headStyles: { fillColor: [6, 78, 59] },
      styles: { fontSize: 7.5, cellPadding: 2 },
    });
  } else {
    autoTable(doc, {
      startY: yAfterKpi + 6,
      head: [['No', 'Top 10 Tindakan / Pemeriksaan', 'Jumlah']],
      body: (analytics.top10Exams.length ? analytics.top10Exams : [{ nama: 'Belum ada data', jumlah: 0 }]).map((ex, i) => [
        String(i + 1),
        ex.nama,
        String(ex.jumlah),
      ]),
      headStyles: { fillColor: [6, 78, 59] },
      styles: { fontSize: 8, cellPadding: 2 },
    });
  }

  let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;
  if (y > 235) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(21, 128, 61);
  doc.text('Analisis Mutu & Rekomendasi Tindak Lanjut:', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  narrative.forEach((n) => {
    const lines = doc.splitTextToSize(`• ${n}`, 182);
    if (y + lines.length * 4.2 > 265) {
      doc.addPage();
      y = 20;
    }
    doc.text(lines, 14, y);
    y += lines.length * 4.2 + 2;
  });

  const sigY = Math.max(y + 10, 240);
  if (sigY > 260) {
    doc.addPage();
  }
  const finalSigY = sigY > 260 ? 30 : sigY;
  doc.setFontSize(8.5);
  doc.text('Mengetahui,', 30, finalSigY, { align: 'center' });
  doc.text('Kabid Pelayanan & Penunjang Medis', 30, finalSigY + 4.5, { align: 'center' });
  doc.text('dr. Hendra Wijaya, Sp.Rad', 30, finalSigY + 21, { align: 'center' });

  doc.text(`Karawang, ${todayDmy}`, 155, finalSigY, { align: 'center' });
  doc.text('Penanggung Jawab Laporan', 155, finalSigY + 4.5, { align: 'center' });
  doc.text(user.namaLengkap, 155, finalSigY + 21, { align: 'center' });

  const safeSlug = `${analytics.unitScope}_${lbl}`.replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Laporan_RSUD_${safeSlug}.pdf`);
}

export function exportReportPptx(
  analytics: AnalyticsSummary,
  filter: PeriodFilter,
  user: UserProfile,
  narrativeOverride?: string[]
): void {
  const lbl = getPeriodLabel(filter);
  const scopeTitle = getScopeTitle(analytics);
  const kpi = analytics.kpi;
  const t = analytics.targets;
  const narrative = narrativeOverride && narrativeOverride.length > 0 ? narrativeOverride : analytics.narasi;
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';

  const headerBar = (slide: PptxGenJS.Slide, title: string, slideNum: number) => {
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.9, fill: { color: '065F46' } });
    slide.addText(`RSUD RENGASDENGKLOK · ${lbl}`, { x: 0.5, y: 0.14, w: 7.5, fontSize: 9, color: 'A7F3D0', bold: true });
    slide.addText(title, { x: 0.5, y: 0.36, w: 8, fontSize: 17, color: 'FFFFFF', bold: true });
    slide.addText(`${slideNum} / 8`, { x: 8.8, y: 0.34, w: 0.8, fontSize: 10, color: 'E2E8F0', align: 'right' });
  };

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: '064E3B' };
  s1.addText('PEMERINTAH KABUPATEN KARAWANG', { x: 0.7, y: 1.0, w: 8.6, fontSize: 12, bold: true, color: 'A7F3D0' });
  s1.addText('LAPORAN UTILITAS & EVALUASI MUTU', { x: 0.7, y: 1.65, w: 8.6, fontSize: 28, bold: true, color: 'FFFFFF' });
  s1.addText(scopeTitle, { x: 0.7, y: 2.35, w: 8.6, fontSize: 16, bold: true, color: 'D1FAE5' });
  s1.addText(`RSUD Rengasdengklok · Periode ${lbl}`, { x: 0.7, y: 3.1, w: 8.6, fontSize: 13, color: 'ECFDF5' });
  s1.addText(`Disusun oleh: ${user.namaLengkap} (${user.jabatan}) · ${formatIndoDateTime(new Date().toISOString())}`, {
    x: 0.7, y: 4.75, w: 8.6, fontSize: 10, color: 'A7F3D0',
  });

  // Slide 2: KPI
  const s2 = pptx.addSlide();
  headerBar(s2, 'Ringkasan 4 Indikator Kinerja Utama', 2);
  const kpiCards = [
    ['Total Kunjungan', `${kpi.totalKunjungan}`, 'Layanan Terdata', '15803D'],
    ['Capaian SLA Unit', formatPct(kpi.capaianSla), kpi.slaStatus, kpi.slaStatus === 'TERCAPAI' ? '1D4ED8' : 'DC2626'],
    ['Waktu Tunggu Thorax', formatPct(kpi.capaianThorax), `Target >=${t.thoraxTargetPercent}% (${kpi.thoraxStatus})`, kpi.thoraxStatus === 'TERCAPAI' ? '1D4ED8' : 'DC2626'],
    ['Angka Reject Film', formatPct(kpi.angkaReject), `Batas <=${t.rejectMaxPercent}% (${kpi.rejectStatus})`, kpi.rejectStatus === 'TERCAPAI' ? '1D4ED8' : 'DC2626'],
  ];
  kpiCards.forEach(([label, val, sub, color], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    s2.addShape(pptx.ShapeType.roundRect, { x: 0.55 + col * 4.6, y: 1.3 + row * 1.9, w: 4.3, h: 1.6, fill: { color: 'F3F6F4' }, line: { color: 'D1FAE5' } });
    s2.addText(label, { x: 0.8 + col * 4.6, y: 1.52 + row * 1.9, w: 3.8, fontSize: 12, color: '475569' });
    s2.addText(val, { x: 0.8 + col * 4.6, y: 1.92 + row * 1.9, w: 3.8, fontSize: 28, bold: true, color });
    s2.addText(sub, { x: 0.8 + col * 4.6, y: 2.52 + row * 1.9, w: 3.8, fontSize: 10, color: '334155' });
  });

  // Slide 3: Profil Asal & Jaminan
  const s3 = pptx.addSlide();
  headerBar(s3, 'Profil Pasien: Asal Unit & Jenis Jaminan', 3);
  s3.addText('Distribusi Asal Pasien\n\n' + Object.entries(analytics.byAsal).map(([k, v]) => `• ${k}: ${v}`).join('\n'), {
    x: 0.6, y: 1.25, w: 4.2, h: 3.8, fontSize: 12, color: '0F172A',
  });
  s3.addText('Distribusi Jenis Jaminan\n\n' + Object.entries(analytics.byJaminan).map(([k, v]) => `• ${k}: ${v}`).join('\n'), {
    x: 5.2, y: 1.25, w: 4.2, h: 3.8, fontSize: 12, color: '0F172A',
  });

  // Slide 4: Demografi & Shift
  const s4 = pptx.addSlide();
  headerBar(s4, 'Demografi Pasien & Beban Kerja Shift', 4);
  s4.addText('Shift Kerja\n\n' + Object.entries(analytics.byShift).map(([k, v]) => `• ${k}: ${v}`).join('\n'), { x: 0.6, y: 1.3, w: 2.8, h: 3.5, fontSize: 13 });
  s4.addText('Kategori Usia\n\n' + Object.entries(analytics.byUsia).map(([k, v]) => `• ${k}: ${v}`).join('\n'), { x: 3.6, y: 1.3, w: 2.8, h: 3.5, fontSize: 13 });
  s4.addText('Jenis Kelamin\n\n' + Object.entries(analytics.byGender).map(([k, v]) => `• ${k}: ${v}`).join('\n'), { x: 6.6, y: 1.3, w: 2.8, h: 3.5, fontSize: 13 });

  const toTableRows = (rows: string[][]): PptxGenJS.TableRow[] =>
    rows.map((r, rIdx) =>
      r.map((text) => ({
        text,
        options: rIdx === 0 ? { bold: true, fill: { color: 'E8F5EC' }, color: '064E3B' } : undefined,
      }))
    );

  // Slide 5: Top 10 / Perbandingan Unit
  const s5 = pptx.addSlide();
  headerBar(s5, analytics.unitScope === 'ALL' ? 'Perbandingan SLA 14 Unit Layanan' : 'Top 10 Jenis Tindakan / Pemeriksaan', 5);
  const s5Rows = analytics.unitScope === 'ALL'
    ? analytics.byUnit.map((u) => [u.shortName, u.category === 'Pelayanan Medis' ? 'Yanmed' : 'Penunjang', String(u.total), `${u.capaianSla}%`, u.status])
    : analytics.top10Exams.map((e, i) => [String(i + 1), e.nama, String(e.jumlah)]);
  s5.addTable(
    toTableRows(
      analytics.unitScope === 'ALL'
        ? [['Unit', 'Kategori', 'Volume', 'SLA', 'Status'], ...s5Rows]
        : [['No', 'Nama Pemeriksaan', 'Jumlah'], ...s5Rows]
    ),
    { x: 0.5, y: 1.15, w: 9, fontSize: 8.5, border: { color: 'CBD5E1', pt: 0.5 } }
  );

  // Slide 6: Mutu Thorax 12 Bulan
  const s6 = pptx.addSlide();
  headerBar(s6, `Evaluasi Mutu Thorax ${analytics.annualYear} (Target >=${t.thoraxTargetPercent}%)`, 6);
  s6.addTable(
    toTableRows([
      ['Bulan', 'Sesuai / Total', 'Capaian', 'Status'],
      ...analytics.monthlyBreakdown.map((m) => [m.label, `${m.thoraxSesuai}/${m.thoraxTotal}`, formatPct(m.capaianThorax), m.thoraxStatus]),
    ]),
    { x: 0.5, y: 1.15, w: 9, fontSize: 9, border: { color: 'CBD5E1', pt: 0.5 } }
  );

  // Slide 7: Reject Film 12 Bulan
  const s7 = pptx.addSlide();
  headerBar(s7, `Evaluasi Angka Reject Film ${analytics.annualYear} (Batas <=${t.rejectMaxPercent}%)`, 7);
  s7.addTable(
    toTableRows([
      ['Bulan', 'Reject / Total', 'Angka Reject', 'Status'],
      ...analytics.monthlyBreakdown.map((m) => [m.label, `${m.filmReject}/${m.filmTotal}`, formatPct(m.angkaReject), m.rejectStatus]),
    ]),
    { x: 0.5, y: 1.15, w: 9, fontSize: 9, border: { color: 'CBD5E1', pt: 0.5 } }
  );

  // Slide 8: Analisis & Rekomendasi
  const s8 = pptx.addSlide();
  headerBar(s8, 'Analisis Mutu AI & Rekomendasi Tindak Lanjut', 8);
  s8.addText(
    narrative.map((n, i) => `${i + 1}. ${n}`).join('\n\n'),
    { x: 0.65, y: 1.25, w: 8.7, h: 3.9, fontSize: 12.5, color: '0F172A', lineSpacing: 20 }
  );

  const safeSlug = `${analytics.unitScope}_${lbl}`.replace(/[^a-zA-Z0-9]/g, '_');
  pptx.writeFile({ fileName: `Presentasi_Mutu_RSUD_${safeSlug}.pptx` });
}

export function exportReportExcel(
  analytics: AnalyticsSummary,
  filter: PeriodFilter,
  records: ServiceRecord[],
  auditLogs: AuditLogItem[],
  includeAudit: boolean
): void {
  const wb = XLSX.utils.book_new();
  const lbl = getPeriodLabel(filter);

  // Sheet 1: Ringkasan KPI
  const kpiRows = [
    { Indikator: 'Cakupan Unit', Nilai: getScopeTitle(analytics), Periode: lbl },
    { Indikator: 'Total Kunjungan / Layanan', Nilai: analytics.kpi.totalKunjungan, Periode: lbl },
    { Indikator: 'Antrean Menunggu Verifikasi', Nilai: analytics.kpi.menungguVerifikasi, Periode: lbl },
    { Indikator: 'Capaian SLA (%)', Nilai: analytics.kpi.capaianSla, Periode: analytics.kpi.slaStatus },
    { Indikator: 'Waktu Tunggu Foto Thorax (%)', Nilai: analytics.kpi.capaianThorax, Periode: analytics.kpi.thoraxStatus },
    { Indikator: 'Angka Reject Film (%)', Nilai: analytics.kpi.angkaReject, Periode: analytics.kpi.rejectStatus },
    { Indikator: 'Kasus Prioritas Kritis', Nilai: analytics.kpi.kasusKritis, Periode: lbl },
    { Indikator: 'Rata-rata Durasi (Menit)', Nilai: analytics.kpi.rataDurasiMenit, Periode: lbl },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kpiRows), 'Ringkasan_KPI');

  // Sheet 2: Perbandingan 14 Unit
  const unitRows = analytics.byUnit.map((u) => ({
    Kode: u.unitCode,
    Unit: u.unitName,
    Kategori: u.category,
    Total_Layanan: u.total,
    Antrean_Aktif: u.pending,
    Kasus_Kritis: u.kritis,
    Rata_Durasi_Menit: u.avgMinutes,
    Capaian_SLA_Persen: u.capaianSla,
    Target_Persen: u.targetPercent,
    Status: u.status,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(unitRows), 'Rekap_14_Unit');

  // Sheet 3: Rekap 12 Bulan
  const monthRows = analytics.monthlyBreakdown.map((m) => ({
    Bulan: m.label,
    Total: m.total,
    SIF_1: m.byShift['SIF 1'],
    SIF_2: m.byShift['SIF 2'],
    SIF_3: m.byShift['SIF 3'],
    Balita: m.byUsia.Balita,
    Anak: m.byUsia.Anak,
    Dewasa: m.byUsia.Dewasa,
    Lansia: m.byUsia.Lansia,
    Laki_laki: m.byGender['Laki-laki'],
    Perempuan: m.byGender.Perempuan,
    Thorax_Sesuai: m.thoraxSesuai,
    Thorax_Total: m.thoraxTotal,
    Capaian_Thorax_Pct: m.capaianThorax,
    Status_Thorax: m.thoraxStatus,
    Film_Reject: m.filmReject,
    Film_Total: m.filmTotal,
    Angka_Reject_Pct: m.angkaReject,
    Status_Reject: m.rejectStatus,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthRows), 'Rekap_12_Bulan');

  // Sheet 4: Data Transaksi Teranonimisasi (tanpa Nama/No.RM lengkap untuk kepatuhan UU PDP)
  const scopedRecs =
    analytics.unitScope === 'ALL'
      ? records
      : records.filter((r) => r.unitCode === analytics.unitScope);
  const anonRows = scopedRecs.map((r) => ({
    ID_Transaksi: r.id,
    Unit: r.unitCode,
    Tanggal: formatDmy(r.tanggalMasuk),
    SIF: r.sif,
    Kategori_Usia: r.kategoriUsia,
    Jenis_Kelamin: r.jenisKelamin,
    Asal_Pasien: r.asalPasien,
    Jaminan: r.jenisJaminan,
    Modalitas: r.modalitas,
    Tindakan_Pemeriksaan: r.jenisPemeriksaan,
    Prioritas: r.prioritas,
    Status_Film: r.statusFilm,
    Alasan_Reject: r.alasanReject,
    Durasi_Menit: r.durasiMenit ?? '',
    Status_SLA: r.statusWaktuTunggu,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(anonRows), 'Transaksi_Anonim');

  // Sheet 5: Audit Log (hanya bila user punya izin audit)
  if (includeAudit && auditLogs.length > 0) {
    const auditRows = auditLogs.slice(0, 250).map((a) => ({
      Waktu: a.timestamp,
      Aksi: a.action,
      Entitas: a.entity,
      ID_Record: a.entityId,
      Unit: a.unitCode,
      Aktor: a.actorName,
      Role: a.actorRole,
      Ringkasan: a.summary,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(auditRows), 'Audit_Log');
  }

  const safeSlug = `${analytics.unitScope}_${lbl}`.replace(/[^a-zA-Z0-9]/g, '_');
  XLSX.writeFile(wb, `Laporan_RSUD_${safeSlug}.xlsx`);
}
