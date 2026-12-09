import { writable } from 'svelte/store';

// Theme mode ('dark' | 'light') — defaults to dark mode
const initialTheme = (typeof localStorage !== 'undefined' && localStorage.getItem('theme')) || 'dark';
export const theme = writable(initialTheme);

// Signature palette ('bamboo' | 'burgundy') — defaults to bamboo
const initialPalette = (typeof localStorage !== 'undefined' && localStorage.getItem('theme_palette')) || 'bamboo';
export const palette = writable(initialPalette);

let currentThemeVal = initialTheme;
let currentPaletteVal = initialPalette;

function syncMetaThemeColor(t, p) {
    if (typeof document === 'undefined') return;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    if (t === 'dark') {
        meta.setAttribute('content', p === 'burgundy' ? '#120b0e' : '#0b1110');
    } else {
        meta.setAttribute('content', p === 'burgundy' ? '#be123c' : '#059669');
    }
}

function applyThemeAndPalette(t, p) {
    currentThemeVal = t;
    currentPaletteVal = p;
    if (typeof document !== 'undefined') {
        const isLight = t === 'light';
        const validPalette = p === 'burgundy' ? 'burgundy' : 'bamboo';

        if (isLight) {
            document.documentElement.classList.remove('dark');
            document.documentElement.setAttribute('data-theme', 'light');
            document.body.classList.remove('dark');
            document.body.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.classList.add('dark');
            document.documentElement.setAttribute('data-theme', 'dark');
            document.body.classList.add('dark');
            document.body.setAttribute('data-theme', 'dark');
        }

        document.documentElement.setAttribute('data-palette', validPalette);
        document.body.setAttribute('data-palette', validPalette);
        syncMetaThemeColor(t, validPalette);
    }
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('theme', t);
        localStorage.setItem('theme_palette', p === 'burgundy' ? 'burgundy' : 'bamboo');
    }
}

applyThemeAndPalette(initialTheme, initialPalette);

theme.subscribe((t) => applyThemeAndPalette(t, currentPaletteVal));
palette.subscribe((p) => applyThemeAndPalette(currentThemeVal, p));

export function toggleTheme() {
    theme.update((t) => {
        const next = t === 'dark' ? 'light' : 'dark';
        showToast(next === 'dark' ? 'Mode Gelap Aktif 🌙' : 'Mode Terang Aktif ☀️', 'info', next === 'dark' ? '🌙' : '☀️');
        return next;
    });
}

export function setPalette(nextPalette) {
    const valid = nextPalette === 'burgundy' ? 'burgundy' : 'bamboo';
    palette.set(valid);
    showToast(
        valid === 'burgundy' ? 'Tema Burgundy aktif 🍷' : 'Tema Bamboo aktif 🌿',
        'info',
        valid === 'burgundy' ? '🍷' : '🌿'
    );
}

export function togglePalette() {
    palette.update((p) => {
        const next = p === 'bamboo' ? 'burgundy' : 'bamboo';
        showToast(
            next === 'burgundy' ? 'Tema Burgundy aktif 🍷' : 'Tema Bamboo aktif 🌿',
            'info',
            next === 'burgundy' ? '🍷' : '🌿'
        );
        return next;
    });
}

// Desktop collapsible sidebar state
const initialSidebarCollapsed = typeof localStorage !== 'undefined' && localStorage.getItem('ark_sidebar_collapsed') === 'true';
export const sidebarCollapsed = writable(initialSidebarCollapsed);
export function toggleSidebar() {
    sidebarCollapsed.update((v) => {
        const next = !v;
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ark_sidebar_collapsed', next ? 'true' : 'false');
        }
        return next;
    });
}

// Active Tab ('home' | 'pockets' | 'budget' | 'report' | 'analytics' | 'users')
export const activeTab = writable('home');

// Sub-tab inside Laporan ('overview' | 'calendar' | 'advisor' | 'statement')
export const reportSubTab = writable('overview');

// Hero Balance View ('sisa' | 'wealth')
const initialHeroView = (typeof localStorage !== 'undefined' && localStorage.getItem('hero_balance_view')) || 'sisa';
export const heroView = writable(initialHeroView);
heroView.subscribe((val) => {
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('hero_balance_view', val);
    }
});

// Sisa Kas Filter Scope ('cash' | 'all')
const initialSisaScope = (typeof localStorage !== 'undefined' && localStorage.getItem('sisa_scope')) || 'cash';
export const sisaScope = writable(initialSisaScope);
sisaScope.subscribe((val) => {
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('sisa_scope', val);
    }
});

