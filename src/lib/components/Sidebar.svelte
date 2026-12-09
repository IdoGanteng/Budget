<script>
    import {
        activeTab,
        sidebarCollapsed,
        toggleSidebar,
        openAddTxModal,
        openScanReceiptModal,
        palette,
        setPalette,
        theme,
        toggleTheme
    } from '../stores/uiStore.js';
    import { activeUser } from '../stores/authStore.js';

    const navItems = [
        { id: 'home', label: 'Dashboard', icon: '🏠' },
        { id: 'pockets', label: 'Dompet', icon: '👛' },
        { id: 'budget', label: 'Budget', icon: '🎯' },
        { id: 'report', label: 'Laporan', icon: '📊' },
        { id: 'users', label: 'Pengaturan', icon: '⚙️' }
    ];

    function selectNav(id) {
        activeTab.set(id);
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
    }
</script>

<aside class="ark-sidebar" class:collapsed={$sidebarCollapsed} aria-label="Navigasi Sidebar Desktop">
    <div class="sidebar-top">
        <div class="sidebar-brand-row">
            <div class="sidebar-brand" on:click={() => selectNav('home')} role="button" tabindex="0" on:keydown={(e) => e.key === 'Enter' && selectNav('home')}>
                <div class="brand-logo-mini">ARK</div>
                {#if !$sidebarCollapsed}
                    <div class="brand-text">
                        <strong>ARK OS</strong>
                        <span>Personal Finance</span>
                    </div>
                {/if}
            </div>
            <button
                type="button"
                class="sidebar-collapse-btn"
                on:click={toggleSidebar}
                title={$sidebarCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
                aria-label="Toggle Sidebar"
            >
                {$sidebarCollapsed ? '»' : '«'}
            </button>
        </div>

        <div class="sidebar-cta-stack">
            <button
                type="button"
                class="sidebar-primary-btn"
                on:click={() => openAddTxModal({ type: 'expense', title: 'Catat Transaksi' })}
                title="Catat Transaksi Cepat"
            >
                <span class="cta-plus">＋</span>
                {#if !$sidebarCollapsed}<span>Catat Transaksi</span>{/if}
            </button>
            <button
                type="button"
                class="sidebar-scan-btn"
                on:click={openScanReceiptModal}
                title="Scan Struk Belanja dengan Gemini AI"
            >
                <span>📷</span>
                {#if !$sidebarCollapsed}<span>Scan Struk AI</span>{/if}
            </button>
        </div>

        <nav class="sidebar-nav-list">
            {#each navItems as item}
                <button
                    type="button"
                    class="sidebar-nav-item"
                    class:active={$activeTab === item.id || (item.id === 'report' && $activeTab === 'analytics')}
                    on:click={() => selectNav(item.id)}
                    title={item.label}
                >
                    <span class="nav-ico">{item.icon}</span>
                    {#if !$sidebarCollapsed}
                        <span class="nav-lbl">{item.label}</span>
                    {/if}
                </button>
            {/each}
        </nav>
    </div>

    <div class="sidebar-bottom">
        {#if !$sidebarCollapsed}
            <div class="sidebar-theme-box">
                <span class="theme-box-title">Tema & Mode</span>
                <div class="theme-palette-row">
                    <button
                        type="button"
                        class="palette-mini-btn"
                        class:active={$palette === 'bamboo'}
                        on:click={() => setPalette('bamboo')}
                    >
                        <span class="palette-dot bamboo"></span> Bamboo
                    </button>
                    <button
                        type="button"
                        class="palette-mini-btn"
                        class:active={$palette === 'burgundy'}
                        on:click={() => setPalette('burgundy')}
                    >
                        <span class="palette-dot burgundy"></span> Burgundy
                    </button>
                </div>
                <button type="button" class="mode-toggle-wide" on:click={toggleTheme}>
                    {$theme === 'dark' ? '🌙 Mode Gelap' : '☀️ Mode Terang'}
                </button>
            </div>
        {/if}

        <button
            type="button"
            class="sidebar-user-pill"
            on:click={() => selectNav('users')}
            title="Profil Aktif: {$activeUser?.name}"
        >
            <span class="sidebar-avatar">
                {#if $activeUser?.picture}
                    <img src={$activeUser.picture} alt={$activeUser.name} />
                {:else}
                    {$activeUser?.avatar || '👤'}
                {/if}
            </span>
            {#if !$sidebarCollapsed}
                <div class="sidebar-user-meta">
                    <strong>{$activeUser?.name || 'User'}</strong>
                    <span>{$activeUser?.role || 'Member'}</span>
                </div>
            {/if}
        </button>
    </div>
</aside>

<style>
    .sidebar-top {
        display: flex;
        flex-direction: column;
        gap: 18px;
    }

    .sidebar-brand-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .sidebar-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
    }

    .brand-text {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
    }

    .brand-text strong {
        font-size: 15px;
        font-weight: 800;
        color: var(--text-dark);
    }

    .brand-text span {
        font-size: 11px;
        color: var(--text-gray);
        font-weight: 600;
    }

    .sidebar-collapse-btn {
        width: 28px;
        height: 28px;
        border-radius: 9px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-gray);
        cursor: pointer;
        font-size: 13px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }

    .sidebar-collapse-btn:hover {
        color: var(--text-dark);
        border-color: var(--primary);
    }

    .sidebar-cta-stack {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .sidebar-primary-btn {
        width: 100%;
        padding: 11px 14px;
        border-radius: 14px;
        border: none;
        background: var(--jago-gradient);
        color: #ffffff;
        font-size: 13px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
        box-shadow: 0 6px 18px var(--primary-glow);
        transition: transform 0.15s ease;
    }

    .sidebar-primary-btn:hover {
        transform: translateY(-1px);
    }

    .sidebar-scan-btn {
        width: 100%;
        padding: 9px 12px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 12.5px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        cursor: pointer;
    }

    .sidebar-scan-btn:hover {
        border-color: var(--primary);
        background: var(--primary-light);
    }

    .sidebar-nav-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .sidebar-nav-item {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 10px 12px;
        border-radius: 13px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-gray);
        font-size: 13.5px;
        font-weight: 600;
        cursor: pointer;
        text-align: left;
        transition: all 0.15s ease;
    }

    .sidebar-nav-item:hover {
        background: var(--list-bg);
        color: var(--text-dark);
    }

    .sidebar-nav-item.active {
        background: var(--primary-light);
        color: var(--primary);
        border-color: var(--glass-border);
        font-weight: 800;
    }

    .nav-ico {
        font-size: 16px;
        width: 22px;
        text-align: center;
        flex-shrink: 0;
    }

    .sidebar-bottom {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .sidebar-theme-box {
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        border-radius: 16px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .theme-box-title {
        font-size: 11px;
        font-weight: 700;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }

    .theme-palette-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
    }

    .palette-mini-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 6px 8px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--card-bg-solid);
        color: var(--text-gray);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
    }

    .palette-mini-btn.active {
        border-color: var(--primary);
        color: var(--text-dark);
        background: var(--primary-light);
    }

    .mode-toggle-wide {
        width: 100%;
        padding: 7px 10px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--card-bg-solid);
        color: var(--text-dark);
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
    }

    .sidebar-user-pill {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 14px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        cursor: pointer;
        text-align: left;
    }

    .sidebar-avatar {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: var(--primary-light);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        overflow: hidden;
        flex-shrink: 0;
    }

    .sidebar-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .sidebar-user-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .sidebar-user-meta strong {
        font-size: 13px;
        font-weight: 700;
        color: var(--text-dark);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .sidebar-user-meta span {
        font-size: 11px;
        color: var(--text-gray);
    }
</style>
