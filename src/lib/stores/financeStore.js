import { writable, derived, get } from 'svelte/store';
import CryptoJS from 'crypto-js';
import confetti from 'canvas-confetti';
import { activeUser, currentSessionKey } from './authStore.js';
import { showToast, privacyMode } from './uiStore.js';
import {
    toSafeInt,
    formatRpSafe,
    sanitizeText,
    normalizeTags,
    getPaydayCycleInfo
} from '../utils/financeHelpers.js';

export const SHEET_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwFKHf1Kakb71JXiZ2lB0JTN24p2kyKOwPvNx_ZwxLSRZamk3ujWtBFOqPhpx8aWZXHLA/exec';
export const SHEET_TOKEN = 'RebelAman2026';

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

function runSafeDataMigration() {
    if (typeof localStorage === 'undefined') return;
    try {
        const ver = Number(localStorage.getItem('ark_schema_version') || '1');
        if (ver >= 2) return;

        // Preserve non-destructive snapshot before migrating schema metadata
        if (!localStorage.getItem('ark_pre_v2_backup')) {
            const backup = {
                backedUpAt: new Date().toISOString(),
                pockets: localStorage.getItem('app_pockets_list'),
                legacyDb: localStorage.getItem('keuangan_secure_db'),
                budgets: localStorage.getItem('category_budgets_default')
            };
            localStorage.setItem('ark_pre_v2_backup', JSON.stringify(backup));
        }

        const rawPockets = localStorage.getItem('app_pockets_list');
        if (rawPockets) {
            const parsed = JSON.parse(rawPockets);
            if (Array.isArray(parsed) && parsed.length > 0) {
                const migrated = parsed.map((p) => ({
                    ...p,
                    accountType: inferAccountType(p)
                }));
                localStorage.setItem('app_pockets_list', JSON.stringify(migrated));
            }
        }
        localStorage.setItem('ark_schema_version', '2');
    } catch (e) {
        console.warn('Schema migration notice:', e);
    }
}

runSafeDataMigration();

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

function loadPocketsFromLocal() {
    try {
        const raw = localStorage.getItem('app_pockets_list');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                const cleaned = parsed
                    .filter(p => p.id !== 'bca' && p.id !== 'gopay')
                    .map(p => ({ ...p, accountType: inferAccountType(p) }));
                if (cleaned.length > 0) return cleaned;
            }
        }
    } catch (e) {}
    return DEFAULT_POCKETS;
}

export const pocketsList = writable(loadPocketsFromLocal());

export function savePockets(list) {
    const normalized = (list || []).map(p => ({ ...p, accountType: inferAccountType(p) }));
    pocketsList.set(normalized);
    try {
        localStorage.setItem('app_pockets_list', JSON.stringify(normalized));
    } catch (e) {}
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
    savePockets(updated);

    // If initial balance was specified, record initial balance (for liability, negative unpaid bill)
    if (initialBal > 0) {
        await addTransaction({
            type: isLiability ? 'expense' : 'income',
            amount: initialBal,
            pocket: uniqueId,
            source: uniqueId,
            desc: isLiability ? `Tagihan Awal ${rawName}` : `Saldo Awal ${rawName}`,
            category: isLiability ? 'tagihan' : 'gaji'
        });
    }

    try {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
    } catch (e) {}
    showToast(`Dompet "${rawName}" berhasil dibuat!`, 'success', newPocket.icon);
    return newPocket;
}

