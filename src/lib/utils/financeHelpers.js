/**
 * Shared financial utilities: safe Rupiah integer math, inline calculator parser,
 * payday cycle countdown, financial health scoring, CSV bank parser,
 * image compression, and local AI analytics / roasting engine.
 */

const INDO_MONTHS_SHORT = [
    '', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

/**
 * Coerce any numeric input into a safe rounded integer (zero floating-point drift).
 */
export function toSafeInt(value, allowNegative = false) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    const rounded = Math.round(num);
    return allowNegative ? rounded : Math.max(0, rounded);
}

/**
 * Format Rupiah using Indonesian locale and tabular-safe output.
 * Returns 'Rp ••••••' when privacy masking is active.
 */
export function formatRpSafe(angka, isMasked = false) {
    if (isMasked) return 'Rp ••••••';
    const num = toSafeInt(angka, true);
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(num);
}

/**
 * Strip potential HTML/XSS payloads from user-entered notes, descriptions, or tags.
 */
export function sanitizeText(input, maxLength = 240) {
    if (input === null || input === undefined) return '';
    return String(input)
        .replace(/[<>]/g, '')
        .replace(/javascript:/gi, '')
        .trim()
        .slice(0, maxLength);
}

/**
 * Parse tags string/array into clean unique lowercase tags without leading '#'.
 */
