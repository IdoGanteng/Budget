<script>
    import {
        activeTab,
        openScanReceiptModal,
        showConfirmModal,
        theme,
        toggleTheme,
        palette,
        togglePalette,
        privacyMode,
        togglePrivacy
    } from '../stores/uiStore.js';
    import { activeUser, handleLogout } from '../stores/authStore.js';
    import { syncStatus, syncTransactionsFromSheet, isSyncingSheet } from '../stores/financeStore.js';

    const tabTitles = {
        home: 'Sekilas Hari Ini',
        pockets: 'Dompet & Kantong',
        budget: 'Budget Pintar',
        report: 'Laporan & Analisa',
        analytics: 'Laporan & Analisa',
        users: 'Pengaturan & Profil'
    };

    function handleSyncClick() {
        syncTransactionsFromSheet(true);
    }

    function confirmLogout() {
        showConfirmModal({
            icon: '🚪',
            title: 'Konfirmasi Keluar',
            desc: 'Apakah Anda yakin ingin keluar dari sesi Personal OS?',
            confirmText: 'Ya, Keluar',
            isDanger: true,
            onConfirm: () => {
                handleLogout();
            }
        });
    }
</script>

<header class="app-navbar-container">
    <div class="modern-navbar ark-topbar">
        <!-- LEFT: ARK LOGO BADGE + COMPACT PAGE TITLE -->
        <div class="topbar-left">
            <div class="brand-logo-mini mobile-only-logo">ARK</div>
            {#if $activeTab !== 'home'}
                <span class="topbar-title-mobile">
                    {tabTitles[$activeTab] || 'ARK OS'}
                </span>
            {/if}
            <span class="topbar-title-desktop">
                {tabTitles[$activeTab] || 'Sekilas Hari Ini'}
            </span>
        </div>

        <!-- RIGHT: COMPACT ACTION BUTTONS -->
        <div class="topbar-actions">
            <!-- SCAN STRUK -->
            <button
                type="button"
                class="nav-scan-btn"
                on:click={openScanReceiptModal}
                title="Scan Struk Belanja (Gemini AI)"
                aria-label="Scan Struk Belanja"
            >
                <span>📷</span>
                <span class="scan-label-short">Scan</span>
                <span class="scan-label-full">Scan Struk</span>
            </button>

            <!-- SYNC STATUS (DESKTOP & MOBILE REFRESH) -->
            <button
                type="button"
                class="sync-status-pill {$syncStatus.statusClass} topbar-sync-desktop"
                on:click={handleSyncClick}
                disabled={$isSyncingSheet}
                title="Klik untuk sinkronisasi ulang dari Google Spreadsheet"
            >
                <span class="status-dot {$syncStatus.dotClass}"></span>
                <span class="sync-status-text">{$syncStatus.text}</span>
            </button>
            <button
                type="button"
                class="topbar-icon-btn topbar-sync-mobile"
                class:is-active={$isSyncingSheet}
                on:click={handleSyncClick}
                disabled={$isSyncingSheet}
                title={$isSyncingSheet ? 'Menyinkronkan Google Spreadsheet...' : 'Sinkronkan Google Spreadsheet'}
                aria-label="Sinkronkan Google Spreadsheet"
            >
                <span class:spin-sync-icon={$isSyncingSheet}>🔄</span>
            </button>

            <!-- PRIVACY BALANCE MASKING EYE TOGGLE -->
            <button
                type="button"
                class="topbar-icon-btn"
                class:is-active={$privacyMode}
                on:click={togglePrivacy}
                title={$privacyMode ? 'Tampilkan Saldo' : 'Sembunyikan Saldo (Rp ••••••)'}
                aria-label="Toggle Privasi Saldo"
            >
                {#if $privacyMode}
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                {:else}
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                    </svg>
                {/if}
            </button>

            <!-- PALETTE SWITCHER (BAMBOO <-> BURGUNDY) -->
            <button
                type="button"
                class="topbar-palette-pill"
                on:click={togglePalette}
                title="Ganti Palet Tema (Bamboo / Burgundy)"
                aria-label="Ganti Palet Tema"
            >
                <span class="palette-dot {$palette}"></span>
                <span class="palette-label-text">{$palette === 'burgundy' ? 'Burgundy' : 'Bamboo'}</span>
            </button>

            <!-- DARK / LIGHT MODE TOGGLE -->
            <button
                type="button"
                class="topbar-icon-btn"
                on:click={toggleTheme}
                title={$theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                aria-label="Toggle Mode Gelap/Terang"
            >
                {#if $theme === 'dark'}
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="4"/>
                        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                    </svg>
                {:else}
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                    </svg>
                {/if}
            </button>

            <!-- PROFILE / SETTINGS QUICK SWITCHER -->
            <button
                type="button"
                class="topbar-profile-btn"
                class:active={$activeTab === 'users'}
                on:click={() => activeTab.set('users')}
                title="Pengaturan & Profil Pengguna"
                aria-label="Pengaturan & Profil"
            >
                <div class="topbar-avatar">
                    {#if $activeUser.picture}
                        <img src={$activeUser.picture} alt={$activeUser.name} />
                    {:else}
                        {$activeUser.avatar || '👤'}
                    {/if}
                </div>
                <span class="topbar-username">{$activeUser.name}</span>
            </button>

            <!-- LOGOUT BUTTON (DESKTOP ONLY) -->
            <button
                type="button"
                class="topbar-icon-btn nav-logout-btn nav-logout-desktop"
                on:click={confirmLogout}
                title="Keluar dari sesi Personal OS"
                aria-label="Logout"
            >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                    <polyline points="16 17 21 12 16 7"/>
                    <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
            </button>
        </div>
    </div>
</header>

<style>
    .ark-topbar {
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px !important;
        padding: 8px 10px !important;
        box-sizing: border-box !important;
    }

    @media (min-width: 640px) {
        .ark-topbar {
            padding: 9px 14px !important;
            gap: 10px !important;
        }
    }

    .topbar-left {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex: 1 1 auto;
    }

    .mobile-only-logo {
        display: flex;
        flex-shrink: 0;
    }

    @media (min-width: 768px) {
        .mobile-only-logo {
            display: none !important;
        }
    }

    .topbar-title-mobile {
        display: inline-block;
        font-size: 13px;
        font-weight: 700;
        color: var(--text-dark);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
    }

    .topbar-title-desktop {
        display: none;
        font-size: 15px;
        font-weight: 800;
        color: var(--text-dark);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    @media (min-width: 640px) {
        .topbar-title-mobile {
            display: none;
        }
        .topbar-title-desktop {
            display: inline-block;
        }
    }

    .topbar-actions {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
        min-width: 0;
    }

    @media (min-width: 640px) {
        .topbar-actions {
            gap: 8px;
        }
    }

    .topbar-sync-desktop {
        display: none !important;
    }

    @media (min-width: 768px) {
        .topbar-sync-desktop {
            display: inline-flex !important;
        }
        .topbar-sync-mobile {
            display: none !important;
        }
    }

    .spin-sync-icon {
        display: inline-block;
        animation: navSyncSpin 1s linear infinite;
    }

    @keyframes navSyncSpin {
        to { transform: rotate(360deg); }
    }

    .nav-scan-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 32px;
        padding: 0 9px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--primary-light);
        color: var(--primary);
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
    }

    .scan-label-full {
        display: none;
    }

    @media (min-width: 400px) {
        .scan-label-short {
            display: none;
        }
        .scan-label-full {
            display: inline;
        }
        .nav-scan-btn {
            padding: 0 11px;
        }
    }

    .topbar-icon-btn {
        width: 32px;
        height: 32px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        flex-shrink: 0;
    }

    .topbar-icon-btn.is-active {
        border-color: var(--primary);
        background: var(--primary-light);
        color: var(--primary);
    }

    .topbar-palette-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: 32px;
        padding: 0 8px;
        border-radius: 999px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
    }

    .palette-label-text {
        display: none;
    }

    @media (min-width: 360px) {
        .palette-label-text {
            display: inline;
        }
        .topbar-palette-pill {
            padding: 0 10px;
        }
    }

    .topbar-profile-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 2px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        cursor: pointer;
        flex-shrink: 0;
    }

    @media (min-width: 768px) {
        .topbar-profile-btn {
            padding: 2px 9px 2px 3px;
        }
    }

    .topbar-profile-btn.active {
        border-color: var(--primary);
        background: var(--primary-light);
    }

    .topbar-avatar {
        width: 26px;
        height: 26px;
        border-radius: 8px;
        background: var(--primary-light);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        overflow: hidden;
        flex-shrink: 0;
    }

    .topbar-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .topbar-username {
        display: none;
        font-size: 12px;
        font-weight: 700;
        max-width: 85px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    @media (min-width: 768px) {
        .topbar-username {
            display: inline-block;
        }
    }

    .nav-logout-desktop {
        display: none;
    }

    @media (min-width: 640px) {
        .nav-logout-desktop {
            display: inline-flex;
        }
    }
</style>
