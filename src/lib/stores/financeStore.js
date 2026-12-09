import { writable, derived, get } from 'svelte/store';
import confetti from 'canvas-confetti';
import { activeUser } from './authStore.js';
import { showToast, privacyMode } from './uiStore.js';
import {
    toSafeInt,
    formatRpSafe,
    sanitizeText,
    normalizeTags,
    getPaydayCycleInfo
} from '../utils/financeHelpers.js';

export const SHEET_WEB_APP_URL =
    import.meta.env.VITE_SHEET_URL ||
    import.meta.env.VITE_APPS_SCRIPT_URL ||
    'https://script.google.com/macros/s/AKfycbwFKHf1Kakb71JXiZ2lB0JTN24p2kyKOwPvNx_ZwxLSRZamk3ujWtBFOqPhpx8aWZXHLA/exec';
export const SHEET_TOKEN = import.meta.env.VITE_SHEET_TOKEN || 'RebelAman2026';

export const SYS_CONFIG_TYPE = '__sys_config__';
export const SYS_POCKETS_ID = '__sys_pockets__';
export const SYS_BUDGETS_ID = '__sys_budgets__';
export const SYS_RECURRING_ID = '__sys_recurring__';

export const ACCOUNT_TYPES = [
    'Rekening Bank',
    'E-Wallet',
    'Tunai',
    'Kantong Budget',
    'Kartu Kredit / PayLater'
];

export const CATEGORIES = {
    makan: {
        name: 'Makan & Minum',
        icon: '🍔',
        color: '#f59e0b',
        budgetLimit: 2500000,
        pillar: 'needs',
        subcategories: ['Makan Harian', 'Groceries / Bahan Masak', 'Kopi & Cafe', 'Delivery / Jajan']
    },
    transport: {
        name: 'Transportasi',
        icon: '🚗',
        color: '#06b6d4',
        budgetLimit: 1000000,
        pillar: 'needs',
        subcategories: ['BBM / Bensin', 'Ojek / Taksi Online', 'Tol & Parkir', 'Servis Kendaraan']
    },
    belanja: {
        name: 'Belanja',
        icon: '🛍️',
        color: '#ec4899',
        budgetLimit: 1500000,
        pillar: 'wants',
        subcategories: ['Kebutuhan Rumah', 'Fashion & Grooming', 'Elektronik & Gadget', 'E-Commerce']
    },
    tagihan: {
        name: 'Tagihan',
        icon: '🏠',
        color: '#8b5cf6',
        budgetLimit: 1200000,
        pillar: 'needs',
        subcategories: ['Listrik & Air', 'Internet & Pulsa', 'Kos / Cicilan Rumah', 'Biaya Admin']
    },
    hiburan: {
        name: 'Hiburan',
        icon: '🎮',
        color: '#f43f5e',
        budgetLimit: 600000,
        pillar: 'wants',
        subcategories: ['Streaming & Musik', 'Nonton / Bioskop', 'Game & Hobi', 'Liburan']
    },
    kesehatan: {
        name: 'Kesehatan',
        icon: '💊',
        color: '#10b981',
        budgetLimit: 500000,
        pillar: 'needs',
        subcategories: ['Obat & Vitamin', 'Dokter & Klinik', 'Olahraga / Gym', 'Asuransi']
    },
    gaji: {
        name: 'Gaji / Bisnis',
        icon: '💼',
        color: '#059669',
        pillar: 'income',
        subcategories: ['Gaji Bulanan', 'Bonus / THR', 'Freelance / Bisnis', 'Refund / Cashback']
    },
    investasi: {
        name: 'Investasi / Emas',
        icon: '🪙',
        color: '#eab308',
        pillar: 'savings',
        subcategories: ['Emas Batangan', 'Emas Digital', 'Reksa Dana / Saham', 'Dana Darurat']
    },
    lainnya: {
        name: 'Lainnya',
        icon: '📦',
        color: '#64748b',
        budgetLimit: 500000,
        pillar: 'wants',
        subcategories: ['Donasi / Hadiah', 'Penyesuaian Saldo', 'Lain-lain']
    }
};

// Default Multi-Kantong Configuration
export const DEFAULT_POCKETS = [
    {
        id: 'cash',
        name: 'Kas',
        fullName: 'Kas Tunai',
        categoryTag: 'Kantong Bayar',
        accountType: 'Tunai',
        role: 'Likuiditas Harian',
        icon: '💵',
        color: '#10b981',
        bgClass: 'bg-teal',
        barClass: 'bar-teal',
        pocketClass: 'pocket-teal',
        subdesc: 'Kas harian & likuid',
        insight: 'Digunakan untuk belanja harian, uang tunai, dan operasional rutin.',
        actionType: 'expense',
        actionCategory: 'makan',
        actionTitle: 'Catat Pengeluaran Kas'
    },
    {
        id: 'tabungan',
        name: 'Tabungan',
        fullName: 'Tabungan Pribadi',
        categoryTag: 'Kantong Impian',
        accountType: 'Rekening Bank',
        role: 'Target & Impian',
        icon: '💳',
        color: '#059669',
        bgClass: 'bg-orange',
        barClass: 'bar-orange',
        pocketClass: 'pocket-orange',
        subdesc: 'Target & impian bebas',
        insight: 'Pos fleksibel untuk self-reward, gadget idaman, hobi, dan liburan terencana.',
        actionType: 'expense',
        actionCategory: 'belanja',
        actionTitle: 'Catat dari Tabungan'
    },
    {
        id: 'simpanan',
        name: 'Simpanan',
        fullName: 'Simpanan Wajib',
        categoryTag: 'Kantong Nabung',
        accountType: 'Kantong Budget',
        role: 'Dana Darurat Pokok',
        icon: '🛡️',
        color: '#8b5cf6',
        bgClass: 'bg-purple',
        barClass: 'bar-purple',
        pocketClass: 'pocket-purple',
        subdesc: 'Tabungan cadangan pokok',
        insight: 'Pilar perlindungan darurat keluarga yang tidak boleh diganggu untuk konsumsi santai.',
        actionType: 'simpanan',
        actionCategory: 'simpanan',
        actionTitle: 'Tambah Simpanan Wajib'
    },
    {
        id: 'tring',
        name: 'Emas Tring',
        fullName: 'Emas Tring',
        categoryTag: 'Investasi Fisik',
        accountType: 'Kantong Budget',
        role: 'Lindung Nilai Batangan',
        icon: '🪙',
        color: '#FDB813',
        bgClass: 'bg-yellow',
        barClass: 'bar-yellow',
        pocketClass: 'pocket-yellow',
        isGram: true,
        subdesc: 'Emas batangan fisik',
        insight: 'Aset emas batangan fisik tersimpan aman sebagai jangkar stabilitas daya beli.',
        actionType: 'tring',
        actionCategory: 'tring',
        actionTitle: 'Catat Emas Tring'
    },
    {
        id: 'jago',
        name: 'Emas Jago',
        fullName: 'Emas Jago',
        categoryTag: 'Investasi Digital',
        accountType: 'E-Wallet',
        role: 'Emas Digital Likuid',
        icon: '🦁',
        color: '#f59e0b',
        bgClass: 'bg-amber',
        barClass: 'bar-amber',
        pocketClass: 'pocket-amber',
        subdesc: 'Portofolio Emas Jago',
        insight: 'Portofolio emas digital likuid yang siap dicairkan atau ditambah kapan pun dibutuhkan.',
        actionType: 'jago',
        actionCategory: 'jago',
        actionTitle: 'Catat Emas Jago'
    }
];

export function inferAccountType(pocket) {
    if (pocket?.accountType && ACCOUNT_TYPES.includes(pocket.accountType)) {
        return pocket.accountType;
    }
    const id = String(pocket?.id || '').toLowerCase();
    const tag = String(pocket?.categoryTag || '').toLowerCase();
    if (id === 'cash' || tag.includes('tunai')) return 'Tunai';
    if (id === 'tabungan' || tag.includes('bank') || tag.includes('rekening')) return 'Rekening Bank';
    if (tag.includes('kredit') || tag.includes('paylater') || tag.includes('kartu')) return 'Kartu Kredit / PayLater';
    if (tag.includes('e-wallet') || tag.includes('ewallet') || id === 'jago') return 'E-Wallet';
    return 'Kantong Budget';
}

export function isLiabilityPocket(pocket) {
    return inferAccountType(pocket) === 'Kartu Kredit / PayLater';
}

export function normalizePocketId(id) {
    if (!id) return 'cash';
    const lower = String(id).toLowerCase().trim();
    if (lower === 'kas' || lower === 'cash' || lower === 'tunai') return 'cash';
    if (lower === 'pribadi' || lower === 'tabungan' || lower === 'savings') return 'tabungan';
    if (lower === 'simpanan' || lower === 'wajib') return 'simpanan';
    if (lower === 'tring' || lower === 'emas_tring') return 'tring';
    if (lower === 'jago' || lower === 'emas_jago') return 'jago';
    return lower;
}

