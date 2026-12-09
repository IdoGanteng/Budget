<script>
    import { activeTab } from './lib/stores/uiStore.js';
    import { isLoggedIn } from './lib/stores/authStore.js';
    import { fetchLiveGoldPrice, syncTransactionsFromSheet } from './lib/stores/financeStore.js';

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
    import OfflineQueueDrawer from './lib/modals/OfflineQueueDrawer.svelte';

    // Automation Hooks
    import { useRecurringChecker } from './lib/hooks/useRecurringChecker.js';

    $: if ($isLoggedIn) {
        fetchLiveGoldPrice();
        syncTransactionsFromSheet();
        useRecurringChecker();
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
    <OfflineQueueDrawer />

    <div id="app-container" class="ark-shell" data-active-tab={$activeTab}>
        <Sidebar />

        <div class="ark-content-wrap">
            <Navbar />

            <main class="ark-main-inner">
                {#if $activeTab === 'home'}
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
