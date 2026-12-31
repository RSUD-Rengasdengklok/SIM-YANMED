import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import type {
  RanapAnalyticsResult,
  RanapBayiRawatGabung,
  RanapReportSignatories,
  RanapSettings,
  UserProfile,
} from '../shared/types';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import {
  addOfficialPptxContentHeader,
  addOfficialPptxCoverLogos,
  addOfficialPptxFooter,
  drawOfficialRsudKopPdf,
  drawOfficialSignaturePdf,
  getOfficialLogosDataUrls,
} from './officialLetterhead';

export function buildDefaultRanapSignatories(
  user: UserProfile,
  rtlAuto: string
): RanapReportSignatories {
  return {
    jabatanPembuat: user.jabatan || 'Kepala Instalasi Rawat Inap',
    namaPembuat: user.namaLengkap || 'Petugas Rawat Inap',
    nipPembuat: '',
    jabatanMengetahui: 'Kepala Bidang Pelayanan Medis & Keperawatan',
    namaMengetahui: 'dr. Hj. Siti Rahmawati, MARS',
    nipMengetahui: '',
    rtlPdsa: rtlAuto,
  };
}

export function exportRanapExcel(
  analytics: RanapAnalyticsResult,
  settings: RanapSettings,
  bayiList: RanapBayiRawatGabung[] = []
): void {
  const wb = XLSX.utils.book_new();
  const eff = analytics.efficiency;
  const bayi = analytics.bayiRawatGabung;
  const sensus = analytics.sensusCompliance;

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
    ['Kepatuhan Sensus Shift (SHRI)', sensus.pct, '%', `${sensus.filled}/${sensus.expected} shift (Target >= 95%)`],
    ['Basis Hari Perawatan (HP)', sensus.hpSource, '-', `Total HP: ${eff.hariPerawatan} hari`],
    ['Total Tempat Tidur', eff.jumlahBed, 'Bed', `SK Dir. ${eff.jumlahBed} Bed`],
    ['Hari Perawatan', eff.hariPerawatan, 'Hari', '-'],
    ['Pasien Masuk', eff.pasienMasuk, 'Pasien', '-'],
    ['Pasien Keluar Total', eff.pasienKeluarTotal, 'Pasien', '-'],
    ['Daerah Efisien Barber-Johnson', analytics.barberJohnsonPoint.inEfficientRegion ? 'EFISIEN' : 'PERLU EVALUASI', '-', 'BOR 60-85%, TOI 1-3, ALOS 3-9'],
    [],
    ['BAYI RAWAT GABUNG (NON-BOR KEMENKES)', '', '', ''],
    ['Aktif Saat Ini', bayi.aktifSaatIni, 'Bayi', 'Non-BOR'],
    ['Total Periode', bayi.totalPeriode, 'Bayi', `Normal: ${bayi.normalPeriode}, SC: ${bayi.scPeriode}`],
    ['Pulang Bersama Ibu', bayi.pulangBersamaIbu, 'Bayi', '-'],
    ['Eskalasi Perinatologi', bayi.pindahPerina, 'Bayi', '-'],
    ['Eskalasi NICU', bayi.pindahNicu, 'Bayi', '-'],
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

  const asesmenRows = [
    ['Bulan', 'Numerator (Patuh)', 'Denominator (Total)', 'Capaian (%)', 'Target (%)', 'Status'],
    ...analytics.asesmenAwalMonthly.map((m) => [
      m.shortLabel,
      m.num,
      m.denum,
      m.denum > 0 ? m.pct : '-',
      m.target,
      m.status || '-',
    ]),
    [
      'TOTAL',
      analytics.asesmenAwalTotal.num,
      analytics.asesmenAwalTotal.denum,
      analytics.asesmenAwalTotal.denum > 0 ? analytics.asesmenAwalTotal.pct : '-',
      analytics.asesmenAwalTotal.target,
      analytics.asesmenAwalTotal.status || '-',
    ],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(asesmenRows), 'Asesmen Awal 24J');

  const icdRows = [
    ['Peringkat', 'Kode ICD-10', 'Diagnosis', 'Jumlah Kasus'],
    ...analytics.topIcd10.map((x, idx) => [idx + 1, x.kode, x.nama, x.jumlah]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(icdRows), 'Top 10 ICD-10');

  const bayiRows = [
    ['ID', 'Zona', 'Kamar', 'Bed', 'Jenis Kelamin', 'Cara Lahir', 'Berat (gr)', 'Tgl Lahir', 'Status Bayi', 'Tgl Keluar', 'Alasan Status'],
    ...bayiList.map((b) => [
      b.id,
      b.namaZona,
      b.noKamar,
      b.noBed,
      b.jenisKelamin,
      b.caraLahir,
      b.beratLahirGram,
      formatDmy(b.tglLahir),
      b.statusBayi,
      b.tglKeluar ? formatDmy(b.tglKeluar) : '-',
      b.alasanStatus || '-',
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bayiRows), 'Bayi Rawat Gabung');

  XLSX.writeFile(wb, `Laporan_Rawat_Inap_${analytics.periodLabel.replace(/\s+/g, '_')}.xlsx`);
}

export async function exportRanapPdf(
  analytics: RanapAnalyticsResult,
  settings: RanapSettings,
  user: UserProfile,
  signatories?: RanapReportSignatories
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const eff = analytics.efficiency;
  const bayi = analytics.bayiRawatGabung;
  const sensus = analytics.sensusCompliance;
  const sig = signatories || buildDefaultRanapSignatories(user, analytics.rtlAuto);
  const printedAt = formatIndoDateTime(new Date().toISOString());

  const startY = drawOfficialRsudKopPdf(doc, logos, {
    reportTitle: 'Laporan Efisiensi Barber-Johnson & Mutu Rawat Inap',
    unitName: `Instalasi Rawat Inap · ${analytics.scopeLabel}`,
    periodLabel: analytics.periodLabel,
    printedAt,
    extraMeta: `SK Dir. ${eff.jumlahBed} Bed · Data Agregat Tanpa Identitas Pasien`,
  });

  autoTable(doc, {
    startY,
    head: [['Indikator Efisiensi & Sensus', 'Capaian', 'Standar Ideal', 'Evaluasi']],
    body: [
      ['BOR (Bed Occupancy Rate)', `${eff.bor}%`, `${settings.borMin}% – ${settings.borMax}%`, eff.bor >= settings.borMin && eff.bor <= settings.borMax ? 'IDEAL' : 'EVALUASI'],
      ['ALOS (Average Length of Stay)', `${eff.alos} hari`, `${settings.alosMin} – ${settings.alosMax} hari`, eff.alos >= settings.alosMin && eff.alos <= settings.alosMax ? 'IDEAL' : 'EVALUASI'],
      ['TOI (Turn Over Interval)', `${eff.toi} hari`, `${settings.toiMin} – ${settings.toiMax} hari`, eff.toi >= settings.toiMin && eff.toi <= settings.toiMax ? 'IDEAL' : 'EVALUASI'],
      ['BTO (Bed Turn Over / Setahunkan)', `${eff.bto}x (${eff.btoAnnualized}x/thn)`, `${settings.btoMinThn} – ${settings.btoMaxThn}x/thn`, eff.btoAnnualized >= settings.btoMinThn && eff.btoAnnualized <= settings.btoMaxThn ? 'IDEAL' : 'EVALUASI'],
      ['NDR (Net Death Rate >= 48 Jam)', `${eff.ndr}‰`, `<= ${settings.ndrMaxPermil}‰`, eff.ndr <= settings.ndrMaxPermil ? 'TERCAPAI' : 'EVALUASI'],
      ['GDR (Gross Death Rate)', `${eff.gdr}‰`, `<= ${settings.gdrMaxPermil}‰`, eff.gdr <= settings.gdrMaxPermil ? 'TERCAPAI' : 'EVALUASI'],
      ['Kepatuhan Sensus Shift (SHRI)', `${sensus.pct}% (${sensus.filled}/${sensus.expected})`, '>= 95%', sensus.pct >= 95 ? 'TERCAPAI' : 'EVALUASI'],
    ],
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.8, cellPadding: 1.8 },
    margin: { left: 14, right: 14 },
  });

  const y1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 105;
  autoTable(doc, {
    startY: y1 + 4.5,
    head: [['Zona', 'Bed', 'Aktif', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'NDR ‰', 'GDR ‰']],
    body: analytics.byZone.map((z) => [
      z.namaZona, String(z.totalBed), String(z.aktif), String(z.admisi), String(z.pulang),
      `${z.bor}%`, String(z.alos), String(z.toi), String(z.ndr), String(z.gdr),
    ]),
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    margin: { left: 14, right: 14 },
  });

  const y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 155;
  autoTable(doc, {
    startY: y2 + 4.5,
    head: [['Kat.', 'Indikator Mutu Rawat Inap', 'N / D', 'Capaian', 'Target', 'Status']],
    body: analytics.indicators.map((i) => [
      i.kategori, i.nama, `${i.numerator}/${i.denominator}`, `${i.capaian}%`, i.targetLabel, i.status,
    ]),
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.2, cellPadding: 1.6 },
    margin: { left: 14, right: 14 },
  });

  const yBayi = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 225;
  autoTable(doc, {
    startY: yBayi + 4.5,
    head: [['Bayi Rawat Gabung (Non-BOR Kemenkes)', 'Aktif', 'Total Periode', 'Normal / SC', 'Pulang Ibu', 'Perina / NICU', 'Rujuk / Mati']],
    body: [[
      'Catatan Terpisah dari BOR Dewasa',
      String(bayi.aktifSaatIni),
      String(bayi.totalPeriode),
      `${bayi.normalPeriode} / ${bayi.scPeriode}`,
      String(bayi.pulangBersamaIbu),
      `${bayi.pindahPerina} / ${bayi.pindahNicu}`,
      `${bayi.dirujuk} / ${bayi.meninggal}`,
    ]],
    headStyles: { fillColor: [190, 24, 93] },
    styles: { fontSize: 7.4, cellPadding: 1.8 },
    margin: { left: 14, right: 14 },
  });

  // Page 2: Top 10 ICD-10 + Rekapitulasi Bulanan + RTL PDSA + Official Dual Signatures
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(6, 78, 59);
  doc.text('TOP 10 DIAGNOSIS ICD-10 & REKAPITULASI BULANAN RAWAT INAP', 14, 16);

  autoTable(doc, {
    startY: 20,
    head: [['No', 'Kode ICD-10', 'Diagnosis', 'Kasus']],
    body: (analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data', jumlah: 0 }]).map((x, idx) => [
      String(idx + 1), x.kode, x.nama, String(x.jumlah),
    ]),
    headStyles: { fillColor: [6, 78, 59] },
    styles: { fontSize: 7.8, cellPadding: 1.8 },
    margin: { left: 14, right: 14 },
  });

  const y3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 85;
  autoTable(doc, {
    startY: y3 + 5,
    head: [['Bulan', 'Admisi', 'Pulang', 'Hari Rwt', 'BOR %', 'ALOS', 'TOI', 'Visite %', 'Asesmen %']],
    body: analytics.monthly.map((m) => [
      m.shortLabel, String(m.admisi), String(m.pulang), String(m.hariPerawatan),
      `${m.bor}%`, String(m.alos), String(m.toi), `${m.visitePatuhPct}%`, `${m.asesmen24JPct}%`,
    ]),
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 7.3, cellPadding: 1.6 },
    margin: { left: 14, right: 14 },
  });

  const yRtl = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 175) + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 78, 59);
  doc.text('ANALISIS MUTU & RENCANA TINDAK LANJUT (RTL PDSA)', 14, yRtl);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  const rtlText = (sig.rtlPdsa || analytics.rtlAuto || '').trim();
  const rtlLines = doc.splitTextToSize(rtlText, 182);
  doc.text(rtlLines.slice(0, 8), 14, yRtl + 5);

  const todayText = formatDmy(new Date().toISOString().slice(0, 10));
  const afterRtlY = yRtl + 7 + Math.min(rtlLines.length, 8) * 4;
  drawOfficialSignaturePdf(
    doc,
    afterRtlY,
    {
      mengetahuiJabatan: sig.jabatanMengetahui || 'Kepala Bidang Pelayanan Medis & Keperawatan',
      mengetahuiNama: sig.namaMengetahui || '-',
      mengetahuiNip: sig.nipMengetahui ? (sig.nipMengetahui.startsWith('NIP') ? sig.nipMengetahui : `NIP. ${sig.nipMengetahui}`) : '',
      pembuatJabatan: sig.jabatanPembuat || user.jabatan || 'Kepala Instalasi Rawat Inap',
      pembuatNama: sig.namaPembuat || user.namaLengkap,
      pembuatNip: sig.nipPembuat ? (sig.nipPembuat.startsWith('NIP') ? sig.nipPembuat : `NIP. ${sig.nipPembuat}`) : '',
    },
    todayText
  );

  doc.save(`Laporan_Rawat_Inap_${analytics.periodLabel.replace(/\s+/g, '_')}.pdf`);
}

