<script>
    import { onDestroy } from 'svelte';
    import Chart from 'chart.js/auto';
    import {
        transactions,
        filteredData,
        monthsList,
        selectedMonth,
        currentMonthSummary,
        categoryBudgetSummary,
        formatRp,
        exportToCSV,
        cleanDateStr,
        CATEGORIES
    } from '../stores/financeStore.js';
    import {
        reportSubTab,
        theme,
        palette,
        privacyMode,
        openCsvImportModal,
        showToast
    } from '../stores/uiStore.js';
    import {
        toSafeInt,
        generateLocalInsightsAndRoast,
        buildLocalAdvisorReply
    } from '../utils/financeHelpers.js';
    import MonthlyReportView from './MonthlyReportView.svelte';

    const INDO_MONTHS = [
        '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const INDO_SHORT = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

    let trendCanvas;
    let catCanvas;
    let trendChart = null;
    let catChart = null;

    // Calendar state
    const now = new Date();
    let calMonth = now.getMonth() + 1;
    let calYear = now.getFullYear();
    let selectedDayKey = null;

    // AI Advisor state
    let advisorQuestion = '';
    let advisorLoading = false;
    let advisorMessages = [];
    let advisorCloudStatus = 'ready'; // 'ready' | 'offline_fallback'

    $: currentTheme = $theme;
    $: currentPalette = $palette;
    $: monthData = $currentMonthSummary;
    $: budgetSummary = $categoryBudgetSummary;

    // 6-Month Cashflow Trend Data
    $: sixMonthSeries = (() => {
        const list = [];
        for (let offset = 5; offset >= 0; offset--) {
            const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
            const m = d.getMonth() + 1;
            const y = d.getFullYear();
            const key = `${String(m).padStart(2, '0')}/${y}`;
            let inc = 0;
            let exp = 0;

            ($transactions || []).forEach(trx => {
                const clean = cleanDateStr(trx.date);
                if (!clean || !clean.includes('/')) return;
                const p = clean.split('/');
                if (p.length !== 3 || `${p[1]}/${p[2]}` !== key) return;
                const amt = toSafeInt(trx.amount);
                if (trx.type === 'income') inc += amt;
                else if (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago') exp += amt;
            });

            list.push({
                key,
                label: `${INDO_SHORT[m]} ${String(y).slice(-2)}`,
                inc,
                exp
            });
        }
        return list;
    })();

    // Category Breakdown
    $: topCategories = Object.entries($filteredData.catExpensesMap || {})
        .filter(([_, amt]) => amt > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([key, amt]) => {
            const meta = CATEGORIES[key] || { name: key.toUpperCase(), icon: '📦', color: '#64748b' };
            const total = $filteredData.filteredExp || 1;
            return {
                key,
                name: meta.name,
                icon: meta.icon,
                color: meta.color,
                amount: amt,
                pct: Math.round((amt / total) * 100)
            };
        });

    // Previous month category totals for local insights / AI summary
    $: prevMonthCats = (() => {
        let pm = now.getMonth();
        let py = now.getFullYear();
        if (pm === 0) { pm = 12; py -= 1; }
        const prevKey = `${String(pm).padStart(2, '0')}/${py}`;
        const map = {};
        ($transactions || []).forEach(trx => {
            if (trx.type !== 'expense' && trx.type !== 'jago' && trx.type !== 'inv_jago') return;
            const clean = cleanDateStr(trx.date);
            if (!clean || !clean.includes('/')) return;
            const parts = clean.split('/');
            if (parts.length !== 3 || `${parts[1]}/${parts[2]}` !== prevKey) return;
            const cat = String(trx.category || 'lainnya').toLowerCase();
            map[cat] = (map[cat] || 0) + toSafeInt(trx.amount);
        });
        return map;
    })();

    $: localAdvisorData = generateLocalInsightsAndRoast({
        monthCatExpenses: monthData.monthCatExpenses || {},
        prevCatExpenses: prevMonthCats,
        monthInc: monthData.monthInc || 0,
        monthExp: monthData.monthExp || 0,
        daysToPayday: budgetSummary?.cycleInfo?.daysRemaining || 15,
        dailySafeToSpend: budgetSummary?.dailySafeToSpend || 0,
        categoriesMeta: CATEGORIES,
        txs: monthData.monthTxs || []
    });

    // Heatmap Calendar Grid
    $: calendarData = (() => {
        const daysInMonth = new Date(calYear, calMonth, 0).getDate();
        const firstDayRaw = new Date(calYear, calMonth - 1, 1).getDay(); // 0=Sun..6=Sat
        const leadingBlanks = (firstDayRaw + 6) % 7; // Monday=0..Sunday=6

        const dayMap = {};
        const targetSuffix = `${String(calMonth).padStart(2, '0')}/${calYear}`;
        ($transactions || []).forEach(trx => {
            const clean = cleanDateStr(trx.date);
            if (!clean || !clean.includes('/')) return;
            const parts = clean.split('/');
            if (parts.length !== 3 || `${parts[1]}/${parts[2]}` !== targetSuffix) return;
            const dNum = parseInt(parts[0], 10);
            if (!dayMap[dNum]) dayMap[dNum] = { spent: 0, income: 0, items: [] };
            dayMap[dNum].items.push(trx);
            const amt = toSafeInt(trx.amount);
            if (trx.type === 'income') dayMap[dNum].income += amt;
            else if (trx.type === 'expense' || trx.type === 'jago' || trx.type === 'inv_jago') dayMap[dNum].spent += amt;
        });

        const maxSpent = Math.max(1, ...Object.values(dayMap).map(d => d.spent));
        const cells = [];
        for (let b = 0; b < leadingBlanks; b++) cells.push({ blank: true });
        for (let day = 1; day <= daysInMonth; day++) {
            const info = dayMap[day] || { spent: 0, income: 0, items: [] };
            const ratio = info.spent / maxSpent;
            let level = 0;
            if (info.spent > 0) {
                if (ratio >= 0.75) level = 4;
                else if (ratio >= 0.45) level = 3;
                else if (ratio >= 0.2) level = 2;
                else level = 1;
            }
            const dateKey = `${String(day).padStart(2, '0')}/${targetSuffix}`;
            cells.push({
                blank: false,
                day,
                dateKey,
                spent: info.spent,
                income: info.income,
                items: info.items,
                level
            });
        }
        return { cells, maxSpent };
    })();

    $: selectedDayObj = selectedDayKey
        ? calendarData.cells.find(c => !c.blank && c.dateKey === selectedDayKey)
        : null;

    function shiftCalMonth(delta) {
        let m = calMonth + delta;
        let y = calYear;
        if (m === 0) { m = 12; y -= 1; }
        else if (m === 13) { m = 1; y += 1; }
        calMonth = m;
        calYear = y;
        selectedDayKey = null;
    }

    // Render Chart.js when overview sub-tab is mounted
    $: if ($reportSubTab === 'overview' && (trendCanvas || catCanvas) && currentTheme && currentPalette && sixMonthSeries) {
        renderCharts();
    }

    function renderCharts() {
        const isDark = currentTheme === 'dark';
        const textCol = isDark ? '#cbd5e1' : '#334155';
        const gridCol = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
        const incColor = '#10B981';
        const expColor = currentPalette === 'burgundy' ? '#E11D48' : '#f43f5e';

        if (trendCanvas) {
            if (trendChart) trendChart.destroy();
            trendChart = new Chart(trendCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: sixMonthSeries.map(s => s.label),
                    datasets: [
                        { label: 'Pemasukan', data: sixMonthSeries.map(s => s.inc), backgroundColor: incColor, borderRadius: 6 },
                        { label: 'Pengeluaran', data: sixMonthSeries.map(s => s.exp), backgroundColor: expColor, borderRadius: 6 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { grid: { display: false }, ticks: { color: textCol, font: { size: 11, weight: '600' } } },
                        y: {
                            grid: { color: gridCol },
                            ticks: {
                                color: textCol,
                                font: { size: 11 },
                                callback: (v) => v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}jt` : v >= 1000 ? `${Math.round(v / 1000)}rb` : v
                            }
                        }
                    },
                    plugins: {
                        legend: { labels: { color: textCol, usePointStyle: true } },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => ` ${ctx.dataset.label}: ${formatRp(ctx.raw || 0, $privacyMode)}`
                            }
                        }
                    }
                }
            });
        }

        if (catCanvas) {
            if (catChart) catChart.destroy();
            const list = topCategories.length > 0 ? topCategories : [{ name: 'Belum ada data', amount: 1, color: '#64748b' }];
            catChart = new Chart(catCanvas.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: list.map(c => c.name),
                    datasets: [{
                        data: list.map(c => c.amount),
                        backgroundColor: list.map(c => c.color),
                        borderWidth: 2,
                        borderColor: isDark ? '#121c1a' : '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '68%',
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => ` ${ctx.label}: ${formatRp(ctx.raw || 0, $privacyMode)}`
                            }
                        }
                    }
                }
            });
        }
    }

    onDestroy(() => {
        if (trendChart) trendChart.destroy();
        if (catChart) catChart.destroy();
    });

    async function askAdvisor(presetQ = null) {
        const q = String(presetQ || advisorQuestion || '').trim();
        if (!q || advisorLoading) return;
        if (!presetQ) advisorQuestion = '';

        advisorMessages = [...advisorMessages, { role: 'user', text: q }];
        advisorLoading = true;

        const summaryPayload = {
            monthLabel: monthData.monthName,
            income: monthData.monthInc || 0,
            expense: monthData.monthExp || 0,
            savingsRate: Math.round(monthData.savingsRate || 0),
            daysToPayday: budgetSummary?.cycleInfo?.daysRemaining || 15,
            dailySafeToSpend: budgetSummary?.dailySafeToSpend || 0,
            categories: monthData.monthCatExpenses || {},
            prevCategories: prevMonthCats
        };

        try {
            const res = await fetch('/api/ai-advisor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question: q, summary: summaryPayload })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.answer) {
                advisorCloudStatus = 'ready';
                advisorMessages = [...advisorMessages, { role: 'ai', text: data.answer, source: 'Gemini AI' }];
            } else {
                advisorCloudStatus = 'offline_fallback';
                const fallbackReply = buildLocalAdvisorReply(q, summaryPayload);
                advisorMessages = [...advisorMessages, { role: 'ai', text: fallbackReply, source: 'Analisa Lokal' }];
            }
        } catch {
            advisorCloudStatus = 'offline_fallback';
            const fallbackReply = buildLocalAdvisorReply(q, summaryPayload);
            advisorMessages = [...advisorMessages, { role: 'ai', text: fallbackReply, source: 'Analisa Lokal' }];
        } finally {
            advisorLoading = false;
        }
    }
</script>

<section class="laporan-hub" aria-label="Laporan dan Analisa">
    <!-- SUB-NAVIGATION HEADER -->
    <div class="budggt-card hub-header">
        <div class="hub-top-row">
            <div>
                <span class="hub-eyebrow">Laporan &amp; Analisa</span>
                <h2 class="hub-title">Intelijen Keuangan</h2>
            </div>

            <div class="hub-csv-actions">
                <button type="button" class="hub-pill-btn" on:click={openCsvImportModal}>
                    📤 Impor Mutasi CSV
                </button>
                <button type="button" class="hub-pill-btn primary" on:click={exportToCSV}>
                    📥 Ekspor CSV
                </button>
            </div>
        </div>

        <div class="hub-subtabs" role="tablist">
            <button type="button" class="subtab-btn" class:active={$reportSubTab === 'overview'} on:click={() => reportSubTab.set('overview')}>
                📈 Tren &amp; Kategori
            </button>
            <button type="button" class="subtab-btn" class:active={$reportSubTab === 'calendar'} on:click={() => reportSubTab.set('calendar')}>
                🗓️ Kalender Aktivitas
            </button>
            <button type="button" class="subtab-btn" class:active={$reportSubTab === 'advisor'} on:click={() => reportSubTab.set('advisor')}>
                🤖 AI Advisor &amp; Roast
            </button>
            <button type="button" class="subtab-btn" class:active={$reportSubTab === 'statement'} on:click={() => reportSubTab.set('statement')}>
                📑 Laporan A4
            </button>
        </div>
    </div>

    <!-- 1. OVERVIEW: 6-MONTH CASHFLOW & CATEGORY CHARTS -->
    {#if $reportSubTab === 'overview'}
        <div class="overview-grid">
            <div class="budggt-card chart-card">
                <div class="card-head-inline">
                    <h3>Arus Kas 6 Bulan Terakhir</h3>
                    <span class="mini-badge">Pemasukan vs Pengeluaran</span>
                </div>
                <div class="chart-box">
                    <canvas bind:this={trendCanvas}></canvas>
                </div>
            </div>

            <div class="budggt-card chart-card">
                <div class="card-head-inline">
                    <h3>Distribusi Kategori</h3>
                    <select class="mini-select" bind:value={$selectedMonth}>
                        <option value="all">Semua Bulan</option>
                        {#each $monthsList as m}
                            <option value={m}>{m}</option>
                        {/each}
                    </select>
                </div>
                <div class="cat-chart-split">
                    <div class="doughnut-wrap">
                        <canvas bind:this={catCanvas}></canvas>
                    </div>
                    <div class="cat-legend-list">
                        {#if topCategories.length === 0}
                            <p class="empty-txt">Belum ada pengeluaran pada periode ini.</p>
                        {:else}
                            {#each topCategories as c}
                                <div class="cat-legend-row">
                                    <span class="cat-dot" style="background: {c.color};"></span>
                                    <span class="cat-name">{c.icon} {c.name}</span>
                                    <span class="cat-val tabular-nums">{formatRp(c.amount, $privacyMode)} ({c.pct}%)</span>
                                </div>
                            {/each}
                        {/if}
                    </div>
                </div>
            </div>
        </div>

    <!-- 2. SPENDING ACTIVITY HEATMAP CALENDAR -->
    {:else if $reportSubTab === 'calendar'}
        <div class="budggt-card heatmap-card">
            <div class="cal-header">
                <div>
                    <h3>Kalender Aktivitas Pengeluaran</h3>
                    <p>Klik tanggal untuk melihat rincian transaksi harian.</p>
                </div>
                <div class="cal-nav">
                    <button type="button" class="cal-nav-btn" on:click={() => shiftCalMonth(-1)}>‹</button>
                    <strong class="cal-month-title">{INDO_MONTHS[calMonth]} {calYear}</strong>
                    <button type="button" class="cal-nav-btn" on:click={() => shiftCalMonth(1)}>›</button>
                </div>
            </div>

            <div class="cal-weekdays">
                {#each DAY_HEADERS as dh}
                    <span>{dh}</span>
                {/each}
            </div>

            <div class="cal-grid">
                {#each calendarData.cells as cell}
                    {#if cell.blank}
                        <div class="cal-cell blank"></div>
                    {:else}
                        <button
                            type="button"
                            class="cal-cell level-{cell.level}"
                            class:selected={selectedDayKey === cell.dateKey}
                            on:click={() => selectedDayKey = cell.dateKey}
                            title="{cell.dateKey}: {formatRp(cell.spent, $privacyMode)}"
                        >
                            <span class="cal-day-num">{cell.day}</span>
                            {#if cell.spent > 0}
                                <span class="cal-day-amt tabular-nums">
                                    {$privacyMode ? '•••' : (cell.spent >= 1_000_000 ? `${(cell.spent / 1_000_000).toFixed(1)}jt` : `${Math.round(cell.spent / 1000)}rb`)}
                                </span>
                            {/if}
                        </button>
                    {/if}
                {/each}
            </div>

            {#if selectedDayObj}
                <div class="cal-day-detail">
                    <div class="cdd-head">
                        <strong>Aktivitas {selectedDayObj.dateKey}</strong>
                        <span class="tabular-nums">Keluar: {formatRp(selectedDayObj.spent, $privacyMode)} • Masuk: {formatRp(selectedDayObj.income, $privacyMode)}</span>
                    </div>
                    {#if selectedDayObj.items.length === 0}
                        <p class="empty-txt">Tidak ada transaksi pada tanggal ini.</p>
                    {:else}
                        <ul class="cdd-list">
                            {#each selectedDayObj.items as tx}
                                <li>
                                    <span>{CATEGORIES[tx.category?.toLowerCase()]?.icon || '💸'} {tx.desc}</span>
                                    <strong class="tabular-nums">{formatRp(tx.amount, $privacyMode)}</strong>
                                </li>
                            {/each}
                        </ul>
                    {/if}
                </div>
            {/if}
        </div>

    <!-- 3. HYBRID AI ADVISOR & ROASTING PENGELUARAN -->
    {:else if $reportSubTab === 'advisor'}
        <div class="advisor-grid">
            <!-- PLAYFUL ROASTING PENGELUARAN -->
            <div class="budggt-card roast-card">
                <div class="roast-badge">🔥 Roasting Pengeluaran</div>
                <h3 class="roast-title">{localAdvisorData.roast.title}</h3>
                <p class="roast-body">{localAdvisorData.roast.text}</p>
            </div>

            <!-- INSTANT VELOCITY INSIGHTS -->
            <div class="budggt-card insights-stack-card">
                <h3>Analisa Kecepatan Pengeluaran</h3>
                <div class="insights-list">
                    {#each localAdvisorData.insights as ins}
                        <div class="insight-item {ins.type}">
                            <span class="ins-ico">{ins.icon}</span>
                            <div>
                                <strong>{ins.title}</strong>
                                <p>{ins.body}</p>
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        </div>

        <!-- INTERACTIVE AI ADVISOR Q&A -->
        <div class="budggt-card advisor-chat-card">
            <div class="chat-head">
                <div>
                    <h3>Tanya ARK AI Advisor</h3>
                    <p>Konsultasi keuangan interaktif berbasis ringkasan kategori bulan ini (privasi aman).</p>
                </div>
                <span class="mini-badge">
                    {advisorCloudStatus === 'ready' ? '✨ Gemini 2.5 + Lokal' : '⚡ Mode Lokal Aktif'}
                </span>
            </div>

            <div class="prompt-chips">
                <button type="button" on:click={() => askAdvisor('Pos mana yang paling boros dan bagaimana cara hematnya?')}>Pos mana yang paling boros?</button>
                <button type="button" on:click={() => askAdvisor('Berapa target tabungan ideal saya bulan ini?')}>Target tabungan ideal?</button>
                <button type="button" on:click={() => askAdvisor('Bagaimana strategi aman sampai tanggal gajian?')}>Strategi aman sampai gajian?</button>
            </div>

            {#if advisorMessages.length > 0}
                <div class="chat-log">
                    {#each advisorMessages as msg}
                        <div class="chat-bubble {msg.role}">
                            {#if msg.source}
                                <span class="chat-src">{msg.source}</span>
                            {/if}
                            <p>{msg.text}</p>
                        </div>
                    {/each}
                </div>
            {/if}

            <form class="chat-form" on:submit|preventDefault={() => askAdvisor()}>
                <input
                    type="text"
                    bind:value={advisorQuestion}
                    placeholder="Tanyakan strategi budget, tabungan, atau penghematan..."
                    disabled={advisorLoading}
                />
                <button type="submit" disabled={advisorLoading || !advisorQuestion.trim()}>
                    {advisorLoading ? 'Berpikir...' : 'Tanya AI'}
                </button>
            </form>
        </div>

    <!-- 4. EXISTING A4 PRINTABLE STATEMENT -->
    {:else if $reportSubTab === 'statement'}
        <MonthlyReportView />
    {/if}
</section>

<style>
    .laporan-hub {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .hub-header {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .hub-top-row {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
    }

    .hub-eyebrow {
        font-size: 11.5px;
        font-weight: 800;
        text-transform: uppercase;
        color: var(--primary);
        letter-spacing: 0.05em;
    }

    .hub-title {
        font-size: 21px;
        font-weight: 800;
        color: var(--text-dark);
        margin: 2px 0 0;
    }

    .hub-csv-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
    }

    .hub-pill-btn {
        padding: 8px 13px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
    }

    .hub-pill-btn.primary {
        background: var(--jago-gradient);
        color: #ffffff;
        border: none;
    }

    .hub-subtabs {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 2px;
    }

    .subtab-btn {
        padding: 8px 14px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-gray);
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
    }

    .subtab-btn.active {
        background: var(--primary-light);
        color: var(--primary);
        border-color: var(--primary);
    }

    .overview-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
    }

    @media (min-width: 900px) {
        .overview-grid {
            grid-template-columns: 1.2fr 1fr;
        }
    }

    .chart-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .card-head-inline {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
    }

    .card-head-inline h3 {
        margin: 0;
        font-size: 15px;
        font-weight: 800;
    }

    .mini-badge {
        font-size: 11px;
        font-weight: 700;
        color: var(--primary);
        background: var(--primary-light);
        padding: 4px 10px;
        border-radius: 999px;
    }

    .mini-select {
        border-radius: 10px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 700;
        background: var(--list-bg);
        color: var(--text-dark);
        border: 1px solid var(--border-color);
    }

    .chart-box {
        height: 250px;
        position: relative;
    }

    .cat-chart-split {
        display: flex;
        flex-direction: column;
        gap: 14px;
        align-items: center;
    }

    .doughnut-wrap {
        width: 180px;
        height: 180px;
        position: relative;
    }

    .cat-legend-list {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 7px;
    }

    .cat-legend-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
    }

    .cat-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        flex-shrink: 0;
    }

    .cat-name {
        flex: 1;
        color: var(--text-dark);
        font-weight: 600;
    }

    .cat-val {
        color: var(--text-gray);
        font-weight: 700;
    }

    /* HEATMAP CALENDAR */
    .heatmap-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .cal-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
    }

    .cal-header h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
    }

    .cal-header p {
        margin: 2px 0 0;
        font-size: 12px;
        color: var(--text-gray);
    }

    .cal-nav {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        padding: 5px 10px;
        border-radius: 12px;
    }

    .cal-nav-btn {
        background: var(--card-bg-solid);
        border: 1px solid var(--border-color);
        color: var(--text-dark);
        width: 28px;
        height: 28px;
        border-radius: 8px;
        font-weight: 800;
        cursor: pointer;
    }

    .cal-month-title {
        font-size: 13px;
        min-width: 120px;
        text-align: center;
    }

    .cal-weekdays {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 4px;
        text-align: center;
        font-size: 10.5px;
        font-weight: 700;
        color: var(--text-muted);
    }

    .cal-grid {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 4px;
    }

    .cal-cell {
        min-height: 44px;
        min-width: 0;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        padding: 4px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: flex-start;
        overflow: hidden;
        cursor: pointer;
    }

    @media (min-width: 640px) {
        .cal-weekdays,
        .cal-grid {
            gap: 6px;
        }
        .cal-cell {
            min-height: 54px;
            padding: 6px;
            border-radius: 12px;
        }
    }

    .cal-cell.blank {
        background: transparent;
        border-color: transparent;
        cursor: default;
    }

    .cal-cell.level-1 { background: var(--primary-light); }
    .cal-cell.level-2 { background: rgba(245, 158, 11, 0.22); border-color: rgba(245, 158, 11, 0.4); }
    .cal-cell.level-3 { background: rgba(244, 63, 94, 0.25); border-color: rgba(244, 63, 94, 0.45); }
    .cal-cell.level-4 { background: rgba(225, 29, 72, 0.42); border-color: #e11d48; }

    .cal-cell.selected {
        outline: 2px solid var(--primary);
    }

    .cal-day-num {
        font-size: 12px;
        font-weight: 800;
    }

    .cal-day-amt {
        font-size: 9px;
        font-weight: 700;
        color: var(--text-dark);
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .cal-day-detail {
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        border-radius: 16px;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .cdd-head {
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 13px;
    }

    .cdd-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .cdd-list li {
        display: flex;
        justify-content: space-between;
        font-size: 12.5px;
    }

    /* ADVISOR & ROAST */
    .advisor-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
    }

    @media (min-width: 840px) {
        .advisor-grid {
            grid-template-columns: 1fr 1.3fr;
        }
    }

    .roast-card {
        background: linear-gradient(145deg, var(--primary-light), var(--card-bg-solid)) !important;
        border-color: var(--primary) !important;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .roast-badge {
        font-size: 11.5px;
        font-weight: 800;
        color: var(--primary);
        text-transform: uppercase;
    }

    .roast-title {
        margin: 0;
        font-size: 19px;
        font-weight: 800;
    }

    .roast-body {
        margin: 0;
        font-size: 13.5px;
        color: var(--text-gray);
        line-height: 1.55;
    }

    .insights-stack-card h3 {
        margin: 0 0 12px;
        font-size: 15px;
        font-weight: 800;
    }

    .insights-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .insight-item {
        display: flex;
        gap: 10px;
        padding: 11px 12px;
        border-radius: 14px;
        background: var(--list-bg);
        border: 1px solid var(--border-color);
    }

    .ins-ico {
        font-size: 18px;
        flex-shrink: 0;
    }

    .insight-item strong {
        display: block;
        font-size: 13px;
        margin-bottom: 2px;
    }

    .insight-item p {
        margin: 0;
        font-size: 12px;
        color: var(--text-gray);
    }

    .advisor-chat-card {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .chat-head {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
    }

    .chat-head h3 {
        margin: 0;
        font-size: 15.5px;
        font-weight: 800;
    }

    .chat-head p {
        margin: 2px 0 0;
        font-size: 12px;
        color: var(--text-gray);
    }

    .prompt-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
    }

    .prompt-chips button {
        padding: 6px 11px;
        border-radius: 999px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
    }

    .prompt-chips button:hover {
        border-color: var(--primary);
    }

    .chat-log {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 280px;
        overflow-y: auto;
        padding: 4px;
    }

    .chat-bubble {
        padding: 10px 13px;
        border-radius: 14px;
        font-size: 13px;
        line-height: 1.5;
        max-width: 88%;
    }

    .chat-bubble.user {
        align-self: flex-end;
        background: var(--primary);
        color: #ffffff;
    }

    .chat-bubble.ai {
        align-self: flex-start;
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        color: var(--text-dark);
    }

    .chat-src {
        display: block;
        font-size: 10px;
        font-weight: 800;
        color: var(--primary);
        margin-bottom: 3px;
    }

    .chat-bubble p {
        margin: 0;
        white-space: pre-wrap;
    }

    .chat-form {
        display: flex;
        gap: 8px;
        min-width: 0;
    }

    .chat-form input {
        flex: 1;
        min-width: 0;
        border-radius: 12px;
    }

    .chat-form button {
        padding: 0 18px;
        border-radius: 12px;
        border: none;
        background: var(--jago-gradient);
        color: #ffffff;
        font-weight: 800;
        font-size: 13px;
        cursor: pointer;
    }

    .empty-txt {
        font-size: 12.5px;
        color: var(--text-gray);
        margin: 0;
    }
</style>
