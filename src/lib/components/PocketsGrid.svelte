<script>
    import {
        openAddTxModal,
        openTransferModal,
        openAddPocketModal,
        openRecurringModal,
        openReconcileModal,
        showConfirmModal,
        privacyMode
    } from '../stores/uiStore.js';
    import {
        filteredData,
        formatRp,
        deleteCustomPocket
    } from '../stores/financeStore.js';

    export let compactMode = false;

    let selectedPocket = null;
    let hoveredSegment = null;

    $: totals = $filteredData.totals;
    $: pockets = $filteredData.computedPockets || [];
    $: groupedPockets = $filteredData.groupedPockets || [];

    const groupIcons = {
        'Rekening Bank': '🏦',
        'E-Wallet': '📱',
        'Tunai': '💵',
        'Kantong Budget': '🎯',
        'Kartu Kredit / PayLater': '💳'
    };

    function openDetail(p) {
        selectedPocket = p;
    }

    function closeDetail() {
        selectedPocket = null;
    }

    function handleQuickAction(p) {
        selectedPocket = null;
        const fundingPocket = (p.id === 'tring' || p.id === 'jago') ? 'cash' : p.id;
        openAddTxModal({
            type: p.actionType || 'expense',
            category: p.actionCategory || 'makan',
            pocket: fundingPocket,
            title: p.actionTitle || `Catat di ${p.name}`
        });
    }

    function handleReconcile(p) {
        selectedPocket = null;
        openReconcileModal(p);
    }

    function handleDeletePocket(p) {
        selectedPocket = null;
        showConfirmModal({
            icon: '🗑️',
            title: 'Hapus Dompet / Kantong',
            desc: `Apakah Anda yakin ingin menghapus <b>"${p.name}"</b>? Catatan transaksi historis tidak akan terhapus.`,
            confirmText: 'Ya, Hapus',
            isDanger: true,
            onConfirm: () => {
                deleteCustomPocket(p.id).catch(() => {});
            }
        });
    }

    function handlePocketBackdropClick(e) {
        if (e.target === e.currentTarget) {
            closeDetail();
        }
    }
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape' && selectedPocket) closeDetail(); }} />

