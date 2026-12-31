import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  getPonekScopeLabel,
  PonekAnalyticsResult,
  PonekKategoriScRekap,
  PonekKinerjaVkRekap,
  PonekMutuEval,
  PonekReportSignatories,
} from '../shared/ponek';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import {
  addOfficialPptxContentHeader,
  addOfficialPptxCoverLogos,
  addOfficialPptxFooter,
  drawOfficialRsudKopPdf,
  drawOfficialSignaturePdf,
  getOfficialLogosDataUrls,
} from './officialLetterhead';

function fmtMutu(ev: PonekMutuEval): string {
  if (ev.status === 'TDD' || ev.capaian === null) return 'TDD';
  return `${ev.capaian.toFixed(1)}%`;
}

function fmtStatus(ev: PonekMutuEval): string {
  if (ev.status === 'TDD') return 'TDD';
  return ev.status === 'TERCAPAI' ? 'Tercapai' : 'Evaluasi';
}

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportPonekCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportPonekHistoryPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<unknown>>,
  filename: string
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: headers.length > 7 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const y = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: title,
    unitName: 'Instalasi PONEK & Kamar Bersalin (VK)',
    periodLabel: subtitle,
    printedAt,
  });

  autoTable(doc, {
    startY: y,
    head: [headers],
    body: rows.map((r) => r.map((c) => String(c ?? '-'))),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 10, right: 10 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export async function exportPonekKinerjaPdf(
  kinerja: PonekKinerjaVkRekap,
  sc: PonekKategoriScRekap,
  periodeLabel: string
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const y = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: 'Rekap Kinerja VK PONEK (7 Butir Kegiatan) & SC Kategori I–III',
    unitName: 'Instalasi PONEK & Kamar Bersalin (VK)',
    periodLabel: periodeLabel,
    printedAt,
    extraMeta: 'Data Agregat Tanpa Identitas Pasien',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('A. Rekap Kinerja VK PONEK (7 Butir Kegiatan)', 14, y + 2);

  autoTable(doc, {
    startY: y + 5,
    head: [['No', 'Uraian Kegiatan Kinerja VK PONEK', 'IGD PONEK', 'Kamar Bersalin (VK)', 'Total']],
    body: [
      ...kinerja.items.map((it) => [String(it.no), it.label, String(it.ponek), String(it.vk), String(it.total)]),
      ['', 'TOTAL KEGIATAN KINERJA VK PONEK', String(kinerja.totalPonek), String(kinerja.totalVk), String(kinerja.grandTotal)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      2: { halign: 'right', cellWidth: 24 },
      3: { halign: 'right', cellWidth: 32 },
      4: { halign: 'right', cellWidth: 18, fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 65;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(153, 27, 27);
  doc.text('B. Rekapitulasi SC Kategori I / II / III (Terdeduplikasi)', 14, lastY + 8);

  autoTable(doc, {
    startY: lastY + 11,
    head: [['Kategori SC', 'IGD PONEK', 'VK (Langsung)', 'Total', 'Keterangan Mutu']],
    body: [
      ['Kategori I', String(sc.ponekKat1), String(sc.vkKat1), String(sc.kat1), 'Emergensi (Code Green) — Masuk denominator INM <= 30 mnt'],
      ['Kategori II', String(sc.ponekKat2), String(sc.vkKat2), String(sc.kat2), 'Mendesak (Urgent) — Di luar denominator INM <= 30 mnt'],
      ['Kategori III', String(sc.ponekKat3), String(sc.vkKat3), String(sc.kat3), 'Dini / Terencana (Elektif) — Di luar denominator INM <= 30 mnt'],
      ['TOTAL SC', String(sc.ponekKat1 + sc.ponekKat2 + sc.ponekKat3), String(sc.vkKat1 + sc.vkKat2 + sc.vkKat3), String(sc.total), 'Terdeduplikasi otomatis (kasus PONEK -> VK)'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [153, 27, 27], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: {
      1: { halign: 'right', cellWidth: 22 },
      2: { halign: 'right', cellWidth: 24 },
      3: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  const safePeriod = periodeLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Laporan_Kinerja_VK_PONEK_${safePeriod}.pdf`);
}

export async function exportPonekOfficialPdf(
  analytics: PonekAnalyticsResult,
  signers: PonekReportSignatories,
  rtlText: string
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const isVkOnly = analytics.meta.cakupan === 'VK_BERSALIN';
  const primaryRgb: [number, number, number] = isVkOnly ? [29, 78, 216] : [6, 78, 59];
  const scopeLabel = getPonekScopeLabel(analytics.meta.cakupan);
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));

  const y = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: `Laporan Kinerja & Mutu ${scopeLabel}`,
    unitName: `Instalasi PONEK & Kamar Bersalin (VK) · ${scopeLabel}`,
    periodLabel: analytics.meta.labelPeriode,
    printedAt,
    extraMeta: 'Data Agregat Tanpa Identitas Pasien',
  });

  // Ringkasan KPI
  autoTable(doc, {
    startY: y,
    head: [['Indikator Ringkasan', 'Nilai']],
    body: [
      ['Total Kunjungan IGD Kebidanan / PONEK', String(analytics.summary.totalPonek)],
      ['Pasien Transfer 1-Klik PONEK ke VK', String(analytics.summary.totalTransferVk)],
      ['Total Kunjungan Kamar Bersalin (VK)', String(analytics.summary.totalVk)],
      ['Total Persalinan Definitif (Non-Observasi/Kuret)', String(analytics.summary.totalPersalinan)],
      ['Total Bayi Lahir / Hidup Bugar / Asfiksia / BBLR', `${analytics.summary.luaranBayi.totalBayi} / ${analytics.summary.luaranBayi.hidupBugar} / ${analytics.summary.luaranBayi.asfiksia} / ${analytics.summary.luaranBayi.bblr + analytics.summary.luaranBayi.bblsr}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 8.2 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  const i8 = analytics.indikator8;
  const lastY1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40;
  autoTable(doc, {
    startY: lastY1 + 5,
    head: [['Kode', 'Indikator Mutu Resmi', 'Num/Denum', 'Target', 'Capaian', 'Status']],
    body: [
      ['INM/IMU 1', 'Waktu Tanggap SC Emergensi Kat I <= 30 mnt', `${i8.m1_scCito.num}/${i8.m1_scCito.denum}`, '>= 80%', fmtMutu(i8.m1_scCito), fmtStatus(i8.m1_scCito)],
      ['IMU 2', 'Penanganan PEB / Eklamsia Sesuai SPO', `${i8.m2_pebSpo.num}/${i8.m2_pebSpo.denum}`, '100%', fmtMutu(i8.m2_pebSpo), fmtStatus(i8.m2_pebSpo)],
      ['SPM 3', 'Response Time IGD PONEK <= 5 mnt', `${i8.m3_respTime.num}/${i8.m3_respTime.denum}`, '100%', fmtMutu(i8.m3_respTime), fmtStatus(i8.m3_respTime)],
      ['SPM 4a', 'Kematian Ibu Karena Perdarahan', `${i8.m4_kematianIbu.perdarahan.num}/${i8.m4_kematianIbu.perdarahan.denum}`, '<= 1%', fmtMutu(i8.m4_kematianIbu.perdarahan), fmtStatus(i8.m4_kematianIbu.perdarahan)],
      ['SPM 4b', 'Kematian Ibu Karena PEB / Eklamsia', `${i8.m4_kematianIbu.peb.num}/${i8.m4_kematianIbu.peb.denum}`, '<= 30%', fmtMutu(i8.m4_kematianIbu.peb), fmtStatus(i8.m4_kematianIbu.peb)],
      ['SPM 4c', 'Kematian Ibu Karena Sepsis', `${i8.m4_kematianIbu.sepsis.num}/${i8.m4_kematianIbu.sepsis.denum}`, '<= 0.2%', fmtMutu(i8.m4_kematianIbu.sepsis), fmtStatus(i8.m4_kematianIbu.sepsis)],
      ['SPM 5', 'Angka Seksio Sesarea (SC Rate)', `${i8.m5_scRate.num}/${i8.m5_scRate.denum}`, '<= 20%', fmtMutu(i8.m5_scRate), fmtStatus(i8.m5_scRate)],
      ['IMU 6a', 'Kepatuhan Asuhan VK (Partograf, MAK III, Kala IV)', `${i8.m6_asuhanVk.num}/${i8.m6_asuhanVk.denum}`, '100%', fmtMutu(i8.m6_asuhanVk), fmtStatus(i8.m6_asuhanVk)],
      ['IMU 6b', 'Pelaksanaan IMD 1 Jam', `${i8.m6_imd.num}/${i8.m6_imd.denum}`, '>= 80%', fmtMutu(i8.m6_imd), fmtStatus(i8.m6_imd)],
      ['SPM 7', 'Kompetensi Tim PONEK Terlatih', `${i8.m7_timTerlatih.num}/${i8.m7_timTerlatih.denum}`, '100%', fmtMutu(i8.m7_timTerlatih), fmtStatus(i8.m7_timTerlatih)],
      ['SPM 8a', 'Pelayanan / Konseling KB Pasca Salin', `${i8.m8_kb.num}/${i8.m8_kb.denum}`, '100%', fmtMutu(i8.m8_kb), fmtStatus(i8.m8_kb)],
      ['SPM 8b', 'Indeks Kepuasan Pasien (IKM)', `${i8.m8_kepuasan.num}/${i8.m8_kepuasan.denum}`, '>= 80%', fmtMutu(i8.m8_kepuasan), fmtStatus(i8.m8_kepuasan)],
    ],
    theme: 'striped',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 7.4 },
    bodyStyles: { fontSize: 7.3 },
    margin: { left: 14, right: 14 },
  });

  // Page 2: Kinerja VK PONEK, SC Kategori I-III, 6 SKP, Top Rujukan, RTL & Tanda Tangan Resmi
  doc.addPage();
  const kv = analytics.rekapKinerjaVkPonek;
  const sc = analytics.rekapKategoriSc;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('B. REKAP KINERJA VK PONEK (7 BUTIR KEGIATAN)', 14, 15);

  autoTable(doc, {
    startY: 18,
    head: [['No', 'Uraian Kegiatan Kinerja VK PONEK', 'IGD PONEK', 'VK', 'Total']],
    body: [
      ...kv.items.map((it) => [String(it.no), it.label, String(it.ponek), String(it.vk), String(it.total)]),
      ['', 'TOTAL KEGIATAN', String(kv.totalPonek), String(kv.totalVk), String(kv.grandTotal)],
    ],
    theme: 'grid',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 7.6 },
    bodyStyles: { fontSize: 7.4 },
    columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  const lastYKv = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 65;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(153, 27, 27);
  doc.text('C. REKAPITULASI SC KATEGORI I / II / III (TERDEDUPLIKASI)', 14, lastYKv + 6);

  autoTable(doc, {
    startY: lastYKv + 9,
    head: [['Kategori SC', 'IGD PONEK', 'VK (Langsung)', 'Total', 'Keterangan']],
    body: [
      ['Kategori I', String(sc.ponekKat1), String(sc.vkKat1), String(sc.kat1), 'Emergensi — Masuk INM <= 30 mnt'],
      ['Kategori II', String(sc.ponekKat2), String(sc.vkKat2), String(sc.kat2), 'Mendesak — Di luar INM <= 30 mnt'],
      ['Kategori III', String(sc.ponekKat3), String(sc.vkKat3), String(sc.kat3), 'Terencana — Di luar INM <= 30 mnt'],
      ['TOTAL SC', String(sc.ponekKat1 + sc.ponekKat2 + sc.ponekKat3), String(sc.vkKat1 + sc.vkKat2 + sc.vkKat3), String(sc.total), 'Terdeduplikasi (PONEK -> VK)'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [153, 27, 27], textColor: 255, fontSize: 7.6 },
    bodyStyles: { fontSize: 7.4 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  const lastYSc = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? lastYKv + 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('D. 6 SASARAN KESELAMATAN PASIEN (SKP), JEJARING RUJUKAN & RTL PDSA', 14, lastYSc + 7);

  autoTable(doc, {
    startY: lastYSc + 10,
    head: [['Kode SKP', 'Sasaran Keselamatan Pasien', 'Num/Denum', 'Capaian', 'Status']],
    body: analytics.skp6.map((s) => [s.kode, s.nama, `${s.res.num}/${s.res.denum}`, fmtMutu(s.res), fmtStatus(s.res)]),
    theme: 'grid',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 7.6 },
    bodyStyles: { fontSize: 7.4 },
    margin: { left: 14, right: 14 },
  });

  const lastY2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  autoTable(doc, {
    startY: lastY2 + 5,
    head: [['Top Jejaring Rujukan', 'Jumlah Kasus']],
    body:
      analytics.topRujukan.length > 0
        ? analytics.topRujukan.map((r) => [r.nama, String(r.jumlah)])
        : [['Belum ada data rujukan pada periode ini', '-']],
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  const lastY3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? lastY2 + 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(6, 78, 59);
  doc.text('EVALUASI & RENCANA TINDAK LANJUT (RTL / PDSA)', 14, lastY3 + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  const splitRtl = doc.splitTextToSize(rtlText || '-', pageW - 28);
  doc.text(splitRtl.slice(0, 10), 14, lastY3 + 13);

  drawOfficialSignaturePdf(
    doc,
    lastY3 + 16 + Math.min(splitRtl.length, 10) * 4,
    {
      mengetahuiJabatan: signers.jabatanKabid,
      mengetahuiNama: signers.namaKabid,
      mengetahuiNip: signers.nipKabid,
      thirdJabatan: signers.jabatanKetua,
      thirdNama: signers.namaKetua,
      thirdNip: signers.nipKetua,
      pembuatJabatan: signers.jabatanKoordinator,
      pembuatNama: signers.namaKoordinator,
      pembuatNip: signers.nipKoordinator,
    },
    todayDmy
  );

  const safePeriod = analytics.meta.labelPeriode.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Laporan_SIM_PONEK_VK_${analytics.meta.cakupan}_${safePeriod}.pdf`);
}

export async function exportPonekPptx12Slides(
  analytics: PonekAnalyticsResult,
  signers: PonekReportSignatories,
  rtlText: string
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'SIM-YANMED RSUD Rengasdengklok';
  pptx.title = `Laporan SIM-PONEK & VK ${analytics.meta.labelPeriode}`;

  const isVkOnly = analytics.meta.cakupan === 'VK_BERSALIN';
  const primaryHex = isVkOnly ? '1D4ED8' : '064E3B';
  const accentHex = isVkOnly ? '2563EB' : '15803D';
  const vkBlue = '1D4ED8';
  const scopeLabel = getPonekScopeLabel(analytics.meta.cakupan);
  const i8 = analytics.indikator8;
  const TOTAL_SLIDES = 12;

  const toRow = (cells: string[]): PptxGenJS.TableRow => cells.map((text) => ({ text }));

  // Slide 1: Cover dengan 2 Logo Resmi
  const s1 = pptx.addSlide();
  s1.background = { color: primaryHex };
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
  s1.addText(`Laporan Kinerja & Mutu\n${scopeLabel}`, {
    x: 0.65,
    y: 1.85,
    w: 8.7,
    h: 1.4,
    fontSize: 32,
    bold: true,
    color: 'FFFFFF',
  });
  s1.addText(`Periode Laporan: ${analytics.meta.labelPeriode} · Data Agregat Bebas PII`, {
    x: 0.65,
    y: 3.45,
    w: 8.7,
    h: 0.45,
    fontSize: 13.5,
    color: 'E2E8F0',
  });
  s1.addText(`${signers.namaKetua}  ·  ${signers.namaKoordinator}`, {
    x: 0.65,
    y: 4.88,
    w: 8.7,
    h: 0.35,
    fontSize: 10.5,
    color: 'D1FAE5',
  });

  // Slide 2: 01. Profil SDM & Sertifikasi PONEK
  const s2 = pptx.addSlide();
  addOfficialPptxContentHeader(s2, logos, '01. Profil SDM & Sertifikasi Tim PONEK', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s2.addText(
    `Kompetensi Tim PONEK Terlatih (SPM 7): ${fmtMutu(i8.m7_timTerlatih)} (${i8.m7_timTerlatih.num}/${i8.m7_timTerlatih.denum} Bidan)`,
    { x: 0.5, y: 1.0, w: 9.0, h: 0.4, fontSize: 14, bold: true, color: '0F172A' }
  );
  s2.addTable(
    [
      [{ text: 'Komponen Tim', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Jumlah / Keterangan', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      toRow(['Dokter Spesialis Obgyn (Sp.OG)', '3 dokter (dr. Yandi Jayaprana, dr. Jeffri Syahputra, dr. Pasca Alfajra)']),
      toRow(['Dokter Spesialis Anak Standby (Sp.A)', '2 dokter (dr. Nia Kaniasari D., dr. Erick Kristianto A.)']),
      toRow(['Dokter Spesialis Anestesi (Sp.An)', '1 dokter (dr. Muhammad Husain, Sp.An)']),
      toRow(['Dokter Umum & Perawat Tim PONEK', '2 dokter umum + 2 perawat tim PONEK']),
      toRow(['Bidan PONEK & VK', `${i8.m7_timTerlatih.denum} bidan (${i8.m7_timTerlatih.num} bersertifikat PONEK, ${i8.m7_timTerlatih.denum - i8.m7_timTerlatih.num} terjadwal diklat)`]),
    ],
    { x: 0.5, y: 1.5, w: 9.0, fontSize: 10.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s2, scopeLabel, analytics.meta.labelPeriode, 2, TOTAL_SLIDES);

  // Slide 3: 02. Utilitas IGD Kebidanan / PONEK
  const s3 = pptx.addSlide();
  addOfficialPptxContentHeader(s3, logos, '02. Utilitas Pintu Utama IGD Kebidanan / PONEK', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  const pCards = [
    { l: 'Total Kunjungan', v: String(analytics.summary.totalPonek) },
    { l: 'Transfer ke VK', v: String(analytics.summary.totalTransferVk) },
    { l: 'Triase Merah', v: String(analytics.triasePonek.Merah) },
    { l: 'Triase Kuning / Hijau', v: `${analytics.triasePonek.Kuning} / ${analytics.triasePonek.Hijau}` },
  ];
  pCards.forEach((c, idx) => {
    const x = 0.5 + idx * 2.28;
    s3.addShape(pptx.ShapeType.rect, { x, y: 1.05, w: 2.12, h: 1.15, fill: { color: 'F6FAF7' }, line: { color: 'CBD5E1', pt: 0.75 } });
    s3.addText(c.l, { x: x + 0.14, y: 1.18, w: 1.84, h: 0.28, fontSize: 9.5, color: '475569' });
    s3.addText(c.v, { x: x + 0.14, y: 1.48, w: 1.84, h: 0.5, fontSize: 21, bold: true, color: accentHex });
  });
  s3.addTable(
    [
      [{ text: 'Disposisi Akhir PONEK', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Jumlah', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      ...Object.entries(analytics.disposisiPonek).slice(0, 7).map(([k, v]) => toRow([k, String(v)])),
    ],
    { x: 0.5, y: 2.4, w: 9.0, fontSize: 10, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s3, scopeLabel, analytics.meta.labelPeriode, 3, TOTAL_SLIDES);

  // Slide 4: 03. Utilitas Kamar Bersalin (VK)
  const s4 = pptx.addSlide();
  addOfficialPptxContentHeader(s4, logos, '03. Utilitas Kamar Bersalin (VK)', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  const vkCards = [
    { l: 'Total Kunjungan VK', v: String(analytics.summary.totalVk) },
    { l: 'Persalinan Definitif', v: String(analytics.summary.totalPersalinan) },
    { l: 'SC Rate (SPM 5)', v: fmtMutu(i8.m5_scRate) },
    { l: 'Status Kapasitas', v: '5 Bed Resmi' },
  ];
  vkCards.forEach((c, idx) => {
    const x = 0.5 + idx * 2.28;
    s4.addShape(pptx.ShapeType.rect, { x, y: 1.05, w: 2.12, h: 1.15, fill: { color: 'EFF6FF' }, line: { color: 'BFDBFE', pt: 0.75 } });
    s4.addText(c.l, { x: x + 0.14, y: 1.18, w: 1.84, h: 0.28, fontSize: 9.5, color: '475569' });
    s4.addText(c.v, { x: x + 0.14, y: 1.48, w: 1.84, h: 0.5, fontSize: 19, bold: true, color: vkBlue });
  });
  s4.addTable(
    [
      [{ text: 'Jenis Tindakan Persalinan', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Jumlah', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }],
      ...(analytics.jenisPersalinanVk.length > 0 ? analytics.jenisPersalinanVk.map((x) => toRow([x.name, String(x.value)])) : [toRow(['Belum ada data', '0'])]),
    ],
    { x: 0.5, y: 2.4, w: 9.0, fontSize: 10, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s4, scopeLabel, analytics.meta.labelPeriode, 4, TOTAL_SLIDES);

  // Slide 5: 04. Register Kelahiran & Luaran Bayi
  const s5 = pptx.addSlide();
  addOfficialPptxContentHeader(s5, logos, '04. Register Kelahiran & Luaran Bayi', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  const lb = analytics.summary.luaranBayi;
  s5.addTable(
    [
      [{ text: 'Parameter Luaran Neonatal', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Jumlah Bayi', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }],
      toRow(['Total Bayi Lahir (termasuk Gemelli)', String(lb.totalBayi)]),
      toRow(['Lahir Hidup - Bugar', String(lb.hidupBugar)]),
      toRow(['Lahir Hidup - Asfiksia', String(lb.asfiksia)]),
      toRow(['Lahir Mati / Stillbirth', String(lb.stillbirth)]),
      toRow(['Berat Lahir Normal (2501–4000g)', String(lb.normalBbl)]),
      toRow(['BBLR (1500–2500g) & BBLSR (<1500g)', `${lb.bblr} BBLR / ${lb.bblsr} BBLSR`]),
      toRow(['Makrosomia (>4000g)', String(lb.makrosomia)]),
    ],
    { x: 0.5, y: 1.1, w: 9.0, fontSize: 10.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s5, scopeLabel, analytics.meta.labelPeriode, 5, TOTAL_SLIDES);

  // Slide 6: 05. Jejaring Rujukan & Top 10 ICD-10
  const s6 = pptx.addSlide();
  addOfficialPptxContentHeader(s6, logos, '05. Jejaring Rujukan & Top 10 ICD-10', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s6.addTable(
    [
      [{ text: 'Top Jejaring Rujukan', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Kasus', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      ...(analytics.topRujukan.length ? analytics.topRujukan.slice(0, 7).map((r) => toRow([r.nama, String(r.jumlah)])) : [toRow(['Belum ada data', '0'])]),
    ],
    { x: 0.5, y: 1.08, w: 4.35, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  s6.addTable(
    [
      [{ text: 'Top Diagnosis ICD-10', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }, { text: 'Kasus', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }],
      ...(analytics.topIcd10.length ? analytics.topIcd10.slice(0, 7).map((d) => toRow([d.diagnosis, String(d.jumlah)])) : [toRow(['Belum ada data', '0'])]),
    ],
    { x: 5.05, y: 1.08, w: 4.45, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s6, scopeLabel, analytics.meta.labelPeriode, 6, TOTAL_SLIDES);

  // Slide 7: 06. Rekap SC Kategori (I/II/III) & Kinerja VK PONEK (7 Butir)
  const s7Kv = pptx.addSlide();
  const kvPpt = analytics.rekapKinerjaVkPonek;
  const scPpt = analytics.rekapKategoriSc;
  addOfficialPptxContentHeader(s7Kv, logos, '06. Rekap SC Kategori (I/II/III) & Kinerja VK PONEK (7 Butir)', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s7Kv.addTable(
    [
      [
        { text: 'No', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } },
        { text: 'Uraian Kegiatan Kinerja VK PONEK', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } },
        { text: 'PONEK', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } },
        { text: 'VK', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } },
        { text: 'Total', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } },
      ],
      ...kvPpt.items.map((it) => toRow([String(it.no), it.label, String(it.ponek), String(it.vk), String(it.total)])),
      toRow(['', 'TOTAL KEGIATAN', String(kvPpt.totalPonek), String(kvPpt.totalVk), String(kvPpt.grandTotal)]),
    ],
    { x: 0.5, y: 1.05, w: 9.0, fontSize: 9, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  s7Kv.addTable(
    [
      [
        { text: 'Kategori SC', options: { bold: true, fill: { color: '991B1B' }, color: 'FFFFFF' } },
        { text: 'IGD PONEK', options: { bold: true, fill: { color: '991B1B' }, color: 'FFFFFF' } },
        { text: 'VK (Langsung)', options: { bold: true, fill: { color: '991B1B' }, color: 'FFFFFF' } },
        { text: 'Total', options: { bold: true, fill: { color: '991B1B' }, color: 'FFFFFF' } },
        { text: 'Keterangan', options: { bold: true, fill: { color: '991B1B' }, color: 'FFFFFF' } },
      ],
      toRow(['Kategori I', String(scPpt.ponekKat1), String(scPpt.vkKat1), String(scPpt.kat1), 'Emergensi — Masuk INM <= 30 mnt']),
      toRow(['Kategori II', String(scPpt.ponekKat2), String(scPpt.vkKat2), String(scPpt.kat2), 'Mendesak — Di luar INM <= 30 mnt']),
      toRow(['Kategori III', String(scPpt.ponekKat3), String(scPpt.vkKat3), String(scPpt.kat3), 'Terencana — Di luar INM <= 30 mnt']),
    ],
    { x: 0.5, y: 3.45, w: 9.0, fontSize: 9, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s7Kv, scopeLabel, analytics.meta.labelPeriode, 7, TOTAL_SLIDES);

  // Slide 8: 07. INM SC Emergensi <= 30 Menit
  const s7 = pptx.addSlide();
  addOfficialPptxContentHeader(s7, logos, '07. Capaian INM Waktu Tanggap SC Emergensi <= 30 Menit', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s7.addText(fmtMutu(i8.m1_scCito), { x: 0.5, y: 1.2, w: 4, h: 1.15, fontSize: 46, bold: true, color: accentHex });
  s7.addText(
    `Status: ${fmtStatus(i8.m1_scCito)}\nTercapai <= 30 mnt: ${i8.m1_scCito.num} dari ${i8.m1_scCito.denum} kasus SC Kategori I\nTarget Nasional (INM-04): >= 80%`,
    { x: 0.5, y: 2.45, w: 9.0, h: 1.2, fontSize: 13.5, color: '334155' }
  );
  s7.addText('Catatan: Hanya Kategori I yang masuk denominator INM <= 30 menit. Bila nihil kasus, status otomatis tercatat sebagai TDD.', { x: 0.5, y: 4.05, w: 9.0, h: 0.5, fontSize: 9.5, italic: true, color: '64748B' });
  addOfficialPptxFooter(s7, scopeLabel, analytics.meta.labelPeriode, 8, TOTAL_SLIDES);

  // Slide 9: 08. IMU PEB/Eklamsia & Response Time <= 5 Menit
  const s8 = pptx.addSlide();
  addOfficialPptxContentHeader(s8, logos, '08. IMU PEB/Eklamsia & Response Time <= 5 Menit', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s8.addTable(
    [
      [{ text: 'Indikator', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Num/Denum', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Target', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Capaian', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Status', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      toRow(['IMU 2 · Penanganan PEB / Eklamsia Sesuai SPO', `${i8.m2_pebSpo.num}/${i8.m2_pebSpo.denum}`, '100%', fmtMutu(i8.m2_pebSpo), fmtStatus(i8.m2_pebSpo)]),
      toRow([`SPM 3 · Response Time <= 5 mnt (rata ${i8.m3_respTime.avgMenit ?? '-'} mnt)`, `${i8.m3_respTime.num}/${i8.m3_respTime.denum}`, '100%', fmtMutu(i8.m3_respTime), fmtStatus(i8.m3_respTime)]),
    ],
    { x: 0.5, y: 1.35, w: 9.0, fontSize: 11.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s8, scopeLabel, analytics.meta.labelPeriode, 9, TOTAL_SLIDES);

  // Slide 10: 09. SPM Persalinan
  const s9 = pptx.addSlide();
  addOfficialPptxContentHeader(s9, logos, '09. SPM Persalinan (Kematian Ibu, Asuhan VK, IMD & KB)', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s9.addTable(
    [
      [{ text: 'Indikator SPM / IMU', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Num/Denum', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Target', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Capaian', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Status', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }],
      toRow(['SPM 4a · Kematian Ibu Perdarahan', `${i8.m4_kematianIbu.perdarahan.num}/${i8.m4_kematianIbu.perdarahan.denum}`, '<= 1%', fmtMutu(i8.m4_kematianIbu.perdarahan), fmtStatus(i8.m4_kematianIbu.perdarahan)]),
      toRow(['SPM 4b · Kematian Ibu PEB / Eklamsia', `${i8.m4_kematianIbu.peb.num}/${i8.m4_kematianIbu.peb.denum}`, '<= 30%', fmtMutu(i8.m4_kematianIbu.peb), fmtStatus(i8.m4_kematianIbu.peb)]),
      toRow(['SPM 4c · Kematian Ibu Sepsis', `${i8.m4_kematianIbu.sepsis.num}/${i8.m4_kematianIbu.sepsis.denum}`, '<= 0.2%', fmtMutu(i8.m4_kematianIbu.sepsis), fmtStatus(i8.m4_kematianIbu.sepsis)]),
      toRow(['SPM 5 · SC Rate', `${i8.m5_scRate.num}/${i8.m5_scRate.denum}`, '<= 20%', fmtMutu(i8.m5_scRate), fmtStatus(i8.m5_scRate)]),
      toRow(['IMU 6a · Asuhan VK Lengkap', `${i8.m6_asuhanVk.num}/${i8.m6_asuhanVk.denum}`, '100%', fmtMutu(i8.m6_asuhanVk), fmtStatus(i8.m6_asuhanVk)]),
      toRow(['IMU 6b · Pelaksanaan IMD 1 Jam', `${i8.m6_imd.num}/${i8.m6_imd.denum}`, '>= 80%', fmtMutu(i8.m6_imd), fmtStatus(i8.m6_imd)]),
      toRow(['SPM 8a · KB Pasca Salin', `${i8.m8_kb.num}/${i8.m8_kb.denum}`, '100%', fmtMutu(i8.m8_kb), fmtStatus(i8.m8_kb)]),
      toRow(['SPM 8b · Indeks Kepuasan (IKM)', `${i8.m8_kepuasan.num}/${i8.m8_kepuasan.denum}`, '>= 80%', fmtMutu(i8.m8_kepuasan), fmtStatus(i8.m8_kepuasan)]),
    ],
    { x: 0.5, y: 1.05, w: 9.0, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s9, scopeLabel, analytics.meta.labelPeriode, 10, TOTAL_SLIDES);

  // Slide 11: 10. Kesiapan Kit PONEK & 6 SKP
  const s10 = pptx.addSlide();
  addOfficialPptxContentHeader(s10, logos, '10. Kesiapan Kit Emergency PONEK & 6 SKP', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s10.addTable(
    [
      [{ text: 'Kit / Peralatan Emergency', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Siap', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      ...analytics.kesiapanKit.map((k) => toRow([k.item, k.persen === null ? 'TDD' : `${k.persen.toFixed(1)}% (${k.siap}/${k.total})`])),
    ],
    { x: 0.5, y: 1.08, w: 4.35, fontSize: 9.2, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  s10.addTable(
    [
      [{ text: 'Audit 6 SKP', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Capaian', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }],
      ...analytics.skp6.map((s) => toRow([`${s.kode} · ${s.nama}`, fmtMutu(s.res)])),
    ],
    { x: 5.05, y: 1.08, w: 4.45, fontSize: 9.2, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  addOfficialPptxFooter(s10, scopeLabel, analytics.meta.labelPeriode, 11, TOTAL_SLIDES);

  // Slide 12: 11. Kendala, Code Green Drill & RTL PDSA
  const s12 = pptx.addSlide();
  addOfficialPptxContentHeader(s12, logos, '11. Kendala Layanan, Code Green Drill & RTL PDSA', `${scopeLabel} · ${analytics.meta.labelPeriode}`);
  s12.addShape(pptx.ShapeType.rect, { x: 0.5, y: 1.05, w: 9.0, h: 2.05, fill: { color: 'F6FAF7' }, line: { color: 'CBD5E1', pt: 0.75 } });
  s12.addText('Ringkasan Evaluasi & RTL PDSA', { x: 0.65, y: 1.18, w: 8.7, h: 0.32, fontSize: 11.5, bold: true, color: primaryHex });
  s12.addText(rtlText || 'Tidak ada catatan evaluasi tambahan.', { x: 0.65, y: 1.54, w: 8.7, h: 1.4, fontSize: 10, color: '334155', valign: 'top' });

  const drills = analytics.kendalaRtl.slice(0, 4);
  if (drills.length > 0) {
    s12.addTable(
      [
        [{ text: 'Tipe', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }, { text: 'Judul', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }, { text: 'Status', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }],
        ...drills.map((d) => toRow([d.tipeRecord === 'CODE_GREEN_DRILL' ? 'Code Green Drill' : 'Kendala / RTL', d.judulAtauNama, d.statusRtl])),
      ],
      { x: 0.5, y: 3.25, w: 9.0, fontSize: 9.2, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
    );
  }
  addOfficialPptxFooter(s12, scopeLabel, analytics.meta.labelPeriode, 12, TOTAL_SLIDES);

  const safePeriod = analytics.meta.labelPeriode.replace(/[^a-zA-Z0-9]+/g, '_');
  await pptx.writeFile({ fileName: `Presentasi_SIM_PONEK_VK_${analytics.meta.cakupan}_${safePeriod}_12Slide.pptx` });
}
