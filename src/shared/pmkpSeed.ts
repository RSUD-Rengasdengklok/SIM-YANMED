import {
  computeIkpRiskGrading,
  PMKP_INDICATORS,
  type PmkpCultureSurveyResponse,
  type PmkpIkpReport,
  type PmkpMonthlyEntry,
  type PmkpPdsaRecord,
  type PmkpStateBundle,
  type PmkpValidationStatus,
} from './pmkp';

export function createInitialPmkpSeed(): PmkpStateBundle {
  const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const entries: Record<string, PmkpMonthlyEntry> = {};

  // Deterministic pseudo-random helper so seeds are reproducible
  const hashStr = (s: string) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  };

  const pdsaSamples: Record<string, PmkpPdsaRecord> = {
    'INM-05': {
      plan: 'Menurunkan waktu tunggu rawat jalan > 60 menit melalui penataan slot pendaftaran MJKN dan pengiriman berkas H-1.',
      doAction: 'Uji coba alur antrian digital terpisah pasien kontrol dan pasien baru di Poli Penyakit Dalam & Anak sejak Oktober 2026.',
      baselineValue: 74.5,
      postValue: 86.0,
      studyAnalysis: 'Setelah 2 bulan intervensi, capaian meningkat +11,5% dan melampaui target nasional >= 80%.',
      decision: 'ADOPSI',
      actNote: 'Standardisasi SPO Alur Antrian Rawat Jalan dan replikasi ke seluruh poliklinik mulai Januari 2027.',
      updatedAt: '2026-12-18T10:15:00.000Z',
      updatedBy: 'dr. Iin Indriati, MAP',
    },
    'INM-01': {
      plan: 'Meningkatkan kepatuhan kebersihan tangan 5 momen di ruang rawat inap dan IGD minimal 85%.',
      doAction: 'Penambahan dispenser handrub di setiap ujung tempat tidur dan edukasi langsung saat operan shift.',
      baselineValue: 78.0,
      postValue: 83.5,
      studyAnalysis: 'Capaian naik +5,5% tetapi belum konsisten di shift malam. Perlu supervisi tambahan dan audit observasi.',
      decision: 'ADAPTASI',
      actNote: 'Lanjut Siklus PDSA 2 dengan penunjukan champion hand hygiene tiap shift jaga.',
      updatedAt: '2026-12-19T14:20:00.000Z',
      updatedBy: 'dr. Erick Kristianto A, Sp.A',
    },
    'INM-07': {
      plan: 'Memastikan visite DPJP rawat inap tepat pukul 06.00–14.00 WIB sesuai standar INM >= 80%.',
      doAction: 'Pengiriman pengingat jadwal visite otomatis melalui grup koordinasi DPJP pukul 07.30.',
      baselineValue: 72.0,
      postValue: 71.5,
      studyAnalysis: 'Pesan pengingat saja tidak efektif karena konflik jadwal poliklinik pagi dan operasi elektif.',
      decision: 'ABANDON',
      actNote: 'Hentikan strategi pengingat grup; lakukan RCA ulang penjadwalan bersama Komite Medik.',
      updatedAt: '2026-12-17T09:00:00.000Z',
      updatedBy: 'dr. Hatim Alwan',
    },
    'IMU-RAD-02': {
      plan: 'Menekan angka reject/pengulangan foto rontgen di bawah atau sama dengan 2%.',
      doAction: 'Kalibrasi faktor eksposi CR/DR dan briefing teknik posisi pasien pediatrik.',
      baselineValue: 3.1,
      postValue: 1.6,
      studyAnalysis: 'Reject rate turun signifikan dari 3,1% menjadi 1,6% (di bawah ambang batas <= 2%).',
      decision: 'ADOPSI',
      actNote: 'Pertahankan checklist eksposi harian radiografer dan evaluasi reject analysis tiap bulan.',
      updatedAt: '2026-12-16T15:30:00.000Z',
      updatedBy: 'dr. Iin Indriati, MAP',
    },
    'IMU-FAR-02': {
      plan: 'Mencegah kesalahan penyerahan obat (Zero Dispensing Error) di depo rawat jalan.',
      doAction: 'Penerapan telaah 5 benar dan pemisahan rak obat LASA dengan stiker penanda kontras.',
      baselineValue: 98.4,
      postValue: 99.6,
      studyAnalysis: 'Kesalahan berkurang namun masih ada 1 kasus KNC etiket; diperlukan double check barcode.',
      decision: 'ADAPTASI',
      actNote: 'Lanjutkan dengan uji coba pemindaian label resep pada jam sibuk.',
      updatedAt: '2026-12-20T11:10:00.000Z',
      updatedBy: 'dr. Noval Fajrian C.',
    },
  };

  for (const def of PMKP_INDICATORS) {
    months.forEach((month, mIdx) => {
      const seedKey = `${month}__${def.id}`;
      const h = hashStr(seedKey);
      const isLatest = month === '2026-12';

      let validationStatus: PmkpValidationStatus = 'VALID';
      if (!isLatest) {
        validationStatus = h % 9 === 0 ? 'VALID_DENGAN_CATATAN' : 'VALID';
      } else {
        const mod = def.order % 7;
        if (mod === 0 || mod === 1) validationStatus = 'VALID';
        else if (mod === 2) validationStatus = 'VALID_DENGAN_CATATAN';
        else if (mod === 3) validationStatus = 'MENUNGGU_PMKP';
        else if (mod === 4) validationStatus = 'MENUNGGU_KARU';
        else if (mod === 5) validationStatus = 'DRAFT_UNIT';
        else validationStatus = 'TIDAK_VALID';
      }

      if (def.id === 'IMU-K3-02' && isLatest) {
        entries[seedKey] = {
          id: seedKey,
          indicatorId: def.id,
          month,
          useManualOverride: true,
          isZeroConfirmed: true,
          numerator: 0,
          denominator: 0,
          indexScore: null,
          evidenceNote: 'Nihil insiden kecelakaan kerja bulan Desember 2026 (dikonfirmasi 0/0 sesuai SPO hal. 192).',
          validationStatus: 'VALID',
          picSubmittedAt: '2026-12-20T08:00:00.000Z',
          picSubmittedBy: 'Petugas K3RS',
          karuVerifiedAt: '2026-12-20T10:30:00.000Z',
          karuVerifiedBy: 'Kepala Unit K3RS',
          karuNote: 'Sudah diverifikasi terhadap logbook K3RS dan IGD.',
          pmkpValidatedAt: '2026-12-21T09:00:00.000Z',
          pmkpValidatedBy: 'dr. Iin Indriati, MAP',
          pmkpValidationNote: 'Data nihil tervalidasi.',
          updatedAt: '2026-12-21T09:00:00.000Z',
          updatedBy: 'dr. Iin Indriati, MAP',
        };
        return;
      }

      if (def.unitMeasure === 'INDEX') {
        const isRi = def.id === 'IMU-RI-02';
        const baseScore = isRi ? 89.4 + mIdx * 0.36 : 79.8 + mIdx * 0.44;
        const score = Number(Math.min(98, baseScore).toFixed(2));
        entries[seedKey] = {
          id: seedKey,
          indicatorId: def.id,
          month,
          useManualOverride: true,
          isZeroConfirmed: false,
          numerator: null,
          denominator: null,
          indexScore: score,
          evidenceNote: isRi
            ? `Indeks kepuasan pasien rawat inap (${month}) berdasarkan survei IKM PermenPAN-RB.`
            : `Indeks kepuasan masyarakat semesteran (${month}) metode Krejcie & Morgan.`,
          validationStatus: isLatest ? 'MENUNGGU_PMKP' : 'VALID',
          picSubmittedAt: `${month}-20T09:00:00.000Z`,
          picSubmittedBy: 'Unit Humas & Pengaduan',
          karuVerifiedAt: `${month}-20T13:00:00.000Z`,
          karuVerifiedBy: 'Kepala Bagian Humas',
          ...(isLatest ? {} : { pmkpValidatedAt: `${month}-28T10:00:00.000Z`, pmkpValidatedBy: 'dr. Iin Indriati, MAP' }),
          updatedAt: `${month}-20T13:00:00.000Z`,
          updatedBy: 'Kepala Bagian Humas',
        };
        return;
      }

      let den = 40 + (h % 80);
      let num = den;

      if (def.targetOperator === '<=' || def.targetOperator === '<') {
        if (def.targetValue === 0) {
          num = !isLatest && h % 13 === 0 ? 1 : 0;
        } else if (def.targetValue <= 5) {
          const targetCount = Math.max(0, Math.round(den * (def.targetValue / 100)));
          const drift = mIdx < 2 && h % 3 === 0 ? 1 : 0;
          num = Math.min(den, Math.max(0, targetCount - (h % 2) + drift));
          if (def.id === 'IMU-RAD-02') {
            den = 220 + mIdx * 12;
            num = mIdx <= 2 ? Math.round(den * 0.028) : Math.round(den * (0.019 - (mIdx - 3) * 0.001));
          }
        } else {
          den = 150 + (h % 50);
          const pct = Math.max(11, Math.min(26, 22 - mIdx * 1.4 + ((h % 5) - 2)));
          num = Math.round((pct / 100) * den);
        }
      } else {
        if (def.id === 'INM-01') {
          den = 220;
          const pcts = [78, 79.5, 81, 82.5, 83.2, 83.6];
          num = Math.round((pcts[mIdx] / 100) * den);
        } else if (def.id === 'INM-05' || def.id === 'IMPRS-09' || def.id === 'IMU-RJ-01') {
          den = 180;
          const pcts = [73, 75, 77, 81, 84, 86];
          num = Math.round((pcts[mIdx] / 100) * den);
        } else if (def.id === 'INM-07') {
          den = 120;
          const pcts = [72, 74, 73, 71, 72, 71.5];
          num = Math.round((pcts[mIdx] / 100) * den);
        } else if (def.id === 'IMU-FAR-02') {
          den = 260;
          const pcts = [98.4, 98.8, 99.1, 99.2, 99.5, 99.6];
          num = Math.round((pcts[mIdx] / 100) * den);
        } else if (def.targetValue === 100) {
          den = 30 + (h % 45);
          const miss = mIdx < 3 && h % 3 === 0 ? 1 : h % 5 === 0 ? 1 : 0;
          num = Math.max(0, den - miss);
        } else {
          den = 50 + (h % 70);
          const minPct = Math.max(68, def.targetValue - 8);
          const pct = Math.min(100, minPct + mIdx * 2 + (h % 7));
          num = Math.round((pct / 100) * den);
        }
      }

      const entry: PmkpMonthlyEntry = {
        id: seedKey,
        indicatorId: def.id,
        month,
        useManualOverride: true,
        isZeroConfirmed: false,
        numerator: num,
        denominator: den,
        indexScore: null,
        evidenceNote:
          validationStatus === 'TIDAK_VALID'
            ? 'Mohon lampirkan ulang lembar sensus harian untuk verifikasi sampel.'
            : `Rekap sensus ${def.profile.instrumen} periode ${month}.`,
        validationStatus,
        updatedAt: `${month}-20T12:00:00.000Z`,
        updatedBy: 'PIC Mutu Unit',
      };

      if (validationStatus !== 'DRAFT_UNIT') {
        entry.picSubmittedAt = `${month}-19T15:00:00.000Z`;
        entry.picSubmittedBy = 'PIC Mutu Unit';
      }
      if (['MENUNGGU_PMKP', 'VALID', 'VALID_DENGAN_CATATAN', 'TIDAK_VALID'].includes(validationStatus)) {
        entry.karuVerifiedAt = `${month}-20T10:00:00.000Z`;
        entry.karuVerifiedBy = def.profile.penanggungJawab;
        entry.karuNote = 'Telah diverifikasi terhadap register unit.';
      }
      if (['VALID', 'VALID_DENGAN_CATATAN', 'TIDAK_VALID'].includes(validationStatus)) {
        entry.pmkpValidatedAt = `${month}-21T08:30:00.000Z`;
        entry.pmkpValidatedBy = 'dr. Iin Indriati, MAP';
        entry.pmkpValidationNote =
          validationStatus === 'VALID'
            ? 'Sesuai definisi operasional dan sampel mencukupi.'
            : validationStatus === 'VALID_DENGAN_CATATAN'
              ? 'Valid dengan catatan: lengkapi bukti dokumentasi pada periode berikutnya.'
              : 'Tidak valid: ketidaksesuaian denominator dengan logbook unit.';
      }

      if (isLatest && pdsaSamples[def.id]) {
        entry.pdsa = pdsaSamples[def.id];
      }

      entries[seedKey] = entry;
    });
  }

  const makeIkp = (
    raw: Omit<PmkpIkpReport, 'riskBand' | 'slaDays' | 'investigationType' | 'investigationPic'>
  ): PmkpIkpReport => {
    const g = computeIkpRiskGrading(raw.dampakScore, raw.probabilitasScore);
    return {
      ...raw,
      riskBand: g.band,
      slaDays: g.slaDays,
      investigationType: g.investigationType,
      investigationPic: g.pic,
    };
  };

  const ikpReports: PmkpIkpReport[] = [
    makeIkp({
      id: 'IKP-2026-001',
      reportNumber: 'IKP/2026/12/001',
      incidentDate: '2026-12-18',
      incidentTime: '02:35',
      reportedAt: '2026-12-18T08:15:00.000Z',
      patientDeidentified: true,
      patientName: 'Tn. S.R.',
      medicalRecordNumber: 'RM-****42',
      patientAge: '68',
      patientGender: 'Laki-laki',
      payerType: 'BPJS',
      unitCode: 'RI',
      unitName: 'Instalasi Rawat Inap',
      incidentTitle: 'Pasien jatuh dari tempat tidur akibat pengaman (bedrail) tidak terkunci',
      chronology:
        'Pasien rawat inap hendak turun ke kamar mandi pada malam hari. Pengaman tempat tidur (bedrail) sisi kanan diketahui longgar dan tidak terkunci sehingga pasien terjatuh dan mengalami nyeri hebat pada paha kanan (dugaan fraktur femur). Laporan kerusakan bedrail sempat tercatat 3 kali sebelumnya dalam setahun.',
      jenisInsiden: 'KTD',
      firstReporterRole: 'Perawat',
      affectedTarget: 'Pasien',
      outcomeSeverity: 'Cedera Berat / Meninggal',
      immediateAction:
        'Imobilisasi tungkai, pemeriksaan tanda vital, konsul dokter jaga & DPJP Orthopaedi, foto rontgen femur, dan pengamanan bedrail cadangan.',
      actionProvider: 'Dokter & Perawat Jaga',
      dampakScore: 4,
      probabilitasScore: 4,
      investigationStatus: 'PROSES_RCA',
      rootCauseSummary: 'Investigasi RCA berlangsung: mekanisme penggantian bedrail rusak tertunda pada koordinasi IPSRS dan pengadaan.',
      capaRecommendation: 'Audit menyeluruh seluruh kunci bedrail rawat inap, SLA perbaikan IPSRS 24 jam, dan pengajuan penggantian bed rusak prioritas.',
      createdBy: 'Ns. Dewi Lestari',
      updatedAt: '2026-12-19T14:00:00.000Z',
    }),
    makeIkp({
      id: 'IKP-2026-002',
      reportNumber: 'IKP/2026/12/002',
      incidentDate: '2026-12-12',
      incidentTime: '14:20',
      reportedAt: '2026-12-12T16:45:00.000Z',
      patientDeidentified: true,
      patientName: 'Ny. A.K.',
      medicalRecordNumber: 'RM-****18',
      patientAge: '54',
      patientGender: 'Perempuan',
      payerType: 'BPJS',
      unitCode: 'FAR',
      unitName: 'Instalasi Farmasi',
      incidentTitle: 'Kejadian salah ambil sediaan obat LASA saat penyiapan resep (terdeteksi sebelum diserahkan)',
      chronology:
        'Pada saat jam sibuk depo rawat jalan, petugas mengambil obat dengan kemasan mirip (LASA). Kesalahan berhasil terdeteksi saat proses double check oleh apoteker sebelum obat diserahkan ke pasien.',
      jenisInsiden: 'KNC',
      firstReporterRole: 'Farmasi',
      affectedTarget: 'Pasien',
      outcomeSeverity: 'Tidak ada cedera',
      immediateAction: 'Penggantian obat sesuai resep asli, verifikasi ulang 5 benar, dan penempelan ulang stiker LASA pada rak.',
      actionProvider: 'Apoteker Penanggung Jawab',
      dampakScore: 3,
      probabilitasScore: 3,
      investigationStatus: 'INVESTIGASI_SEDERHANA',
      rootCauseSummary: 'Rak penyimpanan dua obat LASA berada berdampingan tanpa sekat warna kontras.',
      capaRecommendation: 'Pemisahan rak LASA dengan penanda Tall Man Lettering dan penguatan double check jam sibuk.',
      createdBy: 'Apt. Rini Wulandari',
      updatedAt: '2026-12-14T10:30:00.000Z',
    }),
    makeIkp({
      id: 'IKP-2026-003',
      reportNumber: 'IKP/2026/12/003',
      incidentDate: '2026-12-08',
      incidentTime: '10:05',
      reportedAt: '2026-12-08T15:10:00.000Z',
      patientDeidentified: true,
      patientName: 'By. Ny. D.M.',
      medicalRecordNumber: 'RM-****77',
      patientAge: '2 bln',
      patientGender: 'Perempuan',
      payerType: 'Umum',
      unitCode: 'LAB',
      unitName: 'Instalasi Laboratorium',
      incidentTitle: 'Keterlambatan pelaporan hasil laboratorium rutin > 120 menit',
      chronology:
        'Terjadi antrian sampel akibat kalibrasi ulang alat hematologi sehingga hasil pasien diserahkan pada menit ke-135. Pasien dalam kondisi stabil tanpa perubahan tatalaksana.',
      jenisInsiden: 'KTC',
      firstReporterRole: 'Analis Lab',
      affectedTarget: 'Pasien',
      outcomeSeverity: 'Tidak ada cedera',
      immediateAction: 'Informasi keterlambatan disampaikan kepada perawat ruangan dan hasil langsung diverifikasi setelah alat stabil.',
      actionProvider: 'Analis & Dokter Patologi Klinik',
      dampakScore: 2,
      probabilitasScore: 3,
      investigationStatus: 'SELESAI',
      rootCauseSummary: 'Jadwal kalibrasi bertepatan dengan puncak penerimaan sampel rawat jalan pagi.',
      capaRecommendation: 'Geser jadwal kalibrasi alat rutin ke pukul 06.00 WIB sebelum pelayanan pagi dimulai.',
      completedAt: '2026-12-15T11:00:00.000Z',
      createdBy: 'Fajar Hidayat, A.Md.AK',
      updatedAt: '2026-12-15T11:00:00.000Z',
    }),
    makeIkp({
      id: 'IKP-2026-004',
      reportNumber: 'IKP/2026/12/004',
      incidentDate: '2026-12-05',
      incidentTime: '09:15',
      reportedAt: '2026-12-05T11:00:00.000Z',
      patientDeidentified: true,
      patientName: 'Tn. H.P.',
      medicalRecordNumber: 'RM-****09',
      patientAge: '41',
      patientGender: 'Laki-laki',
      payerType: 'Asuransi Lain',
      unitCode: 'RJ',
      unitName: 'Instalasi Rawat Jalan',
      incidentTitle: 'Potensi terpeleset di koridor tunggu akibat lantai basah tanpa rambu',
      chronology:
        'Petugas kebersihan mengepel area dekat loket farmasi tanpa memasang papan peringatan lantai licin. Kondisi terdeteksi dini oleh petugas keamanan sebelum ada insiden pasien jatuh.',
      jenisInsiden: 'KPC',
      firstReporterRole: 'Admin / Lainnya',
      affectedTarget: 'Pengunjung',
      outcomeSeverity: 'Tidak ada cedera',
      immediateAction: 'Pemasangan papan peringatan kuning segera dan pengeringan ulang lantai koridor.',
      actionProvider: 'Tim K3RS & Kebersihan',
      dampakScore: 1,
      probabilitasScore: 2,
      investigationStatus: 'SELESAI',
      rootCauseSummary: 'Papan peringatan lantai licin disimpan terlalu jauh dari troli kebersihan.',
      capaRecommendation: 'Wajibkan setiap troli kebersihan dilengkapi minimal 2 rambu lantai basah.',
      completedAt: '2026-12-09T09:40:00.000Z',
      createdBy: 'Ahmad Fauzi',
      updatedAt: '2026-12-09T09:40:00.000Z',
    }),
  ];

  const cultureTemplates: Array<{
    unitUtama: string;
    masaKerja: string;
    profesi: string;
    answers: Record<string, number>;
  }> = [
    {
      unitUtama: 'IGD', masaKerja: '1 - 5 tahun', profesi: 'Perawat',
      answers: { A1: 5, A2: 3, A3: 4, A4: 5, A5: 4, A6: 4, A7: 5, A8: 3, A9: 4, A10: 4, B1: 4, B2: 4, B3: 2, B4: 2, C1: 4, C2: 4, C3: 4, C4: 5, C5: 3, D1: 3, D2: 4, D3: 5, E1: 4, E2: 4, E3: 3, E4: 2, E5: 4, E6: 3 },
    },
    {
      unitUtama: 'IGD', masaKerja: '6 - 10 tahun', profesi: 'Dokter',
      answers: { A1: 5, A2: 2, A3: 5, A4: 5, A5: 5, A6: 5, A7: 4, A8: 3, A9: 3, A10: 4, B1: 4, B2: 5, B3: 2, B4: 2, C1: 4, C2: 5, C3: 4, C4: 4, C5: 2, D1: 3, D2: 4, D3: 5, E1: 3, E2: 4, E3: 4, E4: 2, E5: 4, E6: 4 },
    },
    {
      unitUtama: 'Rawat Inap Non-Bedah/Penyakit Dalam', masaKerja: '1 - 5 tahun', profesi: 'Perawat',
      answers: { A1: 4, A2: 3, A3: 4, A4: 4, A5: 4, A6: 4, A7: 4, A8: 4, A9: 3, A10: 4, B1: 4, B2: 4, B3: 3, B4: 2, C1: 4, C2: 3, C3: 3, C4: 4, C5: 4, D1: 2, D2: 3, D3: 4, E1: 4, E2: 3, E3: 3, E4: 3, E5: 3, E6: 3 },
    },
    {
      unitUtama: 'Rawat Inap Non-Bedah/Penyakit Dalam', masaKerja: '6 - 10 tahun', profesi: 'Perawat',
      answers: { A1: 5, A2: 2, A3: 4, A4: 5, A5: 4, A6: 4, A7: 4, A8: 3, A9: 4, A10: 3, B1: 3, B2: 4, B3: 2, B4: 2, C1: 4, C2: 4, C3: 3, C4: 4, C5: 3, D1: 3, D2: 3, D3: 5, E1: 3, E2: 4, E3: 4, E4: 3, E5: 4, E6: 4 },
    },
    {
      unitUtama: 'Rawat Inap Bedah', masaKerja: '1 - 5 tahun', profesi: 'Perawat',
      answers: { A1: 5, A2: 3, A3: 5, A4: 5, A5: 5, A6: 3, A7: 5, A8: 2, A9: 4, A10: 4, B1: 4, B2: 4, B3: 2, B4: 1, C1: 4, C2: 4, C3: 4, C4: 5, C5: 2, D1: 3, D2: 4, D3: 5, E1: 4, E2: 4, E3: 3, E4: 2, E5: 4, E6: 3 },
    },
    {
      unitUtama: 'ICU', masaKerja: 'Lebih dari 10 tahun', profesi: 'Perawat',
      answers: { A1: 5, A2: 4, A3: 5, A4: 5, A5: 5, A6: 2, A7: 5, A8: 2, A9: 5, A10: 5, B1: 5, B2: 5, B3: 1, B4: 1, C1: 5, C2: 5, C3: 4, C4: 5, C5: 2, D1: 4, D2: 4, D3: 5, E1: 4, E2: 4, E3: 2, E4: 2, E5: 5, E6: 2 },
    },
    {
      unitUtama: 'Kamar Operasi', masaKerja: '6 - 10 tahun', profesi: 'Perawat',
      answers: { A1: 5, A2: 3, A3: 4, A4: 5, A5: 4, A6: 4, A7: 5, A8: 3, A9: 4, A10: 4, B1: 4, B2: 4, B3: 2, B4: 2, C1: 4, C2: 4, C3: 3, C4: 4, C5: 3, D1: 3, D2: 4, D3: 5, E1: 4, E2: 3, E3: 3, E4: 3, E5: 4, E6: 3 },
    },
    {
      unitUtama: 'Kamar Operasi', masaKerja: '1 - 5 tahun', profesi: 'Bidan',
      answers: { A1: 4, A2: 3, A3: 4, A4: 5, A5: 4, A6: 5, A7: 4, A8: 4, A9: 3, A10: 4, B1: 3, B2: 4, B3: 3, B4: 2, C1: 3, C2: 3, C3: 3, C4: 4, C5: 4, D1: 2, D2: 3, D3: 4, E1: 3, E2: 4, E3: 4, E4: 3, E5: 3, E6: 4 },
    },
    {
      unitUtama: 'Rawat Jalan', masaKerja: 'Kurang dari 1 tahun', profesi: 'Bidan',
      answers: { A1: 4, A2: 3, A3: 4, A4: 4, A5: 4, A6: 4, A7: 4, A8: 3, A9: 3, A10: 3, B1: 4, B2: 3, B3: 2, B4: 2, C1: 3, C2: 3, C3: 3, C4: 4, C5: 4, D1: 2, D2: 3, D3: 4, E1: 3, E2: 3, E3: 3, E4: 3, E5: 3, E6: 3 },
    },
    {
      unitUtama: 'Penunjang', masaKerja: '1 - 5 tahun', profesi: 'Farmasi/Apoteker',
      answers: { A1: 5, A2: 3, A3: 4, A4: 5, A5: 5, A6: 3, A7: 5, A8: 2, A9: 4, A10: 4, B1: 4, B2: 4, B3: 2, B4: 2, C1: 4, C2: 4, C3: 4, C4: 5, C5: 2, D1: 4, D2: 4, D3: 5, E1: 4, E2: 4, E3: 2, E4: 2, E5: 4, E6: 2 },
    },
    {
      unitUtama: 'Penunjang', masaKerja: '6 - 10 tahun', profesi: 'Tenaga Penunjang Medis (Lab, Radiologi, Gizi)',
      answers: { A1: 4, A2: 3, A3: 4, A4: 4, A5: 4, A6: 4, A7: 4, A8: 3, A9: 4, A10: 4, B1: 4, B2: 4, B3: 2, B4: 2, C1: 4, C2: 4, C3: 3, C4: 4, C5: 3, D1: 3, D2: 4, D3: 5, E1: 4, E2: 4, E3: 3, E4: 2, E5: 4, E6: 3 },
    },
    {
      unitUtama: 'Rawat Jalan', masaKerja: 'Lebih dari 10 tahun', profesi: 'Administrasi/Manajemen',
      answers: { A1: 5, A2: 4, A3: 4, A4: 5, A5: 5, A6: 2, A7: 5, A8: 2, A9: 4, A10: 5, B1: 5, B2: 5, B3: 2, B4: 1, C1: 5, C2: 4, C3: 4, C4: 5, C5: 2, D1: 4, D2: 4, D3: 5, E1: 5, E2: 4, E3: 2, E4: 2, E5: 5, E6: 2 },
    },
  ];

  const cultureSurveys: PmkpCultureSurveyResponse[] = cultureTemplates.map((tpl, idx) => ({
    id: `AHRQ-2026-${String(idx + 1).padStart(3, '0')}`,
    submittedAt: `2026-12-${String(Math.min(20, 5 + idx)).padStart(2, '0')}T09:00:00.000Z`,
    periodYear: 2026,
    unitUtama: tpl.unitUtama,
    masaKerja: tpl.masaKerja,
    profesi: tpl.profesi,
    answers: tpl.answers,
  }));

  return { entries, ikpReports, cultureSurveys };
}