export function deleteCustomPocket(pocketId) {
    const current = get(pocketsList) || DEFAULT_POCKETS;
    const target = current.find(p => p.id === pocketId);
    if (!target) return;
    const updated = current.filter(p => p.id !== pocketId);
    savePockets(updated);
    showToast(`Kantong "${target.name}" telah dihapus.`, 'info', '🗑️');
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

// Target Finansial & Harga Emas
const defaultGoals = { wealthGoal: 50000000, goldGoal: 10000000 };
let storedGoals = defaultGoals;
try {
    const raw = localStorage.getItem('financialGoals');
    if (raw) storedGoals = JSON.parse(raw);
} catch (e) {}
export const financialGoals = writable(storedGoals);

export const goldPricePerGram = writable(parseFloat(localStorage.getItem('goldPricePerGram')) || 1250000);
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

function getCategoryBudgetsKey() {
    const u = get(activeUser);
    return u ? `category_budgets_${u.id}` : 'category_budgets_default';
}

export function loadCategoryBudgetsFromLocal() {
    try {
        const key = getCategoryBudgetsKey();
        const raw = (typeof localStorage !== 'undefined' && localStorage.getItem(key)) ||
                    (typeof localStorage !== 'undefined' && localStorage.getItem('category_budgets_default'));
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                if (parsed.base || parsed.monthly) {
                    return {
                        base: { ...DEFAULT_BUDGETS.base, ...(parsed.base || {}) },
                        monthly: parsed.monthly || {}
                    };
                }
                // Handle legacy flat object format
                return {
                    base: { ...DEFAULT_BUDGETS.base, ...parsed },
                    monthly: {}
                };
            }
        }
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULT_BUDGETS));
}

export const categoryBudgets = writable(loadCategoryBudgetsFromLocal());

export function saveCategoryBudgets(data) {
    categoryBudgets.set(data);
    try {
        const key = getCategoryBudgetsKey();
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(key, JSON.stringify(data));
            localStorage.setItem('category_budgets_default', JSON.stringify(data));
        }
    } catch (e) {}
}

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

export function updateCategoryBudget(catKey, amount, month = null) {
    const num = Math.max(0, Number(amount) || 0);
    categoryBudgets.update(state => {
        const next = {
            base: { ...(state?.base || DEFAULT_BUDGETS.base) },
            monthly: { ...(state?.monthly || {}) }
        };
        if (month && month !== 'all') {
            next.monthly[month] = { ...(next.monthly[month] || {}), [catKey]: num };
        } else {
            next.base[catKey] = num;
        }
        saveCategoryBudgets(next);
        return next;
    });
}

export function updateMonthlyBudgets(budgetMap, month = null) {
    categoryBudgets.update(state => {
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
        saveCategoryBudgets(next);
        return next;
    });
    showToast('Batas anggaran bulanan berhasil disimpan!', 'success', '🎯');
}

export function resetCategoryBudgets(month = null) {
    categoryBudgets.update(state => {
        const next = {
            base: { ...DEFAULT_BUDGETS.base },
            monthly: { ...(state?.monthly || {}) }
        };
        if (month && month !== 'all') {
            delete next.monthly[month];
        }
        saveCategoryBudgets(next);
        return next;
    });
    showToast('Batas anggaran dikembalikan ke standar!', 'info', '🔄');
}

export function copyPreviousMonthBudget(targetMonthKey) {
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

    categoryBudgets.update(curr => {
        const next = {
            base: { ...(curr?.base || DEFAULT_BUDGETS.base) },
            monthly: { ...(curr?.monthly || {}) }
        };
        next.monthly[targetMonthKey] = { ...sourceMap };
        saveCategoryBudgets(next);
        return next;
    });
    showToast(`Budget periode ${prevKey} berhasil disalin ke ${targetMonthKey}!`, 'success', '📋');
    return true;
}

// Configurable Payday Date (1-31) per user
function getPaydayKey() {
    const u = get(activeUser);
    return u ? `ark_payday_date_${u.id}` : 'ark_payday_date_default';
}

function loadPaydayDate() {
    try {
        const raw = typeof localStorage !== 'undefined' && (localStorage.getItem(getPaydayKey()) || localStorage.getItem('ark_payday_date_default'));
        const num = parseInt(raw, 10);
        if (num >= 1 && num <= 31) return num;
    } catch (e) {}
    return 25;
}

export const paydayDate = writable(loadPaydayDate());

