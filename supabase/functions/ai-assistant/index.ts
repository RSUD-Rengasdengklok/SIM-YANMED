import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ORIGINS = [
  'https://rsud-rengasdengklok.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

const ALLOWED_MEDIA_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);

const VALID_FIELD_KEYS = new Set([
  'ignore', 'noRm', 'namaPasien', 'tanggalMasuk', 'tanggalLahir', 'usiaThn',
  'jenisKelamin', 'asalPasien', 'jenisJaminan', 'dpjp', 'petugas', 'modalitas',
  'jenisPemeriksaan', 'prioritas', 'sif', 'waktuDaftar', 'waktuFotoSelesai',
  'waktuEkspertise', 'statusFilm', 'ukuranFilm', 'jmlFilmTerpakai',
  'jmlFilmDitolak', 'alasanReject', 'jumlahEkspose', 'dosisMgy',
  'catatanKlinis', 'nilaiTambahan',
]);

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin)) return true;
  return false;
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResp(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

async function callGeminiJson(
  systemInstruction: string,
  promptText: string,
  inlineMedia?: { mimeType: string; data: string }
): Promise<Record<string, unknown>> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada Supabase Edge Function Secrets.');
  }
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts: Array<Record<string, unknown>> = [];
  if (inlineMedia) {
    parts.push({
      inline_data: {
        mime_type: inlineMedia.mimeType,
        data: inlineMedia.data,
      },
    });
  }
  parts.push({ text: promptText });

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API gagal (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error('Model AI tidak mengembalikan output JSON.');
  return JSON.parse(raw) as Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req) });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResp(req, { error: 'Sesi Supabase Auth diperlukan.' }, 401);
    }

    const client = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await client.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResp(req, { error: 'Token sesi tidak valid atau sudah berakhir.' }, 401);
    }

    const body = await req.json();
    const action = String(body?.action || '');

    if (action === 'extract-record') {
      const noteText = String(body?.noteText || '').trim();
      const unitCode = String(body?.unitCode || 'RAD');
      const catalogNames = Array.isArray(body?.catalogNames) ? body.catalogNames.slice(0, 160).join('; ') : '';
      const doctors = Array.isArray(body?.doctors) ? body.doctors.join('; ') : '';
      if (noteText.length < 6) {
        return jsonResp(req, { error: 'Tempelkan teks catatan medis minimal 6 karakter.' }, 400);
      }

      const parsed = await callGeminiJson(
        'Anda adalah asisten ekstraksi data klinis RSUD Rengasdengklok. Ekstrak informasi pasien & layanan dari teks Bahasa Indonesia ke objek JSON dengan kunci: noRm, namaPasien, tanggalLahir (YYYY-MM-DD), jenisKelamin (Laki-laki/Perempuan), asalPasien, jenisJaminan, dpjp, jenisPemeriksaan, modalitas, prioritas (Normal/Cito/Kritis), catatanKlinis, confidenceNote. Jangan mengarang No. RM jika tidak ada di teks.',
        `Unit Tujuan: ${unitCode}\nKatalog Tindakan Valid: ${catalogNames}\nDokter DPJP Valid: ${doctors}\n\nTeks Catatan:\n"""\n${noteText}\n"""`
      );

      return jsonResp(req, { extracted: { unitCode, ...parsed } });
    }

    if (action === 'map-simrs-columns') {
      const headers = Array.isArray(body?.headers)
        ? body.headers.map((h: unknown) => String(h || '').trim()).filter(Boolean).slice(0, 80)
        : [];
      const sampleRows = Array.isArray(body?.sampleRows) ? body.sampleRows.slice(0, 4) : [];
      const unitCode = String(body?.unitCode || 'RAD');
      if (headers.length === 0) {
        return jsonResp(req, { error: 'Daftar kolom Excel/CSV tidak boleh kosong.' }, 400);
      }

      const parsed = await callGeminiJson(
        `Anda adalah asisten pemetaan kolom ekspor SIMRS RSUD Rengasdengklok. Kembalikan JSON {"mappings": [{"sourceColumn": string, "targetField": string, "confidence": "high"|"medium"|"low"}], "note": string}. targetField HANYA boleh salah satu dari: ${Array.from(VALID_FIELD_KEYS).join(', ')}.`,
        `Unit Tujuan: ${unitCode}\nKolom Sumber: ${JSON.stringify(headers)}\nSampel Baris: ${JSON.stringify(sampleRows)}`
      );

      const rawMappings = Array.isArray(parsed.mappings) ? parsed.mappings : [];
      const mappings = headers.map((col: string) => {
        const found = rawMappings.find((m: Record<string, unknown>) => String(m?.sourceColumn || '') === col) as Record<string, unknown> | undefined;
        const tf = String(found?.targetField || 'ignore');
        return {
          sourceColumn: col,
          targetField: VALID_FIELD_KEYS.has(tf) ? tf : 'ignore',
          confidence: found?.confidence === 'high' || found?.confidence === 'medium' ? found.confidence : 'low',
        };
      });

      return jsonResp(req, {
        mappings,
        usedAi: true,
        note: String(parsed.note || 'Pemetaan kolom otomatis selesai.'),
      });
    }

    if (action === 'parse-simrs-batch') {
      const unitCode = String(body?.unitCode || 'RAD');
      const textContent = String(body?.textContent || '').trim();
      const mediaBase64 = typeof body?.mediaBase64 === 'string' ? body.mediaBase64.trim() : '';
      const mediaMimeType = typeof body?.mediaMimeType === 'string' ? body.mediaMimeType.trim().toLowerCase() : '';
      const catalogNames = Array.isArray(body?.catalogNames) ? body.catalogNames.slice(0, 140).join('; ') : '';
      const doctors = Array.isArray(body?.doctors) ? body.doctors.slice(0, 60).join('; ') : '';
      const locations = Array.isArray(body?.locations) ? body.locations.slice(0, 140).join('; ') : '';

      if (!textContent && !mediaBase64) {
        return jsonResp(req, { error: 'Berikan teks salin-tempel atau file foto/PDF SIMRS untuk dibaca AI.' }, 400);
      }

      let inlineMedia: { mimeType: string; data: string } | undefined;
      if (mediaBase64) {
        if (!ALLOWED_MEDIA_MIMES.has(mediaMimeType)) {
          return jsonResp(req, { error: 'Format file tidak didukung. Gunakan PNG, JPG, WEBP, atau PDF.' }, 400);
        }
        const approxBytes = Math.ceil((mediaBase64.length * 3) / 4);
        if (approxBytes > 10 * 1024 * 1024) {
          return jsonResp(req, { error: 'Ukuran file melebihi batas maksimal 10 MB.' }, 400);
        }
        inlineMedia = {
          mimeType: mediaMimeType === 'image/jpg' ? 'image/jpeg' : mediaMimeType,
          data: mediaBase64,
        };
      }

      const parsed = await callGeminiJson(
        'Anda adalah asisten pembaca tabel & dokumen SIMRS RSUD Rengasdengklok. Ekstrak SEMUA baris transaksi/kunjungan pasien (abaikan kop surat, header tabel, dan total). Kembalikan JSON {"summaryNote": string, "rows": [{"noRm": string, "namaPasien": string, "tanggalMasuk": "YYYY-MM-DD", "tanggalLahir": "YYYY-MM-DD", "usiaThn": string, "jenisKelamin": "Laki-laki"|"Perempuan", "asalPasien": string, "jenisJaminan": string, "dpjp": string, "petugas": string, "modalitas": string, "jenisPemeriksaan": string, "prioritas": "Normal"|"Cito"|"Kritis", "sif": "SIF 1"|"SIF 2"|"SIF 3", "waktuDaftar": "HH:MM", "waktuFotoSelesai": "HH:MM", "waktuEkspertise": "HH:MM", "statusFilm": string, "ukuranFilm": string, "jmlFilmTerpakai": number, "jmlFilmDitolak": number, "alasanReject": string, "jumlahEkspose": number, "dosisMgy": number, "catatanKlinis": string, "nilaiTambahan": string}]}. Pertahankan setiap digit No. RM secara akurat.',
        `Unit Tujuan: ${unitCode}\nKatalog Tindakan Valid: ${catalogNames}\nDokter DPJP Valid: ${doctors}\nModalitas/Kamar Valid: ${locations}${textContent ? `\n\nData Teks SIMRS:\n"""\n${textContent.slice(0, 45000)}\n"""` : ''}`,
        inlineMedia
      );

      return jsonResp(req, {
        rows: Array.isArray(parsed.rows) ? parsed.rows : [],
        summaryNote: String(parsed.summaryNote || 'Ekstraksi dokumen SIMRS selesai.'),
      });
    }

    if (action === 'executive-summary') {
      const analyticsPayload = body?.payload || {};
      const parsed = await callGeminiJson(
        'Anda adalah Analis Mutu RSUD Rengasdengklok. Kembalikan JSON {"points": [string, ...]} berisi 4 hingga 5 butir analisis mutu & rekomendasi tindak lanjut dalam Bahasa Indonesia formal ringkas berdasarkan angka agregat yang diberikan.',
        JSON.stringify(analyticsPayload)
      );
      const points = Array.isArray(parsed.points) ? parsed.points : [];
      return jsonResp(req, { points, generatedAt: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) });
    }

    if (action === 'detect-anomalies') {
      const analyticsPayload = body?.payload || {};
      const parsed = await callGeminiJson(
        'Anda adalah sistem deteksi dini SLA & bottleneck RSUD Rengasdengklok. Kembalikan JSON {"summary": string, "anomalies": [{"unitCode": string, "severity": "critical"|"warning"|"info", "title": string, "detail": string, "recommendation": string}]} berisi hingga 4 anomali terpenting dari data agregat 15 unit.',
        JSON.stringify(analyticsPayload)
      );
      return jsonResp(req, {
        summary: parsed.summary || 'Analisis SLA selesai.',
        anomalies: Array.isArray(parsed.anomalies) ? parsed.anomalies : [],
        generatedAt: new Date().toISOString(),
      });
    }

    return jsonResp(req, { error: `Action AI "${action}" tidak dikenali.` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses permintaan AI.';
    return jsonResp(req, { error: message }, 502);
  }
});
