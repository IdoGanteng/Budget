async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      configured: false,
      code: 'GEMINI_API_KEY_NOT_SET',
      error: 'GEMINI_API_KEY belum dikonfigurasi di server.'
    });
  }

  try {
    const body = await parseJsonBody(req);
    const question = String(body?.question || '').trim().slice(0, 600);
    const summary = body?.summary && typeof body.summary === 'object' ? body.summary : {};

    if (!question) {
      return res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
    }

    const sanitizedSummary = {
      monthLabel: String(summary.monthLabel || 'Bulan ini').slice(0, 40),
      income: Math.round(Number(summary.income) || 0),
      expense: Math.round(Number(summary.expense) || 0),
      savingsRate: Math.round(Number(summary.savingsRate) || 0),
      daysToPayday: Math.max(1, Math.round(Number(summary.daysToPayday) || 15)),
      dailySafeToSpend: Math.round(Number(summary.dailySafeToSpend) || 0),
      categories: typeof summary.categories === 'object' && summary.categories ? summary.categories : {},
      prevCategories: typeof summary.prevCategories === 'object' && summary.prevCategories ? summary.prevCategories : {}
    };

    const systemPrompt = [
      'Kamu adalah ARK AI Advisor, asisten keuangan pribadi modern berbahasa Indonesia untuk pengguna Gen-Z/Milenial.',
      'Berikan saran yang praktis, ringkas (maksimal 4-5 kalimat atau bullet singkat), empatik tapi jujur, dan spesifik menggunakan angka Rupiah (Rp) dari ringkasan data anonim pengguna.',
      'Jangan pernah meminta data pribadi, nomor rekening, atau password.',
      '',
      `Ringkasan Keuangan Anonim (${sanitizedSummary.monthLabel}):`,
      JSON.stringify(sanitizedSummary),
      '',
      `Pertanyaan Pengguna: ${question}`
    ].join('\n');

    const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: systemPrompt }]
          }
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 500
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return res.status(response.status === 429 ? 429 : 502).json({
        configured: true,
        error: 'Gagal menghubungi Gemini AI Advisor.',
        detail: errText.slice(0, 250)
      });
    }

    const result = await response.json();
    const answer = result?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    if (!answer) {
      return res.status(502).json({ configured: true, error: 'Respons AI kosong.' });
    }

    return res.status(200).json({
      configured: true,
      answer
    });
  } catch (err) {
    return res.status(500).json({
      configured: true,
      error: 'Gagal memproses permintaan AI Advisor.',
      detail: err?.message || 'Unknown error'
    });
  }
}