export function savePaydayDate(day) {
    const clamped = Math.min(31, Math.max(1, Math.round(Number(day) || 25)));
    paydayDate.set(clamped);
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(getPaydayKey(), String(clamped));
            localStorage.setItem('ark_payday_date_default', String(clamped));
        }
    } catch (e) {}
    showToast(`Tanggal gajian disetel ke tanggal ${clamped} setiap bulan.`, 'success', '📅');
}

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

function getBudgetPlanKey() {
    const u = get(activeUser);
    return u ? `ark_budget_plan_${u.id}` : 'ark_budget_plan_default';
}

function loadBudgetPlan() {
    try {
        const raw = typeof localStorage !== 'undefined' && (localStorage.getItem(getBudgetPlanKey()) || localStorage.getItem('ark_budget_plan_default'));
        if (raw) {
            return { ...DEFAULT_BUDGET_PLAN, ...JSON.parse(raw) };
        }
    } catch (e) {}
    return { ...DEFAULT_BUDGET_PLAN };
}

export const budgetPlan = writable(loadBudgetPlan());

export function saveBudgetPlan(plan) {
    const clean = { ...DEFAULT_BUDGET_PLAN, ...plan };
    budgetPlan.set(clean);
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(getBudgetPlanKey(), JSON.stringify(clean));
            localStorage.setItem('ark_budget_plan_default', JSON.stringify(clean));
        }
    } catch (e) {}
}

// Storage helpers
function getUserStorageKey() {
    const u = get(activeUser);
    return u ? `keuangan_db_${u.id}` : 'keuangan_secure_db';
}

function getOfflineQueueKey() {
    const u = get(activeUser);
    return u ? `offline_queue_${u.id}` : 'offline_queue_default';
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

// Local Storage Load
export function loadFromLocal() {
    const key = getUserStorageKey();
    const sk = get(currentSessionKey) ||
               (typeof localStorage !== 'undefined' && localStorage.getItem('appEncryptionKey')) ||
               (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('appEncryptionKey'));
    let stored = localStorage.getItem(key);
    const u = get(activeUser);
    // Only fallback to legacy database if active user is default/rebel (prevent contaminating newly created profiles)
    if (!stored && (!u || u.id === 'user_rebel')) {
        stored = localStorage.getItem('keuangan_secure_db');
    }
    if (!stored) return [];

    const trimmed = stored.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        try {
            return JSON.parse(trimmed);
        } catch (e) {}
    }

    if (sk) {
        try {
            const bytes = CryptoJS.AES.decrypt(stored, sk);
            const decrypted = bytes.toString(CryptoJS.enc.Utf8);
            if (decrypted) return JSON.parse(decrypted);
        } catch (e) {}
    }

    try {
        return JSON.parse(stored);
    } catch (e) {
        return [];
    }
}

// Local Storage Save
export function saveToLocal(txs) {
    const key = getUserStorageKey();
    const sk = get(currentSessionKey) ||
               (typeof localStorage !== 'undefined' && localStorage.getItem('appEncryptionKey')) ||
               (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('appEncryptionKey'));
    if (sk) {
        try {
            const encrypted = CryptoJS.AES.encrypt(JSON.stringify(txs), sk).toString();
            localStorage.setItem(key, encrypted);
        } catch (e) {
            localStorage.setItem(key, JSON.stringify(txs));
        }
    } else {
        localStorage.setItem(key, JSON.stringify(txs));
    }
    // Backup legacy
    try {
        localStorage.setItem('keuangan_secure_db', JSON.stringify(txs));
    } catch (e) {}
}

// Raw transactions store
export const transactions = writable(loadFromLocal());

// Sync Status & Offline Queue
export const syncStatus = writable({ text: 'Cloud Sync', dotClass: 'green', statusClass: 'online', isUploading: false });

export function getOfflineQueue() {
    try {
        const stored = localStorage.getItem(getOfflineQueueKey());
        if (stored) return JSON.parse(stored) || [];
    } catch (e) {}
    return [];
}

export const offlineQueue = writable(getOfflineQueue());

export function refreshOfflineQueue() {
    offlineQueue.set(getOfflineQueue());
    updateSyncIndicator();
}

