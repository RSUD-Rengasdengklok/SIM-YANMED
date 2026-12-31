import type jsPDF from 'jspdf';
import type PptxGenJS from 'pptxgenjs';
import karawangLogoAsset from '../assets/images/logo-kab-karawang-resmi.png';
import rsudLogoAsset from '../assets/images/logo-rsud-rengasdengklok-resmi.png';

export const KARAWANG_LOGO_URL = karawangLogoAsset;
export const RSUD_LOGO_URL = rsudLogoAsset;

export const RSUD_KOP_TEXT = {
  pemerintah: 'PEMERINTAH KABUPATEN KARAWANG',
  dinas: 'DINAS KESEHATAN',
  rumahSakit: 'RUMAH SAKIT UMUM DAERAH RENGASDENGKLOK',
  alamat: 'Jl. Tugu Proklamasi Desa Amansari Kec. Rengasdengklok Telp: (0267) 4866789',
  kontak: 'E-mail : rsud.rengasdengklok@karawangkab.go.id  Kode pos : 41352',
  email: 'rsud.rengasdengklok@karawangkab.go.id',
  kodePos: '41352',
  pdpNote: 'Data Agregat Tanpa Identitas Pasien',
} as const;

export interface OfficialLogosData {
  karawang: string;
  rsud: string;
}

let cachedLogosPromise: Promise<OfficialLogosData> | null = null;

