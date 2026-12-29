import {
  classifyBbl,
  getPonekPeriodeInfo,
  getPonekWibToday,
  PONEK_ASUHAN_CHECKLISTS,
  PONEK_INITIAL_BEDS,
  PONEK_INITIAL_REFERENCES,
  PonekAlatSkpLog,
  PonekAsuhanRecord,
  PonekSdmKendalaRecord,
  PonekSensusShift,
  PonekShiftName,
  PonekStateBundle,
  PonekSubUnit,
  PonekTrxRecord,
  VkTrxRecord,
} from './ponek';

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

function fmtYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Seed realistis SIM-PONEK & VK:
 * - 65 transaksi IGD Kebidanan/PONEK & 45 persalinan VK di 2 bulan terakhir
 *   (bulan ke-3 sebelumnya sengaja kosong untuk menguji akurasi status TDD!)
 * - 3 bed aktif hari ini (PNK-01, VK-01, VK-02) dengan VK-03 & VK-04 siap pakai
 * - 6 SC Cito (5 <=30 mnt, 1 = 34 mnt), 8 PEB/Eklamsia, 2 HPP
 * - 10 hari tutup 3 shift & cek Kit Emergency / 6 SKP
 * - 20 Bidan (17 Terlatih PONEK, 3 Belum), IKM 89%, Code Green Drill, 1 Kendala/RTL
 */