<section class="pockets-section" id="kantong-section">
    <!-- UNIFIED NET WORTH HEADER -->
    <div class="budggt-card networth-header-card">
        <div class="nw-top-row">
            <div>
                <span class="nw-eyebrow">Dompet & Kantong</span>
                <h2 class="nw-title tabular-nums">
                    {formatRp(totals.netWorth, $privacyMode)}
                </h2>
                <p class="nw-subtitle">
                    Total Saldo Bersih • {pockets.length} dompet & kantong aktif
                </p>
            </div>

            <div class="nw-actions-row">
                <button type="button" class="nw-action-btn primary" on:click={openAddPocketModal}>
                    <span>＋</span> Dompet
                </button>
                <button type="button" class="nw-action-btn" on:click={openTransferModal}>
                    <span>⇄</span> Transfer
                </button>
                <button type="button" class="nw-action-btn" on:click={() => openReconcileModal(pockets[0] || null)}>
                    <span>⚖️</span> Sesuaikan
                </button>
                {#if !compactMode}
                    <button type="button" class="nw-action-btn" on:click={openRecurringModal}>
                        <span>📅</span> Tagihan
                    </button>
                {/if}
            </div>
        </div>

        <!-- ASSETS VS LIABILITIES STRIP -->
        <div class="nw-breakdown-strip">
            <div class="nw-stat-box asset">
                <span class="nw-stat-lbl">Total Aset</span>
                <strong class="nw-stat-val tabular-nums">{formatRp(totals.assetsTotal, $privacyMode)}</strong>
            </div>
            <div class="nw-stat-box liability">
                <span class="nw-stat-lbl">Kewajiban (CC / PayLater)</span>
                <strong class="nw-stat-val tabular-nums">
                    {totals.liabilitiesTotal > 0 ? `- ${formatRp(totals.liabilitiesTotal, $privacyMode)}` : formatRp(0, $privacyMode)}
                </strong>
            </div>
        </div>

        <!-- PORTFOLIO ALLOCATION RIBBON -->
        {#if pockets.some(p => p.share > 0)}
            <!-- svelte-ignore a11y-no-static-element-interactions -->
            <div class="ribbon-interactive-track" on:mouseleave={() => hoveredSegment = null} role="group" aria-label="Alokasi Portofolio">
                {#each pockets as p}
                    {#if p.share > 0}
                        <!-- svelte-ignore a11y-mouse-events-have-key-events -->
                        <div
                            class="ribbon-segment"
                            class:highlighted={hoveredSegment && hoveredSegment.id === p.id}
                            style="width: {p.share}%; background: {p.color};"
                            on:mouseenter={() => hoveredSegment = p}
                            on:click={() => openDetail(p)}
                            on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(p); } }}
                            role="button"
                            tabindex="0"
                            title="{p.name}: {p.share}% ({formatRp(p.amount, $privacyMode)})"
                        ></div>
                    {/if}
                {/each}
            </div>
            <div class="ribbon-legend-row">
                {#each pockets.filter(p => p.share > 0) as p}
                    <button type="button" class="micro-legend-item" on:click={() => openDetail(p)}>
                        <span class="micro-dot" style="background: {p.color};"></span>
                        <span>{p.name}</span>
                        <span class="tabular-nums" style="opacity:0.7;">{p.share}%</span>
                    </button>
                {/each}
            </div>
        {/if}
    </div>

    <!-- GROUPED ACCOUNT & POCKET CARDS -->
    {#if compactMode}
        <div class="pocket-cards-grid">
            {#each pockets as p (p.id)}
                <div
                    class="budggt-card pocket-card"
                    class:is-liability={p.isLiability && p.amount < 0}
                    on:click={() => openDetail(p)}
                    on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(p); } }}
                    role="button"
                    tabindex="0"
                >
                    <div class="pc-top">
                        <div class="pc-identity">
                            <span class="pc-icon" style="background: {p.color}20; color: {p.color};">{p.icon}</span>
                            <div class="pc-names">
                                <strong>{p.name}</strong>
                                <span>{p.accountType}</span>
                            </div>
                        </div>
                        <span class="pc-badge">{p.isLiability ? 'Liabilitas' : `${p.share}%`}</span>
                    </div>
                    <div class="pc-balance tabular-nums" class:negative={p.amount < 0}>
                        {formatRp(p.amount, $privacyMode)}
                    </div>
                    {#if p.extraInfo}
                        <span class="pc-sub tabular-nums">{$privacyMode ? '••• Gr' : p.extraInfo}</span>
                    {:else if p.targetProgress !== null}
                        <div class="pc-target-bar">
                            <div class="pc-target-fill" style="width: {p.targetProgress}%; background: {p.color};"></div>
                        </div>
                    {/if}
                </div>
            {/each}
        </div>
    {:else}
        <div class="pocket-groups-stack">
            {#each groupedPockets as grp (grp.type)}
                <div class="pocket-group-block">
                    <div class="group-heading-row">
                        <span class="group-heading-label">
                            <span>{groupIcons[grp.type] || '👛'}</span>
                            <strong>{grp.type}</strong>
                        </span>
                        <span class="group-count">{grp.pockets.length} akun</span>
                    </div>

                    <div class="pocket-cards-grid">
                        {#each grp.pockets as p (p.id)}
                            <div
                                class="budggt-card pocket-card"
                                class:is-liability={p.isLiability && p.amount < 0}
                                on:click={() => openDetail(p)}
                                on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(p); } }}
                                role="button"
                                tabindex="0"
                            >
                                <div class="pc-top">
                                    <div class="pc-identity">
                                        <span class="pc-icon" style="background: {p.color}20; color: {p.color};">{p.icon}</span>
                                        <div class="pc-names">
                                            <strong>{p.name}</strong>
                                            <span>{p.subdesc || p.categoryTag}</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        class="pc-reconcile-mini"
                                        on:click|stopPropagation={() => handleReconcile(p)}
                                        title="Sesuaikan Saldo {p.name}"
                                    >
                                        ⚖️
                                    </button>
                                </div>

                                <div class="pc-balance tabular-nums" class:negative={p.amount < 0}>
                                    {#if p.isLiability && p.amount < 0}
                                        Tagihan {formatRp(Math.abs(p.amount), $privacyMode)}
                                    {:else}
                                        {formatRp(p.amount, $privacyMode)}
                                    {/if}
                                </div>

                                {#if p.extraInfo}
                                    <span class="pc-sub tabular-nums">{$privacyMode ? '••• Gr' : p.extraInfo}</span>
                                {:else if p.target > 0}
                                    <div class="pc-target-meta">
                                        <span>Target: {formatRp(p.target, $privacyMode)}</span>
                                        <span class="tabular-nums">{p.targetProgress}%</span>
                                    </div>
                                    <div class="pc-target-bar">
                                        <div class="pc-target-fill" style="width: {p.targetProgress}%; background: {p.color};"></div>
                                    </div>
                                {:else}
                                    <span class="pc-sub">{p.healthStatus}</span>
                                {/if}
                            </div>
                        {/each}
                    </div>
                </div>
            {/each}
        </div>
    {/if}
</section>

<!-- POCKET DETAIL MODAL -->
{#if selectedPocket}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <div
        class="modal-overlay active"
        on:click={handlePocketBackdropClick}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pocket-detail-title"
    >
        <div class="modal-box" style="text-align: left; max-width: 440px;" role="document">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="width: 46px; height: 46px; border-radius: 14px; background: {selectedPocket.color}22; color: {selectedPocket.color}; display: flex; align-items: center; justify-content: center; font-size: 22px;">
                        {selectedPocket.icon}
                    </div>
                    <div>
                        <span style="font-size: 11px; font-weight: 800; color: var(--primary); text-transform: uppercase;">
                            {selectedPocket.accountType}
                        </span>
                        <h3 id="pocket-detail-title" style="margin: 0; font-size: 18px; font-weight: 800;">{selectedPocket.fullName || selectedPocket.name}</h3>
                    </div>
                </div>
                <button type="button" class="sheet-close-btn" on:click={closeDetail} aria-label="Tutup">✕</button>
            </div>

            <div class="budggt-card-soft" style="padding: 14px 16px; margin-bottom: 14px;">
                <span style="font-size: 11.5px; color: var(--text-gray); display: block;">Saldo Saat Ini</span>
                <strong class="tabular-nums" style="font-size: 24px; font-weight: 800; color: {selectedPocket.amount < 0 ? 'var(--expense)' : 'var(--text-dark)'};">
                    {formatRp(selectedPocket.amount, $privacyMode)}
                </strong>
                {#if selectedPocket.extraInfo}
                    <div class="tabular-nums" style="font-size: 12px; color: var(--text-gray); margin-top: 2px;">
                        {$privacyMode ? '••• Gr' : selectedPocket.extraInfo}
                    </div>
                {/if}
            </div>

            <p style="font-size: 12.5px; color: var(--text-gray); margin-bottom: 16px;">
                {selectedPocket.insight || selectedPocket.subdesc}
            </p>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                <button type="button" class="btn-primary" style="background: var(--jago-gradient); border: none; color: white; padding: 11px; border-radius: 12px; font-weight: 700;" on:click={() => handleQuickAction(selectedPocket)}>
                    ＋ Catat Transaksi
                </button>
                <button type="button" class="btn-secondary" style="padding: 11px; border-radius: 12px; font-weight: 700;" on:click={() => handleReconcile(selectedPocket)}>
                    ⚖️ Sesuaikan Saldo
                </button>
            </div>

            {#if selectedPocket.isCustom}
                <button
                    type="button"
                    class="btn-danger"
                    style="width: 100%; margin-top: 10px; padding: 10px; border-radius: 12px; font-size: 12.5px;"
                    on:click={() => handleDeletePocket(selectedPocket)}
                >
                    🗑️ Hapus Dompet Ini
                </button>
            {/if}
        </div>
    </div>
{/if}

<style>
    .pockets-section {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .networth-header-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .nw-top-row {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
    }

    .nw-eyebrow {
        font-size: 11.5px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--primary);
    }

    .nw-title {
        font-size: clamp(1.5rem, 7vw, 2.25rem);
        font-weight: 800;
        color: var(--text-dark);
        letter-spacing: -0.02em;
        margin: 2px 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
    }

    .nw-subtitle {
        font-size: 12px;
        color: var(--text-gray);
        margin: 0;
    }

    .nw-actions-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .nw-action-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 8px 12px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-dark);
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
    }

    .nw-action-btn.primary {
        background: var(--jago-gradient);
        color: #ffffff;
        border: none;
    }

    .nw-breakdown-strip {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
        min-width: 0;
    }

    @media (min-width: 360px) {
        .nw-breakdown-strip {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    .nw-stat-box {
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        border-radius: 14px;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .nw-stat-lbl {
        font-size: 11px;
        font-weight: 700;
        color: var(--text-gray);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .nw-stat-val {
        font-size: clamp(1.05rem, 4.2vw, 1.25rem);
        font-weight: 800;
        color: var(--text-dark);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .nw-stat-box.asset .nw-stat-val {
        color: var(--income);
    }

    .nw-stat-box.liability .nw-stat-val {
        color: var(--expense);
    }

    .ribbon-interactive-track {
        display: flex;
        height: 10px;
        border-radius: 999px;
        overflow: hidden;
        gap: 2px;
        background: var(--list-bg);
    }

    .ribbon-segment {
        height: 100%;
        cursor: pointer;
        transition: opacity 0.15s ease, transform 0.15s ease;
    }

    .ribbon-segment.highlighted {
        opacity: 0.85;
        transform: scaleY(1.15);
    }

    .ribbon-legend-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }

    .micro-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        color: var(--text-dark);
        font-size: 11px;
        font-weight: 600;
        padding: 4px 9px;
        border-radius: 999px;
        cursor: pointer;
    }

    .micro-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
    }

    .pocket-groups-stack {
        display: flex;
        flex-direction: column;
        gap: 18px;
    }

    .pocket-group-block {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .group-heading-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 4px;
    }

    .group-heading-label {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 13.5px;
        color: var(--text-dark);
    }

    .group-count {
        font-size: 11.5px;
        color: var(--text-muted);
        font-weight: 700;
    }

    .pocket-cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
        gap: 12px;
        min-width: 0;
    }

    .pocket-card {
        padding: 14px;
        border-radius: 18px;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
    }

    .pocket-card:hover {
        border-color: var(--primary);
        transform: translateY(-2px);
    }

    .pocket-card.is-liability {
        border-color: rgba(244, 63, 94, 0.35);
    }

    .pc-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .pc-identity {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
    }

    .pc-icon {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        flex-shrink: 0;
    }

    .pc-names {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .pc-names strong {
        font-size: 14px;
        font-weight: 800;
        color: var(--text-dark);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pc-names span {
        font-size: 11px;
        color: var(--text-gray);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pc-badge {
        font-size: 11px;
        font-weight: 700;
        color: var(--text-gray);
        background: var(--list-bg);
        padding: 3px 8px;
        border-radius: 999px;
    }

    .pc-reconcile-mini {
        width: 30px;
        height: 30px;
        border-radius: 10px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        cursor: pointer;
        font-size: 13px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .pc-reconcile-mini:hover {
        border-color: var(--primary);
    }

    .pc-balance {
        font-size: 20px;
        font-weight: 800;
        color: var(--text-dark);
        letter-spacing: -0.02em;
    }

    .pc-balance.negative {
        color: var(--expense);
    }

    .pc-sub {
        font-size: 11.5px;
        color: var(--text-gray);
        font-weight: 600;
    }

    .pc-target-meta {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        color: var(--text-gray);
        font-weight: 600;
    }

    .pc-target-bar {
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: var(--list-bg);
        overflow: hidden;
    }

    .pc-target-fill {
        height: 100%;
        border-radius: 999px;
    }

    .sheet-close-btn {
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        width: 32px;
        height: 32px;
        border-radius: 50%;
        color: var(--text-gray);
        cursor: pointer;
    }
</style>
