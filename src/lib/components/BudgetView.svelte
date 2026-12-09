<script>
    import {
        categoryBudgetSummary,
        budgetPlan,
        saveBudgetPlan,
        updateMonthlyBudgets,
        copyPreviousMonthBudget,
        resetCategoryBudgets,
        selectedMonth,
        monthsList,
        currentMonthSummary,
        formatRp,
        CATEGORIES
    } from '../stores/financeStore.js';
    import { privacyMode, showToast } from '../stores/uiStore.js';
    import { toSafeInt } from '../utils/financeHelpers.js';

    $: summary = $categoryBudgetSummary;
    $: cycle = summary.cycleInfo;
    $: items = summary.sortedItems || [];
    $: activeMonthKey = summary.activeMonthKey;

    let showSetupWizard = false;
    let isSavingBudget = false;
    let planMode = $budgetPlan?.mode || '50_30_20';
    let incomeBaseStr = new Intl.NumberFormat('id-ID').format($budgetPlan?.monthlyIncomeBase || 10000000);
    let needsPct = $budgetPlan?.needsPct ?? 50;
    let wantsPct = $budgetPlan?.wantsPct ?? 30;
    let savingsPct = $budgetPlan?.savingsPct ?? 20;

    // Editable category limits for the active period
    let draftLimits = {};
    $: {
        const nextDraft = {};
        (summary.items || []).forEach(it => {
            nextDraft[it.key] = it.limit;
        });
        draftLimits = nextDraft;
    }

    const pillarMeta = [
        { key: 'needs', title: 'Kebutuhan (Needs)', desc: 'Makan, Transport, Tagihan, Kesehatan', icon: '🏠', color: '#10B981' },
        { key: 'wants', title: 'Keinginan (Wants)', desc: 'Belanja, Hiburan, Lainnya', icon: '🛍️', color: '#f59e0b' },
        { key: 'savings', title: 'Tabungan (Savings)', desc: 'Simpanan Wajib & Investasi Emas', icon: '🛡️', color: '#6366f1' }
    ];

    // Group current category spending & budgets into the 3 pillars
    $: pillarBreakdown = (() => {
        const baseIncome = toSafeInt(incomeBaseStr.replace(/\./g, '')) || 10000000;
        const needsItems = (summary.items || []).filter(i => i.pillar === 'needs');
        const wantsItems = (summary.items || []).filter(i => i.pillar === 'wants');

        const needsLimit = needsItems.reduce((s, i) => s + i.limit, 0);
        const needsSpent = needsItems.reduce((s, i) => s + i.spent, 0);
        const wantsLimit = wantsItems.reduce((s, i) => s + i.limit, 0);
        const wantsSpent = wantsItems.reduce((s, i) => s + i.spent, 0);

        const monthInc = $currentMonthSummary?.monthInc || baseIncome;
        const savingsTarget = Math.round((baseIncome * (planMode === '50_30_20' ? 20 : savingsPct)) / 100);
        const actualSaved = Math.max(0, ($currentMonthSummary?.monthInc || 0) - ($currentMonthSummary?.monthExp || 0));

        return {
            needs: { limit: needsLimit, spent: needsSpent, pct: needsLimit > 0 ? Math.round((needsSpent / needsLimit) * 100) : 0 },
            wants: { limit: wantsLimit, spent: wantsSpent, pct: wantsLimit > 0 ? Math.round((wantsSpent / wantsLimit) * 100) : 0 },
            savings: { limit: savingsTarget, spent: actualSaved, pct: savingsTarget > 0 ? Math.round((actualSaved / savingsTarget) * 100) : 0, baseInc: monthInc }
        };
    })();

    function handleIncomeBaseInput(e) {
        const raw = e.target.value.replace(/[^0-9]/g, '');
        incomeBaseStr = raw ? new Intl.NumberFormat('id-ID').format(raw) : '';
    }

    async function applyPillarPreset() {
        if (isSavingBudget) return;
        const income = toSafeInt(incomeBaseStr.replace(/\./g, ''));
        if (income <= 0) {
            showToast('Masukkan estimasi pemasukan bulanan yang valid.', 'warning', '⚠️');
            return;
        }

        const nPct = planMode === '50_30_20' ? 50 : Math.max(0, Number(needsPct) || 0);
        const wPct = planMode === '50_30_20' ? 30 : Math.max(0, Number(wantsPct) || 0);
        const sPct = planMode === '50_30_20' ? 20 : Math.max(0, Number(savingsPct) || 0);

        if (planMode === 'custom_pct' && nPct + wPct + sPct !== 100) {
            showToast('Total persentase Kebutuhan + Keinginan + Tabungan harus 100%.', 'warning', '⚠️');
            return;
        }

        const needsRp = Math.round((income * nPct) / 100);
        const wantsRp = Math.round((income * wPct) / 100);
        const savingsRp = Math.round((income * sPct) / 100);

        isSavingBudget = true;
        try {
            await saveBudgetPlan({
                mode: planMode,
                monthlyIncomeBase: income,
                needsPct: nPct,
                wantsPct: wPct,
                savingsPct: sPct,
                needsRp,
                wantsRp,
                savingsRp
            });

            // Distribute Needs across makan (45%), tagihan (25%), transport (20%), kesehatan (10%)
            // Distribute Wants across belanja (50%), hiburan (25%), lainnya (25%)
            const autoMap = {
                makan: Math.round((needsRp * 0.45) / 1000) * 1000,
                tagihan: Math.round((needsRp * 0.25) / 1000) * 1000,
                transport: Math.round((needsRp * 0.20) / 1000) * 1000,
                kesehatan: Math.round((needsRp * 0.10) / 1000) * 1000,
                belanja: Math.round((wantsRp * 0.50) / 1000) * 1000,
                hiburan: Math.round((wantsRp * 0.25) / 1000) * 1000,
                lainnya: Math.round((wantsRp * 0.25) / 1000) * 1000
            };

            const targetMonth = $selectedMonth !== 'all' ? $selectedMonth : activeMonthKey;
            await updateMonthlyBudgets(autoMap, targetMonth);
            showSetupWizard = false;
        } catch (err) {
            // Error toast handled in store
        } finally {
            isSavingBudget = false;
        }
    }

    function handleLimitEdit(catKey, rawVal) {
        const clean = toSafeInt(String(rawVal || '').replace(/[^0-9]/g, ''));
        draftLimits = { ...draftLimits, [catKey]: clean };
    }

    async function saveManualCategoryLimits() {
        if (isSavingBudget) return;
        isSavingBudget = true;
        try {
            const targetMonth = $selectedMonth !== 'all' ? $selectedMonth : activeMonthKey;
            await updateMonthlyBudgets(draftLimits, targetMonth);
        } catch (err) {
            // Error toast handled in store
        } finally {
            isSavingBudget = false;
        }
    }

    async function handleCopyPrevious() {
        if (isSavingBudget) return;
        isSavingBudget = true;
        try {
            const targetMonth = $selectedMonth !== 'all' ? $selectedMonth : activeMonthKey;
            await copyPreviousMonthBudget(targetMonth);
        } catch (err) {
            // Error toast handled in store
        } finally {
            isSavingBudget = false;
        }
    }

    async function handleResetBudgets() {
        if (isSavingBudget) return;
        isSavingBudget = true;
        try {
            await resetCategoryBudgets($selectedMonth !== 'all' ? $selectedMonth : activeMonthKey);
        } catch (err) {
            // Error toast handled in store
        } finally {
            isSavingBudget = false;
        }
    }