export function normalizeTags(tagsInput) {
    const rawList = Array.isArray(tagsInput)
        ? tagsInput
        : String(tagsInput || '')
              .split(/[\s,]+/)
              .filter(Boolean);
    const seen = new Set();
    const cleaned = [];
    for (const raw of rawList) {
        const tag = sanitizeText(String(raw).replace(/^#+/, '').toLowerCase(), 24).replace(/[^a-z0-9_-]/g, '');
        if (tag && !seen.has(tag)) {
            seen.add(tag);
            cleaned.push(tag);
        }
        if (cleaned.length >= 8) break;
    }
    return cleaned;
}

/**
 * Safe recursive-descent math expression evaluator (NO eval / new Function).
 * Supports +, -, *, /, parentheses, and plain Indonesian formatted numbers (e.g. 15.000+12.500).
 */
export function evaluateAmountExpression(rawInput) {
    const input = String(rawInput || '').trim();
    if (!input) return { valid: false, value: 0, isExpression: false };

    const hasOperator = /[+\-*/()]/.test(input.replace(/^-/, ''));
    if (!hasOperator) {
        const digits = input.replace(/[^0-9]/g, '');
        const val = digits ? parseInt(digits, 10) : 0;
        return {
            valid: Number.isFinite(val) && val > 0,
            value: Number.isFinite(val) ? val : 0,
            isExpression: false
        };
    }

    // Normalize whitespace and Indonesian dot thousand separators when followed by 3 digits
    const normalized = input
        .replace(/\s+/g, '')
        .replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')
        .replace(/,/g, '.');

    if (!/^[0-9+\-*/().]+$/.test(normalized)) {
        return { valid: false, value: 0, isExpression: true };
    }

    // Tokenize
    const tokens = [];
    let i = 0;
    while (i < normalized.length) {
        const ch = normalized[i];
        if (/[0-9.]/.test(ch)) {
            let numStr = '';
            let dotCount = 0;
            while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
                if (normalized[i] === '.') dotCount++;
                if (dotCount > 1) return { valid: false, value: 0, isExpression: true };
                numStr += normalized[i];
                i++;
            }
            const parsed = parseFloat(numStr);
            if (!Number.isFinite(parsed)) return { valid: false, value: 0, isExpression: true };
            tokens.push({ type: 'num', value: parsed });
        } else if ('+-*/()'.includes(ch)) {
            tokens.push({ type: 'op', value: ch });
            i++;
        } else {
            return { valid: false, value: 0, isExpression: true };
        }
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr() {
        let left = parseTerm();
        while (peek() && (peek().value === '+' || peek().value === '-')) {
            const op = consume().value;
            const right = parseTerm();
            left = op === '+' ? left + right : left - right;
        }
        return left;
    }

    function parseTerm() {
        let left = parseFactor();
        while (peek() && (peek().value === '*' || peek().value === '/')) {
            const op = consume().value;
            const right = parseFactor();
            if (op === '/') {
                if (right === 0) throw new Error('Division by zero');
                left = left / right;
            } else {
                left = left * right;
            }
        }
        return left;
    }

    function parseFactor() {
        const t = peek();
        if (!t) throw new Error('Unexpected end');
        if (t.type === 'op' && (t.value === '+' || t.value === '-')) {
            consume();
            const v = parseFactor();
            return t.value === '-' ? -v : v;
        }
        if (t.type === 'op' && t.value === '(') {
            consume();
            const val = parseExpr();
            const close = consume();
            if (!close || close.value !== ')') throw new Error('Unmatched parenthesis');
            return val;
        }
        if (t.type === 'num') {
            consume();
            return t.value;
        }
        throw new Error('Unexpected token');
    }

    try {
        const result = parseExpr();
        if (pos !== tokens.length || !Number.isFinite(result)) {
            return { valid: false, value: 0, isExpression: true };
        }
        const rounded = Math.round(result);
        return {
            valid: rounded > 0,
            value: Math.max(0, rounded),
            isExpression: true
        };
    } catch {
        return { valid: false, value: 0, isExpression: true };
    }
}

/**
 * Clamp payday day to valid day of given year/month.
 */
function clampDayInMonth(year, monthIndexZeroBased, targetDay) {
    const daysInMonth = new Date(year, monthIndexZeroBased + 1, 0).getDate();
    return Math.min(Math.max(1, targetDay), daysInMonth);
}

/**
 * Compute current budget cycle and payday countdown safely (zero division-by-zero).
 */
export function getPaydayCycleInfo(paydayDate = 25, refDate = new Date()) {
    const safePayday = Math.min(31, Math.max(1, Math.round(Number(paydayDate) || 25)));
    const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const y = today.getFullYear();
    const m = today.getMonth();

    const thisMonthPayday = new Date(y, m, clampDayInMonth(y, m, safePayday));
    let cycleStart;
    let nextPayday;

    if (today >= thisMonthPayday) {
        cycleStart = thisMonthPayday;
        const nextM = m + 1;
        nextPayday = new Date(y, nextM, clampDayInMonth(y, nextM, safePayday));
    } else {
        const prevM = m - 1;
        cycleStart = new Date(y, prevM, clampDayInMonth(y, prevM, safePayday));
        nextPayday = thisMonthPayday;
    }

    const MS_PER_DAY = 86_400_000;
    const totalDays = Math.max(1, Math.round((nextPayday - cycleStart) / MS_PER_DAY));
    const rawElapsed = Math.round((today - cycleStart) / MS_PER_DAY) + 1;
    const elapsedDays = Math.min(totalDays, Math.max(1, rawElapsed));
    const isPaydayToday = today.getTime() === thisMonthPayday.getTime();
    // Guard against 0 days remaining (on payday, next cycle begins today -> full cycle days remain)
    const rawDaysRemaining = Math.round((nextPayday - today) / MS_PER_DAY);
    const daysRemaining = isPaydayToday ? totalDays : Math.max(1, rawDaysRemaining);

    return {
        paydayDate: safePayday,
        cycleStart,
        nextPayday,
        totalDays,
        elapsedDays,
        daysRemaining,
        isPaydayToday,
        cycleProgressPct: Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 100)))
    };
}

/**
 * Format any date input (DD/MM/YYYY, YYYY-MM-DD, ISO, or JS Date.toString())
 * into relative Indonesian label ('Hari ini', 'Kemarin', '09 Des 2026').
 */