export async function exportRanapPptx(
  analytics: RanapAnalyticsResult,
  settings: RanapSettings,
  user: UserProfile,
  signatories?: RanapReportSignatories
): Promise<void> {
  const logos = await getOfficialLogosDataUrls();
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  const eff = analytics.efficiency;
  const bayi = analytics.bayiRawatGabung;
  const sensus = analytics.sensusCompliance;
  const sig = signatories || buildDefaultRanapSignatories(user, analytics.rtlAuto);
  const PRIMARY = '064E3B';
  const ACCENT = '15803D';
  const TOTAL_SLIDES = 10;

  // Slide 1: Cover dengan 2 Logo Resmi
  const s1 = pptx.addSlide();
  s1.background = { color: PRIMARY };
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
  s1.addText('Laporan Efisiensi & Mutu\nInstalasi Rawat Inap', {
    x: 0.65,
    y: 1.85,
    w: 8.7,
    h: 1.45,
    fontSize: 32,
    bold: true,
    color: 'FFFFFF',
  });
  s1.addText(`${analytics.scopeLabel} · Periode ${analytics.periodLabel}`, {
    x: 0.65,
    y: 3.45,
    w: 8.7,
    h: 0.4,
    fontSize: 14,
    color: 'D1FAE5',
  });
  s1.addText(
    `Disusun oleh: ${sig.namaPembuat || user.namaLengkap} (${sig.jabatanPembuat}) · SK Dir. 000.8.1.1/337/RSUD-Rdk/XI/2026`,
    { x: 0.65, y: 4.88, w: 8.7, h: 0.35, fontSize: 9.5, color: 'A7F3D0' }
  );

  // Slide 2: Ringkasan Eksekutif + Sensus Shift + Bayi Rawat Gabung (Non-BOR)
  const s2 = pptx.addSlide();
  addOfficialPptxContentHeader(s2, logos, 'Ringkasan Eksekutif Rawat Inap', `${analytics.scopeLabel} · ${analytics.periodLabel}`);
  const cards = [
    ['BOR', `${eff.bor}%`, `Ideal ${settings.borMin}-${settings.borMax}%`],
    ['ALOS', `${eff.alos} hr`, `Ideal ${settings.alosMin}-${settings.alosMax} hr`],
    ['TOI', `${eff.toi} hr`, `Ideal ${settings.toiMin}-${settings.toiMax} hr`],
    ['BTO (Thn)', `${eff.btoAnnualized}x`, `Ideal ${settings.btoMinThn}-${settings.btoMaxThn}x`],
    ['NDR / GDR', `${eff.ndr} / ${eff.gdr}‰`, `Maks ${settings.ndrMaxPermil} / ${settings.gdrMaxPermil}‰`],
    ['Kepatuhan Sensus', `${sensus.pct}%`, `${sensus.filled}/${sensus.expected} shift · HP ${eff.hariPerawatan}`],
  ];
  cards.forEach(([k, v, sub], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.5 + col * 3.05;
    const y = 1.05 + row * 1.48;
    s2.addShape('roundRect', { x, y, w: 2.85, h: 1.32, fill: { color: 'F3FAF5' }, line: { color: 'C6E4D0', width: 1 } });
    s2.addText(k, { x: x + 0.18, y: y + 0.12, w: 2.45, h: 0.28, fontSize: 11, bold: true, color: ACCENT });
    s2.addText(v, { x: x + 0.18, y: y + 0.44, w: 2.45, h: 0.44, fontSize: 22, bold: true, color: '0F1E17' });
    s2.addText(sub, { x: x + 0.18, y: y + 0.94, w: 2.45, h: 0.24, fontSize: 9.5, color: '55695E' });
  });
  s2.addShape('roundRect', { x: 0.5, y: 4.18, w: 8.95, h: 0.86, fill: { color: 'FDF2F8' }, line: { color: 'FBCFE8', width: 1 } });
  s2.addText(
    `Bayi Rawat Gabung (Non-BOR Kemenkes): Aktif ${bayi.aktifSaatIni} bayi · Total Periode ${bayi.totalPeriode} (Normal ${bayi.normalPeriode}, SC ${bayi.scPeriode}) · Pulang Ibu ${bayi.pulangBersamaIbu} · Eskalasi Perina ${bayi.pindahPerina} / NICU ${bayi.pindahNicu}`,
    { x: 0.7, y: 4.34, w: 8.55, h: 0.54, fontSize: 10.5, bold: true, color: '9D174D' }
  );
  addOfficialPptxFooter(s2, 'Instalasi Rawat Inap', analytics.periodLabel, 2, TOTAL_SLIDES);

  // Slide 3: Posisi Barber-Johnson
  const s3 = pptx.addSlide();
  addOfficialPptxContentHeader(s3, logos, 'Evaluasi Diagram Barber-Johnson', 'Analisis posisi daerah efisien rumah sakit');
  const bj = analytics.barberJohnsonPoint;
  s3.addText(
    `Titik Capaian: TOI = ${bj.toi} hari, ALOS = ${bj.alos} hari, BOR = ${bj.bor}%, BTO (setahunkan) = ${bj.btoAnnualized}x/thn\n` +
    `Status Daerah Efisien: ${bj.inEfficientRegion ? 'BERADA DI DALAM DAERAH EFISIEN' : 'PERLU EVALUASI EFISIENSI'}`,
    { x: 0.5, y: 1.1, w: 9.0, h: 0.82, fontSize: 13.5, bold: true, color: bj.inEfficientRegion ? ACCENT : 'B45309' }
  );
  s3.addTable(
    [
      ['Parameter', 'Nilai Aktual', 'Batas Ideal Barber-Johnson'],
      ['BOR (Bed Occupancy Rate)', `${eff.bor}%`, `${settings.borMin}% – ${settings.borMax}%`],
      ['ALOS (Lama Dirawat)', `${eff.alos} hari`, `${settings.alosMin} – ${settings.alosMax} hari`],
      ['TOI (Tempat Tidur Kosong)', `${eff.toi} hari`, `${settings.toiMin} – ${settings.toiMax} hari`],
      ['BTO (Frekuensi Pemakaian)', `${eff.btoAnnualized}x / tahun`, `${settings.btoMinThn} – ${settings.btoMaxThn}x / tahun`],
    ].map((r, idx) =>
      r.map((c) => ({
        text: c,
        options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {},
      }))
    ),
    { x: 0.5, y: 2.1, w: 9.0, fontSize: 11.5, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s3, 'Instalasi Rawat Inap', analytics.periodLabel, 3, TOTAL_SLIDES);

  // Slide 4: Performa 5 Zona
  const s4 = pptx.addSlide();
  addOfficialPptxContentHeader(s4, logos, 'Performa 5 Zona Rawat Inap', `Kapasitas ${eff.jumlahBed} tempat tidur (SK Dir. 000.8.1.1/337/RSUD-Rdk/XI/2026)`);
  s4.addTable(
    [
      ['Zona', 'Bed', 'Aktif', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'NDR ‰', 'GDR ‰'],
      ...analytics.byZone.map((z) => [z.namaZona, String(z.totalBed), String(z.aktif), String(z.admisi), String(z.pulang), `${z.bor}%`, String(z.alos), String(z.toi), String(z.ndr), String(z.gdr)]),
    ].map((r, idx) =>
      r.map((c) => ({
        text: c,
        options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {},
      }))
    ),
    { x: 0.5, y: 1.15, w: 9.0, fontSize: 10, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s4, 'Instalasi Rawat Inap', analytics.periodLabel, 4, TOTAL_SLIDES);

  // Slide 5: 10 Indikator Mutu
  const s5 = pptx.addSlide();
  addOfficialPptxContentHeader(s5, logos, '10 Indikator Mutu Rawat Inap', 'IMP-U, INM, SPM, dan Perdir Standar Pelayanan');
  s5.addTable(
    [
      ['Kat.', 'Indikator Mutu', 'N/D', 'Capaian', 'Target', 'Status'],
      ...analytics.indicators.map((i) => [i.kategori, i.nama, `${i.numerator}/${i.denominator}`, `${i.capaian}%`, i.targetLabel, i.status]),
    ].map((r, idx) =>
      r.map((c) => ({
        text: c,
        options: idx === 0 ? { bold: true, fill: { color: ACCENT }, color: 'FFFFFF' } : {},
      }))
    ),
    { x: 0.5, y: 1.05, w: 9.0, fontSize: 9, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s5, 'Instalasi Rawat Inap', analytics.periodLabel, 5, TOTAL_SLIDES);

  // Slide 6: Top 10 ICD-10
  const s6 = pptx.addSlide();
  addOfficialPptxContentHeader(s6, logos, 'Top 10 Diagnosis ICD-10', `Periode ${analytics.periodLabel}`);
  s6.addTable(
    [
      ['No', 'Kode ICD-10', 'Diagnosis', 'Jumlah Kasus'],
      ...(analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data', jumlah: 0 }]).map((x, idx) => [String(idx + 1), x.kode, x.nama, String(x.jumlah)]),
    ].map((r, idx) =>
      r.map((c) => ({
        text: c,
        options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {},
      }))
    ),
    { x: 0.5, y: 1.08, w: 9.0, fontSize: 10, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s6, 'Instalasi Rawat Inap', analytics.periodLabel, 6, TOTAL_SLIDES);

  // Slide 7: Tren Bulanan
  const s7 = pptx.addSlide();
  addOfficialPptxContentHeader(s7, logos, 'Tren Bulanan Rawat Inap', `Januari – Desember (${analytics.periodLabel})`);
  s7.addTable(
    [
      ['Bulan', 'Admisi', 'Pulang', 'BOR %', 'ALOS', 'TOI', 'Visite %', 'Asesmen %'],
      ...analytics.monthly.map((m) => [m.shortLabel, String(m.admisi), String(m.pulang), `${m.bor}%`, String(m.alos), String(m.toi), `${m.visitePatuhPct}%`, `${m.asesmen24JPct}%`]),
    ].map((r, idx) =>
      r.map((c) => ({
        text: c,
        options: idx === 0 ? { bold: true, fill: { color: ACCENT }, color: 'FFFFFF' } : {},
      }))
    ),
    { x: 0.5, y: 1.05, w: 9.0, fontSize: 9, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s7, 'Instalasi Rawat Inap', analytics.periodLabel, 7, TOTAL_SLIDES);

  // Slide 8: Distribusi Jaminan, Asal & Cara Keluar
  const s8 = pptx.addSlide();
  addOfficialPptxContentHeader(s8, logos, 'Distribusi Jaminan & Alur Pasien', 'Jaminan pembiayaan (termasuk UHC / Karawang Sehat) & pintu masuk pasien');
  const distRows = [
    ...analytics.byJaminan.slice(0, 6).map((x) => ['Jaminan', x.label, String(x.jumlah)]),
    ...analytics.byAsalMasuk.slice(0, 5).map((x) => ['Asal Masuk', x.label, String(x.jumlah)]),
  ];
  s8.addTable(
    [['Kelompok', 'Kategori', 'Jumlah'], ...(distRows.length ? distRows : [['-', 'Belum ada data', '0']])].map((r, idx) =>
      r.map((c) => ({
        text: c,
        options: idx === 0 ? { bold: true, fill: { color: PRIMARY }, color: 'FFFFFF' } : {},
      }))
    ),
    { x: 0.5, y: 1.1, w: 9.0, fontSize: 10, border: { type: 'solid', color: 'DCE5DF', pt: 0.75 } }
  );
  addOfficialPptxFooter(s8, 'Instalasi Rawat Inap', analytics.periodLabel, 8, TOTAL_SLIDES);

  // Slide 9: Analisis & RTL PDSA
  const s9 = pptx.addSlide();
  addOfficialPptxContentHeader(s9, logos, 'Analisis & Rencana Tindak Lanjut (RTL PDSA)', 'Fokus peningkatan mutu dan efisiensi Rawat Inap');
  const rtlLines = (sig.rtlPdsa || analytics.rtlAuto)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  rtlLines.slice(0, 6).forEach((txt, i) => {
    s9.addText(`• ${txt}`, { x: 0.55, y: 1.1 + i * 0.64, w: 8.9, h: 0.56, fontSize: 11.5, color: '0F1E17' });
  });
  addOfficialPptxFooter(s9, 'Instalasi Rawat Inap', analytics.periodLabel, 9, TOTAL_SLIDES);

  // Slide 10: Penutup & Pengesahan dengan 2 Logo Resmi
  const s10 = pptx.addSlide();
  s10.background = { color: PRIMARY };
  addOfficialPptxCoverLogos(s10, logos);
  s10.addText('Terima Kasih', { x: 0.6, y: 1.65, w: 8.8, h: 0.8, fontSize: 34, bold: true, color: 'FFFFFF', align: 'center' });
  s10.addText('RSUD Rengasdengklok · Instalasi Rawat Inap\nData agregat teranonimisasi sesuai ketentuan UU PDP', { x: 0.6, y: 2.55, w: 8.8, h: 0.8, fontSize: 12.5, color: 'D1FAE5', align: 'center' });
  s10.addText(
    `Pembuat Laporan: ${sig.namaPembuat || user.namaLengkap} (${sig.jabatanPembuat})\nMengetahui: ${sig.namaMengetahui} (${sig.jabatanMengetahui})`,
    { x: 0.6, y: 3.85, w: 8.8, h: 0.85, fontSize: 11, color: 'A7F3D0', align: 'center' }
  );

  await pptx.writeFile({ fileName: `Presentasi_Rawat_Inap_${analytics.periodLabel.replace(/\s+/g, '_')}.pptx` });
}

export function exportFatmawatiCsv(
  filenameSlug: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenameSlug}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportFatmawatiPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<unknown>>,
  filenameSlug: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`RSUD RENGASDENGKLOK — ${title.toUpperCase()}`, 14, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(subtitle, 14, 16.5);

  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows.map((r) => r.map((c) => String(c ?? '-'))),
    headStyles: { fillColor: [21, 128, 61], fontSize: 7.5 },
    styles: { fontSize: 7.2, cellPadding: 1.8 },
    alternateRowStyles: { fillColor: [246, 250, 247] },
  });

  doc.save(`${filenameSlug}.pdf`);
}

