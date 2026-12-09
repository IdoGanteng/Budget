<script>
    import {
        isAddTxModalOpen,
        addTxConfig,
        closeAddTxModal,
        openScanReceiptModal,
        showToast
    } from '../stores/uiStore.js';
    import { activeUser, usersList } from '../stores/authStore.js';
    import {
        addTransaction,
        transferPockets,
        pocketsList,
        CATEGORIES,
        formatRp
    } from '../stores/financeStore.js';
    import { evaluateAmountExpression, normalizeTags } from '../utils/financeHelpers.js';

    let activeDrawerTab = 'expense'; // 'expense' | 'income' | 'transfer'
    let desc = '';
    let amountStr = '';
    let selectedCategory = 'makan';
    let selectedSubCategory = '';
    let selectedPocket = 'cash';
    let transferToPocket = 'tabungan';
    let adminFeeStr = '';
    let selectedUserId = '';
    let txDate = new Date().toISOString().split('T')[0];
    let txTime = '12:00';
    let notes = '';
    let tagsStr = '';
    let wasOpen = false;
    let isSubmitting = false;

    const expenseCats = ['makan', 'transport', 'belanja', 'tagihan', 'hiburan', 'kesehatan', 'lainnya'];
    const incomeCats = ['gaji', 'investasi', 'lainnya'];

    $: if ($isAddTxModalOpen && !wasOpen) {
        wasOpen = true;
        const cfgType = $addTxConfig.type;
        activeDrawerTab = cfgType === 'income' ? 'income' : cfgType === 'transfer' ? 'transfer' : 'expense';
        selectedCategory = $addTxConfig.category || (activeDrawerTab === 'income' ? 'gaji' : 'makan');
        selectedSubCategory = $addTxConfig.subCategory || '';
        selectedPocket = $addTxConfig.pocket || 'cash';
        transferToPocket = selectedPocket === 'tabungan' ? 'cash' : 'tabungan';
        selectedUserId = $activeUser ? $activeUser.id : 'user_rebel';
        desc = $addTxConfig.desc || '';
        notes = $addTxConfig.notes || '';
        tagsStr = Array.isArray($addTxConfig.tags) ? $addTxConfig.tags.map(t => `#${t}`).join(' ') : '';
        adminFeeStr = '';
        amountStr = $addTxConfig.amount ? new Intl.NumberFormat('id-ID').format($addTxConfig.amount) : '';
        const now = new Date();
        txDate = now.toISOString().split('T')[0];
        txTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    } else if (!$isAddTxModalOpen) {
        wasOpen = false;
    }

    $: availableCats = (activeDrawerTab === 'income' ? incomeCats : expenseCats).map(key => ({
        key,
        ...(CATEGORIES[key] || { name: key, icon: '📦', subcategories: [] })
    }));

    $: subCategories = CATEGORIES[selectedCategory]?.subcategories || [];
    $: evalResult = evaluateAmountExpression(amountStr);

    function switchTab(tab) {
        activeDrawerTab = tab;
        if (tab === 'income' && !incomeCats.includes(selectedCategory)) {
            selectedCategory = 'gaji';
            selectedSubCategory = '';
        } else if (tab === 'expense' && !expenseCats.includes(selectedCategory)) {
            selectedCategory = 'makan';
            selectedSubCategory = '';
        }
    }

    function handleAmountBlur() {
        if (evalResult.isExpression && evalResult.valid) {
            amountStr = new Intl.NumberFormat('id-ID').format(evalResult.value);
        } else if (!evalResult.isExpression && evalResult.value > 0) {
            amountStr = new Intl.NumberFormat('id-ID').format(evalResult.value);
        }
    }

    function addQuick(delta) {
        const cur = evalResult.value || 0;
        const next = cur + delta;
        amountStr = new Intl.NumberFormat('id-ID').format(next);
    }

    function handleFeeInput(e) {
        const raw = e.target.value.replace(/[^0-9]/g, '');
        adminFeeStr = raw ? new Intl.NumberFormat('id-ID').format(raw) : '';
    }

    function addSuggestedTag(tag) {
        const current = normalizeTags(tagsStr);
        if (!current.includes(tag)) {
            tagsStr = [...current, tag].map(t => `#${t}`).join(' ');
        }
    }

    async function handleSubmit(e) {
        if (e) e.preventDefault();
        if (isSubmitting) return;
        const amt = evalResult.valid ? evalResult.value : 0;
        if (!amt || amt <= 0) {
            showToast('Nominal tidak valid atau masih 0. Coba angka atau ekspresi seperti 15000+12500.', 'warning', '⚠️');
            return;
        }

        if (activeDrawerTab === 'transfer') {
            if (selectedPocket === transferToPocket) {
                showToast('Dompet sumber dan tujuan tidak boleh sama.', 'warning', '⚠️');
                return;
            }
            isSubmitting = true;
            try {
                const fee = adminFeeStr ? parseInt(adminFeeStr.replace(/\./g, ''), 10) : 0;
                await transferPockets(selectedPocket, transferToPocket, amt, desc.trim(), fee, txDate);
                closeAddTxModal();
            } catch (err) {
                // Toast displayed by store
            } finally {
                isSubmitting = false;
            }
            return;
        }

        const cleanDesc = desc.trim() || (CATEGORIES[selectedCategory]?.name || 'Transaksi');
        const chosenUser = ($usersList && $usersList.find(u => u.id === selectedUserId)) || $activeUser;

        isSubmitting = true;
        try {
            await addTransaction({
                desc: cleanDesc,
                type: activeDrawerTab,
                amount: amt,
                pocket: selectedPocket,
                source: selectedPocket,
                category: selectedCategory,
                subCategory: selectedSubCategory,
                date: txDate,
                time: txTime,
                notes,
                tags: normalizeTags(tagsStr),
                userId: chosenUser ? chosenUser.id : 'user_rebel',
                userName: chosenUser ? chosenUser.name : 'Rebel'
            });
            closeAddTxModal();
        } catch (err) {
            // Toast displayed by store
        } finally {
            isSubmitting = false;
        }
    }

    function switchToReceiptScanner() {
        closeAddTxModal();
        openScanReceiptModal();
    }
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape' && $isAddTxModalOpen) closeAddTxModal(); }} />