export function saveOfflineQueue(queue) {
    try {
        localStorage.setItem(getOfflineQueueKey(), JSON.stringify(queue));
    } catch (e) {}
    offlineQueue.set(queue);
    updateSyncIndicator();
}

export function enqueueOfflineAction(action, trx) {
    const queue = getOfflineQueue();
    queue.push({
        id: 'sync_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        action,
        trx: { ...trx },
        timestamp: Date.now()
    });
    saveOfflineQueue(queue);

    if (navigator.onLine) {
        processOfflineQueue();
    } else {
        showToast('💾 Disimpan di antrean offline. Otomatis dikirim saat ada internet.', 'warning', '📡');
    }
}

export function deleteOfflineQueueItem(queueItemId, removeFromLocalTransactions = true) {
    const queue = getOfflineQueue();
    const itemToDelete = queue.find(q => q.id === queueItemId);
    const updated = queue.filter(q => q.id !== queueItemId);
    saveOfflineQueue(updated);

    if (removeFromLocalTransactions && itemToDelete?.trx?.id && itemToDelete.action === 'add') {
        transactions.update(list => list.filter(t => t.id !== itemToDelete.trx.id));
    }
    showToast('Item antrean berhasil dihapus.', 'info', '🗑️');
    return updated;
}

export function updateOfflineQueueItem(queueItemId, updatedFields) {
    const queue = getOfflineQueue();
    const index = queue.findIndex(q => q.id === queueItemId);
    if (index === -1) return false;

    const currentItem = queue[index];
    if (currentItem.trx) {
        currentItem.trx = { ...currentItem.trx, ...updatedFields };
        if (currentItem.trx.id) {
            transactions.update(list => list.map(t => t.id === currentItem.trx.id ? { ...t, ...updatedFields } : t));
        }
    }
    saveOfflineQueue(queue);
    showToast('Data transaksi antrean berhasil diperbarui.', 'success', '✏️');
    return true;
}

export async function forceSyncOfflineQueue() {
    const queue = getOfflineQueue();
    if (queue.length === 0) {
        showToast('Antrean kosong, semua data telah tersinkronisasi.', 'info', '✨');
        return { success: true, count: 0 };
    }
    if (!navigator.onLine) {
        showToast('Koneksi internet tidak terdeteksi. Hubungkan ke jaringan lalu coba lagi.', 'warning', '📡');
        return { success: false, offline: true };
    }
    showToast(`Memaksa sinkronisasi ${queue.length} antrean transaksi...`, 'info', '☁️');
    await processOfflineQueue();
    const remaining = getOfflineQueue();
    if (remaining.length === 0) {
        showToast('✅ Semua antrean berhasil terkirim ke spreadsheet!', 'success', '🎉');
        return { success: true, count: queue.length };
    } else {
        showToast(`⚠️ Masih tersisa ${remaining.length} item antrean. Periksa koneksi atau URL Apps Script.`, 'warning', '⚠️');
        return { success: false, remaining: remaining.length };
    }
}

export function addTestOfflineItem() {
    const now = new Date();
    const dStr = String(now.getDate()).padStart(2, '0') + '/' + String(now.getMonth() + 1).padStart(2, '0') + '/' + now.getFullYear();
    const testTrx = {
        id: 'test_off_' + Date.now(),
        type: 'expense',
        desc: 'Uji Coba Offline Queue',
        amount: 35000,
        category: 'makan',
        pocket: 'cash',
        date: dStr,
        userProfile: 'default'
    };
    enqueueOfflineAction('add', testTrx);
    showToast('Item uji coba antrean offline berhasil ditambahkan!', 'success', '🧪');
}