export function createInitialPonekSeed(): PonekStateBundle {
  const todayStr = getPonekWibToday();
  const [ty, tm] = todayStr.split('-').map(Number);
  const yr = ty || new Date().getFullYear();
  const mo = (tm || new Date().getMonth() + 1) - 1; // 0-indexed

  const faskesList = [
    'Puskesmas Rengasdengklok',
    'Puskesmas Batujaya',
    'Puskesmas Tirtajaya',
    'Puskesmas Kutawaluya',
    'Puskesmas Jayakerta',
    'Bidan Praktik Mandiri (BPM)',
    'Datang Sendiri (Non-Rujukan)',
  ];
  const jaminanList = ['BPJS Kesehatan', 'BPJS Kesehatan', 'UHC / Karawang Sehat', 'Umum'];
  const spogList = ['dr. Yandi Jayaprana, Sp.OG', 'dr. Jeffri Syahputra, Sp.OG', 'dr. Pasca Alfajra, Sp.OG'];
  const bidanList = [
    'Ita Novitasari, A.Md.Keb.',
    'Rina Kamelia, A.Md.Keb.',
    'Bidan Pelaksana 3, A.Md.Keb.',
    'Bidan Pelaksana 4, A.Md.Keb.',
  ];
  const namaIbu = [
    'Ny. Siti Aminah', 'Ny. Dewi Lestari', 'Ny. Nurlaela', 'Ny. Kartika Sari',
    'Ny. Yuyun Wahyuni', 'Ny. Ai Rohaeti', 'Ny. Neneng Hasanah', 'Ny. Fitriani',
    'Ny. Ratna Komala', 'Ny. Euis Suryani', 'Ny. Lilis Suryati', 'Ny. Tati Haryati',
  ];

  const beds = PONEK_INITIAL_BEDS.map((b) => ({ ...b }));
  const ponekTrx: PonekTrxRecord[] = [];
  const vkTrx: VkTrxRecord[] = [];
  let vkCounter = 1;
  const todayInfo = getPonekPeriodeInfo(todayStr);

  for (let i = 1; i <= 65; i += 1) {
    const monthOffset = i <= 35 ? 0 : 1;
    const isActiveToday = i === 65;
    const targetDate = isActiveToday
      ? new Date(todayStr + 'T12:00:00')
      : new Date(yr, mo - monthOffset, Math.min(28, (i % 27) + 1));
    const tglStr = isActiveToday ? todayStr : fmtYmd(targetDate);
    const pInfo = getPonekPeriodeInfo(tglStr);
    const idPonek = `PNK-${pInfo.tahun}-${pad(i, 5)}`;

    const isTransferVk = !isActiveToday && i <= 35;
    const isSc = i <= 6; // 5 <=30 mnt, 1 = 34 mnt
    const isPeb = i >= 7 && i <= 14;
    const isHpp = i === 15 || i === 16;
    const isObsPulang = !isActiveToday && i > 35 && i <= 50;

    const jamDatangH = (i * 3) % 24;
    const jamDatangM = (i * 7) % 50;
    const rt = i === 20 ? 7 : (i % 4) + 2;
    const jamDatang = `${pad(jamDatangH)}:${pad(jamDatangM)}`;
    const jamDilayaniTotal = jamDatangM + rt;
    const jamDilayaniH = (jamDatangH + Math.floor(jamDilayaniTotal / 60)) % 24;
    const jamDilayani = `${pad(jamDilayaniH)}:${pad(jamDilayaniTotal % 60)}`;

    const scT1 = isSc ? '10:00' : '';
    const scDur = isSc ? (i === 6 ? 34 : 20 + i * 2) : null;
    const scT2 = isSc && scDur !== null ? `10:${pad(scDur)}` : '';

    let idVkLink = '';
    if (isTransferVk) {
      idVkLink = `VK-${pInfo.tahun}-${pad(vkCounter, 5)}`;
      vkCounter += 1;
    }

    const fk = faskesList[i % faskesList.length];
    const asalRuj = fk.includes('Puskesmas')
      ? 'Rujukan Puskesmas'
      : fk.includes('BPM')
        ? 'Rujukan Bidan Praktik Mandiri / BPM'
        : 'Datang Sendiri';
    const diagKode = isSc ? 'O68' : isPeb ? 'O14.1' : isHpp ? 'O72' : isObsPulang ? 'O03' : 'O80';
    const diagNama = isSc
      ? 'Gawat Janin / Fetal Distress'
      : isPeb
        ? 'Pre-Eklamsia Berat (PEB)'
        : isHpp
          ? 'Perdarahan Postpartum (HPP)'
          : isObsPulang
            ? 'Abortus Inkomplit'
            : 'Partus Spontan / Persalinan Normal Tunggal';
    const statusKunjungan = isActiveToday
      ? 'OBSERVASI'
      : isTransferVk
        ? 'SELESAI_TRANSFER_VK'
        : isSc
          ? 'SELESAI_CITO_IBS'
          : isObsPulang
            ? 'PULANG'
            : 'SELESAI_RANAP';
    const kodeBedPonek = 'PNK-01';
    const sif: PonekShiftName =
      jamDatangH >= 7 && jamDatangH < 14 ? 'SIF 1 Pagi' : jamDatangH >= 14 && jamDatangH < 21 ? 'SIF 2 Sore' : 'SIF 3 Malam';

    const pRec: PonekTrxRecord = {
      idPonek,
      timestampInput: `${tglStr} ${jamDatang}:00`,
      tglDatang: tglStr,
      periodeBulan: pInfo.periodeBulan,
      periodeTriwulan: pInfo.periodeTriwulan,
      tahun: pInfo.tahun,
      sif,
      petugasInput: bidanList[i % bidanList.length],
      kodeBedPonek,
      statusKunjungan,
      noRm: `01-${pad(1200 + i, 4)}`,
      namaPasien: `${namaIbu[i % namaIbu.length]} #${i}`,
      nik: '', // Demo seed intentionally omits synthetic NIK values
      tanggalLahir: `${1990 + (i % 12)}-05-14`,
      usiaThn: 22 + (i % 15),
      kategoriUsia: 'Dewasa (20-35 Thn)',
      alamatKecamatan: 'Rengasdengklok',
      jenisJaminan: jaminanList[i % jaminanList.length],
      asalRujukan: asalRuj,
      namaFaskesPerujuk: fk,
      kategoriKasus: isObsPulang ? 'Ginekologi' : 'Obstetri / Hamil-Bersalin',
      statusGpa: `G${(i % 3) + 1}P${i % 2}A0`,
      usiaKehamilanMgg: isObsPulang ? 12 : 37 + (i % 4),
      triasePonek: isSc || isPeb || isHpp ? 'MERAH - Resusitasi' : isObsPulang ? 'HIJAU - Non-Urgent' : 'KUNING - Emergensi',
      jamDatang,
      jamDilayani,
      responseTimeMenit: rt,
      statusResponse5Mnt: rt <= 5 ? 'Sesuai <= 5 mnt' : 'Melebihi > 5 mnt',
      dokterJagaIgd: i % 2 === 0 ? 'dr. Delia Putri Dzahri' : 'dr. Aisyah Nuur Ramdhani',
      dpjpObgyn: spogList[i % spogList.length],
      kodeIcd10: diagKode,
      diagnosisPonek: diagNama,
      kasusPebEklamsia: isPeb ? 'Ya' : 'Tidak',
      penangananPebSesuaiSpo: isPeb ? 'Ya - MgSO4 & Protokol Lengkap' : 'N/A',
      kasusPerdarahanMaternal: isHpp ? 'Postpartum / HPP' : 'Tidak',
      kasusSepsisMaternal: 'Tidak',
      indikasiScCitoKat1: isSc ? 'Ya' : 'Tidak',
      jamKeputusanScT1: scT1,
      jamInsisiIbsT2: scT2,
      durasiTanggapScMenit: scDur,
      statusSc30Mnt: isSc && scDur !== null ? (scDur <= 30 ? 'Sesuai <= 30 mnt' : 'Melebihi > 30 mnt') : '',
      disposisiAkhir: isTransferVk
        ? 'Transfer ke Kamar Bersalin (VK)'
        : isSc
          ? 'Cito SC ke IBS'
          : isObsPulang
            ? 'Pulang Rawat Jalan'
            : isActiveToday
              ? 'Observasi PONEK'
              : 'Rawat Inap Nifas / Fatmawati',
      idVkTerkait: idVkLink,
      catatanStabilisasi: isPeb ? 'Loading dose MgSO4 4g IV + maintenance' : 'Stabilisasi hemodinamik & CTG',
    };
    ponekTrx.push(pRec);

    if (isTransferVk && idVkLink) {
      const isBblr = vkCounter <= 6;
      const isAsfiksia = vkCounter === 7 || vkCounter === 8;
      const isGemelli = vkCounter === 9;
      const bbl = isBblr ? 2250 : 2900 + ((i * 85) % 900);
      const jt = isSc
        ? 'Persalinan Seksio Sesarea / SC (Transfer IBS)'
        : isPeb
          ? 'Persalinan dengan Penyulit / Induksi'
          : 'Partus Spontan / Normal';
      vkTrx.push({
        idVk: idVkLink,
        idPonekAsal: idPonek,
        timestampInput: `${tglStr} 11:00:00`,
        tglMasukVk: tglStr,
        periodeBulan: pInfo.periodeBulan,
        periodeTriwulan: pInfo.periodeTriwulan,
        tahun: pInfo.tahun,
        sifPersalinan: sif,
        petugasInput: pRec.petugasInput,
        kodeBedVk: `VK-0${(i % 4) + 1}`,
        statusVk: 'SELESAI_PINDAH_FATMAWATI',
        noRmIbu: pRec.noRm,
        namaIbu: pRec.namaPasien,
        nikIbu: '',
        tanggalLahirIbu: pRec.tanggalLahir,
        usiaIbuThn: pRec.usiaThn,
        jenisJaminan: pRec.jenisJaminan,
        asalRujukan: pRec.asalRujukan,
        namaFaskesPerujuk: pRec.namaFaskesPerujuk,
        statusGpa: pRec.statusGpa,
        usiaKehamilanMgg: pRec.usiaKehamilanMgg,
        dpjpObgyn: pRec.dpjpObgyn,
        bidanPenolongUtama: bidanList[i % bidanList.length],
        bidanAsisten: bidanList[(i + 1) % bidanList.length],
        dokterAnakStandby: isBblr || isAsfiksia || isSc ? 'dr. Nia Kaniasari Definingsih, Sp.A' : '',
        kodeIcd10: isSc ? 'O82' : pRec.kodeIcd10,
        diagnosisPersalinan: isGemelli ? 'Persalinan Gemelli (Kembar)' : pRec.diagnosisPonek,
        jenisTindakanPersalinan: jt,
        tglJamLahir: `${tglStr} 13:15`,
        pemantauanPartograf: 'Lengkap',
        manajemenAktifKala3: 'Ya',
        pengawasanKala4_2Jam: 'Ya',
        penangananPebEklamsiaVk: isPeb ? 'Sesuai SPO' : 'N/A',
        kejadianPerdarahanHpp: isHpp ? 'Ya' : 'Tidak',
        kejadianSepsisIbu: 'Tidak',
        kondisiAkhirIbu: 'Hidup - Stabil',
        pelayananKbPascaSalin: i % 3 === 0 ? 'IUD Post-Plasenta' : 'Konseling KB Mantap',
        jumlahBayiLahir: isGemelli ? 2 : 1,
        jenisKelaminBayi: i % 2 === 0 ? 'Perempuan' : 'Laki-laki',
        beratLahirGram: bbl,
        kategoriBbl: classifyBbl(bbl),
        panjangBadanCm: 48 + (i % 4),
        apgar15: isAsfiksia ? '5/7' : '8/9',
        kondisiLahirBayi: isAsfiksia ? 'Lahir Hidup - Asfiksia' : 'Lahir Hidup - Bugar',
        pelaksanaanImd1Jam: isAsfiksia || isSc ? 'Eksklusi' : 'Ya',
        tujuanRawatIbu: 'Zona Fatmawati',
        tujuanRawatBayi: isBblr || isAsfiksia ? 'Perinatologi' : 'Rawat Gabung Fatmawati',
        catatanPersalinan: 'Persalinan berjalan lancar, ibu & bayi stabil.',
      });
    }
  }

  // 10 pasien VK langsung (k=9 & k=10 aktif hari ini)
  for (let k = 1; k <= 10; k += 1) {
    const isLiveVk = k >= 9;
    const dVkStr = isLiveVk ? todayStr : fmtYmd(new Date(yr, mo, Math.min(28, k * 2)));
    const pVk = getPonekPeriodeInfo(dVkStr);
    const idVk2 = `VK-${pVk.tahun}-${pad(vkCounter, 5)}`;
    vkCounter += 1;
    const kodeBedVk = k === 9 ? 'VK-01' : k === 10 ? 'VK-02' : `VK-0${(k % 4) + 1}`;
    vkTrx.push({
      idVk: idVk2,
      idPonekAsal: '',
      timestampInput: `${dVkStr} 09:30:00`,
      tglMasukVk: dVkStr,
      periodeBulan: pVk.periodeBulan,
      periodeTriwulan: pVk.periodeTriwulan,
      tahun: pVk.tahun,
      sifPersalinan: 'SIF 1 Pagi',
      petugasInput: 'Ita Novitasari, A.Md.Keb.',
      kodeBedVk,
      statusVk: isLiveVk ? (k === 9 ? 'KALA_II_III' : 'KALA_I') : 'SELESAI_PINDAH_FATMAWATI',
      noRmIbu: `01-9${pad(k, 3)}`,
      namaIbu: `Ny. Pasien VK Langsung #${k}`,
      nikIbu: '',
      tanggalLahirIbu: '1995-08-12',
      usiaIbuThn: 30,
      jenisJaminan: 'BPJS Kesehatan',
      asalRujukan: 'Konsul Poliklinik / IGD Umum',
      namaFaskesPerujuk: 'Poli Obgyn RSUD',
      statusGpa: 'G2P1A0',
      usiaKehamilanMgg: 39,
      dpjpObgyn: 'dr. Yandi Jayaprana, Sp.OG',
      bidanPenolongUtama: 'Ita Novitasari, A.Md.Keb.',
      bidanAsisten: 'Rina Kamelia, A.Md.Keb.',
      dokterAnakStandby: '',
      kodeIcd10: 'O80',
      diagnosisPersalinan: k === 9 ? 'Inpartu Kala II + PEB Terkontrol' : 'Inpartu Kala I Fase Aktif',
      jenisTindakanPersalinan: isLiveVk ? 'Observasi Inpartu / Belum Bersalin' : 'Partus Spontan / Normal',
      tglJamLahir: isLiveVk ? '' : `${dVkStr} 11:45`,
      pemantauanPartograf: 'Lengkap',
      manajemenAktifKala3: isLiveVk ? 'N/A' : 'Ya',
      pengawasanKala4_2Jam: isLiveVk ? 'N/A' : 'Ya',
      penangananPebEklamsiaVk: k === 9 ? 'Sesuai SPO' : 'N/A',
      kejadianPerdarahanHpp: 'Tidak',
      kejadianSepsisIbu: 'Tidak',
      kondisiAkhirIbu: 'Hidup - Stabil',
      pelayananKbPascaSalin: isLiveVk ? 'Tidak' : 'Konseling KB Mantap',
      jumlahBayiLahir: isLiveVk ? 0 : 1,
      jenisKelaminBayi: isLiveVk ? '' : 'Perempuan',
      beratLahirGram: isLiveVk ? '' : 3150,
      kategoriBbl: isLiveVk ? '' : 'Normal (2501-4000g)',
      panjangBadanCm: isLiveVk ? '' : 49,
      apgar15: isLiveVk ? '' : '8/9',
      kondisiLahirBayi: isLiveVk ? '' : 'Lahir Hidup - Bugar',
      pelaksanaanImd1Jam: isLiveVk ? 'N/A' : 'Ya',
      tujuanRawatIbu: isLiveVk ? '' : 'Zona Fatmawati',
      tujuanRawatBayi: isLiveVk ? '' : 'Rawat Gabung Fatmawati',
      catatanPersalinan: isLiveVk ? 'Observasi ketat partograf & DJJ' : 'Persalinan spontan normal',
    });
  }

  // Tandai 3 bed aktif (PNK-01, VK-01, VK-02) agar Dual-Board langsung hidup & VK-03/04 siap pakai
  const activePonek1 = ponekTrx.find((p) => p.statusKunjungan === 'OBSERVASI');
  const activeVk1 = vkTrx.find((v) => v.kodeBedVk === 'VK-01' && v.statusVk === 'KALA_II_III');
  const activeVk2 = vkTrx.find((v) => v.kodeBedVk === 'VK-02' && v.statusVk === 'KALA_I');

  const setBed = (idBed: string, idTrx: string, note: string) => {
    const b = beds.find((x) => x.idBed === idBed);
    if (b && idTrx) {
      b.statusBed = 'OCCUPIED';
      b.idTransaksiAktif = idTrx;
      b.catatanBed = note;
    }
  };
  if (activePonek1) setBed('PNK-01', activePonek1.idPonek, 'Pasien observasi aktif');
  if (activeVk1) setBed('VK-01', activeVk1.idVk, 'Inpartu Kala II-III');
  if (activeVk2) setBed('VK-02', activeVk2.idVk, 'Inpartu Kala I');

  // Seed 10 hari Sensus 3 Shift (terpisah PONEK vs VK) & Log Alat/6 SKP
  const sensusShift: PonekSensusShift[] = [];
  const alatSkp: PonekAlatSkpLog[] = [];
  const units: PonekSubUnit[] = ['IGD_PONEK', 'VK_BERSALIN'];
  const shifts: PonekShiftName[] = ['SIF 1 Pagi', 'SIF 2 Sore', 'SIF 3 Malam'];

  for (let d = 1; d <= 10; d += 1) {
    const sd = fmtYmd(new Date(yr, mo, d));
    const sp = getPonekPeriodeInfo(sd);
    for (const u of units) {
      for (const sf of shifts) {
        sensusShift.push({
          idSensus: `SNS-${sd.replace(/-/g, '')}-${u}-${sf.replace(/\s+/g, '')}`,
          tanggal: sd,
          periodeBulan: sp.periodeBulan,
          periodeTriwulan: sp.periodeTriwulan,
          tahun: sp.tahun,
          subUnit: u,
          sif: sf,
          petugasPj: 'Ita Novitasari, A.Md.Keb.',
          totalPasienShift: 2,
          totalPersalinanVk: u === 'VK_BERSALIN' ? 1 : 0,
          totalScCito: 0,
          totalPebEklamsia: 0,
          totalRujukanMasuk: 1,
          totalRujukanKeluar: 0,
          totalKelahiranHidup: u === 'VK_BERSALIN' ? 1 : 0,
          statusKonfirmasi: d % 4 === 0 ? 'Nihil Pasien' : 'Ada Pasien',
          catatanOperanShift: 'Kondisi aman & terkendali',
          timestampKonfirmasi: `${sd} 14:00:00`,
        });
      }
      alatSkp.push({
        idLog: `SKP-${sd.replace(/-/g, '')}-${u}`,
        tanggal: sd,
        periodeBulan: sp.periodeBulan,
        periodeTriwulan: sp.periodeTriwulan,
        tahun: sp.tahun,
        subUnit: u,
        sif: 'SIF 1 Pagi',
        cekKitMgso4Peb: 'Siap Pakai',
        cekKitHppPerdarahan: 'Siap Pakai',
        cekInfantWarmerResus: 'Siap Pakai',
        cekCtgDoppler: 'Siap Pakai',
        cekPartusSetSteril: 'Siap Pakai',
        cekCrashCartOksigen: 'Siap Pakai',
        skp1IdentifikasiIbuBayiNum: 5,
        skp1IdentifikasiIbuBayiDenum: 5,
        skp2KomunikasiNum: 5,
        skp2KomunikasiDenum: 5,
        skp3HighAlertMgso4OksitosinNum: 4,
        skp3HighAlertMgso4OksitosinDenum: 4,
        skp4TepatProsedurNum: 4,
        skp4TepatProsedurDenum: 4,
        skp5HandHygieneNum: 9,
        skp5HandHygieneDenum: 10,
        skp6CegahJatuhNum: 5,
        skp6CegahJatuhDenum: 5,
        petugasInput: 'Ita Novitasari, A.Md.Keb.',
      });
    }
  }

  // Seed SDM 20 Bidan (17 Terlatih = 85%), IKM 89%, Code Green Drill, Kendala/RTL
  const sdmKendala: PonekSdmKendalaRecord[] = [];
  for (let b = 1; b <= 20; b += 1) {
    const bNama =
      b === 1
        ? 'Ita Novitasari, A.Md.Keb.'
        : b === 2
          ? 'Rina Kamelia, A.Md.Keb.'
          : `Bidan Pelaksana ${b}, A.Md.Keb.`;
    sdmKendala.push({
      idRecord: `SDM-BD-${b}`,
      timestamp: `${todayStr} 08:00:00`,
      tipeRecord: 'SDM_SERTIFIKASI_PONEK',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      subUnit: 'GABUNGAN',
      pembuat: 'Super Admin',
      judulAtauNama: bNama,
      kategoriAtauJabatan: b === 1 ? 'Koordinator VK & PONEK' : 'Bidan Pelaksana',
      nilaiAngka1: b <= 17 ? 1 : 0,
      nilaiAngka2: 1,
      detailDeskripsi: b <= 17 ? 'Sertifikat Pelatihan PONEK & APN Aktif' : 'Terjadwal Pelatihan PONEK Triwulan Berikutnya',
      rencanaTindakLanjut: b <= 17 ? 'Resertifikasi berkala' : 'Usulan Diklat PONEK RSUD',
      statusRtl: b <= 17 ? 'Selesai' : 'Proses',
    });
  }
  sdmKendala.push({
    idRecord: `KEP-${todayInfo.periodeBulan}`,
    timestamp: `${todayStr} 08:00:00`,
    tipeRecord: 'KEPUASAN_BULANAN',
    periodeBulan: todayInfo.periodeBulan,
    tahun: todayInfo.tahun,
    subUnit: 'GABUNGAN',
    pembuat: 'Ita Novitasari, A.Md.Keb.',
    judulAtauNama: 'Survei Kepuasan Pasien PONEK & VK',
    kategoriAtauJabatan: 'Survei IKM Bulanan',
    nilaiAngka1: 89,
    nilaiAngka2: 100,
    detailDeskripsi: 'Indeks Kepuasan Masyarakat layanan Maternal-Neonatal',
    rencanaTindakLanjut: 'Pertahankan kecepatan respon & komunikasi keluarga',
    statusRtl: 'Selesai',
  });
  sdmKendala.push({
    idRecord: `DRILL-${todayInfo.periodeBulan}`,
    timestamp: `${todayStr} 08:00:00`,
    tipeRecord: 'CODE_GREEN_DRILL',
    periodeBulan: todayInfo.periodeBulan,
    tahun: todayInfo.tahun,
    subUnit: 'GABUNGAN',
    pembuat: 'dr. Yandi Jayaprana, Sp.OG',
    judulAtauNama: 'Simulasi Code Green SC Emergensi Kat I',
    kategoriAtauJabatan: 'Latihan Gabungan PONEK-VK-IBS',
    nilaiAngka1: 24,
    nilaiAngka2: 30,
    detailDeskripsi: 'Waktu transfer IGD PONEK ke insisi IBS tercapai 24 menit',
    rencanaTindakLanjut: 'Optimasi lift prioritas emergensi malam hari',
    statusRtl: 'Selesai',
  });
  sdmKendala.push({
    idRecord: `RTL-${todayInfo.periodeBulan}`,
    timestamp: `${todayStr} 08:00:00`,
    tipeRecord: 'KENDALA_RTL',
    periodeBulan: todayInfo.periodeBulan,
    tahun: todayInfo.tahun,
    subUnit: 'GABUNGAN',
    pembuat: 'Ita Novitasari, A.Md.Keb.',
    judulAtauNama: '3 Bidan Belum Pelatihan PONEK & 1 Kasus SC Cito > 30 Menit',
    kategoriAtauJabatan: 'SDM & Waktu Tanggap',
    nilaiAngka1: 0,
    nilaiAngka2: 0,
    detailDeskripsi: '1 kasus SC Cito shift malam menempuh 34 menit karena tunggu persiapan kamar OK',
    rencanaTindakLanjut: 'Koordinasi alarm dini Code Green paralel ke Tim OK & Anestesi + jadwal Diklat PONEK 3 bidan',
    statusRtl: 'Proses',
  });

  const allChecked = (jenis: PonekAsuhanRecord['jenisAsuhan'], skipLast = false): Record<string, boolean> => {
    const defs = PONEK_ASUHAN_CHECKLISTS[jenis];
    const out: Record<string, boolean> = {};
    defs.forEach((d, idx) => {
      out[d.key] = skipLast ? idx < defs.length - 1 : true;
    });
    return out;
  };

  const samplePonekLive = ponekTrx.find((p) => p.statusKunjungan === 'OBSERVASI') || ponekTrx[ponekTrx.length - 1];
  const samplePonekAbortus = ponekTrx.find((p) => `${p.kategoriKasus} ${p.diagnosisPonek}`.toLowerCase().includes('abortus')) || ponekTrx[0];
  const sampleVkNormal = vkTrx.find((v) => !v.jenisTindakanPersalinan.toLowerCase().includes('sc') && !v.jenisTindakanPersalinan.toLowerCase().includes('penyulit')) || vkTrx[0];
  const sampleVkPenyulit = vkTrx.find((v) => v.kejadianPerdarahanHpp === 'Ya' || v.jenisTindakanPersalinan.toLowerCase().includes('penyulit')) || vkTrx[1] || vkTrx[0];

  const asuhanKebidanan: PonekAsuhanRecord[] = [
    {
      idAsuhan: `ASH-${todayInfo.tahun}-00001`,
      timestampInput: `${todayStr} 08:40:00`,
      tanggal: todayStr,
      jam: '08:40',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      shift: 'SIF 1 Pagi',
      subUnit: 'IGD_PONEK',
      jenisAsuhan: 'HAMIL',
      statusAsuhan: 'PEMANTAUAN',
      statusKondisi: 'NORMAL',
      isGawatMaternal: 'Tidak',
      kbPascaNifas: 'Tidak',
      metodeKb: '',
      linkedPonekId: samplePonekLive?.idPonek || '',
      linkedVkId: '',
      kodeBed: samplePonekLive?.kodeBedPonek || 'PNK-01',
      noRm: samplePonekLive?.noRm || '100065',
      namaPasien: samplePonekLive?.namaPasien || 'Ny. Ai Rohaeti',
      bidanPenanggungJawab: bidanList[0],
      tdSistolik: '120',
      tdDiastolik: '80',
      nadi: '84',
      suhu: '36.6',
      rr: '20',
      parameterKhusus: { gpa: samplePonekLive?.statusGpa || 'G2P1A0', ukMgg: '38', tfu: '32 cm', djj: '142 x/mnt', his: '3x10 mnt / 35 dtk', pembukaan: '3 cm' },
      soapS: 'Pasien mengeluh mulas teratur sejak dini hari, keluar lendir campur darah, gerakan janin aktif.',
      soapO: 'KU baik, kesadaran compos mentis, TD 120/80 mmHg, DJJ 142 x/mnt teratur, ketuban utuh.',
      soapA: 'G2P1A0 hamil 38 minggu inpartu kala I fase laten, janin tunggal hidup presentasi kepala.',
      soapP: 'Observasi HIS/DJJ/TTV berkala, dukungan mobilisasi & hidrasi, kolaborasi DPJP Sp.OG.',
      checklist: allChecked('HAMIL', false),
      catatanTambahan: 'Siap observasi lanjut menuju fase aktif.',
    },
    {
      idAsuhan: `ASH-${todayInfo.tahun}-00002`,
      timestampInput: `${todayStr} 09:15:00`,
      tanggal: todayStr,
      jam: '09:15',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      shift: 'SIF 1 Pagi',
      subUnit: 'VK_BERSALIN',
      jenisAsuhan: 'POST_PARTUM',
      statusAsuhan: 'SELESAI',
      statusKondisi: 'NORMAL',
      isGawatMaternal: 'Tidak',
      kbPascaNifas: 'Ya',
      metodeKb: 'IUD Pasca Salin',
      linkedPonekId: '',
      linkedVkId: sampleVkNormal?.idVk || '',
      kodeBed: sampleVkNormal?.kodeBedVk || 'VK-01',
      noRm: sampleVkNormal?.noRmIbu || '100021',
      namaPasien: sampleVkNormal?.namaIbu || 'Ny. Siti Aminah',
      bidanPenanggungJawab: bidanList[1],
      tdSistolik: '110',
      tdDiastolik: '70',
      nadi: '80',
      suhu: '36.7',
      rr: '18',
      parameterKhusus: { jamPascaSalin: '2', tfu: '2 jari bawah pusat', kontraksi: 'Keras / Baik', lokia: 'Rubra normal (±100 cc)', luka: 'Episiotomi bersih', laktasi: 'Lancar' },
      soapS: 'Ibu merasa nyaman, bayi sudah menyusu, nyeri luka minimal, tidak pusing.',
      soapO: 'TD 110/70 mmHg, uterus keras TFU 2 jari bawah pusat, lokia rubra dalam batas normal, BAK spontan.',
      soapA: 'P2A0 post partum spontan 2 jam stabil dengan KB IUD pasca salin.',
      soapP: 'Pindah rawat gabung, lanjutkan Fe & Vit A, KIE tanda bahaya nifas dan kontrol IUD.',
      checklist: allChecked('POST_PARTUM', false),
      catatanTambahan: 'IUD post-plasenta terpasang tanpa keluhan.',
    },
    {
      idAsuhan: `ASH-${todayInfo.tahun}-00003`,
      timestampInput: `${todayStr} 10:05:00`,
      tanggal: todayStr,
      jam: '10:05',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      shift: 'SIF 1 Pagi',
      subUnit: 'VK_BERSALIN',
      jenisAsuhan: 'POST_PARTUM',
      statusAsuhan: 'PEMANTAUAN',
      statusKondisi: 'DENGAN_PENYULIT',
      isGawatMaternal: 'Ya',
      kbPascaNifas: 'Ya',
      metodeKb: 'Konseling Saja',
      linkedPonekId: '',
      linkedVkId: sampleVkPenyulit?.idVk || '',
      kodeBed: sampleVkPenyulit?.kodeBedVk || 'VK-02',
      noRm: sampleVkPenyulit?.noRmIbu || '100024',
      namaPasien: sampleVkPenyulit?.namaIbu || 'Ny. Rina Kartika',
      bidanPenanggungJawab: bidanList[0],
      tdSistolik: '148',
      tdDiastolik: '95',
      nadi: '98',
      suhu: '36.9',
      rr: '22',
      parameterKhusus: { jamPascaSalin: '4', tfu: '1 jari bawah pusat', kontraksi: 'Agak lunak → membaik', lokia: 'Rubra (±350 cc)', luka: 'Robekan grade II terjahit', laktasi: 'Belum optimal' },
      soapS: 'Ibu mengeluh agak lemas dan nyeri kepala ringan pasca persalinan dengan penyulit.',
      soapO: 'TD 148/95 mmHg, N 98 x/mnt, perdarahan terkontrol pasca uterotonika, urin output cukup.',
      soapA: 'Post partum dengan penyulit (pemantauan perdarahan & hipertensi nifas).',
      soapP: 'Observasi ketat TTV & tonus tiap 15-30 menit, cairan IV RL + oksitosin drip, kolaborasi DPJP Sp.OG.',
      checklist: allChecked('POST_PARTUM', true),
      catatanTambahan: 'Konseling KB tunda sampai kondisi hemodinamik stabil.',
    },
    {
      idAsuhan: `ASH-${todayInfo.tahun}-00004`,
      timestampInput: `${todayStr} 09:30:00`,
      tanggal: todayStr,
      jam: '09:30',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      shift: 'SIF 1 Pagi',
      subUnit: 'VK_BERSALIN',
      jenisAsuhan: 'BAYI_SEHAT',
      statusAsuhan: 'SELESAI',
      statusKondisi: 'NORMAL',
      isGawatMaternal: 'Tidak',
      kbPascaNifas: 'Tidak',
      metodeKb: '',
      linkedPonekId: '',
      linkedVkId: sampleVkNormal?.idVk || '',
      kodeBed: sampleVkNormal?.kodeBedVk || 'VK-01',
      noRm: sampleVkNormal?.noRmIbu || '100021',
      namaPasien: `By. ${sampleVkNormal?.namaIbu || 'Ny. Siti Aminah'}`,
      bidanPenanggungJawab: bidanList[2],
      tdSistolik: '',
      tdDiastolik: '',
      nadi: '136',
      suhu: '36.8',
      rr: '44',
      parameterKhusus: { beratLahir: String(sampleVkNormal?.beratLahirGram || 3100), panjangBadan: String(sampleVkNormal?.panjangBadanCm || 49), lingkarKepala: '33', apgar: '8/9', imd: 'Ya', asiStatus: 'Aktif menghisap' },
      soapS: 'Bayi menangis kuat, aktif bergerak, berhasil IMD 1 jam pertama.',
      soapO: 'Suhu 36.8°C, HR 136 x/mnt, RR 44 x/mnt, warna kulit kemerahan, tali pusat kering tanpa perdarahan.',
      soapA: 'Neonatus cukup bulan sesuai masa kehamilan (NCB-SMK), kondisi bugar.',
      soapP: 'Pertahankan rawat gabung, salep mata & Vit K1 telah diberikan, HB0 sesuai jadwal, edukasi ASI eksklusif.',
      checklist: allChecked('BAYI_SEHAT', false),
      catatanTambahan: 'BAK pertama sudah keluar.',
    },
    {
      idAsuhan: `ASH-${todayInfo.tahun}-00005`,
      timestampInput: `${todayStr} 10:45:00`,
      tanggal: todayStr,
      jam: '10:45',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      shift: 'SIF 1 Pagi',
      subUnit: 'IGD_PONEK',
      jenisAsuhan: 'ABORTUS',
      statusAsuhan: 'PEMANTAUAN',
      statusKondisi: 'DENGAN_PENYULIT',
      isGawatMaternal: 'Ya',
      kbPascaNifas: 'Ya',
      metodeKb: 'Suntik KB',
      linkedPonekId: samplePonekAbortus?.idPonek || '',
      linkedVkId: '',
      kodeBed: 'PNK-01',
      noRm: samplePonekAbortus?.noRm || '100018',
      namaPasien: samplePonekAbortus?.namaPasien || 'Ny. Dewi Lestari',
      bidanPenanggungJawab: bidanList[1],
      tdSistolik: '104',
      tdDiastolik: '68',
      nadi: '96',
      suhu: '36.7',
      rr: '20',
      parameterKhusus: { ukMgg: '10', jenisAbortus: 'Abortus Inkomplit', perdarahan: 'Sedang (gumpalan)', hb: '10.6 g/dL', serviks: 'Terbuka 1 jari' },
      soapS: 'Pasien mengeluh perdarahan pervaginam disertai kram perut bagian bawah sejak 6 jam lalu.',
      soapO: 'TD 104/68 mmHg, N 96 x/mnt, konjungtiva agak pucat, OUE terbuka, perdarahan sedang aktif.',
      soapA: 'Abortus inkomplit usia kehamilan 10 minggu dengan risiko anemia/syok.',
      soapP: 'Pasang infus RL, evaluasi perdarahan tiap 30 menit, kolaborasi DPJP Sp.OG untuk USG & evakuasi, dukungan emosional serta konseling KB.',
      checklist: allChecked('ABORTUS', false),
      catatanTambahan: 'Pasien & keluarga memahami rencana tindakan.',
    },
    {
      idAsuhan: `ASH-${todayInfo.tahun}-00006`,
      timestampInput: `${todayStr} 11:15:00`,
      tanggal: todayStr,
      jam: '11:15',
      periodeBulan: todayInfo.periodeBulan,
      tahun: todayInfo.tahun,
      shift: 'SIF 2 Sore',
      subUnit: 'VK_BERSALIN',
      jenisAsuhan: 'HAMIL',
      statusAsuhan: 'SELESAI',
      statusKondisi: 'NORMAL',
      isGawatMaternal: 'Tidak',
      kbPascaNifas: 'Tidak',
      metodeKb: '',
      linkedPonekId: '',
      linkedVkId: '',
      kodeBed: 'VK-03',
      noRm: '100089',
      namaPasien: 'Ny. Fitri Handayani',
      bidanPenanggungJawab: bidanList[2],
      tdSistolik: '118',
      tdDiastolik: '76',
      nadi: '82',
      suhu: '36.5',
      rr: '18',
      parameterKhusus: { gpa: 'G1P0A0', ukMgg: '37', tfu: '30 cm', djj: '140 x/mnt', his: 'Jarang', pembukaan: 'Belum ada' },
      soapS: 'Kontrol evaluasi mulas palsu (Braxton Hicks), cairan ketuban tidak rembes.',
      soapO: 'TTV normal, DJJ 140 x/mnt teratur, pemeriksaan dalam belum ada pembukaan.',
      soapA: 'G1P0A0 hamil 37 minggu belum inpartu, kondisi ibu & janin baik.',
      soapP: 'Observasi selesai, edukasi tanda persalinan sejati & tanda bahaya, jadwalkan kontrol poli kebidanan.',
      checklist: allChecked('HAMIL', false),
      catatanTambahan: 'Dipulangkan dalam kondisi stabil.',
    },
  ];

  return {
    beds,
    ponekTrx,
    vkTrx,
    sensusShift,
    alatSkp,
    sdmKendala,
    asuhanKebidanan,
    kinerjaTargets: {},
    ref: {
      dpjpObgyn: PONEK_INITIAL_REFERENCES.dpjpObgyn.map((x) => ({ ...x })),
      dpjpAnak: PONEK_INITIAL_REFERENCES.dpjpAnak.map((x) => ({ ...x })),
      dpjpAnestesi: PONEK_INITIAL_REFERENCES.dpjpAnestesi.map((x) => ({ ...x })),
      dokterJaga: PONEK_INITIAL_REFERENCES.dokterJaga.map((x) => ({ ...x })),
      perawatPonek: PONEK_INITIAL_REFERENCES.perawatPonek.map((x) => ({ ...x })),
      bidanVk: PONEK_INITIAL_REFERENCES.bidanVk.map((x) => ({ ...x })),
      faskesPerujuk: PONEK_INITIAL_REFERENCES.faskesPerujuk.map((x) => ({ ...x })),
      jaminan: [...PONEK_INITIAL_REFERENCES.jaminan],
      icd10: PONEK_INITIAL_REFERENCES.icd10.map((x) => ({ ...x })),
      targets: { ...PONEK_INITIAL_REFERENCES.targets },
    },
  };
}
