import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import type {
  BrandLogosConfig,
  InstitutionalReportDataset,
  InstitutionalReportFormState,
  ReportTableBlock,
} from '../shared/institutionalReport';
import {
  formatRupiah,
  formatRupiahCompact,
  getResolvedChapters,
} from '../shared/institutionalReport';
import {
  buildBudgetChartSpec,
  imageUrlToDataUrl,
  renderInstitutionalBarChartDataUrl,
} from './institutionalReportCharts';
import rsudLogoAsset from '../assets/images/logo-rsud-rengasdengklok.png';

// Institutional Color Palette matching the two attached RSUD Rengasdengklok PDFs
const C = {
  emeraldDark: [6, 78, 59] as [number, number, number], // #064E3B
  emeraldMain: [21, 128, 61] as [number, number, number], // #15803D
  emeraldMintBg: [236, 253, 245] as [number, number, number], // #ECFDF5
  emeraldTotalBg: [220, 252, 231] as [number, number, number], // #DCFCE7
  emeraldBorder: [167, 243, 208] as [number, number, number], // #A7F3D0
  navyFooter: [11, 75, 107] as [number, number, number], // #0B4B6B
  oliveBanner: [132, 169, 85] as [number, number, number], // #84A955
  oliveDark: [74, 107, 34] as [number, number, number], // #4A6B22
  cutoffBlue: [37, 99, 235] as [number, number, number], // #2563EB
  textDark: [15, 23, 42] as [number, number, number], // #0F172A
  textMuted: [71, 85, 105] as [number, number, number], // #475569
  lineGray: [203, 213, 225] as [number, number, number], // #CBD5E1
  cardBorder: [148, 163, 184] as [number, number, number], // #94A3B8
  crimson: [220, 38, 38] as [number, number, number], // #DC2626
};

interface ResolvedLogos {
  rsud: string;
  karawang: string;
  kemenkes: string;
}

async function resolveLogos(brandLogos: BrandLogosConfig): Promise<ResolvedLogos> {
  const [rsud, karawang, kemenkes] = await Promise.all([
    imageUrlToDataUrl(rsudLogoAsset),
    brandLogos.karawangLogoDataUrl ? imageUrlToDataUrl(brandLogos.karawangLogoDataUrl) : Promise.resolve(''),
    brandLogos.kemenkesLogoDataUrl ? imageUrlToDataUrl(brandLogos.kemenkesLogoDataUrl) : Promise.resolve(''),
  ]);
  return { rsud, karawang, kemenkes };
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback;
}