export const pocketsList = writable(DEFAULT_POCKETS);

export async function savePockets(list) {
    const normalized = (list || [])
        .filter(p => p && p.id !== 'bca' && p.id !== 'gopay')
        .map(p => ({ ...p, accountType: inferAccountType(p) }));
    const finalPockets = normalized.length > 0 ? normalized : DEFAULT_POCKETS;
    await saveCloudConfig(SYS_POCKETS_ID, 'pockets', finalPockets);
    pocketsList.set(finalPockets);
    return finalPockets;
}

export async function addCustomPocket(pocketData) {
    const rawName = sanitizeText(pocketData.name || '', 40);
    if (!rawName) return null;

    const baseSlug = rawName.toLowerCase().replace(/[^a-z0-9]/g, '_').substring(0, 16) || 'pocket';
    const uniqueId = pocketData.id || `${baseSlug}_${Date.now().toString(36)}`;
    const accountType = ACCOUNT_TYPES.includes(pocketData.accountType)
        ? pocketData.accountType
        : inferAccountType(pocketData);
    const categoryTag = pocketData.categoryTag || (accountType === 'Kartu Kredit / PayLater' ? 'Kartu Kredit / PayLater' : 'Kantong Impian');
    const isLiability = accountType === 'Kartu Kredit / PayLater';
    const initialBal = toSafeInt(pocketData.initialBalance || 0);
    const targetVal = toSafeInt(pocketData.target || 0);

    const newPocket = {
        id: uniqueId,
        name: rawName,
        fullName: sanitizeText(pocketData.fullName || rawName, 60),
        categoryTag: categoryTag,
        accountType,
        role: pocketData.role || accountType,
        icon: pocketData.icon || (isLiability ? '💳' : '👛'),
        color: pocketData.color || (isLiability ? '#f43f5e' : '#10b981'),
        bgClass: 'bg-custom',
        barClass: 'bar-custom',
        pocketClass: 'pocket-custom',
        subdesc: pocketData.subdesc || accountType,
        insight: pocketData.insight || `Pos alokasi ${accountType} untuk ${rawName}.`,
        actionType: categoryTag === 'Kantong Bayar' || isLiability ? 'expense' : 'income',
        actionCategory: categoryTag === 'Kantong Bayar' || isLiability ? 'belanja' : 'simpanan',
        actionTitle: `Catat di ${rawName}`,
        initialBalance: initialBal,
        target: targetVal,
        isCustom: true
    };

    const current = get(pocketsList) || DEFAULT_POCKETS;
    const updated = [...current, newPocket];
    await savePockets(updated);

    // If initial balance was specified, record initial balance (for liability, negative unpaid bill)
    if (initialBal > 0) {
        await addTransaction({
            type: isLiability ? 'expense' : 'income',
            amount: initialBal,
            pocket: uniqueId,
            source: uniqueId,
            desc: isLiability ? `Tagihan Awal ${rawName}` : `Saldo Awal ${rawName}`,
            category: isLiability ? 'tagihan' : 'gaji',
            silent: true
        });
    }

    try {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
    } catch (e) {}
    showToast(`Dompet "${rawName}" berhasil disimpan ke Google Spreadsheet!`, 'success', newPocket.icon);
    return newPocket;
}

export async function deleteCustomPocket(pocketId) {
    const current = get(pocketsList) || DEFAULT_POCKETS;
    const target = current.find(p => p.id === pocketId);
    if (!target) return;
    const updated = current.filter(p => p.id !== pocketId);
    await savePockets(updated);
    showToast(`Kantong "${target.name}" telah dihapus dari Google Spreadsheet.`, 'info', '🗑️');
}

export function getPocketMeta(pocketId) {
    const norm = normalizePocketId(pocketId);
    let list = DEFAULT_POCKETS;
    try {
        const custom = get(pocketsList);
        if (custom && custom.length > 0) list = custom;
    } catch (e) {}
    const found = list.find(p => p.id === norm || normalizePocketId(p.id) === norm);
    if (found) return found;
    return {
        id: norm,
        name: norm.charAt(0).toUpperCase() + norm.slice(1),
        fullName: norm.charAt(0).toUpperCase() + norm.slice(1),
        icon: '👛',
        color: '#64748b',
        categoryTag: 'Kantong',
        role: 'Kantong Tersimpan'
    };
}

// Target Finansial & Harga Emas (synced via Google Spreadsheet)
const defaultGoals = { wealthGoal: 50000000, goldGoal: 10000000 };
export const financialGoals = writable({ ...defaultGoals });

export const goldPricePerGram = writable(1250000);
export const goldApiStatus = writable('');

// ============================================================================
// BATAS ANGGARAN BULANAN PER KATEGORI (CATEGORY BUDGET LIMITS)
// ============================================================================
export const DEFAULT_BUDGETS = {
    base: {
        makan: 2500000,
        transport: 1000000,
        belanja: 1500000,
        tagihan: 1200000,
        hiburan: 600000,
        kesehatan: 500000,
        lainnya: 500000
    },
    monthly: {}
};

export const categoryBudgets = writable(JSON.parse(JSON.stringify(DEFAULT_BUDGETS)));

export function getCategoryBudgetLimit(catKey, month = null) {
    const state = get(categoryBudgets) || DEFAULT_BUDGETS;
    if (month && month !== 'all' && state.monthly && state.monthly[month] && state.monthly[month][catKey] !== undefined) {
        return Number(state.monthly[month][catKey]) || 0;
    }
    if (state.base && state.base[catKey] !== undefined) {
        return Number(state.base[catKey]) || 0;
    }
    return CATEGORIES[catKey]?.budgetLimit || 0;
}

// Configurable Payday Date (1-31)
export const paydayDate = writable(25);

// Budget Pillar Plan (50/30/20 or Custom)
const DEFAULT_BUDGET_PLAN = {
    mode: '50_30_20', // '50_30_20' | 'custom_pct' | 'fixed_rp'
    monthlyIncomeBase: 10000000,
    needsPct: 50,
    wantsPct: 30,
    savingsPct: 20,
    needsRp: 5000000,
    wantsRp: 3000000,
    savingsRp: 2000000
};

export const budgetPlan = writable({ ...DEFAULT_BUDGET_PLAN });

function buildBudgetConfigBundle(overrides = {}) {
    return {
        categoryBudgets: overrides.categoryBudgets ?? get(categoryBudgets) ?? DEFAULT_BUDGETS,
        budgetPlan: overrides.budgetPlan ?? get(budgetPlan) ?? DEFAULT_BUDGET_PLAN,
        paydayDate: overrides.paydayDate ?? get(paydayDate) ?? 25,
        financialGoals: overrides.financialGoals ?? get(financialGoals) ?? defaultGoals,
        goldPricePerGram: overrides.goldPricePerGram ?? get(goldPricePerGram) ?? 1250000
    };
}

export async function saveCategoryBudgets(data) {
    const bundle = buildBudgetConfigBundle({ categoryBudgets: data });
    await saveCloudConfig(SYS_BUDGETS_ID, 'budgets', bundle);
    categoryBudgets.set(data);
}

export async function updateCategoryBudget(catKey, amount, month = null) {
    const num = Math.max(0, Number(amount) || 0);
    const state = get(categoryBudgets) || DEFAULT_BUDGETS;
    const next = {
        base: { ...(state?.base || DEFAULT_BUDGETS.base) },
        monthly: { ...(state?.monthly || {}) }
    };
    if (month && month !== 'all') {
        next.monthly[month] = { ...(next.monthly[month] || {}), [catKey]: num };
    } else {
        next.base[catKey] = num;
    }
    await saveCategoryBudgets(next);
}

export async function updateMonthlyBudgets(budgetMap, month = null) {
    const state = get(categoryBudgets) || DEFAULT_BUDGETS;
    const next = {
        base: { ...(state?.base || DEFAULT_BUDGETS.base) },
        monthly: { ...(state?.monthly || {}) }
    };
    const sanitized = {};
    Object.entries(budgetMap).forEach(([k, v]) => {
        sanitized[k] = Math.max(0, Number(v) || 0);
    });

    if (month && month !== 'all') {
        next.monthly[month] = { ...(next.monthly[month] || {}), ...sanitized };
    } else {
        next.base = { ...next.base, ...sanitized };
    }
    await saveCategoryBudgets(next);
    showToast('Batas anggaran bulanan berhasil disimpan ke Google Spreadsheet!', 'success', '🎯');
}

export async function resetCategoryBudgets(month = null) {
    const state = get(categoryBudgets) || DEFAULT_BUDGETS;
    const next = {
        base: { ...DEFAULT_BUDGETS.base },
        monthly: { ...(state?.monthly || {}) }
    };
    if (month && month !== 'all') {
        delete next.monthly[month];
    }
    await saveCategoryBudgets(next);
    showToast('Batas anggaran dikembalikan ke standar di Google Spreadsheet!', 'info', '🔄');
}