let isProcessingQueue = false;
export async function processOfflineQueue() {
    if (isProcessingQueue || !navigator.onLine) {
        updateSyncIndicator();
        return;
    }
    const queue = getOfflineQueue();
    if (queue.length === 0) {
        updateSyncIndicator();
        return;
    }

    isProcessingQueue = true;
    updateSyncIndicator(true);

    const config = getUserSpreadsheetConfig();
    let successCount = 0;

    while (queue.length > 0 && navigator.onLine) {
        const item = queue[0];
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 20000);

            const payload = {
                action: item.action,
                token: config.token,
                ...item.trx
            };

            const res = await fetch(config.url, {
                method: 'POST',
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (res.ok) {
                queue.shift();
                saveOfflineQueue(queue);
                successCount++;
            } else {
                break;
            }
        } catch (err) {
            break;
        }
    }

    isProcessingQueue = false;
    updateSyncIndicator();

    if (successCount > 0 && queue.length === 0) {
        showToast(`✅ ${successCount} transaksi offline berhasil diunggah ke Google Spreadsheet!`, 'success', '☁️');
    }
}

export function clearOfflineQueue() {
    saveOfflineQueue([]);
    showToast('Seluruh antrean offline berhasil dibersihkan.', 'success', '🧹');
}

export function updateSyncIndicator(uploading = false) {
    const queue = getOfflineQueue();
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const config = getUserSpreadsheetConfig();

    let text = 'Tersinkron';
    let dotClass = 'green';
    let statusClass = 'online';

    if (uploading) {
        text = `Mengunggah (${queue.length})...`;
        dotClass = 'blue rotating';
        statusClass = 'syncing';
    } else if (!isOnline) {
        text = queue.length > 0 ? `Offline (${queue.length} antri)` : 'Offline';
        dotClass = 'yellow';
        statusClass = 'offline';
    } else if (queue.length > 0) {
        text = `Ada ${queue.length} antri`;
        dotClass = 'yellow';
        statusClass = 'pending';
    } else {
        text = config.isCustom ? 'Spreadsheet Pribadi' : 'Cloud Sync Aktif';
        dotClass = 'green';
        statusClass = 'online';
    }

    syncStatus.set({
        text,
        dotClass,
        statusClass,
        isUploading: uploading,
        queueCount: queue.length,
        isOnline: Boolean(isOnline),
        isCustom: config.isCustom
    });
}

// Initial sync indicator evaluation
if (typeof window !== 'undefined') {
    setTimeout(() => updateSyncIndicator(), 50);
}

export async function syncTransactionsFromSheet(manual = false) {
    const config = getUserSpreadsheetConfig();

    if (!navigator.onLine) {
        transactions.set(loadFromLocal());
        updateSyncIndicator();
        if (manual) showToast('Mode Offline: Memuat data tersimpan di perangkat.', 'info', '📡');
        return;
    }

    await processOfflineQueue();

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);

        const response = await fetch(config.url, {
            method: 'POST',
            body: JSON.stringify({ action: 'sync', token: config.token }),
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        const result = await response.json();
        if (result && result.status === 'success' && Array.isArray(result.data)) {
            transactions.set(result.data);
            saveToLocal(result.data);
            updateSyncIndicator();
            if (manual) {
                showToast(`Data berhasil disinkronkan (${result.data.length} transaksi) ⚡`, 'success', '☁️');
            }
        }
    } catch (err) {
        transactions.set(loadFromLocal());
        updateSyncIndicator();
        if (manual) {
            showToast('Tidak dapat menghubungi Spreadsheet, menggunakan data lokal.', 'warning', '⚠️');
        }
    }
}

// Live Gold Spot Price API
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
                localStorage.setItem('goldPricePerGram', calculatedIDR.toString());
                goldApiStatus.set('Live Terupdate ⚡');
            }
        }
    } catch (e) {
        goldApiStatus.set('(Mode Offline)');
    }
}

export function saveGoldPrice(price) {
    if (price && !isNaN(price) && price > 0) {
        goldPricePerGram.set(price);
        localStorage.setItem('goldPricePerGram', price.toString());
        goldApiStatus.set('(Manual Update)');
        showToast(`Harga emas diperbarui: Rp ${new Intl.NumberFormat('id-ID').format(price)} / Gr`, 'success', '🪙');
    }
}

