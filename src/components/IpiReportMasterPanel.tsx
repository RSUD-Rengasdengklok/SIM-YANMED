import { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileText,
  Pencil,
  Plus,
  Power,
  Presentation,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  DoctorMasterItem,
  IpiAnalyticsResult,
  IpiBed,
  IpiBootstrapBundle,
  IpiLifeSupportSummary,
  IpiPeriodType,
  IpiRefCategory,
  IpiRefItem,
  IpiReportSignatories,
  IpiScopeCode,
  IpiUnitCode,
  UserProfile,
} from '../shared/types';
import { IPI_UNIT_LABELS, IPI_UNIT_ORDER } from '../shared/ipi';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import rsudLogo from '../assets/images/logo-rsud-rengasdengklok.png';

const SIGNATORIES_STORAGE_KEY = 'sim_yanmed_ipi_signatories_v1';

const DEFAULT_SIGNATORIES: IpiReportSignatories = {
  jabatanPembuat: 'Kepala Instalasi Intensif & Perinatologi',
  namaPembuat: 'dr. Muhammad Husain, Sp.An',
  nipPembuat: 'NIP. 19840512 201101 1 006',
  jabatanMengetahui: 'Kepala Bidang Pelayanan Medik & Penunjang',
  namaMengetahui: 'dr. Hj. Ratna Kusuma, MARS',
  nipMengetahui: 'NIP. 19780915 200604 2 012',
  rtlPdsa: '',
};

const MONTH_OPTIONS = [
  { val: '01', label: 'Januari' },
  { val: '02', label: 'Februari' },
  { val: '03', label: 'Maret' },
  { val: '04', label: 'April' },
  { val: '05', label: 'Mei' },
  { val: '06', label: 'Juni' },
  { val: '07', label: 'Juli' },
  { val: '08', label: 'Agustus' },
  { val: '09', label: 'September' },
  { val: '10', label: 'Oktober' },
  { val: '11', label: 'November' },
  { val: '12', label: 'Desember' },
];

const REF_TABS: Array<{ key: IpiRefCategory; label: string; codePlaceholder: string; valuePlaceholder: string; subPlaceholder: string }> = [
  { key: 'DPJP', label: 'Dokter DPJP', codePlaceholder: 'DPJP-09', valuePlaceholder: 'dr. Nama Dokter, Sp.An', subPlaceholder: 'Spesialisasi' },
  { key: 'ALAT_KRITIS', label: 'Alat Kritis', codePlaceholder: 'VENTILATOR', valuePlaceholder: '8 (Total unit)', subPlaceholder: 'Ventilator Mekanik' },
  { key: 'JAMINAN', label: 'Jaminan', codePlaceholder: 'JAM-08', valuePlaceholder: 'BPJS Kesehatan', subPlaceholder: 'Kategori Jaminan' },
  { key: 'ASAL_MASUK', label: 'Asal Masuk', codePlaceholder: 'ASAL-08', valuePlaceholder: 'IGD / PONEK', subPlaceholder: 'Keterangan' },
  { key: 'CARA_KELUAR', label: 'Cara Keluar', codePlaceholder: 'KLR-08', valuePlaceholder: 'Pindah Ruang Rawat Inap', subPlaceholder: 'Status Keluar' },
  { key: 'ICD10', label: 'ICD-10 Kritis', codePlaceholder: 'J96.0', valuePlaceholder: 'Gagal Napas Akut', subPlaceholder: 'ICU/PICU/NICU' },
];

