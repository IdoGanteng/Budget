<script>
    import {
        Camera,
        Eye,
        EyeOff,
        MoreVertical,
        RefreshCw,
        Sun,
        Moon,
        Crown,
        User,
        LogOut,
        Palette,
        Settings,
        CheckCircle2,
        AlertTriangle,
        WifiOff
    } from 'lucide-svelte';
    import {
        activeTab,
        openScanReceiptModal,
        showConfirmModal,
        theme,
        toggleTheme,
        palette,
        setPalette,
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

    let mobileMenuOpen = false;

    function toggleMobileMenu() {
        mobileMenuOpen = !mobileMenuOpen;
    }

    function closeMobileMenu() {
        mobileMenuOpen = false;
    }

    function handleSyncClick() {
        syncTransactionsFromSheet(true);
        closeMobileMenu();
    }

    function handleOpenProfile() {
        activeTab.set('users');
        closeMobileMenu();
    }

    function confirmLogout() {
        closeMobileMenu();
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

    function handleKeydown(e) {
        if (e.key === 'Escape' && mobileMenuOpen) {
            closeMobileMenu();
        }
    }
</script>

<svelte:window on:keydown={handleKeydown} />

<header class="app-navbar-container">
    <div class="modern-navbar ark-topbar">
        <!-- LEFT: ARK LOGO BADGE (MOBILE) + PAGE TITLE (DESKTOP >= 640px) -->
        <div class="topbar-left">
            <button
                type="button"
                class="brand-logo-mini mobile-only-logo"
                on:click={() => { activeTab.set('home'); closeMobileMenu(); }}
                title="Ke Dashboard"
                aria-label="ARK Dashboard"
            >
                ARK
            </button>
            <span class="topbar-title-desktop">
                {tabTitles[$activeTab] || 'Sekilas Hari Ini'}
            </span>
        </div>

        <!-- RIGHT: 3 CLEAN CONTROLS ON MOBILE, FULL TOOLBAR ON DESKTOP (>= 640px) -->
        <div class="topbar-actions">
            <!-- 1. SCAN STRUK BUTTON (VISIBLE ON MOBILE & DESKTOP) -->
            <button
                type="button"
                class="nav-scan-btn"
                on:click={() => { closeMobileMenu(); openScanReceiptModal(); }}
                title="Scan Struk Belanja (Gemini AI)"
                aria-label="Scan Struk Belanja"
            >
                <Camera size={16} strokeWidth={2.2} aria-hidden="true" />
                <span class="scan-label-short">Scan</span>
                <span class="scan-label-full">Scan Struk</span>
            </button>

            <!-- DESKTOP-ONLY: SYNC STATUS PILL -->
            <button
                type="button"
                class="sync-status-pill {$syncStatus.statusClass} topbar-desktop-only"
                on:click={handleSyncClick}
                disabled={$isSyncingSheet}
                title="Klik untuk sinkronisasi ulang dari Google Spreadsheet"
            >
                <RefreshCw
                    size={15}
                    strokeWidth={2.2}
                    class={$isSyncingSheet ? 'spin-sync-icon' : ''}
                    aria-hidden="true"
                />
                <span class="sync-status-text">{$syncStatus.text}</span>
            </button>

            <!-- 2. PRIVACY BALANCE MASKING EYE TOGGLE (VISIBLE ON MOBILE & DESKTOP) -->
            <button
                type="button"
                class="topbar-icon-btn"
                class:is-active={$privacyMode}
                on:click={togglePrivacy}
                title={$privacyMode ? 'Tampilkan Saldo' : 'Sembunyikan Saldo (Rp ••••••)'}
                aria-label="Toggle Privasi Saldo"
            >
                {#if $privacyMode}
                    <EyeOff size={16} strokeWidth={2.1} aria-hidden="true" />
                {:else}
                    <Eye size={16} strokeWidth={2.1} aria-hidden="true" />
                {/if}
            </button>

            <!-- DESKTOP-ONLY: PALETTE SWITCHER (BAMBOO <-> BURGUNDY) -->
            <button
                type="button"
                class="topbar-palette-pill topbar-desktop-only"
                on:click={togglePalette}
                title="Ganti Palet Tema (Bamboo / Burgundy)"
                aria-label="Ganti Palet Tema"
            >
                <span class="palette-dot {$palette}"></span>
                <span class="palette-label-text">{$palette === 'burgundy' ? 'Burgundy' : 'Bamboo'}</span>
            </button>

            <!-- DESKTOP-ONLY: DARK / LIGHT MODE TOGGLE -->
            <button
                type="button"
                class="topbar-icon-btn topbar-desktop-only"
                on:click={toggleTheme}
                title={$theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                aria-label="Toggle Mode Gelap/Terang"
            >
                {#if $theme === 'dark'}
                    <Sun size={16} strokeWidth={2.2} color="#f59e0b" aria-hidden="true" />
                {:else}
                    <Moon size={16} strokeWidth={2.2} aria-hidden="true" />
                {/if}
            </button>

            <!-- DESKTOP-ONLY: PROFILE / SETTINGS QUICK SWITCHER -->
            <button
                type="button"
                class="topbar-profile-btn topbar-desktop-only"
                class:active={$activeTab === 'users'}
                on:click={() => activeTab.set('users')}
                title="Pengaturan & Profil Pengguna"
                aria-label="Pengaturan & Profil"
            >
                <div class="topbar-avatar">
                    {#if $activeUser.picture}
                        <img src={$activeUser.picture} alt={$activeUser.name} />
                    {:else if $activeUser.avatar === '👑' || $activeUser.role === 'Owner'}
                        <Crown size={15} strokeWidth={2.2} aria-hidden="true" />
                    {:else}
                        <User size={15} strokeWidth={2.2} aria-hidden="true" />
                    {/if}
                </div>
                <span class="topbar-username">{$activeUser.name}</span>
            </button>

            <!-- DESKTOP-ONLY: LOGOUT BUTTON -->
            <button
                type="button"
                class="topbar-icon-btn nav-logout-btn topbar-desktop-only"
                on:click={confirmLogout}
                title="Keluar dari sesi Personal OS"
                aria-label="Logout"
            >
                <LogOut size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>

            <!-- 3. MOBILE-ONLY: MORE / SETTINGS MENU BUTTON (⋮) -->
            <button
                type="button"
                class="topbar-icon-btn topbar-mobile-more-btn"
                class:is-active={mobileMenuOpen}
                on:click={toggleMobileMenu}
                aria-expanded={mobileMenuOpen}
                aria-haspopup="menu"
                aria-label="Menu Pengaturan & Lainnya"
                title="Menu Lainnya"
            >
                <MoreVertical size={17} strokeWidth={2.2} aria-hidden="true" />
            </button>
        </div>
    </div>

    <!-- MOBILE DROPDOWN MENU (< 640px) -->
    {#if mobileMenuOpen}
        <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
        <div class="mobile-menu-backdrop" on:click={closeMobileMenu}></div>
        <div class="mobile-header-dropdown" role="menu" aria-label="Menu Header Mobile">
            <!-- Profile & Status Header -->
            <button type="button" class="mobile-menu-profile-row" on:click={handleOpenProfile} role="menuitem">
                <div class="mobile-menu-avatar">
                    {#if $activeUser.picture}
                        <img src={$activeUser.picture} alt={$activeUser.name} />
                    {:else if $activeUser.avatar === '👑' || $activeUser.role === 'Owner'}
                        <Crown size={16} strokeWidth={2.2} aria-hidden="true" />
                    {:else}
                        <User size={16} strokeWidth={2.2} aria-hidden="true" />
                    {/if}
                </div>
                <div class="mobile-menu-profile-info">
                    <div class="mobile-menu-name-row">
                        <strong>{$activeUser.name}</strong>
                        <span class="mobile-pro-badge">
                            <Crown size={11} strokeWidth={2.4} aria-hidden="true" />
                            {$activeUser.role || 'Owner'}
                        </span>
                    </div>
                    <span class="mobile-menu-sub">Pengaturan Profil &amp; Spreadsheet</span>
                </div>
                <Settings size={16} strokeWidth={2} class="menu-trailing-icon" aria-hidden="true" />
            </button>

            <div class="mobile-menu-divider"></div>

            <!-- Sync Spreadsheet -->
            <button
                type="button"
                class="mobile-menu-item"
                on:click={handleSyncClick}
                disabled={$isSyncingSheet}
                role="menuitem"
            >
                <span class="menu-item-left">
                    <RefreshCw
                        size={16}
                        strokeWidth={2.1}
                        class={$isSyncingSheet ? 'spin-sync-icon' : ''}
                        aria-hidden="true"
                    />
                    <span>Sinkronkan Data</span>
                </span>
                <span class="menu-status-chip {$syncStatus.statusClass}">
                    {#if $syncStatus.statusClass === 'online'}
                        <CheckCircle2 size={12} strokeWidth={2.3} aria-hidden="true" />
                    {:else if $syncStatus.statusClass === 'error'}
                        <AlertTriangle size={12} strokeWidth={2.3} aria-hidden="true" />
                    {:else if $syncStatus.statusClass === 'offline'}
                        <WifiOff size={12} strokeWidth={2.3} aria-hidden="true" />
                    {/if}
                    <span>{$syncStatus.text}</span>
                </span>
            </button>

            <!-- Theme Palette Switcher (Bamboo / Burgundy) -->
            <div class="mobile-menu-item static-row" role="none">
                <span class="menu-item-left">
                    <Palette size={16} strokeWidth={2.1} aria-hidden="true" />
                    <span>Tema Warna</span>
                </span>
                <div class="mobile-palette-pills">
                    <button
                        type="button"
                        class="mobile-pal-btn"
                        class:active={$palette === 'bamboo'}
                        on:click={() => setPalette('bamboo')}
                    >
                        <span class="palette-dot bamboo"></span>
                        Bamboo
                    </button>
                    <button
                        type="button"
                        class="mobile-pal-btn"
                        class:active={$palette === 'burgundy'}
                        on:click={() => setPalette('burgundy')}
                    >
                        <span class="palette-dot burgundy"></span>
                        Burgundy
                    </button>
                </div>
            </div>

            <!-- Dark / Light Mode Toggle -->
            <button
                type="button"
                class="mobile-menu-item"
                on:click={toggleTheme}
                role="menuitem"
            >
                <span class="menu-item-left">
                    {#if $theme === 'dark'}
                        <Sun size={16} strokeWidth={2.1} color="#f59e0b" aria-hidden="true" />
                        <span>Mode Terang</span>
                    {:else}
                        <Moon size={16} strokeWidth={2.1} aria-hidden="true" />
                        <span>Mode Gelap</span>
                    {/if}
                </span>
                <span class="menu-pill-hint">{$theme === 'dark' ? 'Gelap' : 'Terang'}</span>
            </button>

            <div class="mobile-menu-divider"></div>

            <!-- Logout -->
            <button
                type="button"
                class="mobile-menu-item danger"
                on:click={confirmLogout}
                role="menuitem"
            >
                <span class="menu-item-left">
                    <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
                    <span>Keluar (Logout)</span>
                </span>
            </button>
        </div>
    {/if}
</header>

<style>
    .app-navbar-container {
        position: sticky;
        z-index: 1200;
    }

    .ark-topbar {
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 8px !important;
        padding: 8px 12px !important;
        box-sizing: border-box !important;
    }

    @media (min-width: 640px) {
        .ark-topbar {
            padding: 9px 14px !important;
            gap: 12px !important;
        }
    }

    .topbar-left {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
        min-width: 0;
    }

    @media (min-width: 640px) {
        .topbar-left {
            flex: 1 1 auto;
        }
    }

    .mobile-only-logo {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 32px !important;
        height: 32px !important;
        border-radius: 8px !important;
        border: none;
        padding: 0;
        cursor: pointer;
        flex-shrink: 0 !important;
    }

    @media (min-width: 768px) {
        .mobile-only-logo {
            display: none !important;
        }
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
        .topbar-title-desktop {
            display: inline-block;
        }
    }

    .topbar-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
    }

    /* Strictly hidden on mobile (< 640px) */
    .topbar-desktop-only {
        display: none !important;
    }

    @media (min-width: 640px) {
        .topbar-desktop-only {
            display: inline-flex !important;
        }
        .topbar-mobile-more-btn {
            display: none !important;
        }
    }

    :global(.spin-sync-icon) {
        animation: navSyncSpin 1s linear infinite;
    }

    @keyframes navSyncSpin {
        to { transform: rotate(360deg); }
    }

    .nav-scan-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 32px;
        padding: 0 10px;
        border-radius: 8px;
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

    @media (min-width: 640px) {
        .scan-label-short {
            display: none;
        }
        .scan-label-full {
            display: inline;
        }
        .nav-scan-btn {
            padding: 0 12px;
            border-radius: 10px;
        }
    }

    .topbar-icon-btn {
        width: 32px;
        height: 32px;
        border-radius: 8px;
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

    @media (min-width: 640px) {
        .topbar-icon-btn {
            border-radius: 10px;
        }
    }

    .topbar-icon-btn.is-active {
        border-color: var(--primary);
        background: var(--primary-light);
        color: var(--primary);
    }

    .topbar-palette-pill {
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 32px;
        padding: 0 10px;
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

    .topbar-profile-btn {
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 2px 9px 2px 3px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        cursor: pointer;
        flex-shrink: 0;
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
        color: var(--primary);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
    }

    .topbar-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .topbar-username {
        font-size: 12px;
        font-weight: 700;
        max-width: 90px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* MOBILE DROPDOWN MENU */
    .mobile-menu-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.35);
        backdrop-filter: blur(2px);
        z-index: 1250;
        pointer-events: auto;
    }

    .mobile-header-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        width: min(295px, calc(100vw - 24px));
        background: var(--card-bg-solid);
        border: 1px solid var(--border-color);
        border-radius: 18px;
        padding: 8px;
        box-shadow: 0 18px 40px -8px rgba(0, 0, 0, 0.45);
        z-index: 1260;
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    @media (min-width: 640px) {
        .mobile-menu-backdrop,
        .mobile-header-dropdown {
            display: none !important;
        }
    }

    .mobile-menu-profile-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px;
        border-radius: 12px;
        border: none;
        background: var(--list-bg);
        color: var(--text-dark);
        cursor: pointer;
        text-align: left;
        width: 100%;
    }

    .mobile-menu-avatar {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: var(--primary-light);
        color: var(--primary);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
    }

    .mobile-menu-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .mobile-menu-profile-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .mobile-menu-name-row {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .mobile-menu-name-row strong {
        font-size: 13px;
        font-weight: 800;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .mobile-pro-badge {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 6px;
        border-radius: 999px;
        background: var(--primary-light);
        color: var(--primary);
        font-size: 10px;
        font-weight: 800;
        flex-shrink: 0;
    }

    .mobile-menu-sub {
        font-size: 11px;
        color: var(--text-gray);
    }

    :global(.menu-trailing-icon) {
        color: var(--text-gray);
        flex-shrink: 0;
    }

    .mobile-menu-divider {
        height: 1px;
        background: var(--border-color);
        margin: 4px 6px;
    }

    .mobile-menu-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        padding: 10px;
        border-radius: 12px;
        border: none;
        background: transparent;
        color: var(--text-dark);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        text-align: left;
    }

    .mobile-menu-item:hover:not(.static-row) {
        background: var(--list-bg);
    }

    .mobile-menu-item.static-row {
        cursor: default;
    }

    .mobile-menu-item.danger {
        color: var(--expense, #f43f5e);
    }

    .menu-item-left {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
    }

    .menu-status-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 10.5px;
        font-weight: 700;
        padding: 3px 8px;
        border-radius: 999px;
        background: var(--list-bg);
        color: var(--text-gray);
        max-width: 125px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .menu-status-chip.online {
        background: rgba(16, 185, 129, 0.14);
        color: #10b981;
    }

    .menu-status-chip.error {
        background: rgba(244, 63, 94, 0.14);
        color: #f43f5e;
    }

    .menu-pill-hint {
        font-size: 11px;
        font-weight: 700;
        color: var(--text-gray);
        padding: 3px 8px;
        border-radius: 999px;
        background: var(--list-bg);
    }

    .mobile-palette-pills {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .mobile-pal-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 999px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-gray);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
    }

    .mobile-pal-btn.active {
        border-color: var(--primary);
        background: var(--primary-light);
        color: var(--primary);
    }
</style>
