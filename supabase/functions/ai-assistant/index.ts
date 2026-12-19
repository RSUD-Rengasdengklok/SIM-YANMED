import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ORIGINS = [
  'https://rsud-rengasdengklok.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function jsonResp(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

async function callGeminiJson(systemInstruction: string, promptText: string): Promise<Record<string, unknown>> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada Supabase Edge Function Secrets.');
  }
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: promptText }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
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
