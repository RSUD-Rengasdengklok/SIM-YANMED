import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  getPonekScopeLabel,
  PonekAnalyticsResult,
  PonekMutuEval,
  PonekReportSignatories,
  PonekShiftMatrixUnit,
} from '../shared/ponek';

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

export function exportPonekHistoryPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<unknown>>,
  filename: string
): void {
  const doc = new jsPDF({ orientation: headers.length > 7 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('RSUD RENGASDENGKLOK · SIM-PONEK & VK', 14, 8);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 14);
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.text(subtitle, 14, 24);

  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows.map((r) => r.map((c) => String(c ?? '-'))),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 10, right: 10 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

function drawKopRsud(doc: jsPDF, pageW: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('PEMERINTAH KABUPATEN KARAWANG', pageW / 2, 13, { align: 'center' });
  doc.setFontSize(12);
  doc.setTextColor(6, 95, 70);
  doc.text('UPTD RSUD RENGASDENGKLOK', pageW / 2, 18.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Jl. Raya Proklamasi, Amansari, Kec. Rengasdengklok, Kab. Karawang, Jawa Barat', pageW / 2, 23, { align: 'center' });
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.8);
  doc.line(14, 26, pageW - 14, 26);
  doc.setLineWidth(0.25);
  doc.line(14, 27.2, pageW - 14, 27.2);
  return 33;
}

export function exportPonekOfficialPdf(
  analytics: PonekAnalyticsResult,
  signers: PonekReportSignatories,
  shiftMatrices: { ponek: PonekShiftMatrixUnit; vk: PonekShiftMatrixUnit },
  rtlText: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const isVkOnly = analytics.meta.cakupan === 'VK_BERSALIN';
  const primaryRgb: [number, number, number] = isVkOnly ? [29, 78, 216] : [5, 150, 105];
  const scopeLabel = getPonekScopeLabel(analytics.meta.cakupan);

  let y = drawKopRsud(doc, pageW);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`LAPORAN KINERJA & MUTU ${scopeLabel.toUpperCase()}`, pageW / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periode: ${analytics.meta.labelPeriode}  ·  Cakupan: ${scopeLabel}  ·  Dicetak tanpa PII pasien`, pageW / 2, y, { align: 'center' });
  y += 6;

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
      ['Kepatuhan 3 Shift IGD PONEK', `${shiftMatrices.ponek.persen.toFixed(1)}% (${shiftMatrices.ponek.terisi + shiftMatrices.ponek.nihil} slot)`],
      ['Kepatuhan 3 Shift VK Bersalin', `${shiftMatrices.vk.persen.toFixed(1)}% (${shiftMatrices.vk.terisi + shiftMatrices.vk.nihil} slot)`],
    ],
    theme: 'grid',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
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
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    margin: { left: 14, right: 14 },
  });

  // Page 2: Top Rujukan, 6 SKP, RTL & Tanda Tangan
  doc.addPage();
  const y2 = drawKopRsud(doc, pageW);

  autoTable(doc, {
    startY: y2,
    head: [['Kode SKP', 'Sasaran Keselamatan Pasien', 'Num/Denum', 'Capaian', 'Status']],
    body: analytics.skp6.map((s) => [s.kode, s.nama, `${s.res.num}/${s.res.denum}`, fmtMutu(s.res), fmtStatus(s.res)]),
    theme: 'grid',
    headStyles: { fillColor: primaryRgb, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    margin: { left: 14, right: 14 },
  });

  const lastY2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y2 + 40;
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
  doc.setTextColor(15, 23, 42);
  doc.text('Evaluasi & Rencana Tindak Lanjut (RTL / PDSA)', 14, lastY3 + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  const splitRtl = doc.splitTextToSize(rtlText || '-', pageW - 28);
  doc.text(splitRtl, 14, lastY3 + 13);

  const sigY = Math.min(248, lastY3 + 22 + splitRtl.length * 4.2);
  const colW = (pageW - 28) / 3;
  doc.setFontSize(7.8);
  doc.setTextColor(30, 41, 59);
  const cols = [
    { j: signers.jabatanKoordinator, n: signers.namaKoordinator, nip: signers.nipKoordinator },
    { j: signers.jabatanKetua, n: signers.namaKetua, nip: signers.nipKetua },
    { j: signers.jabatanKabid, n: signers.namaKabid, nip: signers.nipKabid },
  ];
  cols.forEach((c, idx) => {
    const cx = 14 + colW * idx + colW / 2;
    doc.setFont('helvetica', 'normal');
    doc.text(c.j, cx, sigY, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(c.n, cx, sigY + 18, { align: 'center' });
    if (c.nip) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.text(c.nip, cx, sigY + 22, { align: 'center' });
      doc.setFontSize(7.8);
    }
  });

  const safePeriod = analytics.meta.labelPeriode.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Laporan_SIM_PONEK_VK_${analytics.meta.cakupan}_${safePeriod}.pdf`);
}

export async function exportPonekPptx12Slides(
  analytics: PonekAnalyticsResult,
  signers: PonekReportSignatories,
  shiftMatrices: { ponek: PonekShiftMatrixUnit; vk: PonekShiftMatrixUnit },
  rtlText: string
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'SIM-YANMED RSUD Rengasdengklok';
  pptx.title = `Laporan SIM-PONEK & VK ${analytics.meta.labelPeriode}`;

  const isVkOnly = analytics.meta.cakupan === 'VK_BERSALIN';
  const primaryHex = isVkOnly ? '1D4ED8' : '059669';
  const darkHex = isVkOnly ? '1E3A8A' : '064E3B';
  const vkBlue = '1D4ED8';
  const scopeLabel = getPonekScopeLabel(analytics.meta.cakupan);
  const i8 = analytics.indikator8;

  const toRow = (cells: string[]): PptxGenJS.TableRow => cells.map((text) => ({ text }));

  const addHeader = (slide: PptxGenJS.Slide, num: string, title: string, accent = primaryHex) => {
    slide.background = { color: 'F8FAFC' };
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.72, fill: { color: accent } });
    slide.addText(`${num}. ${title}`, { x: 0.45, y: 0.14, w: 8.1, h: 0.44, fontSize: 17, bold: true, color: 'FFFFFF' });
    slide.addText(scopeLabel, { x: 8.2, y: 0.2, w: 1.4, h: 0.3, fontSize: 9, align: 'right', color: 'ECFDF5' });
    slide.addText(`RSUD Rengasdengklok · ${analytics.meta.labelPeriode}`, { x: 0.45, y: 5.28, w: 6, h: 0.25, fontSize: 8, color: '64748B' });
    slide.addText(`Slide ${parseInt(num, 10) + 1} / 12`, { x: 8.3, y: 5.28, w: 1.3, h: 0.25, fontSize: 8, align: 'right', color: '64748B' });
  };

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: darkHex };
  s1.addShape(pptx.ShapeType.rect, { x: 0, y: 4.95, w: 10, h: 0.675, fill: { color: primaryHex } });
  s1.addText('LAPORAN KINERJA & MUTU PELAYANAN', { x: 0.7, y: 1.35, w: 8.6, h: 0.4, fontSize: 14, bold: true, color: 'A7F3D0' });
  s1.addText(`SIM-PONEK & VK\n${scopeLabel}`, { x: 0.7, y: 1.85, w: 8.6, h: 1.4, fontSize: 34, bold: true, color: 'FFFFFF' });
  s1.addText(`UPTD RSUD Rengasdengklok · Kabupaten Karawang\nPeriode Laporan: ${analytics.meta.labelPeriode}`, { x: 0.7, y: 3.55, w: 8.6, h: 0.8, fontSize: 14, color: 'E2E8F0' });
  s1.addText(`${signers.namaKetua}  ·  ${signers.namaKoordinator}`, { x: 0.7, y: 5.1, w: 8.6, h: 0.35, fontSize: 11, color: 'FFFFFF' });

  // Slide 2: 01. Profil SDM & Sertifikasi PONEK
  const s2 = pptx.addSlide();
  addHeader(s2, '01', 'Profil SDM & Sertifikasi Tim PONEK');
  s2.addText(
    `Kompetensi Tim PONEK Terlatih (SPM 7): ${fmtMutu(i8.m7_timTerlatih)} (${i8.m7_timTerlatih.num}/${i8.m7_timTerlatih.denum} Bidan)`,
    { x: 0.45, y: 0.95, w: 9.1, h: 0.45, fontSize: 15, bold: true, color: '0F172A' }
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
    { x: 0.45, y: 1.55, w: 9.1, fontSize: 11, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 3: 02. Utilitas IGD Kebidanan / PONEK
  const s3 = pptx.addSlide();
  addHeader(s3, '02', 'Utilitas Pintu Utama IGD Kebidanan / PONEK');
  const pCards = [
    { l: 'Total Kunjungan', v: String(analytics.summary.totalPonek) },
    { l: 'Transfer ke VK', v: String(analytics.summary.totalTransferVk) },
    { l: 'Triase Merah', v: String(analytics.triasePonek.Merah) },
    { l: 'Triase Kuning / Hijau', v: `${analytics.triasePonek.Kuning} / ${analytics.triasePonek.Hijau}` },
  ];
  pCards.forEach((c, idx) => {
    const x = 0.45 + idx * 2.3;
    s3.addShape(pptx.ShapeType.rect, { x, y: 1.0, w: 2.15, h: 1.2, fill: { color: 'FFFFFF' }, line: { color: 'CBD5E1', pt: 0.75 } });
    s3.addText(c.l, { x: x + 0.15, y: 1.15, w: 1.85, h: 0.3, fontSize: 10, color: '475569' });
    s3.addText(c.v, { x: x + 0.15, y: 1.48, w: 1.85, h: 0.5, fontSize: 22, bold: true, color: primaryHex });
  });
  s3.addTable(
    [
      [{ text: 'Disposisi Akhir PONEK', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Jumlah', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      ...Object.entries(analytics.disposisiPonek).slice(0, 7).map(([k, v]) => toRow([k, String(v)])),
    ],
    { x: 0.45, y: 2.5, w: 9.1, fontSize: 10.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 4: 03. Utilitas Kamar Bersalin (VK)
  const s4 = pptx.addSlide();
  addHeader(s4, '03', 'Utilitas Kamar Bersalin (VK)', vkBlue);
  const vkCards = [
    { l: 'Total Kunjungan VK', v: String(analytics.summary.totalVk) },
    { l: 'Persalinan Definitif', v: String(analytics.summary.totalPersalinan) },
    { l: 'SC Rate (SPM 5)', v: fmtMutu(i8.m5_scRate) },
    { l: 'Status Kapasitas', v: '5 Bed Resmi' },
  ];
  vkCards.forEach((c, idx) => {
    const x = 0.45 + idx * 2.3;
    s4.addShape(pptx.ShapeType.rect, { x, y: 1.0, w: 2.15, h: 1.2, fill: { color: 'FFFFFF' }, line: { color: 'BFDBFE', pt: 0.75 } });
    s4.addText(c.l, { x: x + 0.15, y: 1.15, w: 1.85, h: 0.3, fontSize: 10, color: '475569' });
    s4.addText(c.v, { x: x + 0.15, y: 1.48, w: 1.85, h: 0.5, fontSize: 20, bold: true, color: vkBlue });
  });
  s4.addTable(
    [
      [{ text: 'Jenis Tindakan Persalinan', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Jumlah', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }],
      ...(analytics.jenisPersalinanVk.length > 0 ? analytics.jenisPersalinanVk.map((x) => toRow([x.name, String(x.value)])) : [toRow(['Belum ada data', '0'])]),
    ],
    { x: 0.45, y: 2.5, w: 9.1, fontSize: 10.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 5: 04. Register Kelahiran & Luaran Bayi
  const s5 = pptx.addSlide();
  addHeader(s5, '04', 'Register Kelahiran & Luaran Bayi', vkBlue);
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
    { x: 0.45, y: 1.05, w: 9.1, fontSize: 11, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 6: 05. Jejaring Rujukan & Top 10 ICD-10
  const s6 = pptx.addSlide();
  addHeader(s6, '05', 'Jejaring Rujukan & Top 10 ICD-10');
  s6.addTable(
    [
      [{ text: 'Top Jejaring Rujukan', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Kasus', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      ...(analytics.topRujukan.slice(0, 7).map((r) => toRow([r.nama, String(r.jumlah)]))),
    ],
    { x: 0.45, y: 1.0, w: 4.4, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  s6.addTable(
    [
      [{ text: 'Top Diagnosis ICD-10', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }, { text: 'Kasus', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }],
      ...(analytics.topIcd10.slice(0, 7).map((d) => toRow([d.diagnosis, String(d.jumlah)]))),
    ],
    { x: 5.1, y: 1.0, w: 4.45, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 7: 06. INM SC Emergensi <= 30 Menit
  const s7 = pptx.addSlide();
  addHeader(s7, '06', 'Capaian INM Waktu Tanggap SC Emergensi <= 30 Menit');
  s7.addText(fmtMutu(i8.m1_scCito), { x: 0.45, y: 1.1, w: 4, h: 1.2, fontSize: 48, bold: true, color: primaryHex });
  s7.addText(
    `Status: ${fmtStatus(i8.m1_scCito)}\nTercapai <= 30 mnt: ${i8.m1_scCito.num} dari ${i8.m1_scCito.denum} kasus SC Cito Kat I\nTarget Nasional (INM-04): >= 80%`,
    { x: 0.45, y: 2.35, w: 8.8, h: 1.3, fontSize: 14, color: '334155' }
  );
  s7.addText('Catatan: Apabila tidak terdapat kasus SC Cito Kat I pada periode ini, status otomatis tercatat sebagai TDD (Tidak Dapat Dinilai).', { x: 0.45, y: 4.1, w: 9, h: 0.5, fontSize: 10, italic: true, color: '64748B' });

  // Slide 8: 07. IMU PEB/Eklamsia & Response Time <= 5 Menit
  const s8 = pptx.addSlide();
  addHeader(s8, '07', 'IMU PEB/Eklamsia & Response Time <= 5 Menit');
  s8.addTable(
    [
      [{ text: 'Indikator', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Num/Denum', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Target', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Capaian', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Status', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      toRow(['IMU 2 · Penanganan PEB / Eklamsia Sesuai SPO', `${i8.m2_pebSpo.num}/${i8.m2_pebSpo.denum}`, '100%', fmtMutu(i8.m2_pebSpo), fmtStatus(i8.m2_pebSpo)]),
      toRow([`SPM 3 · Response Time <= 5 mnt (rata ${i8.m3_respTime.avgMenit ?? '-'} mnt)`, `${i8.m3_respTime.num}/${i8.m3_respTime.denum}`, '100%', fmtMutu(i8.m3_respTime), fmtStatus(i8.m3_respTime)]),
    ],
    { x: 0.45, y: 1.4, w: 9.1, fontSize: 12, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 9: 08. SPM Persalinan
  const s9 = pptx.addSlide();
  addHeader(s9, '08', 'SPM Persalinan (Kematian Ibu, Asuhan VK, IMD & KB)', vkBlue);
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
    { x: 0.45, y: 1.0, w: 9.1, fontSize: 10, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 10: 09. Kesiapan Kit PONEK & 6 SKP
  const s10 = pptx.addSlide();
  addHeader(s10, '09', 'Kesiapan Kit Emergency PONEK & 6 SKP');
  s10.addTable(
    [
      [{ text: 'Kit / Peralatan Emergency', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Siap', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      ...analytics.kesiapanKit.map((k) => toRow([k.item, k.persen === null ? 'TDD' : `${k.persen.toFixed(1)}% (${k.siap}/${k.total})`])),
    ],
    { x: 0.45, y: 1.05, w: 4.35, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  s10.addTable(
    [
      [{ text: 'Audit 6 SKP', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }, { text: 'Capaian', options: { bold: true, fill: { color: vkBlue }, color: 'FFFFFF' } }],
      ...analytics.skp6.map((s) => toRow([`${s.kode} · ${s.nama}`, fmtMutu(s.res)])),
    ],
    { x: 5.05, y: 1.05, w: 4.5, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );

  // Slide 11: 10. Matriks Kepatuhan 3 Shift Terpisah
  const s11 = pptx.addSlide();
  addHeader(s11, '10', 'Matriks Kepatuhan 3 Shift Terpisah (PONEK vs VK)');
  s11.addTable(
    [
      [{ text: 'Sub-Unit', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Ada Pasien', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Nihil', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Belum Isi', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }, { text: 'Kepatuhan', options: { bold: true, fill: { color: primaryHex }, color: 'FFFFFF' } }],
      toRow(['IGD Kebidanan / PONEK', String(shiftMatrices.ponek.terisi), String(shiftMatrices.ponek.nihil), String(shiftMatrices.ponek.belum), `${shiftMatrices.ponek.persen.toFixed(1)}%`]),
      toRow(['Kamar Bersalin (VK)', String(shiftMatrices.vk.terisi), String(shiftMatrices.vk.nihil), String(shiftMatrices.vk.belum), `${shiftMatrices.vk.persen.toFixed(1)}%`]),
    ],
    { x: 0.45, y: 1.35, w: 9.1, fontSize: 12, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
  );
  s11.addText('Jadwal Shift: SIF 1 Pagi (07:30–14:00)  ·  SIF 2 Sore (14:00–20:30)  ·  SIF 3 Malam (20:30–07:30)', { x: 0.45, y: 3.1, w: 9.1, h: 0.4, fontSize: 11, color: '475569' });

  // Slide 12: 11. Kendala, Code Green Drill & RTL PDSA
  const s12 = pptx.addSlide();
  addHeader(s12, '11', 'Kendala Layanan, Code Green Drill & RTL PDSA');
  s12.addShape(pptx.ShapeType.rect, { x: 0.45, y: 1.0, w: 9.1, h: 2.1, fill: { color: 'FFFFFF' }, line: { color: 'CBD5E1', pt: 0.75 } });
  s12.addText('Ringkasan Evaluasi & RTL PDSA', { x: 0.65, y: 1.15, w: 8.7, h: 0.35, fontSize: 12, bold: true, color: primaryHex });
  s12.addText(rtlText || 'Tidak ada catatan evaluasi tambahan.', { x: 0.65, y: 1.55, w: 8.7, h: 1.35, fontSize: 10.5, color: '334155', valign: 'top' });

  const drills = analytics.kendalaRtl.slice(0, 4);
  if (drills.length > 0) {
    s12.addTable(
      [
        [{ text: 'Tipe', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }, { text: 'Judul', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }, { text: 'Status', options: { bold: true, fill: { color: '1E293B' }, color: 'FFFFFF' } }],
        ...drills.map((d) => toRow([d.tipeRecord === 'CODE_GREEN_DRILL' ? 'Code Green Drill' : 'Kendala / RTL', d.judulAtauNama, d.statusRtl])),
      ],
      { x: 0.45, y: 3.3, w: 9.1, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' }, fill: { color: 'FFFFFF' } }
    );
  }

  const safePeriod = analytics.meta.labelPeriode.replace(/[^a-zA-Z0-9]+/g, '_');
  await pptx.writeFile({ fileName: `Presentasi_SIM_PONEK_VK_${analytics.meta.cakupan}_${safePeriod}_12Slide.pptx` });
}
