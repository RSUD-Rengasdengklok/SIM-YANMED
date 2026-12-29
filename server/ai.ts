import { GoogleGenAI } from '@google/genai';
import {
  AiAnomalyResult,
  AiExtractedRecord,
  AnalyticsSummary,
  ExamMasterItem,
  SimrsColumnMappingItem,
  SimrsImportFieldKey,
  UnitCode,
} from '../src/shared/types.ts';
import { ASAL_PASIEN_DEFAULT, JAMINAN_DEFAULT, UNIT_MAP } from '../src/shared/unitsData.ts';
import {
  inferSimrsColumnMappingLocal,
  SIMRS_TARGET_FIELDS,
  VALID_SIMRS_FIELD_KEYS,
} from '../src/shared/simrsImport.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada Secrets / Environment server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function extractRecordFromNote(
  noteText: string,
  unitCode: UnitCode,
  unitExams: ExamMasterItem[],
  doctors: string[]
): Promise<AiExtractedRecord> {
  const ai = getAiClient();
  const unit = UNIT_MAP[unitCode];
  const catalogNames = unitExams.map((e) => `${e.nama} [${e.modalitas}]`).slice(0, 160).join('; ');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'Anda adalah asisten ekstraksi data klinis RSUD Rengasdengklok. Ekstrak informasi pasien & permintaan layanan dari teks catatan bebas Bahasa Indonesia ke format JSON sesuai skema. Cocokkan jenisPemeriksaan dan modalitas sedekat mungkin dengan daftar katalog unit yang diberikan. Jangan mengarang angka RM jika tidak ada di teks.',
    input: `Unit Tujuan: ${unit.name} (${unitCode})
Daftar Tindakan/Pemeriksaan Valid: ${catalogNames}
Daftar Dokter DPJP Valid: ${doctors.join('; ')}
Asal Pasien Valid: ${ASAL_PASIEN_DEFAULT.join(', ')}
Jaminan Valid: ${JAMINAN_DEFAULT.join(', ')}

Teks Catatan / Rujukan Pasien:
"""
${noteText}
"""`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          noRm: { type: 'string', description: 'Nomor Rekam Medis jika disebut' },
          namaPasien: { type: 'string', description: 'Nama pasien' },
          tanggalLahir: { type: 'string', description: 'Tanggal lahir format YYYY-MM-DD jika disebut atau diperkirakan dari usia' },
          jenisKelamin: { type: 'string', enum: ['Laki-laki', 'Perempuan'] },
          asalPasien: { type: 'string', description: 'Salah satu asal pasien valid' },
          jenisJaminan: { type: 'string', description: 'Salah satu jaminan valid' },
          dpjp: { type: 'string', description: 'Nama DPJP paling sesuai dari daftar valid' },
          jenisPemeriksaan: { type: 'string', description: 'Nama pemeriksaan paling cocok dari katalog' },
          modalitas: { type: 'string', description: 'Modalitas atau ruangan paling cocok dari katalog' },
          prioritas: { type: 'string', enum: ['Normal', 'Cito', 'Kritis'] },
          catatanKlinis: { type: 'string', description: 'Ringkasan indikasi klinis atau instruksi singkat' },
          confidenceNote: { type: 'string', description: 'Catatan singkat Bahasa Indonesia mengenai field yang diekstrak atau perlu diverifikasi petugas' },
        },
        required: ['jenisPemeriksaan', 'prioritas', 'catatanKlinis', 'confidenceNote'],
      },
    },
    generation_config: { thinking_level: 'low' },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Model AI tidak mengembalikan data ekstraksi.');
  const parsed = JSON.parse(raw) as Partial<AiExtractedRecord>;
  return {
    unitCode,
    ...parsed,
  };
}

