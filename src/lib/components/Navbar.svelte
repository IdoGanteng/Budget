<script>
    import {
        activeTab,
        openAddTxModal,
        openScanReceiptModal,
        showConfirmModal,
        theme,
        toggleTheme,
        palette,
        togglePalette,
        privacyMode,
        togglePrivacy,
        openOfflineDrawer
    } from '../stores/uiStore.js';
    import { activeUser, handleLogout } from '../stores/authStore.js';
    import { syncStatus } from '../stores/financeStore.js';

    const tabTitles = {
        home: 'Sekilas Hari Ini',
        pockets: 'Dompet & Kantong',
        budget: 'Budget Pintar',
        report: 'Laporan & Analisa',
        analytics: 'Laporan & Analisa',
        users: 'Pengaturan & Profil'
    };

    function handleSyncClick() {
        openOfflineDrawer();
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
    <div class="modern-navbar">
        <div class="brand-section">
            <div class="brand-logo-mini md:hidden">ARK</div>
            <div class="header-page-title">
                <span class="brand-title md:hidden">ARK <span>OS</span></span>
                <span class="hidden md:inline font-extrabold text-[15px]" style="color: var(--text-dark);">
                    {tabTitles[$activeTab] || 'Sekilas Hari Ini'}
                </span>
            </div>
        </div>

        <div class="nav-actions">
            <!-- SCAN STRUK QUICK BUTTON -->
            <button
                type="button"
                class="nav-scan-btn"
                on:click={openScanReceiptModal}
                title="Scan Struk Belanja (Gemini AI)"
                aria-label="Scan Struk Belanja"
            >
                <span>📷</span>
                <span class="hidden sm:inline">Scan Struk</span>
            </button>

            <!-- SYNC STATUS INDICATOR PILL -->
            <button
                type="button"
                class="sync-status-pill {$syncStatus.statusClass}"
                on:click={handleSyncClick}
                title="Status Sinkronisasi Cloud. Klik untuk lihat antrean."
            >
                <span class="status-dot {$syncStatus.dotClass}"></span>
                <span class="sync-status-text">{$syncStatus.text}</span>
            </button>

            <!-- PRIVACY BALANCE MASKING EYE TOGGLE -->
            <button
                type="button"
                class="nav-action-icon-btn"
                class:is-active={$privacyMode}
                on:click={togglePrivacy}
                title={$privacyMode ? 'Tampilkan Saldo' : 'Sembunyikan Saldo (Rp ••••••)'}
                aria-label="Toggle Privasi Saldo"
            >
                {#if $privacyMode}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                {:else}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                    </svg>
                {/if}
            </button>

            <!-- PALETTE SWITCHER (BAMBOO <-> BURGUNDY) -->
            <button
                type="button"
                class="palette-chip"
                on:click={togglePalette}
                title="Ganti Palet Tema (Bamboo / Burgundy)"
                aria-label="Ganti Palet Tema"
            >
                <span class="palette-dot {$palette}"></span>
                <span class="hidden lg:inline">{$palette === 'burgundy' ? 'Burgundy' : 'Bamboo'}</span>
            </button>

            <!-- DARK / LIGHT MODE TOGGLE -->
            <button
                type="button"
                class="nav-action-icon-btn"
                on:click={toggleTheme}
                title={$theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                aria-label="Toggle Mode Gelap/Terang"
            >
                {#if $theme === 'dark'}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="4"/>
                        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                    </svg>
                {:else}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                    </svg>
                {/if}
            </button>

            <!-- PROFILE / SETTINGS QUICK SWITCHER -->
            <button
                type="button"
                class="nav-user-switcher"
                class:active={$activeTab === 'users'}
                on:click={() => activeTab.set('users')}
                title="Pengaturan & Profil Pengguna"
                aria-label="Pengaturan & Profil"
            >
                <div class="user-avatar-badge" class:active-avatar={$activeTab === 'users'}>
                    {#if $activeUser.picture}
                        <img src={$activeUser.picture} alt={$activeUser.name} class="nav-avatar-img">
                    {:else}
                        {$activeUser.avatar || '👤'}
                    {/if}
                </div>
                <span class="user-name-label hidden sm:inline">{$activeUser.name}</span>
            </button>

            <!-- LOGOUT BUTTON -->
            <button
                type="button"
                class="nav-action-icon-btn nav-logout-btn hidden sm:flex"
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
    .nav-scan-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 11px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--primary-light);
        color: var(--primary);
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
    }

    .nav-scan-btn:hover {
        border-color: var(--primary);
        transform: translateY(-1px);
    }
</style>