export function saveGoals(wGoal, gGoal) {
    const goals = { wealthGoal: wGoal, goldGoal: gGoal };
    financialGoals.set(goals);
    localStorage.setItem('financialGoals', JSON.stringify(goals));
    try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch (e) {}
    showToast('Target finansial 2026 berhasil disimpan!', 'success', '🎯');
}


// Date helpers
export function cleanDateStr(dateStr) {
    if (!dateStr) return '-';
    const str = String(dateStr).trim();
    if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 3) {
            const day = String(parts[0]).padStart(2, '0');
            const month = String(parts[1]).padStart(2, '0');
            const year = parts[2];
            return `${day}/${month}/${year}`;
        }
    }
    if (str.includes('-')) {
        const parts = str.split('-');
        if (parts.length === 3 && parts[0].length === 4) {
            const year = parts[0];
            const month = String(parts[1]).padStart(2, '0');
            const day = String(parts[2].split('T')[0]).padStart(2, '0');
            return `${day}/${month}/${year}`;
        }
    }
    try {
        const d = new Date(dateStr);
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
                const target = hasExplicitPocket ? normalizePocketId(trx.pocket) : 'cash';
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

// Transaction CRUD actions
export async function addTransaction(txData) {
    const active = get(activeUser);
    const d = new Date();
    const todayStr = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const timeStr = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const finalDate = txData.date ? cleanDateStr(txData.date) : todayStr;
    const pocket = txData.pocket || txData.source || 'cash';
    const isGramTx = txData.type === 'tring' || (txData.type === 'withdraw' && txData.source === 'tring');
    const safeAmount = isGramTx
        ? Math.max(0, Number(txData.amount) || 0)
        : toSafeInt(txData.amount);

    const newTrx = {
        id: Math.floor(100000 + Math.random() * 900000).toString(),
        date: finalDate,
        time: sanitizeText(txData.time || timeStr, 10),
        desc: sanitizeText(txData.desc || 'Transaksi', 140),
        notes: sanitizeText(txData.notes || '', 300),
        tags: normalizeTags(txData.tags || []),
        subCategory: sanitizeText(txData.subCategory || '', 60),
        isReconciliation: Boolean(txData.isReconciliation),
        amount: safeAmount,
        type: txData.type,
        pocket: pocket,
        source: txData.source || pocket,
        category: txData.category || 'makan',
        userId: txData.userId || (active ? active.id : 'user_rebel'),
        userName: txData.userName || (active ? active.name : 'Rebel')
    };

    transactions.update(list => {
        const updated = [newTrx, ...list];
        saveToLocal(updated);
        return updated;
    });

    const pMeta = getPocketMeta(pocket);
    if (!txData.silent) {
        try {
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        } catch (e) {}
        showToast(`Transaksi <b>"${newTrx.desc}"</b> (${pMeta.name}) berhasil dicatat!`, 'success', '💰');
    }
    enqueueOfflineAction('add', newTrx);
    return newTrx;
}

export async function editTransaction(id, updatedFields) {
    let target = null;
    transactions.update(list => {
        const updated = list.map(t => {
            if (String(t.id) === String(id)) {
                const sanitizedFields = { ...updatedFields };
                if (sanitizedFields.desc !== undefined) sanitizedFields.desc = sanitizeText(sanitizedFields.desc, 140);
                if (sanitizedFields.notes !== undefined) sanitizedFields.notes = sanitizeText(sanitizedFields.notes, 300);
                if (sanitizedFields.tags !== undefined) sanitizedFields.tags = normalizeTags(sanitizedFields.tags);
                target = { ...t, ...sanitizedFields };
                if (updatedFields.pocket && !updatedFields.source) {
                    target.source = updatedFields.pocket;
                } else if (updatedFields.source && !updatedFields.pocket) {
                    target.pocket = updatedFields.source;
                }
                return target;
            }
            return t;
        });
        saveToLocal(updated);
        return updated;
    });

    if (target) {
        showToast('Transaksi berhasil diperbarui.', 'success', '✏️');
        enqueueOfflineAction('delete', { id });
        enqueueOfflineAction('add', target);
    }
}

export async function deleteTransaction(id) {
    transactions.update(list => {
        const updated = list.filter(t => String(t.id) !== String(id));
        saveToLocal(updated);
        return updated;
    });

    showToast('Transaksi telah dihapus.', 'info', '🗑️');
    enqueueOfflineAction('delete', { id });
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
            userId: active ? active.id : 'user_rebel',
            userName: active ? active.name : 'Rebel'
        };
        batch.unshift(feeTrx);
    }

    transactions.update(list => {
        const updated = [...batch, ...list];
        saveToLocal(updated);
        return updated;
    });

    const feeSuffix = safeFee > 0 ? ` (+ Biaya Admin ${formatRp(safeFee)})` : '';
    showToast(`Transfer <b>${displayAmt}</b> dari <b>${fromMeta.name}</b> ke <b>${toMeta.name}</b> berhasil${feeSuffix}!`, 'success', '⇄');
    enqueueOfflineAction('add', newTrx);
    if (feeTrx) enqueueOfflineAction('add', feeTrx);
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

        toInsert.push({
            id: Math.floor(100000 + Math.random() * 900000).toString(),
            date: dateClean,
            time: '12:00',
            desc: descClean,
            amount: amtClean,
            type: typeClean,
            pocket: targetPocket,
            source: targetPocket,
            category: r.category || (typeClean === 'income' ? 'gaji' : 'lainnya'),
            tags: ['import_csv'],
            userId: active ? active.id : 'user_rebel',
            userName: active ? active.name : 'Rebel'
        });
    }

    if (toInsert.length === 0) {
        showToast('Semua baris sudah tercatat (duplikat dilewati).', 'info', 'ℹ️');
        return 0;
    }

    transactions.update(list => {
        const updated = [...toInsert, ...list];
        saveToLocal(updated);
        return updated;
    });

    toInsert.forEach(t => enqueueOfflineAction('add', t));
    showToast(`${toInsert.length} transaksi dari CSV berhasil diimpor!`, 'success', '📥');
    return toInsert.length;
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