export async function generateExecutiveSummary(
  analytics: AnalyticsSummary,
  periodLabel: string
): Promise<string[]> {
  const ai = getAiClient();
  const scopeLabel =
    analytics.unitScope === 'ALL'
      ? 'Seluruh 14 Unit Pelayanan Medis & Penunjang Medis'
      : UNIT_MAP[analytics.unitScope]?.name || analytics.unitScope;

  // Send strictly aggregated, anonymized operational metrics (UU PDP compliant)
  const payload = {
    scope: scopeLabel,
    periode: periodLabel,
    kpi: analytics.kpi,
    perbandinganUnit: analytics.byUnit.map((u) => ({
      unit: u.shortName,
      kategori: u.category,
      total: u.total,
      antreanAktif: u.pending,
      capaianSlaPersen: u.capaianSla,
      targetPersen: u.targetPercent,
      rataMenit: u.avgMinutes,
      kasusKritis: u.kritis,
      status: u.status,
    })),
    topTindakan: analytics.top10Exams,
    alasanReject: analytics.byAlasanReject,
    distribusiShift: analytics.byShift,
  };

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'Anda adalah Analis Mutu & Manajemen Rumah Sakit di RSUD Rengasdengklok. Tulis 4 hingga 5 poin narasi analisis eksekutif dan rekomendasi tindak lanjut yang tajam, faktual, dan langsung dapat digunakan pada laporan PDF/PPTX rapat direksi. Gunakan Bahasa Indonesia formal ringkas. Hanya gunakan angka yang tersedia pada data agregat.',
    input: JSON.stringify(payload),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          points: {
            type: 'array',
            items: { type: 'string' },
            description: '4 sampai 5 butir analisis mutu & rekomendasi operasional',
          },
        },
        required: ['points'],
      },
    },
    generation_config: { thinking_level: 'low' },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Model AI tidak mengembalikan ringkasan eksekutif.');
  const parsed = JSON.parse(raw) as { points?: string[] };
  if (!Array.isArray(parsed.points) || parsed.points.length === 0) {
    throw new Error('Format narasi AI tidak sesuai.');
  }
  return parsed.points;
}

export async function detectSlaAnomalies(
  analytics: AnalyticsSummary,
  pendingReferralsCount: number,
  criticalReferralsCount: number
): Promise<AiAnomalyResult> {
  const ai = getAiClient();
  const payload = {
    kpi: analytics.kpi,
    pendingReferralsCount,
    criticalReferralsCount,
    units: analytics.byUnit,
    rejectReasons: analytics.byAlasanReject,
    shifts: analytics.byShift,
  };

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'Anda adalah sistem deteksi dini SLA & bottleneck operasional RSUD Rengasdengklok. Identifikasi hingga 4 anomali paling penting dari data agregat 14 unit (misal unit dengan capaian SLA di bawah target, antrean panjang, kasus kritis belum ditangani, atau angka reject film tinggi). Gunakan kode unit valid (RAD, LAB, FAR, GIZ, REH, BDR, CSSD, PJZ, IGD, RJ, RI, ICU, IBS, VK, atau ALL).',
    input: JSON.stringify(payload),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Ringkasan 1-2 kalimat kondisi operasional saat ini' },
          anomalies: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                unitCode: { type: 'string' },
                severity: { type: 'string', enum: ['critical', 'warning', 'info'] },
                title: { type: 'string' },
                detail: { type: 'string' },
                recommendation: { type: 'string' },
              },
              required: ['unitCode', 'severity', 'title', 'detail', 'recommendation'],
            },
          },
        },
        required: ['summary', 'anomalies'],
      },
    },
    generation_config: { thinking_level: 'low' },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Model AI tidak mengembalikan hasil deteksi anomali.');
  const parsed = JSON.parse(raw) as Omit<AiAnomalyResult, 'generatedAt'>;
  return {
    summary: parsed.summary || 'Analisis SLA selesai.',
    anomalies: Array.isArray(parsed.anomalies) ? parsed.anomalies : [],
    generatedAt: new Date().toISOString(),
  };
}


