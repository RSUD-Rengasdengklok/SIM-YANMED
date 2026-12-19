import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import type { RanapAnalyticsResult, RanapSettings, UserProfile } from '../shared/types';
import { formatIndoDateTime } from '../shared/dateUtils';

export function exportRanapExcel(analytics: RanapAnalyticsResult, settings: RanapSettings): void {
  const wb = XLSX.utils.book_new();
  const eff = analytics.efficiency;

  const summaryRows = [
    ['RSUD RENGASDENGKLOK — LAPORAN EFISIENSI & MUTU RAWAT INAP (SIM-RANAP)'],
    ['Cakupan', analytics.scopeLabel],
    ['Periode', analytics.periodLabel],
    ['Catatan Privasi', 'Data agregat teranonimisasi sesuai UU PDP'],
    [],
    ['Indikator Efisiensi', 'Nilai', 'Satuan', 'Standar Ideal'],
    ['BOR (Bed Occupancy Rate)', eff.bor, '%', `${settings.borMin} - ${settings.borMax}%`],
    ['ALOS (Average Length of Stay)', eff.alos, 'Hari', `${settings.alosMin} - ${settings.alosMax} Hari`],
    ['TOI (Turn Over Interval)', eff.toi, 'Hari', `${settings.toiMin} - ${settings.toiMax} Hari`],
    ['BTO (Bed Turn Over)', eff.bto, 'Kali/Periode', `${settings.btoMinThn} - ${settings.btoMaxThn} Kali/Thn`],
    ['BTO (Setahunkan)', eff.btoAnnualized, 'Kali/Tahun', `${settings.btoMinThn} - ${settings.btoMaxThn} Kali/Thn`],
    ['NDR (Net Death Rate)', eff.ndr, 'Permil (‰)', `<= ${settings.ndrMaxPermil} ‰`],
    ['GDR (Gross Death Rate)', eff.gdr, 'Permil (‰)', `<= ${settings.gdrMaxPermil} ‰`],
    ['Total Tempat Tidur', eff.jumlahBed, 'Bed', 'SK Dir. 123 Bed'],
    ['Hari Perawatan', eff.hariPerawatan, 'Hari', '-'],
    ['Pasien Masuk', eff.pasienMasuk, 'Pasien', '-'],
    ['Pasien Keluar Total', eff.pasienKeluarTotal, 'Pasien', '-'],
    ['Daerah Efisien Barber-Johnson', analytics.barberJohnsonPoint.inEfficientRegion ? 'EFISIEN' : 'PERLU EVALUASI', '-', 'BOR 60-85%, TOI 1-3, ALOS 3-9'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Ringkasan Efisiensi');

  const zoneRows = [
    ['Kode', 'Zona', 'Total Bed', 'Terisi Saat Ini', 'Admisi', 'Pulang', 'BOR %', 'ALOS (hr)', 'TOI (hr)', 'BTO', 'NDR (‰)', 'GDR (‰)'],
    ...analytics.byZone.map((z) => [z.kodeZona, z.namaZona, z.totalBed, z.aktif, z.admisi, z.pulang, z.bor, z.alos, z.toi, z.bto, z.ndr, z.gdr]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(zoneRows), 'Perbandingan 5 Zona');

  const indRows = [
    ['Kode', 'Kategori', 'Indikator Mutu', 'Numerator', 'Denominator', 'Capaian %', 'Target', 'Status'],
    ...analytics.indicators.map((i) => [i.kode, i.kategori, i.nama, i.numerator, i.denominator, i.capaian, i.targetLabel, i.status]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(indRows), '10 Indikator Mutu');

  const monthlyRows = [
    ['Bulan', 'Admisi', 'Pulang', 'Hari Perawatan', 'BOR %', 'ALOS', 'TOI', 'BTO', 'NDR ‰', 'GDR ‰', 'Transfer <=60m %', 'Pulang <=120m %', 'Visite %', 'Asesmen 24J %', 'APS', 'HAIs', 'Meninggal'],
    ...analytics.monthly.map((m) => [
      m.label, m.admisi, m.pulang, m.hariPerawatan, m.bor, m.alos, m.toi, m.bto, m.ndr, m.gdr,
      m.transferPatuhPct, m.pulangPatuhPct, m.visitePatuhPct, m.asesmen24JPct, m.apsCount, m.haisCount, m.meninggalCount,
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(monthlyRows), 'Tren Bulanan');

  const icdRows = [
    ['Peringkat', 'Kode ICD-10', 'Diagnosis', 'Jumlah Kasus'],
    ...analytics.topIcd10.map((x, idx) => [idx + 1, x.kode, x.nama, x.jumlah]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(icdRows), 'Top 10 ICD-10');

  XLSX.writeFile(wb, `Laporan_Rawat_Inap_${analytics.periodLabel.replace(/\s+/g, '_')}.xlsx`);
}

export function exportRanapPdf(
  analytics: RanapAnalyticsResult,
  settings: RanapSettings,
  user: UserProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const eff = analytics.efficiency;
  const printedAt = formatIndoDateTime(new Date().toISOString());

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
  doc.text('Instalasi Rawat Inap (SK Dir. No. 000.8.1.1/337/RSUD-Rdk/XI/2026) · Data Agregat Teranonimisasi', 105, 24.5, { align: 'center' });
  doc.setDrawColor(21, 128, 61);
  doc.setLineWidth(0.7);
  doc.line(14, 27.5, 196, 27.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 30, 23);
  doc.text('LAPORAN EFISIENSI BARBER-JOHNSON & MUTU RAWAT INAP', 105, 35, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Cakupan: ${analytics.scopeLabel}  |  Periode: ${analytics.periodLabel}  |  Dicetak: ${printedAt}`, 105, 40.5, { align: 'center' });

  autoTable(doc, {
    startY: 46,
    head: [['Indikator Efisiensi', 'Capaian', 'Standar Ideal', 'Evaluasi']],
    body: [
      ['BOR (Bed Occupancy Rate)', `${eff.bor}%`, `${settings.borMin}% – ${settings.borMax}%`, eff.bor >= settings.borMin && eff.bor <= settings.borMax ? 'IDEAL' : 'EVALUASI'],
      ['ALOS (Average Length of Stay)', `${eff.alos} hari`, `${settings.alosMin} – ${settings.alosMax} hari`, eff.alos >= settings.alosMin && eff.alos <= settings.alosMax ? 'IDEAL' : 'EVALUASI'],
      ['TOI (Turn Over Interval)', `${eff.toi} hari`, `${settings.toiMin} – ${settings.toiMax} hari`, eff.toi >= settings.toiMin && eff.toi <= settings.toiMax ? 'IDEAL' : 'EVALUASI'],
      ['BTO (Bed Turn Over / Setahunkan)', `${eff.bto}x (${eff.btoAnnualized}x/thn)`, `${settings.btoMinThn} – ${settings.btoMaxThn}x/thn`, eff.btoAnnualized >= settings.btoMinThn && eff.btoAnnualized <= settings.btoMaxThn ? 'IDEAL' : 'EVALUASI'],
      ['NDR (Net Death Rate >= 48 Jam)', `${eff.ndr}‰`, `<= ${settings.ndrMaxPermil}‰`, eff.ndr <= settings.ndrMaxPermil ? 'TERCAPAI' : 'EVALUASI'],
      ['GDR (Gross Death Rate)', `${eff.gdr}‰`, `<= ${settings.gdrMaxPermil}‰`, eff.gdr <= settings.gdrMaxPermil ? 'TERCAPAI' : 'EVALUASI'],
    ],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 8.5, cellPadding: 2.3 },
  });

  const y1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
  autoTable(doc, {
    startY: y1 + 6,
    head: [['Zona', 'Bed', 'Aktif', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'NDR ‰', 'GDR ‰']],
    body: analytics.byZone.map((z) => [
      z.namaZona, String(z.totalBed), String(z.aktif), String(z.admisi), String(z.pulang),
      `${z.bor}%`, String(z.alos), String(z.toi), String(z.ndr), String(z.gdr),
    ]),
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.5, cellPadding: 2 },
  });

  const y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  autoTable(doc, {
    startY: y2 + 6,
    head: [['Kat.', 'Indikator Mutu Rawat Inap', 'N / D', 'Capaian', 'Target', 'Status']],
    body: analytics.indicators.map((i) => [
      i.kategori, i.nama, `${i.numerator}/${i.denominator}`, `${i.capaian}%`, i.targetLabel, i.status,
    ]),
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.5, cellPadding: 1.9 },
  });

  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 30, 23);
  doc.text('TOP 10 DIAGNOSIS ICD-10 & REKAPITULASI BULANAN', 14, 18);

  autoTable(doc, {
    startY: 23,
    head: [['No', 'Kode ICD-10', 'Diagnosis', 'Kasus']],
    body: (analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data', jumlah: 0 }]).map((x, idx) => [
      String(idx + 1), x.kode, x.nama, String(x.jumlah),
    ]),
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  const y3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90;
  autoTable(doc, {
    startY: y3 + 6,
    head: [['Bulan', 'Admisi', 'Pulang', 'Hari Rwt', 'BOR %', 'ALOS', 'TOI', 'Visite %', 'Asesmen %']],
    body: analytics.monthly.map((m) => [
      m.shortLabel, String(m.admisi), String(m.pulang), String(m.hariPerawatan),
      `${m.bor}%`, String(m.alos), String(m.toi), `${m.visitePatuhPct}%`, `${m.asesmen24JPct}%`,
    ]),
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.5, cellPadding: 1.8 },
  });

  const y4 = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 190) + 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Penanggung Jawab Laporan,`, 150, y4);
  doc.setFont('helvetica', 'bold');
  doc.text(user.namaLengkap, 150, y4 + 18);
  doc.setFont('helvetica', 'normal');
  doc.text(user.jabatan || 'Instalasi Rawat Inap', 150, y4 + 23);

  doc.save(`Laporan_Rawat_Inap_${analytics.periodLabel.replace(/\s+/g, '_')}.pdf`);
}

export async function exportRanapPptx(
  analytics: RanapAnalyticsResult,
  settings: RanapSettings,
  user: UserProfile
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  const eff = analytics.efficiency;
  const PRIMARY = '064E3B';
  const ACCENT = '15803D';

  const headerBar = (slide: PptxGenJS.Slide, title: string, subtitle: string) => {
    slide.addShape('rect', { x: 0, y: 0, w: 10, h: 0.95, fill: { color: PRIMARY } });
    slide.addText(title, { x: 0.45, y: 0.16, w: 9.1, h: 0.38, fontSize: 18, bold: true, color: 'FFFFFF' });
    slide.addText(subtitle, { x: 0.45, y: 0.55, w: 9.1, h: 0.25, fontSize: 10, color: 'D1FAE5' });
  };

  // Slide 1: Cover
  const s1 = pptx.addSlide();
  s1.background = { color: PRIMARY };
  s1.addText('RSUD RENGASDENGKLOK · KABUPATEN KARAWANG', { x: 0.6, y: 1.4, w: 8.8, h: 0.4, fontSize: 13, bold: true, color: '86EFAC' });
  s1.addText('Laporan Efisiensi & Mutu\nInstalasi Rawat Inap', { x: 0.6, y: 1.95, w: 8.8, h: 1.4, fontSize: 34, bold: true, color: 'FFFFFF' });
  s1.addText(`${analytics.scopeLabel} · ${analytics.periodLabel}`, { x: 0.6, y: 3.55, w: 8.8, h: 0.4, fontSize: 15, color: 'D1FAE5' });
  s1.addText(`Disusun oleh: ${user.namaLengkap} · Referensi SK Dir. 000.8.1.1/337/RSUD-Rdk/XI/2026 (123 Bed)`, { x: 0.6, y: 4.85, w: 8.8, h: 0.35, fontSize: 10, color: 'A7F3D0' });

  // Slide 2: Ringkasan Eksekutif
  const s2 = pptx.addSlide();
  headerBar(s2, 'Ringkasan Eksekutif', `${analytics.scopeLabel} · ${analytics.periodLabel}`);
  const cards = [
    ['BOR', `${eff.bor}%`, `Ideal ${settings.borMin}-${settings.borMax}%`],
    ['ALOS', `${eff.alos} hr`, `Ideal ${settings.alosMin}-${settings.alosMax} hr`],
    ['TOI', `${eff.toi} hr`, `Ideal ${settings.toiMin}-${settings.toiMax} hr`],
    ['BTO (Thn)', `${eff.btoAnnualized}x`, `Ideal ${settings.btoMinThn}-${settings.btoMaxThn}x`],
    ['NDR', `${eff.ndr}‰`, `Maks ${settings.ndrMaxPermil}‰`],
    ['GDR', `${eff.gdr}‰`, `Maks ${settings.gdrMaxPermil}‰`],
  ];
  cards.forEach(([k, v, sub], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * 3.05;
    const y = 1.4 + row * 1.7;
    s2.addShape('roundRect', { x, y, w: 2.85, h: 1.45, fill: { color: 'F3FAF5' }, line: { color: 'C6E4D0', width: 1 } });
    s2.addText(k, { x: x + 0.2, y: y + 0.16, w: 2.45, h: 0.3, fontSize: 12, bold: true, color: ACCENT });
    s2.addText(v, { x: x + 0.2, y: y + 0.52, w: 2.45, h: 0.48, fontSize: 26, bold: true, color: '0F1E17' });
    s2.addText(sub, { x: x + 0.2, y: y + 1.05, w: 2.45, h: 0.25, fontSize: 10, color: '55695E' });
  });

  // Slide 3: Posisi Barber-Johnson
  const s3 = pptx.addSlide();
  headerBar(s3, 'Evaluasi Diagram Barber-Johnson', 'Analisis posisi daerah efisien rumah sakit');
  const bj = analytics.barberJohnsonPoint;
  s3.addText(
    `Titik Capaian: TOI = ${bj.toi} hari, ALOS = ${bj.alos} hari, BOR = ${bj.bor}%, BTO (setahunkan) = ${bj.btoAnnualized}x/thn\n` +
    `Status Daerah Efisien: ${bj.inEfficientRegion ? 'BERADA DI DALAM DAERAH EFISIEN' : 'PERLU EVALUASI EFISIENSI'}`,
    { x: 0.6, y: 1.35, w: 8.8, h: 0.85, fontSize: 14, bold: true, color: bj.inEfficientRegion ? ACCENT : 'B45309' }
  );
  s3.addTable(
    [
      ['Parameter', 'Nilai Aktual', 'Batas Ideal Barber-Johnson'],
      ['BOR (Bed Occupancy Rate)', `${eff.bor}%`, `${settings.borMin}% – ${settings.borMax}%`],
      ['ALOS (Lama Dirawat)', `${eff.alos} hari`, `${settings.alosMin} – ${settings.alosMax} hari`],
      ['TOI (Tempat Tidur Kosong)', `${eff.toi} hari`, `${settings.toiMin} – ${settings.toiMax} hari`],
      ['BTO (Frekuensi Pemakaian)', `${eff.btoAnnualized}x / tahun`, `${settings.btoMinThn} – ${settings.btoMaxThn}x / tahun`],
    ].map((r) => r.map((c) => ({ text: c }))),
    { x: 0.6, y: 2.35, w: 8.8, fontSize: 12, border: { type: 'solid', color: 'DCE5DF', pt: 1 } }
  );

  // Slide 4: Performa 5 Zona
  const s4 = pptx.addSlide();
  headerBar(s4, 'Performa 5 Zona Rawat Inap', 'Kapasitas 123 tempat tidur (SK Dir. 000.8.1.1/337/RSUD-Rdk/XI/2026)');
  s4.addTable(
    [
      ['Zona', 'Bed', 'Aktif', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'NDR ‰', 'GDR ‰'],
      ...analytics.byZone.map((z) => [z.namaZona, String(z.totalBed), String(z.aktif), String(z.admisi), String(z.pulang), `${z.bor}%`, String(z.alos), String(z.toi), String(z.ndr), String(z.gdr)]),
    ].map((r) => r.map((c) => ({ text: c }))),
    { x: 0.45, y: 1.35, w: 9.1, fontSize: 10.5, border: { type: 'solid', color: 'DCE5DF', pt: 1 } }
  );

  // Slide 5: 10 Indikator Mutu
  const s5 = pptx.addSlide();
  headerBar(s5, '10 Indikator Mutu Rawat Inap', 'IMP-U, INM, SPM, dan Perdir Standar Pelayanan');
  s5.addTable(
    [
      ['Kat.', 'Indikator Mutu', 'N/D', 'Capaian', 'Target', 'Status'],
      ...analytics.indicators.map((i) => [i.kategori, i.nama, `${i.numerator}/${i.denominator}`, `${i.capaian}%`, i.targetLabel, i.status]),
    ].map((r) => r.map((c) => ({ text: c }))),
    { x: 0.45, y: 1.25, w: 9.1, fontSize: 9.5, border: { type: 'solid', color: 'DCE5DF', pt: 1 } }
  );

  // Slide 6: Top 10 ICD-10
  const s6 = pptx.addSlide();
  headerBar(s6, 'Top 10 Diagnosis ICD-10', `Periode ${analytics.periodLabel}`);
  s6.addTable(
    [
      ['No', 'Kode ICD-10', 'Diagnosis', 'Jumlah Kasus'],
      ...(analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data', jumlah: 0 }]).map((x, idx) => [String(idx + 1), x.kode, x.nama, String(x.jumlah)]),
    ].map((r) => r.map((c) => ({ text: c }))),
    { x: 0.6, y: 1.3, w: 8.8, fontSize: 10.5, border: { type: 'solid', color: 'DCE5DF', pt: 1 } }
  );

  // Slide 7: Tren Bulanan
  const s7 = pptx.addSlide();
  headerBar(s7, 'Tren Bulanan Rawat Inap', `Januari – Desember (${analytics.periodLabel})`);
  s7.addTable(
    [
      ['Bulan', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'Visite %', 'Asesmen %'],
      ...analytics.monthly.map((m) => [m.shortLabel, String(m.admisi), String(m.pulang), `${m.bor}%`, String(m.alos), String(m.toi), `${m.visitePatuhPct}%`, `${m.asesmen24JPct}%`]),
    ].map((r) => r.map((c) => ({ text: c }))),
    { x: 0.45, y: 1.25, w: 9.1, fontSize: 9.5, border: { type: 'solid', color: 'DCE5DF', pt: 1 } }
  );

  // Slide 8: Distribusi Jaminan, Asal & Cara Keluar
  const s8 = pptx.addSlide();
  headerBar(s8, 'Distribusi Jaminan & Alur Pasien', 'Ringkasan jaminan (termasuk UHC / Karawang Sehat), asal masuk, dan cara keluar');
  const distRows = [
    ...analytics.byJaminan.slice(0, 6).map((x) => ['Jaminan', x.label, String(x.jumlah)]),
    ...analytics.byAsalMasuk.slice(0, 5).map((x) => ['Asal Masuk', x.label, String(x.jumlah)]),
  ];
  s8.addTable(
    [['Kelompok', 'Kategori', 'Jumlah'], ...(distRows.length ? distRows : [['-', 'Belum ada data', '0']])].map((r) => r.map((c) => ({ text: c }))),
    { x: 0.6, y: 1.35, w: 8.8, fontSize: 10.5, border: { type: 'solid', color: 'DCE5DF', pt: 1 } }
  );

  // Slide 9: Evaluasi & Rekomendasi
  const s9 = pptx.addSlide();
  headerBar(s9, 'Rekomendasi & Tindak Lanjut', 'Fokus peningkatan mutu dan efisiensi Rawat Inap');
  const recs = [
    `BOR aktual ${eff.bor}% (ideal ${settings.borMin}-${settings.borMax}%): optimalkan rotasi bed & percepat pembersihan kamar pasca pulang.`,
    `Transfer pasien baru & dokumen pulang dipantau ketat pada target <= ${settings.targetTransferMenit} mnt dan <= ${settings.targetPulangMenit} mnt.`,
    `Pastikan seluruh 5 zona mengonfirmasi sensus 3 shift harian tepat waktu serta menjaga kepatuhan visite DPJP 06:00–14:00 WIB.`,
    `Pengelolaan risiko jatuh, identifikasi pasien, dan surveilans PPI dilakukan konsisten pada setiap episode rawat.`,
  ];
  recs.forEach((txt, i) => {
    s9.addText(`${i + 1}.  ${txt}`, { x: 0.6, y: 1.5 + i * 0.85, w: 8.8, h: 0.7, fontSize: 13, color: '0F1E17' });
  });

  // Slide 10: Penutup
  const s10 = pptx.addSlide();
  s10.background = { color: PRIMARY };
  s10.addText('Terima Kasih', { x: 0.6, y: 2.0, w: 8.8, h: 0.8, fontSize: 36, bold: true, color: 'FFFFFF', align: 'center' });
  s10.addText('RSUD Rengasdengklok · SIM-YANMED & Penunjang Medis\nData agregat teranonimisasi sesuai ketentuan UU PDP', { x: 0.6, y: 2.9, w: 8.8, h: 0.9, fontSize: 13, color: 'D1FAE5', align: 'center' });

  await pptx.writeFile({ fileName: `Presentasi_Rawat_Inap_${analytics.periodLabel.replace(/\s+/g, '_')}.pptx` });
}