export function formatRelativeIndoDate(dateStr, refDate = new Date()) {
    if (!dateStr) return '-';
    const s = String(dateStr).trim();
    let d, m, y;

    const dmyMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const ymdSlashMatch = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    const ymdDashMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);

    if (dmyMatch) {
        d = parseInt(dmyMatch[1], 10);
        m = parseInt(dmyMatch[2], 10);
        y = parseInt(dmyMatch[3], 10);
    } else if (ymdSlashMatch) {
        y = parseInt(ymdSlashMatch[1], 10);
        m = parseInt(ymdSlashMatch[2], 10);
        d = parseInt(ymdSlashMatch[3], 10);
    } else if (ymdDashMatch) {
        y = parseInt(ymdDashMatch[1], 10);
        m = parseInt(ymdDashMatch[2], 10);
        d = parseInt(ymdDashMatch[3], 10);
    } else {
        const parsed = new Date(s);
        if (!Number.isNaN(parsed.getTime())) {
            d = parsed.getDate();
            m = parsed.getMonth() + 1;
            y = parsed.getFullYear();
        }
    }

    if (!d || !m || !y) return '-';

    const target = new Date(y, m - 1, d);
    const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const diffDays = Math.round((today - target) / 86_400_000);

    if (diffDays === 0) return 'Hari ini';
    if (diffDays === 1) return 'Kemarin';
    if (diffDays === -1) return 'Besok';
    const dayPad = String(d).padStart(2, '0');
    return `${dayPad} ${INDO_MONTHS_SHORT[m] || m} ${y}`;
}

/**
 * Compute Financial Health Score (0-100) from budget adherence, savings ratio, and expense-to-income ratio.
 */
function scoreSinglePeriod({ income, expense, budgetLimit, budgetSpent }) {
    // 1. Budget adherence (40 pts)
    let budgetScore = 28; // neutral baseline if no budget limit configured
    if (budgetLimit > 0) {
        const ratio = budgetSpent / budgetLimit;
        if (ratio <= 0.85) budgetScore = 40;
        else if (ratio <= 1.0) budgetScore = Math.round(40 - ((ratio - 0.85) / 0.15) * 12);
        else budgetScore = Math.max(0, Math.round(28 - (ratio - 1.0) * 55));
    }

    // 2. Savings ratio (35 pts)
    let savingsScore = 18;
    if (income > 0) {
        const savingsRate = Math.max(-0.5, (income - expense) / income);
        if (savingsRate >= 0.3) savingsScore = 35;
        else if (savingsRate >= 0.2) savingsScore = 30;
        else if (savingsRate >= 0.1) savingsScore = 22;
        else if (savingsRate >= 0) savingsScore = 14;
        else savingsScore = Math.max(0, Math.round(14 + savingsRate * 28));
    } else if (expense === 0) {
        savingsScore = 25;
    } else {
        savingsScore = 8;
    }

    // 3. Expense-to-income ratio (25 pts)
    let ratioScore = 14;
    if (income > 0) {
        const expRatio = expense / income;
        if (expRatio <= 0.6) ratioScore = 25;
        else if (expRatio <= 0.8) ratioScore = 20;
        else if (expRatio <= 1.0) ratioScore = 12;
        else ratioScore = Math.max(0, Math.round(12 - (expRatio - 1.0) * 24));
    } else if (expense === 0) {
        ratioScore = 18;
    } else {
        ratioScore = 5;
    }

    return Math.min(100, Math.max(0, Math.round(budgetScore + savingsScore + ratioScore)));
}

export function computeFinancialHealthScore(metrics) {
    const score = scoreSinglePeriod(metrics);
    const hasPrevData = (metrics.prevIncome || 0) > 0 || (metrics.prevExpense || 0) > 0;
    const prevScore = hasPrevData
        ? scoreSinglePeriod({
              income: metrics.prevIncome || 0,
              expense: metrics.prevExpense || 0,
              budgetLimit: metrics.budgetLimit || 0,
              budgetSpent: metrics.prevExpense || 0
          })
        : score;

    const deltaVsLastMonth = hasPrevData ? score - prevScore : 0;

    let status = 'Sehat';
    let tone = 'good';
    if (score < 45) {
        status = 'Kritis';
        tone = 'bad';
    } else if (score < 75) {
        status = 'Waspada';
        tone = 'warn';
    }

    return {
        score,
        prevScore,
        hasPrevData,
        deltaVsLastMonth,
        status,
        tone
    };
}

/**
 * Compress an uploaded image file client-side via Canvas to stay comfortably under 4MB.
 */