export async function mapSimrsColumnsWithAi(
  headers: string[],
  sampleRows: Record<string, unknown>[],
  unitCode: UnitCode
): Promise<{ mappings: SimrsColumnMappingItem[]; usedAi: boolean; note: string }> {
  const unit = UNIT_MAP[unitCode];
  const ai = getAiClient();
  const fieldEnum = SIMRS_TARGET_FIELDS.map((f) => f.key);
  const compactSamples = sampleRows.slice(0, 4).map((row) => {
    const o: Record<string, string> = {};
    for (const h of headers) {
      o[h] = String(row[h] ?? '').trim().slice(0, 50);
    }
    return o;
  });

  const fieldDescriptions = SIMRS_TARGET_FIELDS.map((f) => `${f.key}: ${f.label}`).join('; ');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'Anda adalah asisten pemetaan kolom ekspor SIMRS RSUD Rengasdengklok (Bahasa Indonesia). Untuk setiap nama kolom sumber Excel/CSV, pilih satu targetField paling tepat dari daftar field valid (atau "ignore" bila tidak relevan seperti No Urut/Tarif/Subtotal). Hindari memetakan dua kolom berbeda ke targetField yang sama kecuali benar-benar relevan.',
    input: `Unit Tujuan: ${unit.name} (${unitCode})
Daftar Field Valid: ${fieldDescriptions}
Kolom Sumber: ${JSON.stringify(headers)}
Contoh Baris (maks 4 baris): ${JSON.stringify(compactSamples)}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          mappings: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                sourceColumn: { type: 'string' },
                targetField: { type: 'string', enum: fieldEnum },
                confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
              },
              required: ['sourceColumn', 'targetField', 'confidence'],
            },
          },
          note: { type: 'string', description: 'Catatan singkat Bahasa Indonesia mengenai hasil pemetaan kolom' },
        },
        required: ['mappings', 'note'],
      },
    },
    generation_config: { thinking_level: 'low' },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Model AI tidak mengembalikan pemetaan kolom.');
  const parsed = JSON.parse(raw) as {
    mappings?: Array<{ sourceColumn?: string; targetField?: string; confidence?: string }>;
    note?: string;
  };

  const localFallback = inferSimrsColumnMappingLocal(headers, sampleRows[0]);
  const aiMap = new Map<string, { targetField: SimrsImportFieldKey; confidence: 'high' | 'medium' | 'low' }>();
  for (const item of parsed.mappings || []) {
    const col = String(item.sourceColumn || '');
    const tf = String(item.targetField || 'ignore') as SimrsImportFieldKey;
    const conf =
      item.confidence === 'high' || item.confidence === 'medium' ? item.confidence : 'low';
    if (col && VALID_SIMRS_FIELD_KEYS.has(tf)) {
      aiMap.set(col, { targetField: tf, confidence: conf });
    }
  }

  const mappings: SimrsColumnMappingItem[] = headers.map((h, i) => {
    const hit = aiMap.get(h);
    return {
      sourceColumn: h,
      targetField: hit ? hit.targetField : localFallback[i]?.targetField || 'ignore',
      confidence: hit ? hit.confidence : localFallback[i]?.confidence || 'low',
      sampleValue: sampleRows[0] ? String(sampleRows[0][h] ?? '').trim().slice(0, 60) : '',
    };
  });

  return {
    mappings,
    usedAi: true,
    note: parsed.note || 'Kolom Excel/CSV berhasil dipetakan secara otomatis.',
  };
}

export interface ParseSimrsBatchParams {
  unitCode: UnitCode;
  textContent?: string;
  mediaBase64?: string;
  mediaMimeType?: string;
  catalogNames: string[];
  doctors: string[];
  locations: string[];
}

export async function parseSimrsBatchWithAi(
  params: ParseSimrsBatchParams
): Promise<{ rows: Record<string, unknown>[]; summaryNote: string }> {
  const ai = getAiClient();
  const unit = UNIT_MAP[params.unitCode];
  const catalogList = params.catalogNames.slice(0, 140).join('; ');
  const doctorList = params.doctors.slice(0, 60).join('; ');
  const locationList = params.locations.slice(0, 140).join('; ');

  const promptText = `Unit Tujuan: ${unit.name} (${params.unitCode})
Katalog Tindakan/Pemeriksaan Valid: ${catalogList || '(sesuai input)'}
Daftar Dokter DPJP Valid: ${doctorList || '(sesuai input)'}
Daftar Modalitas / Kamar / Bed Valid: ${locationList || '(sesuai input)'}
Asal Pasien Valid: ${ASAL_PASIEN_DEFAULT.join(', ')}
Jaminan Valid: ${JAMINAN_DEFAULT.join(', ')}

Tugas: Ekstrak SEMUA baris transaksi/kunjungan pasien dari input SIMRS (abaikan judul dokumen, kop surat, header kolom, subtotal, dan baris total). Kembalikan tanggal format YYYY-MM-DD dan jam format HH:MM (24 jam). Jangan mengarang No. RM jika tidak tertera — kosongkan string "".${
    params.textContent ? `\n\nData Teks Salin-Tempel SIMRS:\n"""\n${params.textContent.slice(0, 45000)}\n"""` : ''
  }`;

  const inputPayload = params.mediaBase64 && params.mediaMimeType
    ? [
        {
          type: params.mediaMimeType === 'application/pdf' ? ('document' as const) : ('image' as const),
          mime_type: params.mediaMimeType,
          data: params.mediaBase64,
        },
        {
          type: 'text' as const,
          text: promptText,
        },
      ]
    : promptText;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'Anda adalah asisten pembaca dokumen & tabel SIMRS RSUD Rengasdengklok. Ekstrak seluruh baris kunjungan/tindakan pasien ke dalam array JSON terstruktur sesuai skema. Cocokkan nama dokter, ruangan/bed, dan jenis pemeriksaan sedekat mungkin dengan master data yang diberikan. Pertahankan setiap digit No. RM secara akurat.',
    input: inputPayload,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summaryNote: { type: 'string', description: 'Ringkasan singkat jumlah baris yang terbaca atau catatan ketidakjelasan dokumen' },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                noRm: { type: 'string' },
                namaPasien: { type: 'string' },
                tanggalMasuk: { type: 'string', description: 'YYYY-MM-DD' },
                tanggalLahir: { type: 'string', description: 'YYYY-MM-DD jika ada' },
                usiaThn: { type: 'string', description: 'Angka usia jika tanggal lahir tidak ada' },
                jenisKelamin: { type: 'string', enum: ['Laki-laki', 'Perempuan'] },
                asalPasien: { type: 'string' },
                jenisJaminan: { type: 'string' },
                dpjp: { type: 'string' },
                petugas: { type: 'string' },
                modalitas: { type: 'string' },
                jenisPemeriksaan: { type: 'string' },
                prioritas: { type: 'string', enum: ['Normal', 'Cito', 'Kritis'] },
                sif: { type: 'string', enum: ['SIF 1', 'SIF 2', 'SIF 3'] },
                waktuDaftar: { type: 'string', description: 'HH:MM' },
                waktuFotoSelesai: { type: 'string', description: 'HH:MM' },
                waktuEkspertise: { type: 'string', description: 'HH:MM' },
                statusFilm: { type: 'string' },
                ukuranFilm: { type: 'string' },
                jmlFilmTerpakai: { type: 'number' },
                jmlFilmDitolak: { type: 'number' },
                alasanReject: { type: 'string' },
                jumlahEkspose: { type: 'number' },
                dosisMgy: { type: 'number' },
                catatanKlinis: { type: 'string' },
                nilaiTambahan: { type: 'string' },
              },
              required: ['noRm', 'namaPasien', 'jenisPemeriksaan'],
            },
          },
        },
        required: ['rows', 'summaryNote'],
      },
    },
    generation_config: { thinking_level: 'low' },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new Error('Model AI tidak mengembalikan baris data dari dokumen SIMRS.');
  const parsed = JSON.parse(raw) as { rows?: Record<string, unknown>[]; summaryNote?: string };
  return {
    rows: Array.isArray(parsed.rows) ? parsed.rows : [],
    summaryNote: parsed.summaryNote || 'Ekstraksi data SIMRS selesai.',
  };
}