export async function copyPreviousMonthBudget(targetMonthKey) {
    if (!targetMonthKey || targetMonthKey === 'all' || !targetMonthKey.includes('/')) {
        showToast('Pilih bulan target terlebih dahulu.', 'warning', '⚠️');
        return false;
    }
    const [m, y] = targetMonthKey.split('/').map(Number);
    let prevM = m - 1;
    let prevY = y;
    if (prevM === 0) {
        prevM = 12;
        prevY -= 1;
    }
    const prevKey = `${String(prevM).padStart(2, '0')}/${prevY}`;
    const state = get(categoryBudgets) || DEFAULT_BUDGETS;
    const sourceMap = (state.monthly && state.monthly[prevKey]) ? state.monthly[prevKey] : state.base;

    const next = {
        base: { ...(state?.base || DEFAULT_BUDGETS.base) },
        monthly: { ...(state?.monthly || {}) }
    };
    next.monthly[targetMonthKey] = { ...sourceMap };
    await saveCategoryBudgets(next);
    showToast(`Budget periode ${prevKey} berhasil disalin ke ${targetMonthKey}!`, 'success', '📋');
    return true;
}

export async function savePaydayDate(day) {
    const clamped = Math.min(31, Math.max(1, Math.round(Number(day) || 25)));
    const bundle = buildBudgetConfigBundle({ paydayDate: clamped });
    await saveCloudConfig(SYS_BUDGETS_ID, 'budgets', bundle);
    paydayDate.set(clamped);
    showToast(`Tanggal gajian disetel ke tanggal ${clamped} setiap bulan.`, 'success', '📅');
}

export async function saveBudgetPlan(plan) {
    const clean = { ...DEFAULT_BUDGET_PLAN, ...plan };
    const bundle = buildBudgetConfigBundle({ budgetPlan: clean });
    await saveCloudConfig(SYS_BUDGETS_ID, 'budgets', bundle);
    budgetPlan.set(clean);
}

export function getUserSpreadsheetConfig() {
    const u = get(activeUser);
    const customUrl = u && u.spreadsheetUrl ? u.spreadsheetUrl.trim() : '';
    const customToken = u && u.spreadsheetToken ? u.spreadsheetToken.trim() : '';
    return {
        url: customUrl || SHEET_WEB_APP_URL,
        token: customToken || SHEET_TOKEN,
        isCustom: Boolean(customUrl),
        email: u && u.email ? u.email : 'default@personal.os',
        userId: u ? u.id : 'user_default',
        userName: u ? u.name : 'User'
    };
}

// Raw transactions store (exclusively populated from Google Spreadsheet)
export const transactions = writable([]);

// Reactive cloud recurring payload (consumed by recurringStore.js)
export const cloudRecurringData = writable(null);

// Loading & Sync Status
export const isSyncingSheet = writable(false);
export const syncStatus = writable({
    text: 'Cloud Sync',
    dotClass: 'green',
    statusClass: 'online',
    isUploading: false,
    isOnline: true,
    isCustom: false
});

let writeChain = Promise.resolve();
function runSerializedWrite(task) {
    const next = writeChain.then(task, task);
    writeChain = next.catch(() => {});
    return next;
}

export function updateSyncIndicator(uploading = false, errorMsg = '') {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const config = getUserSpreadsheetConfig();

    let text = config.isCustom ? 'Spreadsheet Pribadi' : 'Cloud Sync Aktif';
    let dotClass = 'green';
    let statusClass = 'online';

    if (uploading) {
        text = 'Menyinkronkan...';
        dotClass = 'blue rotating';
        statusClass = 'syncing';
    } else if (!isOnline) {
        text = 'Offline';
        dotClass = 'yellow';
        statusClass = 'offline';
    } else if (errorMsg) {
        text = 'Gagal Sinkron';
        dotClass = 'red';
        statusClass = 'error';
    }

    syncStatus.set({
        text,
        dotClass,
        statusClass,
        isUploading: uploading,
        isOnline: Boolean(isOnline),
        isCustom: config.isCustom,
        errorMsg
    });
}

