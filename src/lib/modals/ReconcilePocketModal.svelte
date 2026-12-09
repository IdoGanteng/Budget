<script>
    import { isReconcileModalOpen, reconcileTargetPocket, closeReconcileModal, showToast } from '../stores/uiStore.js';
    import { pocketsList, filteredData, reconcilePocketBalance, formatRp, normalizePocketId } from '../stores/financeStore.js';

    let selectedPocketId = 'cash';
    let actualStr = '';
    let note = '';
    let wasOpen = false;
    let isSubmitting = false;

    $: pockets = $pocketsList || [];
    $: balances = $filteredData?.totals?.balances || {};
    $: currentPocket = pockets.find(p => p.id === selectedPocketId) || pockets[0];
    $: isGram = Boolean(currentPocket?.isGram || normalizePocketId(selectedPocketId) === 'tring');
    $: currentSystemBal = isGram
        ? Number(balances[normalizePocketId(selectedPocketId)] || 0)
        : Math.round(balances[normalizePocketId(selectedPocketId)] || 0);

    $: if ($isReconcileModalOpen && !wasOpen) {
        wasOpen = true;
        selectedPocketId = $reconcileTargetPocket?.id || (pockets[0]?.id || 'cash');
        note = '';
        actualStr = '';
    } else if (!$isReconcileModalOpen) {
        wasOpen = false;
    }

    function handleInput(e) {
        if (isGram) {
            actualStr = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.');
        } else {
            const isNeg = e.target.value.trim().startsWith('-');
            const raw = e.target.value.replace(/[^0-9]/g, '');
            actualStr = raw ? (isNeg ? '-' : '') + new Intl.NumberFormat('id-ID').format(raw) : (isNeg ? '-' : '');
        }
    }

    async function handleSubmit(e) {
        if (e) e.preventDefault();
        if (isSubmitting) return;
        if (!actualStr || actualStr === '-') {
            showToast('Masukkan saldo aktual saat ini.', 'warning', '⚠️');
            return;
        }
        const parsed = isGram
            ? parseFloat(actualStr.replace(',', '.'))
            : parseInt(actualStr.replace(/\./g, ''), 10);

        if (Number.isNaN(parsed)) {
            showToast('Nominal saldo tidak valid.', 'warning', '⚠️');
            return;
        }
        isSubmitting = true;
        try {
            await reconcilePocketBalance(selectedPocketId, parsed, note.trim());
            closeReconcileModal();
        } catch (err) {
            // Toast displayed by store
        } finally {
            isSubmitting = false;
        }
    }
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape' && $isReconcileModalOpen) closeReconcileModal(); }} />

{#if $isReconcileModalOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <div
        class="modal-overlay active"
        on:click={(e) => { if (e.target === e.currentTarget) closeReconcileModal(); }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reconcile-modal-title"
    >
        <div class="modal-box" style="text-align: left; max-width: 440px;" role="document">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="background: var(--primary-light); color: var(--primary); font-size: 20px; width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center;">
                        ⚖️
                    </div>
                    <div>
                        <h3 id="reconcile-modal-title" style="margin: 0; font-size: 17px; font-weight: 800;">Sesuaikan Saldo</h3>
                        <p style="margin: 0; font-size: 12px; color: var(--text-gray);">Samakan saldo sistem dengan saldo riil dompet/rekening</p>
                    </div>
                </div>
                <button type="button" on:click={closeReconcileModal} style="background: var(--list-bg); border: 1px solid var(--border-color); width: 32px; height: 32px; border-radius: 50%; color: var(--text-gray); cursor: pointer;">✕</button>
            </div>

            <form on:submit={handleSubmit} style="display: flex; flex-direction: column; gap: 12px;">
                <div>
                    <label for="rec-pocket" style="font-size: 12px; font-weight: 700; color: var(--text-gray); display: block; margin-bottom: 5px;">Pilih Dompet / Kantong</label>
                    <select id="rec-pocket" bind:value={selectedPocketId} style="width: 100%; border-radius: 12px;">
                        {#each pockets as p}
                            <option value={p.id}>{p.icon} {p.name} ({p.accountType})</option>
                        {/each}
                    </select>
                </div>

                <div class="budggt-card-soft" style="padding: 10px 14px; display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 12px; color: var(--text-gray);">Saldo Tercatat Sistem:</span>
                    <strong class="tabular-nums" style="font-size: 14px; color: var(--text-dark);">
                        {isGram ? `${currentSystemBal.toFixed(2)} Gr` : formatRp(currentSystemBal, false)}
                    </strong>
                </div>

                <div>
                    <label for="rec-actual" style="font-size: 12px; font-weight: 700; color: var(--text-gray); display: block; margin-bottom: 5px;">
                        Saldo Riil Aktual ({isGram ? 'Gram' : 'Rp'})
                    </label>
                    <input
                        id="rec-actual"
                        type="text"
                        value={actualStr}
                        on:input={handleInput}
                        placeholder={isGram ? 'Contoh: 2.5' : 'Contoh: 1.500.000 (atau -500.000 untuk tagihan)'}
                        required
                        style="width: 100%; font-weight: 800; font-size: 15px; border-radius: 12px;"
                    />
                </div>

                <div>
                    <label for="rec-note" style="font-size: 12px; font-weight: 700; color: var(--text-gray); display: block; margin-bottom: 5px;">Catatan (Opsional)</label>
                    <input
                        id="rec-note"
                        type="text"
                        bind:value={note}
                        placeholder="Misal: Penyesuaian saldo rekening akhir bulan"
                        style="width: 100%; border-radius: 12px;"
                    />
                </div>

                <div class="modal-actions" style="margin-top: 6px;">
                    <button type="button" on:click={closeReconcileModal} class="btn-secondary" style="flex: 1; padding: 11px; border-radius: 12px;">Batal</button>
                    <button type="submit" disabled={isSubmitting} class="btn-primary" style="flex: 1.4; padding: 11px; border-radius: 12px; background: var(--jago-gradient); border: none; color: white; font-weight: 800;">
                        {isSubmitting ? 'Menyimpan...' : 'Simpan Penyesuaian'}
                    </button>
                </div>
            </form>
        </div>
    </div>
{/if}
