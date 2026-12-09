<script>
    import { activeTab } from './lib/stores/uiStore.js';
    import { isLoggedIn, activeUser } from './lib/stores/authStore.js';
    import { fetchLiveGoldPrice, syncTransactionsFromSheet, isSyncingSheet, transactions } from './lib/stores/financeStore.js';

    // Components
    import LoginScreen from './lib/components/LoginScreen.svelte';
    import Sidebar from './lib/components/Sidebar.svelte';
    import Navbar from './lib/components/Navbar.svelte';
    import HeroBalanceCard from './lib/components/HeroBalanceCard.svelte';
    import BillReminderWidget from './lib/components/BillReminderWidget.svelte';
    import PocketsGrid from './lib/components/PocketsGrid.svelte';
    import TransactionHistory from './lib/components/TransactionHistory.svelte';
    import BudgetView from './lib/components/BudgetView.svelte';
    import LaporanHubView from './lib/components/LaporanHubView.svelte';
    import UsersSettingsView from './lib/components/UsersSettingsView.svelte';
    import MobileBottomBar from './lib/components/MobileBottomBar.svelte';

    // Modals
    import ToastContainer from './lib/modals/ToastContainer.svelte';
    import TransactionModal from './lib/modals/TransactionModal.svelte';
    import PocketTransferModal from './lib/modals/PocketTransferModal.svelte';
    import AddPocketModal from './lib/modals/AddPocketModal.svelte';
    import ReconcilePocketModal from './lib/modals/ReconcilePocketModal.svelte';
    import ScanReceiptModal from './lib/modals/ScanReceiptModal.svelte';
    import CsvImportModal from './lib/modals/CsvImportModal.svelte';
    import GoalsModal from './lib/modals/GoalsModal.svelte';
    import RecurringModal from './lib/modals/RecurringModal.svelte';
    import EditTransactionModal from './lib/modals/EditTransactionModal.svelte';
    import GooglePickerModal from './lib/modals/GooglePickerModal.svelte';
    import AppsScriptModal from './lib/modals/AppsScriptModal.svelte';
    import ManageUsersModal from './lib/modals/ManageUsersModal.svelte';
    import ConfirmModal from './lib/modals/ConfirmModal.svelte';

    // Automation Hooks
    import { useRecurringChecker } from './lib/hooks/useRecurringChecker.js';

    let syncedForUserKey = null;

    $: if ($isLoggedIn) {
        const userKey = $activeUser?.id || 'default';
        if (syncedForUserKey !== userKey) {
            syncedForUserKey = userKey;
            fetchLiveGoldPrice();
            syncTransactionsFromSheet().then(() => {
                useRecurringChecker();
            });
        }
    } else {
        syncedForUserKey = null;
    }
</script>

<!-- FLOATING TOASTS -->
<ToastContainer />

<!-- ALWAYS AVAILABLE CONFIRM MODAL & GOOGLE MODAL -->
<ConfirmModal />
<GooglePickerModal />

{#if !$isLoggedIn}
    <LoginScreen />
{:else}
    <!-- DASHBOARD MODALS -->
    <TransactionModal />
    <PocketTransferModal />
    <AddPocketModal />
    <ReconcilePocketModal />
    <ScanReceiptModal />
    <CsvImportModal />
    <GoalsModal />
    <RecurringModal />
    <EditTransactionModal />
    <AppsScriptModal />
    <ManageUsersModal />

    <div id="app-container" class="ark-shell" data-active-tab={$activeTab}>
        <Sidebar />

        <div class="ark-content-wrap">
            <Navbar />

            <main class="ark-main-inner">
                {#if $isSyncingSheet}
                    <div class="cloud-sync-banner" role="status" aria-live="polite">
                        <span class="cloud-sync-spinner" aria-hidden="true"></span>
                        <span>Menyinkronkan data dengan Google Spreadsheet...</span>
                    </div>
                {/if}

                {#if $isSyncingSheet && $transactions.length === 0}
                    <div class="budggt-card cloud-loading-card">
                        <div class="cloud-sync-spinner large" aria-hidden="true"></div>
                        <h3>Memuat Data dari Google Spreadsheet</h3>
                        <p>Mengambil transaksi, dompet, budget, dan jadwal tagihan terbaru...</p>
                    </div>
                {:else if $activeTab === 'home'}
                    <HeroBalanceCard />
                    <BillReminderWidget />
                    <TransactionHistory compactFeed={true} />
                {:else if $activeTab === 'pockets'}
                    <PocketsGrid compactMode={false} />
                    <BillReminderWidget />
                {:else if $activeTab === 'budget'}
                    <BudgetView />
                {:else if $activeTab === 'report' || $activeTab === 'analytics'}
                    <LaporanHubView />
                {:else if $activeTab === 'users'}
                    <UsersSettingsView />
                {/if}
            </main>
        </div>

        <MobileBottomBar />
    </div>
{/if}

<style>
    .cloud-sync-banner {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 8px 14px;
        margin-bottom: 12px;
        border-radius: 12px;
        background: var(--primary-light);
        border: 1px solid var(--glass-border);
        color: var(--primary);
        font-size: 12.5px;
        font-weight: 700;
    }

    .cloud-loading-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 48px 20px;
        gap: 10px;
    }

    .cloud-loading-card h3 {
        margin: 6px 0 0;
        font-size: 16px;
        font-weight: 800;
        color: var(--text-dark);
    }

    .cloud-loading-card p {
        margin: 0;
        font-size: 13px;
        color: var(--text-gray);
    }

    .cloud-sync-spinner {
        width: 15px;
        height: 15px;
        border: 2.5px solid var(--primary-light);
        border-top-color: var(--primary);
        border-radius: 50%;
        animation: cloudSpin 0.8s linear infinite;
        flex-shrink: 0;
    }

    .cloud-sync-spinner.large {
        width: 34px;
        height: 34px;
        border-width: 3.5px;
    }

    @keyframes cloudSpin {
        to { transform: rotate(360deg); }
    }
</style>
