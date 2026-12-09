<script>
    import {
        heroView,
        privacyMode,
        togglePrivacy,
        openAddTxModal,
        openTransferModal,
        openScanReceiptModal,
        activeTab
    } from '../stores/uiStore.js';
    import {
        transactions,
        filteredData,
        currentMonthSummary,
        categoryBudgetSummary,
        paydayDate,
        formatRp,
        cleanDateStr
    } from '../stores/financeStore.js';
    import { activeUser } from '../stores/authStore.js';
    import {
        computeFinancialHealthScore,
        toSafeInt
    } from '../utils/financeHelpers.js';

    $: totals = $filteredData.totals;
    $: monthData = $currentMonthSummary;
    $: budgetSummary = $categoryBudgetSummary;
    $: cycleInfo = budgetSummary.cycleInfo;

    // Daily Safe-to-Spend
    $: activeBudgetRemaining = budgetSummary.totalRemaining || 0;
    $: daysRemaining = Math.max(1, cycleInfo?.daysRemaining || 1);
    $: dailySafeToSpend = activeBudgetRemaining > 0
        ? Math.round(activeBudgetRemaining / daysRemaining)
        : 0;
    $: isOverBudget = activeBudgetRemaining < 0;

    // Today's Cashflow Snapshot (strictly today DD/MM/YYYY)
    $: todayStats = (() => {
        const now = new Date();
        const todayStr = String(now.getDate()).padStart(2, '0') + '/' +
                         String(now.getMonth() + 1).padStart(2, '0') + '/' +
                         now.getFullYear();
        let todayInc = 0;
        let todayExp = 0;
        let todayCount = 0;

        ($transactions || []).forEach(trx => {
            if (cleanDateStr(trx.date) !== todayStr) return;
            const amt = toSafeInt(trx.amount);
            if (trx.type === 'income') {
                todayInc += amt;
                todayCount++;
            } else if (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago') {
                todayExp += amt;
                todayCount++;
            }
        });
        return { todayInc, todayExp, todayCount, todayStr };
    })();

    // Previous month metrics for Health Score delta
    $: prevMonthMetrics = (() => {
        const now = new Date();
        let pm = now.getMonth(); // 1-12 previous month (since getMonth() is 0-11)
        let py = now.getFullYear();
        if (pm === 0) {
            pm = 12;
            py -= 1;
        }
        const prevKey = `${String(pm).padStart(2, '0')}/${py}`;
        let prevInc = 0;
        let prevExp = 0;

        ($transactions || []).forEach(trx => {
            const clean = cleanDateStr(trx.date);
            if (!clean || !clean.includes('/')) return;
            const parts = clean.split('/');
            if (parts.length !== 3) return;
            if (`${parts[1]}/${parts[2]}` !== prevKey) return;
            const amt = toSafeInt(trx.amount);
            if (trx.type === 'income') prevInc += amt;
            else if (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago') prevExp += amt;
        });

        return { prevInc, prevExp };
    })();

    // Financial Health Score (0-100)
    $: health = computeFinancialHealthScore({
        income: monthData.monthInc || 0,
        expense: monthData.monthExp || 0,
        budgetLimit: budgetSummary.totalLimit || 0,
        budgetSpent: budgetSummary.totalSpent || 0,
        prevIncome: prevMonthMetrics.prevInc,
        prevExpense: prevMonthMetrics.prevExp
    });

    function getGreeting() {
        const hour = new Date().getHours();
        if (hour < 11) return 'Selamat pagi';
        if (hour < 15) return 'Selamat siang';
        if (hour < 18) return 'Selamat sore';
        return 'Selamat malam';
    }
</script>

<section class="sekilas-dashboard" aria-label="Sekilas Hari Ini">
    <!-- TOP GREETING & QUICK VIEW TOGGLE -->
    <div class="sekilas-top-row">
        <div class="greeting-cluster">
            <span class="greeting-pill">✨ Sekilas Hari Ini</span>
            <h1 class="greeting-heading">
                {getGreeting()}, <span>{$activeUser?.name || 'Teman'}</span>
            </h1>
            <p class="greeting-sub">
                {#if cycleInfo.isPaydayToday}
                    🎉 <strong>Hari Gajian!</strong> Siklus baru dimulai (tgl {$paydayDate})
                {:else}
                    Siklus gajian tgl <strong>{$paydayDate}</strong> • <strong>{daysRemaining} hari</strong> menuju gajian
                {/if}
            </p>
        </div>

        <div class="hero-controls-cluster">
            <div class="segmented-view-pill" role="tablist">
                <button
                    type="button"
                    class="seg-btn"
                    class:active={$heroView === 'sisa'}
                    on:click={() => heroView.set('sisa')}
                    role="tab"
                    aria-selected={$heroView === 'sisa'}
                >
                    🎯 Aman Harian
                </button>
                <button
                    type="button"
                    class="seg-btn"
                    class:active={$heroView === 'wealth'}
                    on:click={() => heroView.set('wealth')}
                    role="tab"
                    aria-selected={$heroView === 'wealth'}
                >
                    🏦 Total Saldo
                </button>
            </div>
            <button
                type="button"
                class="hero-eye-btn"
                on:click={togglePrivacy}
                title={$privacyMode ? 'Tampilkan Nominal' : 'Sembunyikan Nominal'}
                aria-label="Toggle Privasi Saldo"
            >
                {$privacyMode ? '🙈' : '👁️'}
            </button>
        </div>
    </div>

    <!-- HERO GRID: SAFE-TO-SPEND CARD + HEALTH SCORE -->
    <div class="hero-main-grid">
        <!-- 1. DAILY SAFE-TO-SPEND HERO CARD -->
        <div class="budggt-card hero-safe-card">
            <div class="safe-card-glow"></div>

            {#if $heroView === 'sisa'}
                <div class="safe-card-header">
                    <div>
                        <span class="safe-eyebrow">Sisa Budget Harian</span>
                        <div class="safe-formula-hint">
                            Sisa Budget ({formatRp(activeBudgetRemaining, $privacyMode)}) ÷ {daysRemaining} hari
                        </div>
                    </div>
                    <button
                        type="button"
                        class="payday-chip"
                        on:click={() => activeTab.set('users')}
                        title="Ubah tanggal gajian di Pengaturan"
                    >
                        📅 {cycleInfo.isPaydayToday ? 'Hari Gajian!' : `${daysRemaining} hari lagi`}
                    </button>
                </div>

                <div class="safe-hero-amount tabular-nums" class:is-over={isOverBudget}>
                    {#if isOverBudget}
                        {formatRp(0, $privacyMode)}
                    {:else}
                        {formatRp(dailySafeToSpend, $privacyMode)}<span class="per-day-unit">/hari</span>
                    {/if}
                </div>

                {#if isOverBudget}
                    <div class="over-budget-alert-bar">
                        🚨 Budget bulan ini terlampaui sebesar <strong>{formatRp(Math.abs(activeBudgetRemaining), $privacyMode)}</strong>
                    </div>
                {:else}
                    <div class="cycle-progress-wrap">
                        <div class="cycle-progress-labels">
                            <span>Siklus Budget: Hari {cycleInfo.elapsedDays} dari {cycleInfo.totalDays}</span>
                            <span class="tabular-nums">{budgetSummary.totalPercentage}% terpakai</span>
                        </div>
                        <div class="cycle-track">
                            <div
                                class="cycle-fill"
                                class:warn={budgetSummary.totalPercentage >= 80 && budgetSummary.totalPercentage <= 100}
                                class:danger={budgetSummary.totalPercentage > 100}
                                style="width: {Math.min(100, budgetSummary.totalPercentage)}%;"
                            ></div>
                        </div>
                    </div>
                {/if}
            {:else}
                <div class="safe-card-header">
                    <div>
                        <span class="safe-eyebrow">Total Saldo Bersih (Net Worth)</span>
                        <div class="safe-formula-hint">
                            Aset {formatRp(totals.assetsTotal, $privacyMode)} − Kewajiban {formatRp(totals.liabilitiesTotal, $privacyMode)}
                        </div>
                    </div>
                    <button
                        type="button"
                        class="payday-chip"
                        on:click={() => activeTab.set('pockets')}
                    >
                        👛 Lihat Dompet
                    </button>
                </div>

                <div class="safe-hero-amount tabular-nums">
                    {formatRp(totals.netWorth, $privacyMode)}
                </div>

                <div class="networth-mini-row">
                    <span class="nw-pill good">💵 Kas Likuid: <strong class="tabular-nums">{formatRp(totals.cash, $privacyMode)}</strong></span>
                    <span class="nw-pill">🪙 Emas: <strong class="tabular-nums">{formatRp(totals.totalGold, $privacyMode)}</strong></span>
                </div>
            {/if}

            <!-- QUICK ACTION BAR -->
            <div class="hero-quick-actions">
                <button
                    type="button"
                    class="hq-btn primary"
                    on:click={() => openAddTxModal({ type: 'expense', title: 'Catat Pengeluaran' })}
                >
                    <span>＋</span> Catat
                </button>
                <button
                    type="button"
                    class="hq-btn scan"
                    on:click={openScanReceiptModal}
                >
                    <span>📷</span> Scan Struk
                </button>
                <button
                    type="button"
                    class="hq-btn"
                    on:click={openTransferModal}
                >
                    <span>⇄</span> Transfer
                </button>
            </div>
        </div>

        <!-- 2. FINANCIAL HEALTH SCORE (0-100) -->
        <div class="budggt-card health-score-card">
            <div class="health-header">
                <div>
                    <span class="safe-eyebrow">Skor Kesehatan Keuangan</span>
                    <h3 class="health-subtitle">Bulan {monthData.monthName}</h3>
                </div>
                <span class="health-status-badge {health.tone}">
                    {health.status}
                </span>
            </div>

            <div class="health-meter-row">
                <div class="health-ring" style="--score-pct: {health.score}%; --ring-accent: {health.tone === 'good' ? 'var(--income)' : health.tone === 'warn' ? 'var(--warning)' : 'var(--expense)'};">
                    <div class="health-ring-inner">
                        <strong class="tabular-nums">{health.score}</strong>
                        <span>/ 100</span>
                    </div>
                </div>

                <div class="health-details">
                    <div class="health-trend-pill {health.deltaVsLastMonth >= 0 ? 'up' : 'down'}">
                        {#if health.hasPrevData}
                            {health.deltaVsLastMonth >= 0 ? '▲' : '▼'}
                            {Math.abs(health.deltaVsLastMonth)} poin vs bulan lalu
                        {:else}
                            ✨ Baseline bulan pertama
                        {/if}
                    </div>
                    <div class="health-mini-metrics">
                        <div class="hm-row">
                            <span>Savings Rate</span>
                            <strong class="tabular-nums">{Math.round(monthData.savingsRate || 0)}%</strong>
                        </div>
                        <div class="hm-row">
                            <span>Budget Terpakai</span>
                            <strong class="tabular-nums">{budgetSummary.totalPercentage}%</strong>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- TODAY'S CASHFLOW SNAPSHOT (SIDE-BY-SIDE CARDS) -->
    <div class="today-snapshot-grid">
        <div class="budggt-card snapshot-card income">
            <div class="snap-top-line">
                <div class="snap-icon">📈</div>
                <span class="snap-label">Pemasukan Hari Ini</span>
                <button
                    type="button"
                    class="snap-add-mini"
                    on:click={() => openAddTxModal({ type: 'income', category: 'gaji', title: 'Catat Pemasukan' })}
                    title="Tambah Pemasukan Hari Ini"
                    aria-label="Tambah Pemasukan Hari Ini"
                >
                    ＋
                </button>
            </div>
            <strong class="snap-value tabular-nums text-inc">
                {formatRp(todayStats.todayInc, $privacyMode)}
            </strong>
        </div>

        <div class="budggt-card snapshot-card expense">
            <div class="snap-top-line">
                <div class="snap-icon">💸</div>
                <span class="snap-label">Pengeluaran Hari Ini</span>
                <button
                    type="button"
                    class="snap-add-mini"
                    on:click={() => openAddTxModal({ type: 'expense', category: 'makan', title: 'Catat Pengeluaran' })}
                    title="Tambah Pengeluaran Hari Ini"
                    aria-label="Tambah Pengeluaran Hari Ini"
                >
                    ＋
                </button>
            </div>
            <strong class="snap-value tabular-nums text-exp">
                {formatRp(todayStats.todayExp, $privacyMode)}
            </strong>
        </div>
    </div>
</section>

<style>
    .sekilas-dashboard {
        display: flex;
        flex-direction: column;
        gap: 14px;
        width: 100%;
        min-width: 0;
    }

    .sekilas-top-row {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
    }

    .greeting-cluster {
        min-width: 0;
        flex: 1 1 200px;
    }

    .greeting-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 800;
        color: var(--primary);
        background: var(--primary-light);
        padding: 4px 10px;
        border-radius: 999px;
        margin-bottom: 6px;
    }

    .greeting-heading {
        font-size: clamp(1.2rem, 5vw, 1.5rem);
        font-weight: 800;
        color: var(--text-dark);
        line-height: 1.2;
        letter-spacing: -0.02em;
        margin: 0;
    }

    .greeting-heading span {
        color: var(--primary);
    }

    .greeting-sub {
        font-size: 12px;
        color: var(--text-gray);
        margin: 3px 0 0;
    }

    .hero-controls-cluster {
        display: flex;
        align-items: center;
        gap: 6px;
        max-width: 100%;
        min-width: 0;
    }

    .segmented-view-pill {
        display: inline-flex;
        padding: 3px;
        border-radius: 13px;
        background: var(--card-bg-solid);
        border: 1px solid var(--border-color);
        gap: 3px;
        min-width: 0;
    }

    .seg-btn {
        border: none;
        background: transparent;
        color: var(--text-gray);
        font-size: 11.5px;
        font-weight: 700;
        padding: 6px 10px;
        border-radius: 10px;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.15s ease;
    }

    .seg-btn.active {
        background: var(--primary);
        color: #ffffff;
    }

    .hero-eye-btn {
        width: 36px;
        height: 36px;
        border-radius: 11px;
        border: 1px solid var(--border-color);
        background: var(--card-bg-solid);
        font-size: 15px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }

    .hero-main-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        width: 100%;
        min-width: 0;
    }

    @media (min-width: 900px) {
        .hero-main-grid {
            grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
            gap: 16px;
        }
    }

    .hero-safe-card {
        position: relative;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 12px;
        min-width: 0;
    }

    .safe-card-glow {
        position: absolute;
        top: -60px;
        right: -50px;
        width: 190px;
        height: 190px;
        border-radius: 50%;
        background: var(--primary-light);
        filter: blur(45px);
        pointer-events: none;
    }

    .safe-card-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        position: relative;
        z-index: 1;
        min-width: 0;
    }

    .safe-card-header > div {
        min-width: 0;
        flex: 1;
    }

    .safe-eyebrow {
        font-size: 11px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-gray);
        display: block;
    }

    .safe-formula-hint {
        font-size: 11px;
        color: var(--text-muted);
        margin-top: 2px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .payday-chip {
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 11px;
        font-weight: 700;
        padding: 5px 9px;
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
    }

    .safe-hero-amount {
        font-size: clamp(1.5rem, 7vw, 2.25rem);
        font-weight: 800;
        letter-spacing: -0.03em;
        color: var(--text-dark);
        line-height: 1.12;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        position: relative;
        z-index: 1;
        max-width: 100%;
    }

    .safe-hero-amount.is-over {
        color: var(--expense);
    }

    .per-day-unit {
        font-size: clamp(0.8rem, 3vw, 1rem);
        font-weight: 600;
        color: var(--text-gray);
        margin-left: 3px;
    }

    .over-budget-alert-bar {
        background: var(--expense-light);
        color: var(--expense);
        border: 1px solid var(--expense);
        border-radius: 12px;
        padding: 8px 11px;
        font-size: 12px;
        font-weight: 600;
    }

    .cycle-progress-wrap {
        display: flex;
        flex-direction: column;
        gap: 5px;
        min-width: 0;
    }

    .cycle-progress-labels {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 11px;
        color: var(--text-gray);
        font-weight: 600;
    }

    .cycle-track {
        width: 100%;
        height: 8px;
        border-radius: 999px;
        background: var(--list-bg);
        overflow: hidden;
    }

    .cycle-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--jago-gradient);
        transition: width 0.35s ease;
    }

    .cycle-fill.warn {
        background: linear-gradient(90deg, #f59e0b, #fbbf24);
    }

    .cycle-fill.danger {
        background: linear-gradient(90deg, #e11d48, #f43f5e);
    }

    .networth-mini-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .nw-pill {
        font-size: 11.5px;
        color: var(--text-gray);
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        padding: 5px 9px;
        border-radius: 10px;
    }

    .hero-quick-actions {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        position: relative;
        z-index: 1;
        width: 100%;
    }

    .hq-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 9px 6px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        min-width: 0;
        transition: transform 0.15s ease, border-color 0.15s ease;
    }

    .hq-btn:hover {
        transform: translateY(-1px);
        border-color: var(--primary);
    }

    .hq-btn.primary {
        background: var(--jago-gradient);
        color: #ffffff;
        border: none;
    }

    .hq-btn.scan {
        background: var(--primary-light);
        color: var(--primary);
        border-color: var(--glass-border);
    }

    /* HEALTH SCORE CARD */
    .health-score-card {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 12px;
        min-width: 0;
    }

    .health-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
    }

    .health-subtitle {
        font-size: 14.5px;
        font-weight: 800;
        color: var(--text-dark);
        margin: 2px 0 0;
    }

    .health-status-badge {
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 800;
        flex-shrink: 0;
    }

    .health-status-badge.good {
        background: var(--income-light);
        color: var(--income);
    }

    .health-status-badge.warn {
        background: var(--warning-light);
        color: var(--warning);
    }

    .health-status-badge.bad {
        background: var(--expense-light);
        color: var(--expense);
    }

    .health-meter-row {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
    }

    .health-ring {
        width: 78px;
        height: 78px;
        border-radius: 50%;
        background: conic-gradient(var(--ring-accent) var(--score-pct), var(--list-bg) 0);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        padding: 7px;
    }

    @media (min-width: 400px) {
        .health-ring {
            width: 88px;
            height: 88px;
            padding: 8px;
        }
    }

    .health-ring-inner {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        background: var(--card-bg-solid);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        line-height: 1;
    }

    .health-ring-inner strong {
        font-size: 21px;
        font-weight: 800;
        color: var(--text-dark);
    }

    .health-ring-inner span {
        font-size: 10px;
        color: var(--text-muted);
        font-weight: 700;
        margin-top: 2px;
    }

    .health-details {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
    }

    .health-trend-pill {
        font-size: 11px;
        font-weight: 700;
        padding: 4px 8px;
        border-radius: 9px;
        background: var(--list-bg);
        color: var(--text-gray);
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .health-trend-pill.up {
        color: var(--income);
        background: var(--income-light);
    }

    .health-trend-pill.down {
        color: var(--expense);
        background: var(--expense-light);
    }

    .health-mini-metrics {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .hm-row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 11.5px;
        color: var(--text-gray);
    }

    .hm-row strong {
        color: var(--text-dark);
    }

    /* TODAY'S CASHFLOW SNAPSHOT (ZERO RIGHT-EDGE CLIPPING) */
    .today-snapshot-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
        width: 100%;
        min-width: 0;
    }

    @media (min-width: 360px) {
        .today-snapshot-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
        }
    }

    .snapshot-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px !important;
        border-radius: 16px !important;
        min-width: 0;
        overflow: hidden;
    }

    @media (min-width: 640px) {
        .snapshot-card {
            padding: 16px !important;
            border-radius: 18px !important;
        }
    }

    .snap-top-line {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
    }

    .snap-icon {
        width: 30px;
        height: 30px;
        border-radius: 9px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        background: var(--list-bg);
        flex-shrink: 0;
    }

    .snapshot-card.income .snap-icon {
        background: var(--income-light);
    }

    .snapshot-card.expense .snap-icon {
        background: var(--expense-light);
    }

    .snap-label {
        flex: 1;
        min-width: 0;
        font-size: 11px;
        font-weight: 700;
        color: var(--text-gray);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .snap-value {
        font-size: clamp(1.05rem, 4.5vw, 1.5rem);
        font-weight: 800;
        line-height: 1.15;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        display: block;
        max-width: 100%;
    }

    .snap-add-mini {
        width: 24px;
        height: 24px;
        border-radius: 8px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-weight: 800;
        font-size: 12px;
        cursor: pointer;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
    }

    .snap-add-mini:hover {
        border-color: var(--primary);
        color: var(--primary);
    }

    .text-inc {
        color: var(--income);
    }

    .text-exp {
        color: var(--expense);
    }
</style>