export function compressReceiptImage(file, maxDimension = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('File gambar tidak ditemukan.'));
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        const targetMime = allowed.includes(file.type) ? (file.type === 'image/png' ? 'image/jpeg' : file.type) : 'image/jpeg';

        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
            img.onload = () => {
                let { width, height } = img;
                if (width > maxDimension || height > maxDimension) {
                    if (width >= height) {
                        height = Math.round((height * maxDimension) / width);
                        width = maxDimension;
                    } else {
                        width = Math.round((width * maxDimension) / height);
                        height = maxDimension;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return reject(new Error('Canvas context tidak tersedia.'));
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);

                let currentQuality = quality;
                let dataUrl = canvas.toDataURL(targetMime, currentQuality);
                // Iteratively lower quality if still over ~3.2MB base64 length
                while (dataUrl.length > 4_200_000 && currentQuality > 0.45) {
                    currentQuality -= 0.12;
                    dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
                }

                const base64 = dataUrl.split(',')[1] || '';
                const finalMime = dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
                resolve({
                    dataUrl,
                    base64,
                    mimeType: finalMime,
                    approxBytes: Math.round((base64.length * 3) / 4)
                });
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

/**
 * Parse a single CSV line respecting quotes.
 */
function splitCsvLine(line, delimiter = ',') {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === delimiter && !inQuotes) {
            out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    out.push(cur.trim());
    return out;
}

function guessCategoryFromDesc(desc) {
    const d = String(desc || '').toLowerCase();
    if (/kopi|cafe|resto|makan|warung|mie|ayam|bakso|gofood|grabfood|shopeefood|indomaret|alfamart|kfc|mcd/.test(d)) return 'makan';
    if (/gojek|grab|bensin|pertamina|shell|tol|parkir|kereta|kai|mrt|transjakarta|ojek/.test(d)) return 'transport';
    if (/pln|listrik|wifi|indihome|biznet|pdam|telkomsel|pulsa|paket data|bpjs|tagihan|admin/.test(d)) return 'tagihan';
    if (/netflix|spotify|bioskop|cgv|xxi|steam|game|youtube/.test(d)) return 'hiburan';
    if (/apotek|kimia farma|halodoc|dokter|klinik|rs |rumah sakit|obat/.test(d)) return 'kesehatan';
    if (/gaji|payroll|bonus|thr|refund|cashback|transfer masuk|bunga/.test(d)) return 'gaji';
    if (/tokopedia|shopee|lazada|blibli|uniqlo|zara|belanja/.test(d)) return 'belanja';
    return 'lainnya';
}

function parseCsvAmount(raw) {
    if (!raw) return 0;
    const str = String(raw).replace(/rp|idr|\s/gi, '');
    if (!str) return 0;
    const isNeg = str.startsWith('-') || (str.startsWith('(') && str.endsWith(')'));
    // Handle 150.000,00 or 150,000.00
    let cleaned = str.replace(/[()\-]/g, '');
    if (/\.\d{3}/.test(cleaned) && !cleaned.includes(',')) {
        cleaned = cleaned.replace(/\./g, '');
    } else if (/,\d{3}/.test(cleaned) && !cleaned.includes('.')) {
        cleaned = cleaned.replace(/,/g, '');
    } else if (/,\d{2}$/.test(cleaned)) {
        cleaned = cleaned.replace(/\./g, '').replace(/,\d{2}$/, '');
    } else if (/\.\d{2}$/.test(cleaned)) {
        cleaned = cleaned.replace(/,/g, '').replace(/\.\d{2}$/, '');
    } else {
        cleaned = cleaned.replace(/[^0-9]/g, '');
    }
    const val = parseInt(cleaned.replace(/[^0-9]/g, ''), 10) || 0;
    return isNeg ? -val : val;
}

/**
 * Parse bank / e-wallet / ARK CSV statement into normalized preview rows.
 */
export function parseBankStatementCsv(csvText) {
    const cleanText = String(csvText || '').replace(/^\uFEFF/, '').trim();
    if (!cleanText) return { rows: [], error: 'File CSV kosong.' };

    const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return { rows: [], error: 'CSV minimal harus memiliki header dan 1 baris transaksi.' };

    const firstLine = lines[0];
    const delimiter = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
    const headers = splitCsvLine(firstLine, delimiter).map((h) => h.toLowerCase());

    const idxDate = headers.findIndex((h) => /tanggal|date|tgl|waktu/.test(h));
    const idxDesc = headers.findIndex((h) => /keterangan|deskripsi|uraian|desc|merchant|catatan|nama/.test(h));
    const idxAmount = headers.findIndex((h) => /nominal|jumlah|amount|nilai/.test(h));
    const idxDebit = headers.findIndex((h) => /debit|keluar|pengeluaran|db/.test(h));
    const idxCredit = headers.findIndex((h) => /kredit|credit|masuk|pemasukan|cr/.test(h));
    const idxType = headers.findIndex((h) => /tipe|type|jenis|mutasi/.test(h));
    const idxCat = headers.findIndex((h) => /kategori|category/.test(h));

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
        const cols = splitCsvLine(lines[i], delimiter);
        if (cols.length < 2) continue;

        const rawDate = idxDate >= 0 ? cols[idxDate] : cols[0];
        const rawDesc = sanitizeText(idxDesc >= 0 ? cols[idxDesc] : cols[1] || 'Transaksi Impor CSV', 140);
        if (!rawDesc) continue;

        let amount = 0;
        let type = 'expense';

        if (idxDebit >= 0 || idxCredit >= 0) {
            const deb = idxDebit >= 0 ? Math.abs(parseCsvAmount(cols[idxDebit])) : 0;
            const cre = idxCredit >= 0 ? Math.abs(parseCsvAmount(cols[idxCredit])) : 0;
            if (cre > 0 && deb === 0) {
                type = 'income';
                amount = cre;
            } else if (deb > 0) {
                type = 'expense';
                amount = deb;
            }
        }

        if (amount === 0 && idxAmount >= 0) {
            const rawAmt = parseCsvAmount(cols[idxAmount]);
            amount = Math.abs(rawAmt);
            const rawType = idxType >= 0 ? String(cols[idxType] || '').toLowerCase() : '';
            if (rawType.includes('income') || rawType.includes('masuk') || rawType.includes('cr') || rawType.includes('kredit')) {
                type = 'income';
            } else if (rawType.includes('expense') || rawType.includes('keluar') || rawType.includes('db') || rawType.includes('debit')) {
                type = 'expense';
            } else if (rawAmt > 0 && rawType === '') {
                // Check sign in original column
                const orig = String(cols[idxAmount] || '');
                type = orig.includes('-') ? 'expense' : (/gaji|masuk|refund|cashback/i.test(rawDesc) ? 'income' : 'expense');
            }
        }

        if (amount <= 0) continue;

        const rawCat = idxCat >= 0 ? String(cols[idxCat] || '').toLowerCase().trim() : '';
        const category = rawCat && ['makan', 'transport', 'belanja', 'tagihan', 'hiburan', 'kesehatan', 'gaji', 'investasi', 'lainnya'].includes(rawCat)
            ? rawCat
            : (type === 'income' ? 'gaji' : guessCategoryFromDesc(rawDesc));

        rows.push({
            id: `csv_${i}_${amount}`,
            date: rawDate || new Date().toLocaleDateString('id-ID'),
            desc: rawDesc,
            amount,
            type,
            category
        });
    }

    if (rows.length === 0) {
        return { rows: [], error: 'Tidak ada baris transaksi valid yang terbaca dari file CSV ini.' };
    }
    return { rows, error: null };
}

/**
 * Local instant Indonesian insights & "Roasting Pengeluaran" engine.
 */
export function generateLocalInsightsAndRoast({
    monthCatExpenses = {},
    prevCatExpenses = {},
    monthInc = 0,
    monthExp = 0,
    daysToPayday = 15,
    dailySafeToSpend = 0,
    categoriesMeta = {},
    txs = []
}) {
    const insights = [];
    const catKeys = Object.keys(monthCatExpenses).filter((k) => (monthCatExpenses[k] || 0) > 0);

    // Velocity comparison vs previous month
    let highestIncrease = null;
    catKeys.forEach((key) => {
        const cur = monthCatExpenses[key] || 0;
        const prev = prevCatExpenses[key] || 0;
        const meta = categoriesMeta[key] || { name: key };
        if (prev > 0 && cur > prev) {
            const pct = Math.round(((cur - prev) / prev) * 100);
            if (!highestIncrease || pct > highestIncrease.pct) {
                highestIncrease = { key, name: meta.name, cur, prev, pct };
            }
        }
    });

    if (highestIncrease && highestIncrease.pct >= 10) {
        const weeklyCap = Math.max(50000, Math.round((highestIncrease.prev * 0.9) / 4 / 10000) * 10000);
        insights.push({
            type: 'warning',
            icon: '📈',
            title: `Lonjakan ${highestIncrease.name} (+${highestIncrease.pct}%)`,
            body: `Pengeluaran ${highestIncrease.name} naik ${highestIncrease.pct}% dibanding bulan lalu (${formatRpSafe(highestIncrease.cur)} vs ${formatRpSafe(highestIncrease.prev)}). Batasi sekitar ${formatRpSafe(weeklyCap)}/minggu supaya aman sampai gajian (${daysToPayday} hari lagi).`
        });
    }

    if (monthInc > 0) {
        const savingsRate = Math.round(((monthInc - monthExp) / monthInc) * 100);
        if (savingsRate >= 20) {
            insights.push({
                type: 'positive',
                icon: '🌿',
                title: `Tabungan Kuat (${savingsRate}%)`,
                body: `Surplus kas Anda mencapai ${formatRpSafe(monthInc - monthExp)} bulan ini. Pertahankan ritme belanja harian di kisaran ${formatRpSafe(dailySafeToSpend)}/hari.`
            });
        } else if (savingsRate >= 0) {
            insights.push({
                type: 'info',
                icon: '💡',
                title: `Rasio Tabungan ${savingsRate}%`,
                body: `Ruang nabung bulan ini masih di bawah target ideal 20%. Sisihkan ${formatRpSafe(Math.round(monthInc * 0.1))} di awal gajian ke Kantong Simpanan.`
            });
        } else {
            insights.push({
                type: 'danger',
                icon: '🚨',
                title: 'Pengeluaran Melebihi Pemasukan',
                body: `Defisit ${formatRpSafe(Math.abs(monthInc - monthExp))} terdeteksi. Tahan belanja keinginan dan fokus pada kebutuhan pokok selama ${daysToPayday} hari ke depan.`
            });
        }
    }

    // Top spending category
    const sortedCats = catKeys
        .map((k) => ({ key: k, amt: monthCatExpenses[k] || 0, name: categoriesMeta[k]?.name || k }))
        .sort((a, b) => b.amt - a.amt);

    if (sortedCats.length > 0 && insights.length < 3) {
        const top = sortedCats[0];
        const share = monthExp > 0 ? Math.round((top.amt / monthExp) * 100) : 0;
        insights.push({
            type: 'info',
            icon: '🎯',
            title: `Pos Terbesar: ${top.name} (${share}%)`,
            body: `${top.name} menyerap ${formatRpSafe(top.amt)} dari total pengeluaran bulan ini.`
        });
    }

    // Playful "Roasting Pengeluaran"
    let roastTitle = 'Dompet Masih Santai 😎';
    let roastText = 'Belum ada transaksi boros yang mencolok bulan ini. Pertahankan disiplinnya biar dompet tetap tersenyum sampai gajian!';

    const coffeeOrFoodCount = txs.filter((t) => {
        const d = String(t.desc || '').toLowerCase();
        return /kopi|starbucks|kenangan|fore|boba|gofood|grabfood|shopeefood|cafe|jajan/.test(d);
    }).length;

    if (monthInc > 0 && monthExp > monthInc) {
        roastTitle = 'Mode Sultan Akhir Bulan? 🔥';
        roastText = `Pemasukan ${formatRpSafe(monthInc)}, tapi keluarnya ${formatRpSafe(monthExp)}! Itu bukan budget, itu optimisme tanpa rem. Yuk rem dulu sebelum tanggal tua menjemput.`;
    } else if (coffeeOrFoodCount >= 4) {
        roastTitle = 'Duta Ngopi & Jajan Nasional ☕';
        roastText = `Tercatat ${coffeeOrFoodCount}x transaksi jajan/ngopi bulan ini. Barista-nya sudah hafal pesananmu, tapi saldo kas sudah mulai melambai-lambai minta istirahat!`;
    } else if (sortedCats[0]) {
        const top = sortedCats[0];
        if (top.key === 'belanja') {
            roastTitle = 'Checkout Terus, Mikir Belakangan 🛍️';
            roastText = `Pos Belanja tembus ${formatRpSafe(top.amt)}! Keranjang e-commerce boleh penuh, asal jangan sampai saldo tabungan ikut kosong ya.`;
        } else if (top.key === 'hiburan') {
            roastTitle = 'Self-Reward Setiap Hari 🎬';
            roastText = `${formatRpSafe(top.amt)} habis di Hiburan. Self-reward itu penting, tapi kalau tiap hari itu namanya hobi mahal!`;
        } else if (top.key === 'makan') {
            roastTitle = 'Kulineran Tanpa Batas 🍔';
            roastText = `Total ${formatRpSafe(top.amt)} cuma buat Makan & Minum. Perut kenyang, hati senang — tinggal pastiin dompet tetap aman sampai gajian ${daysToPayday} hari lagi!`;
        } else {
            roastTitle = `Fokus di ${top.name} 👀`;
            roastText = `Pengeluaran paling rajin mampir ke ${top.name} (${formatRpSafe(top.amt)}). Coba cek lagi, mana yang benar-benar butuh dan mana yang cuma impulsif!`;
        }
    }

    return {
        insights,
        roast: {
            title: roastTitle,
            text: roastText
        }
    };
}

/**
 * Local fallback answer generator when offline or GEMINI_API_KEY is not set.
 */
export function buildLocalAdvisorReply(question, summary) {
    const q = String(question || '').toLowerCase();
    const inc = toSafeInt(summary?.income);
    const exp = toSafeInt(summary?.expense);
    const safeDaily = toSafeInt(summary?.dailySafeToSpend);
    const days = Math.max(1, toSafeInt(summary?.daysToPayday || 15));
    const cats = summary?.categories || {};
    const topEntry = Object.entries(cats).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0];

    if (q.includes('hemat') || q.includes('boros') || q.includes('kurangi') || q.includes('potong')) {
        if (topEntry && topEntry[1] > 0) {
            const cutTarget = Math.round((topEntry[1] * 0.2) / 10000) * 10000;
            return `Pos pengeluaran terbesar Anda saat ini adalah **${topEntry[0]}** sebesar ${formatRpSafe(topEntry[1])}. Jika Anda memangkas 20% (${formatRpSafe(cutTarget)}) dari pos tersebut dan menjaga belanja harian maksimal ${formatRpSafe(safeDaily)}/hari selama ${days} hari menuju gajian, arus kas Anda akan jauh lebih lega.`;
        }
    }

    if (q.includes('nabung') || q.includes('tabung') || q.includes('target')) {
        const targetSave = inc > 0 ? Math.round(inc * 0.2) : 500000;
        return `Berdasarkan pola bulan ini (Pemasukan ${formatRpSafe(inc)}, Pengeluaran ${formatRpSafe(exp)}), target tabungan ideal 20% adalah ${formatRpSafe(targetSave)}. Terapkan transfer otomatis ke Kantong Simpanan tepat saat gajian agar tidak terpakai untuk konsumsi.`;
    }

    return `Ringkasan kondisi bulan ini: Pemasukan ${formatRpSafe(inc)}, Pengeluaran ${formatRpSafe(exp)}, dan batas aman belanja harian sekitar ${formatRpSafe(safeDaily)}/hari untuk ${days} hari menuju gajian. ${topEntry && topEntry[1] > 0 ? `Fokus pantau pos **${topEntry[0]}** (${formatRpSafe(topEntry[1])}) agar tidak melewati budget.` : 'Pertahankan pencatatan rutin setiap transaksi.'}`;
}