function sanitizeFileSlug(text: string): string {
  return text.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

// =========================================================================
// 1. EXPORT DOKUMEN RESMI PDF A4 PORTRAIT (GAYA LAPORAN TRIWULAN LAMPIRAN)
// =========================================================================
export async function exportInstitutionalPdfA4(
  dataset: InstitutionalReportDataset,
  form: InstitutionalReportFormState,
  brandLogos: BrandLogosConfig
): Promise<void> {
  const logos = await resolveLogos(brandLogos);
  const chapters = getResolvedChapters(form.includeBudget);
  const opChartImg = renderInstitutionalBarChartDataUrl(dataset.operationalChart, 960, 340);
  const budgetChartImg = form.includeBudget
    ? renderInstitutionalBarChartDataUrl(buildBudgetChartSpec(form.budgetList, dataset.periodLabel), 960, 320)
    : '';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const marginX = 14;
  const contentW = pageW - marginX * 2;

  const pageFooterLabels: string[] = ['']; // index 1 = page 1 (cover has no standard footer)

  const addBodyPage = (footerLabel: string): number => {
    doc.addPage();
    pageFooterLabels.push(footerLabel);
    return 18;
  };

  const ensureSpace = (y: number, needed: number, footerLabel: string): number => {
    if (y + needed > pageH - 22) {
      return addBodyPage(footerLabel);
    }
    return y;
  };

  const drawChapterHeader = (roman: string, title: string, y: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...C.textDark);
    doc.text(`BAB ${roman}`, pageW / 2, y, { align: 'center' });
    doc.text(title.toUpperCase(), pageW / 2, y + 6, { align: 'center' });
    return y + 14;
  };

  const drawSubHeading = (label: string, y: number, footerLabel: string): number => {
    const ny = ensureSpace(y, 14, footerLabel);
    doc.setFillColor(...C.emeraldMain);
    doc.rect(marginX, ny - 3.6, 1.3, 4.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...C.textDark);
    doc.text(label, marginX + 3.5, ny);
    return ny + 5.5;
  };

  const drawParagraph = (text: string, y: number, footerLabel: string, indent = 0): number => {
    if (!text.trim()) return y;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, contentW - indent) as string[];
    const ny = ensureSpace(y, lines.length * 4.4 + 2, footerLabel);
    doc.text(lines, marginX + indent, ny);
    return ny + lines.length * 4.4 + 2.5;
  };

  const drawMintCallout = (title: string, body: string, y: number, footerLabel: string): number => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const bodyLines = doc.splitTextToSize(body || '-', contentW - 10) as string[];
    const boxH = 9.5 + bodyLines.length * 4.1 + 3.5;
    const ny = ensureSpace(y, boxH + 4, footerLabel);

    doc.setFillColor(...C.emeraldMintBg);
    doc.setDrawColor(...C.emeraldBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, ny, contentW, boxH, 2.2, 2.2, 'FD');
    // Left green stripe matching the attached Casemix A4 PDF callout style
    doc.setFillColor(...C.emeraldMain);
    doc.rect(marginX, ny + 0.5, 1.4, boxH - 1, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(...C.emeraldDark);
    doc.text(title, marginX + 4.5, ny + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(30, 41, 59);
    doc.text(bodyLines, marginX + 4.5, ny + 10.2);
    return ny + boxH + 5;
  };

  const renderStyledTable = (tbl: ReportTableBlock, y: number, footerLabel: string, showTitle = true): number => {
    let ny = ensureSpace(y, 26, footerLabel);
    if (showTitle && tbl.title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.6);
      doc.setTextColor(...C.textDark);
      doc.text(tbl.title, marginX, ny);
      ny += 3;
    }

    const bodyRows: string[][] = tbl.rows.length > 0 ? tbl.rows.map((r) => [...r]) : [tbl.columns.map((_, i) => (i === 0 ? '-' : 'Belum ada data'))];
    const hasTotal = Boolean(tbl.totalRow && tbl.totalRow.length > 0);
    if (hasTotal && tbl.totalRow) {
      bodyRows.push([...tbl.totalRow]);
    }

    const columnStyles: Record<number, { halign?: 'left' | 'center' | 'right' }> = {};
    (tbl.rightAlignCols || []).forEach((c) => {
      columnStyles[c] = { halign: 'right' };
    });
    (tbl.centerAlignCols || []).forEach((c) => {
      columnStyles[c] = { halign: 'center' };
    });

    autoTable(doc, {
      startY: ny,
      margin: { left: marginX, right: marginX, bottom: 22 },
      head: [tbl.columns],
      body: bodyRows,
      theme: 'grid',
      headStyles: {
        fillColor: C.emeraldDark,
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        cellPadding: 2.2,
      },
      bodyStyles: {
        fontSize: 7.4,
        textColor: C.textDark,
        cellPadding: 2,
        lineColor: C.lineGray,
        lineWidth: 0.2,
      },
      columnStyles,
      didParseCell: (hookData) => {
        if (hasTotal && hookData.section === 'body' && hookData.row.index === bodyRows.length - 1) {
          hookData.cell.styles.fillColor = C.emeraldTotalBg;
          hookData.cell.styles.textColor = C.emeraldDark;
          hookData.cell.styles.fontStyle = 'bold';
        }
      },
    });

    while (pageFooterLabels.length < doc.getNumberOfPages()) {
      pageFooterLabels.push(footerLabel);
    }

    return getLastTableY(doc, ny + 25) + 5;
  };

  // =========================================================================
  // PAGE 1: SAMPUL DOKUMEN RESMI (Exact Triwulan PDF Cover Design)
  // =========================================================================
  pageFooterLabels.push(''); // page 1
  let logoX = 16;
  const logoY = 14;
  const logoH = 14;
  if (logos.rsud) {
    doc.addImage(logos.rsud, 'PNG', logoX, logoY, logoH, logoH);
    logoX += logoH + 3;
  }
  if (logos.karawang) {
    doc.addImage(logos.karawang, 'PNG', logoX, logoY, logoH, logoH);
    logoX += logoH + 3;
  }
  if (logos.kemenkes) {
    doc.addImage(logos.kemenkes, 'PNG', logoX, logoY, logoH, logoH);
    logoX += logoH + 3;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...C.textDark);
  doc.text('RSUD RENGASDENGKLOK', logoX + 2, logoY + 5.8);
  doc.setTextColor(...C.emeraldMain);
  doc.text('KABUPATEN KARAWANG', logoX + 2, logoY + 11.2);

  // Centered Crisp Bordered Cover Title Box
  const boxX = 24;
  const boxY = 104;
  const boxW = pageW - 48;
  const boxH = 68;
  doc.setDrawColor(...C.cardBorder);
  doc.setLineWidth(0.5);
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, 'S');

  const titleLines = doc.splitTextToSize(dataset.docTitleMain, boxW - 18) as string[];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...C.textDark);
  let coverTy = boxY + 14;
  titleLines.slice(0, 3).forEach((ln) => {
    doc.text(ln, pageW / 2, coverTy, { align: 'center' });
    coverTy += 7.2;
  });

  doc.setTextColor(...C.emeraldMain);
  doc.setFontSize(14.5);
  doc.text('RSUD RENGASDENGKLOK', pageW / 2, coverTy + 2, { align: 'center' });
  doc.text(`TAHUN ${dataset.year}`, pageW / 2, coverTy + 9, { align: 'center' });

  // Green center accent bar
  doc.setFillColor(...C.emeraldMain);
  doc.rect(pageW / 2 - 12, coverTy + 13.5, 24, 0.9, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...C.textMuted);
  doc.text(dataset.docSubtitle, pageW / 2, coverTy + 20.5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...C.textDark);
  doc.text(`${form.jabatanPembuat}: ${form.namaPembuat}`, pageW / 2, coverTy + 26.5, { align: 'center' });

  // Full-width bottom navy-teal banner with green-to-blue top gradient strip
  const footerH = 22;
  const footerY = pageH - footerH - 22;
  const stripSteps = 40;
  const stepW = pageW / stripSteps;
  for (let i = 0; i < stripSteps; i++) {
    const t = i / (stripSteps - 1);
    const r = Math.round(34 + (2 - 34) * t);
    const g = Math.round(197 + (132 - 197) * t);
    const b = Math.round(94 + (199 - 94) * t);
    doc.setFillColor(r, g, b);
    doc.rect(i * stepW, footerY - 2.2, stepW + 0.3, 2.2, 'F');
  }
  doc.setFillColor(...C.navyFooter);
  doc.rect(0, footerY, pageW, footerH, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('DINAS KESEHATAN KABUPATEN KARAWANG', pageW / 2, footerY + 9.5, { align: 'center' });
  doc.setFontSize(9.5);
  doc.text(`TAHUN ${dataset.year}`, pageW / 2, footerY + 15.8, { align: 'center' });

  // =========================================================================
  // PAGE 2: KATA PENGANTAR
  // =========================================================================
  const kpFooter = `RSUD Rengasdengklok Kabupaten Karawang — ${dataset.unitShortName}`;
  let y = addBodyPage(kpFooter);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...C.textDark);
  doc.text('KATA PENGANTAR', pageW / 2, y + 2, { align: 'center' });
  y += 14;

  form.kataPengantar.forEach((p) => {
    y = drawParagraph(p, y, kpFooter);
    y += 1.5;
  });

  // Right-aligned signature block
  y += 12;
  const sigX = pageW - 48;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...C.textDark);
  doc.text(`${form.kotaPengesahan}, ${form.tanggalPengesahan}`, sigX, y, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(form.jabatanPembuat, sigX, y + 5, { align: 'center' });
  doc.text('RSUD Rengasdengklok Karawang', sigX, y + 10, { align: 'center' });
  doc.text(form.namaPembuat, sigX, y + 27, { align: 'center' });
  const nameW = doc.getTextWidth(form.namaPembuat);
  doc.setDrawColor(...C.textDark);
  doc.setLineWidth(0.35);
  doc.line(sigX - nameW / 2, y + 28, sigX + nameW / 2, y + 28);
  if (form.nipPembuat) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(form.nipPembuat, sigX, y + 32.5, { align: 'center' });
  }

  // =========================================================================
  // PAGE 3: DAFTAR ISI · DAFTAR TABEL · DAFTAR GAMBAR · DAFTAR GRAFIK
  // =========================================================================
  const tocPageNumber = doc.getNumberOfPages() + 1;
  y = addBodyPage(kpFooter);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...C.textDark);
  doc.text('DAFTAR ISI · DAFTAR TABEL · DAFTAR GAMBAR · DAFTAR GRAFIK', pageW / 2, y, { align: 'center' });

  // Full-width dark emerald rounded banner
  const bannerY = y + 5;
  doc.setFillColor(...C.emeraldDark);
  doc.roundedRect(marginX, bannerY, contentW, 9.5, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('STRUKTUR DOKUMEN & INDEKS KOMPONEN LAPORAN', marginX + 4, bannerY + 6);
  doc.text(`${dataset.reportCategoryLabel} ${dataset.year}`, pageW - marginX - 4, bannerY + 6, { align: 'right' });

  // Reserve space; we will fill exact page numbers in a second pass after chapters are laid out!
  const chapterPageMap: Record<string, number> = {};
  let lampiranStartPage = 0;

  // =========================================================================
  // BODY CHAPTERS (DYNAMIC BAB I .. BAB VIII)
  // =========================================================================
  for (const ch of chapters) {
    const footerLbl = `BAB ${ch.roman} ${ch.title} — ${dataset.unitShortName} RSUD Rengasdengklok`;
    y = addBodyPage(footerLbl);
    chapterPageMap[ch.key] = doc.getNumberOfPages();
    y = drawChapterHeader(ch.roman, ch.title, y);

    if (ch.key === 'pendahuluan') {
      y = drawSubHeading('A. LATAR BELAKANG', y, footerLbl);
      form.latarBelakang.forEach((p) => {
        y = drawParagraph(p, y, footerLbl);
      });

      y = drawSubHeading('B. TUGAS POKOK & FUNGSI UNIT', y + 1, footerLbl);
      form.tugasPokokFungsi.forEach((item, idx) => {
        y = drawParagraph(`${idx + 1}. ${item}`, y, footerLbl, 2);
      });

      y = drawSubHeading('C. TUJUAN PELAPORAN', y + 1, footerLbl);
      y = drawParagraph(`Tujuan Umum: ${form.tujuanUmum}`, y, footerLbl);
      form.tujuanKhusus.forEach((tk, idx) => {
        y = drawParagraph(`${idx + 1}. ${tk}`, y, footerLbl, 4);
      });

      y = drawSubHeading('D. STRUKTUR ORGANISASI SINGKAT', y + 2, footerLbl);
      y = ensureSpace(y, 56, footerLbl);

      // 2-Panel Visual Org Chart matching Page 5 of Casemix Triwulan PDF
      const panelGap = 5;
      const panelW = (contentW - panelGap) / 2;
      const panelH = 48;

      // Left Panel: RSUD Overview
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...C.lineGray);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, y, panelW, panelH, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...C.emeraldDark);
      doc.text('Gambar 1. Bagan Struktur RSUD Rengasdengklok', marginX + panelW / 2, y + 5.5, { align: 'center' });

      doc.setFillColor(...C.navyFooter);
      doc.roundedRect(marginX + 12, y + 8.5, panelW - 24, 6.5, 1.5, 1.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(7);
      doc.text('DIREKTUR RSUD RENGASDENGKLOK', marginX + panelW / 2, y + 12.8, { align: 'center' });

      const subW = (panelW - 10) / 3;
      const leftCols = [
        { h: 'Bagian Tata Usaha', d: 'Umum, Keuangan & Perencanaan', hi: false },
        { h: 'Bidang Pelayanan', d: `Yanmed & Penunjang (${dataset.unitShortName})`, hi: true },
        { h: 'Bidang SDM & Sarpras', d: 'Diklat SDM & IPSRS', hi: false },
      ];
      leftCols.forEach((col, i) => {
        const cx = marginX + 3 + i * (subW + 2);
        doc.setFillColor(col.hi ? 236 : 255, col.hi ? 253 : 255, col.hi ? 245 : 255);
        doc.setDrawColor(col.hi ? 21 : 203, col.hi ? 128 : 213, col.hi ? 61 : 225);
        doc.roundedRect(cx, y + 18, subW, 26, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.3);
        doc.setTextColor(...C.textDark);
        const hLines = doc.splitTextToSize(col.h, subW - 2.5) as string[];
        doc.text(hLines, cx + subW / 2, y + 22.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.8);
        doc.setTextColor(...C.textMuted);
        const dLines = doc.splitTextToSize(col.d, subW - 2.5) as string[];
        doc.text(dLines, cx + subW / 2, y + 29, { align: 'center' });
      });

      // Right Panel: Unit Org Chart
      const rx = marginX + panelW + panelGap;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...C.lineGray);
      doc.roundedRect(rx, y, panelW, panelH, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...C.emeraldDark);
      doc.text(`Gambar 2. Struktur Organisasi ${dataset.unitShortName}`, rx + panelW / 2, y + 5.5, { align: 'center' });

      doc.setFillColor(...C.navyFooter);
      doc.roundedRect(rx + 6, y + 8, panelW - 12, 5.5, 1.2, 1.2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(6.2);
      doc.text(form.orgAtasan.slice(0, 48), rx + panelW / 2, y + 11.7, { align: 'center' });

      doc.setFillColor(...C.emeraldMain);
      doc.roundedRect(rx + 12, y + 15.2, panelW - 24, 9.5, 1.2, 1.2, 'F');
      doc.setFontSize(6.5);
      doc.text(form.orgKepalaUnit.slice(0, 40), rx + panelW / 2, y + 19, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.text(form.namaPembuat.slice(0, 40), rx + panelW / 2, y + 23, { align: 'center' });

      const teams = form.orgTim.slice(0, 3);
      const tW = (panelW - 10) / Math.max(1, teams.length);
      teams.forEach((tm, i) => {
        const tx = rx + 3 + i * (tW + 2);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...C.emeraldBorder);
        doc.roundedRect(tx, y + 27, tW, 17.5, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6);
        doc.setTextColor(...C.emeraldDark);
        const th = doc.splitTextToSize(tm.title, tW - 2.5) as string[];
        doc.text(th, tx + tW / 2, y + 30.8, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(...C.textMuted);
        const td = doc.splitTextToSize(tm.detail, tW - 2.5) as string[];
        doc.text(td.slice(0, 3), tx + tW / 2, y + 36.2, { align: 'center' });
      });
      y += panelH + 4;
    } else if (ch.key === 'profil') {
      y = drawSubHeading('A. JUMLAH & KOMPETENSI SDM (TERMASUK SERTIFIKASI/PELATIHAN)', y, footerLbl);
      const totalSdm = form.sdmList.reduce((acc, s) => acc + (Number(s.jumlah) || 0), 0);
      y = renderStyledTable(
        {
          id: 'tabel-sdm',
          title: 'Tabel 2.1. Komposisi, Kompetensi & Sertifikasi SDM Unit',
          columns: ['No', 'Profesi / Jabatan', 'Jml', 'Pendidikan / Kompetensi', 'Sertifikasi & Pelatihan', 'Keterangan'],
          rows: form.sdmList.map((s, i) => [
            String(i + 1),
            s.profesi,
            String(s.jumlah),
            s.pendidikanKompetensi,
            s.sertifikasiPelatihan,
            s.keterangan,
          ]),
          totalRow: ['', 'TOTAL SUMBER DAYA MANUSIA UNIT', String(totalSdm), 'Tersertifikasi & Aktif', '', ''],
          centerAlignCols: [0, 2],
        },
        y,
        footerLbl
      );

      y = drawSubHeading('B. JAM OPERASIONAL & PENGATURAN SHIFT', y, footerLbl);
      y = drawMintCallout('Jadwal Operasional & Dinas Shift Unit', `${form.jamOperasional}\n${form.pengaturanShift}`, y, footerLbl);

      y = drawSubHeading('C. KELENGKAPAN, KELAYAKAN & KALIBRASI ALAT MEDIS', y, footerLbl);
      const totalAlat = form.equipmentList.reduce((a, b) => a + (Number(b.jumlah) || 0), 0);
      const totalLayak = form.equipmentList.reduce((a, b) => a + (Number(b.kondisiLayak) || 0), 0);
      y = renderStyledTable(
        {
          id: 'tabel-alat',
          title: 'Tabel 2.2. Inventaris, Kelayakan & Status Kalibrasi Peralatan Medis',
          columns: ['No', 'Nama Alat Medis / Penunjang', 'Total', 'Layak', 'Status Kalibrasi', 'Jadwal Kalibrasi', 'Keterangan'],
          rows: form.equipmentList.map((e, i) => [
            String(i + 1),
            e.namaAlat,
            String(e.jumlah),
            String(e.kondisiLayak),
            e.statusKalibrasi,
            e.jadwalKalibrasi,
            e.keterangan,
          ]),
          totalRow: [
            '',
            'TOTAL PERALATAN MEDIS',
            String(totalAlat),
            String(totalLayak),
            totalAlat > 0 ? `${Math.round((totalLayak / totalAlat) * 100)}% Layak` : '-',
            '',
            '',
          ],
          centerAlignCols: [0, 2, 3, 4, 5],
        },
        y,
        footerLbl
      );
    } else if (ch.key === 'operasional') {
      y = drawSubHeading('A. VOLUME KUNJUNGAN & INDIKATOR EFISIENSI PELAYANAN', y, footerLbl);
      y = renderStyledTable(dataset.operationalSummaryTable, y, footerLbl);
      y = renderStyledTable(dataset.operationalComparisonTable, y, footerLbl);

      if (opChartImg) {
        y = ensureSpace(y, 68, footerLbl);
        doc.addImage(opChartImg, 'PNG', marginX, y, contentW, 63);
        y += 67;
      }

      y = drawSubHeading('B. REALISASI PROGRAM KERJA UNIT', y, footerLbl);
      y = renderStyledTable(
        {
          id: 'tabel-proker',
          title: 'Tabel 3.3. Matriks Realisasi Program Kerja Unit',
          columns: ['No', 'Kegiatan Pokok / Program Kerja', 'Jadwal', 'Target', 'Realisasi', 'Status'],
          rows: form.workPrograms.map((wp, i) => [
            String(i + 1),
            wp.program,
            wp.jadwal,
            wp.target,
            wp.realisasi,
            wp.status,
          ]),
          centerAlignCols: [0, 2, 5],
        },
        y,
        footerLbl
      );

      y = drawMintCallout(`Evaluasi Capaian Operasional (${dataset.periodLabel})`, form.evaluasiOperasional, y, footerLbl);
    } else if (ch.key === 'mutu') {
      y = drawSubHeading('A. CAPAIAN INDIKATOR MUTU UNIT', y, footerLbl);
      y = renderStyledTable(dataset.qualityTable, y, footerLbl);

      y = drawSubHeading('B. INSIDEN KESELAMATAN PASIEN (IKP/SKP) & AUDIT MUTU', y, footerLbl);
      y = renderStyledTable(dataset.safetyTable, y, footerLbl);
      y = drawMintCallout(
        'Ringkasan Keselamatan Pasien & Audit Mutu Internal',
        `• Keselamatan Pasien (IKP): ${form.ringkasanIkp}\n• Audit & Evaluasi Mutu: ${form.ringkasanAuditMutu}\n• Catatan Evaluasi: ${form.evaluasiMutu}`,
        y,
        footerLbl
      );

      y = drawSubHeading('C. REKAP KELUHAN / SARAN PASIEN & PENYELESAIANNYA', y, footerLbl);
      const totalKeluhan = form.feedbackList.reduce((a, b) => a + (Number(b.jumlah) || 0), 0);
      y = renderStyledTable(
        {
          id: 'tabel-umpan-balik',
          title: 'Tabel 4.3. Rekapitulasi Keluhan, Saran & Tindak Lanjut Penyelesaian',
          columns: ['No', 'Sumber', 'Uraian Keluhan / Saran', 'Jml', 'Tindak Lanjut Penyelesaian', 'Status'],
          rows: form.feedbackList.map((f, i) => [
            String(i + 1),
            f.sumber,
            f.uraian,
            String(f.jumlah),
            f.tindakLanjut,
            f.status,
          ]),
          totalRow: ['', 'TOTAL UMPAN BALIK TERCATAT', '', String(totalKeluhan), 'Seluruh masukan ditindaklanjuti', 'TERPANTAU'],
          centerAlignCols: [0, 3, 5],
        },
        y,
        footerLbl
      );
    } else if (ch.key === 'anggaran') {
      y = drawSubHeading('A. SERAPAN BELANJA OPERASIONAL & BELANJA MODAL DIBANDING TARGET', y, footerLbl);
      const totalPagu = form.budgetList.reduce((a, b) => a + (Number(b.pagu) || 0), 0);
      const totalReal = form.budgetList.reduce((a, b) => a + (Number(b.realisasi) || 0), 0);
      const totalPct = totalPagu > 0 ? `${((totalReal / totalPagu) * 100).toFixed(1)}%` : '0.0%';

      y = renderStyledTable(
        {
          id: 'tabel-anggaran',
          title: `Tabel 5.1. Realisasi Penyerapan Anggaran Unit — ${dataset.periodLabel}`,
          columns: ['No', 'Kategori Belanja', 'Uraian Kegiatan / Pos Anggaran', 'Target Pagu (Rp)', 'Realisasi (Rp)', 'Serapan (%)'],
          rows: form.budgetList.map((b, i) => {
            const pct = b.pagu > 0 ? `${((b.realisasi / b.pagu) * 100).toFixed(1)}%` : '0.0%';
            return [String(i + 1), b.kategori, b.uraian, formatRupiah(b.pagu), formatRupiah(b.realisasi), pct];
          }),
          totalRow: ['', 'TOTAL REALISASI ANGGARAN UNIT', '', formatRupiah(totalPagu), formatRupiah(totalReal), totalPct],
          centerAlignCols: [0],
          rightAlignCols: [3, 4, 5],
        },
        y,
        footerLbl
      );

      if (budgetChartImg) {
        y = ensureSpace(y, 64, footerLbl);
        doc.addImage(budgetChartImg, 'PNG', marginX, y, contentW, 59);
        y += 63;
      }

      y = drawMintCallout('Catatan Realisasi Anggaran Unit', form.catatanAnggaran, y, footerLbl);
    } else if (ch.key === 'kendala') {
      y = drawSubHeading('A. IDENTIFIKASI KENDALA OPERASIONAL', y, footerLbl);
      y = drawParagraph(form.catatanKendala, y, footerLbl);

      y = drawSubHeading('B. MATRIKS KENDALA & ANALISIS AKAR MASALAH', y + 1, footerLbl);
      y = renderStyledTable(
        {
          id: 'tabel-kendala',
          title: `Tabel ${ch.roman}.1. Matriks Identifikasi Kendala & Analisis Akar Masalah`,
          columns: ['No', 'Aspek Kendala', 'Uraian Bottleneck / Hambatan', 'Analisis Akar Masalah', 'Dampak Layanan'],
          rows: form.issuesList.map((is, i) => [String(i + 1), is.aspek, is.uraian, is.akarMasalah, is.dampak]),
          centerAlignCols: [0],
        },
        y,
        footerLbl
      );
    } else if (ch.key === 'rtl') {
      y = drawSubHeading('A. MATRIKS RENCANA TINDAK LANJUT (PERBAIKAN, KALIBRASI & PELATIHAN)', y, footerLbl);
      y = renderStyledTable(
        {
          id: 'tabel-rtl',
          title: `Tabel ${ch.roman}.1. Matriks Program Rencana Tindak Lanjut & Penanggung Jawab`,
          columns: ['No', 'Kategori', 'Rencana Tindak Lanjut / Target Perbaikan', 'Target Capaian', 'Jadwal', 'Penanggung Jawab'],
          rows: form.rtlList.map((r, i) => [String(i + 1), r.kategori, r.program, r.targetCapaian, r.jadwal, r.pic]),
          centerAlignCols: [0, 4],
        },
        y,
        footerLbl
      );
    } else if (ch.key === 'penutup') {
      y = drawSubHeading('A. KESIMPULAN', y, footerLbl);
      form.kesimpulan.forEach((k, i) => {
        y = drawParagraph(`${i + 1}. ${k}`, y, footerLbl, 2);
      });

      y = drawSubHeading('B. REKOMENDASI STRATEGIS', y + 2, footerLbl);
      form.rekomendasi.forEach((r, i) => {
        y = drawParagraph(`${i + 1}. ${r}`, y, footerLbl, 2);
      });

      y = drawParagraph(form.kalimatPenutup, y + 3, footerLbl);

      // Official Dual Signature Block
      y = ensureSpace(y + 8, 46, footerLbl);
      const leftSigX = marginX + 38;
      const rightSigX = pageW - marginX - 38;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...C.textDark);
      doc.text('Mengetahui,', leftSigX, y, { align: 'center' });
      doc.text(`${form.kotaPengesahan}, ${form.tanggalPengesahan}`, rightSigX, y, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      const leftJab = doc.splitTextToSize(form.jabatanMengetahui, 74) as string[];
      const rightJab = doc.splitTextToSize(form.jabatanPembuat, 74) as string[];
      doc.text(leftJab, leftSigX, y + 5, { align: 'center' });
      doc.text(rightJab, rightSigX, y + 5, { align: 'center' });

      const nameY = y + 27;
      doc.text(form.namaMengetahui, leftSigX, nameY, { align: 'center' });
      doc.text(form.namaPembuat, rightSigX, nameY, { align: 'center' });

      const lw = doc.getTextWidth(form.namaMengetahui);
      const rw = doc.getTextWidth(form.namaPembuat);
      doc.setDrawColor(...C.textDark);
      doc.setLineWidth(0.35);
      doc.line(leftSigX - lw / 2, nameY + 1, leftSigX + lw / 2, nameY + 1);
      doc.line(rightSigX - rw / 2, nameY + 1, rightSigX + rw / 2, nameY + 1);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      if (form.nipMengetahui) doc.text(form.nipMengetahui, leftSigX, nameY + 5.2, { align: 'center' });
      if (form.nipPembuat) doc.text(form.nipPembuat, rightSigX, nameY + 5.2, { align: 'center' });
    }
  }

  // =========================================================================
  // LAMPIRAN DATA TEKNIS UNIT (Dark Emerald Banner Top Bar)
  // =========================================================================
  if (dataset.appendixTables.length > 0) {
    const lampFooter = `Lampiran Data Teknis — ${dataset.unitShortName} RSUD Rengasdengklok`;
    y = addBodyPage(lampFooter);
    lampiranStartPage = doc.getNumberOfPages();

    doc.setFillColor(...C.emeraldDark);
    doc.roundedRect(marginX, y - 4, contentW, 10, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(`LAMPIRAN DATA TEKNIS ${dataset.unitShortName.toUpperCase()}`, marginX + 4, y + 2.2);
    doc.text(`PERIODE ${dataset.periodLabel.toUpperCase()}`, pageW - marginX - 4, y + 2.2, { align: 'right' });
    y += 12;

    dataset.appendixTables.forEach((tbl) => {
      y = renderStyledTable(tbl, y, lampFooter, true);
    });
  }

  // =========================================================================
  // BACKFILL PAGE 3 (DAFTAR ISI & DAFTAR TABEL/GRAFIK WITH EXACT PAGE NUMBERS)
  // =========================================================================
  doc.setPage(tocPageNumber);
  const cardTop = 36;
  const cardH = 128;
  const cardGap = 5;
  const cardW = (contentW - cardGap) / 2;

  // Left TOC Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...C.lineGray);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, cardTop, cardW, cardH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...C.emeraldDark);
  doc.text('DAFTAR ISI DOKUMEN LAPORAN', marginX + 4, cardTop + 6.5);

  const tocItems = [
    `• SAMPUL DOKUMEN RESMI (Halaman 1)`,
    `• KATA PENGANTAR (Halaman 2)`,
    `• DAFTAR ISI, DAFTAR TABEL & GRAFIK (Halaman ${tocPageNumber})`,
    ...chapters.map((ch) => `• BAB ${ch.roman} ${ch.title} — ${ch.tocSummary} (Halaman ${chapterPageMap[ch.key] || '-'})`),
    ...(lampiranStartPage > 0 ? [`• LAMPIRAN DATA TEKNIS UNIT (Halaman ${lampiranStartPage})`] : []),
  ];

  let ty = cardTop + 12.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...C.textDark);
  tocItems.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, cardW - 8) as string[];
    if (ty + wrapped.length * 3.6 < cardTop + cardH - 3) {
      doc.text(wrapped, marginX + 4, ty);
      ty += wrapped.length * 3.6 + 1.6;
    }
  });

  // Right List of Tables/Figures/Charts Card
  const rCardX = marginX + cardW + cardGap;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...C.lineGray);
  doc.roundedRect(rCardX, cardTop, cardW, cardH, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...C.emeraldDark);
  doc.text('DAFTAR TABEL, GAMBAR & GRAFIK', rCardX + 4, cardTop + 6.5);

  const idxItems = [
    `• Gambar 1 & 2: Struktur Organisasi RSUD & Unit (Hal. ${chapterPageMap.pendahuluan || '-'})`,
    `• Tabel 2.1: Komposisi & Sertifikasi SDM Unit (Hal. ${chapterPageMap.profil || '-'})`,
    `• Tabel 2.2: Kelayakan & Kalibrasi Alat Medis (Hal. ${chapterPageMap.profil || '-'})`,
    `• Tabel 3.1 & 3.2: Efisiensi & Komparasi Layanan (Hal. ${chapterPageMap.operasional || '-'})`,
    `• Grafik 3.1: Tren & Komparasi Volume Layanan (Hal. ${chapterPageMap.operasional || '-'})`,
    `• Tabel 3.3: Realisasi Program Kerja Unit (Hal. ${chapterPageMap.operasional || '-'})`,
    `• Tabel 4.1–4.3: Indikator Mutu, SKP & Keluhan (Hal. ${chapterPageMap.mutu || '-'})`,
    ...(form.includeBudget ? [`• Tabel 5.1 & Grafik: Realisasi Anggaran Unit (Hal. ${chapterPageMap.anggaran || '-'})`] : []),
    `• Matriks Kendala & Akar Masalah (Hal. ${chapterPageMap.kendala || '-'})`,
    `• Matriks Rencana Tindak Lanjut / RTL (Hal. ${chapterPageMap.rtl || '-'})`,
    ...(lampiranStartPage > 0 ? [`• Lampiran Data Teknis & Top Diagnosis (Hal. ${lampiranStartPage})`] : []),
  ];

  let ry = cardTop + 12.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...C.textDark);
  idxItems.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, cardW - 8) as string[];
    if (ry + wrapped.length * 3.6 < cardTop + cardH - 3) {
      doc.text(wrapped, rCardX + 4, ry);
      ry += wrapped.length * 3.6 + 1.8;
    }
  });

  // =========================================================================
  // STAMP FOOTERS ON EVERY PAGE (PAGE 2 ONWARD)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.navyFooter);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageH - 14, pageW - marginX, pageH - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...C.textMuted);
    doc.text(pageFooterLabels[p] || kpFooter, marginX, pageH - 9.5);
    doc.text(`Halaman ${p}`, pageW - marginX, pageH - 9.5, { align: 'right' });
  }

  doc.save(`Laporan_Resmi_A4_${sanitizeFileSlug(dataset.unitShortName)}_${sanitizeFileSlug(dataset.periodLabel)}.pdf`);
}

