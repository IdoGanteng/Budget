<script>
    import {
        filteredData,
        monthsList,
        selectedMonth,
        selectedUserFilter,
        selectedCategoryFilter,
        searchQuery,
        formatRp,
        deleteTransaction,
        exportToCSV,
        clearLocalCache,
        getPocketMeta,
        CATEGORIES
    } from '../stores/financeStore.js';
    import { usersList } from '../stores/authStore.js';
    import { openEditTxModal, showConfirmModal, privacyMode, activeTab, openAddTxModal } from '../stores/uiStore.js';
    import { formatRelativeIndoDate } from '../utils/financeHelpers.js';

    export let compactFeed = true;
    let showAll = false;

    const categoryPills = [
        { key: 'all', label: 'Semua', icon: '🌐' },
        { key: 'makan', label: 'Makan', icon: '🍔' },
        { key: 'belanja', label: 'Belanja', icon: '🛍️' },
        { key: 'transport', label: 'Transport', icon: '🚗' },
        { key: 'tagihan', label: 'Tagihan', icon: '🏠' },
        { key: 'hiburan', label: 'Hiburan', icon: '🎮' },
        { key: 'kesehatan', label: 'Kesehatan', icon: '💊' },
        { key: 'gaji', label: 'Gaji', icon: '💼' },
        { key: 'investasi', label: 'Emas', icon: '🪙' },
        { key: 'lainnya', label: 'Lainnya', icon: '📦' }
    ];

    $: allFiltered = $filteredData.filteredList || [];
    $: latestFive = allFiltered.slice(0, 5);
    $: groupedDates = $filteredData.groupedDates || [];
    $: isCompactMode = compactFeed && !showAll;

    function handleDelete(trx) {
        showConfirmModal({
            icon: '🗑️',
            title: 'Hapus Transaksi',
            desc: `Apakah kamu yakin ingin menghapus catatan transaksi <b>"${trx.desc}"</b>?`,
            confirmText: 'Ya, Hapus',
            isDanger: true,
            onConfirm: () => {
                deleteTransaction(trx.id);
            }
        });
    }

    function handleClearCache() {
        showConfirmModal({
            icon: '⚠️',
            title: 'Bersihkan Cache Lokal',
            desc: 'Tindakan ini hanya membersihkan cache snapshot lokal browser. Data transaksi di Google Spreadsheet tetap aman.',
            confirmText: 'Bersihkan',
            isDanger: true,
            onConfirm: () => {
                clearLocalCache();
            }
        });
    }

    function getCategoryIcon(trx) {
        const catKey = (trx.category || '').toLowerCase();
        if (CATEGORIES[catKey]?.icon) return CATEGORIES[catKey].icon;
        return null;
    }

    function getTypeMeta(trx, isMasked = false) {
        const amt = Number(trx.amount) || 0;
        const catIcon = getCategoryIcon(trx);
        let tCls = 'text-exp';
        let dAmt = formatRp(amt, isMasked);
        let typeIcon = catIcon || '💸';
        let typeBg = 'var(--expense-light)';
        let typeColor = 'var(--expense)';
        let typeLabel = 'Pengeluaran';

        if (trx.type === 'income') {
            tCls = 'text-inc';
            dAmt = isMasked ? 'Rp ••••••' : '+ ' + formatRp(amt, false);
            typeIcon = catIcon || '💰';
            typeBg = 'var(--income-light)';
            typeColor = 'var(--income)';
            typeLabel = 'Pemasukan';
        } else if (trx.type === 'expense') {
            tCls = 'text-exp';
            dAmt = isMasked ? 'Rp ••••••' : '- ' + formatRp(amt, false);
            typeIcon = catIcon || '💸';
            typeBg = 'var(--expense-light)';
            typeColor = 'var(--expense)';
            typeLabel = 'Pengeluaran';
        } else if (trx.type === 'simpanan') {
            tCls = 'text-inc';
            dAmt = isMasked ? 'Rp ••••••' : '+ ' + formatRp(amt, false);
            typeIcon = '🛡️';
            typeBg = 'var(--primary-light)';
            typeColor = 'var(--primary)';
            typeLabel = 'Simpanan';
        } else if (trx.type === 'pribadi') {
            tCls = 'text-inc';
            dAmt = isMasked ? 'Rp ••••••' : '+ ' + formatRp(amt, false);
            typeIcon = '💳';
            typeBg = 'var(--primary-light)';
            typeColor = 'var(--primary)';
            typeLabel = 'Tabungan';
        } else if (trx.type === 'tring' || trx.type === 'inv_tring') {
            tCls = 'text-inc';
            dAmt = isMasked ? '••• Gr' : '+ ' + amt.toFixed(2) + ' Gr';
            typeIcon = '🪙';
            typeBg = 'rgba(253, 184, 19, 0.16)';
            typeColor = '#f59e0b';
            typeLabel = 'Emas Tring';
        } else if (trx.type === 'jago' || trx.type === 'inv_jago') {
            tCls = 'text-exp';
            dAmt = isMasked ? 'Rp ••••••' : '- ' + formatRp(amt, false);
            typeIcon = '🦁';
            typeBg = 'rgba(245, 158, 11, 0.16)';
            typeColor = '#f59e0b';
            typeLabel = 'Emas Jago';
        } else if (trx.type === 'withdraw') {
            tCls = 'text-inc';
            dAmt = isMasked
                ? (trx.source === 'tring' ? '••• Gr' : 'Rp ••••••')
                : (trx.source === 'tring' ? '+' + amt.toFixed(2) + ' Gr' : '+' + formatRp(amt, false));
            typeIcon = '🏧';
            typeBg = 'var(--primary-light)';
            typeColor = 'var(--primary)';
            typeLabel = 'Tarik Dana';
        } else if (trx.type === 'transfer') {
            tCls = 'text-transfer';
            const isGr = (trx.source === 'tring' || trx.category === 'tring');
            dAmt = isMasked
                ? (isGr ? '••• Gr' : 'Rp ••••••')
                : (isGr ? amt.toFixed(2) + ' Gr' : formatRp(amt, false));
            typeIcon = '⇄';
            typeBg = 'var(--primary-light)';
            typeColor = 'var(--primary)';
            typeLabel = 'Transfer';
        }

        return { tCls, dAmt, typeIcon, typeBg, typeColor, typeLabel };
    }

    function getTrxPocket(trx) {
        if (trx.pocket) return trx.pocket;
        if (trx.type === 'simpanan') return 'simpanan';
        if (trx.type === 'pribadi') return 'tabungan';
        if (trx.type === 'tring' || trx.type === 'inv_tring') return 'tring';
        if (trx.type === 'jago' || trx.type === 'inv_jago') return 'jago';
        if (trx.type === 'withdraw') return 'tabungan';
        return (trx.source && trx.source !== 'pribadi') ? trx.source : 'cash';
    }