async function postToSheet(payload, timeoutMs = 25000) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Tidak ada koneksi internet. Hubungkan ke internet untuk mengakses Google Spreadsheet.');
    }

    const config = getUserSpreadsheetConfig();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const safePayload = {
            ...payload,
            token: payload.token || config.token
        };
        if (Array.isArray(safePayload.tags)) {
            safePayload.tags = safePayload.tags.join(',');
        }
        if (safePayload.isReconciliation !== undefined) {
            safePayload.isReconciliation = safePayload.isReconciliation ? 'true' : 'false';
        }

        const res = await fetch(config.url, {
            method: 'POST',
            body: JSON.stringify(safePayload),
            signal: controller.signal
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status} dari Google Spreadsheet`);
        }

        const rawText = await res.text();
        let json;
        try {
            json = JSON.parse(rawText);
        } catch (parseErr) {
            throw new Error('Respon Google Apps Script tidak valid (bukan JSON).');
        }

        if (!json || json.status !== 'success') {
            throw new Error(json?.message || 'Google Spreadsheet menolak permintaan.');
        }

        return json;
    } catch (err) {
        if (err?.name === 'AbortError') {
            throw new Error('Koneksi ke Google Spreadsheet timeout. Silakan coba lagi.');
        }
        throw err;
    } finally {
        clearTimeout(timeoutId);
    }
}

export async function saveCloudConfig(configId, sourceTag, dataObj) {
    const config = getUserSpreadsheetConfig();
    const serialized = JSON.stringify(dataObj);

    updateSyncIndicator(true);
    try {
        await runSerializedWrite(async () => {
            await postToSheet({ action: 'delete', id: configId });
            await postToSheet({
                action: 'add',
                id: configId,
                date: '01/01/2099',
                desc: serialized,
                amount: 0,
                type: SYS_CONFIG_TYPE,
                source: sourceTag,
                pocket: sourceTag,
                category: 'system',
                userId: config.userId,
                userName: config.userName
            });
        });
        updateSyncIndicator(false);
    } catch (err) {
        updateSyncIndicator(false, err?.message || 'Gagal sinkron');
        showToast(`Gagal menyimpan ke Google Spreadsheet: ${err?.message || 'Error'}`, 'error', '❌');
        throw err;
    }
}

// Initial sync indicator evaluation
if (typeof window !== 'undefined') {
    setTimeout(() => updateSyncIndicator(), 50);
}

let inFlightSyncPromise = null;

export async function syncTransactionsFromSheet(manual = false) {
    if (inFlightSyncPromise && !manual) {
        return inFlightSyncPromise;
    }

    const runSync = async () => {
        isSyncingSheet.set(true);
        updateSyncIndicator(true);

        try {
            const result = await postToSheet({ action: 'sync' }, 30000);
            const rows = Array.isArray(result.data) ? result.data : [];

            const realTxs = [];
            const configRows = {};

            for (const row of rows) {
                if (!row) continue;
                const rowId = String(row.id || '');
                if (row.type === SYS_CONFIG_TYPE || rowId.startsWith('__sys_')) {
                    configRows[rowId] = row;
                    continue;
                }
                const normalizedTx = {
                    ...row,
                    id: rowId,
                    amount: Number(row.amount) || 0,
                    tags: Array.isArray(row.tags)
                        ? row.tags
                        : typeof row.tags === 'string' && row.tags.trim()
                          ? row.tags.split(',').map(s => s.trim()).filter(Boolean)
                          : []
                };
                realTxs.push(normalizedTx);
            }

            transactions.set(realTxs);

            // Hydrate Pockets from Google Spreadsheet
            if (configRows[SYS_POCKETS_ID]?.desc) {
                try {
                    const parsedPockets = JSON.parse(configRows[SYS_POCKETS_ID].desc);
                    if (Array.isArray(parsedPockets) && parsedPockets.length > 0) {
                        const cleaned = parsedPockets
                            .filter(p => p && p.id !== 'bca' && p.id !== 'gopay')
                            .map(p => ({ ...p, accountType: inferAccountType(p) }));
                        pocketsList.set(cleaned.length > 0 ? cleaned : DEFAULT_POCKETS);
                    }
                } catch (e) {
                    console.warn('Notice parsing cloud pockets:', e);
                }
            } else {
                pocketsList.set(DEFAULT_POCKETS);
            }

            // Hydrate Budgets, Plan, Payday, Goals & Gold Price from Google Spreadsheet
            if (configRows[SYS_BUDGETS_ID]?.desc) {
                try {
                    const parsedBudgets = JSON.parse(configRows[SYS_BUDGETS_ID].desc);
                    if (parsedBudgets && typeof parsedBudgets === 'object') {
                        if (parsedBudgets.categoryBudgets) {
                            categoryBudgets.set({
                                base: { ...DEFAULT_BUDGETS.base, ...(parsedBudgets.categoryBudgets.base || {}) },
                                monthly: parsedBudgets.categoryBudgets.monthly || {}
                            });
                        }
                        if (parsedBudgets.budgetPlan) {
                            budgetPlan.set({ ...DEFAULT_BUDGET_PLAN, ...parsedBudgets.budgetPlan });
                        }
                        if (parsedBudgets.paydayDate) {
                            const clamped = Math.min(31, Math.max(1, Math.round(Number(parsedBudgets.paydayDate) || 25)));
                            paydayDate.set(clamped);
                        }
                        if (parsedBudgets.financialGoals) {
                            financialGoals.set({ ...defaultGoals, ...parsedBudgets.financialGoals });
                        }
                        if (parsedBudgets.goldPricePerGram && !isNaN(parsedBudgets.goldPricePerGram)) {
                            goldPricePerGram.set(Number(parsedBudgets.goldPricePerGram));
                        }
                    }
                } catch (e) {
                    console.warn('Notice parsing cloud budgets:', e);
                }
            }

            // Hydrate Recurring Bills from Google Spreadsheet
            if (configRows[SYS_RECURRING_ID]?.desc) {
                try {
                    const parsedRecurring = JSON.parse(configRows[SYS_RECURRING_ID].desc);
                    cloudRecurringData.set(Array.isArray(parsedRecurring) ? parsedRecurring : []);
                } catch (e) {
                    console.warn('Notice parsing cloud recurring bills:', e);
                    cloudRecurringData.set([]);
                }
            } else {
                cloudRecurringData.set([]);
            }

            updateSyncIndicator(false);
            if (manual) {
                showToast(`Data berhasil disinkronkan dari Google Spreadsheet (${realTxs.length} transaksi) ⚡`, 'success', '☁️');
            }
            return realTxs;
        } catch (err) {
            const msg = err?.message || 'Tidak dapat menghubungi Google Spreadsheet.';
            updateSyncIndicator(false, msg);
            showToast(`Gagal sinkronisasi Google Spreadsheet: ${msg}`, 'error', '❌');
            return null;
        } finally {
            isSyncingSheet.set(false);
        }
    };

    inFlightSyncPromise = runSync().finally(() => {
        inFlightSyncPromise = null;
    });
    return inFlightSyncPromise;
}

// Live Gold Spot Price API (display-only, no localStorage)
export async function fetchLiveGoldPrice() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const res = await fetch('https://api.metals.live/v1/spot/gold', { signal: controller.signal });
        clearTimeout(timeoutId);

        const data = await res.json();
        if (data && data.length > 0 && data[0].price) {
            const priceUSD = data[0].price;
            const pricePerGramUSD = priceUSD / 31.1035;
            const calculatedIDR = Math.round(pricePerGramUSD * 15800);

            if (calculatedIDR > 500000) {
                goldPricePerGram.set(calculatedIDR);
                goldApiStatus.set('Live Terupdate ⚡');
            }
        }
    } catch (e) {
        goldApiStatus.set('(Spot Default)');
    }
}

export async function saveGoldPrice(price) {
    if (price && !isNaN(price) && price > 0) {
        const num = Number(price);
        const bundle = buildBudgetConfigBundle({ goldPricePerGram: num });
        await saveCloudConfig(SYS_BUDGETS_ID, 'budgets', bundle);
        goldPricePerGram.set(num);
        goldApiStatus.set('(Manual Update)');
        showToast(`Harga emas diperbarui di Google Spreadsheet: Rp ${new Intl.NumberFormat('id-ID').format(num)} / Gr`, 'success', '🪙');
    }
}

export async function saveGoals(wGoal, gGoal) {
    const goals = { wealthGoal: wGoal, goldGoal: gGoal };
    const bundle = buildBudgetConfigBundle({ financialGoals: goals });
    await saveCloudConfig(SYS_BUDGETS_ID, 'budgets', bundle);
    financialGoals.set(goals);
    try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch (e) {}
    showToast('Target finansial 2026 berhasil disimpan ke Google Spreadsheet!', 'success', '🎯');
}


// Date helpers
export function cleanDateStr(dateStr) {
    if (!dateStr) return '-';
    const str = String(dateStr).trim();
    const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dmyMatch) {
        return `${dmyMatch[1].padStart(2, '0')}/${dmyMatch[2].padStart(2, '0')}/${dmyMatch[3]}`;
    }
    const ymdSlashMatch = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (ymdSlashMatch) {
        return `${ymdSlashMatch[3].padStart(2, '0')}/${ymdSlashMatch[2].padStart(2, '0')}/${ymdSlashMatch[1]}`;
    }
    const ymdDashMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (ymdDashMatch) {
        return `${ymdDashMatch[3].padStart(2, '0')}/${ymdDashMatch[2].padStart(2, '0')}/${ymdDashMatch[1]}`;
    }
    try {
        const d = new Date(str);
        if (!isNaN(d.getTime())) {
            return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
        }
    } catch (e) {}
    return str;
}

export function parseDateToTime(dateStr) {
    if (!dateStr) return 0;
    const clean = cleanDateStr(dateStr);
    if (clean && clean.includes('/')) {
        const parts = clean.split('/');
        if (parts.length === 3) return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime();
    }
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? 0 : d.getTime();
}

export function formatRp(angka, masked = null) {
    const isMasked = typeof masked === 'boolean' ? masked : Boolean(get(privacyMode));
    return formatRpSafe(angka, isMasked);
}

export function formatGram(gram, masked = null) {
    const isMasked = typeof masked === 'boolean' ? masked : Boolean(get(privacyMode));
    if (isMasked) return '••• Gr';
    return `${(Number(gram) || 0).toFixed(2)} Gr`;
}

// Current month financial telemetry store (Strictly bulan & tahun berjalan untuk Beranda)
export const currentMonthSummary = derived(
    [transactions, activeUser, privacyMode],
    ([$txs, $activeUser, $privacy]) => {
        const now = new Date();
        const curM = String(now.getMonth() + 1).padStart(2, '0');
        const curY = now.getFullYear();
        const currentMonthKey = `${curM}/${curY}`;
        const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(now);

        let monthInc = 0;
        let monthExp = 0;
        const monthCatExpenses = { makan: 0, belanja: 0, transport: 0, tagihan: 0, hiburan: 0, kesehatan: 0, lainnya: 0 };
        const monthTxs = [];

        ($txs || []).forEach(trx => {
            const amt = Number(trx.amount) || 0;
            const cleanD = cleanDateStr(trx.date);
            if (!cleanD || !cleanD.includes('/')) return;

            const parts = cleanD.split('/');
            if (parts.length !== 3) return;

            const txMonthKey = `${parts[1]}/${parts[2]}`;
            if (txMonthKey !== currentMonthKey) return;

            monthTxs.push(trx);

            if (trx.type === 'income') {
                monthInc += amt;
            } else if (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago') {
                monthExp += amt;
                const cat = (trx.category || '').toLowerCase();
                const descLower = (trx.desc || '').toLowerCase();
                if (cat && CATEGORIES[cat]) {
                    monthCatExpenses[cat] = (monthCatExpenses[cat] || 0) + amt;
                } else if (descLower.includes('makan') || descLower.includes('kopi') || descLower.includes('cafe')) {
                    monthCatExpenses.makan += amt;
                } else if (descLower.includes('belanja') || descLower.includes('beli')) {
                    monthCatExpenses.belanja += amt;
                } else if (descLower.includes('bensin') || descLower.includes('ojek') || descLower.includes('tol') || descLower.includes('parkir')) {
                    monthCatExpenses.transport += amt;
                } else if (descLower.includes('listrik') || descLower.includes('wifi') || descLower.includes('pulsa') || descLower.includes('pdam')) {
                    monthCatExpenses.tagihan += amt;
                } else if (descLower.includes('game') || descLower.includes('bioskop') || descLower.includes('nonton')) {
                    monthCatExpenses.hiburan += amt;
                } else if (descLower.includes('obat') || descLower.includes('dokter') || descLower.includes('klinik')) {
                    monthCatExpenses.kesehatan += amt;
                } else {
                    monthCatExpenses[cat || 'lainnya'] = (monthCatExpenses[cat || 'lainnya'] || 0) + amt;
                }
            }
        });

        const netCashflow = monthInc - monthExp;
        const isSurplus = monthInc >= monthExp;
        const savingsRate = monthInc > 0 ? Math.max(0, ((monthInc - monthExp) / monthInc) * 100) : 0;

        return {
            currentMonthKey,
            monthName,
            monthInc,
            monthExp,
            netCashflow,
            isSurplus,
            savingsRate,
            monthTxs,
            monthCatExpenses,
            warningCategories: []
        };
    }
);

// Filter stores
export const searchQuery = writable('');
export const selectedMonth = writable('all');
export const selectedUserFilter = writable('all');
export const selectedCategoryFilter = writable('all');

// Reactive calculations
export const monthsList = derived(transactions, ($txs) => {
    const set = new Set();
    $txs.forEach(t => {
        const clean = cleanDateStr(t.date);
        if (clean && clean.includes('/')) {
            const parts = clean.split('/');
            if (parts.length === 3) set.add(`${parts[1]}/${parts[2]}`);
        }
    });
    return Array.from(set).sort((a, b) => {
        const [ma, ya] = a.split('/').map(Number);
        const [mb, yb] = b.split('/').map(Number);
        return (yb !== ya) ? yb - ya : mb - ma;
    });
});

export const filteredData = derived(
    [transactions, searchQuery, selectedMonth, selectedUserFilter, selectedCategoryFilter, activeUser, goldPricePerGram, pocketsList],
    ([$txs, $search, $month, $userFilter, $catFilter, $activeUser, $goldPrice, $pockets]) => {
        const goldP = $goldPrice || 1250000;
        const rawPockets = ($pockets && $pockets.length > 0 ? $pockets : DEFAULT_POCKETS);
        const activePockets = rawPockets.filter(p => p.id !== 'bca' && p.id !== 'gopay');
        const balances = {};
        activePockets.forEach(p => {
            balances[normalizePocketId(p.id)] = 0;
        });
        balances.cash = balances.cash || 0;
        balances.tabungan = balances.tabungan || 0;
        balances.simpanan = balances.simpanan || 0;
        balances.tring = balances.tring || 0; // dalam Gram
        balances.jago = balances.jago || 0;

        let totalIncAll = 0, totalExpAll = 0;
        let filteredInc = 0, filteredExp = 0;
        const userExpensesMap = {};
        const userCountsMap = {};
        const catExpensesMap = { makan: 0, belanja: 0, transport: 0, tagihan: 0, hiburan: 0, kesehatan: 0, lainnya: 0 };

        const sorted = [...$txs].sort((a, b) => parseDateToTime(b.date) - parseDateToTime(a.date));
        const filteredList = [];
        const groupedByDate = {};

        sorted.forEach(trx => {
            const amt = Number(trx.amount) || 0;
            const cleanD = cleanDateStr(trx.date);

            // Month Match
            let isMonthMatch = true;
            if ($month !== 'all' && cleanD) {
                const parts = cleanD.split('/');
                if (parts.length === 3 && `${parts[1]}/${parts[2]}` !== $month) isMonthMatch = false;
            }

            // User Match
            let isUserMatch = true;
            if ($userFilter !== 'all') {
                if (trx.userId) {
                    if (trx.userId !== $userFilter) isUserMatch = false;
                } else {
                    const activeId = $activeUser ? $activeUser.id : 'user_rebel';
                    if ($userFilter !== 'user_rebel' && $userFilter !== activeId) isUserMatch = false;
                }
            }

            // Multi-Kantong Balance Calculations
            const hasExplicitPocket = Boolean(trx.pocket && String(trx.pocket).trim() !== '');

            if (trx.type === 'income') {
                totalIncAll += amt;
                const target = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.source && trx.source !== 'pribadi' ? normalizePocketId(trx.source) : 'cash');
                balances[target] = (balances[target] || 0) + amt;
            } else if (trx.type === 'expense') {
                totalExpAll += amt;
                const source = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.source && trx.source !== 'pribadi' ? normalizePocketId(trx.source) : 'cash');
                balances[source] = (balances[source] || 0) - amt;
            } else if (trx.type === 'simpanan') {
                balances.simpanan = (balances.simpanan || 0) + amt;
                const src = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.source === 'cash' ? 'cash' : null);
                if (src && src !== 'simpanan') balances[src] = (balances[src] || 0) - amt;
            } else if (trx.type === 'pribadi') {
                balances.tabungan = (balances.tabungan || 0) + amt;
                const src = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.source === 'cash' ? 'cash' : null);
                if (src && src !== 'tabungan') balances[src] = (balances[src] || 0) - amt;
            } else if (trx.type === 'tring' || trx.type === 'inv_tring') {
                balances.tring = (balances.tring || 0) + amt;
                const src = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.source === 'cash' ? 'cash' : null);
                if (src && src !== 'tring') balances[src] = (balances[src] || 0) - (amt * goldP);
            } else if (trx.type === 'jago' || trx.type === 'inv_jago') {
                balances.jago = (balances.jago || 0) + amt;
                const src = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.source === 'cash' ? 'cash' : null);
                if (src && src !== 'jago') balances[src] = (balances[src] || 0) - amt;
                totalExpAll += amt;
            } else if (trx.type === 'withdraw') {
                const src = normalizePocketId(trx.source || 'tabungan');
                const to = hasExplicitPocket ? normalizePocketId(trx.pocket) : (trx.target ? normalizePocketId(trx.target) : 'cash');
                if (src === 'tring') {
                    balances.tring = (balances.tring || 0) - amt;
                    balances[to] = (balances[to] || 0) + (amt * goldP);
                } else {
                    balances[src] = (balances[src] || 0) - amt;
                    balances[to] = (balances[to] || 0) + amt;
                }
            } else if (trx.type === 'transfer') {
                const from = normalizePocketId(trx.source || trx.pocket || 'cash');
                const to = normalizePocketId(trx.category || trx.target || 'tabungan');

                if (from === 'tring') {
                    balances.tring = (balances.tring || 0) - amt;
                    balances[to] = (balances[to] || 0) + (amt * goldP);
                } else if (to === 'tring') {
                    balances[from] = (balances[from] || 0) - (amt * goldP);
                    balances.tring = (balances.tring || 0) + amt;
                } else {
                    balances[from] = (balances[from] || 0) - amt;
                    balances[to] = (balances[to] || 0) + amt;
                }
            }

            // Filtered Totals
            if (isMonthMatch && isUserMatch) {
                if (trx.type === 'income') filteredInc += amt;
                if (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago') {
                    filteredExp += amt;
                    const cat = (trx.category || '').toLowerCase();
                    const descLower = (trx.desc || '').toLowerCase();
                    if (cat && CATEGORIES[cat]) {
                        catExpensesMap[cat] = (catExpensesMap[cat] || 0) + amt;
                    } else if (descLower.includes('makan') || descLower.includes('kopi') || descLower.includes('cafe')) {
                        catExpensesMap.makan += amt;
                    } else if (descLower.includes('belanja') || descLower.includes('beli')) {
                        catExpensesMap.belanja += amt;
                    } else if (descLower.includes('bensin') || descLower.includes('ojek') || descLower.includes('tol') || descLower.includes('parkir')) {
                        catExpensesMap.transport += amt;
                    } else if (descLower.includes('listrik') || descLower.includes('wifi') || descLower.includes('pulsa') || descLower.includes('pdam')) {
                        catExpensesMap.tagihan += amt;
                    } else if (descLower.includes('game') || descLower.includes('bioskop') || descLower.includes('nonton')) {
                        catExpensesMap.hiburan += amt;
                    } else if (descLower.includes('obat') || descLower.includes('dokter') || descLower.includes('klinik')) {
                        catExpensesMap.kesehatan += amt;
                    } else {
                        catExpensesMap[cat || 'lainnya'] = (catExpensesMap[cat || 'lainnya'] || 0) + amt;
                    }
                }
            }

            // Multi-User Analytics (per user expenses on active month filter)
            if (isMonthMatch && (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago')) {
                const uName = trx.userName || ($activeUser ? $activeUser.name : 'Rebel');
                userExpensesMap[uName] = (userExpensesMap[uName] || 0) + amt;
                userCountsMap[uName] = (userCountsMap[uName] || 0) + 1;
            }

            // Search query filter
            if ($search) {
                const q = $search.toLowerCase();
                const descMatch = (trx.desc || '').toLowerCase().includes(q);
                const userMatch = (trx.userName || '').toLowerCase().includes(q);
                const catMatch = (trx.category || '').toLowerCase().includes(q);
                const pMeta = getPocketMeta(trx.pocket || trx.source);
                const pocketMatch = (pMeta.name || '').toLowerCase().includes(q);
                if (!descMatch && !userMatch && !catMatch && !pocketMatch) return;
            }

            // Category filter
            if ($catFilter && $catFilter !== 'all') {
                const cat = (trx.category || '').toLowerCase();
                let matchesCat = (cat === $catFilter);
                if (!matchesCat && (!cat || cat === 'lainnya')) {
                    const descLower = (trx.desc || '').toLowerCase();
                    if ($catFilter === 'makan' && (descLower.includes('makan') || descLower.includes('kopi') || descLower.includes('cafe'))) matchesCat = true;
                    else if ($catFilter === 'belanja' && (descLower.includes('belanja') || descLower.includes('beli'))) matchesCat = true;
                    else if ($catFilter === 'transport' && (descLower.includes('bensin') || descLower.includes('ojek') || descLower.includes('tol'))) matchesCat = true;
                    else if ($catFilter === 'tagihan' && (descLower.includes('listrik') || descLower.includes('wifi') || descLower.includes('pulsa'))) matchesCat = true;
                    else if ($catFilter === 'hiburan' && (descLower.includes('game') || descLower.includes('bioskop') || descLower.includes('nonton'))) matchesCat = true;
                    else if ($catFilter === 'kesehatan' && (descLower.includes('obat') || descLower.includes('dokter') || descLower.includes('klinik'))) matchesCat = true;
                } else if (!matchesCat) {
                    if ($catFilter === 'investasi' && (trx.type === 'tring' || trx.type === 'jago' || cat === 'investasi')) matchesCat = true;
                    else if ($catFilter === 'gaji' && (cat === 'gaji' || (!cat && trx.type === 'income'))) matchesCat = true;
                }
                if (!matchesCat) return;
            }

            if (!isMonthMatch || !isUserMatch) return;

            filteredList.push(trx);
            if (!groupedByDate[cleanD]) groupedByDate[cleanD] = [];
            groupedByDate[cleanD].push(trx);
        });

        // Calculate Total Portfolio (Assets, Liabilities, Net Worth)
        const totalTrgRp = Math.round((balances.tring || 0) * goldP);
        let assetsTotal = 0;
        let liabilitiesTotal = 0;
        let totalWealth = 0;

        activePockets.forEach(p => {
            const normId = normalizePocketId(p.id);
            const isGold = p.isGram || normId === 'tring';
            const rawBal = isGold ? Math.round((balances[normId] || 0) * goldP) : Math.round(balances[normId] || 0);
            const accType = inferAccountType(p);

            totalWealth += rawBal;
            if (accType === 'Kartu Kredit / PayLater') {
                if (rawBal < 0) liabilitiesTotal += Math.abs(rawBal);
                else assetsTotal += rawBal;
            } else {
                if (rawBal >= 0) assetsTotal += rawBal;
                else liabilitiesTotal += Math.abs(rawBal);
            }
        });

        const netWorth = assetsTotal - liabilitiesTotal;
        const safeTotal = Math.abs(totalWealth) > 0 ? Math.abs(totalWealth) : 1;

        // Build computed pockets with live balances, percentage shares, and target progress
        const computedPockets = activePockets.map(p => {
            const normId = normalizePocketId(p.id);
            const isGoldGram = p.isGram || normId === 'tring';
            const amount = isGoldGram ? Math.round((balances[normId] || 0) * goldP) : Math.round(balances[normId] || 0);
            const extraInfo = isGoldGram ? `${(balances[normId] || 0).toFixed(2)} Gram` : undefined;
            const target = Number(p.target || 0);
            const accType = inferAccountType(p);
            const isLiability = accType === 'Kartu Kredit / PayLater';
            const targetProgress = target > 0 ? Math.min(Math.round((Math.max(0, amount) / target) * 100), 100) : null;
            const share = totalWealth > 0 && amount > 0 ? Math.max(0, Math.min(Math.round((amount / safeTotal) * 100), 100)) : 0;
            return {
                ...p,
                accountType: accType,
                isLiability,
                amount,
                extraInfo,
                target,
                targetProgress,
                share,
                healthStatus: isLiability
                    ? (amount < 0 ? `Tagihan ${formatRp(Math.abs(amount), false)}` : 'Bebas Tagihan')
                    : targetProgress !== null
                      ? (targetProgress >= 100 ? 'Tercapai 🎉' : `${targetProgress}% Target`)
                      : (share >= 15 ? 'Cadangan Aman' : amount > 0 ? 'Aktif' : 'Kosong'),
                healthType: isLiability
                    ? (amount < 0 ? 'warning' : 'safe')
                    : targetProgress !== null
                      ? (targetProgress >= 100 ? 'safe' : 'info')
                      : (share >= 15 ? 'safe' : amount > 0 ? 'info' : 'warning')
            };
        });

        const groupedPockets = ACCOUNT_TYPES.map(type => ({
            type,
            pockets: computedPockets.filter(p => p.accountType === type)
        })).filter(g => g.pockets.length > 0);

        const cash = Math.round(balances.cash || 0);
        const totalGold = totalTrgRp + Math.round(balances.jago || 0);

        const cashShare = computedPockets.find(p => p.id === 'cash')?.share || 0;
        const simShare = computedPockets.find(p => p.id === 'simpanan')?.share || 0;
        const priShare = computedPockets.find(p => normalizePocketId(p.id) === 'tabungan')?.share || 0;
        const trgShare = computedPockets.find(p => p.id === 'tring')?.share || 0;
        const jagShare = computedPockets.find(p => p.id === 'jago')?.share || 0;

        const netCashflow = filteredInc - filteredExp;
        const savingsRate = filteredInc > 0 ? Math.max(0, ((filteredInc - filteredExp) / filteredInc) * 100) : 0;

        // Grouped dates list
        const groupedDates = Object.keys(groupedByDate).map(dateKey => ({
            date: dateKey,
            items: groupedByDate[dateKey]
        }));

        return {
            filteredList,
            groupedDates,
            totals: {
                cash,
                totalSimAll: Math.round(balances.simpanan || 0),
                totalPriAll: Math.round(balances.tabungan || 0),
                totalTrgAll: balances.tring || 0,
                totalTrgRp,
                totalJagAll: Math.round(balances.jago || 0),
                totalWealth,
                assetsTotal,
                liabilitiesTotal,
                netWorth,
                totalGold,
                balances
            },
            shares: { cashShare, simShare, priShare, trgShare, jagShare },
            computedPockets,
            groupedPockets,
            filteredInc,
            filteredExp,
            netCashflow,
            savingsRate,
            userExpensesMap,
            userCountsMap,
            catExpensesMap
        };
    }
);

// Derived store for Category Budget calculations, cycle progress & alert threshold states
export const categoryBudgetSummary = derived(
    [transactions, categoryBudgets, selectedMonth, paydayDate],
    ([$txs, $budgets, $month, $payday]) => {
        const now = new Date();
        const curKey = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
        const activeMonthKey = ($month && $month !== 'all') ? $month : curKey;
        const cycleInfo = getPaydayCycleInfo($payday || 25, now);

        const expenseKeys = ['makan', 'transport', 'belanja', 'tagihan', 'hiburan', 'kesehatan', 'lainnya'];
        const spentByCat = {};
        expenseKeys.forEach(k => { spentByCat[k] = 0; });

        ($txs || []).forEach(trx => {
            if (trx.type !== 'expense' && trx.type !== 'jago' && trx.type !== 'inv_jago') return;
            const cleanD = cleanDateStr(trx.date);
            if (!cleanD || !cleanD.includes('/')) return;
            const parts = cleanD.split('/');
            if (parts.length !== 3) return;
            if (`${parts[1]}/${parts[2]}` !== activeMonthKey) return;

            const amt = toSafeInt(trx.amount);
            const cat = String(trx.category || '').toLowerCase();
            if (spentByCat[cat] !== undefined) {
                spentByCat[cat] += amt;
            } else {
                spentByCat.lainnya += amt;
            }
        });

        const monthMap = ($budgets?.monthly && $budgets.monthly[activeMonthKey]) || {};
        const baseMap = $budgets?.base || DEFAULT_BUDGETS.base;

        let totalLimit = 0;
        let totalSpent = 0;

        const items = expenseKeys.map(key => {
            const meta = CATEGORIES[key] || { name: key, icon: '📦', color: '#64748b', pillar: 'wants' };
            const limit = toSafeInt(monthMap[key] !== undefined ? monthMap[key] : (baseMap[key] !== undefined ? baseMap[key] : meta.budgetLimit || 0));
            const spent = toSafeInt(spentByCat[key] || 0);
            const remaining = limit - spent;
            const percentage = limit > 0 ? Math.round((spent / limit) * 100) : (spent > 0 ? 100 : 0);
            const isOver = limit > 0 ? spent > limit : spent > 0;
            const isWarning = !isOver && limit > 0 && percentage >= 80;

            totalLimit += limit;
            totalSpent += spent;

            return {
                key,
                name: meta.name,
                icon: meta.icon,
                color: meta.color,
                pillar: meta.pillar || 'wants',
                limit,
                spent,
                remaining,
                percentage,
                isOver,
                isWarning
            };
        });

        const sortedItems = [...items].sort((a, b) => b.percentage - a.percentage);
        const totalRemaining = totalLimit - totalSpent;
        const totalPercentage = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
        const dailySafeToSpend = totalRemaining > 0
            ? Math.round(totalRemaining / Math.max(1, cycleInfo.daysRemaining))
            : 0;

        return {
            activeMonthKey,
            cycleInfo,
            items,
            sortedItems,
            totalLimit,
            totalSpent,
            totalRemaining,
            totalPercentage,
            dailySafeToSpend,
            isOverallOverbudget: totalLimit > 0 && totalSpent > totalLimit,
            overbudgetCategories: items.filter(i => i.isOver),
            warningCategories: items.filter(i => i.isWarning)
        };
    }
);

// Transaction CRUD actions (Google Spreadsheet as single source of truth)
export async function addTransaction(txData) {
    const active = get(activeUser);
    const d = new Date();
    const todayStr = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const timeStr = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const finalDate = txData.date ? cleanDateStr(txData.date) : todayStr;
    const pocket = txData.pocket || txData.source || 'cash';
    const pMeta = getPocketMeta(pocket);
    const isGramTx = txData.type === 'tring' || (txData.type === 'withdraw' && txData.source === 'tring');
    const safeAmount = isGramTx
        ? Math.max(0, Number(txData.amount) || 0)
        : toSafeInt(txData.amount);
    const categoryKey = txData.category || 'makan';

    const newTrx = {
        id: Math.floor(100000 + Math.random() * 900000).toString(),
        date: finalDate,
        time: sanitizeText(txData.time || timeStr, 10),
        desc: sanitizeText(txData.desc || 'Transaksi', 140),
        notes: sanitizeText(txData.notes || '', 300),
        tags: normalizeTags(txData.tags || []),
        subCategory: sanitizeText(txData.subCategory || '', 60),
        isReconciliation: Boolean(txData.isReconciliation),
        wallet_type: inferAccountType(pMeta),
        budget_pillar: CATEGORIES[categoryKey]?.pillar || 'wants',
        amount: safeAmount,
        type: txData.type,
        pocket: pocket,
        source: txData.source || pocket,
        category: categoryKey,
        userId: txData.userId || (active ? active.id : 'user_rebel'),
        userName: txData.userName || (active ? active.name : 'Rebel')
    };

    updateSyncIndicator(true);
    try {
        await runSerializedWrite(() => postToSheet({ action: 'add', ...newTrx }));
        transactions.update(list => [newTrx, ...list]);
        updateSyncIndicator(false);

        if (!txData.silent) {
            try {
                confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
            } catch (e) {}
            showToast(`Transaksi <b>"${newTrx.desc}"</b> (${pMeta.name}) tersimpan di Google Spreadsheet!`, 'success', '💰');
        }
        return newTrx;
    } catch (err) {
        updateSyncIndicator(false, err?.message || 'Gagal simpan');
        showToast(`Gagal menyimpan transaksi ke Google Spreadsheet: ${err?.message || 'Error'}`, 'error', '❌');
        throw err;
    }
}

export async function editTransaction(id, updatedFields) {
    const currentList = get(transactions) || [];
    const existing = currentList.find(t => String(t.id) === String(id));
    if (!existing) return null;

    const sanitizedFields = { ...updatedFields };
    if (sanitizedFields.desc !== undefined) sanitizedFields.desc = sanitizeText(sanitizedFields.desc, 140);
    if (sanitizedFields.notes !== undefined) sanitizedFields.notes = sanitizeText(sanitizedFields.notes, 300);
    if (sanitizedFields.tags !== undefined) sanitizedFields.tags = normalizeTags(sanitizedFields.tags);

    const target = { ...existing, ...sanitizedFields };
    if (updatedFields.pocket && !updatedFields.source) {
        target.source = updatedFields.pocket;
    } else if (updatedFields.source && !updatedFields.pocket) {
        target.pocket = updatedFields.source;
    }
    const pMeta = getPocketMeta(target.pocket || target.source || 'cash');
    target.wallet_type = inferAccountType(pMeta);
    target.budget_pillar = CATEGORIES[target.category]?.pillar || target.budget_pillar || 'wants';

    updateSyncIndicator(true);
    try {
        await runSerializedWrite(async () => {
            await postToSheet({ action: 'delete', id });
            await postToSheet({ action: 'add', ...target });
        });
        transactions.update(list => list.map(t => (String(t.id) === String(id) ? target : t)));
        updateSyncIndicator(false);
        showToast('Transaksi berhasil diperbarui di Google Spreadsheet.', 'success', '✏️');
        return target;
    } catch (err) {
        updateSyncIndicator(false, err?.message || 'Gagal ubah');
        showToast(`Gagal memperbarui transaksi di Google Spreadsheet: ${err?.message || 'Error'}`, 'error', '❌');
        throw err;
    }
}

export async function deleteTransaction(id) {
    updateSyncIndicator(true);
    try {
        await runSerializedWrite(() => postToSheet({ action: 'delete', id }));
        transactions.update(list => list.filter(t => String(t.id) !== String(id)));
        updateSyncIndicator(false);
        showToast('Transaksi telah dihapus dari Google Spreadsheet.', 'info', '🗑️');
    } catch (err) {
        updateSyncIndicator(false, err?.message || 'Gagal hapus');
        showToast(`Gagal menghapus transaksi di Google Spreadsheet: ${err?.message || 'Error'}`, 'error', '❌');
        throw err;
    }
}

export async function transferPockets(fromPocket, toPocket, amount, customDesc, adminFee = 0, txDate = null) {
    if (fromPocket === toPocket) {
        showToast('Kantong sumber dan tujuan tidak boleh sama!', 'error', '⚠️');
        return;
    }
    const fromMeta = getPocketMeta(fromPocket);
    const toMeta = getPocketMeta(toPocket);

    const d = new Date();
    const dStr = txDate ? cleanDateStr(txDate) : (String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear());
    const timeStr = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const active = get(activeUser);

    const isGram = (fromPocket === 'tring' || toPocket === 'tring');
    const safeAmt = isGram ? Math.max(0, Number(amount) || 0) : toSafeInt(amount);
    const safeFee = toSafeInt(adminFee);
    const displayAmt = isGram ? `${safeAmt} Gr` : formatRp(safeAmt);

    const newTrx = {
        id: Math.floor(100000 + Math.random() * 900000).toString(),
        date: dStr,
        time: timeStr,
        desc: sanitizeText(customDesc || `Pindah: ${fromMeta.name} ➔ ${toMeta.name}`, 140),
        amount: safeAmt,
        adminFee: safeFee,
        type: 'transfer',
        source: fromPocket,
        category: toPocket,
        pocket: toPocket,
        wallet_type: inferAccountType(fromMeta),
        budget_pillar: 'transfer',
        userId: active ? active.id : 'user_rebel',
        userName: active ? active.name : 'Rebel'
    };

    const batch = [newTrx];

    // Log optional Admin / Transfer Fee cleanly as an expense from source pocket
    let feeTrx = null;
    if (safeFee > 0) {
        feeTrx = {
            id: Math.floor(100000 + Math.random() * 900000).toString(),
            date: dStr,
            time: timeStr,
            desc: sanitizeText(`Biaya Admin Transfer (${fromMeta.name} ➔ ${toMeta.name})`, 140),
            amount: safeFee,
            type: 'expense',
            pocket: fromPocket,
            source: fromPocket,
            category: 'tagihan',
            subCategory: 'Biaya Admin',
            wallet_type: inferAccountType(fromMeta),
            budget_pillar: 'needs',
            userId: active ? active.id : 'user_rebel',
            userName: active ? active.name : 'Rebel'
        };
        batch.unshift(feeTrx);
    }

    updateSyncIndicator(true);
    try {
        await runSerializedWrite(async () => {
            await postToSheet({ action: 'add', ...newTrx });
            if (feeTrx) {
                await postToSheet({ action: 'add', ...feeTrx });
            }
        });
        transactions.update(list => [...batch, ...list]);
        updateSyncIndicator(false);

        const feeSuffix = safeFee > 0 ? ` (+ Biaya Admin ${formatRp(safeFee)})` : '';
        showToast(`Transfer <b>${displayAmt}</b> dari <b>${fromMeta.name}</b> ke <b>${toMeta.name}</b> tersimpan di Spreadsheet${feeSuffix}!`, 'success', '⇄');
    } catch (err) {
        updateSyncIndicator(false, err?.message || 'Gagal transfer');
        showToast(`Gagal menyimpan transfer ke Google Spreadsheet: ${err?.message || 'Error'}`, 'error', '❌');
        throw err;
    }
}

export async function reconcilePocketBalance(pocketId, actualBalance, note = '') {
    const data = get(filteredData);
    const normId = normalizePocketId(pocketId);
    const pocketMeta = getPocketMeta(normId);
    const isGram = Boolean(pocketMeta.isGram || normId === 'tring');
    const currentRaw = data?.totals?.balances?.[normId] || 0;

    if (isGram) {
        const targetGram = Math.max(0, Number(actualBalance) || 0);
        const delta = Number((targetGram - currentRaw).toFixed(4));
        if (Math.abs(delta) < 0.001) {
            showToast('Saldo emas sudah sesuai, tidak ada penyesuaian.', 'info', '✅');
            return null;
        }
        return await addTransaction({
            type: delta > 0 ? 'tring' : 'withdraw',
            amount: Math.abs(delta),
            pocket: normId,
            source: normId,
            category: 'investasi',
            desc: sanitizeText(note || `Sesuaikan Saldo ${pocketMeta.name}`, 140),
            isReconciliation: true
        });
    }

    const targetInt = toSafeInt(actualBalance, true);
    const currentInt = Math.round(currentRaw);
    const delta = targetInt - currentInt;
    if (delta === 0) {
        showToast('Saldo dompet sudah sesuai, tidak ada penyesuaian.', 'info', '✅');
        return null;
    }

    return await addTransaction({
        type: delta > 0 ? 'income' : 'expense',
        amount: Math.abs(delta),
        pocket: normId,
        source: normId,
        category: 'lainnya',
        subCategory: 'Penyesuaian Saldo',
        desc: sanitizeText(note || `Sesuaikan Saldo ${pocketMeta.name}`, 140),
        isReconciliation: true
    });
}

export async function importTransactionsBatch(rows, targetPocket = 'cash') {
    if (!Array.isArray(rows) || rows.length === 0) return 0;
    const active = get(activeUser);
    const existing = get(transactions) || [];
    const sigSet = new Set(
        existing.map(t => `${cleanDateStr(t.date)}|${String(t.desc || '').toLowerCase()}|${toSafeInt(t.amount)}|${t.type}`)
    );
    const pMeta = getPocketMeta(targetPocket);
    const walletType = inferAccountType(pMeta);

    const toInsert = [];
    for (const r of rows) {
        const dateClean = cleanDateStr(r.date);
        const descClean = sanitizeText(r.desc || 'Impor Mutasi', 140);
        const amtClean = toSafeInt(r.amount);
        const typeClean = r.type === 'income' ? 'income' : 'expense';
        if (amtClean <= 0) continue;

        const sig = `${dateClean}|${descClean.toLowerCase()}|${amtClean}|${typeClean}`;
        if (sigSet.has(sig)) continue;
        sigSet.add(sig);

        const catKey = r.category || (typeClean === 'income' ? 'gaji' : 'lainnya');
        toInsert.push({
            id: Math.floor(100000 + Math.random() * 900000).toString(),
            date: dateClean,
            time: '12:00',
            desc: descClean,
            amount: amtClean,
            type: typeClean,
            pocket: targetPocket,
            source: targetPocket,
            category: catKey,
            wallet_type: walletType,
            budget_pillar: CATEGORIES[catKey]?.pillar || (typeClean === 'income' ? 'income' : 'wants'),
            tags: ['import_csv'],
            userId: active ? active.id : 'user_rebel',
            userName: active ? active.name : 'Rebel'
        });
    }

    if (toInsert.length === 0) {
        showToast('Semua baris sudah tercatat (duplikat dilewati).', 'info', 'ℹ️');
        return 0;
    }

    updateSyncIndicator(true);
    let insertedCount = 0;
    try {
        await runSerializedWrite(async () => {
            for (const trx of toInsert) {
                await postToSheet({ action: 'add', ...trx });
                transactions.update(list => [trx, ...list]);
                insertedCount++;
            }
        });
        updateSyncIndicator(false);
        showToast(`${insertedCount} transaksi CSV berhasil diimpor ke Google Spreadsheet!`, 'success', '📥');
        return insertedCount;
    } catch (err) {
        updateSyncIndicator(false, err?.message || 'Gagal impor');
        showToast(`Impor terhenti (${insertedCount}/${toInsert.length} tersimpan): ${err?.message || 'Error'}`, 'error', '❌');
        throw err;
    }
}

export function exportToCSV() {
    const list = get(transactions);
    if (!list || list.length === 0) {
        showToast('Belum ada data transaksi untuk diekspor.', 'warning', '⚠️');
        return;
    }
    const sanitizeCsvField = (val) => {
        if (val === null || val === undefined) return '""';
        let str = String(val).replace(/"/g, '""');
        if (['=', '+', '-', '@', '\t', '\r'].includes(str.charAt(0))) {
            str = "'" + str;
        }
        return `"${str}"`;
    };

    let csvContent = '\uFEFFID,Tanggal,Keterangan,Nominal,Tipe,Sumber,Kantong,Kategori,Pengguna\n';
    list.forEach(row => {
        csvContent += `${sanitizeCsvField(row.id)},${sanitizeCsvField(row.date)},${sanitizeCsvField(row.desc)},${sanitizeCsvField(row.amount)},${sanitizeCsvField(row.type)},${sanitizeCsvField(row.source || '-')},${sanitizeCsvField(row.pocket || row.source || '-')},${sanitizeCsvField(row.category || '-')},${sanitizeCsvField(row.userName || 'User')}\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Rekap_Keuangan_Personal_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('File CSV berhasil diunduh.', 'success', '📥');
}