// =========================================================================
// 2. EXPORT PRESENTASI PDF 16:9 LANDSCAPE (GAYA LAPORAN BULANAN LAMPIRAN)
// =========================================================================
export async function exportInstitutionalPdf16x9(
  dataset: InstitutionalReportDataset,
  form: InstitutionalReportFormState,
  brandLogos: BrandLogosConfig
): Promise<void> {
  const logos = await resolveLogos(brandLogos);
  const chapters = getResolvedChapters(form.includeBudget);
  const opChartImg = renderInstitutionalBarChartDataUrl(dataset.operationalChart, 960, 320);
  const budgetChartImg = form.includeBudget
    ? renderInstitutionalBarChartDataUrl(buildBudgetChartSpec(form.budgetList, dataset.periodLabel), 960, 300)
    : '';

  const slideW = 297;
  const slideH = 167.06; // exact 16:9 ratio
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [slideW, slideH] });

  const drawSlideChrome = (slideNum: number, titleBanner?: string) => {
    // White clean canvas
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, slideW, slideH, 'F');

    // Top-left Logos + Instansi
    let lx = 10;
    const ly = 5.5;
    const lh = 9.5;
    if (logos.rsud) {
      doc.addImage(logos.rsud, 'PNG', lx, ly, lh, lh);
      lx += lh + 2;
    }
    if (logos.karawang) {
      doc.addImage(logos.karawang, 'PNG', lx, ly, lh, lh);
      lx += lh + 2;
    }
    if (logos.kemenkes) {
      doc.addImage(logos.kemenkes, 'PNG', lx, ly, lh, lh);
      lx += lh + 2;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...C.textMuted);
    doc.text('PEMERINTAH KABUPATEN KARAWANG', lx + 1.5, ly + 3.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...C.emeraldDark);
    doc.text(`RSUD RENGASDENGKLOK KABUPATEN KARAWANG · ${dataset.unitShortName.toUpperCase()}`, lx + 1.5, ly + 8);

    // Top-right Blue CUTOFF Pill Badge matching attached Monthly PDF
    const pillW = 36;
    const pillX = slideW - 10 - pillW;
    doc.setFillColor(...C.cutoffBlue);
    doc.roundedRect(pillX, ly + 1.5, pillW, 6.2, 2.8, 2.8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.text(`CUTOFF : ${form.cutoffDate}`, pillX + pillW / 2, ly + 5.6, { align: 'center' });

    // Optional Olive-Green Rounded Title Bar for content slides
    if (titleBanner) {
      doc.setFillColor(...C.oliveBanner);
      doc.roundedRect(10, 17.5, slideW - 20, 8.8, 3.8, 3.8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(titleBanner.toUpperCase(), slideW / 2, 23.2, { align: 'center' });
    }

    // Dark Olive Slide Progress Bar with Slide Number
    doc.setFillColor(...C.oliveDark);
    doc.roundedRect(10, slideH - 21.5, slideW - 20, 4.6, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text(String(slideNum).padStart(2, '0'), 14.5, slideH - 18.2);

    // Olive-Green Full-Width Footer Strip
    doc.setFillColor(...C.oliveBanner);
    doc.rect(0, slideH - 13.5, slideW, 9.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text(
      `PRESENTASI ${dataset.reportCategoryLabel} ${dataset.unitShortName.toUpperCase()} — PERIODE ${dataset.periodLabel.toUpperCase()}`,
      11,
      slideH - 7.6
    );
    doc.text(`${form.jabatanPembuat}: ${form.namaPembuat}`, slideW - 11, slideH - 7.6, { align: 'right' });
  };

  // SLIDE 01: COVER (2-Column Asymmetric with Emerald Agenda Card on Right)
  drawSlideChrome(1);

  // Left Olive Pill Badge
  doc.setFillColor(...C.oliveBanner);
  doc.roundedRect(11, 38, 86, 7.2, 3.4, 3.4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text(`PRESENTASI ${dataset.reportCategoryLabel} UNIT KERJA`, 54, 42.8, { align: 'center' });

  // Bold 2-Tone Display Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...C.textDark);
  doc.text('LAPORAN PELAYANAN', 11, 57);
  doc.setTextColor(...C.emeraldDark);
  const unitTitleLines = doc.splitTextToSize(dataset.unitShortName.toUpperCase(), 160) as string[];
  doc.text(unitTitleLines.slice(0, 2), 11, 67);

  // Olive Subtitle
  const subY = 67 + unitTitleLines.slice(0, 2).length * 9.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...C.oliveDark);
  doc.text(`PERIODE ${dataset.periodLabel.toUpperCase()}`, 11, subY + 2);

  // Presenter Block with Olive Vertical Rule
  const presY = subY + 14;
  doc.setFillColor(...C.oliveBanner);
  doc.roundedRect(11, presY, 1.4, 21, 0.6, 0.6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.textMuted);
  doc.text('DISUSUN & DIPRESENTASIKAN OLEH:', 16, presY + 4.5);
  doc.setFontSize(12);
  doc.setTextColor(...C.emeraldDark);
  doc.text(form.namaPembuat, 16, presY + 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...C.textDark);
  doc.text(`${form.jabatanPembuat} — RSUD Rengasdengklok Kabupaten Karawang`, 16, presY + 17.5);

  // Right-Side Deep Emerald Agenda Card
  const agX = 184;
  const agY = 23;
  const agW = 103;
  const agH = 116;
  doc.setFillColor(...C.emeraldDark);
  doc.roundedRect(agX, agY, agW, agH, 5, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(167, 243, 208);
  doc.text(`AGENDA PRESENTASI ${dataset.unitShortName.toUpperCase().slice(0, 26)}`, agX + 6, agY + 9);
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text('DAFTAR ISI MATERI LAPORAN', agX + 6, agY + 16);

  chapters.forEach((ch, idx) => {
    const ry = agY + 21 + idx * 10;
    doc.setFillColor(16, 102, 74);
    doc.roundedRect(agX + 5.5, ry, agW - 11, 8, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(255, 255, 255);
    doc.text(`${ch.slideCode}. ${ch.shortTitle}`.slice(0, 46), agX + 8, ry + 5.3);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(209, 250, 229);
  doc.text('RSUD Rengasdengklok', agX + 6, agY + agH - 5.5);
  doc.text(`${form.kotaPengesahan}, ${form.tanggalPengesahan}`, agX + agW - 6, agY + agH - 5.5, { align: 'right' });

  // CONTENT SLIDES (ONE SLIDE PER RESOLVED CHAPTER)
  let slideCounter = 1;
  for (const ch of chapters) {
    slideCounter += 1;
    doc.addPage([slideW, slideH], 'landscape');
    drawSlideChrome(slideCounter, `${ch.slideCode}. ${ch.title} — ${dataset.periodLabel}`);

    const startY = 30;
    if (ch.key === 'pendahuluan') {
      // Left: Latar Belakang & Tupoksi; Right: Tujuan & Struktur Organisasi
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...C.lineGray);
      doc.roundedRect(10, startY, 134, 111, 3, 3, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...C.emeraldDark);
      doc.text('A. Latar Belakang & Tugas Pokok / Fungsi Unit', 14, startY + 7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...C.textDark);
      const lbLines = doc.splitTextToSize(form.latarBelakang.join('\n\n'), 126) as string[];
      doc.text(lbLines.slice(0, 8), 14, startY + 13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.emeraldMain);
      doc.text('Tugas Pokok & Fungsi Utama:', 14, startY + 54);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.textDark);
      let fy = startY + 60;
      form.tugasPokokFungsi.slice(0, 4).forEach((t, i) => {
        const lines = doc.splitTextToSize(`${i + 1}. ${t}`, 126) as string[];
        doc.text(lines.slice(0, 2), 14, fy);
        fy += Math.min(lines.length, 2) * 4.2 + 2;
      });

      // Right card: Tujuan & Org Chart
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...C.lineGray);
      doc.roundedRect(149, startY, 138, 111, 3, 3, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...C.emeraldDark);
      doc.text('B. Tujuan Pelaporan & Struktur Organisasi Singkat', 153, startY + 7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...C.textDark);
      const tjLines = doc.splitTextToSize(form.tujuanUmum, 130) as string[];
      doc.text(tjLines.slice(0, 4), 153, startY + 13);

      doc.setFillColor(...C.navyFooter);
      doc.roundedRect(160, startY + 34, 116, 8, 1.5, 1.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(form.orgAtasan.slice(0, 56), 218, startY + 39.2, { align: 'center' });

      doc.setFillColor(...C.emeraldMain);
      doc.roundedRect(166, startY + 45, 104, 13, 1.5, 1.5, 'F');
      doc.text(form.orgKepalaUnit.slice(0, 48), 218, startY + 50.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(form.namaPembuat, 218, startY + 55.2, { align: 'center' });

      const teams = form.orgTim.slice(0, 3);
      const tw = (128 - 6) / Math.max(1, teams.length);
      teams.forEach((tm, idx) => {
        const tx = 154 + idx * (tw + 3);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...C.emeraldBorder);
        doc.roundedRect(tx, startY + 62, tw, 43, 2, 2, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...C.emeraldDark);
        const hL = doc.splitTextToSize(tm.title, tw - 4) as string[];
        doc.text(hL, tx + tw / 2, startY + 68, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.setTextColor(...C.textMuted);
        const dL = doc.splitTextToSize(tm.detail, tw - 4) as string[];
        doc.text(dL.slice(0, 5), tx + tw / 2, startY + 78, { align: 'center' });
      });
    } else if (ch.key === 'profil') {
      // Left: SDM & Jam Operasional; Right: Kelengkapan & Kalibrasi Alat
      autoTable(doc, {
        startY: startY,
        margin: { left: 10, right: 153 },
        head: [['Profesi SDM', 'Jml', 'Kompetensi & Sertifikasi']],
        body: form.sdmList.slice(0, 6).map((s) => [s.profesi, String(s.jumlah), `${s.pendidikanKompetensi} · ${s.sertifikasiPelatihan}`]),
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 7.2, cellPadding: 1.8 },
        bodyStyles: { fontSize: 6.9, cellPadding: 1.8 },
        columnStyles: { 1: { halign: 'center' } },
      });
      const yJam = Math.min(slideH - 55, getLastTableY(doc, startY + 55) + 4);
      doc.setFillColor(...C.emeraldMintBg);
      doc.setDrawColor(...C.emeraldBorder);
      doc.roundedRect(10, yJam, 134, 28, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...C.emeraldDark);
      doc.text('Jam Operasional & Pengaturan Shift', 13, yJam + 5.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...C.textDark);
      const jLines = doc.splitTextToSize(`${form.jamOperasional} ${form.pengaturanShift}`, 128) as string[];
      doc.text(jLines.slice(0, 4), 13, yJam + 10.5);

      autoTable(doc, {
        startY: startY,
        margin: { left: 149, right: 10 },
        head: [['Alat Medis / Penunjang', 'Jml', 'Layak', 'Kalibrasi', 'Jadwal']],
        body: form.equipmentList.slice(0, 8).map((e) => [e.namaAlat, String(e.jumlah), String(e.kondisiLayak), e.statusKalibrasi, e.jadwalKalibrasi]),
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 7.2, cellPadding: 1.8 },
        bodyStyles: { fontSize: 6.9, cellPadding: 1.8 },
        columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' } },
      });
    } else if (ch.key === 'operasional') {
      if (opChartImg) {
        doc.addImage(opChartImg, 'PNG', 10, startY - 1, 277, 56);
      }
      autoTable(doc, {
        startY: startY + 57,
        margin: { left: 10, right: 10 },
        head: [dataset.operationalComparisonTable.columns],
        body: [
          ...dataset.operationalComparisonTable.rows.slice(0, 6),
          ...(dataset.operationalComparisonTable.totalRow ? [dataset.operationalComparisonTable.totalRow] : []),
        ],
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 7, cellPadding: 1.6 },
        bodyStyles: { fontSize: 6.8, cellPadding: 1.5 },
        didParseCell: (hk) => {
          if (dataset.operationalComparisonTable.totalRow && hk.section === 'body' && hk.row.index === Math.min(6, dataset.operationalComparisonTable.rows.length)) {
            hk.cell.styles.fillColor = C.emeraldTotalBg;
            hk.cell.styles.textColor = C.emeraldDark;
            hk.cell.styles.fontStyle = 'bold';
          }
        },
      });
    } else if (ch.key === 'mutu') {
      autoTable(doc, {
        startY: startY,
        margin: { left: 10, right: 138 },
        head: [dataset.qualityTable.columns],
        body: dataset.qualityTable.rows.slice(0, 9),
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 6.8, cellPadding: 1.5 },
        bodyStyles: { fontSize: 6.5, cellPadding: 1.4 },
      });

      autoTable(doc, {
        startY: startY,
        margin: { left: 164, right: 10 },
        head: [['Sumber Keluhan', 'Uraian & Penyelesaian', 'Jml', 'Status']],
        body: form.feedbackList.slice(0, 4).map((f) => [f.sumber, `${f.uraian} -> ${f.tindakLanjut}`, String(f.jumlah), f.status]),
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 6.8, cellPadding: 1.5 },
        bodyStyles: { fontSize: 6.5, cellPadding: 1.4 },
        columnStyles: { 2: { halign: 'center' }, 3: { halign: 'center' } },
      });

      const fbY = Math.min(slideH - 58, getLastTableY(doc, startY + 55) + 4);
      doc.setFillColor(...C.emeraldMintBg);
      doc.setDrawColor(...C.emeraldBorder);
      doc.roundedRect(164, fbY, 123, 30, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...C.emeraldDark);
      doc.text('Ringkasan Keselamatan Pasien (IKP) & Audit Mutu', 167, fbY + 5.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...C.textDark);
      const mLines = doc.splitTextToSize(`${form.ringkasanIkp} ${form.ringkasanAuditMutu}`, 117) as string[];
      doc.text(mLines.slice(0, 5), 167, fbY + 10.5);
    } else if (ch.key === 'anggaran') {
      const totalPagu = form.budgetList.reduce((a, b) => a + (Number(b.pagu) || 0), 0);
      const totalReal = form.budgetList.reduce((a, b) => a + (Number(b.realisasi) || 0), 0);
      const totalPct = totalPagu > 0 ? `${((totalReal / totalPagu) * 100).toFixed(1)}%` : '0.0%';

      autoTable(doc, {
        startY: startY,
        margin: { left: 10, right: 10 },
        head: [['Kategori', 'Uraian Pos Anggaran', 'Pagu Target (Rp)', 'Realisasi (Rp)', 'Serapan (%)']],
        body: [
          ...form.budgetList.slice(0, 5).map((b) => [
            b.kategori,
            b.uraian,
            formatRupiah(b.pagu),
            formatRupiah(b.realisasi),
            b.pagu > 0 ? `${((b.realisasi / b.pagu) * 100).toFixed(1)}%` : '0.0%',
          ]),
          ['TOTAL', 'Akumulasi Realisasi Anggaran Unit', formatRupiah(totalPagu), formatRupiah(totalReal), totalPct],
        ],
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 7.4, cellPadding: 1.8 },
        bodyStyles: { fontSize: 7.2, cellPadding: 1.8 },
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
      });

      if (budgetChartImg) {
        const cy = Math.min(slideH - 76, getLastTableY(doc, startY + 46) + 3);
        doc.addImage(budgetChartImg, 'PNG', 10, cy, 277, 50);
      }
    } else if (ch.key === 'kendala') {
      autoTable(doc, {
        startY: startY,
        margin: { left: 10, right: 10 },
        head: [['No', 'Aspek Kendala', 'Uraian Bottleneck / Hambatan', 'Analisis Akar Masalah', 'Dampak']],
        body: form.issuesList.slice(0, 7).map((is, i) => [String(i + 1), is.aspek, is.uraian, is.akarMasalah, is.dampak]),
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 7.6, cellPadding: 2 },
        bodyStyles: { fontSize: 7.3, cellPadding: 2 },
        columnStyles: { 0: { halign: 'center' } },
      });
    } else if (ch.key === 'rtl') {
      autoTable(doc, {
        startY: startY,
        margin: { left: 10, right: 10 },
        head: [['No', 'Kategori', 'Rencana Tindak Lanjut (Perbaikan / Kalibrasi / Pelatihan)', 'Target Capaian', 'Jadwal', 'Penanggung Jawab']],
        body: form.rtlList.slice(0, 7).map((r, i) => [String(i + 1), r.kategori, r.program, r.targetCapaian, r.jadwal, r.pic]),
        theme: 'grid',
        headStyles: { fillColor: C.emeraldDark, fontSize: 7.5, cellPadding: 2 },
        bodyStyles: { fontSize: 7.2, cellPadding: 2 },
        columnStyles: { 0: { halign: 'center' }, 4: { halign: 'center' } },
      });
    } else if (ch.key === 'penutup') {
      doc.setFillColor(...C.emeraldMintBg);
      doc.setDrawColor(...C.emeraldBorder);
      doc.roundedRect(10, startY, 277, 72, 3, 3, 'FD');
      doc.setFillColor(...C.emeraldMain);
      doc.rect(10, startY + 1, 1.8, 70, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...C.emeraldDark);
      doc.text(`Kesimpulan & Rekomendasi Strategis (${dataset.periodLabel})`, 16, startY + 8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...C.textDark);
      let py = startY + 15;
      form.kesimpulan.slice(0, 3).forEach((k) => {
        const lines = doc.splitTextToSize(`• ${k}`, 265) as string[];
        doc.text(lines.slice(0, 2), 16, py);
        py += Math.min(lines.length, 2) * 4.5 + 2;
      });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.emeraldMain);
      doc.text('Rekomendasi Tindak Lanjut:', 16, py + 2);
      py += 7;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.textDark);
      form.rekomendasi.slice(0, 3).forEach((r) => {
        const lines = doc.splitTextToSize(`• ${r}`, 265) as string[];
        doc.text(lines.slice(0, 2), 16, py);
        py += Math.min(lines.length, 2) * 4.3 + 1.5;
      });

      // Right signature card matching Slide 10 of Monthly PDF
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(...C.lineGray);
      doc.roundedRect(212, startY + 76, 75, 32, 3, 3, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...C.textMuted);
      doc.text(`${form.kotaPengesahan}, ${form.tanggalPengesahan}`, 249.5, startY + 83, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.textDark);
      doc.text(form.jabatanPembuat.slice(0, 38), 249.5, startY + 88.5, { align: 'center' });
      doc.setTextColor(...C.emeraldDark);
      doc.text(form.namaPembuat, 249.5, startY + 102, { align: 'center' });
    }
  }

  doc.save(`Presentasi_16x9_${sanitizeFileSlug(dataset.unitShortName)}_${sanitizeFileSlug(dataset.periodLabel)}.pdf`);
}

