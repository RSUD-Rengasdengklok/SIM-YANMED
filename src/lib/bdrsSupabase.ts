import { supabase } from './supabase';
import type {
  BdrsBagStatus,
  BdrsBloodBag,
  BdrsBootstrapBundle,
  BdrsComponentItem,
  BdrsRequest,
  BdrsRequestStatus,
  BdrsRestock,
  BdrsSettings,
  BdrsUtdSource,
  BloodGroup,
  RhesusType,
  UserProfile,
} from '../shared/types';
import {
  BDRS_BAG_STATUSES,
  BDRS_DEFAULT_CROSSMATCH_TEMPLATE,
  BDRS_REQUEST_STATUSES,
  BLOOD_GROUPS,
  computeLowStockAlerts,
  daysUntilExpiry,
  DEFAULT_BDRS_COMPONENTS,
  DEFAULT_BDRS_SETTINGS,
  DEFAULT_BDRS_UTD_SOURCES,
  generateBagNumbers,
  getComponentVolumeDefault,
  getTodayIsoLocal,
  RHESUS_OPTIONS,
  selectFefoBags,
} from '../shared/bdrs';
import { normalizeIsoDate } from '../shared/dateUtils';

function mapComponent(row: Record<string, unknown>): BdrsComponentItem {
  return {
    id: String(row.id),
    kode: String(row.kode),
    nama: String(row.nama),
    suhuSimpan: String(row.suhu_simpan || ''),
    masaSimpanHari: Number(row.masa_simpan_hari || 35),
    volumeDefaultMl: Number(row.volume_default_ml || 250),
    keterangan: String(row.keterangan || ''),
    hargaPengeluaranPmi: Number(row.harga_pengeluaran_pmi ?? 490000),
    tarifPendapatanRs: Number(row.tarif_pendapatan_rs ?? 0),
    statusAktif: Boolean(row.status_aktif ?? true),
  };
}

function mapUtd(row: Record<string, unknown>): BdrsUtdSource {
  return {
    id: String(row.id),
    kode: String(row.kode),
    nama: String(row.nama),
    kota: String(row.kota || ''),
    alamat: String(row.alamat || ''),
    telepon: String(row.telepon || ''),
    pic: String(row.pic || ''),
    statusAktif: Boolean(row.status_aktif ?? true),
  };
}

function mapSettings(rows: Record<string, unknown>[]): BdrsSettings {
  const m = new Map<string, string>();
  for (const r of rows) m.set(String(r.key), String(r.value));
  const num = (key: string, fb: number) => {
    const raw = Number(m.get(key));
    return Number.isFinite(raw) ? raw : fb;
  };
  return {
    minStokA: num('MIN_STOK_A', DEFAULT_BDRS_SETTINGS.minStokA),
    minStokB: num('MIN_STOK_B', DEFAULT_BDRS_SETTINGS.minStokB),
    minStokAb: num('MIN_STOK_AB', DEFAULT_BDRS_SETTINGS.minStokAb),
    minStokO: num('MIN_STOK_O', DEFAULT_BDRS_SETTINGS.minStokO),
    hargaPmiDefault: num('HARGA_KANTONG_DEFAULT', DEFAULT_BDRS_SETTINGS.hargaPmiDefault),
    tarifRsDefault: num('TARIF_PENDAPATAN_DEFAULT', DEFAULT_BDRS_SETTINGS.tarifRsDefault),
  };
}

function mapBag(row: Record<string, unknown>): BdrsBloodBag {
  return {
    id: String(row.id),
    noKantong: String(row.no_kantong),
    golDarah: String(row.gol_darah) as BloodGroup,
    rhesus: String(row.rhesus) as RhesusType,
    komponen: String(row.komponen),
    volumeMl: Number(row.volume_ml || 250),
    tglSadap: String(row.tgl_sadap || ''),
    tglKadaluarsa: String(row.tgl_kadaluarsa || ''),
    asalUtd: String(row.asal_utd || ''),
    statusKantong: String(row.status_kantong || 'Tersedia') as BdrsBagStatus,
    restockId: row.restock_id ? String(row.restock_id) : undefined,
    requestId: row.request_id ? String(row.request_id) : undefined,
    updatedAt: String(row.updated_at || '').slice(0, 10),
  };
}

