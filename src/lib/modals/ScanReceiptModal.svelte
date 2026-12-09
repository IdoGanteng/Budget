<script>
    import { isScanReceiptModalOpen, closeScanReceiptModal, showToast } from '../stores/uiStore.js';
    import { addTransaction, pocketsList, CATEGORIES, formatRp } from '../stores/financeStore.js';
    import { compressReceiptImage, toSafeInt } from '../utils/financeHelpers.js';

    let fileInput;
    let cameraInput;
    let previewUrl = '';
    let isScanning = false;
    let isSaving = false;
    let missingApiKeyBanner = false;
    let errorMsg = '';

    // Extracted / editable receipt state
    let receipt = null;
    let selectedPocket = 'cash';
    let saveMode = 'grouped'; // 'grouped' | 'itemized'

    const catOptions = ['makan', 'transport', 'belanja', 'tagihan', 'hiburan', 'kesehatan', 'lainnya'];

    function resetState() {
        previewUrl = '';
        isScanning = false;
        isSaving = false;
        missingApiKeyBanner = false;
        errorMsg = '';
        receipt = null;
        selectedPocket = 'cash';
        saveMode = 'grouped';
    }

    function handleClose() {
        resetState();
        closeScanReceiptModal();
    }

    async function handleFileSelected(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        e.target.value = '';

        errorMsg = '';
        missingApiKeyBanner = false;
        isScanning = true;

        try {
            const compressed = await compressReceiptImage(file);
            previewUrl = compressed.dataUrl;

            const res = await fetch('/api/scan-receipt', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    imageBase64: compressed.base64,
                    mimeType: compressed.mimeType
                })
            });

            const data = await res.json().catch(() => ({}));
            if (res.status === 503 || data?.configured === false) {
                missingApiKeyBanner = true;
                errorMsg = data?.error || 'GEMINI_API_KEY belum dikonfigurasi di server.';
                return;
            }
            if (!res.ok || !data?.receipt) {
                errorMsg = data?.error || 'Gagal membaca struk. Pastikan foto terang dan teks terlihat jelas.';
                return;
            }

            receipt = data.receipt;
            showToast('Struk berhasil diekstrak oleh Gemini AI!', 'success', '📷');
        } catch (err) {
            errorMsg = err?.message || 'Gagal memproses gambar struk.';
        } finally {
            isScanning = false;
        }
    }

    function loadDemoReceipt() {
        missingApiKeyBanner = false;
        errorMsg = '';
        receipt = {
            merchant_name: 'Kopi Kenangan & Bakery',
            date: new Date().toISOString().split('T')[0],
            items: [
                { name: 'Kopi Kenangan Mantan (L)', qty: 1, price: 24000, suggested_category: 'makan' },
                { name: 'Croissant Butter', qty: 2, price: 36000, suggested_category: 'makan' },
                { name: 'Air Mineral 600ml', qty: 1, price: 6000, suggested_category: 'makan' }
            ],
            tax_or_service: 6600,
            total_amount: 72600
        };
        showToast('Preview struk demo dimuat untuk pengujian.', 'info', '🧪');
    }

    function addEmptyItem() {
        if (!receipt) return;
        receipt = {
            ...receipt,
            items: [...receipt.items, { name: 'Item Tambahan', qty: 1, price: 0, suggested_category: 'lainnya' }]
        };
    }

    function removeItem(idx) {
        if (!receipt) return;
        receipt = {
            ...receipt,
            items: receipt.items.filter((_, i) => i !== idx)
        };
        recalcTotal();
    }

    function recalcTotal() {
        if (!receipt) return;
        const itemsSum = (receipt.items || []).reduce((s, it) => s + toSafeInt(it.price), 0);
        receipt = {
            ...receipt,
            total_amount: itemsSum + toSafeInt(receipt.tax_or_service)
        };
    }

    async function handleSaveReceipt() {
        if (!receipt) return;
        isSaving = true;
        try {
            const merchant = receipt.merchant_name || 'Belanja Struk';
            const txDate = receipt.date || new Date().toISOString().split('T')[0];

            if (saveMode === 'itemized' && receipt.items?.length > 0) {
                for (const item of receipt.items) {
                    const price = toSafeInt(item.price);
                    if (price <= 0) continue;
                    await addTransaction({
                        desc: `${merchant}: ${item.name}${item.qty > 1 ? ` (x${item.qty})` : ''}`,
                        type: 'expense',
                        amount: price,
                        pocket: selectedPocket,
                        source: selectedPocket,
                        category: item.suggested_category || 'lainnya',
                        date: txDate,
                        tags: ['scan_struk'],
                        silent: true
                    });
                }
                const tax = toSafeInt(receipt.tax_or_service);
                if (tax > 0) {
                    await addTransaction({
                        desc: `${merchant}: Pajak & Layanan`,
                        type: 'expense',
                        amount: tax,
                        pocket: selectedPocket,
                        source: selectedPocket,
                        category: 'tagihan',
                        date: txDate,
                        tags: ['scan_struk'],
                        silent: true
                    });
                }
                showToast(`${receipt.items.length} item struk dari ${merchant} tersimpan!`, 'success', '🧾');
            } else {
                const totalAmt = toSafeInt(receipt.total_amount);
                if (totalAmt <= 0) {
                    showToast('Total nominal struk harus lebih dari Rp 0.', 'warning', '⚠️');
                    isSaving = false;
                    return;
                }
                const itemSummary = (receipt.items || [])
                    .map(it => `${it.qty}x ${it.name} (${formatRp(it.price, false)})`)
                    .join('; ');
                const primaryCat = receipt.items?.[0]?.suggested_category || 'belanja';

                await addTransaction({
                    desc: merchant,
                    type: 'expense',
                    amount: totalAmt,
                    pocket: selectedPocket,
                    source: selectedPocket,
                    category: primaryCat,
                    date: txDate,
                    notes: itemSummary,
                    tags: ['scan_struk']
                });
            }
            handleClose();
        } catch (err) {
            showToast('Gagal menyimpan transaksi struk: ' + (err?.message || 'Error'), 'error', '❌');
        } finally {
            isSaving = false;
        }
    }
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape' && $isScanReceiptModalOpen) handleClose(); }} />

