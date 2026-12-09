<script>
    import { isAppsScriptModalOpen, showToast } from '../stores/uiStore.js';

    const scriptCode = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var action = data.action;
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    // Inisialisasi Header bila masih kosong (10 Kolom dengan Kantong)
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["ID", "Tanggal", "Keterangan", "Nominal", "Tipe", "Sumber", "Kantong", "Kategori", "User ID", "User Name"]);
    }
    
    if (action === "ping") {
      return ContentService.createTextOutput(JSON.stringify({ status: "success", message: "Terkoneksi!" })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (action === "sync") {
      var rows = sheet.getDataRange().getValues();
      var result = [];
      for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        if (r[0] && r[1]) {
          var hasPocket = r.length >= 10;
          result.push({
            id: String(r[0]),
            date: String(r[1]),
            desc: String(r[2]),
            amount: Number(r[3]),
            type: String(r[4]),
            source: String(r[5] || 'cash'),
            pocket: hasPocket ? String(r[6] || r[5] || 'cash') : String(r[5] || 'cash'),
            category: hasPocket ? String(r[7] || 'makan') : String(r[6] || 'makan'),
            userId: hasPocket ? String(r[8] || '') : String(r[7] || ''),
            userName: hasPocket ? String(r[9] || '') : String(r[8] || '')
          });
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ status: "success", data: result })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (action === "add") {
      sheet.appendRow([
        String(data.id || ''),
        String(data.date || ''),
        String(data.desc || ''),
        Number(data.amount) || 0,
        String(data.type || 'expense'),
        String(data.source || data.pocket || 'cash'),
        String(data.pocket || data.source || 'cash'),
        String(data.category || 'makan'),
        String(data.userId || ''),
        String(data.userName || '')
      ]);
      return ContentService.createTextOutput(JSON.stringify({ status: "success" })).setMimeType(ContentService.MimeType.JSON);
    }
    
    if (action === "delete") {
      var rows = sheet.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(data.id)) {
          sheet.deleteRow(i + 1);
          break;
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ status: "success" })).setMimeType(ContentService.MimeType.JSON);
    }
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}`;

    function copyCode() {
        navigator.clipboard.writeText(scriptCode).then(() => {
            showToast('Kode Google Apps Script berhasil disalin ke clipboard!', 'success', '📋');
        });
    }

    function handleBackdropClick(e) {
        if (e.target === e.currentTarget) {
            isAppsScriptModalOpen.set(false);
        }
    }
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape' && $isAppsScriptModalOpen) isAppsScriptModalOpen.set(false); }} />

{#if $isAppsScriptModalOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <div
        class="modal-overlay active"
        on:click={handleBackdropClick}
        role="dialog"
        aria-modal="true"
        aria-labelledby="apps-script-title"
    >
        <div class="modal-box" style="text-align: left; max-width: 460px;" role="document">
            <div style="font-size:32px; margin-bottom:8px;">📜</div>
            <h3 id="apps-script-title">Kode Google Apps Script</h3>
            <p style="font-size:12.5px; color:var(--text-gray); margin-bottom:12px;">
                Salin kode di bawah ke menu <b>Extensions &gt; Apps Script</b> di Google Sheets Anda, lalu Deploy sebagai Web App (Who has access: <b>Anyone</b>).
            </p>
            <div style="position:relative; text-align:left;">
                <textarea
                    readonly
                    style="width:100%; height:200px; font-family:monospace; font-size:11px; padding:10px; background:var(--input-bg); border:1px solid var(--border-color); border-radius:12px; resize:none;"
                >{scriptCode}</textarea>
                <button
                    type="button"
                    on:click={copyCode}
                    class="btn-primary"
                    style="margin-top:8px; width:100%; border-radius:12px; padding:10px; font-size:13px;"
                >
                    📋 Salin Semua Kode
                </button>
            </div>
            <button
                type="button"
                on:click={() => isAppsScriptModalOpen.set(false)}
                class="btn-secondary"
                style="margin-top:10px; width:100%; border-radius:12px; padding:10px; font-size:12px;"
            >
                Tutup
            </button>
        </div>
    </div>
{/if}