function mapRestock(row: Record<string, unknown>): BdrsRestock {
  return {
    id: String(row.id),
    tglRestok: String(row.tgl_restok || ''),
    namaUtd: String(row.nama_utd || ''),
    noBeritaAcara: String(row.no_berita_acara || '-'),
    golDarah: String(row.gol_darah) as BloodGroup,
    rhesus: String(row.rhesus) as RhesusType,
    komponen: String(row.komponen),
    jumlahKantong: Number(row.jumlah_kantong || 0),
    daftarNoKantong: String(row.daftar_no_kantong || ''),
    tglSadap: String(row.tgl_sadap || ''),
    tglKadaluarsa: String(row.tgl_kadaluarsa || ''),
    volumeMl: Number(row.volume_ml || 250),
    petugasPenerima: String(row.petugas_penerima || ''),
    keterangan: String(row.keterangan || ''),
    createdAt: String(row.created_at || ''),
  };
}

function mapRequest(row: Record<string, unknown>): BdrsRequest {
  return {
    id: String(row.id),
    tglPermintaan: String(row.tgl_permintaan || ''),
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    jenisKelamin: row.jenis_kelamin === 'Laki-laki' ? 'Laki-laki' : 'Perempuan',
    golDarah: String(row.gol_darah) as BloodGroup,
    rhesus: String(row.rhesus) as RhesusType,
    komponen: String(row.komponen || 'PRC'),
    jumlahKantong: Number(row.jumlah_kantong || 1),
    ruangan: String(row.ruangan || ''),
    dokterPengirim: String(row.dokter_pengirim || ''),
    diagnosa: String(row.diagnosa || ''),
    indikasiTransfusi: String(row.indikasi_transfusi || ''),
    hbPasien: String(row.hb_pasien || ''),
    petugasPemeriksa: String(row.petugas_pemeriksa || ''),
    hasilCrossmatch: String(row.hasil_crossmatch || ''),
    kantongDiberikan: String(row.kantong_diberikan || ''),
    status: String(row.status || 'Menunggu') as BdrsRequestStatus,
    tglSelesai: row.tgl_selesai ? String(row.tgl_selesai) : undefined,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function friendlyBdrsError(err: { message?: string; code?: string } | null): Error {
  const msg = String(err?.message || '');
  if (
    err?.code === '42P01' ||
    err?.code === 'PGRST205' ||
    /bdrs_/i.test(msg) && /not found|does not exist|schema cache/i.test(msg)
  ) {
    return new Error(
      'Tabel BDRS belum tersedia di Supabase. Jalankan skrip supabase_seed_bdrs.sql sekali di Supabase SQL Editor.'
    );
  }
  return new Error(msg || 'Terjadi kesalahan saat mengakses data BDRS di Supabase.');
}

async function fetchBdrsBundle(): Promise<BdrsBootstrapBundle> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const [compRes, utdRes, setRes, bagRes, rstRes, reqRes] = await Promise.all([
    supabase.from('bdrs_components').select('*').order('id'),
    supabase.from('bdrs_utd_sources').select('*').order('id'),
    supabase.from('bdrs_settings').select('*'),
    supabase.from('bdrs_blood_bags').select('*').order('tgl_kadaluarsa', { ascending: true }),
    supabase.from('bdrs_restocks').select('*').order('tgl_restok', { ascending: false }).limit(200),
    supabase.from('bdrs_requests').select('*').order('tgl_permintaan', { ascending: false }).limit(500),
  ]);

  const firstErr = compRes.error || utdRes.error || setRes.error || bagRes.error || rstRes.error || reqRes.error;
  if (firstErr) throw friendlyBdrsError(firstErr);

  const components = ((compRes.data || []) as Record<string, unknown>[]).map(mapComponent);
  const utdSources = ((utdRes.data || []) as Record<string, unknown>[]).map(mapUtd);
  return {
    components: components.length > 0 ? components : DEFAULT_BDRS_COMPONENTS,
    utdSources: utdSources.length > 0 ? utdSources : DEFAULT_BDRS_UTD_SOURCES,
    settings: mapSettings((setRes.data || []) as Record<string, unknown>[]),
    bags: ((bagRes.data || []) as Record<string, unknown>[]).map(mapBag),
    restocks: ((rstRes.data || []) as Record<string, unknown>[]).map(mapRestock),
    requests: ((reqRes.data || []) as Record<string, unknown>[]).map(mapRequest),
  };
}

async function releaseBagsForRequestDb(requestId: string) {
  if (!supabase) return;
  const { error } = await supabase
    .from('bdrs_blood_bags')
    .update({ status_kantong: 'Tersedia', request_id: null, updated_at: new Date().toISOString() })
    .eq('request_id', requestId)
    .eq('status_kantong', 'Terpakai');
  if (error) throw friendlyBdrsError(error);
}

export async function handleBdrsSupabaseRequest<T>(
  rawPath: string,
  method: string,
  body: Record<string, unknown>,
  profile: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/bdrs/')) return null;
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id || null;
  const actorName = profile?.namaLengkap || 'Petugas BDRS';

  if (rawPath === '/api/bdrs/bootstrap' && method === 'GET') {
    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) } as unknown as T;
  }

  if (rawPath === '/api/bdrs/requests' && method === 'POST') {
    const todayIso = getTodayIsoLocal();
    const nowIso = new Date().toISOString();
    const namaPasien = String(body.namaPasien || '').trim();
    if (!namaPasien) throw new Error('Nama pasien wajib diisi.');

    const golDarah = String(body.golDarah || 'O').toUpperCase() as BloodGroup;
    const rhesus = String(body.rhesus || 'Positif (+)') as RhesusType;
    const status = String(body.status || 'Menunggu') as BdrsRequestStatus;
    if (!BLOOD_GROUPS.includes(golDarah) || !RHESUS_OPTIONS.includes(rhesus) || !BDRS_REQUEST_STATUSES.includes(status)) {
      throw new Error('Golongan darah, rhesus, atau status tidak valid.');
    }
    const komponen = String(body.komponen || 'PRC').trim().toUpperCase();
    const jumlahKantong = Math.max(1, Math.min(50, Math.floor(Number(body.jumlahKantong) || 1)));
    const manualBagNos: string[] = Array.isArray(body.selectedBagNumbers)
      ? body.selectedBagNumbers.map((x) => String(x).trim().toUpperCase()).filter(Boolean)
      : [];

    const id = `PRM-${Date.now().toString().slice(-6)}`;
    let chosenBags: BdrsBloodBag[] = [];
    let modeMsg = 'Permintaan darah berhasil ditambahkan.';

    if (status === 'Terpenuhi' || manualBagNos.length > 0) {
      const { data: bagRows, error: bagErr } = await supabase
        .from('bdrs_blood_bags')
        .select('*')
        .eq('status_kantong', 'Tersedia');
      if (bagErr) throw friendlyBdrsError(bagErr);
      const availBags = ((bagRows || []) as Record<string, unknown>[]).map(mapBag);

      if (manualBagNos.length > 0) {
        for (const no of manualBagNos) {
          const bag = availBags.find((b) => b.noKantong.toUpperCase() === no);
          if (!bag) throw new Error(`Kantong ${no} tidak tersedia untuk dialokasikan.`);
          const diff = daysUntilExpiry(bag.tglKadaluarsa, todayIso);
          if (diff === null || diff < 0) throw new Error(`Kantong ${no} sudah kadaluarsa.`);
          chosenBags.push(bag);
        }
        modeMsg = `Kantong pilihan (${chosenBags.map((b) => b.noKantong).join(', ')}) berhasil dialokasikan.`;
      } else if (status === 'Terpenuhi') {
        chosenBags = selectFefoBags(availBags, golDarah, rhesus, komponen, jumlahKantong, todayIso);
        if (chosenBags.length < jumlahKantong) {
          throw new Error(
            `Stok kompatibel (${golDarah} ${rhesus} - ${komponen}) tidak mencukupi. Tersedia: ${chosenBags.length}, dibutuhkan: ${jumlahKantong}.`
          );
        }
        modeMsg = `Permintaan terpenuhi! Stok dipotong otomatis (FEFO): ${chosenBags.map((b) => b.noKantong).join(', ')}.`;
      }
    }

    const row = {
      id,
      tgl_permintaan: normalizeIsoDate(String(body.tglPermintaan || todayIso)) || todayIso,
      no_rm: String(body.noRm || '').trim(),
      nama_pasien: namaPasien,
      jenis_kelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
      gol_darah: golDarah,
      rhesus,
      komponen,
      jumlah_kantong: jumlahKantong,
      ruangan: String(body.ruangan || '').trim(),
      dokter_pengirim: String(body.dokterPengirim || '').trim(),
      diagnosa: String(body.diagnosa || '').trim(),
      indikasi_transfusi: String(body.indikasiTransfusi || '').trim(),
      hb_pasien: String(body.hbPasien || '').trim(),
      petugas_pemeriksa: String(body.petugasPemeriksa || actorName).trim(),
      hasil_crossmatch: String(
        body.hasilCrossmatch ||
          (status === 'Pemeriksaan Crossmatch'
            ? 'Sedang Proses Inkubasi'
            : status === 'Siap Diambil' || status === 'Terpenuhi'
              ? BDRS_DEFAULT_CROSSMATCH_TEMPLATE
              : 'Menunggu Pemeriksaan')
      ).trim(),
      kantong_diberikan: chosenBags.map((b) => b.noKantong).join(', '),
      status,
      tgl_selesai: status === 'Terpenuhi' ? nowIso : null,
      created_by: userId,
    };

    const { error: insErr } = await supabase.from('bdrs_requests').insert(row);
    if (insErr) throw friendlyBdrsError(insErr);

    if (chosenBags.length > 0) {
      const { error: updErr } = await supabase
        .from('bdrs_blood_bags')
        .update({ status_kantong: 'Terpakai', request_id: id, updated_at: nowIso })
        .in('id', chosenBags.map((b) => b.id));
      if (updErr) throw friendlyBdrsError(updErr);
    }

    const bdrs = await fetchBdrsBundle();
    return {
      request: mapRequest(row as unknown as Record<string, unknown>),
      bdrs,
      lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings),
      message: modeMsg,
    } as unknown as T;
  }

  const reqMatch = rawPath.match(/^\/api\/bdrs\/requests\/([^/]+)$/);
  if (reqMatch && method === 'PUT') {
    const id = decodeURIComponent(reqMatch[1]);
    const todayIso = getTodayIsoLocal();
    const nowIso = new Date().toISOString();
    const { data: exData, error: exErr } = await supabase
      .from('bdrs_requests')
      .select('*')
      .eq('id', id)
      .single();
    if (exErr || !exData) throw friendlyBdrsError(exErr || { message: 'Permintaan tidak ditemukan.' });
    const existing = mapRequest(exData as Record<string, unknown>);

    const golDarah = String(body.golDarah || existing.golDarah).toUpperCase() as BloodGroup;
    const rhesus = String(body.rhesus || existing.rhesus) as RhesusType;
    const status = String(body.status || existing.status) as BdrsRequestStatus;
    if (!BLOOD_GROUPS.includes(golDarah) || !RHESUS_OPTIONS.includes(rhesus) || !BDRS_REQUEST_STATUSES.includes(status)) {
      throw new Error('Golongan darah, rhesus, atau status tidak valid.');
    }
    const komponen = String(body.komponen || existing.komponen).trim().toUpperCase();
    const jumlahKantong = Math.max(1, Math.min(50, Math.floor(Number(body.jumlahKantong ?? existing.jumlahKantong) || 1)));
    const manualBagNos: string[] | null = Array.isArray(body.selectedBagNumbers)
      ? body.selectedBagNumbers.map((x) => String(x).trim().toUpperCase()).filter(Boolean)
      : null;

    let assignedNos = existing.kantongDiberikan
      ? existing.kantongDiberikan.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    let modeMsg = 'Permintaan darah berhasil diperbarui.';

    if (status === 'Dibatalkan' || status === 'Menunggu') {
      if (assignedNos.length > 0) {
        await releaseBagsForRequestDb(id);
        assignedNos = [];
        modeMsg = 'Status diperbarui & kantong darah dikembalikan ke stok Tersedia.';
      }
    } else if (manualBagNos && manualBagNos.length > 0) {
      const { data: allBagRows, error: bErr } = await supabase.from('bdrs_blood_bags').select('*');
      if (bErr) throw friendlyBdrsError(bErr);
      const allBags = ((allBagRows || []) as Record<string, unknown>[]).map(mapBag);
      const picked: BdrsBloodBag[] = [];
      for (const no of manualBagNos) {
        const bag = allBags.find((b) => b.noKantong.toUpperCase() === no);
        if (!bag) throw new Error(`Nomor kantong ${no} tidak ditemukan.`);
        if (bag.statusKantong !== 'Tersedia' && bag.requestId !== id) {
          throw new Error(`Kantong ${no} sedang berstatus ${bag.statusKantong}.`);
        }
        if (bag.requestId !== id) {
          const diff = daysUntilExpiry(bag.tglKadaluarsa, todayIso);
          if (diff === null || diff < 0) throw new Error(`Kantong ${no} sudah kadaluarsa.`);
        }
        picked.push(bag);
      }
      await releaseBagsForRequestDb(id);
      const { error: uErr } = await supabase
        .from('bdrs_blood_bags')
        .update({ status_kantong: 'Terpakai', request_id: id, updated_at: nowIso })
        .in('id', picked.map((b) => b.id));
      if (uErr) throw friendlyBdrsError(uErr);
      assignedNos = picked.map((b) => b.noKantong);
      modeMsg = `Alokasi kantong diperbarui: ${assignedNos.join(', ')}.`;
    } else if (status === 'Terpenuhi' && assignedNos.length === 0) {
      const { data: bagRows, error: bagErr } = await supabase
        .from('bdrs_blood_bags')
        .select('*')
        .eq('status_kantong', 'Tersedia');
      if (bagErr) throw friendlyBdrsError(bagErr);
      const chosen = selectFefoBags(
        ((bagRows || []) as Record<string, unknown>[]).map(mapBag),
        golDarah,
        rhesus,
        komponen,
        jumlahKantong,
        todayIso
      );
      if (chosen.length < jumlahKantong) {
        throw new Error(
          `Stok kompatibel (${golDarah} ${rhesus} - ${komponen}) tidak mencukupi. Tersedia: ${chosen.length}, dibutuhkan: ${jumlahKantong}.`
        );
      }
      const { error: uErr } = await supabase
        .from('bdrs_blood_bags')
        .update({ status_kantong: 'Terpakai', request_id: id, updated_at: nowIso })
        .in('id', chosen.map((b) => b.id));
      if (uErr) throw friendlyBdrsError(uErr);
      assignedNos = chosen.map((b) => b.noKantong);
      modeMsg = `Permintaan terpenuhi! Stok dipotong otomatis (FEFO): ${assignedNos.join(', ')}.`;
    }

    const patch = {
      tgl_permintaan: body.tglPermintaan ? normalizeIsoDate(String(body.tglPermintaan)) : existing.tglPermintaan,
      no_rm: body.noRm !== undefined ? String(body.noRm).trim() : existing.noRm,
      nama_pasien: body.namaPasien !== undefined ? String(body.namaPasien).trim() || existing.namaPasien : existing.namaPasien,
      jenis_kelamin: body.jenisKelamin === 'Perempuan' || body.jenisKelamin === 'Laki-laki' ? body.jenisKelamin : existing.jenisKelamin,
      gol_darah: golDarah,
      rhesus,
      komponen,
      jumlah_kantong: jumlahKantong,
      ruangan: body.ruangan !== undefined ? String(body.ruangan).trim() : existing.ruangan,
      dokter_pengirim: body.dokterPengirim !== undefined ? String(body.dokterPengirim).trim() : existing.dokterPengirim,
      diagnosa: body.diagnosa !== undefined ? String(body.diagnosa).trim() : existing.diagnosa,
      indikasi_transfusi: body.indikasiTransfusi !== undefined ? String(body.indikasiTransfusi).trim() : existing.indikasiTransfusi,
      hb_pasien: body.hbPasien !== undefined ? String(body.hbPasien).trim() : existing.hbPasien,
      petugas_pemeriksa: body.petugasPemeriksa !== undefined ? String(body.petugasPemeriksa).trim() : existing.petugasPemeriksa,
      hasil_crossmatch: body.hasilCrossmatch !== undefined ? String(body.hasilCrossmatch).trim() : existing.hasilCrossmatch,
      kantong_diberikan: assignedNos.join(', '),
      status,
      tgl_selesai: status === 'Terpenuhi' ? existing.tglSelesai || nowIso : status === 'Dibatalkan' ? null : existing.tglSelesai || null,
      updated_at: nowIso,
    };

    const { error: updErr } = await supabase.from('bdrs_requests').update(patch).eq('id', id);
    if (updErr) throw friendlyBdrsError(updErr);

    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings), message: modeMsg } as unknown as T;
  }

  if (reqMatch && method === 'DELETE') {
    const id = decodeURIComponent(reqMatch[1]);
    await releaseBagsForRequestDb(id);
    const { error } = await supabase.from('bdrs_requests').delete().eq('id', id);
    if (error) throw friendlyBdrsError(error);
    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings), message: 'Permintaan dihapus & stok kantong dikembalikan.' } as unknown as T;
  }

  if (rawPath === '/api/bdrs/restocks' && method === 'POST') {
    const todayIso = getTodayIsoLocal();
    const golDarah = String(body.golDarah || 'O').toUpperCase() as BloodGroup;
    const rhesus = String(body.rhesus || 'Positif (+)') as RhesusType;
    if (!BLOOD_GROUPS.includes(golDarah) || !RHESUS_OPTIONS.includes(rhesus)) {
      throw new Error('Golongan darah atau rhesus tidak valid.');
    }
    const komponen = String(body.komponen || 'PRC').trim().toUpperCase();
    const jumlahKantong = Math.max(1, Math.min(200, Math.floor(Number(body.jumlahKantong) || 1)));
    const tglRestok = normalizeIsoDate(String(body.tglRestok || todayIso)) || todayIso;
    const tglSadap = normalizeIsoDate(String(body.tglSadap || todayIso)) || todayIso;
    const tglKadaluarsa = normalizeIsoDate(String(body.tglKadaluarsa || ''));
    if (!tglKadaluarsa) throw new Error('Tanggal kadaluarsa wajib diisi.');
    const namaUtd = String(body.namaUtd || '').trim() || 'UTD PMI Kabupaten Karawang';
    const volumeMl = Math.max(10, Math.min(1000, Math.floor(Number(body.volumeMl) || getComponentVolumeDefault(komponen))));

    const bagNos = generateBagNumbers(golDarah, komponen, jumlahKantong, tglRestok, String(body.daftarNoKantong || ''));
    const restockId = `RST-${Date.now().toString().slice(-6)}`;

    const { error: rErr } = await supabase.from('bdrs_restocks').insert({
      id: restockId,
      tgl_restok: tglRestok,
      nama_utd: namaUtd,
      no_berita_acara: String(body.noBeritaAcara || '-').trim() || '-',
      gol_darah: golDarah,
      rhesus,
      komponen,
      jumlah_kantong: bagNos.length,
      daftar_no_kantong: bagNos.join(', '),
      tgl_sadap: tglSadap,
      tgl_kadaluarsa: tglKadaluarsa,
      volume_ml: volumeMl,
      petugas_penerima: String(body.petugasPenerima || actorName).trim(),
      keterangan: String(body.keterangan || 'Droping UTD PMI').trim(),
      created_by: userId,
    });
    if (rErr) throw friendlyBdrsError(rErr);

    const bagRows = bagNos.map((noKantong, i) => ({
      id: `BAG-${Date.now().toString().slice(-6)}-${i + 1}`,
      no_kantong: noKantong,
      gol_darah: golDarah,
      rhesus,
      komponen,
      volume_ml: volumeMl,
      tgl_sadap: tglSadap,
      tgl_kadaluarsa: tglKadaluarsa,
      asal_utd: namaUtd,
      status_kantong: 'Tersedia',
      restock_id: restockId,
    }));
    const { error: bErr } = await supabase.from('bdrs_blood_bags').insert(bagRows);
    if (bErr) throw friendlyBdrsError(bErr);

    const bdrs = await fetchBdrsBundle();
    return {
      bdrs,
      lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings),
      message: `Restok berhasil! ${bagNos.length} kantong darah ditambahkan ke Stok FEFO.`,
    } as unknown as T;
  }

  if (rawPath === '/api/bdrs/bags' && method === 'POST') {
    const todayIso = getTodayIsoLocal();
    const noKantong = String(body.noKantong || '').trim().toUpperCase();
    if (!noKantong) throw new Error('Nomor kantong wajib diisi.');
    const golDarah = String(body.golDarah || 'O').toUpperCase() as BloodGroup;
    const rhesus = String(body.rhesus || 'Positif (+)') as RhesusType;
    const statusKantong = String(body.statusKantong || 'Tersedia') as BdrsBagStatus;
    if (!BLOOD_GROUPS.includes(golDarah) || !RHESUS_OPTIONS.includes(rhesus) || !BDRS_BAG_STATUSES.includes(statusKantong)) {
      throw new Error('Parameter kantong tidak valid.');
    }
    const komponen = String(body.komponen || 'PRC').trim().toUpperCase();
    const { error } = await supabase.from('bdrs_blood_bags').insert({
      id: `BAG-${Date.now().toString().slice(-6)}`,
      no_kantong: noKantong,
      gol_darah: golDarah,
      rhesus,
      komponen,
      volume_ml: Math.max(10, Math.min(1000, Math.floor(Number(body.volumeMl) || getComponentVolumeDefault(komponen)))),
      tgl_sadap: normalizeIsoDate(String(body.tglSadap || todayIso)) || todayIso,
      tgl_kadaluarsa: normalizeIsoDate(String(body.tglKadaluarsa || todayIso)) || todayIso,
      asal_utd: String(body.asalUtd || 'UTD PMI Kabupaten Karawang').trim(),
      status_kantong: statusKantong,
    });
    if (error) throw friendlyBdrsError(error);
    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) } as unknown as T;
  }

  const bagMatch = rawPath.match(/^\/api\/bdrs\/bags\/([^/]+)$/);
  if (bagMatch && method === 'PUT') {
    const id = decodeURIComponent(bagMatch[1]);
    const statusKantong = String(body.statusKantong || 'Tersedia') as BdrsBagStatus;
    if (!BDRS_BAG_STATUSES.includes(statusKantong)) throw new Error('Status kantong tidak valid.');
    const patch: Record<string, unknown> = {
      status_kantong: statusKantong,
      updated_at: new Date().toISOString(),
    };
    if (statusKantong === 'Tersedia') patch.request_id = null;
    if (body.tglKadaluarsa) patch.tgl_kadaluarsa = normalizeIsoDate(String(body.tglKadaluarsa));
    if (body.volumeMl) patch.volume_ml = Math.max(10, Math.min(1000, Math.floor(Number(body.volumeMl))));
    const { error } = await supabase.from('bdrs_blood_bags').update(patch).eq('id', id);
    if (error) throw friendlyBdrsError(error);
    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) } as unknown as T;
  }

  if (bagMatch && method === 'DELETE') {
    const id = decodeURIComponent(bagMatch[1]);
    const { error } = await supabase.from('bdrs_blood_bags').delete().eq('id', id);
    if (error) throw friendlyBdrsError(error);
    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings) } as unknown as T;
  }

  if (rawPath === '/api/bdrs/settings' && method === 'PUT') {
    const clampInt = (val: unknown, fb: number) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(0, Math.min(50000000, Math.round(n))) : fb;
    };
    const upserts = [
      { key: 'MIN_STOK_A', value: String(clampInt(body.minStokA, 8)), keterangan: 'Batas Minimum Stok Golongan Darah A (Kantong)' },
      { key: 'MIN_STOK_B', value: String(clampInt(body.minStokB, 8)), keterangan: 'Batas Minimum Stok Golongan Darah B (Kantong)' },
      { key: 'MIN_STOK_AB', value: String(clampInt(body.minStokAb, 5)), keterangan: 'Batas Minimum Stok Golongan Darah AB (Kantong)' },
      { key: 'MIN_STOK_O', value: String(clampInt(body.minStokO, 12)), keterangan: 'Batas Minimum Stok Golongan Darah O (Kantong)' },
      { key: 'HARGA_KANTONG_DEFAULT', value: String(clampInt(body.hargaPmiDefault, 490000)), keterangan: 'Harga Satuan Default Pengeluaran PMI (Rp)' },
      { key: 'TARIF_PENDAPATAN_DEFAULT', value: String(clampInt(body.tarifRsDefault, 0)), keterangan: 'Tarif Satuan Default Pendapatan RS (Rp)' },
    ];
    const { error } = await supabase.from('bdrs_settings').upsert(upserts);
    if (error) throw friendlyBdrsError(error);

    if (Array.isArray(body.components)) {
      for (const patch of body.components as Partial<BdrsComponentItem>[]) {
        if (!patch.id) continue;
        const { error: cErr } = await supabase
          .from('bdrs_components')
          .update({
            harga_pengeluaran_pmi: clampInt(patch.hargaPengeluaranPmi, 490000),
            tarif_pendapatan_rs: clampInt(patch.tarifPendapatanRs, 0),
            updated_at: new Date().toISOString(),
          })
          .eq('id', patch.id);
        if (cErr) throw friendlyBdrsError(cErr);
      }
    }
    const bdrs = await fetchBdrsBundle();
    return { bdrs, lowStockAlerts: computeLowStockAlerts(bdrs.bags, bdrs.settings), message: 'Pengaturan stok minimum & harga BDRS disimpan.' } as unknown as T;
  }

  if (rawPath === '/api/bdrs/utd' && method === 'POST') {
    const nama = String(body.nama || '').trim();
    if (!nama) throw new Error('Nama UTD PMI wajib diisi.');
    const id = String(body.id || '').trim() || `UTD-${Date.now().toString().slice(-4)}`;
    const { error } = await supabase.from('bdrs_utd_sources').upsert({
      id,
      kode: String(body.kode || `UTD-${Date.now().toString().slice(-3)}`).trim().toUpperCase(),
      nama,
      kota: String(body.kota || '').trim(),
      alamat: String(body.alamat || '').trim(),
      telepon: String(body.telepon || '').trim(),
      pic: String(body.pic || '').trim(),
      status_aktif: true,
      updated_at: new Date().toISOString(),
    });
    if (error) throw friendlyBdrsError(error);
    const bdrs = await fetchBdrsBundle();
    return { bdrs, message: 'Data UTD PMI berhasil disimpan.' } as unknown as T;
  }

  throw new Error(`Endpoint ${method} ${rawPath} tidak didukung pada mode Supabase.`);
}