{#if $isScanReceiptModalOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <div
        class="modal-overlay active"
        style="z-index: 99999;"
        on:click={(e) => { if (e.target === e.currentTarget) handleClose(); }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="scan-struk-title"
    >
        <div class="modal-box scan-modal-box" role="document">
            <div class="scan-header">
                <div class="scan-title-group">
                    <span class="scan-ico">📷</span>
                    <div>
                        <h3 id="scan-struk-title">Scan Struk Belanja AI</h3>
                        <p>Otomatis ekstrak item, kategori &amp; total via Gemini 2.5 Flash</p>
                    </div>
                </div>
                <button type="button" class="scan-close" on:click={handleClose} aria-label="Tutup">✕</button>
            </div>

            <!-- UPLOAD / CAMERA CONTROLS -->
            <input bind:this={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden on:change={handleFileSelected} />
            <input bind:this={cameraInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden on:change={handleFileSelected} />

            {#if !receipt}
                <div class="upload-dropzone">
                    {#if previewUrl}
                        <img src={previewUrl} alt="Preview Struk" class="receipt-preview-img" />
                    {/if}

                    {#if isScanning}
                        <div class="scanning-state">
                            <span class="spin-dot">✨</span>
                            <strong>Gemini AI sedang membaca struk...</strong>
                            <span>Mengompresi &amp; mengekstrak daftar belanja</span>
                        </div>
                    {:else}
                        <div class="upload-btns-row">
                            <button type="button" class="scan-action-btn primary" on:click={() => cameraInput?.click()}>
                                📸 Ambil Foto Struk
                            </button>
                            <button type="button" class="scan-action-btn" on:click={() => fileInput?.click()}>
                                🖼️ Pilih dari Galeri
                            </button>
                        </div>
                        <p class="upload-hint">Mendukung JPEG, PNG, WebP • Kompresi otomatis &lt;4MB</p>
                    {/if}
                </div>

                {#if missingApiKeyBanner}
                    <div class="setup-banner">
                        <strong>ℹ️ GEMINI_API_KEY Belum Terpasang</strong>
                        <p>
                            Tambahkan <code>GEMINI_API_KEY</code> di file <code>.env</code> lokal atau Vercel Environment Variables untuk mengaktifkan scan struk AI secara live.
                        </p>
                        <button type="button" class="demo-btn" on:click={loadDemoReceipt}>
                            🧪 Coba Preview Demo Struk
                        </button>
                    </div>
                {:else if errorMsg}
                    <div class="error-banner">
                        <span>⚠️ {errorMsg}</span>
                        <button type="button" class="demo-btn" on:click={loadDemoReceipt}>Coba Demo Struk</button>
                    </div>
                {/if}
            {:else}
                <!-- EXTRACTED RECEIPT REVIEW & EDIT -->
                <div class="receipt-review-form">
                    <div class="two-col">
                        <div>
                            <label for="rc-merchant">Nama Toko / Merchant</label>
                            <input id="rc-merchant" type="text" bind:value={receipt.merchant_name} />
                        </div>
                        <div>
                            <label for="rc-date">Tanggal Struk</label>
                            <input id="rc-date" type="date" bind:value={receipt.date} />
                        </div>
                    </div>

                    <div class="items-header">
                        <strong>Daftar Item ({receipt.items?.length || 0})</strong>
                        <button type="button" class="add-item-mini" on:click={addEmptyItem}>＋ Item</button>
                    </div>

                    <div class="items-scroll">
                        {#each receipt.items as item, idx}
                            <div class="receipt-item-row">
                                <input type="text" bind:value={item.name} placeholder="Nama item" class="it-name" />
                                <input type="number" min="1" bind:value={item.qty} class="it-qty" title="Qty" />
                                <input type="number" min="0" bind:value={item.price} on:input={recalcTotal} class="it-price tabular-nums" title="Subtotal Rp" />
                                <select bind:value={item.suggested_category} class="it-cat">
                                    {#each catOptions as c}
                                        <option value={c}>{CATEGORIES[c]?.icon} {CATEGORIES[c]?.name}</option>
                                    {/each}
                                </select>
                                <button type="button" class="it-del" on:click={() => removeItem(idx)} title="Hapus item">🗑️</button>
                            </div>
                        {/each}
                    </div>

                    <div class="two-col">
                        <div>
                            <label for="rc-tax">Pajak / Service (Rp)</label>
                            <input id="rc-tax" type="number" min="0" bind:value={receipt.tax_or_service} on:input={recalcTotal} />
                        </div>
                        <div>
                            <label for="rc-pocket">Bayar dari Dompet</label>
                            <select id="rc-pocket" bind:value={selectedPocket}>
                                {#each $pocketsList as p}
                                    <option value={p.id}>{p.icon} {p.name}</option>
                                {/each}
                            </select>
                        </div>
                    </div>

                    <div class="save-mode-row">
                        <label class="mode-opt">
                            <input type="radio" bind:group={saveMode} value="grouped" />
                            <span>Simpan sebagai 1 Transaksi (catatan lengkap)</span>
                        </label>
                        <label class="mode-opt">
                            <input type="radio" bind:group={saveMode} value="itemized" />
                            <span>Pisah per Item ({receipt.items?.length || 0} transaksi)</span>
                        </label>
                    </div>

                    <div class="total-bar">
                        <span>Total Struk</span>
                        <strong class="tabular-nums">{formatRp(receipt.total_amount, false)}</strong>
                    </div>

                    <div class="review-actions">
                        <button type="button" class="scan-action-btn" on:click={() => receipt = null}>
                            ↺ Scan Ulang
                        </button>
                        <button type="button" class="scan-action-btn primary" disabled={isSaving} on:click={handleSaveReceipt}>
                            {isSaving ? 'Menyimpan...' : 'Simpan ke Keuangan ✓'}
                        </button>
                    </div>
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    .scan-modal-box {
        max-width: 560px !important;
        width: 100%;
        text-align: left !important;
        max-height: 92vh;
        overflow-y: auto;
        padding: 20px !important;
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .scan-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
    }

    .scan-title-group {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .scan-ico {
        width: 42px;
        height: 42px;
        border-radius: 14px;
        background: var(--primary-light);
        color: var(--primary);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        flex-shrink: 0;
    }

    .scan-title-group h3 {
        margin: 0;
        font-size: 16.5px;
        font-weight: 800;
    }

    .scan-title-group p {
        margin: 2px 0 0;
        font-size: 12px;
        color: var(--text-gray);
    }

    .scan-close {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--text-gray);
        cursor: pointer;
    }

    .upload-dropzone {
        border: 1.5px dashed var(--border-color);
        background: var(--list-bg);
        border-radius: 18px;
        padding: 22px 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        text-align: center;
    }

    .receipt-preview-img {
        max-height: 180px;
        border-radius: 12px;
        object-fit: contain;
    }

    .scanning-state {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 13px;
    }

    .upload-btns-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        justify-content: center;
    }

    .scan-action-btn {
        padding: 10px 16px;
        border-radius: 12px;
        border: 1px solid var(--border-color);
        background: var(--card-bg-solid);
        color: var(--text-dark);
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
    }

    .scan-action-btn.primary {
        background: var(--jago-gradient);
        color: #ffffff;
        border: none;
    }

    .upload-hint {
        margin: 0;
        font-size: 11.5px;
        color: var(--text-muted);
    }

    .setup-banner,
    .error-banner {
        background: var(--warning-light);
        border: 1px solid var(--warning);
        border-radius: 14px;
        padding: 12px 14px;
        font-size: 12.5px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .setup-banner p {
        margin: 0;
        color: var(--text-dark);
    }

    .demo-btn {
        align-self: flex-start;
        padding: 7px 12px;
        border-radius: 10px;
        border: 1px solid var(--primary);
        background: var(--primary-light);
        color: var(--primary);
        font-weight: 800;
        font-size: 12px;
        cursor: pointer;
    }

    .receipt-review-form {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .receipt-review-form label {
        display: block;
        font-size: 11.5px;
        font-weight: 700;
        color: var(--text-gray);
        margin-bottom: 4px;
    }

    .receipt-review-form input,
    .receipt-review-form select {
        width: 100%;
        border-radius: 10px;
    }

    .two-col {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
    }

    @media (min-width: 380px) {
        .two-col {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    .two-col > div {
        min-width: 0;
    }

    .items-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 13px;
    }

    .add-item-mini {
        padding: 4px 10px;
        border-radius: 8px;
        border: 1px solid var(--border-color);
        background: var(--list-bg);
        color: var(--primary);
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
    }

    .items-scroll {
        display: flex;
        flex-direction: column;
        gap: 7px;
        max-height: 210px;
        overflow-y: auto;
    }

    .receipt-item-row {
        display: grid;
        grid-template-columns: 1.6fr 52px 92px 1fr 30px;
        gap: 6px;
        align-items: center;
    }

    @media (max-width: 520px) {
        .receipt-item-row {
            grid-template-columns: 1fr 60px;
        }
    }

    .it-del {
        border: none;
        background: transparent;
        cursor: pointer;
        font-size: 14px;
    }

    .save-mode-row {
        display: flex;
        flex-direction: column;
        gap: 6px;
        background: var(--list-bg);
        padding: 10px 12px;
        border-radius: 12px;
    }

    .mode-opt {
        display: flex !important;
        align-items: center;
        gap: 8px;
        margin: 0 !important;
        font-size: 12px !important;
        color: var(--text-dark) !important;
        cursor: pointer;
    }

    .mode-opt input {
        width: auto !important;
    }

    .total-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 11px 14px;
        border-radius: 14px;
        background: var(--primary-light);
        color: var(--text-dark);
        font-size: 14px;
    }

    .total-bar strong {
        font-size: 18px;
        color: var(--primary);
    }

    .review-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
    }
</style>
