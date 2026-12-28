import {
  RajalIdentifikasiSurvey,
  RajalJamBuka,
  RajalSensus,
  RajalSkpKendalaLog,
  RajalStateBundle,
  RajalVisit,
} from './types';
import {
  RAJAL_DEFAULT_POLIS,
  RAJAL_DEFAULT_REFERENCES,
  computeIdentifikasiPatuh,
  computeJamBukaMeta,
  computeStatusWtrj,
  computeWtrjMinutes,
  getWibToday,
} from './rajal';

function addMinutes(hhmm: string, delta: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.max(0, Math.min(23 * 60 + 59, h * 60 + m + delta));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function isoDateOffset(baseStr: string, offsetDays: number): string {
  const [y, m, d] = baseStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialRajalSeed(): RajalStateBundle {
  const today = getWibToday();
  const [year, month] = today.split('-').map(Number);
  const rand = mulberry32(20261222);

  const clinPolis = RAJAL_DEFAULT_POLIS.filter((p) => p.isKlinis);
  const jaminanOpts = ['BPJS Kesehatan', 'BPJS Kesehatan', 'BPJS Kesehatan', 'UHC / Karawang Sehat', 'Umum', 'Asuransi Swasta'];
  const caraOpts = ['Mobile JKN', 'Mobile JKN', 'Loket / APM Mandiri', 'WhatsApp / Pendaftaran Daring'];
  const penyebabOpts = ['Lonjakan Antrean Pasien', 'DPJP Terlambat / Ada Operasi Cito', 'Kendala Jaringan / SIMRS / V-Claim', 'Menunggu Berkas / Hasil Penunjang'];
  const disposisiOpts = ['Pulang (Selesai Pelayanan)', 'Kontrol Ulang Poliklinik', 'Kontrol Ulang Poliklinik', 'Rujuk Balik (PRB ke FKTP)', 'Rawat Inap (SPRI)'];
  const icdByPoli = new Map<string, Array<{ kode: string; label: string }>>();
  RAJAL_DEFAULT_REFERENCES.filter((r) => r.kategori === 'ICD10').forEach((r) => {
    const key = r.extra || 'POLI-PD';
    const arr = icdByPoli.get(key) || [];
    arr.push({ kode: r.kode, label: r.label });
    icdByPoli.set(key, arr);
  });

  const sampleNames = [
    'Tn. Ahmad Hidayat', 'Ny. Siti Rahmawati', 'Tn. Budi Santoso', 'Ny. Dewi Lestari', 'An. Rizky Pratama',
    'Ny. Nurhaliza Putri', 'Tn. Dedi Kurniawan', 'Ny. Rina Marlina', 'An. Farhan Maulana', 'Ny. Yuni Kartika',
    'Tn. Hendra Wijaya', 'Ny. Fitriani Sari', 'Tn. Asep Saepudin', 'Ny. Sri Wahyuni', 'An. Nadia Aulia',
    'Tn. Agus Setiawan', 'Ny. Lilis Suryani', 'Tn. Ujang Supriatna', 'Ny. Intan Permata', 'Tn. Wahyu Nugroho',
  ];

  const visits: RajalVisit[] = [];
  const jamBuka: RajalJamBuka[] = [];
  const sensus: RajalSensus[] = [];
  const identifikasi: RajalIdentifikasiSurvey[] = [];

  let vIdx = 1;
  let jbIdx = 1;
  let snIdx = 1;
  let idIdx = 1;

  // Build realistic records for the last 4 months + today
  const targetMonths: Array<{ y: number; m: number; days: string[] }> = [];
  for (let back = 3; back >= 1; back--) {
    const dt = new Date(year, month - 1 - back, 1);
    const ty = dt.getFullYear();
    const tm = dt.getMonth() + 1;
    targetMonths.push({
      y: ty,
      m: tm,
      days: [3, 6, 10, 14, 18, 22].map((d) => `${ty}-${String(tm).padStart(2, '0')}-${String(d).padStart(2, '0')}`),
    });
  }
  const currentDays = new Set<string>([today, isoDateOffset(today, -1), isoDateOffset(today, -2), isoDateOffset(today, -4), isoDateOffset(today, -7)]);
  const curValidDays = Array.from(currentDays).filter((d) => d.startsWith(`${year}-${String(month).padStart(2, '0')}-`)).sort();
  if (curValidDays.length === 0) curValidDays.push(today);
  targetMonths.push({ y: year, m: month, days: curValidDays });

  targetMonths.forEach((grp) => {
    grp.days.forEach((tgl) => {
      const isToday = tgl === today;
      clinPolis.forEach((poli, pIdx) => {
        // Jam Buka
        const delayRoll = rand();
        const delay = delayRoll > 0.88 ? Math.round(10 + rand() * 18) : delayRoll > 0.7 ? Math.round(1 + rand() * 4) : 0;
        const jamAktual = addMinutes(poli.jamBukaStd, delay);
        const jbMeta = computeJamBukaMeta(poli.jamBukaStd, jamAktual);
        if (!(isToday && pIdx >= 7)) {
          jamBuka.push({
            id: `RJ-JB-${String(jbIdx++).padStart(4, '0')}`,
            tanggal: tgl,
            kodePoli: poli.kodePoli,
            dpjp: poli.dpjpUtama,
            jamStandar: poli.jamBukaStd,
            jamAktual,
            selisihMenit: jbMeta.selisihMenit,
            status: jbMeta.status,
            alasan: jbMeta.status === 'Terlambat' ? 'DPJP menyelesaikan visite / operasi cito' : '',
            tindakLanjut: jbMeta.status === 'Terlambat' ? 'Koordinasi pengumuman antrean di ruang tunggu' : '',
            createdBy: 'koord_rajal',
            updatedAt: `${tgl}T08:15:00+07:00`,
          });
        }

        // Visits (2-3 per poli per seeded day so charts are rich yet compact)
        const vCount = isToday ? (pIdx < 6 ? 3 : 2) : 2;
        const dxs = icdByPoli.get(poli.kodePoli) || [{ kode: 'I10', label: 'Hipertensi Esensial (Primer)' }];
        let patuhCount = 0;
        let baruCount = 0;
        let wSum = 0;

        for (let k = 0; k < vCount; k++) {
          const daftar = addMinutes(poli.jamBukaStd, k * 25 + Math.round(rand() * 12));
          const skrining = addMinutes(daftar, 10 + Math.round(rand() * 8));
          const waitMin = rand() > 0.82 ? Math.round(62 + rand() * 26) : Math.round(22 + rand() * 34);
          const dokter = addMinutes(daftar, waitMin);
          const selesai = addMinutes(dokter, 12 + Math.round(rand() * 10));
          const wtrj = computeWtrjMinutes(daftar, dokter);
          const statusWtrj = computeStatusWtrj(wtrj, false);
          const isBaru = rand() > 0.68;
          if (isBaru) baruCount += 1;
          if (wtrj !== null && wtrj <= 60) patuhCount += 1;
          wSum += wtrj ?? 0;

          const dx = dxs[Math.floor(rand() * dxs.length)];
          const name = sampleNames[(vIdx + pIdx + k) % sampleNames.length];
          const rmNum = String(100000 + ((vIdx * 37 + pIdx * 13) % 8999)).padStart(6, '0');
          const age = poli.kodePoli === 'POLI-ANK' ? Math.round(2 + rand() * 11) : Math.round(22 + rand() * 50);
          const birthYear = year - age;
          const isPendingToday = isToday && k === vCount - 1 && pIdx % 2 === 0;
          const dpjpPoolByPoli: Record<string, string[]> = {
            'POLI-PD': ['dr. Ryan Tresna Putra, Sp.PD', 'dr. Rury Maharani Adna, Sp.PD'],
            'POLI-ANK': ['dr. Erick Kristianto Adityatama, Sp.A', 'dr. Nia Kaniasari Definingsih, Sp.A'],
            'POLI-OBG': ['dr. Yandi Jayaprana, Sp.OG', 'dr. Jeffri Syahputra, Sp.OG', 'dr. Pasca Alfajra, Sp.OG'],
          };
          const dpjpPool = dpjpPoolByPoli[poli.kodePoli];
          const assignedDpjp = dpjpPool ? dpjpPool[(vIdx + k) % dpjpPool.length] : poli.dpjpUtama;
          const currentVisitNo = vIdx;
          const jenisInsiden =
            currentVisitNo === 18
              ? 'Kondisi Potensial Cedera'
              : currentVisitNo === 54
                ? 'Kejadian Nyaris Cedera'
                : 'Tidak Cedera';

          visits.push({
            id: `RJ-KJ-${String(vIdx++).padStart(4, '0')}`,
            tanggal: tgl,
            sesiPelayanan: Number(daftar.slice(0, 2)) >= 12 ? 'Siang' : 'Pagi',
            kodePoli: poli.kodePoli,
            noRm: rmNum,
            namaPasien: name,
            nik: '',
            jk: name.startsWith('Tn.') ? 'L' : 'P',
            tglLahir: `${birthYear}-${String(((vIdx % 12) || 1)).padStart(2, '0')}-14`,
            umur: age,
            jenisPasien: isBaru ? 'Baru' : 'Lama',
            caraDaftar: caraOpts[Math.floor(rand() * caraOpts.length)],
            jaminan: jaminanOpts[Math.floor(rand() * jaminanOpts.length)],
            dpjp: assignedDpjp,
            jamDaftar: daftar,
            jamSkrining: skrining,
            jamDokter: dokter,
            jamSelesai: isPendingToday ? '' : selesai,
            wtrjMenit: wtrj,
            statusWtrj,
            penyebabTungguLama: (wtrj ?? 0) > 60 ? penyebabOpts[Math.floor(rand() * penyebabOpts.length)] : '',
            eksklusiWtrj: false,
            icd10: dx.kode,
            diagnosa: dx.label,
            penunjangLab: rand() > 0.65,
            penunjangRad: rand() > 0.82,
            penunjangFarmasi: rand() > 0.2,
            rmeLengkap24j: rand() > 0.06,
            asesmenRisikoJatuh: rand() > 0.05,
            skriningRisikoJatuh: rand() > 0.85 ? 'Tinggi' : rand() > 0.6 ? 'Sedang' : 'Rendah',
            jenisInsiden,
            disposisi: disposisiOpts[Math.floor(rand() * disposisiOpts.length)],
            statusKunjungan: isPendingToday ? 'Menunggu' : 'Selesai',
            catatan: '',
            createdBy: 'koord_rajal',
            updatedAt: `${tgl}T${selesai}:00+07:00`,
          });
        }

        // Sensus harian (leave 3 polis unclosed today to showcase reminder bell)
        if (!(isToday && pIdx >= 6)) {
          sensus.push({
            id: `RJ-SN-${String(snIdx++).padStart(4, '0')}`,
            tanggal: tgl,
            kodePoli: poli.kodePoli,
            totalKunjungan: vCount,
            pasienBaru: baruCount,
            pasienLama: vCount - baruCount,
            totalSelesai: isToday ? vCount - 1 : vCount,
            totalBatal: 0,
            avgWtrjMenit: Number((wSum / vCount).toFixed(1)),
            patuhWtrjCount: patuhCount,
            statusTutup: 'Tutup Tepat Waktu',
            waktuTutup: '13:55',
            catatan: 'Pelayanan berjalan lancar sesuai jadwal.',
            closedBy: 'koord_rajal',
            updatedAt: `${tgl}T13:55:00+07:00`,
          });
        }
      });

      // Survey INM Identifikasi Pasien (2 per seeded day)
      const profs = ['Dokter', 'Perawat', 'Bidan', 'Admision / Petugas Loket', 'Perawat Gigi', 'Petugas TB DOTS', 'Apoteker / Asisten'];
      const moms = [
        'Sebelum Pemeriksaan Pasien',
        'Sebelum Melakukan Prosedur Diagnostik dan Terapi',
        'Sebelum Pemberian Obat / Injeksi / Vaksinasi',
        'Sebelum Pengambilan Darah / Spesimen',
        'Saat Pendaftaran / Verifikasi Admision & Penyerahan Dokumen',
        'Sebelum Pemberian Cairan Intravena / Tindakan Khusus Poli',
      ];
      for (let s = 0; s < 3; s++) {
        const targetPoli = clinPolis[(idIdx + s) % clinPolis.length];
        const ok = rand() > 0.08;
        const tn: 'Ya' | 'Tidak' = 'Ya';
        const tl: 'Ya' | 'Tidak' = ok ? 'Ya' : 'Tidak';
        const vb: 'Ya' | 'Tidak' = 'Ya';
        const vs: 'Ya' | 'Tidak' = ok || rand() > 0.5 ? 'Ya' : 'Tidak';
        identifikasi.push({
          id: `RJ-ID-${String(idIdx++).padStart(4, '0')}`,
          tanggal: tgl,
          kodePoli: s === 2 ? 'LOKET-RAJAL' : targetPoli.kodePoli,
          profesi: s === 2 ? 'Admision / Petugas Loket' : profs[(idIdx + s) % profs.length],
          namaPetugas: `Petugas ${s + 1} (${s === 2 ? 'Admision' : targetPoli.kodePoli.replace('POLI-', '')})`,
          momen: s === 2 ? moms[4] : moms[(idIdx + s) % moms.length],
          noRm: String(100100 + idIdx),
          tanyaNama: tn,
          tanyaTglLahir: tl,
          verbal: vb,
          visual: vs,
          patuh: computeIdentifikasiPatuh(tn, tl, vb, vs),
          catatan: ok ? 'Dua identitas diverifikasi verbal & visual.' : 'Perlu penguatan menanyakan tanggal lahir sebelum tindakan.',
          observer: 'koord_rajal',
          updatedAt: `${tgl}T10:30:00+07:00`,
        });
      }
    });
  });

  const logs: RajalSkpKendalaLog[] = [
    {
      id: 'RJ-LOG-001',
      tanggal: today,
      kategori: 'SKP',
      kodePoli: 'ALL',
      judul: 'Audit Kepatuhan Identifikasi Pasien Bulanan',
      subKategori: 'SKP-1',
      nilaiNumerik: 27,
      denominator: 28,
      status: 'Perlu Perbaikan',
      uraian: 'Rekap observasi lintas poliklinik dan loket admision.',
      rtlPdsa: 'Briefing pagi penguatan 2 identitas (Nama + Tgl Lahir) secara verbal & visual.',
      pic: 'Koordinator Rajal / IPCLN',
      targetSelesai: isoDateOffset(today, 14),
      createdBy: 'koord_rajal',
      updatedAt: `${today}T11:00:00+07:00`,
    },
    {
      id: 'RJ-LOG-002',
      tanggal: today,
      kategori: 'SKP',
      kodePoli: 'ALL',
      judul: 'Kepatuhan Komunikasi Efektif SBAR/TBK',
      subKategori: 'SKP-2',
      nilaiNumerik: 38,
      denominator: 40,
      status: 'Tercapai',
      uraian: 'Audit catatan rujukan internal dan konsultasi DPJP.',
      rtlPdsa: 'Pertahankan format stempel TBK di poliklinik spesialis.',
      pic: 'Ka. Instalasi Rawat Jalan',
      targetSelesai: isoDateOffset(today, 20),
      createdBy: 'ka_instalasi_rajal',
      updatedAt: `${today}T11:05:00+07:00`,
    },
    {
      id: 'RJ-LOG-003',
      tanggal: today,
      kategori: 'SKP',
      kodePoli: 'POLI-VAKSIN',
      judul: 'Monitoring Obat High Alert / LASA & Vaksin',
      subKategori: 'SKP-3',
      nilaiNumerik: 20,
      denominator: 20,
      status: 'Tercapai',
      uraian: 'Penyimpanan rantai dingin vaksin & pelabelan high alert 100% sesuai.',
      rtlPdsa: 'Lanjutkan pengecekan suhu kulkas vaksin 2x sehari.',
      pic: 'Perawat Poli Vaksin',
      targetSelesai: isoDateOffset(today, 30),
      createdBy: 'koord_rajal',
      updatedAt: `${today}T11:10:00+07:00`,
    },
    {
      id: 'RJ-LOG-004',
      tanggal: today,
      kategori: 'SKP',
      kodePoli: 'POLI-GIGI',
      judul: 'Kepatuhan Tepat Pasien, Lokasi & Prosedur Tindakan',
      subKategori: 'SKP-4',
      nilaiNumerik: 18,
      denominator: 18,
      status: 'Tercapai',
      uraian: 'Verifikasi odontogram dan lokasi tindakan sebelum prosedur gigi.',
      rtlPdsa: 'Pertahankan double-check bersama perawat gigi.',
      pic: 'drg. Poli Gigi RSUD',
      targetSelesai: isoDateOffset(today, 30),
      createdBy: 'koord_rajal',
      updatedAt: `${today}T11:15:00+07:00`,
    },
    {
      id: 'RJ-LOG-005',
      tanggal: today,
      kategori: 'SKP',
      kodePoli: 'ALL',
      judul: 'Audit Kepatuhan Kebersihan Tangan (5 Momen WHO)',
      subKategori: 'SKP-5',
      nilaiNumerik: 46,
      denominator: 50,
      status: 'Tercapai',
      uraian: 'Kepatuhan hand hygiene di 9 poliklinik mencapai 92%.',
      rtlPdsa: 'Pastikan isi ulang handrub di setiap pintu poli sebelum jam 07:30.',
      pic: 'IPCLN Rawat Jalan',
      targetSelesai: isoDateOffset(today, 14),
      createdBy: 'koord_rajal',
      updatedAt: `${today}T11:20:00+07:00`,
    },
    {
      id: 'RJ-LOG-006',
      tanggal: today,
      kategori: 'SKP',
      kodePoli: 'ALL',
      judul: 'Skrining Risiko Pasien Jatuh (Pita Kuning)',
      subKategori: 'SKP-6',
      nilaiNumerik: 34,
      denominator: 35,
      status: 'Perlu Perbaikan',
      uraian: '1 pasien lansia belum terpasang penanda pita kuning di ruang tunggu.',
      rtlPdsa: 'Sediakan dispenser pita kuning di meja skrining keperawatan.',
      pic: 'Koordinator Rajal',
      targetSelesai: isoDateOffset(today, 7),
      createdBy: 'koord_rajal',
      updatedAt: `${today}T11:25:00+07:00`,
    },
    {
      id: 'RJ-LOG-007',
      tanggal: today,
      kategori: 'IKM',
      kodePoli: 'ALL',
      judul: 'Indeks Kepuasan Masyarakat (IKM) Rawat Jalan',
      subKategori: 'IKM',
      nilaiNumerik: 84.5,
      denominator: 100,
      status: 'Tercapai',
      uraian: 'Hasil survei semester berjalan melampaui target minimal 76,61.',
      rtlPdsa: 'Fokus peningkatan kenyamanan waktu tunggu di Poli Penyakit Dalam.',
      pic: 'Humas & Ka. Instalasi Rajal',
      targetSelesai: isoDateOffset(today, 30),
      createdBy: 'ka_instalasi_rajal',
      updatedAt: `${today}T11:30:00+07:00`,
    },
    {
      id: 'RJ-LOG-008',
      tanggal: isoDateOffset(today, -3),
      kategori: 'KENDALA',
      kodePoli: 'POLI-PD',
      judul: 'Antrean V-Claim melambat pukul 09:00–09:45 WIB',
      subKategori: 'Kendala',
      nilaiNumerik: 1,
      denominator: 1,
      status: 'Proses',
      uraian: 'Integrasi SEP BPJS mengalami jeda respons sehingga WTRJ meningkat.',
      rtlPdsa: 'Koordinasi Tim IT untuk failover jaringan & aktivasi loket antrean cadangan.',
      pic: 'Tim IT & Koordinator Admision',
      targetSelesai: isoDateOffset(today, 5),
      createdBy: 'koord_rajal',
      updatedAt: `${isoDateOffset(today, -3)}T13:00:00+07:00`,
    },
    {
      id: 'RJ-LOG-009',
      tanggal: isoDateOffset(today, -5),
      kategori: 'SDM',
      kodePoli: 'POLI-OBG',
      judul: 'Penjadwalan Ulang Shift Bidan Pendamping USG',
      subKategori: 'SDM',
      nilaiNumerik: 2,
      denominator: 2,
      status: 'Selesai',
      uraian: 'Penambahan dukungan 1 bidan rotasi pada jam puncak Senin–Rabu.',
      rtlPdsa: 'Evaluasi dampak terhadap durasi skrining bulan depan.',
      pic: 'Ka. Instalasi Rajal',
      targetSelesai: today,
      createdBy: 'ka_instalasi_rajal',
      updatedAt: `${isoDateOffset(today, -5)}T14:10:00+07:00`,
    },
  ];

  return {
    polis: RAJAL_DEFAULT_POLIS.map((p) => ({ ...p })),
    visits,
    jamBuka,
    sensus,
    identifikasi,
    logs,
    references: RAJAL_DEFAULT_REFERENCES.map((r) => ({ ...r })),
  };
}
