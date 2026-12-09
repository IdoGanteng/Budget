const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_CATEGORIES = new Set([
  'makan',
  'transport',
  'belanja',
  'tagihan',
  'hiburan',
  'kesehatan',
  'lainnya'
]);

const MAX_BASE64_CHARS = 6_000_000; // ~4.5 MB raw image ceiling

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

function toSafeInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

function sanitizeCategory(cat) {
  const normalized = String(cat || '').toLowerCase().trim();
  if (VALID_CATEGORIES.has(normalized)) return normalized;
  if (normalized.includes('makan') || normalized.includes('food') || normalized.includes('minum') || normalized.includes('kopi')) return 'makan';
  if (normalized.includes('transport') || normalized.includes('bensin') || normalized.includes('parkir') || normalized.includes('ojek')) return 'transport';
  if (normalized.includes('tagih') || normalized.includes('listrik') || normalized.includes('internet') || normalized.includes('bill')) return 'tagihan';
  if (normalized.includes('hibur') || normalized.includes('game') || normalized.includes('film')) return 'hiburan';
  if (normalized.includes('sehat') || normalized.includes('obat') || normalized.includes('apotek') || normalized.includes('klinik')) return 'kesehatan';
  if (normalized.includes('belanj') || normalized.includes('shop') || normalized.includes('mart') || normalized.includes('retail')) return 'belanja';
  return 'lainnya';
}

function sanitizeReceiptPayload(raw) {
  const items = Array.isArray(raw?.items)
    ? raw.items
        .map((item) => {
          const qty = Math.max(1, Math.round(Number(item?.qty) || 1));
          const price = toSafeInt(item?.price);
          return {
            name: String(item?.name || 'Item Struk').trim().slice(0, 120),
            qty,
            price,
            suggested_category: sanitizeCategory(item?.suggested_category)
          };
        })
        .filter((item) => item.name.length > 0)
    : [];

  const taxOrService = toSafeInt(raw?.tax_or_service);
  const itemsSum = items.reduce((sum, it) => sum + it.price, 0);
  const parsedTotal = toSafeInt(raw?.total_amount);
  const totalAmount = parsedTotal > 0 ? parsedTotal : itemsSum + taxOrService;

  const dateStr = String(raw?.date || '').trim();
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : new Date().toISOString().split('T')[0];

  return {
    merchant_name: String(raw?.merchant_name || 'Merchant Struk').trim().slice(0, 100),
    date: validDate,
    items,
    tax_or_service: taxOrService,
    total_amount: totalAmount
  };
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
      error: 'GEMINI_API_KEY belum dikonfigurasi di server (.env / Vercel Environment Variables).'
    });
  }

  try {
    const body = await parseJsonBody(req);
    const rawBase64 = String(body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
    const mimeType = String(body?.mimeType || 'image/jpeg').toLowerCase().trim();

    if (!rawBase64) {
      return res.status(400).json({ error: 'Gambar struk tidak ditemukan.' });
    }
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return res.status(400).json({ error: 'Format gambar harus JPEG, PNG, atau WebP.' });
    }
    if (rawBase64.length > MAX_BASE64_CHARS) {
      return res.status(413).json({ error: 'Ukuran gambar terlalu besar (maksimal ~4MB).' });
    }

    const prompt = [
      'Kamu adalah parser struk belanja Indonesia yang sangat akurat.',
      'Ekstrak data dari foto struk belanja ini ke dalam JSON valid dengan struktur persis berikut:',
      '{',
      '  "merchant_name": "Nama toko/restoran",',
      '  "date": "YYYY-MM-DD",',
      '  "items": [',
      '    { "name": "Nama item", "qty": 1, "price": 15000, "suggested_category": "makan" }',
      '  ],',
      '  "tax_or_service": 0,',
      '  "total_amount": 15000',
      '}',
      'Aturan penting:',
      '1. Semua angka (price, tax_or_service, total_amount) WAJIB berupa bilangan bulat Rupiah (IDR) tanpa titik/koma desimal.',
      '2. Untuk "price" per item, berikan subtotal item tersebut (qty * harga satuan setelah diskon item jika ada).',
      '3. "suggested_category" WAJIB salah satu dari: "makan", "transport", "belanja", "tagihan", "hiburan", "kesehatan", "lainnya".',
      '4. Jika tanggal tidak terbaca jelas, gunakan tanggal hari ini dalam format YYYY-MM-DD.',
      '5. Balas HANYA JSON valid tanpa markdown atau teks tambahan.'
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
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: rawBase64
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return res.status(response.status === 429 ? 429 : 502).json({
        configured: true,
        error: 'Gagal memproses gambar melalui Gemini API.',
        detail: errText.slice(0, 300)
      });
    }

    const result = await response.json();
    const candidateText = result?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!candidateText) {
      return res.status(502).json({ configured: true, error: 'Respons Gemini kosong.' });
    }

    const cleanedJson = candidateText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedJson);
    const receipt = sanitizeReceiptPayload(parsed);

    return res.status(200).json({
      configured: true,
      receipt
    });
  } catch (err) {
    return res.status(500).json({
      configured: true,
      error: 'Terjadi kesalahan saat membaca struk.',
      detail: err?.message || 'Unknown error'
    });
  }
}