</script>

<div class="budggt-card section-history" id="section-history">
    <div class="tx-feed-header">
        <div>
            <h2 class="tx-feed-title">
                {isCompactMode ? 'Transaksi Terbaru' : 'Riwayat Transaksi'}
            </h2>
            <p class="tx-feed-sub">
                {isCompactMode
                    ? `Menampilkan ${latestFive.length} dari ${allFiltered.length} catatan`
                    : `${allFiltered.length} transaksi ditemukan`}
            </p>
        </div>

        <div class="tx-feed-actions">
            {#if compactFeed}
                <button
                    type="button"
                    class="lihat-semua-btn"
                    on:click={() => showAll = !showAll}
                >
                    {showAll ? 'Ringkas (5)' : 'Lihat semua'}
                </button>
            {/if}
        </div>
    </div>

    {#if !isCompactMode}
        <!-- SEARCH & FILTERS (VISIBLE WHEN EXPANDED) -->
        <div class="tx-filter-toolbar">
            <div class="search-input-wrapper">
                <span class="search-icon">🔍</span>
                <input
                    type="text"
                    bind:value={$searchQuery}
                    placeholder="Cari transaksi, catatan, #tag..."
                    autocomplete="off"
                >
                {#if $searchQuery}
                    <button
                        type="button"
                        class="clear-search-btn"
                        on:click={() => searchQuery.set('')}
                        aria-label="Hapus pencarian"
                    >
                        ✕
                    </button>
                {/if}
            </div>

            <div class="history-filters-row">
                <select class="history-filter-select" bind:value={$selectedMonth}>
                    <option value="all">Semua Bulan</option>
                    {#each $monthsList as m}
                        <option value={m}>{m}</option>
                    {/each}
                </select>

                <select class="history-filter-select" bind:value={$selectedUserFilter}>
                    <option value="all">Semua Pengguna</option>
                    {#each $usersList as u}
                        <option value={u.id}>{u.name}</option>
                    {/each}
                </select>
            </div>

            <div class="category-filter-pills" role="tablist" aria-label="Filter Kategori Transaksi">
                {#each categoryPills as cp}
                    <button
                        type="button"
                        class="category-pill-btn"
                        class:active={$selectedCategoryFilter === cp.key}
                        on:click={() => selectedCategoryFilter.set(cp.key)}
                        role="tab"
                        aria-selected={$selectedCategoryFilter === cp.key}
                    >
                        <span>{cp.icon}</span>
                        <span>{cp.label}</span>
                    </button>
                {/each}
            </div>
        </div>
    {/if}

    <!-- COMPACT 5 LATEST TRANSACTIONS FEED -->
    {#if isCompactMode}
        {#if latestFive.length === 0}
            <div class="empty-tx-box">
                <p>Belum ada transaksi tercatat. Yuk mulai catat pengeluaran atau scan struk!</p>
                <button
                    type="button"
                    class="lihat-semua-btn"
                    on:click={() => openAddTxModal({ type: 'expense', title: 'Catat Pengeluaran' })}
                >
                    ＋ Catat Pertama
                </button>
            </div>
        {:else}
            <ul class="compact-tx-list">
                {#each latestFive as trx (trx.id)}
                    {@const meta = getTypeMeta(trx, $privacyMode)}
                    {@const pMeta = getPocketMeta(getTrxPocket(trx))}
                    {@const relTime = formatRelativeIndoDate(trx.date)}
                    <li class="compact-tx-row">
                        <div class="ctx-left">
                            <div class="ctx-icon" style="background: {meta.typeBg}; color: {meta.typeColor};">
                                {meta.typeIcon}
                            </div>
                            <div class="ctx-info">
                                <strong class="ctx-desc">{trx.desc}</strong>
                                <div class="ctx-meta-row">
                                    <span class="ctx-time">{relTime}{trx.time ? ` • ${trx.time}` : ''}</span>
                                    <span class="pocket-tag-badge" style="background: {pMeta.color}18; color: {pMeta.color}; border: 1px solid {pMeta.color}33;">
                                        {pMeta.icon} {pMeta.name}
                                    </span>
                                    {#if Array.isArray(trx.tags) && trx.tags.length > 0}
                                        {#each trx.tags.slice(0, 2) as tag}
                                            <span class="tx-tag-chip">#{tag}</span>
                                        {/each}
                                    {/if}
                                </div>
                            </div>
                        </div>
                        <div class="ctx-right">
                            <span class="ctx-amt tabular-nums {meta.tCls}">{meta.dAmt}</span>
                            <button
                                type="button"
                                on:click={() => openEditTxModal(trx)}
                                title="Edit"
                                class="icon-btn edit-btn"
                            >
                                ✏️
                            </button>
                        </div>
                    </li>
                {/each}
            </ul>
        {/if}
    {:else}
        <!-- FULL GROUPED LEDGER -->
        <div class="history-container" style="margin-bottom: 14px;">
            {#if groupedDates.length === 0}
                <div style="text-align: center; padding: 24px 12px; color: var(--text-gray); font-size: 13px;">
                    Belum ada catatan transaksi pada filter ini.
                </div>
            {:else}
                {#each groupedDates as group}
                    <div class="history-date-group">
                        <div class="history-date-header">
                            📅 {formatRelativeIndoDate(group.date)} • <span style="opacity:0.75;">{group.date}</span>
                        </div>
                        <ul class="history-list">
                            {#each group.items as trx (trx.id)}
                                {@const meta = getTypeMeta(trx, $privacyMode)}
                                {@const pMeta = getPocketMeta(getTrxPocket(trx))}
                                {@const transferFrom = getPocketMeta(trx.source)}
                                {@const transferTo = getPocketMeta(trx.category || trx.pocket)}
                                <li>
                                    <div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">
                                        <div style="width: 38px; height: 38px; border-radius: 12px; background: {meta.typeBg}; color: {meta.typeColor}; display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0;">
                                            {meta.typeIcon}
                                        </div>
                                        <div class="history-item-left">
                                            <strong style="font-size: 13.5px; color: var(--text-dark); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                                {trx.desc}
                                            </strong>
                                            <div style="display: flex; align-items: center; gap: 6px; margin-top: 2px; flex-wrap: wrap;">
                                                {#if trx.type === 'transfer'}
                                                    <span class="pocket-tag-badge" style="background: {transferFrom.color}18; color: {transferFrom.color}; border: 1px solid {transferFrom.color}33;">
                                                        {transferFrom.icon} {transferFrom.name} ➔ {transferTo.icon} {transferTo.name}
                                                    </span>
                                                {:else}
                                                    <span style="font-size: 11px; color: var(--text-gray); text-transform: capitalize;">
                                                        {CATEGORIES[trx.category?.toLowerCase()]?.name || meta.typeLabel}
                                                        {trx.subCategory ? ` (${trx.subCategory})` : ''}
                                                    </span>
                                                    <span class="pocket-tag-badge" style="background: {pMeta.color}18; color: {pMeta.color}; border: 1px solid {pMeta.color}33;">
                                                        {pMeta.icon} {pMeta.name}
                                                    </span>
                                                {/if}
                                                {#if Array.isArray(trx.tags)}
                                                    {#each trx.tags as tag}
                                                        <span class="tx-tag-chip">#{tag}</span>
                                                    {/each}
                                                {/if}
                                            </div>
                                        </div>
                                    </div>
                                    <div class="history-item-right">
                                        <span class="{meta.tCls} tabular-nums" style="font-weight: 800; font-size: 13.5px;">
                                            {meta.dAmt}
                                        </span>
                                        <button type="button" on:click={() => openEditTxModal(trx)} title="Edit" class="icon-btn edit-btn">✏️</button>
                                        <button type="button" on:click={() => handleDelete(trx)} title="Hapus" class="icon-btn delete-btn">🗑️</button>
                                    </div>
                                </li>
                            {/each}
                        </ul>
                    </div>
                {/each}
            {/if}
        </div>

        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" on:click={handleClearCache} class="btn-danger" style="padding: 10px; border-radius: 12px; font-size: 12px; flex: 1; min-width: 120px;">
                Bersihkan Cache
            </button>
            <button type="button" on:click={exportToCSV} class="btn-primary" style="padding: 10px; border-radius: 12px; font-size: 12px; flex: 1; min-width: 120px; background: var(--jago-gradient); border: none; color: white;">
                📥 Export CSV
            </button>
            <button type="button" on:click={() => activeTab.set('report')} class="btn-secondary" style="padding: 10px; border-radius: 12px; font-size: 12px; flex: 1; min-width: 140px;">
                📊 Buka Laporan
            </button>
        </div>
    {/if}
</div>

<style>
    .tx-feed-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
    }

    .tx-feed-title {
        font-size: 16px;
        font-weight: 800;
        color: var(--text-dark);
        margin: 0;
    }

    .tx-feed-sub {
        font-size: 12px;
        color: var(--text-gray);
        margin: 2px 0 0;
    }

    .lihat-semua-btn {
        border: 1px solid var(--border-color);
        background: var(--primary-light);
        color: var(--primary);
        font-size: 12px;
        font-weight: 800;
        padding: 7px 13px;
        border-radius: 999px;
        cursor: pointer;
        white-space: nowrap;
    }

    .lihat-semua-btn:hover {
        border-color: var(--primary);
    }

    .tx-filter-toolbar {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 14px;
    }

    .empty-tx-box {
        text-align: center;
        padding: 24px 12px;
        color: var(--text-gray);
        font-size: 13px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
    }

    .compact-tx-list {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin: 0;
        padding: 0;
    }

    .compact-tx-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 11px 12px;
        border-radius: 15px;
        background: var(--list-bg);
        border: 1px solid var(--border-color);
    }

    .ctx-left {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
        flex: 1;
    }

    .ctx-icon {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 17px;
        flex-shrink: 0;
    }

    .ctx-info {
        min-width: 0;
        flex: 1;
    }

    .ctx-desc {
        display: block;
        font-size: 13.5px;
        font-weight: 700;
        color: var(--text-dark);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .ctx-meta-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 3px;
    }

    .ctx-time {
        font-size: 11px;
        color: var(--text-gray);
        font-weight: 600;
    }

    .ctx-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
    }

    .ctx-amt {
        font-size: 13.5px;
        font-weight: 800;
    }

    .text-inc {
        color: var(--income);
    }

    .text-exp {
        color: var(--expense);
    }

    .text-transfer {
        color: var(--primary);
    }

    .tx-tag-chip {
        font-size: 10.5px;
        font-weight: 700;
        color: var(--primary);
        background: var(--primary-light);
        padding: 2px 7px;
        border-radius: 999px;
    }
</style>