{#if $isAddTxModalOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <div
        class="modal-overlay active"
        style="z-index: 99999;"
        on:click={(e) => { if (e.target === e.currentTarget) closeAddTxModal(); }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-tx-drawer-title"
    >
        <div class="modal-box tx-drawer-box" role="document">
            <!-- HEADER -->
            <div class="drawer-header">
                <div>
                    <h3 id="add-tx-drawer-title">Catat Transaksi Cepat</h3>
                    <span class="drawer-hint">Dukung kalkulator inline (contoh: 15000+12500)</span>
                </div>
                <div class="drawer-head-right">
                    <button type="button" class="drawer-scan-pill" on:click={switchToReceiptScanner} title="Scan Struk dengan Gemini AI">
                        📷 Scan Struk
                    </button>
                    <button type="button" class="drawer-close-btn" on:click={closeAddTxModal} aria-label="Tutup">✕</button>
                </div>
            </div>

            <!-- 3-TAB SWITCHER -->
            <div class="drawer-tabs" role="tablist">
                <button type="button" class:active={activeDrawerTab === 'expense'} on:click={() => switchTab('expense')} role="tab">
                    💸 Pengeluaran
                </button>
                <button type="button" class:active={activeDrawerTab === 'income'} on:click={() => switchTab('income')} role="tab">
                    💰 Pemasukan
                </button>
                <button type="button" class:active={activeDrawerTab === 'transfer'} on:click={() => switchTab('transfer')} role="tab">
                    ⇄ Transfer
                </button>
            </div>

            <form on:submit={handleSubmit} class="drawer-form">
                <!-- INLINE CALCULATOR NOMINAL INPUT -->
                <div class="nominal-hero-box">
                    <div class="nominal-row">
                        <span class="nominal-rp">Rp</span>
                        <input
                            id="add-tx-amount-input"
                            type="text"
                            inputmode="text"
                            class="nominal-field tabular-nums"
                            bind:value={amountStr}
                            on:blur={handleAmountBlur}
                            placeholder="0 atau 15000+12500"
                            autocomplete="off"
                            required
                        />
                    </div>
                    {#if evalResult.isExpression}
                        <div class="calc-preview tabular-nums" class:invalid={!evalResult.valid}>
                            {evalResult.valid ? `= ${formatRp(evalResult.value, false)}` : 'Ekspresi belum lengkap...'}
                        </div>
                    {/if}

                    <!-- QUICK CHIPS -->
                    <div class="quick-chips-row">
                        <button type="button" on:click={() => addQuick(10000)}>+10rb</button>
                        <button type="button" on:click={() => addQuick(50000)}>+50rb</button>
                        <button type="button" on:click={() => addQuick(100000)}>+100rb</button>
                        <button type="button" on:click={() => addQuick(500000)}>+500rb</button>
                    </div>
                </div>

                <!-- WALLET / POCKET & CATEGORY -->
                {#if activeDrawerTab === 'transfer'}
                    <div class="two-col-grid">
                        <div>
                            <label for="tx-from-pocket">Dari Dompet</label>
                            <select id="tx-from-pocket" bind:value={selectedPocket}>
                                {#each $pocketsList as p}
                                    <option value={p.id}>{p.icon} {p.name}</option>
                                {/each}
                            </select>
                        </div>
                        <div>
                            <label for="tx-to-pocket">Ke Dompet</label>
                            <select id="tx-to-pocket" bind:value={transferToPocket}>
                                {#each $pocketsList as p}
                                    <option value={p.id}>{p.icon} {p.name}</option>
                                {/each}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label for="tx-admin-fee">Biaya Admin / Transfer (Rp) — Opsional</label>
                        <input
                            id="tx-admin-fee"
                            type="text"
                            value={adminFeeStr}
                            on:input={handleFeeInput}
                            placeholder="0 (otomatis dicatat sebagai pengeluaran)"
                        />
                    </div>
                {:else}
                    <div class="two-col-grid">
                        <div>
                            <label for="tx-pocket-sel">{activeDrawerTab === 'income' ? 'Masuk ke Dompet' : 'Sumber Dompet'}</label>
                            <select id="tx-pocket-sel" bind:value={selectedPocket}>
                                {#each $pocketsList as p}
                                    <option value={p.id}>{p.icon} {p.name}</option>
                                {/each}
                            </select>
                        </div>
                        <div>
                            <label for="tx-cat-sel">Kategori</label>
                            <select id="tx-cat-sel" bind:value={selectedCategory} on:change={() => selectedSubCategory = ''}>
                                {#each availableCats as c}
                                    <option value={c.key}>{c.icon} {c.name}</option>
                                {/each}
                            </select>
                        </div>
                    </div>

                    {#if subCategories.length > 0}
                        <div class="subcat-pills">
                            {#each subCategories as sub}
                                <button
                                    type="button"
                                    class:active={selectedSubCategory === sub}
                                    on:click={() => selectedSubCategory = selectedSubCategory === sub ? '' : sub}
                                >
                                    {sub}
                                </button>
                            {/each}
                        </div>
                    {/if}
                {/if}

                <!-- DESCRIPTION, DATE & TIME -->
                <div>
                    <label for="tx-desc-input">{activeDrawerTab === 'transfer' ? 'Keterangan Transfer (Opsional)' : 'Judul / Merchant'}</label>
                    <input
                        id="tx-desc-input"
                        type="text"
                        bind:value={desc}
                        placeholder={activeDrawerTab === 'transfer' ? 'Misal: Sisihkan dana darurat' : 'Misal: Kopi Kenangan, Indomaret, Gaji'}
                    />
                </div>

                <div class="two-col-grid">
                    <div>
                        <label for="tx-date-input">Tanggal</label>
                        <input id="tx-date-input" type="date" bind:value={txDate} />
                    </div>
                    <div>
                        <label for="tx-time-input">Waktu</label>
                        <input id="tx-time-input" type="time" bind:value={txTime} />
                    </div>
                </div>

                {#if activeDrawerTab !== 'transfer'}
                    <div class="two-col-grid">
                        <div>
                            <label for="tx-notes-input">Catatan</label>
                            <input id="tx-notes-input" type="text" bind:value={notes} placeholder="Detail opsional..." />
                        </div>
                        <div>
                            <label for="tx-tags-input">#Tags</label>
                            <input id="tx-tags-input" type="text" bind:value={tagsStr} placeholder="#ngopi #kerja" />
                        </div>
                    </div>
                    <div class="quick-tags-row">
                        {#each ['harian', 'kerja', 'keluarga', 'penting'] as tg}
                            <button type="button" on:click={() => addSuggestedTag(tg)}>#{tg}</button>
                        {/each}
                    </div>
                {/if}

                <button type="submit" class="drawer-submit-btn" disabled={isSubmitting}>
                    {#if isSubmitting}
                        ⏳ Menyimpan ke Spreadsheet...
                    {:else}
                        {activeDrawerTab === 'transfer' ? 'Kirim Transfer ⇄' : activeDrawerTab === 'income' ? 'Simpan Pemasukan ✓' : 'Simpan Pengeluaran ✓'}
                    {/if}
                </button>
            </form>
        </div>
    </div>
{/if}

<style>
    .tx-drawer-box {
        max-width: 500px !important;
        width: 100%;
        text-align: left !important;
        max-height: 92vh;
        overflow-y: auto;
        padding: 20px !important;
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .drawer-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
    }

    .drawer-header h3 {
        margin: 0;
        font-size: 17px;
        font-weight: 800;
        color: var(--text-dark);
    }

    .drawer-hint {
        font-size: 11.5px;
        color: var(--text-gray);
    }

    .drawer-head-right {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .drawer-scan-pill {
        padding: 6px 10px;
        border-radius: 10px;
        border: 1px solid var(--primary);
        background: var(--primary-light);
        color: var(--primary);
        font-size: 11.5px;
        font-weight: 800;
        cursor: pointer;
    }

    .drawer-close-btn {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-gray);
        cursor: pointer;
    }

    .drawer-tabs {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
        background: var(--list-bg);
        padding: 4px;
        border-radius: 14px;
        border: 1px solid var(--border-color);
    }

    .drawer-tabs button {
        border: none;
        background: transparent;
        color: var(--text-gray);
        font-size: 12.5px;
        font-weight: 700;
        padding: 8px 6px;
        border-radius: 10px;
        cursor: pointer;
    }

    .drawer-tabs button.active {
        background: var(--primary);
        color: #ffffff;
    }

    .drawer-form {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .drawer-form label {
        display: block;
        font-size: 11.5px;
        font-weight: 700;
        color: var(--text-gray);
        margin-bottom: 4px;
    }

    .drawer-form input,
    .drawer-form select {
        width: 100%;
        border-radius: 12px;
    }

    .nominal-hero-box {
        background: var(--list-bg);
        border: 1px solid var(--border-color);
        border-radius: 16px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
    }

    .nominal-row {
        display: flex;
        align-items: baseline;
        justify-content: center;
        width: 100%;
        gap: 6px;
    }

    .nominal-rp {
        font-size: 18px;
        font-weight: 800;
        color: var(--text-muted);
    }

    .nominal-field {
        background: transparent !important;
        border: none !important;
        text-align: center;
        font-size: 26px !important;
        font-weight: 800 !important;
        color: var(--text-dark) !important;
        padding: 4px !important;
        outline: none;
    }

    .calc-preview {
        font-size: 12.5px;
        font-weight: 800;
        color: var(--primary);
        background: var(--primary-light);
        padding: 3px 10px;
        border-radius: 999px;
    }

    .calc-preview.invalid {
        color: var(--warning);
        background: var(--warning-light);
    }

    .quick-chips-row {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 6px;
    }

    .quick-chips-row button {
        padding: 5px 11px;
        border-radius: 999px;
        border: 1px solid var(--border-color);
        background: var(--card-bg-solid);
        color: var(--text-dark);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
    }

    .quick-chips-row button:hover {
        border-color: var(--primary);
        color: var(--primary);
    }

    .two-col-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
    }

    @media (min-width: 380px) {
        .two-col-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    .two-col-grid > div {
        min-width: 0;
    }

    .subcat-pills,
    .quick-tags-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .subcat-pills button,
    .quick-tags-row button {
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-gray);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
    }

    .subcat-pills button.active {
        background: var(--primary-light);
        border-color: var(--primary);
        color: var(--primary);
    }

    .drawer-submit-btn {
        width: 100%;
        padding: 13px;
        border-radius: 14px;
        border: none;
        background: var(--jago-gradient);
        color: #ffffff;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        margin-top: 4px;
    }
</style>