</script>

<section class="budget-page" aria-label="Guided Budgeting">
    <!-- PERIOD TRACKER & OVER-BUDGET HEADER -->
    <div class="budggt-card budget-hero-card">
        <div class="bh-top">
            <div>
                <span class="bh-eyebrow">Budget Pintar • Periode {activeMonthKey}</span>
                <h2 class="bh-title tabular-nums">
                    {formatRp(summary.totalSpent, $privacyMode)}
                    <span class="bh-of"> / {formatRp(summary.totalLimit, $privacyMode)}</span>
                </h2>
                <p class="bh-sub">
                    Siklus gajian: <strong>Hari {cycle.elapsedDays} dari {cycle.totalDays}</strong> •
                    Sisa aman harian: <strong class="tabular-nums">{formatRp(summary.dailySafeToSpend, $privacyMode)}/hari</strong>
                </p>
            </div>

            <div class="bh-actions">
                <select class="bh-month-select" bind:value={$selectedMonth} aria-label="Pilih Periode Budget">
                    <option value="all">Bulan Berjalan ({activeMonthKey})</option>
                    {#each $monthsList as m}
                        <option value={m}>{m}</option>
                    {/each}
                </select>
                <button type="button" class="bh-btn" on:click={handleCopyPrevious} title="Salin alokasi budget dari bulan sebelumnya">
                    📋 Salin Budget Periode Lalu
                </button>
                <button type="button" class="bh-btn primary" on:click={() => showSetupWizard = !showSetupWizard}>
                    {showSetupWizard ? 'Tutup Setup' : '⚡ Atur 50/30/20'}
                </button>
            </div>
        </div>

        <!-- OVERALL CYCLE BAR & OVER-BUDGET ALERT -->
        <div class="bh-bar-wrap">
            <div class="cycle-track">
                <div
                    class="cycle-fill"
                    class:warn={summary.totalPercentage >= 80 && summary.totalPercentage <= 100}
                    class:danger={summary.totalPercentage > 100}
                    style="width: {Math.min(100, summary.totalPercentage)}%;"
                ></div>
            </div>
            <div class="bh-bar-meta">
                <span>Total Terpakai: <strong class="tabular-nums">{summary.totalPercentage}%</strong></span>
                {#if summary.isOverallOverbudget}
                    <span class="over-badge">🚨 Over budget &gt;100% ({formatRp(Math.abs(summary.totalRemaining), $privacyMode)})</span>
                {:else}
                    <span class="safe-badge">Sisa Budget: <strong class="tabular-nums">{formatRp(summary.totalRemaining, $privacyMode)}</strong></span>
                {/if}
            </div>
        </div>

        {#if summary.overbudgetCategories.length > 0}
            <div class="over-alert-strip">
                ⚠️ <strong>{summary.overbudgetCategories.length} kategori melebihi budget:</strong>
                {summary.overbudgetCategories.map(c => `${c.icon} ${c.name} (${c.percentage}%)`).join(', ')}
            </div>
        {/if}
    </div>

    <!-- GUIDED 50/30/20 & CUSTOM ALLOCATION SETUP WIZARD -->
    {#if showSetupWizard}
        <div class="budggt-card wizard-card">
            <div class="wizard-header">
                <div>
                    <h3>Wizard Alokasi 50/30/20 &amp; Custom</h3>
                    <p>Bagi pemasukan bulanan ke 3 pilar utama secara otomatis atau sesuaikan persentasenya.</p>
                </div>
            </div>

            <div class="wizard-controls">
                <div class="wizard-field">
                    <label for="budget-income-base">Basis Pemasukan Bulanan (Rp)</label>
                    <input
                        id="budget-income-base"
                        type="text"
                        value={incomeBaseStr}
                        on:input={handleIncomeBaseInput}
                        placeholder="10.000.000"
                    />
                </div>

                <div class="wizard-mode-pills">
                    <button type="button" class:active={planMode === '50_30_20'} on:click={() => { planMode = '50_30_20'; needsPct = 50; wantsPct = 30; savingsPct = 20; }}>
                        🎯 Preset 50 / 30 / 20
                    </button>
                    <button type="button" class:active={planMode === 'custom_pct'} on:click={() => planMode = 'custom_pct'}>
                        🎛️ Custom Persen (%)
                    </button>
                </div>
            </div>

            {#if planMode === 'custom_pct'}
                <div class="pct-grid">
                    <div class="pct-box">
                        <label for="pct-needs">Kebutuhan (%)</label>
                        <input id="pct-needs" type="number" min="0" max="100" bind:value={needsPct} />
                    </div>
                    <div class="pct-box">
                        <label for="pct-wants">Keinginan (%)</label>
                        <input id="pct-wants" type="number" min="0" max="100" bind:value={wantsPct} />
                    </div>
                    <div class="pct-box">
                        <label for="pct-savings">Tabungan (%)</label>
                        <input id="pct-savings" type="number" min="0" max="100" bind:value={savingsPct} />
                    </div>
                </div>
            {/if}

            <div class="wizard-footer">
                <button type="button" class="bh-btn" disabled={isSavingBudget} on:click={handleResetBudgets}>
                    🔄 Reset Standar
                </button>
                <button type="button" class="bh-btn primary" disabled={isSavingBudget} on:click={applyPillarPreset}>
                    {isSavingBudget ? 'Menyimpan...' : 'Terapkan Alokasi ke Kategori ✓'}
                </button>
            </div>
        </div>
    {/if}

    <!-- 3 PILLAR OVERVIEW CARDS (KEBUTUHAN / KEINGINAN / TABUNGAN) -->
    <div class="pillars-grid">
        {#each pillarMeta as pm}
            {@const stat = pillarBreakdown[pm.key]}
            <div class="budggt-card pillar-card">
                <div class="pillar-top">
                    <span class="pillar-ico" style="background: {pm.color}20; color: {pm.color};">{pm.icon}</span>
                    <div>
                        <strong>{pm.title}</strong>
                        <span>{pm.desc}</span>
                    </div>
                </div>
                <div class="pillar-nums tabular-nums">
                    <strong>{formatRp(stat.spent, $privacyMode)}</strong>
                    <span>/ {formatRp(stat.limit, $privacyMode)}</span>
                </div>
                <div class="cycle-track">
                    <div
                        class="cycle-fill"
                        class:warn={stat.pct >= 80 && stat.pct <= 100}
                        class:danger={stat.pct > 100 && pm.key !== 'savings'}
                        style="width: {Math.min(100, stat.pct)}%; background: {pm.key === 'savings' ? 'var(--income)' : (stat.pct > 100 ? 'var(--expense)' : pm.color)};"
                    ></div>
                </div>
                <div class="pillar-pct-row">
                    <span class="tabular-nums">{stat.pct}% {pm.key === 'savings' ? 'tercapai' : 'terpakai'}</span>
                    {#if pm.key !== 'savings' && stat.pct > 100}
                        <span class="over-mini">Over &gt;100%</span>
                    {/if}
                </div>
            </div>
        {/each}
    </div>

    <!-- PER-CATEGORY PROGRESS & DIRECT RUPIAH CUSTOMIZATION -->
    <div class="budggt-card category-budgets-panel">
        <div class="cb-header">
            <div>
                <h3>Alokasi &amp; Realisasi per Kategori</h3>
                <p>Sesuaikan nominal Rupiah per kategori lalu simpan untuk periode ini.</p>
            </div>
            <button type="button" class="bh-btn primary" disabled={isSavingBudget} on:click={saveManualCategoryLimits}>
                {isSavingBudget ? '⏳ Menyimpan...' : '💾 Simpan Perubahan'}
            </button>
        </div>

        <div class="cb-list">
            {#each items as cat (cat.key)}
                <div class="cb-item" class:is-over={cat.isOver}>
                    <div class="cb-item-top">
                        <div class="cb-cat-id">
                            <span class="cb-cat-ico" style="background: {cat.color}22;">{cat.icon}</span>
                            <div>
                                <strong>{cat.name}</strong>
                                <span class="cb-pillar-tag">
                                    {cat.pillar === 'needs' ? 'Kebutuhan' : 'Keinginan'}
                                    {#if CATEGORIES[cat.key]?.subcategories}
                                        • {CATEGORIES[cat.key].subcategories.slice(0, 2).join(', ')}
                                    {/if}
                                </span>
                            </div>
                        </div>

                        <div class="cb-right-stats">
                            {#if cat.isOver}
                                <span class="over-badge">Over budget {cat.percentage}%</span>
                            {:else if cat.isWarning}
                                <span class="warn-badge">Waspada {cat.percentage}%</span>
                            {:else}
                                <span class="ok-badge tabular-nums">{cat.percentage}%</span>
                            {/if}
                        </div>
                    </div>

                    <div class="cycle-track" style="height: 9px;">
                        <div
                            class="cycle-fill"
                            class:warn={cat.isWarning}
                            class:danger={cat.isOver}
                            style="width: {Math.min(100, cat.percentage)}%; background: {cat.isOver ? 'var(--expense)' : cat.isWarning ? 'var(--warning)' : cat.color};"
                        ></div>
                    </div>

                    <div class="cb-bottom-row">
                        <span class="tabular-nums cb-spent-lbl">
                            Terpakai: <strong>{formatRp(cat.spent, $privacyMode)}</strong>
                            ({cat.remaining >= 0
                                ? `Sisa ${formatRp(cat.remaining, $privacyMode)}`
                                : `Lebih ${formatRp(Math.abs(cat.remaining), $privacyMode)}`})
                        </span>

                        <div class="cb-limit-input-wrap">
                            <span>Batas Rp</span>
                            <input
                                type="text"
                                class="cb-limit-input tabular-nums"
                                value={new Intl.NumberFormat('id-ID').format(draftLimits[cat.key] ?? cat.limit)}
                                on:input={(e) => handleLimitEdit(cat.key, e.target.value)}
                                aria-label="Batas budget {cat.name}"
                            />
                        </div>
                    </div>
                </div>
            {/each}
        </div>
    </div>
</section>

<style>
    .budget-page {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .budget-hero-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .bh-top {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
    }

    .bh-eyebrow {
        font-size: 11.5px;
        font-weight: 800;
        text-transform: uppercase;
        color: var(--primary);
        letter-spacing: 0.05em;
    }

    .bh-title {
        font-size: clamp(1.3rem, 5.5vw, 1.9rem);
        font-weight: 800;
        color: var(--text-dark);
        margin: 2px 0;
        word-break: break-word;
    }

    .bh-of {
        font-size: 15px;
        font-weight: 600;
        color: var(--text-gray);
    }

    .bh-sub {
        font-size: 12.5px;
        color: var(--text-gray);
        margin: 0;
    }

    .bh-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
    }

    .bh-month-select {
        border-radius: 12px;
        padding: 8px 12px;
        font-size: 12px;
        font-weight: 700;
        background: var(--list-bg);
        color: var(--text-dark);
        border: 1px solid var(--border-color);
    }

    .bh-btn {
        padding: 8px 13px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
    }

    .bh-btn.primary {
        background: var(--jago-gradient);
        color: #ffffff;
        border: none;
    }

    .bh-bar-wrap {
        display: flex;
        flex-direction: column;
        gap: 6px;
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
        background: var(--warning);
    }

    .cycle-fill.danger {
        background: var(--expense);
    }

    .bh-bar-meta {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 12px;
        color: var(--text-gray);
    }

    .over-badge {
        background: var(--expense-light);
        color: var(--expense);
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 800;
    }

    .warn-badge {
        background: var(--warning-light);
        color: var(--warning);
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 800;
    }

    .ok-badge {
        background: var(--primary-light);
        color: var(--primary);
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 800;
    }

    .safe-badge {
        color: var(--income);
        font-weight: 700;
    }

    .over-alert-strip {
        background: var(--expense-light);
        border: 1px solid var(--expense);
        color: var(--expense);
        border-radius: 12px;
        padding: 9px 12px;
        font-size: 12px;
    }

    /* WIZARD */
    .wizard-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
        border-color: var(--primary);
    }

    .wizard-header h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
    }

    .wizard-header p {
        margin: 2px 0 0;
        font-size: 12.5px;
        color: var(--text-gray);
    }

    .wizard-controls {
        display: grid;
        grid-template-columns: 1fr;
        gap: 12px;
    }

    @media (min-width: 720px) {
        .wizard-controls {
            grid-template-columns: 1fr 1fr;
            align-items: end;
        }
    }

    .wizard-field label {
        display: block;
        font-size: 12px;
        font-weight: 700;
        color: var(--text-gray);
        margin-bottom: 5px;
    }

    .wizard-field input {
        width: 100%;
        border-radius: 12px;
        font-weight: 800;
    }

    .wizard-mode-pills {
        display: flex;
        gap: 8px;
    }

    .wizard-mode-pills button {
        flex: 1;
        padding: 10px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
    }

    .wizard-mode-pills button.active {
        background: var(--primary-light);
        border-color: var(--primary);
        color: var(--primary);
    }

    .pct-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }

    .pct-box label {
        font-size: 11.5px;
        font-weight: 700;
        color: var(--text-gray);
        display: block;
        margin-bottom: 4px;
    }

    .pct-box input {
        width: 100%;
        border-radius: 12px;
        font-weight: 800;
    }

    .wizard-footer {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
    }

    /* 3 PILLARS */
    .pillars-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 12px;
    }

    @media (min-width: 768px) {
        .pillars-grid {
            grid-template-columns: repeat(3, 1fr);
        }
    }

    .pillar-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 16px;
    }

    .pillar-top {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .pillar-ico {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        flex-shrink: 0;
    }

    .pillar-top strong {
        display: block;
        font-size: 13.5px;
        color: var(--text-dark);
    }

    .pillar-top span {
        display: block;
        font-size: 11px;
        color: var(--text-gray);
    }

    .pillar-nums strong {
        font-size: 17px;
        color: var(--text-dark);
    }

    .pillar-nums span {
        font-size: 12px;
        color: var(--text-gray);
    }

    .pillar-pct-row {
        display: flex;
        justify-content: space-between;
        font-size: 11.5px;
        color: var(--text-gray);
        font-weight: 700;
    }

    .over-mini {
        color: var(--expense);
        font-weight: 800;
    }

    /* CATEGORY LIST */
    .category-budgets-panel {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .cb-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
    }

    .cb-header h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
    }

    .cb-header p {
        margin: 2px 0 0;
        font-size: 12px;
        color: var(--text-gray);
    }

    .cb-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .cb-item {
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        border-radius: 16px;
        padding: 13px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .cb-item.is-over {
        border-color: rgba(244, 63, 94, 0.45);
    }

    .cb-item-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
    }

    .cb-cat-id {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .cb-cat-ico {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
    }

    .cb-cat-id strong {
        display: block;
        font-size: 13.5px;
        color: var(--text-dark);
    }

    .cb-pillar-tag {
        font-size: 11px;
        color: var(--text-gray);
    }

    .cb-bottom-row {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
    }

    .cb-spent-lbl {
        font-size: 12px;
        color: var(--text-gray);
    }

    .cb-limit-input-wrap {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--text-gray);
        font-weight: 700;
    }

    .cb-limit-input {
        width: 115px;
        padding: 6px 10px !important;
        border-radius: 10px !important;
        font-size: 12.5px !important;
        font-weight: 800;
        text-align: right;
    }
</style>