export function clearLocalCache() {
    localStorage.removeItem('financialSnapshots');
    saveToLocal(get(transactions));
    showToast('Cache lokal berhasil dibersihkan.', 'success', '🧹');
}

export function exportDatabaseJSON() {
    try {
        const u = get(activeUser);
        let recurringData = [];
        try {
            const rawRec = (typeof localStorage !== 'undefined' && localStorage.getItem('app_recurring_' + (u ? u.id : 'default'))) ||
                           (typeof localStorage !== 'undefined' && localStorage.getItem('app_recurring_default'));
            if (rawRec) {
                const parsed = JSON.parse(rawRec);
                const deletedIds = (typeof localStorage !== 'undefined' && localStorage.getItem('ark_deleted_recurring_ids'))
                    ? JSON.parse(localStorage.getItem('ark_deleted_recurring_ids') || '[]')
                    : [];
                if (Array.isArray(parsed)) {
                    recurringData = parsed.filter(item => item && item.id && !deletedIds.includes(String(item.id)));
                }
            }
        } catch (e) {}

        let debtsData = [];
        try {
            const rawDebts = (typeof localStorage !== 'undefined' && localStorage.getItem('app_debts_' + (u ? u.id : 'default'))) ||
                             (typeof localStorage !== 'undefined' && localStorage.getItem('app_debts_default'));
            if (rawDebts) debtsData = JSON.parse(rawDebts);
        } catch (e) {}

        const data = {
            version: '1.3',
            exportedAt: new Date().toISOString(),
            user: u ? { id: u.id, name: u.name, email: u.email } : null,
            transactions: get(transactions) || [],
            pockets: get(pocketsList) || [],
            financialGoals: get(financialGoals) || {},
            categoryBudgets: get(categoryBudgets) || DEFAULT_BUDGETS,
            recurringTransactions: recurringData,
            debts: debtsData,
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

export function importDatabaseJSON(jsonString) {
    try {
        const data = JSON.parse(jsonString);
        if (!data || typeof data !== 'object') {
            throw new Error('Format JSON tidak valid.');
        }

        if (Array.isArray(data.transactions)) {
            transactions.set(data.transactions);
            saveToLocal(data.transactions);
        }

        if (Array.isArray(data.pockets)) {
            pocketsList.set(data.pockets);
            localStorage.setItem('app_pockets_list', JSON.stringify(data.pockets));
        }

        if (data.financialGoals && typeof data.financialGoals === 'object') {
            financialGoals.set(data.financialGoals);
            localStorage.setItem('financialGoals', JSON.stringify(data.financialGoals));
        }

        if (data.categoryBudgets && typeof data.categoryBudgets === 'object') {
            const parsedBudgets = (data.categoryBudgets.base || data.categoryBudgets.monthly)
                ? data.categoryBudgets
                : { base: data.categoryBudgets, monthly: {} };
            saveCategoryBudgets(parsedBudgets);
        }

        if (Array.isArray(data.recurringTransactions)) {
            const u = get(activeUser);
            const key = u ? `app_recurring_${u.id}` : 'app_recurring_default';
            const deletedIds = (typeof localStorage !== 'undefined' && localStorage.getItem('ark_deleted_recurring_ids'))
                ? JSON.parse(localStorage.getItem('ark_deleted_recurring_ids') || '[]')
                : [];
            const cleanRec = data.recurringTransactions.filter(item => item && item.id && !deletedIds.includes(String(item.id)));
            localStorage.setItem(key, JSON.stringify(cleanRec));
            localStorage.setItem('app_recurring_default', JSON.stringify(cleanRec));
            localStorage.setItem('ark_recurring_initialized', 'true');
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('recurring-bills-updated'));
            }
        }

        if (Array.isArray(data.debts)) {
            const u = get(activeUser);
            const key = u ? `app_debts_${u.id}` : 'app_debts_default';
            localStorage.setItem(key, JSON.stringify(data.debts));
            localStorage.setItem('app_debts_default', JSON.stringify(data.debts));
        }

        if (data.goldPrice && !isNaN(data.goldPrice)) {
            saveGoldPrice(Number(data.goldPrice));
        }

        try {
            confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
        } catch (e) {}
        showToast('Data backup JSON berhasil diimpor & dipulihkan!', 'success', '🎉');
        return true;
    } catch (err) {
        console.error('Import JSON error:', err);
        showToast('Gagal memulihkan backup: ' + err.message, 'error', '❌');
        return false;
    }
}

// User-change & online listeners
if (typeof window !== 'undefined') {
    window.addEventListener('active-user-changed', () => {
        transactions.set(loadFromLocal());
        categoryBudgets.set(loadCategoryBudgetsFromLocal());
        paydayDate.set(loadPaydayDate());
        budgetPlan.set(loadBudgetPlan());
        updateSyncIndicator();
        syncTransactionsFromSheet();
    });

    window.addEventListener('app-logged-in', () => {
        transactions.set(loadFromLocal());
        categoryBudgets.set(loadCategoryBudgetsFromLocal());
        paydayDate.set(loadPaydayDate());
        budgetPlan.set(loadBudgetPlan());
        fetchLiveGoldPrice();
        syncTransactionsFromSheet();
    });

    window.addEventListener('online', () => {
        updateSyncIndicator();
        showToast('🌐 Terhubung ke internet! Mengunggah transaksi otomatis...', 'info', '🔄');
        processOfflineQueue();
    });

    window.addEventListener('offline', () => {
        updateSyncIndicator();
        showToast('📡 Anda dalam Mode Offline. Input transaksi tetap aman.', 'warning', '⚠️');
    });

    setInterval(() => {
        if (navigator.onLine) {
            const q = getOfflineQueue();
            if (q.length > 0) processOfflineQueue();
        }
    }, 15000);
}
