<script>
    import { isCsvImportModalOpen, closeCsvImportModal, showToast } from '../stores/uiStore.js';
    import { pocketsList, importTransactionsBatch, formatRp, CATEGORIES } from '../stores/financeStore.js';
    import { parseBankStatementCsv } from '../utils/financeHelpers.js';

    let fileInput;
    let parsedRows = [];
    let parseError = '';
    let selectedPocket = 'cash';
    let isImporting = false;

    function handleClose() {
        parsedRows = [];
        parseError = '';
        closeCsvImportModal();
    }

    function handleCsvSelected(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        e.target.value = '';

        const reader = new FileReader();
        reader.onload = (ev) => {
            const { rows, error } = parseBankStatementCsv(ev.target?.result || '');
            parsedRows = rows;
            parseError = error || '';
            if (rows.length > 0) {
                showToast(`${rows.length} baris mutasi siap diimpor.`, 'info', '📄');
            }
        };
        reader.readAsText(file);
    }

    async function handleImportConfirm() {
        if (parsedRows.length === 0) return;
        isImporting = true;
        try {
            await importTransactionsBatch(parsedRows, selectedPocket);
            handleClose();
        } finally {
            isImporting = false;
        }
    }
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape' && $isCsvImportModalOpen) handleClose(); }} />

{#if $isCsvImportModalOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <div
        class="modal-overlay active"
        style="z-index: 99999;"
        on:click={(e) => { if (e.target === e.currentTarget) handleClose(); }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-import-title"
    >
        <div class="modal-box" style="max-width: 520px; width: 100%; text-align: left; max-height: 90vh; overflow-y: auto;" role="document">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                <div>
                    <h3 id="csv-import-title" style="margin: 0; font-size: 17px; font-weight: 800;">Impor Mutasi Bank / E-Wallet (CSV)</h3>
                    <p style="margin: 2px 0 0; font-size: 12px; color: var(--text-gray);">Otomatis deteksi kolom Tanggal, Keterangan, Debit/Kredit, dan Kategori.</p>
                </div>
                <button type="button" on:click={handleClose} style="width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--border-color); background: var(--list-bg); color: var(--text-gray); cursor: pointer;">✕</button>
            </div>

            <input bind:this={fileInput} type="file" accept=".csv,text/csv" hidden on:change={handleCsvSelected} />

            <div style="display: flex; flex-direction: column; gap: 12px;">
                <div>
                    <label for="csv-target-pocket" style="font-size: 12px; font-weight: 700; color: var(--text-gray); display: block; margin-bottom: 5px;">
                        Dompet / Kantong Tujuan
                    </label>
                    <select id="csv-target-pocket" bind:value={selectedPocket} style="width: 100%; border-radius: 12px;">
                        {#each $pocketsList as p}
                            <option value={p.id}>{p.icon} {p.name} ({p.accountType})</option>
                        {/each}
                    </select>
                </div>

                <button
                    type="button"
                    class="btn-secondary"
                    style="padding: 12px; border-radius: 12px; font-weight: 700; width: 100%;"
                    on:click={() => fileInput?.click()}
                >
                    📂 Pilih File Mutasi (.csv)
                </button>

                {#if parseError}
                    <div style="background: var(--expense-light); color: var(--expense); padding: 10px 12px; border-radius: 12px; font-size: 12.5px;">
                        ⚠️ {parseError}
                    </div>
                {/if}

                {#if parsedRows.length > 0}
                    <div style="max-height: 220px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 12px; padding: 8px; background: var(--list-bg);">
                        {#each parsedRows.slice(0, 30) as r}
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 4px; border-bottom: 1px solid var(--border-color); font-size: 12px; gap: 8px;">
                                <div style="min-width: 0; flex: 1;">
                                    <strong style="display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{r.desc}</strong>
                                    <span style="color: var(--text-gray); font-size: 11px;">{r.date} • {CATEGORIES[r.category]?.name || r.category}</span>
                                </div>
                                <span class="tabular-nums" style="font-weight: 800; color: {r.type === 'income' ? 'var(--income)' : 'var(--expense)'};">
                                    {r.type === 'income' ? '+' : '-'}{formatRp(r.amount, false)}
                                </span>
                            </div>
                        {/each}
                        {#if parsedRows.length > 30}
                            <p style="font-size: 11px; color: var(--text-gray); text-align: center; margin: 8px 0 2px;">
                                ...dan {parsedRows.length - 30} baris lainnya
                            </p>
                        {/if}
                    </div>

                    <button
                        type="button"
                        class="btn-primary"
                        style="padding: 12px; border-radius: 12px; background: var(--jago-gradient); border: none; color: white; font-weight: 800;"
                        disabled={isImporting}
                        on:click={handleImportConfirm}
                    >
                        {isImporting ? 'Mengimpor...' : `Impor ${parsedRows.length} Transaksi ✓`}
                    </button>
                {/if}
            </div>
        </div>
    </div>
{/if}