export function exportDatabaseJSON() {
    try {
        const u = get(activeUser);
        const data = {
            version: '1.3',
            exportedAt: new Date().toISOString(),
            user: u ? { id: u.id, name: u.name, email: u.email } : null,
            transactions: get(transactions) || [],
            pockets: get(pocketsList) || [],
            financialGoals: get(financialGoals) || {},
            categoryBudgets: get(categoryBudgets) || DEFAULT_BUDGETS,
            recurringTransactions: get(cloudRecurringData) || [],
            goldPrice: get(goldPricePerGram) || 1250000
        };

        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `PersonalOS_Backup_${new Date().toISOString().split('T')[0]}.json`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        try {
            confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
        } catch (e) {}
        showToast('Backup lengkap (JSON) berhasil diunduh.', 'success', '💾');
    } catch (err) {
        console.error('Export JSON error:', err);
        showToast('Gagal mengekspor backup JSON: ' + err.message, 'error', '❌');
    }
}

export async function importDatabaseJSON(jsonString) {
    try {
        const data = JSON.parse(jsonString);
        if (!data || typeof data !== 'object') {
            throw new Error('Format JSON tidak valid.');
        }

        if (Array.isArray(data.pockets) && data.pockets.length > 0) {
            await savePockets(data.pockets);
        }

        const nextBudgets = data.categoryBudgets && typeof data.categoryBudgets === 'object'
            ? ((data.categoryBudgets.base || data.categoryBudgets.monthly)
                ? data.categoryBudgets
                : { base: data.categoryBudgets, monthly: {} })
            : get(categoryBudgets);

        const nextGoals = data.financialGoals && typeof data.financialGoals === 'object'
            ? data.financialGoals
            : get(financialGoals);

        const nextGold = data.goldPrice && !isNaN(data.goldPrice)
            ? Number(data.goldPrice)
            : get(goldPricePerGram);

        const bundle = buildBudgetConfigBundle({
            categoryBudgets: nextBudgets,
            financialGoals: nextGoals,
            goldPricePerGram: nextGold
        });
        await saveCloudConfig(SYS_BUDGETS_ID, 'budgets', bundle);
        categoryBudgets.set(nextBudgets);
        financialGoals.set(nextGoals);
        goldPricePerGram.set(nextGold);

        if (Array.isArray(data.recurringTransactions)) {
            await saveCloudConfig(SYS_RECURRING_ID, 'recurring', data.recurringTransactions);
            cloudRecurringData.set(data.recurringTransactions);
        }

        if (Array.isArray(data.transactions) && data.transactions.length > 0) {
            const existingIds = new Set((get(transactions) || []).map(t => String(t.id)));
            for (const trx of data.transactions) {
                if (!trx || existingIds.has(String(trx.id))) continue;
                await runSerializedWrite(() => postToSheet({ action: 'add', ...trx }));
            }
            await syncTransactionsFromSheet(false);
        }

        try {
            confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
        } catch (e) {}
        showToast('Data backup JSON berhasil diimpor ke Google Spreadsheet!', 'success', '🎉');
        return true;
    } catch (err) {
        console.error('Import JSON error:', err);
        showToast('Gagal memulihkan backup: ' + err.message, 'error', '❌');
        return false;
    }
}

// User-change & online listeners (purely cloud-synced)
if (typeof window !== 'undefined') {
    window.addEventListener('active-user-changed', () => {
        updateSyncIndicator();
        syncTransactionsFromSheet();
    });

    window.addEventListener('app-logged-in', () => {
        fetchLiveGoldPrice();
        syncTransactionsFromSheet();
    });

    window.addEventListener('online', () => {
        updateSyncIndicator();
        showToast('🌐 Terhubung kembali ke internet! Menyinkronkan Google Spreadsheet...', 'info', '🔄');
        syncTransactionsFromSheet();
    });

    window.addEventListener('offline', () => {
        updateSyncIndicator();
        showToast('📡 Koneksi internet terputus. Google Spreadsheet membutuhkan koneksi internet.', 'warning', '⚠️');
    });
}