// =========================================================================
// 3. EXPORT PRESENTASI PPTX 16:9 (EDITABLE POWERPOINT — GAYA BULANAN)
// =========================================================================
export async function exportInstitutionalPptx16x9(
  dataset: InstitutionalReportDataset,
  form: InstitutionalReportFormState,
  brandLogos: BrandLogosConfig
): Promise<void> {
  const logos = await resolveLogos(brandLogos);
  const chapters = getResolvedChapters(form.includeBudget);
  const opChartImg = renderInstitutionalBarChartDataUrl(dataset.operationalChart, 960, 320);
  const budgetChartImg = form.includeBudget
    ? renderInstitutionalBarChartDataUrl(buildBudgetChartSpec(form.budgetList, dataset.periodLabel), 960, 300)
    : '';

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 inches
  pptx.author = form.namaPembuat;
  pptx.company = 'RSUD Rengasdengklok Kabupaten Karawang';
  pptx.title = `${dataset.reportCategoryLabel} ${dataset.unitShortName} — ${dataset.periodLabel}`;

  const HEX = {
    emeraldDark: '064E3B',
    emeraldMain: '15803D',
    emeraldMint: 'ECFDF5',
    emeraldTotal: 'DCFCE7',
    navy: '0B4B6B',
    olive: '84A955',
    oliveDark: '4A6B22',
    blue: '2563EB',
    text: '0F172A',
    muted: '475569',
    border: 'CBD5E1',
  };

  const applySlideChrome = (slide: PptxGenJS.Slide, slideNum: number, titleBanner?: string) => {
    slide.background = { color: 'FFFFFF' };
    let lx = 0.32;
    if (logos.rsud) {
      slide.addImage({ data: logos.rsud, x: lx, y: 0.16, w: 0.34, h: 0.34 });
      lx += 0.4;
    }
    if (logos.karawang) {
      slide.addImage({ data: logos.karawang, x: lx, y: 0.16, w: 0.34, h: 0.34 });
      lx += 0.4;
    }
    if (logos.kemenkes) {
      slide.addImage({ data: logos.kemenkes, x: lx, y: 0.16, w: 0.34, h: 0.34 });
      lx += 0.4;
    }

    slide.addText('PEMERINTAH KABUPATEN KARAWANG', { x: lx + 0.05, y: 0.16, w: 5.5, h: 0.16, fontSize: 7.5, color: HEX.muted });
    slide.addText(`RSUD RENGASDENGKLOK KABUPATEN KARAWANG · ${dataset.unitShortName.toUpperCase()}`, {
      x: lx + 0.05,
      y: 0.31,
      w: 6.2,
      h: 0.19,
      fontSize: 8.5,
      bold: true,
      color: HEX.emeraldDark,
    });

    // Blue CUTOFF Pill
    slide.addShape(pptx.ShapeType.roundRect, { x: 8.38, y: 0.2, w: 1.3, h: 0.24, fill: { color: HEX.blue }, rectRadius: 0.12 });
    slide.addText(`CUTOFF : ${form.cutoffDate}`, {
      x: 8.38,
      y: 0.21,
      w: 1.3,
      h: 0.22,
      fontSize: 7,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
    });

    if (titleBanner) {
      slide.addShape(pptx.ShapeType.roundRect, { x: 0.32, y: 0.6, w: 9.36, h: 0.31, fill: { color: HEX.olive }, rectRadius: 0.14 });
      slide.addText(titleBanner.toUpperCase(), {
        x: 0.4,
        y: 0.62,
        w: 9.2,
        h: 0.27,
        fontSize: 10,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
      });
    }

    // Dark Olive Slide Progress Bar
    slide.addShape(pptx.ShapeType.roundRect, { x: 0.32, y: 4.9, w: 9.36, h: 0.16, fill: { color: HEX.oliveDark }, rectRadius: 0.07 });
    slide.addText(String(slideNum).padStart(2, '0'), {
      x: 0.42,
      y: 4.9,
      w: 0.5,
      h: 0.16,
      fontSize: 7.5,
      bold: true,
      color: 'FFFFFF',
    });

    // Olive Footer Strip
    slide.addShape(pptx.ShapeType.rect, { x: 0, y: 5.18, w: 10, h: 0.34, fill: { color: HEX.olive } });
    slide.addText(
      `PRESENTASI ${dataset.reportCategoryLabel} ${dataset.unitShortName.toUpperCase()} — ${dataset.periodLabel.toUpperCase()}`,
      { x: 0.32, y: 5.23, w: 6.4, h: 0.24, fontSize: 7.5, bold: true, color: 'FFFFFF' }
    );
    slide.addText(`${form.jabatanPembuat}: ${form.namaPembuat}`, {
      x: 6.7,
      y: 5.23,
      w: 2.98,
      h: 0.24,
      fontSize: 7.5,
      bold: true,
      color: 'FFFFFF',
      align: 'right',
    });
  };

  // SLIDE 01: COVER
  const s1 = pptx.addSlide();
  applySlideChrome(s1, 1);

  s1.addShape(pptx.ShapeType.roundRect, { x: 0.36, y: 1.32, w: 2.85, h: 0.26, fill: { color: HEX.olive }, rectRadius: 0.12 });
  s1.addText(`PRESENTASI ${dataset.reportCategoryLabel} UNIT KERJA`, {
    x: 0.36,
    y: 1.34,
    w: 2.85,
    h: 0.22,
    fontSize: 8,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
  });

  s1.addText('LAPORAN PELAYANAN', { x: 0.36, y: 1.72, w: 5.4, h: 0.44, fontSize: 23, bold: true, color: HEX.text });
  s1.addText(dataset.unitShortName.toUpperCase(), { x: 0.36, y: 2.15, w: 5.4, h: 0.55, fontSize: 22, bold: true, color: HEX.emeraldDark });
  s1.addText(`PERIODE ${dataset.periodLabel.toUpperCase()}`, { x: 0.36, y: 2.75, w: 5.4, h: 0.32, fontSize: 12, bold: true, color: HEX.oliveDark });

  s1.addShape(pptx.ShapeType.rect, { x: 0.36, y: 3.3, w: 0.05, h: 0.72, fill: { color: HEX.olive } });
  s1.addText('DISUSUN & DIPRESENTASIKAN OLEH:', { x: 0.52, y: 3.32, w: 5.1, h: 0.18, fontSize: 7.5, bold: true, color: HEX.muted });
  s1.addText(form.namaPembuat, { x: 0.52, y: 3.52, w: 5.1, h: 0.26, fontSize: 12.5, bold: true, color: HEX.emeraldDark });
  s1.addText(`${form.jabatanPembuat} — RSUD Rengasdengklok`, { x: 0.52, y: 3.79, w: 5.1, h: 0.22, fontSize: 8.5, color: HEX.text });

  // Right Emerald Agenda Card
  s1.addShape(pptx.ShapeType.roundRect, { x: 6.18, y: 0.76, w: 3.5, h: 3.92, fill: { color: HEX.emeraldDark }, rectRadius: 0.18 });
  s1.addText('AGENDA PRESENTASI UNIT', { x: 6.38, y: 0.94, w: 3.1, h: 0.2, fontSize: 8, bold: true, color: 'A7F3D0' });
  s1.addText('DAFTAR ISI MATERI LAPORAN', { x: 6.38, y: 1.14, w: 3.1, h: 0.28, fontSize: 11.5, bold: true, color: 'FFFFFF' });

  chapters.forEach((ch, i) => {
    const ry = 1.52 + i * 0.33;
    s1.addShape(pptx.ShapeType.roundRect, { x: 6.36, y: ry, w: 3.14, h: 0.27, fill: { color: '10664A' }, rectRadius: 0.06 });
    s1.addText(`${ch.slideCode}. ${ch.shortTitle}`, { x: 6.46, y: ry + 0.03, w: 2.94, h: 0.21, fontSize: 7.6, bold: true, color: 'FFFFFF' });
  });

  s1.addText('RSUD Rengasdengklok', { x: 6.38, y: 4.38, w: 1.5, h: 0.2, fontSize: 7.5, color: 'D1FAE5' });
  s1.addText(`${form.kotaPengesahan}, ${form.tanggalPengesahan}`, {
    x: 7.8,
    y: 4.38,
    w: 1.7,
    h: 0.2,
    fontSize: 7.5,
    color: 'D1FAE5',
    align: 'right',
  });

  const makeTableRows = (headers: string[], rows: string[][], totalRow?: string[]): PptxGenJS.TableRow[] => {
    const all: PptxGenJS.TableRow[] = [
      headers.map((h) => ({ text: h, options: { bold: true, fill: { color: HEX.emeraldDark }, color: 'FFFFFF' } })),
      ...rows.map((r) => r.map((cell) => ({ text: cell, options: { color: HEX.text } }))),
    ];
    if (totalRow) {
      all.push(totalRow.map((cell) => ({ text: cell, options: { bold: true, fill: { color: HEX.emeraldTotal }, color: HEX.emeraldDark } })));
    }
    return all;
  };

  // CONTENT SLIDES
  let sNum = 1;
  for (const ch of chapters) {
    sNum += 1;
    const sl = pptx.addSlide();
    applySlideChrome(sl, sNum, `${ch.slideCode}. ${ch.title} — ${dataset.periodLabel}`);

    if (ch.key === 'pendahuluan') {
      sl.addShape(pptx.ShapeType.roundRect, { x: 0.32, y: 1.02, w: 4.55, h: 3.74, fill: { color: 'F8FAFC' }, line: { color: HEX.border, pt: 0.75 }, rectRadius: 0.1 });
      sl.addText('A. Latar Belakang & Tugas Pokok Unit', { x: 0.48, y: 1.14, w: 4.2, h: 0.25, fontSize: 9.5, bold: true, color: HEX.emeraldDark });
      sl.addText(
        `${form.latarBelakang[0] || ''}\n\nTugas Pokok & Fungsi:\n${form.tugasPokokFungsi.slice(0, 4).map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
        { x: 0.48, y: 1.44, w: 4.2, h: 3.2, fontSize: 8.2, color: HEX.text, valign: 'top' }
      );

      sl.addShape(pptx.ShapeType.roundRect, { x: 5.05, y: 1.02, w: 4.63, h: 3.74, fill: { color: 'F8FAFC' }, line: { color: HEX.border, pt: 0.75 }, rectRadius: 0.1 });
      sl.addText('B. Tujuan Pelaporan & Struktur Organisasi', { x: 5.2, y: 1.14, w: 4.3, h: 0.25, fontSize: 9.5, bold: true, color: HEX.emeraldDark });
      sl.addText(form.tujuanUmum, { x: 5.2, y: 1.42, w: 4.3, h: 0.65, fontSize: 8.2, color: HEX.text, valign: 'top' });

      sl.addShape(pptx.ShapeType.roundRect, { x: 5.55, y: 2.15, w: 3.6, h: 0.3, fill: { color: HEX.navy }, rectRadius: 0.06 });
      sl.addText(form.orgAtasan, { x: 5.55, y: 2.17, w: 3.6, h: 0.26, fontSize: 7.5, bold: true, color: 'FFFFFF', align: 'center' });
      sl.addShape(pptx.ShapeType.roundRect, { x: 5.75, y: 2.55, w: 3.2, h: 0.46, fill: { color: HEX.emeraldMain }, rectRadius: 0.06 });
      sl.addText(`${form.orgKepalaUnit}\n${form.namaPembuat}`, { x: 5.75, y: 2.57, w: 3.2, h: 0.42, fontSize: 7.5, bold: true, color: 'FFFFFF', align: 'center' });

      form.orgTim.slice(0, 3).forEach((tm, idx) => {
        const tx = 5.2 + idx * 1.48;
        sl.addShape(pptx.ShapeType.roundRect, { x: tx, y: 3.14, w: 1.38, h: 1.44, fill: { color: 'FFFFFF' }, line: { color: 'A7F3D0', pt: 0.75 }, rectRadius: 0.08 });
        sl.addText(tm.title, { x: tx + 0.06, y: 3.2, w: 1.26, h: 0.38, fontSize: 7.2, bold: true, color: HEX.emeraldDark, align: 'center' });
        sl.addText(tm.detail, { x: tx + 0.06, y: 3.6, w: 1.26, h: 0.9, fontSize: 6.8, color: HEX.muted, align: 'center', valign: 'top' });
      });
    } else if (ch.key === 'profil') {
      sl.addTable(
        makeTableRows(
          ['Profesi SDM', 'Jml', 'Kompetensi & Sertifikasi'],
          form.sdmList.slice(0, 6).map((s) => [s.profesi, String(s.jumlah), `${s.pendidikanKompetensi} · ${s.sertifikasiPelatihan}`])
        ),
        { x: 0.32, y: 1.02, w: 4.55, fontSize: 7.8, border: { pt: 0.5, color: HEX.border } }
      );
      sl.addShape(pptx.ShapeType.roundRect, { x: 0.32, y: 3.72, w: 4.55, h: 1.04, fill: { color: HEX.emeraldMint }, line: { color: 'A7F3D0', pt: 0.75 }, rectRadius: 0.08 });
      sl.addText(`Jam Operasional & Shift:\n${form.jamOperasional} ${form.pengaturanShift}`, {
        x: 0.44,
        y: 3.78,
        w: 4.3,
        h: 0.92,
        fontSize: 7.5,
        color: HEX.text,
        valign: 'top',
      });

      sl.addTable(
        makeTableRows(
          ['Alat Medis', 'Jml', 'Layak', 'Kalibrasi', 'Jadwal'],
          form.equipmentList.slice(0, 7).map((e) => [e.namaAlat, String(e.jumlah), String(e.kondisiLayak), e.statusKalibrasi, e.jadwalKalibrasi])
        ),
        { x: 5.02, y: 1.02, w: 4.66, fontSize: 7.6, border: { pt: 0.5, color: HEX.border } }
      );
    } else if (ch.key === 'operasional') {
      if (opChartImg) {
        sl.addImage({ data: opChartImg, x: 0.32, y: 0.98, w: 9.36, h: 1.88 });
      }
      sl.addTable(
        makeTableRows(
          dataset.operationalComparisonTable.columns,
          dataset.operationalComparisonTable.rows.slice(0, 6),
          dataset.operationalComparisonTable.totalRow
        ),
        { x: 0.32, y: 2.94, w: 9.36, fontSize: 7.4, border: { pt: 0.5, color: HEX.border } }
      );
    } else if (ch.key === 'mutu') {
      sl.addTable(
        makeTableRows(dataset.qualityTable.columns, dataset.qualityTable.rows.slice(0, 8)),
        { x: 0.32, y: 1.02, w: 5.1, fontSize: 7.2, border: { pt: 0.5, color: HEX.border } }
      );
      sl.addTable(
        makeTableRows(
          ['Sumber', 'Keluhan / Saran & Tindak Lanjut', 'Jml', 'Status'],
          form.feedbackList.slice(0, 4).map((f) => [f.sumber, `${f.uraian} -> ${f.tindakLanjut}`, String(f.jumlah), f.status])
        ),
        { x: 5.56, y: 1.02, w: 4.12, fontSize: 7.2, border: { pt: 0.5, color: HEX.border } }
      );
      sl.addShape(pptx.ShapeType.roundRect, { x: 5.56, y: 3.55, w: 4.12, h: 1.2, fill: { color: HEX.emeraldMint }, line: { color: 'A7F3D0', pt: 0.75 }, rectRadius: 0.08 });
      sl.addText(`IKP & Audit Mutu:\n${form.ringkasanIkp} ${form.ringkasanAuditMutu}`, {
        x: 5.68,
        y: 3.62,
        w: 3.9,
        h: 1.06,
        fontSize: 7.4,
        color: HEX.text,
        valign: 'top',
      });
    } else if (ch.key === 'anggaran') {
      const totalPagu = form.budgetList.reduce((a, b) => a + (Number(b.pagu) || 0), 0);
      const totalReal = form.budgetList.reduce((a, b) => a + (Number(b.realisasi) || 0), 0);
      const totalPct = totalPagu > 0 ? `${((totalReal / totalPagu) * 100).toFixed(1)}%` : '0.0%';

      sl.addTable(
        makeTableRows(
          ['Kategori', 'Pos Anggaran', 'Pagu (Rp)', 'Realisasi (Rp)', 'Serapan'],
          form.budgetList.slice(0, 4).map((b) => [
            b.kategori,
            b.uraian,
            formatRupiahCompact(b.pagu),
            formatRupiahCompact(b.realisasi),
            b.pagu > 0 ? `${((b.realisasi / b.pagu) * 100).toFixed(1)}%` : '0.0%',
          ]),
          ['TOTAL', 'Akumulasi Realisasi Unit', formatRupiahCompact(totalPagu), formatRupiahCompact(totalReal), totalPct]
        ),
        { x: 0.32, y: 1.0, w: 9.36, fontSize: 8, border: { pt: 0.5, color: HEX.border } }
      );
      if (budgetChartImg) {
        sl.addImage({ data: budgetChartImg, x: 0.32, y: 2.95, w: 9.36, h: 1.82 });
      }
    } else if (ch.key === 'kendala') {
      sl.addTable(
        makeTableRows(
          ['No', 'Aspek', 'Uraian Kendala / Bottleneck', 'Akar Masalah', 'Dampak'],
          form.issuesList.slice(0, 6).map((is, i) => [String(i + 1), is.aspek, is.uraian, is.akarMasalah, is.dampak])
        ),
        { x: 0.32, y: 1.04, w: 9.36, fontSize: 8, border: { pt: 0.5, color: HEX.border } }
      );
    } else if (ch.key === 'rtl') {
      sl.addTable(
        makeTableRows(
          ['No', 'Kategori', 'Rencana Tindak Lanjut', 'Target', 'Jadwal', 'PIC'],
          form.rtlList.slice(0, 6).map((r, i) => [String(i + 1), r.kategori, r.program, r.targetCapaian, r.jadwal, r.pic])
        ),
        { x: 0.32, y: 1.04, w: 9.36, fontSize: 7.8, border: { pt: 0.5, color: HEX.border } }
      );
    } else if (ch.key === 'penutup') {
      sl.addShape(pptx.ShapeType.roundRect, { x: 0.32, y: 1.04, w: 9.36, h: 2.45, fill: { color: HEX.emeraldMint }, line: { color: 'A7F3D0', pt: 0.75 }, rectRadius: 0.1 });
      sl.addText(
        `Kesimpulan & Komitmen Tindak Lanjut (${dataset.periodLabel}):\n${form.kesimpulan.slice(0, 3).map((k) => `• ${k}`).join('\n')}\n\nRekomendasi:\n${form.rekomendasi.slice(0, 2).map((r) => `• ${r}`).join('\n')}`,
        { x: 0.5, y: 1.15, w: 9.0, h: 2.25, fontSize: 8.6, color: HEX.text, valign: 'top' }
      );

      sl.addShape(pptx.ShapeType.roundRect, { x: 6.95, y: 3.65, w: 2.73, h: 1.08, fill: { color: 'F8FAFC' }, line: { color: HEX.border, pt: 0.75 }, rectRadius: 0.08 });
      sl.addText(`${form.kotaPengesahan}, ${form.tanggalPengesahan}\n${form.jabatanPembuat}\n\n${form.namaPembuat}`, {
        x: 7.05,
        y: 3.74,
        w: 2.53,
        h: 0.9,
        fontSize: 8,
        bold: true,
        color: HEX.emeraldDark,
        align: 'center',
      });
    }
  }

  await pptx.writeFile({
    fileName: `Presentasi_16x9_${sanitizeFileSlug(dataset.unitShortName)}_${sanitizeFileSlug(dataset.periodLabel)}.pptx`,
  });
}