async function assetUrlToPngDataUrl(url: string): Promise<string> {
  if (!url) return '';
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

/**
 * Memuat dan men-cache 2 logo resmi (Kab. Karawang & RSUD Rengasdengklok)
 * dalam format Data URL PNG agar aman untuk jsPDF dan PptxGenJS tanpa CORS.
 */
export function getOfficialLogosDataUrls(): Promise<OfficialLogosData> {
  if (!cachedLogosPromise) {
    cachedLogosPromise = Promise.all([
      assetUrlToPngDataUrl(KARAWANG_LOGO_URL),
      assetUrlToPngDataUrl(RSUD_LOGO_URL),
    ]).then(([karawang, rsud]) => ({ karawang, rsud }));
  }
  return cachedLogosPromise;
}

export interface OfficialKopPdfOptions {
  reportTitle: string;
  unitName: string;
  periodLabel: string;
  printedAt: string;
  extraMeta?: string;
  marginX?: number;
}

/**
 * Menggambar Kop Surat Resmi RSUD Rengasdengklok 2-Logo (standar Radiologi)
 * pada dokumen jsPDF (portrait A4 maupun landscape A4).
 * Mengembalikan posisi Y (mm) untuk mulai menulis Bagian 1.
 */
export function drawOfficialRsudKopPdf(
  doc: jsPDF,
  logos: OfficialLogosData,
  opts: OfficialKopPdfOptions
): number {
  const pageW = doc.internal.pageSize.getWidth();
  const centerX = pageW / 2;
  const marginX = opts.marginX ?? 14;
  const contentW = pageW - marginX * 2;

  try {
    if (logos.karawang) {
      doc.addImage(logos.karawang, 'PNG', marginX, 10.2, 17.4, 22.0);
    }
    if (logos.rsud) {
      doc.addImage(logos.rsud, 'PNG', marginX + contentW - 22.2, 10.5, 22.2, 21.7);
    }
  } catch {
    // Tetap lanjutkan jika gambar gagal dirender di lingkungan tertentu
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text(RSUD_KOP_TEXT.pemerintah, centerX, 14.2, { align: 'center' });
  doc.text(RSUD_KOP_TEXT.dinas, centerX, 18.6, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.2);
  doc.text(RSUD_KOP_TEXT.rumahSakit, centerX, 23.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(RSUD_KOP_TEXT.alamat, centerX, 28.2, { align: 'center' });
  doc.text(RSUD_KOP_TEXT.kontak, centerX, 32.0, { align: 'center' });

  // Garis Ganda Resmi Kop Surat (thinThick hitam)
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.line(marginX, 35.2, marginX + contentW, 35.2);
  doc.setLineWidth(1.25);
  doc.line(marginX, 36.4, marginX + contentW, 36.4);

  // Judul Laporan Resmi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(opts.reportTitle.toUpperCase(), centerX, 43.2, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setTextColor(6, 95, 70);
  doc.text(opts.unitName.toUpperCase(), centerX, 48.0, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const metaParts = [
    `Periode: ${opts.periodLabel}`,
    `Dicetak: ${opts.printedAt}`,
    opts.extraMeta || RSUD_KOP_TEXT.pdpNote,
  ].filter(Boolean);
  doc.text(metaParts.join('  ·  '), centerX, 52.6, { align: 'center' });

  return 59.5;
}

export interface OfficialSignatoryPair {
  mengetahuiJabatan: string;
  mengetahuiNama: string;
  mengetahuiNip?: string;
  pembuatJabatan: string;
  pembuatNama: string;
  pembuatNip?: string;
  kotaTanggal?: string;
  thirdJabatan?: string;
  thirdNama?: string;
  thirdNip?: string;
}

/**
 * Menggambar blok tanda tangan resmi RSUD Rengasdengklok (2 atau 3 kolom) pada PDF A4.
 */
export function drawOfficialSignaturePdf(
  doc: jsPDF,
  startY: number,
  sig: OfficialSignatoryPair,
  todayDmy: string
): void {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = Math.max(startY + 8, pageH - 58);
  if (startY + 42 > pageH - 12) {
    doc.addPage();
    y = 28;
  }

  const hasThird = Boolean(sig.thirdNama && sig.thirdNama.trim());
  const dateLabel = sig.kotaTanggal?.trim() || `Karawang, ${todayDmy}`;

  if (hasThird) {
    const x1 = pageW * 0.2;
    const x2 = pageW * 0.5;
    const x3 = pageW * 0.8;

    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);

    // Kiri: Mengetahui
    doc.setFont('helvetica', 'normal');
    doc.text('Mengetahui,', x1, y, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(sig.mengetahuiJabatan || '-', x1, y + 4.5, { align: 'center', maxWidth: 58 });
    doc.text(sig.mengetahuiNama || '-', x1, y + 23, { align: 'center', maxWidth: 58 });
    if (sig.mengetahuiNip) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.text(sig.mengetahuiNip, x1, y + 27.5, { align: 'center' });
    }

    // Tengah: Pejabat Mengetahui ke-3
    doc.setFontSize(8.2);
    doc.setFont('helvetica', 'normal');
    doc.text('Mengetahui,', x2, y, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(sig.thirdJabatan || '-', x2, y + 4.5, { align: 'center', maxWidth: 58 });
    doc.text(sig.thirdNama || '-', x2, y + 23, { align: 'center', maxWidth: 58 });
    if (sig.thirdNip) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.text(sig.thirdNip, x2, y + 27.5, { align: 'center' });
    }

    // Kanan: Pembuat
    doc.setFontSize(8.2);
    doc.setFont('helvetica', 'normal');
    doc.text(dateLabel, x3, y, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(sig.pembuatJabatan || '-', x3, y + 4.5, { align: 'center', maxWidth: 58 });
    doc.text(sig.pembuatNama || '-', x3, y + 23, { align: 'center', maxWidth: 58 });
    if (sig.pembuatNip) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.text(sig.pembuatNip, x3, y + 27.5, { align: 'center' });
    }
    return;
  }

  const leftX = pageW * 0.27;
  const rightX = pageW * 0.73;

  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', leftX, y, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(sig.mengetahuiJabatan || '-', leftX, y + 4.5, { align: 'center', maxWidth: 78 });
  doc.text(sig.mengetahuiNama || '-', leftX, y + 23, { align: 'center', maxWidth: 78 });
  if (sig.mengetahuiNip) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text(sig.mengetahuiNip, leftX, y + 27.5, { align: 'center' });
  }

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(dateLabel, rightX, y, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(sig.pembuatJabatan || '-', rightX, y + 4.5, { align: 'center', maxWidth: 78 });
  doc.text(sig.pembuatNama || '-', rightX, y + 23, { align: 'center', maxWidth: 78 });
  if (sig.pembuatNip) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text(sig.pembuatNip, rightX, y + 27.5, { align: 'center' });
  }
}

/**
 * Menambahkan 2 Logo Resmi (Kab. Karawang & RSUD Rengasdengklok) pada Slide Sampul PPTX 16:9 (10 x 5.625 in).
 */
export function addOfficialPptxCoverLogos(
  slide: PptxGenJS.Slide,
  logos: OfficialLogosData,
  opts?: { y?: number; karawangX?: number; rsudX?: number; slideWidth?: number }
): void {
  const y = opts?.y ?? 0.42;
  const slideW = opts?.slideWidth ?? 10;
  const leftX = opts?.karawangX ?? 0.65;
  const rightX = opts?.rsudX ?? slideW - 1.55;

  // Background putih halus agar kedua logo kontras sempurna di atas sampul hijau zamrud
  slide.addShape('roundRect', {
    x: leftX - 0.08,
    y: y - 0.06,
    w: 0.86,
    h: 1.0,
    fill: { color: 'FFFFFF' },
    line: { color: 'D1FAE5', pt: 0.75 },
    rectRadius: 0.1,
  });
  slide.addShape('roundRect', {
    x: rightX - 0.08,
    y: y - 0.06,
    w: 0.98,
    h: 1.0,
    fill: { color: 'FFFFFF' },
    line: { color: 'D1FAE5', pt: 0.75 },
    rectRadius: 0.1,
  });

  if (logos.karawang) {
    slide.addImage({
      data: logos.karawang,
      x: leftX,
      y,
      w: 0.7,
      h: 0.88,
    });
  }
  if (logos.rsud) {
    slide.addImage({
      data: logos.rsud,
      x: rightX,
      y: y + 0.02,
      w: 0.82,
      h: 0.84,
    });
  }
}

/**
 * Menambahkan 2 Logo Resmi ringkas di pojok kanan atas Header Slide isi PPTX 16:9.
 */
export function addOfficialPptxHeaderLogos(
  slide: PptxGenJS.Slide,
  logos: OfficialLogosData,
  opts?: { slideWidth?: number; y?: number; badgeBg?: boolean }
): void {
  const slideW = opts?.slideWidth ?? 10;
  const y = opts?.y ?? 0.14;
  const badgeBg = opts?.badgeBg ?? true;
  const groupX = slideW - 1.48;

  if (badgeBg) {
    slide.addShape('roundRect', {
      x: groupX - 0.08,
      y: y - 0.05,
      w: 1.24,
      h: 0.56,
      fill: { color: 'FFFFFF' },
      line: { color: 'E2E8F0', pt: 0.5 },
      rectRadius: 0.08,
    });
  }

  if (logos.karawang) {
    slide.addImage({
      data: logos.karawang,
      x: groupX,
      y,
      w: 0.36,
      h: 0.45,
    });
  }
  if (logos.rsud) {
    slide.addImage({
      data: logos.rsud,
      x: groupX + 0.5,
      y: y + 0.01,
      w: 0.44,
      h: 0.43,
    });
  }
}

/**
 * Menambahkan header standar pada slide konten PPTX (layout 16:9 10 x 5.625 in)
 * lengkap dengan 2 logo resmi di sisi kanan dan garis aksen hijau zamrud.
 */
export function addOfficialPptxContentHeader(
  slide: PptxGenJS.Slide,
  logos: OfficialLogosData,
  title: string,
  subtitle: string,
  slideWidth = 10
): void {
  slide.background = { color: 'FFFFFF' };
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: slideWidth,
    h: 0.08,
    fill: { color: '15803D' },
  });
  slide.addText(title, {
    x: 0.5,
    y: 0.2,
    w: slideWidth - 2.3,
    h: 0.35,
    fontSize: 16,
    bold: true,
    color: '064E3B',
  });
  slide.addText(subtitle, {
    x: 0.5,
    y: 0.54,
    w: slideWidth - 2.3,
    h: 0.24,
    fontSize: 9.5,
    color: '64748B',
  });
  addOfficialPptxHeaderLogos(slide, logos, { slideWidth, y: 0.16, badgeBg: false });
  slide.addShape('line', {
    x: 0.5,
    y: 0.84,
    w: slideWidth - 1.0,
    h: 0,
    line: { color: 'CBD5E1', pt: 0.75 },
  });
}

/**
 * Menambahkan footer standar pada slide konten PPTX.
 */
export function addOfficialPptxFooter(
  slide: PptxGenJS.Slide,
  unitLabel: string,
  periodLabel: string,
  pageNumber: number,
  totalPages: number,
  slideWidth = 10,
  slideHeight = 5.625
): void {
  const y = slideHeight - 0.34;
  slide.addText(
    `RSUD Rengasdengklok · ${unitLabel} · ${periodLabel} · ${RSUD_KOP_TEXT.pdpNote}`,
    {
      x: 0.5,
      y,
      w: slideWidth - 2.0,
      h: 0.22,
      fontSize: 7.5,
      color: '94A3B8',
    }
  );
  slide.addText(`${pageNumber} / ${totalPages}`, {
    x: slideWidth - 1.4,
    y,
    w: 0.9,
    h: 0.22,
    fontSize: 8,
    bold: true,
    color: '64748B',
    align: 'right',
  });
}