// Privacy Mode (mask all balances with Rp ••••••)
const initialPrivacy = typeof localStorage !== 'undefined' && localStorage.getItem('balance_privacy') === 'true';
if (initialPrivacy && typeof document !== 'undefined') {
    document.body.classList.add('privacy-mode');
}
export const privacyMode = writable(initialPrivacy);
export function togglePrivacy() {
    privacyMode.update((current) => {
        const next = !current;
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('balance_privacy', next ? 'true' : 'false');
        }
        if (typeof document !== 'undefined') {
            if (next) document.body.classList.add('privacy-mode');
            else document.body.classList.remove('privacy-mode');
        }
        showToast(next ? 'Saldo disamarkan (Privasi Aktif)' : 'Saldo ditampilkan', 'info', next ? '🙈' : '👁️');
        return next;
    });
}

// Floating Toast Store
export const toasts = writable([]);
export function showToast(message, type = 'info', icon = '✨') {
    const id = 'toast_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    toasts.update((list) => [...list, { id, message, type, icon }]);
    setTimeout(() => {
        toasts.update((list) => list.filter((t) => t.id !== id));
    }, 3800);
}

// Modal States
export const isAddTxModalOpen = writable(false);
export const addTxConfig = writable({
    type: 'expense',
    category: 'makan',
    subCategory: '',
    pocket: 'cash',
    title: 'Catat Transaksi',
    amount: null,
    desc: '',
    notes: '',
    tags: []
});

export function openAddTxModal(config = {}) {
    addTxConfig.set({
        type: config.type || 'expense',
        category: config.category || (config.type === 'income' ? 'gaji' : 'makan'),
        subCategory: config.subCategory || '',
        pocket: config.pocket || 'cash',
        title:
            config.title ||
            (config.type === 'income'
                ? 'Catat Pemasukan'
                : config.type === 'transfer'
                  ? 'Transfer Dana'
                  : 'Catat Pengeluaran'),
        amount: config.amount !== undefined ? config.amount : null,
        desc: config.desc || '',
        notes: config.notes || '',
        tags: Array.isArray(config.tags) ? config.tags : []
    });
    isAddTxModalOpen.set(true);
}

export function closeAddTxModal() {
    isAddTxModalOpen.set(false);
}

// Scan Receipt Modal Store
export const isScanReceiptModalOpen = writable(false);
export function openScanReceiptModal() {
    isScanReceiptModalOpen.set(true);
}
export function closeScanReceiptModal() {
    isScanReceiptModalOpen.set(false);
}

// Balance Reconciliation Modal Store
export const isReconcileModalOpen = writable(false);
export const reconcileTargetPocket = writable(null);
export function openReconcileModal(pocket = null) {
    reconcileTargetPocket.set(pocket);
    isReconcileModalOpen.set(true);
}
export function closeReconcileModal() {
    isReconcileModalOpen.set(false);
    reconcileTargetPocket.set(null);
}

// CSV Import Modal Store
export const isCsvImportModalOpen = writable(false);
export function openCsvImportModal() {
    isCsvImportModalOpen.set(true);
}
export function closeCsvImportModal() {
    isCsvImportModalOpen.set(false);
}

// Recurring Transactions Modal Store
export const isRecurringModalOpen = writable(false);
export function openRecurringModal() {
    isRecurringModalOpen.set(true);
}
export function closeRecurringModal() {
    isRecurringModalOpen.set(false);
}

export const isTransferModalOpen = writable(false);
export function openTransferModal() {
    isTransferModalOpen.set(true);
}
export function closeTransferModal() {
    isTransferModalOpen.set(false);
}

// Custom Pocket Modal Store
export const isAddPocketModalOpen = writable(false);
export function openAddPocketModal() {
    isAddPocketModalOpen.set(true);
}
export function closeAddPocketModal() {
    isAddPocketModalOpen.set(false);
}

export const isGoalsModalOpen = writable(false);

// Offline Queue Drawer Store
export const isOfflineDrawerOpen = writable(false);
export function openOfflineDrawer() {
    isOfflineDrawerOpen.set(true);
}
export function closeOfflineDrawer() {
    isOfflineDrawerOpen.set(false);
}

export const isEditTxModalOpen = writable(false);
export const editingTx = writable(null);

export function openEditTxModal(tx) {
    editingTx.set({ ...tx });
    isEditTxModalOpen.set(true);
}

export const isGooglePickerModalOpen = writable(false);
export const isAppsScriptModalOpen = writable(false);
export const isManageUsersModalOpen = writable(false);

// Alert / Confirmation Modal
export const confirmModalState = writable({
    isOpen: false,
    icon: '⚠️',
    title: '',
    desc: '',
    confirmText: 'Ya',
    cancelText: 'Batal',
    isDanger: false,
    onConfirm: () => {}
});

export function showConfirmModal({ icon = '⚠️', title, desc, confirmText = 'Ya', cancelText = 'Batal', isDanger = false, onConfirm }) {
    confirmModalState.set({
        isOpen: true,
        icon,
        title,
        desc,
        confirmText,
        cancelText,
        isDanger,
        onConfirm
    });
}

export function closeConfirmModal() {
    confirmModalState.update((s) => ({ ...s, isOpen: false }));
}
