<script>
    import { activeTab, openAddTxModal } from '../stores/uiStore.js';

    function handleTabClick(tab) {
        activeTab.set(tab);
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
    }
</script>

<nav class="mobile-bottom-bar md:hidden" aria-label="Navigasi Bawah Mobile">
    <!-- 1: DASHBOARD -->
    <button
        type="button"
        class="mobile-tab-btn"
        class:active={$activeTab === 'home'}
        on:click={() => handleTabClick('home')}
        title="Dashboard"
    >
        <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
        <span>Dashboard</span>
    </button>

    <!-- 2: DOMPET -->
    <button
        type="button"
        class="mobile-tab-btn"
        class:active={$activeTab === 'pockets'}
        on:click={() => handleTabClick('pockets')}
        title="Dompet & Kantong"
    >
        <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"></path>
            <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"></path>
        </svg>
        <span>Dompet</span>
    </button>

    <!-- 3 (CENTER): [+] CATAT -->
    <div class="mobile-fab-wrapper">
        <button
            type="button"
            class="mobile-fab-center"
            on:click={() => openAddTxModal({ type: 'expense', category: 'makan', title: 'Catat Transaksi' })}
            title="Catat Transaksi"
            aria-label="Catat Transaksi"
        >
            <span class="mobile-fab-plus">＋</span>
        </button>
    </div>

    <!-- 4: BUDGET -->
    <button
        type="button"
        class="mobile-tab-btn"
        class:active={$activeTab === 'budget'}
        on:click={() => handleTabClick('budget')}
        title="Budget"
    >
        <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"></circle>
            <circle cx="12" cy="12" r="5"></circle>
            <circle cx="12" cy="12" r="1"></circle>
        </svg>
        <span>Budget</span>
    </button>

    <!-- 5: LAPORAN -->
    <button
        type="button"
        class="mobile-tab-btn"
        class:active={$activeTab === 'report' || $activeTab === 'analytics'}
        on:click={() => handleTabClick('report')}
        title="Laporan"
    >
        <svg class="tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="20" x2="18" y2="10"></line>
            <line x1="12" y1="20" x2="12" y2="4"></line>
            <line x1="6" y1="20" x2="6" y2="14"></line>
        </svg>
        <span>Laporan</span>
    </button>
</nav>

<style>
    .mobile-bottom-bar {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        width: 100%;
        max-width: 100vw;
        z-index: 1400;
        align-items: center;
        justify-items: center;
        padding-top: 8px;
        padding-bottom: max(0.5rem, env(safe-area-inset-bottom, 0px));
        padding-left: 4px;
        padding-right: 4px;
        background: rgba(15, 23, 21, 0.95);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        box-shadow: 0 -6px 24px rgba(0, 0, 0, 0.32);
        box-sizing: border-box;
    }

    :global([data-theme="dark"][data-palette="burgundy"]) .mobile-bottom-bar {
        background: rgba(22, 13, 17, 0.95);
    }

    :global([data-theme="light"]) .mobile-bottom-bar {
        background: rgba(255, 255, 255, 0.95);
        border-top: 1px solid var(--border-color);
        box-shadow: 0 -4px 18px rgba(15, 23, 42, 0.08);
    }

    @media (min-width: 768px) {
        .mobile-bottom-bar {
            display: none !important;
        }
    }

    .mobile-tab-btn {
        background: none;
        border: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        color: var(--text-gray);
        cursor: pointer;
        width: 100%;
        min-width: 0;
        height: 100%;
        padding: 4px 2px;
        transition: color 0.12s ease, transform 0.1s ease;
        text-align: center;
    }

    .mobile-tab-btn:active {
        transform: scale(0.92);
    }

    .tab-icon {
        width: 19px;
        height: 19px;
        stroke: currentColor;
        flex-shrink: 0;
    }

    .mobile-tab-btn span {
        font-size: 10px;
        font-weight: 600;
        line-height: 1.1;
        white-space: nowrap;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .mobile-tab-btn.active {
        color: var(--primary);
        font-weight: 800;
    }

    .mobile-tab-btn.active .tab-icon {
        stroke: var(--primary);
        transform: translateY(-1px);
    }

    .mobile-fab-wrapper {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        position: relative;
    }

    .mobile-fab-center {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: var(--jago-gradient);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 6px 18px var(--primary-glow);
        margin-top: -18px;
        border: 3px solid var(--bg-color);
        cursor: pointer;
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        outline: none;
    }

    .mobile-fab-center:active {
        transform: scale(0.92);
    }

    .mobile-fab-plus {
        font-size: 24px;
        font-weight: 700;
        line-height: 1;
        margin-top: -1px;
        color: #ffffff;
        user-select: none;
    }
</style>