interface IpiReportMasterPanelProps {
  mode: 'laporan' | 'master';
  user: UserProfile;
  bundle: IpiBootstrapBundle;
  doctors: DoctorMasterItem[];
  lifeSupport: IpiLifeSupportSummary;
  analytics: IpiAnalyticsResult;
  cakupan: IpiScopeCode;
  tipePeriode: IpiPeriodType;
  tahun: number;
  bulan: string;
  triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  onChangeFilter: (next: {
    cakupan?: IpiScopeCode;
    tipePeriode?: IpiPeriodType;
    tahun?: number;
    bulan?: string;
    triwulan?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  }) => void;
  onUpdated: (bundle: IpiBootstrapBundle, msg: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function IpiReportMasterPanel({
  mode,
  user,
  bundle,
  doctors,
  lifeSupport,
  analytics,
  cakupan,
  tipePeriode,
  tahun,
  bulan,
  triwulan,
  onChangeFilter,
  onUpdated,
  onToast,
}: IpiReportMasterPanelProps) {
  // Laporan states
  const [previewFormat, setPreviewFormat] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [signatories, setSignatories] = useState<IpiReportSignatories>(() => {
    try {
      const raw = window.localStorage.getItem(SIGNATORIES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<IpiReportSignatories>;
        return { ...DEFAULT_SIGNATORIES, ...parsed };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SIGNATORIES;
  });
  const [rtlText, setRtlText] = useState(analytics.pdsaNarrative);

  useEffect(() => {
    if (!rtlText.trim()) {
      setRtlText(analytics.pdsaNarrative);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analytics.pdsaNarrative]);

  // Master states
  const [togglingHcu, setTogglingHcu] = useState(false);
  const [newBedUnit, setNewBedUnit] = useState<IpiUnitCode>('ICU');
  const [newBedNo, setNewBedNo] = useState('');
  const [newBedLantai, setNewBedLantai] = useState('Lantai 3');
  const [newBedTipe, setNewBedTipe] = useState('Reguler');
  const [newBedCatatan, setNewBedCatatan] = useState('');
  const [savingBed, setSavingBed] = useState(false);
  const [confirmDeleteBed, setConfirmDeleteBed] = useState<IpiBed | null>(null);

  const [refTab, setRefTab] = useState<IpiRefCategory>('DPJP');
  const [editingRefId, setEditingRefId] = useState('');
  const [refKode, setRefKode] = useState('');
  const [refNilai, setRefNilai] = useState('');
  const [refSubInfo, setRefSubInfo] = useState('');
  const [savingRef, setSavingRef] = useState(false);
  const [confirmDeleteRef, setConfirmDeleteRef] = useState<IpiRefItem | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const todayDmyStr = useMemo(() => formatDmy(new Date().toISOString().slice(0, 10)), []);

  const handleSaveSignatories = () => {
    try {
      window.localStorage.setItem(SIGNATORIES_STORAGE_KEY, JSON.stringify({ ...signatories, rtlPdsa: rtlText }));
      onToast('Pejabat penandatangan disimpan di perangkat.', 'success');
    } catch {
      onToast('Gagal menyimpan konfigurasi penandatangan.', 'error');
    }
  };

  const logReportExport = async (format: 'PDF_A4' | 'PPTX_10_SLIDE') => {
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/logs', {
        method: 'POST',
        body: JSON.stringify({
          tipeRecord: 'LAPORAN',
          periodeBulan: bulan,
          tahun,
          kodeUnit: cakupan === 'ALL' || cakupan === 'NICU_PERINA' ? 'ALL' : cakupan,
          pembuat: user.namaLengkap,
          judulAtauKategori: `Ekspor ${format === 'PDF_A4' ? 'PDF A4 Resmi' : 'PPTX 10 Slide'} · ${analytics.meta.cakupanLabel}`,
          detailDeskripsi: `Periode ${analytics.meta.periodeLabel} · BOR ${analytics.summary.bor}% · VUR ${analytics.summary.vur}%`,
          tindakLanjutAtauFormat: format,
          statusTindakLanjut: 'Selesai',
        }),
      });
      onUpdated(res, `Laporan ${format === 'PDF_A4' ? 'PDF A4' : 'PPTX 10 Slide'} berhasil diunduh & tercatat di log.`);
    } catch {
      onToast(`Laporan ${format === 'PDF_A4' ? 'PDF A4' : 'PPTX 10 Slide'} berhasil diunduh.`, 'success');
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();

      // Official RSUD Kop Surat Header
      doc.setFillColor(6, 78, 59);
      doc.rect(0, 0, pageWidth, 26, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('PEMERINTAH KABUPATEN KARAWANG', pageWidth / 2, 9, { align: 'center' });
      doc.setFontSize(14);
      doc.text('RSUD RENGASDENGKLOK', pageWidth / 2, 15.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text('Jl. Raya Rengasdengklok, Karawang · SIM-YANMED Instalasi Intensif & Perinatologi', pageWidth / 2, 21.5, {
        align: 'center',
      });

      // Document Title & Meta
      doc.setTextColor(15, 30, 23);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('LAPORAN KINERJA & MUTU PELAYANAN INTENSIF DAN PERINATOLOGI', pageWidth / 2, 34, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(
        `Cakupan: ${analytics.meta.cakupanLabel}   |   Periode: ${analytics.meta.periodeLabel}   |   Dicetak: ${todayDmyStr}`,
        pageWidth / 2,
        40,
        { align: 'center' }
      );

      // 1. Barber-Johnson & VUR Summary Table
      autoTable(doc, {
        startY: 45,
        head: [['Kapasitas Bed', 'Hari Rawat (HP)', 'Masuk / Keluar', 'BOR (%)', 'ALOS (hr)', 'TOI (hr)', 'BTO (x)', 'NDR (‰)', 'GDR (‰)', 'VUR (%)']],
        body: [
          [
            String(analytics.summary.kapasitasBed),
            String(analytics.summary.hp),
            `${analytics.summary.masuk} / ${analytics.summary.keluar}`,
            `${analytics.summary.bor}%`,
            String(analytics.summary.alos),
            String(analytics.summary.toi),
            String(analytics.summary.bto),
            String(analytics.summary.ndr),
            String(analytics.summary.gdr),
            `${analytics.summary.vur}%`,
          ],
        ],
        headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 8, halign: 'center' },
        theme: 'grid',
      });

      let cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 68;

      // 2. Unit Comparison
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('1. Komparasi Kinerja per Unit Intensif & Perinatologi', 14, cursorY + 7);
      autoTable(doc, {
        startY: cursorY + 9.5,
        head: [['Unit', 'Bed', 'Masuk', 'Keluar', 'HP', 'BOR (%)', 'ALOS', 'TOI', 'Vent-Days', 'VUR (%)']],
        body: analytics.unitComparison.map((u) => [
          u.kodeUnit,
          String(u.kapasitasBed),
          String(u.masuk),
          String(u.keluar),
          String(u.hp),
          `${u.bor}%`,
          String(u.alos),
          String(u.toi),
          String(u.ventDays),
          `${u.vur}%`,
        ]),
        headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5 },
        theme: 'striped',
      });

      cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY + 35;

      // 3. 10 IMU PMKP (9 Unit + SKP Pencegahan Jatuh)
      const tenthImu = analytics.annualImuReports?.find((r) => r.kode === 'SKP_CEGAH_JATUH');
      const imuRowsForReport = [
        ...analytics.imuList.map((m) => [
          m.unit,
          m.nama,
          `${m.numerator} / ${m.denominator}`,
          m.capaian === null ? 'TDD' : `${m.capaian}%`,
          m.targetText,
          m.status,
        ]),
        ...(tenthImu
          ? [
              [
                'SKP',
                tenthImu.nama,
                `${tenthImu.total.num} / ${tenthImu.total.den}`,
                tenthImu.total.pct === null ? 'TDD' : `${tenthImu.total.pct.toFixed(1)}%`,
                tenthImu.targetText,
                tenthImu.total.status,
              ],
            ]
          : []),
      ];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('2. Capaian 10 Indikator Mutu Unit (IMU) PMKP & Logika TDD', 14, cursorY + 7);
      autoTable(doc, {
        startY: cursorY + 9.5,
        head: [['Unit', 'Indikator Mutu Unit', 'Num / Den', 'Capaian', 'Target', 'Status']],
        body: imuRowsForReport,
        headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 7.2 },
        theme: 'grid',
      });

      // Page 2: 6 SKP, Top 10 ICD-10, SDM/Kendala, RTL PDSA, Signatures
      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('3. Capaian 6 Sasaran Keselamatan Pasien (SKP) & Kepatuhan Sensus Shift', 14, 16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        `Kepatuhan Sensus Shift 3x Sehari: ${analytics.shiftCompliance.persen}% (${analytics.shiftCompliance.filled}/${analytics.shiftCompliance.expected} shift terisi)`,
        14,
        21
      );

      autoTable(doc, {
        startY: 24,
        head: [['Kode', 'Sasaran Keselamatan Pasien (SKP)', 'Num / Den', 'Capaian', 'Target', 'Status']],
        body: analytics.skpSummary.map((s) => [
          s.key,
          s.nama,
          `${s.num} / ${s.den}`,
          s.capaian === null ? 'TDD' : `${s.capaian}%`,
          `>= ${s.target}%`,
          s.status,
        ]),
        headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5 },
        theme: 'grid',
      });

      let y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 72;

      // Top 10 ICD-10
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('4. Top 10 Diagnosis Kritis & Neonatal (ICD-10)', 14, y2 + 7);
      autoTable(doc, {
        startY: y2 + 9.5,
        head: [['No', 'Kode & Diagnosis ICD-10', 'Jumlah Kasus']],
        body:
          analytics.top10Icd.length > 0
            ? analytics.top10Icd.map((d, idx) => [String(idx + 1), d.label, String(d.jumlah)])
            : [['-', 'Belum ada kasus pada periode terpilih', '0']],
        headStyles: { fillColor: [6, 78, 59], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 7.5 },
        theme: 'striped',
      });

      y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y2 + 45;

      // Ringkasan Neonatal BBL & APGAR
      if (analytics.neonatalAnalytics) {
        if (y2 > 225) {
          doc.addPage();
          y2 = 16;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.text('4B. Ringkasan Neonatal: Klasifikasi BBL (4 Kategori) & APGAR Menit 1 / Menit 5', 14, y2 + 7);
        autoTable(doc, {
          startY: y2 + 9.5,
          head: [['Kategori Berat Badan Lahir (BBL)', 'Jumlah', 'Kategori APGAR Skor', 'Menit 1', 'Menit 5']],
          body: [0, 1, 2, 3].map((idx) => {
            const bblKey = analytics.neonatalAnalytics.bblKeys[idx] || '';
            const apgarKey = analytics.neonatalAnalytics.apgarKeys[idx] || '';
            return [
              bblKey || '-',
              bblKey ? String(analytics.neonatalAnalytics.bblTotals[bblKey] || 0) : '-',
              apgarKey || '-',
              apgarKey ? String(analytics.neonatalAnalytics.apgar1Totals[apgarKey] || 0) : '-',
              apgarKey ? String(analytics.neonatalAnalytics.apgar5Totals[apgarKey] || 0) : '-',
            ];
          }),
          headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 7.5 },
          bodyStyles: { fontSize: 7.5 },
          theme: 'grid',
        });
        y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y2 + 35;
      }

      // Kendala & RTL
      if (y2 > 220) {
        doc.addPage();
        y2 = 16;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('5. Evaluasi Mutu & Rencana Tindak Lanjut (RTL PDSA)', 14, y2 + 7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const rtlLines = doc.splitTextToSize(rtlText || analytics.pdsaNarrative || '-', pageWidth - 28);
      doc.text(rtlLines, 14, y2 + 12.5);

      const sigY = Math.min(252, y2 + 22 + rtlLines.length * 4.5);
      doc.setFontSize(8.5);
      doc.text(`Rengasdengklok, ${todayDmyStr}`, pageWidth - 78, sigY);
      doc.setFont('helvetica', 'bold');
      doc.text('Mengetahui,', 20, sigY + 6);
      doc.text(signatories.jabatanMengetahui, 20, sigY + 10.5);
      doc.text('Pembuat Laporan,', pageWidth - 78, sigY + 6);
      doc.text(signatories.jabatanPembuat, pageWidth - 78, sigY + 10.5);

      doc.setFont('helvetica', 'bold');
      doc.text(signatories.namaMengetahui, 20, sigY + 28);
      doc.text(signatories.namaPembuat, pageWidth - 78, sigY + 28);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(signatories.nipMengetahui, 20, sigY + 32.5);
      doc.text(signatories.nipPembuat, pageWidth - 78, sigY + 32.5);

      doc.save(`Laporan_Intensif_Perina_${cakupan}_${tahun}_${bulan}.pdf`);
      await logReportExport('PDF_A4');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat dokumen PDF A4.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportPptx = async () => {
    setExportingPptx(true);
    try {
      const pptx = new PptxGenJS();
      pptx.layout = 'LAYOUT_16x9';
      pptx.author = user.namaLengkap;
      pptx.company = 'RSUD Rengasdengklok';
      pptx.title = `Laporan Intensif & Perinatologi - ${analytics.meta.periodeLabel}`;

      const EMERALD = '064E3B';
      const GREEN = '15803D';
      const LIGHT_BG = 'F6FAF7';
      const TEXT = '0F1E17';
      const MUTED = '55695E';

      const addHeader = (slide: PptxGenJS.Slide, title: string, slideNum: number) => {
        slide.background = { color: LIGHT_BG };
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.72, fill: { color: EMERALD } });
        slide.addText(title, {
          x: 0.4,
          y: 0.14,
          w: 8.2,
          h: 0.44,
          fontSize: 16,
          bold: true,
          color: 'FFFFFF',
        });
        slide.addText(`${slideNum}/10 · RSUD Rengasdengklok`, {
          x: 7.4,
          y: 0.2,
          w: 2.3,
          h: 0.3,
          fontSize: 9,
          align: 'right',
          color: 'A7F3D0',
        });
      };

      // Slide 1: Cover
      const s1 = pptx.addSlide();
      s1.background = { color: EMERALD };
      s1.addText('SIM-YANMED · RSUD RENGASDENGKLOK', {
        x: 0.6,
        y: 0.8,
        w: 8.8,
        h: 0.4,
        fontSize: 12,
        bold: true,
        color: '6EE7B7',
      });
      s1.addText('Laporan Kinerja & Mutu Pelayanan\nIntensif & Perinatologi', {
        x: 0.6,
        y: 1.45,
        w: 8.8,
        h: 1.5,
        fontSize: 28,
        bold: true,
        color: 'FFFFFF',
      });
      s1.addText(`Cakupan: ${analytics.meta.cakupanLabel}\nPeriode: ${analytics.meta.periodeLabel}`, {
        x: 0.6,
        y: 3.15,
        w: 8.5,
        h: 0.9,
        fontSize: 14,
        color: 'D1FAE5',
      });
      s1.addText(
        `Pembuat: ${signatories.namaPembuat} (${signatories.jabatanPembuat})\nTanggal Cetak: ${todayDmyStr}`,
        { x: 0.6, y: 4.5, w: 8.5, h: 0.7, fontSize: 10, color: 'A7F3D0' }
      );

      // Slide 2: Kapasitas Bed & Alat Life-Support
      const s2 = pptx.addSlide();
      addHeader(s2, 'Kapasitas Bed & Ketersediaan Alat Life-Support', 2);
      const lsRows: PptxGenJS.TableRow[] = [
        [
          { text: 'Peralatan / Bed Kritis', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' } },
          { text: 'Terpakai', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' } },
          { text: 'Tersedia', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' } },
          { text: 'Total', options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' } },
        ],
        ...[
          lifeSupport.ventilator,
          lifeSupport.incubator,
          lifeSupport.cpap,
          lifeSupport.monitor,
          lifeSupport.infantWarmer,
          lifeSupport.syringePump,
          lifeSupport.infusionPump,
        ].map((item) => [
          { text: item.nama },
          { text: String(item.used), options: { align: 'center' as const } },
          { text: String(item.available), options: { align: 'center' as const, bold: true, color: GREEN } },
          { text: String(item.total), options: { align: 'center' as const } },
        ]),
      ];
      s2.addTable(lsRows, { x: 0.5, y: 1.0, w: 9.0, fontSize: 11, border: { pt: 0.5, color: 'CBD5E1' } });
      s2.addText(
        `Kapasitas Bed Aktif: ${lifeSupport.beds.total} bed (Ready: ${lifeSupport.beds.ready} · Occupied: ${lifeSupport.beds.occupied} · Cleaning: ${lifeSupport.beds.cleaning}) · HCU Lantai 4: ${bundle.hcuActive ? 'AKTIF (+5 Bed)' : 'NON-AKTIF'}`,
        { x: 0.5, y: 4.75, w: 9.0, h: 0.45, fontSize: 11, bold: true, color: EMERALD }
      );

      // Slide 3: Ringkasan Barber-Johnson & VUR
      const s3 = pptx.addSlide();
      addHeader(s3, 'Ringkasan Indikator Barber-Johnson & VUR', 3);
      const kpis = [
        ['BOR', `${analytics.summary.bor}%`, analytics.summary.borStatus],
        ['ALOS', `${analytics.summary.alos} hr`, 'Ideal 3-6 hr'],
        ['TOI', `${analytics.summary.toi} hr`, 'Ideal 1-3 hr'],
        ['BTO', `${analytics.summary.bto}x`, 'Periode'],
        ['NDR', `${analytics.summary.ndr}‰`, 'Meninggal >=48j'],
        ['GDR', `${analytics.summary.gdr}‰`, 'Total Kematian'],
        ['Vent-Days', `${analytics.summary.ventDays} hr`, 'Pemakaian Vent'],
        ['VUR', `${analytics.summary.vur}%`, 'Vent / Hari Rawat'],
      ];
      kpis.forEach(([lbl, val, sub], idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const x = 0.45 + col * 2.32;
        const y = 1.15 + row * 1.9;
        s3.addShape(pptx.ShapeType.roundRect, {
          x,
          y,
          w: 2.15,
          h: 1.6,
          fill: { color: 'FFFFFF' },
          line: { color: 'CBD5E1', pt: 0.75 },
        });
        s3.addText(lbl, { x: x + 0.15, y: y + 0.15, w: 1.85, h: 0.3, fontSize: 11, bold: true, color: MUTED });
        s3.addText(val, { x: x + 0.15, y: y + 0.52, w: 1.85, h: 0.55, fontSize: 22, bold: true, color: EMERALD });
        s3.addText(sub, { x: x + 0.15, y: y + 1.15, w: 1.85, h: 0.3, fontSize: 9.5, color: TEXT });
      });

      // Slide 4: Komparasi Unit
      const s4 = pptx.addSlide();
      addHeader(s4, 'Komparasi Kinerja Antar Unit Intensif & Perinatologi', 4);
      s4.addTable(
        [
          ['Unit', 'Bed', 'Masuk', 'Keluar', 'HP', 'BOR%', 'ALOS', 'TOI', 'Vent-Days', 'VUR%'].map((h) => ({
            text: h,
            options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF', align: 'center' as const },
          })),
          ...analytics.unitComparison.map((u) => [
            { text: u.kodeUnit, options: { bold: true } },
            { text: String(u.kapasitasBed), options: { align: 'center' as const } },
            { text: String(u.masuk), options: { align: 'center' as const } },
            { text: String(u.keluar), options: { align: 'center' as const } },
            { text: String(u.hp), options: { align: 'center' as const } },
            { text: `${u.bor}%`, options: { align: 'center' as const } },
            { text: String(u.alos), options: { align: 'center' as const } },
            { text: String(u.toi), options: { align: 'center' as const } },
            { text: String(u.ventDays), options: { align: 'center' as const } },
            { text: `${u.vur}%`, options: { align: 'center' as const } },
          ]),
        ],
        { x: 0.4, y: 1.05, w: 9.2, fontSize: 10, border: { pt: 0.5, color: 'CBD5E1' } }
      );

      // Slide 5: 10 Indikator Mutu Unit (IMU)
      const s5 = pptx.addSlide();
      addHeader(s5, 'Capaian 10 Indikator Mutu Unit (IMU) PMKP & Status TDD', 5);
      const tenthSlideImu = analytics.annualImuReports?.find((r) => r.kode === 'SKP_CEGAH_JATUH');
      const s5Rows: PptxGenJS.TableRow[] = [
        ['Unit', 'Indikator Mutu Unit', 'Num/Den', 'Capaian', 'Target', 'Status'].map((h) => ({
          text: h,
          options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' },
        })),
        ...analytics.imuList.map((m) => [
          { text: m.unit, options: { bold: true } },
          { text: m.nama },
          { text: `${m.numerator}/${m.denominator}`, options: { align: 'center' as const } },
          { text: m.capaian === null ? 'TDD' : `${m.capaian}%`, options: { align: 'center' as const, bold: true } },
          { text: m.targetText, options: { align: 'center' as const } },
          {
            text: m.status,
            options: {
              align: 'center' as const,
              bold: true,
              color: m.status === 'TERCAPAI' ? GREEN : m.status === 'EVALUASI' ? 'DC2626' : '64748B',
            },
          },
        ]),
        ...(tenthSlideImu
          ? [
              [
                { text: 'SKP', options: { bold: true } },
                { text: tenthSlideImu.nama },
                { text: `${tenthSlideImu.total.num}/${tenthSlideImu.total.den}`, options: { align: 'center' as const } },
                {
                  text: tenthSlideImu.total.pct === null ? 'TDD' : `${tenthSlideImu.total.pct.toFixed(1)}%`,
                  options: { align: 'center' as const, bold: true },
                },
                { text: tenthSlideImu.targetText, options: { align: 'center' as const } },
                {
                  text: tenthSlideImu.total.status,
                  options: {
                    align: 'center' as const,
                    bold: true,
                    color:
                      tenthSlideImu.total.status === 'TERCAPAI'
                        ? GREEN
                        : tenthSlideImu.total.status === 'EVALUASI'
                          ? 'DC2626'
                          : '64748B',
                  },
                },
              ],
            ]
          : []),
      ];
      s5.addTable(s5Rows, { x: 0.35, y: 0.88, w: 9.3, fontSize: 8.2, border: { pt: 0.5, color: 'CBD5E1' } });

      // Slide 6: 6 SKP & Kepatuhan Sensus Shift
      const s6 = pptx.addSlide();
      addHeader(s6, '6 Sasaran Keselamatan Pasien (SKP) & Kepatuhan Sensus Shift', 6);
      s6.addTable(
        [
          ['Kode', 'Sasaran Keselamatan Pasien', 'Num/Den', 'Capaian', 'Target', 'Status'].map((h) => ({
            text: h,
            options: { bold: true, fill: { color: GREEN }, color: 'FFFFFF' },
          })),
          ...analytics.skpSummary.map((s) => [
            { text: s.key, options: { bold: true } },
            { text: s.nama },
            { text: `${s.num}/${s.den}`, options: { align: 'center' as const } },
            { text: s.capaian === null ? 'TDD' : `${s.capaian}%`, options: { align: 'center' as const, bold: true } },
            { text: `>= ${s.target}%`, options: { align: 'center' as const } },
            { text: s.status, options: { align: 'center' as const, bold: true } },
          ]),
        ],
        { x: 0.4, y: 1.0, w: 9.2, fontSize: 10, border: { pt: 0.5, color: 'CBD5E1' } }
      );
      s6.addText(
        `Kepatuhan Sensus Shift 3x Sehari: ${analytics.shiftCompliance.persen}% (${analytics.shiftCompliance.filled}/${analytics.shiftCompliance.expected} shift terkonfirmasi)`,
        { x: 0.4, y: 4.75, w: 9.2, h: 0.4, fontSize: 11, bold: true, color: EMERALD }
      );

      // Slide 7: Distribusi Demografi, Jaminan & Cara Keluar
      const s7 = pptx.addSlide();
      addHeader(s7, 'Distribusi Jaminan, Asal Masuk & Cara Keluar', 7);
      const jamLines = Object.entries(analytics.distributions.jaminan)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => `• ${k}: ${v} pasien`)
        .join('\n');
      const asalLines = Object.entries(analytics.distributions.asalMasuk)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => `• ${k}: ${v} pasien`)
        .join('\n');
      const klrLines = Object.entries(analytics.distributions.caraKeluar)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => `• ${k}: ${v} pasien`)
        .join('\n');

      [
        ['Jaminan Pembiayaan', jamLines || 'Belum ada data'],
        ['Asal Masuk Pasien', asalLines || 'Belum ada data'],
        ['Cara Keluar / Disposisi', klrLines || 'Belum ada data'],
      ].forEach(([title, body], idx) => {
        const x = 0.4 + idx * 3.12;
        s7.addShape(pptx.ShapeType.roundRect, {
          x,
          y: 1.1,
          w: 2.95,
          h: 3.85,
          fill: { color: 'FFFFFF' },
          line: { color: 'CBD5E1', pt: 0.75 },
        });
        s7.addText(title, { x: x + 0.15, y: 1.25, w: 2.65, h: 0.35, fontSize: 12, bold: true, color: EMERALD });
        s7.addText(body, { x: x + 0.15, y: 1.7, w: 2.65, h: 3.1, fontSize: 10.5, color: TEXT, valign: 'top' });
      });
      if (analytics.neonatalAnalytics) {
        const bblLine = analytics.neonatalAnalytics.bblKeys
          .map((k) => `${k.split(' ')[0]}: ${analytics.neonatalAnalytics.bblTotals[k] || 0}`)
          .join(' · ');
        const apgarLine = analytics.neonatalAnalytics.apgarKeys
          .map(
            (k) =>
              `${k}: M1=${analytics.neonatalAnalytics.apgar1Totals[k] || 0}/M5=${analytics.neonatalAnalytics.apgar5Totals[k] || 0}`
          )
          .join(' · ');
        s7.addText(`Neonatal BBL: ${bblLine}   |   APGAR: ${apgarLine}`, {
          x: 0.4,
          y: 5.05,
          w: 9.2,
          h: 0.35,
          fontSize: 8.8,
          bold: true,
          color: EMERALD,
        });
      }

      // Slide 8: Top 10 ICD-10
      const s8 = pptx.addSlide();
      addHeader(s8, 'Top 10 Diagnosis Kritis & Neonatal (ICD-10)', 8);
      s8.addTable(
        [
          ['No', 'Kode & Diagnosis ICD-10', 'Jumlah'].map((h) => ({
            text: h,
            options: { bold: true, fill: { color: EMERALD }, color: 'FFFFFF' },
          })),
          ...(analytics.top10Icd.length > 0
            ? analytics.top10Icd.map((d, i) => [
                { text: String(i + 1), options: { align: 'center' as const } },
                { text: d.label },
                { text: String(d.jumlah), options: { align: 'center' as const, bold: true } },
              ])
            : [[{ text: '-' }, { text: 'Belum ada data diagnosis pada periode ini' }, { text: '0' }]]),
        ],
        { x: 0.45, y: 0.95, w: 9.1, fontSize: 9.5, border: { pt: 0.5, color: 'CBD5E1' } }
      );

      // Slide 9: Log SDM & Kendala Alkes/Sarpras
      const s9 = pptx.addSlide();
      addHeader(s9, 'SDM Unit & Kendala Alkes / Sarpras Kritis', 9);
      const sdmText =
        analytics.sdmList.length > 0
          ? analytics.sdmList
              .slice(0, 5)
              .map((l) => `• [${l.kodeUnit}] ${l.judulAtauKategori}: ${l.detailDeskripsi}`)
              .join('\n')
          : '• Belum ada catatan SDM pada periode terpilih.';
      const kendalaText =
        analytics.kendalaList.length > 0
          ? analytics.kendalaList
              .slice(0, 5)
              .map((l) => `• [${l.kodeUnit} · ${l.statusTindakLanjut}] ${l.judulAtauKategori}: ${l.detailDeskripsi}`)
              .join('\n')
          : '• Tidak ada kendala alkes/sarpras tercatat pada periode ini.';
      s9.addShape(pptx.ShapeType.roundRect, { x: 0.45, y: 1.0, w: 9.1, h: 1.9, fill: { color: 'FFFFFF' }, line: { color: 'CBD5E1', pt: 0.75 } });
      s9.addText('Komposisi SDM Unit', { x: 0.65, y: 1.1, w: 8.7, h: 0.3, fontSize: 12, bold: true, color: EMERALD });
      s9.addText(sdmText, { x: 0.65, y: 1.45, w: 8.7, h: 1.35, fontSize: 10, color: TEXT, valign: 'top' });

      s9.addShape(pptx.ShapeType.roundRect, { x: 0.45, y: 3.1, w: 9.1, h: 2.1, fill: { color: 'FFFFFF' }, line: { color: 'CBD5E1', pt: 0.75 } });
      s9.addText('Kendala Alkes / Sarpras & Tindak Lanjut', { x: 0.65, y: 3.2, w: 8.7, h: 0.3, fontSize: 12, bold: true, color: 'B45309' });
      s9.addText(kendalaText, { x: 0.65, y: 3.55, w: 8.7, h: 1.55, fontSize: 10, color: TEXT, valign: 'top' });

      // Slide 10: Evaluasi & RTL PDSA
      const s10 = pptx.addSlide();
      addHeader(s10, 'Evaluasi Mutu & Rencana Tindak Lanjut (RTL PDSA)', 10);
      s10.addShape(pptx.ShapeType.roundRect, { x: 0.45, y: 1.05, w: 9.1, h: 2.95, fill: { color: 'FFFFFF' }, line: { color: GREEN, pt: 1 } });
      s10.addText(rtlText || analytics.pdsaNarrative, {
        x: 0.65,
        y: 1.25,
        w: 8.7,
        h: 2.6,
        fontSize: 11.5,
        color: TEXT,
        valign: 'top',
      });
      s10.addText(
        `Mengetahui: ${signatories.namaMengetahui} (${signatories.jabatanMengetahui})\nPembuat Laporan: ${signatories.namaPembuat} (${signatories.jabatanPembuat})`,
        { x: 0.45, y: 4.3, w: 9.1, h: 0.7, fontSize: 10, bold: true, color: EMERALD }
      );

      await pptx.writeFile({ fileName: `Presentasi_Intensif_Perina_10Slide_${cakupan}_${tahun}_${bulan}.pptx` });
      await logReportExport('PPTX_10_SLIDE');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat presentasi PPTX 10 Slide.', 'error');
    } finally {
      setExportingPptx(false);
    }
  };

  // Master actions
  const handleToggleHcu = async () => {
    setTogglingHcu(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/hcu-toggle', {
        method: 'POST',
        body: JSON.stringify({ activate: !bundle.hcuActive }),
      });
      onUpdated(res, res.message || 'Status ekspansi HCU berhasil diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status 5 Bed HCU.', 'error');
    } finally {
      setTogglingHcu(false);
    }
  };

  const handleAddBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBedNo.trim()) {
      onToast('Nomor Bed wajib diisi.', 'error');
      return;
    }
    setSavingBed(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/beds', {
        method: 'POST',
        body: JSON.stringify({
          kodeUnit: newBedUnit,
          noBed: newBedNo.trim().toUpperCase(),
          lantai: newBedLantai.trim(),
          tipeBed: newBedTipe.trim(),
          catatanBed: newBedCatatan.trim(),
          isActive: newBedUnit === 'HCU' ? bundle.hcuActive : true,
        }),
      });
      setNewBedNo('');
      setNewBedCatatan('');
      onUpdated(res, res.message || 'Master Bed berhasil ditambahkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah bed.', 'error');
    } finally {
      setSavingBed(false);
    }
  };

  const handleDeleteBed = async () => {
    if (!confirmDeleteBed) return;
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/beds/${encodeURIComponent(confirmDeleteBed.idBed)}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteBed(null);
      onUpdated(res, res.message || 'Bed berhasil dihapus.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus bed.', 'error');
    }
  };

  const handleSaveRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refKode.trim() || !refNilai.trim()) {
      onToast('Kode dan Nilai referensi wajib diisi.', 'error');
      return;
    }
    setSavingRef(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/references', {
        method: 'POST',
        body: JSON.stringify({
          id: editingRefId || undefined,
          kategori: refTab,
          kode: refKode.trim().toUpperCase(),
          nilai: refNilai.trim(),
          subInfo: refSubInfo.trim(),
        }),
      });
      setEditingRefId('');
      setRefKode('');
      setRefNilai('');
      setRefSubInfo('');
      onUpdated(res, res.message || 'Referensi berhasil disimpan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan referensi.', 'error');
    } finally {
      setSavingRef(false);
    }
  };

  const handleDeleteRef = async () => {
    if (!confirmDeleteRef) return;
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/references/${encodeURIComponent(confirmDeleteRef.id)}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteRef(null);
      onUpdated(res, res.message || 'Item referensi berhasil dihapus.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus referensi.', 'error');
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/reset', { method: 'POST' });
      setConfirmResetOpen(false);
      onUpdated(res, res.message || 'Data demo Intensif & Perinatologi berhasil direset.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mereset data demo.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const SLIDE_TITLES = [
    '1. Sampul Resmi',
    '2. Bed & Alat Kritis',
    '3. Barber-Johnson & VUR',
    '4. Komparasi Unit',
    '5. 10 IMU PMKP (TDD)',
    '6. 6 SKP & Sensus Shift',
    '7. Distribusi & Neonatal',
    '8. Top 10 ICD-10',
    '9. SDM & Kendala Alkes',
    '10. Evaluasi & RTL PDSA',
  ];

  if (mode === 'laporan') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Controls Column */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
              Parameter & Format Pratinjau
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPreviewFormat('pdf')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  previewFormat === 'pdf'
                    ? 'bg-[#064E3B] text-white border-[#064E3B]'
                    : 'bg-[#F6FAF7] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#243B31]'
                }`}
              >
                PDF A4 Resmi
              </button>
              <button
                type="button"
                onClick={() => setPreviewFormat('pptx')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  previewFormat === 'pptx'
                    ? 'bg-[#064E3B] text-white border-[#064E3B]'
                    : 'bg-[#F6FAF7] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#243B31]'
                }`}
              >
                PPTX 10 Slide
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  Cakupan Unit
                </label>
                <select
                  value={cakupan}
                  onChange={(e) => onChangeFilter({ cakupan: e.target.value as IpiScopeCode })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
                >
                  <option value="ALL">Semua Unit Intensif &amp; Perina</option>
                  <option value="NICU_PERINA">Klaster Neonatal (NICU + Perina)</option>
                  {bundle.activeUnits.map((u) => (
                    <option key={u} value={u}>
                      {IPI_UNIT_LABELS[u]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
                    Tipe Periode
                  </label>
                  <select
                    value={tipePeriode}
                    onChange={(e) => onChangeFilter({ tipePeriode: e.target.value as IpiPeriodType })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
                  >
                    <option value="BULANAN">Bulanan</option>
                    <option value="TRIWULAN">Triwulan</option>
                    <option value="TAHUNAN">Tahunan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
                    Tahun
                  </label>
                  <select
                    value={tahun}
                    onChange={(e) => onChangeFilter({ tahun: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
                  >
                    {[tahun - 1, tahun, tahun + 1].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {tipePeriode === 'BULANAN' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
                    Bulan
                  </label>
                  <select
                    value={bulan}
                    onChange={(e) => onChangeFilter({ bulan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.val} value={m.val}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {tipePeriode === 'TRIWULAN' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
                    Triwulan
                  </label>
                  <select
                    value={triwulan}
                    onChange={(e) => onChangeFilter({ triwulan: e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4' })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
                  >
                    <option value="Q1">Triwulan I (Jan–Mar)</option>
                    <option value="Q2">Triwulan II (Apr–Jun)</option>
                    <option value="Q3">Triwulan III (Jul–Sep)</option>
                    <option value="Q4">Triwulan IV (Okt–Des)</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingPdf ? 'Menyiapkan...' : 'Unduh PDF A4'}
              </button>
              <button
                type="button"
                disabled={exportingPptx}
                onClick={handleExportPptx}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Presentation className="w-3.5 h-3.5" />
                {exportingPptx ? 'Menyiapkan...' : 'Unduh PPTX 10 Slide'}
              </button>
            </div>
          </div>

          {/* Signatories & RTL PDSA Card */}
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">Pejabat Penandatangan &amp; RTL PDSA</h4>
              <button
                type="button"
                onClick={handleSaveSignatories}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
              >
                <Save className="w-3 h-3" /> Simpan
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <input
                value={signatories.jabatanPembuat}
                onChange={(e) => setSignatories((s) => ({ ...s, jabatanPembuat: e.target.value }))}
                placeholder="Jabatan Pembuat Laporan"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31]"
              />
              <input
                value={signatories.namaPembuat}
                onChange={(e) => setSignatories((s) => ({ ...s, namaPembuat: e.target.value }))}
                placeholder="Nama Pembuat Laporan"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31]"
              />
              <input
                value={signatories.nipPembuat}
                onChange={(e) => setSignatories((s) => ({ ...s, nipPembuat: e.target.value }))}
                placeholder="NIP Pembuat"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31]"
              />
              <div className="h-px bg-[#E6EFE9] dark:bg-[#1E3129] my-1" />
              <input
                value={signatories.jabatanMengetahui}
                onChange={(e) => setSignatories((s) => ({ ...s, jabatanMengetahui: e.target.value }))}
                placeholder="Jabatan Mengetahui"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31]"
              />
              <input
                value={signatories.namaMengetahui}
                onChange={(e) => setSignatories((s) => ({ ...s, namaMengetahui: e.target.value }))}
                placeholder="Nama Mengetahui"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31]"
              />
              <input
                value={signatories.nipMengetahui}
                onChange={(e) => setSignatories((s) => ({ ...s, nipMengetahui: e.target.value }))}
                placeholder="NIP Mengetahui"
                className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31]"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Narasi Evaluasi &amp; RTL PDSA
                </label>
                <button
                  type="button"
                  onClick={() => setRtlText(analytics.pdsaNarrative)}
                  className="text-[10px] font-bold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  Muat Otomatis
                </button>
              </div>
              <textarea
                rows={4}
                value={rtlText}
                onChange={(e) => setRtlText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] text-xs leading-relaxed"
              />
            </div>
          </div>
        </div>

        {/* Right Live Preview Column */}
        <div className="xl:col-span-8">
          {previewFormat === 'pdf' ? (
            <div className="bg-white text-[#0F1E17] rounded-3xl border border-[#DCE7DF] shadow-md p-6 sm:p-8 space-y-5">
              {/* Official RSUD Kop Surat */}
              <div className="flex items-center gap-4 pb-4 border-b-2 border-[#064E3B]">
                <img
                  src={rsudLogo}
                  alt="Logo RSUD Rengasdengklok"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-contain shrink-0"
                />
                <div className="flex-1 text-center">
                  <p className="text-[11px] font-bold tracking-wider text-[#55695E]">PEMERINTAH KABUPATEN KARAWANG</p>
                  <h3 className="text-lg font-extrabold text-[#064E3B]">RSUD RENGASDENGKLOK</h3>
                  <p className="text-[11px] text-[#55695E]">
                    Instalasi Intensif (ICU, PICU, NICU{bundle.hcuActive ? ', HCU' : ''}) &amp; Perinatologi · SK Direktur No. 000.8.1.1/337/RSUD-Rdk/XI/2026
                  </p>
                </div>
              </div>

              <div className="text-center space-y-0.5">
                <h4 className="text-sm font-extrabold uppercase tracking-wide text-[#0F1E17]">
                  Laporan Kinerja &amp; Mutu Pelayanan Intensif dan Perinatologi
                </h4>
                <p className="text-xs text-[#55695E]">
                  {analytics.meta.cakupanLabel} · Periode <strong>{analytics.meta.periodeLabel}</strong> · Tanggal Cetak {todayDmyStr}
                </p>
              </div>

              {/* Barber-Johnson Strip */}
              <div className="grid grid-cols-5 gap-2">
                {[
                  ['BOR', `${analytics.summary.bor}%`],
                  ['ALOS', `${analytics.summary.alos} hr`],
                  ['TOI', `${analytics.summary.toi} hr`],
                  ['NDR / GDR', `${analytics.summary.ndr} / ${analytics.summary.gdr}‰`],
                  ['VUR (Vent)', `${analytics.summary.vur}%`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-[#F6FAF7] border border-[#DCE7DF] p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#55695E]">{k}</div>
                    <div className="font-mono text-sm font-extrabold text-[#064E3B] mt-0.5 tabular-nums">{v}</div>
                  </div>
                ))}
              </div>

              {/* 10 IMU Table Preview */}
              <div className="space-y-1.5">
                <h5 className="text-xs font-bold text-[#064E3B]">Capaian 10 Indikator Mutu Unit (IMU) PMKP</h5>
                <div className="overflow-x-auto border border-[#DCE7DF] rounded-xl">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-[#064E3B] text-white">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Unit</th>
                        <th className="py-1.5 px-2.5 text-left">Indikator Mutu</th>
                        <th className="py-1.5 px-2.5 text-center">Num/Den</th>
                        <th className="py-1.5 px-2.5 text-center">Capaian</th>
                        <th className="py-1.5 px-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EFE9]">
                      {analytics.imuList.map((m) => (
                        <tr key={m.kode}>
                          <td className="py-1.5 px-2.5 font-bold">{m.unit}</td>
                          <td className="py-1.5 px-2.5">{m.nama}</td>
                          <td className="py-1.5 px-2.5 text-center font-mono tabular-nums">
                            {m.numerator}/{m.denominator}
                          </td>
                          <td className="py-1.5 px-2.5 text-center font-mono font-bold tabular-nums">
                            {m.capaian === null ? 'TDD' : `${m.capaian}%`}
                          </td>
                          <td className="py-1.5 px-2.5 text-center">
                            <span
                              className={`font-bold ${
                                m.status === 'TERCAPAI'
                                  ? 'text-[#15803D]'
                                  : m.status === 'EVALUASI'
                                    ? 'text-red-600'
                                    : 'text-slate-500'
                              }`}
                            >
                              {m.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {(() => {
                        const tenth = analytics.annualImuReports?.find((r) => r.kode === 'SKP_CEGAH_JATUH');
                        if (!tenth) return null;
                        return (
                          <tr key={tenth.kode}>
                            <td className="py-1.5 px-2.5 font-bold">SKP</td>
                            <td className="py-1.5 px-2.5">{tenth.nama}</td>
                            <td className="py-1.5 px-2.5 text-center font-mono tabular-nums">
                              {tenth.total.num}/{tenth.total.den}
                            </td>
                            <td className="py-1.5 px-2.5 text-center font-mono font-bold tabular-nums">
                              {tenth.total.pct === null ? 'TDD' : `${tenth.total.pct.toFixed(1)}%`}
                            </td>
                            <td className="py-1.5 px-2.5 text-center">
                              <span
                                className={`font-bold ${
                                  tenth.total.status === 'TERCAPAI'
                                    ? 'text-[#15803D]'
                                    : tenth.total.status === 'EVALUASI'
                                      ? 'text-red-600'
                                      : 'text-slate-500'
                                }`}
                              >
                                {tenth.total.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Ringkasan Neonatal BBL & APGAR */}
              {analytics.neonatalAnalytics && (
                <div className="space-y-1.5">
                  <h5 className="text-xs font-bold text-[#064E3B]">
                    Ringkasan Neonatal: Keterangan Bayi (BBL) &amp; APGAR Skor 1&apos; / 5&apos;
                  </h5>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {analytics.neonatalAnalytics.bblKeys.map((k) => (
                      <div key={k} className="rounded-xl bg-[#F6FAF7] border border-[#DCE7DF] p-2 text-center">
                        <div className="text-[10px] font-semibold text-[#55695E] truncate">{k}</div>
                        <div className="font-mono text-sm font-extrabold text-[#064E3B] tabular-nums">
                          {analytics.neonatalAnalytics.bblTotals[k] || 0} bayi
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 6 SKP Preview */}
              <div className="space-y-1.5">
                <h5 className="text-xs font-bold text-[#064E3B]">
                  Ringkasan 6 SKP &amp; Sensus Shift ({analytics.shiftCompliance.persen}%)
                </h5>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {analytics.skpSummary.map((s) => (
                    <div key={s.key} className="rounded-xl bg-[#F6FAF7] border border-[#DCE7DF] px-3 py-2 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#064E3B]">{s.key}</span>
                        <span className="font-mono font-bold tabular-nums">
                          {s.capaian === null ? 'TDD' : `${s.capaian}%`}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#55695E] truncate mt-0.5">{s.nama}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* RTL PDSA */}
              <div className="rounded-xl bg-[#F6FAF7] border border-[#DCE7DF] p-3.5 text-xs space-y-1">
                <div className="font-bold text-[#064E3B]">Evaluasi &amp; Rencana Tindak Lanjut (RTL PDSA)</div>
                <p className="whitespace-pre-line text-[#1E3328] leading-relaxed">{rtlText || analytics.pdsaNarrative}</p>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-6 pt-3 text-xs text-center">
                <div>
                  <p className="text-[#55695E]">Mengetahui,</p>
                  <p className="font-bold">{signatories.jabatanMengetahui}</p>
                  <div className="h-12" />
                  <p className="font-bold underline">{signatories.namaMengetahui}</p>
                  <p className="text-[11px] font-mono text-[#55695E]">{signatories.nipMengetahui}</p>
                </div>
                <div>
                  <p className="text-[#55695E]">Rengasdengklok, {todayDmyStr}</p>
                  <p className="font-bold">{signatories.jabatanPembuat}</p>
                  <div className="h-12" />
                  <p className="font-bold underline">{signatories.namaPembuat}</p>
                  <p className="text-[11px] font-mono text-[#55695E]">{signatories.nipPembuat}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                  Pratinjau Dek Presentasi 10 Slide ({SLIDE_TITLES[slideIdx]})
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                    disabled={slideIdx === 0}
                    className="p-1.5 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-xs font-bold px-2 tabular-nums">
                    {slideIdx + 1} / 10
                  </span>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((i) => Math.min(9, i + 1))}
                    disabled={slideIdx === 9}
                    className="p-1.5 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 16:9 Live Slide Stage */}
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[#DCE7DF] dark:border-[#243B31] bg-[#F6FAF7] text-[#0F1E17] flex flex-col">
                {slideIdx === 0 ? (
                  <div className="flex-1 bg-[#064E3B] text-white p-8 flex flex-col justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-white rounded-xl p-1.5">
                        <img src={rsudLogo} alt="Logo RSUD" className="w-9 h-9 object-contain" />
                      </div>
                      <span className="text-xs font-bold tracking-widest text-emerald-200">
                        SIM-YANMED · RSUD RENGASDENGKLOK
                      </span>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                        Laporan Kinerja &amp; Mutu Pelayanan Intensif &amp; Perinatologi
                      </h3>
                      <p className="text-sm text-emerald-100">
                        {analytics.meta.cakupanLabel} · {analytics.meta.periodeLabel}
                      </p>
                    </div>
                    <div className="text-xs text-emerald-200/90">
                      {signatories.namaPembuat} · {signatories.jabatanPembuat} · {todayDmyStr}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="bg-[#064E3B] text-white px-5 py-3 flex items-center justify-between">
                      <span className="text-sm font-bold">{SLIDE_TITLES[slideIdx]}</span>
                      <span className="text-[11px] font-mono text-emerald-200">
                        {slideIdx + 1}/10 · RSUD Rengasdengklok
                      </span>
                    </div>
                    <div className="flex-1 p-5 overflow-y-auto text-xs space-y-3">
                      {slideIdx === 1 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {[
                            lifeSupport.ventilator,
                            lifeSupport.incubator,
                            lifeSupport.cpap,
                            lifeSupport.monitor,
                            lifeSupport.infantWarmer,
                            lifeSupport.syringePump,
                            lifeSupport.infusionPump,
                          ].map((ls) => (
                            <div key={ls.kode} className="rounded-xl bg-white border border-[#DCE7DF] p-3">
                              <div className="text-[11px] font-semibold text-[#55695E]">{ls.nama}</div>
                              <div className="font-mono text-lg font-extrabold text-[#064E3B] mt-1 tabular-nums">
                                {ls.available} / {ls.total}
                              </div>
                              <div className="text-[10px] text-[#55695E]">Terpakai: {ls.used}</div>
                            </div>
                          ))}
                        </div>
                      )}
                      {slideIdx === 2 && (
                        <div className="grid grid-cols-4 gap-3">
                          {[
                            ['BOR', `${analytics.summary.bor}%`],
                            ['ALOS', `${analytics.summary.alos} hr`],
                            ['TOI', `${analytics.summary.toi} hr`],
                            ['BTO', `${analytics.summary.bto}x`],
                            ['NDR', `${analytics.summary.ndr}‰`],
                            ['GDR', `${analytics.summary.gdr}‰`],
                            ['Vent-Days', `${analytics.summary.ventDays} hr`],
                            ['VUR', `${analytics.summary.vur}%`],
                          ].map(([k, v]) => (
                            <div key={k} className="rounded-xl bg-white border border-[#DCE7DF] p-3 text-center">
                              <div className="text-[11px] text-[#55695E] font-semibold">{k}</div>
                              <div className="font-mono text-xl font-extrabold text-[#064E3B] mt-1">{v}</div>
                            </div>
                          ))}
                        </div>
                      )}
                      {slideIdx === 3 && (
                        <table className="w-full text-[11px] bg-white border border-[#DCE7DF]">
                          <thead className="bg-[#E8F5EC] text-[#064E3B]">
                            <tr>
                              <th className="p-2 text-left">Unit</th>
                              <th className="p-2">Bed</th>
                              <th className="p-2">Masuk</th>
                              <th className="p-2">Keluar</th>
                              <th className="p-2">BOR</th>
                              <th className="p-2">VUR</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6EFE9]">
                            {analytics.unitComparison.map((u) => (
                              <tr key={u.kodeUnit}>
                                <td className="p-2 font-bold">{u.kodeUnit}</td>
                                <td className="p-2 text-center font-mono">{u.kapasitasBed}</td>
                                <td className="p-2 text-center font-mono">{u.masuk}</td>
                                <td className="p-2 text-center font-mono">{u.keluar}</td>
                                <td className="p-2 text-center font-mono font-bold">{u.bor}%</td>
                                <td className="p-2 text-center font-mono">{u.vur}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {slideIdx === 4 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {analytics.imuList.map((m) => (
                            <div key={m.kode} className="rounded-xl bg-white border border-[#DCE7DF] p-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold text-[#15803D]">{m.unit}</span>
                                <p className="font-semibold truncate">{m.nama}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-mono font-extrabold text-sm">
                                  {m.capaian === null ? 'TDD' : `${m.capaian}%`}
                                </div>
                                <div className="text-[10px] font-bold text-[#55695E]">{m.status}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {slideIdx === 5 && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {analytics.skpSummary.map((s) => (
                              <div key={s.key} className="rounded-xl bg-white border border-[#DCE7DF] p-3">
                                <div className="font-bold text-[#064E3B]">{s.key} · {s.capaian === null ? 'TDD' : `${s.capaian}%`}</div>
                                <div className="text-[11px] text-[#55695E] mt-0.5">{s.nama}</div>
                              </div>
                            ))}
                          </div>
                          <p className="font-bold text-[#064E3B]">
                            Kepatuhan Sensus 3x Shift: {analytics.shiftCompliance.persen}% ({analytics.shiftCompliance.filled}/{analytics.shiftCompliance.expected})
                          </p>
                        </div>
                      )}
                      {slideIdx === 6 && (
                        <div className="grid grid-cols-3 gap-3">
                          {[
                            ['Jaminan', analytics.distributions.jaminan],
                            ['Asal Masuk', analytics.distributions.asalMasuk],
                            ['Cara Keluar', analytics.distributions.caraKeluar],
                          ].map(([title, map]) => (
                            <div key={title as string} className="rounded-xl bg-white border border-[#DCE7DF] p-3 space-y-1">
                              <div className="font-bold text-[#064E3B]">{title as string}</div>
                              {Object.entries(map as Record<string, number>)
                                .sort((a, b) => b[1] - a[1])
                                .slice(0, 5)
                                .map(([k, v]) => (
                                  <div key={k} className="flex justify-between text-[11px]">
                                    <span className="truncate pr-2">{k}</span>
                                    <span className="font-mono font-bold">{v}</span>
                                  </div>
                                ))}
                            </div>
                          ))}
                        </div>
                      )}
                      {slideIdx === 7 && (
                        <div className="space-y-1.5">
                          {analytics.top10Icd.map((d, i) => (
                            <div key={d.label} className="flex items-center justify-between bg-white border border-[#DCE7DF] rounded-xl px-3 py-1.5">
                              <span>
                                <strong className="font-mono mr-2">{i + 1}.</strong>
                                {d.label}
                              </span>
                              <span className="font-mono font-bold text-[#064E3B]">{d.jumlah} kasus</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {slideIdx === 8 && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-xl bg-white border border-[#DCE7DF] p-3 space-y-1.5">
                            <div className="font-bold text-[#064E3B]">SDM Unit ({analytics.sdmList.length})</div>
                            {analytics.sdmList.slice(0, 4).map((l) => (
                              <p key={l.idRecord} className="text-[11px]">• [{l.kodeUnit}] {l.judulAtauKategori}: {l.detailDeskripsi}</p>
                            ))}
                          </div>
                          <div className="rounded-xl bg-white border border-[#DCE7DF] p-3 space-y-1.5">
                            <div className="font-bold text-amber-700">Kendala Alkes/Sarpras ({analytics.kendalaList.length})</div>
                            {analytics.kendalaList.slice(0, 4).map((l) => (
                              <p key={l.idRecord} className="text-[11px]">• [{l.kodeUnit}] {l.judulAtauKategori} ({l.statusTindakLanjut})</p>
                            ))}
                          </div>
                        </div>
                      )}
                      {slideIdx === 9 && (
                        <div className="rounded-xl bg-white border border-[#15803D] p-4 space-y-3">
                          <p className="whitespace-pre-line leading-relaxed text-[#0F1E17]">
                            {rtlText || analytics.pdsaNarrative}
                          </p>
                          <div className="pt-2 border-t border-[#E6EFE9] text-[11px] font-semibold text-[#064E3B]">
                            Mengetahui: {signatories.namaMengetahui} · Pembuat: {signatories.namaPembuat}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* 10 Slide Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {SLIDE_TITLES.map((t, idx) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-left truncate border transition-colors cursor-pointer ${
                      slideIdx === idx
                        ? 'bg-[#064E3B] text-white border-[#064E3B]'
                        : 'bg-[#F6FAF7] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#243B31]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // MASTER DATA MODE
  const hcuBeds = bundle.beds.filter((b) => b.kodeUnit === 'HCU');
  const hcuOccupied = hcuBeds.filter((b) => b.statusBed === 'OCCUPIED').length;
  const activeRefMeta = REF_TABS.find((t) => t.key === refTab) || REF_TABS[0];
  const filteredRefs = bundle.references.filter((r) => r.kategori === refTab);

  return (
    <div className="space-y-5">
      {/* Saklar Ekspansi 5 Bed HCU Lantai 4 */}
      <div className="rounded-3xl bg-gradient-to-r from-[#064E3B] to-[#0F6A44] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-200">
            <Power className="w-4 h-4" />
            SAKLAR EKSPANSI KAPASITAS · SK DIREKTUR RSUD RENGASDENGKLOK
          </div>
          <h3 className="text-lg font-extrabold">
            5 Bed High Care Unit (HCU) Lantai 4 — Status: {bundle.hcuActive ? 'AKTIF (24 Bed Total)' : 'NON-AKTIF (19 Bed Standar)'}
          </h3>
          <p className="text-xs text-emerald-100/90 max-w-2xl">
            Saat diaktifkan, 5 bed HCU otomatis muncul di Bed Board, Layar TV Publik, opsi Mutasi Step-Down dari ICU, dan pembagi perhitungan BOR. Sistem melarang penonaktifan apabila masih ada bed HCU berstatus OCCUPIED ({hcuOccupied} terisi saat ini).
          </p>
        </div>

        <button
          type="button"
          disabled={togglingHcu}
          onClick={handleToggleHcu}
          className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
            bundle.hcuActive
              ? 'bg-white text-[#064E3B] hover:bg-emerald-50'
              : 'bg-[#10B981] text-[#052E23] hover:bg-[#34D399]'
          }`}
        >
          <Power className="w-4 h-4" />
          {togglingHcu
            ? 'Memproses...'
            : bundle.hcuActive
              ? 'Nonaktifkan 5 Bed HCU'
              : 'Aktifkan 5 Bed HCU Lantai 4'}
        </button>
      </div>

      {/* Master Bed CRUD */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <BedDouble className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
            Master Tempat Tidur Intensif &amp; Perinatologi ({bundle.beds.length} Terdaftar)
          </h3>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Data Demo
          </button>
        </div>

        <form onSubmit={handleAddBed} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 bg-[#F6FAF7] dark:bg-[#0B1410] p-3.5 rounded-2xl border border-[#DCE7DF] dark:border-[#243B31]">
          <select
            value={newBedUnit}
            onChange={(e) => setNewBedUnit(e.target.value as IpiUnitCode)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold"
          >
            {IPI_UNIT_ORDER.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <input
            value={newBedNo}
            onChange={(e) => setNewBedNo(e.target.value)}
            placeholder="No Bed (mis. ICU-08)"
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          />
          <input
            value={newBedLantai}
            onChange={(e) => setNewBedLantai(e.target.value)}
            placeholder="Lantai (mis. Lantai 3)"
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          />
          <select
            value={newBedTipe}
            onChange={(e) => setNewBedTipe(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          >
            <option value="Reguler">Reguler</option>
            <option value="Isolasi">Isolasi</option>
            <option value="Inkubator">Inkubator</option>
            <option value="Box Bayi">Box Bayi</option>
          </select>
          <input
            value={newBedCatatan}
            onChange={(e) => setNewBedCatatan(e.target.value)}
            placeholder="Catatan (opsional)"
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          />
          <button
            type="submit"
            disabled={savingBed}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Bed
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3">No. Bed</th>
                <th className="py-2.5 px-3">Lantai</th>
                <th className="py-2.5 px-3">Tipe</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Aktif</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {bundle.beds.map((b) => (
                <tr key={b.idBed} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                  <td className="py-2 px-3 font-bold text-[#064E3B] dark:text-[#34D399]">{b.kodeUnit}</td>
                  <td className="py-2 px-3 font-mono font-bold text-[#0F1E17] dark:text-white">{b.noBed}</td>
                  <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">{b.lantai}</td>
                  <td className="py-2 px-3">
                    {b.tipeBed}
                    {b.catatanBed ? <span className="text-[#55695E] dark:text-[#9BB2A5]"> · {b.catatanBed}</span> : null}
                  </td>
                  <td className="py-2 px-3 font-mono font-bold">{b.statusBed}</td>
                  <td className="py-2 px-3">
                    {b.isActive ? (
                      <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#34D399] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                      </span>
                    ) : (
                      <span className="text-slate-400 font-semibold">Non-Aktif</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      disabled={b.statusBed === 'OCCUPIED'}
                      onClick={() => setConfirmDeleteBed(b)}
                      title={b.statusBed === 'OCCUPIED' ? 'Bed sedang terisi pasien' : 'Hapus Bed'}
                      className="p-1.5 rounded-lg text-[#55695E] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Master Referensi CRUD */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
            Master Referensi (DPJP, Alat Kritis, Jaminan, Asal, Cara Keluar, ICD-10)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {REF_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setRefTab(t.key);
                  setEditingRefId('');
                  setRefKode('');
                  setRefNilai('');
                  setRefSubInfo('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  refTab === t.key
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F6FAF7] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {refTab === 'DPJP' ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#ECF6F0] dark:bg-[#102019] border border-[#C6E4D0] dark:border-[#214233] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2.5 text-[#064E3B] dark:text-[#A7F3D0]">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Tersinkronisasi Otomatis dengan Master Data Dokter RSUD</p>
                  <p className="text-[11px] text-[#1E3A2D] dark:text-[#9BB2A5] mt-0.5">
                    Daftar DPJP Utama, DPJP Konsulen, DPJP Sebelumnya (Readmisi), dan Mutasi di modul Intensif &amp; Perinatologi diambil langsung dari menu <strong>Master Data</strong> terpusat agar seragam dengan IGD, Rawat Inap, BDRS, dan Rekam Medis. Untuk menambah atau mengubah dokter, kelola melalui menu <strong>Master Data</strong>.
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#064E3B] text-white font-mono font-bold text-[11px] shrink-0">
                {doctors.filter((d) => d.statusAktif).length} Aktif / {doctors.length} Total
              </span>
            </div>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 px-3">Kode</th>
                    <th className="py-2 px-3">Nama Dokter / DPJP</th>
                    <th className="py-2 px-3">Spesialisasi</th>
                    <th className="py-2 px-3">NIP / SIP</th>
                    <th className="py-2 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {doctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                      <td className="py-2 px-3 font-mono font-bold text-[#064E3B] dark:text-[#34D399]">{doc.id}</td>
                      <td className="py-2 px-3 font-semibold text-[#0F1E17] dark:text-white">{doc.nama}</td>
                      <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">{doc.spesialisasi || '-'}</td>
                      <td className="py-2 px-3 font-mono text-[#55695E] dark:text-[#9BB2A5]">{doc.nipSip || '-'}</td>
                      <td className="py-2 px-3 text-right">
                        {doc.statusAktif ? (
                          <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#34D399] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                          </span>
                        ) : (
                          <span className="text-slate-400 font-semibold">Non-Aktif</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleSaveRef} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-[#F6FAF7] dark:bg-[#0B1410] p-3.5 rounded-2xl border border-[#DCE7DF] dark:border-[#243B31]">
              <input
                value={refKode}
                onChange={(e) => setRefKode(e.target.value)}
                placeholder={activeRefMeta.codePlaceholder}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs font-mono"
              />
              <input
                value={refNilai}
                onChange={(e) => setRefNilai(e.target.value)}
                placeholder={activeRefMeta.valuePlaceholder}
                className="sm:col-span-4 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
              />
              <input
                value={refSubInfo}
                onChange={(e) => setRefSubInfo(e.target.value)}
                placeholder={activeRefMeta.subPlaceholder}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
              />
              <button
                type="submit"
                disabled={savingRef}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {editingRefId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {editingRefId ? 'Perbarui' : 'Simpan'}
              </button>
            </form>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 px-3">Kode</th>
                    <th className="py-2 px-3">{refTab === 'ALAT_KRITIS' ? 'Total Unit' : 'Nilai / Nama'}</th>
                    <th className="py-2 px-3">Keterangan</th>
                    <th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {filteredRefs.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                      <td className="py-2 px-3 font-mono font-bold text-[#064E3B] dark:text-[#34D399]">{r.kode}</td>
                      <td className="py-2 px-3 font-semibold text-[#0F1E17] dark:text-white">{r.nilai}</td>
                      <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">{r.subInfo || '-'}</td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRefId(r.id);
                            setRefKode(r.kode);
                            setRefNilai(r.nilai);
                            setRefSubInfo(r.subInfo);
                          }}
                          className="p-1.5 rounded-lg text-[#55695E] hover:text-[#15803D] cursor-pointer mr-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRef(r)}
                          className="p-1.5 rounded-lg text-[#55695E] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Confirm Delete Bed Modal */}
      {confirmDeleteBed && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h4 className="text-base font-bold text-[#0F1E17] dark:text-white">Hapus Master Bed?</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Bed <strong className="font-mono text-[#0F1E17] dark:text-white">{confirmDeleteBed.noBed}</strong> ({confirmDeleteBed.kodeUnit}) akan dihapus dari daftar kapasitas ruang.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBed(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteBed}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Reference Modal */}
      {confirmDeleteRef && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h4 className="text-base font-bold text-[#0F1E17] dark:text-white">Hapus Item Referensi?</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Referensi <strong className="font-mono text-[#0F1E17] dark:text-white">{confirmDeleteRef.kode}</strong> ({confirmDeleteRef.nilai}) akan dihapus.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteRef(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteRef}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Demo Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h4 className="text-base font-bold">Reset Data Simulasi IPI?</h4>
            </div>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Seluruh data bed, pasien, sensus shift, 6 SKP, dan log SDM/Kendala modul Intensif &amp; Perinatologi akan dikembalikan ke data awal simulasi RSUD Rengasdengklok.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDemo}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {resetting ? 'Mereset...' : 'Ya, Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
