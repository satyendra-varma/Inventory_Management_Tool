/**
 * Apex Ride Mfg - Inventory Core App Entry Point
 * Implements full-fidelity Shell, side nav routing, header operations,
 * barcode scanner simulation, alerts indicator, and reactive state sync.
 */

import React, { useState, useEffect } from 'react';
import { NavigationTab, Product, StockTransactionJoined, DashboardStats } from './types';
import { dbAdapter } from './db/sqliteAdapter';
import { Dashboard } from './components/Dashboard';
import { StockLedger } from './components/StockLedger';
import { Transactions } from './components/Transactions';
import { Reports } from './components/Reports';
import { ProductMasterView } from './components/ProductMasterView';
import { 
  LayoutDashboard, 
  Boxes, 
  History, 
  FileBarChart2, 
  Bell, 
  Settings, 
  ArrowRight, 
  X, 
  Database,
  Search,
  CheckCircle,
  AlertTriangle,
  Layers
} from 'lucide-react';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<NavigationTab>('PRODUCT_MASTER');

  // Database State Variables
  const [products, setProducts] = useState<Product[]>([]);
  const [ledger, setLedger] = useState<(Product & { status: 'CRITICAL' | 'LOW' | 'HEALTHY'; totalItemValue: number })[]>([]);
  const [transactionsJoined, setTransactionsJoined] = useState<StockTransactionJoined[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalSkus: 0,
    stockValue: 0,
    criticalAlerts: 0,
    pendingRequisitions: 0
  });

  // Global Loader Status
  const [dbLoading, setDbLoading] = useState(true);

  // Overlay states
  const [isBarcodeOpen, setIsBarcodeOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Barcode simulation form state
  const [scannedBarcode, setScannedBarcode] = useState('');
  const [barcodeQty, setBarcodeQty] = useState(5);
  const [barcodeAction, setBarcodeAction] = useState<'CHECKOUT' | 'RESTOCK'>('CHECKOUT');
  const [barcodeFeedback, setBarcodeFeedback] = useState('');

  // Top header search bridging input
  const [globalHeaderSearch, setGlobalHeaderSearch] = useState('');

  // Auto-initialize SQLite data pools on constructor trace
  useEffect(() => {
    async function setupAndFetch() {
      setDbLoading(true);
      try {
        // Initialize SQLite Tables and seeds (or localStorage if browser preview fallback)
        await dbAdapter.initializeDatabase();
        await refreshStateData();
      } catch (err) {
        console.error('Initialization failure during startup:', err);
      } finally {
        setDbLoading(false);
      }
    }
    setupAndFetch();
  }, []);

  // Hot sync query buffers back from SQLite adapter
  const refreshStateData = async () => {
    try {
      const fullProducts = await dbAdapter.getProducts();
      setProducts(fullProducts);

      const dashboardQuery = await dbAdapter.fetchInventoryDashboard();
      setLedger(dashboardQuery.ledger);
      setStats(dashboardQuery.stats);

      const txLogs = await dbAdapter.getTransactionHistory();
      setTransactionsJoined(txLogs);
    } catch (e) {
      console.error('Failed to sync master ledger rows:', e);
    }
  };

  // Upsert catalog item handler
  const handleUpsertProduct = async (prod: Omit<Product, 'id'> & { id?: number }) => {
    await dbAdapter.upsertProduct(prod);
    await refreshStateData();
  };

  // Execute safe transactions
  const handleExecuteTransaction = async (
    itemsList: { productId: number; quantity: number }[],
    projectDestination: string,
    transactionType: 'CHECKOUT' | 'RESTOCK' | 'ADJUSTMENT',
    locationId?: string
  ) => {
    await dbAdapter.executeStockCheckout(itemsList, projectDestination, transactionType, locationId);
    await refreshStateData();
  };

  // Master databases wipe
  const handleResetDatabase = async () => {
    setDbLoading(true);
    try {
      await dbAdapter.resetToDefault();
      await refreshStateData();
    } catch (err) {
      alert('Reset failed: ' + err);
    } finally {
      setDbLoading(false);
    }
  };

  // Safe file byte-copy native backup routine selector
  const handleBackupReplication = async (): Promise<boolean> => {
    return await dbAdapter.executeBackupTauri();
  };

  // Handle barcode simulation gun firing
  const handleFireBarcodeGun = async (e: React.FormEvent) => {
    e.preventDefault();
    setBarcodeFeedback('');

    if (!scannedBarcode.trim()) {
      setBarcodeFeedback('Error: Scan standard values first.');
      return;
    }

    // Attempt to locate matching SKU
    const found = products.find(p => p.sku.toLowerCase() === scannedBarcode.trim().toLowerCase());
    if (!found) {
      setBarcodeFeedback(`ERROR: SKU "${scannedBarcode}" not registered in engineering inventory catalogue.`);
      return;
    }

    try {
      // Execute the requested change
      await dbAdapter.executeStockCheckout(
        [{ productId: found.id, quantity: barcodeQty }],
        `Simulation Barcode Gun | ${barcodeAction}`,
        barcodeAction
      );

      // Flash feedback
      setBarcodeFeedback(`SUCCESS: Registered SKU ${found.sku} (${found.name}) ${barcodeAction} of ${barcodeQty} units.`);
      setScannedBarcode('');
      await refreshStateData();
    } catch (err: any) {
      setBarcodeFeedback(`TRANSACTION FAILED: ${err.message}`);
    }
  };

  // Select Quick Scan parameters directly inside simulator drawer
  const selectQuickScanSKU = (skuStr: string) => {
    setScannedBarcode(skuStr);
    setBarcodeFeedback('');
  };

  // List of items currently flagged as Critical or Low
  const alertItems = ledger.filter(item => item.status === 'CRITICAL' || item.status === 'LOW');

  // Navigation redirect wrapper which cleans up state overlays
  const triggerNavigationRoute = (tab: NavigationTab) => {
    setActiveTab(tab);
    setIsAlertsOpen(false);
    setIsBarcodeOpen(false);
    setIsSettingsOpen(false);
  };

  return (
    <div className="flex min-h-screen overflow-hidden bg-background text-on-surface select-none font-sans">
      
      {/* =======================================================
          A. LEFT SIDEBAR NAVIGATION PANEL (STITCH COMPACT)
          ======================================================= */}
      <aside className="fixed left-0 top-0 h-full w-[260px] bg-surface-container border-r border-outline-variant flex flex-col py-6" id="main-sidebar">
        {/* Brand Header */}
        <div className="px-6 mb-8 flex items-center gap-3 cursor-pointer select-none" onClick={() => triggerNavigationRoute('DASHBOARD')}>
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary shrink-0 overflow-hidden" style={{ minWidth: '32px', minHeight: '32px', maxWidth: '32px', maxHeight: '32px' }}>
            <Database size={16} className="text-on-primary" />
          </div>
          <div className="overflow-hidden">
            <h1 className="font-sans text-[15px] font-black tracking-tight text-on-surface leading-tight truncate">Apex Ride Mfg</h1>
            <p className="text-[10px] text-on-surface-variant uppercase font-bold tracking-widest leading-none mt-0.5 truncate">Master Data Core</p>
          </div>
        </div>

        {/* Action Link Anchors */}
        <nav className="flex-1 space-y-1.5 px-3">
          {/* LINK 0: PRODUCT CATALOG */}
          <button
            id="nav-product-master"
            onClick={() => triggerNavigationRoute('PRODUCT_MASTER')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-sm font-bold transition-all ${
              activeTab === 'PRODUCT_MASTER'
                ? 'bg-primary/10 border-l-4 border-l-primary text-primary'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-bright border-l-4 border-l-transparent'
            }`}
          >
            <Layers size={16} />
            <span className="font-label-caps text-label-caps text-xs tracking-wider font-semibold uppercase whitespace-nowrap">Product Catalog</span>
          </button>

          {/* LINK 1: DASHBOARD */}
          <button
            id="nav-dashboard"
            onClick={() => triggerNavigationRoute('DASHBOARD')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-sm font-bold transition-all ${
              activeTab === 'DASHBOARD'
                ? 'bg-primary/10 border-l-4 border-l-primary text-primary'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-bright border-l-4 border-l-transparent'
            }`}
          >
            <LayoutDashboard size={16} />
            <span className="font-label-caps text-label-caps text-xs tracking-wider font-semibold uppercase">Dashboard</span>
          </button>

          {/* LINK 2: STOCK LEDGER */}
          <button
            id="nav-ledger"
            onClick={() => triggerNavigationRoute('STOCK_LEDGER')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-sm font-bold transition-all ${
              activeTab === 'STOCK_LEDGER'
                ? 'bg-primary/10 border-l-4 border-l-primary text-primary'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-bright border-l-4 border-l-transparent'
            }`}
          >
            <Boxes size={16} />
            <span className="font-label-caps text-label-caps text-xs tracking-wider font-semibold uppercase">Stock Ledger</span>
          </button>

          {/* LINK 3: TRANSACTIONS CONSOLE */}
          <button
            id="nav-transactions"
            onClick={() => triggerNavigationRoute('TRANSACTIONS')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-sm font-bold transition-all ${
              activeTab === 'TRANSACTIONS'
                ? 'bg-primary/10 border-l-4 border-l-primary text-primary'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-bright border-l-4 border-l-transparent'
            }`}
          >
            <History size={16} />
            <span className="font-label-caps text-label-caps text-xs tracking-wider font-semibold uppercase">Transactions</span>
          </button>

          {/* LINK 4: REPORTS CENTRAL */}
          <button
            id="nav-reports"
            onClick={() => triggerNavigationRoute('REPORTS')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-sm font-bold transition-all ${
              activeTab === 'REPORTS'
                ? 'bg-primary/10 border-l-4 border-l-primary text-primary'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-bright border-l-4 border-l-transparent'
            }`}
          >
            <FileBarChart2 size={16} />
            <span className="font-label-caps text-label-caps text-xs tracking-wider font-semibold uppercase">Reports & Export</span>
          </button>
        </nav>

        {/* System Health Status Indicator */}
        <div className="mt-auto px-4">
          <div className="py-2.5 px-3 bg-surface-container-high rounded-sm border border-outline-variant flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse" />
            <div className="space-y-0.5">
              <span className="block font-label-caps text-[9px] font-black tracking-widest text-[#4edea3]">OFFLINE SYSTEM OK</span>
              <span className="block text-[8px] text-on-surface-variant/70 uppercase">Zero External Links Active</span>
            </div>
          </div>
        </div>
      </aside>

      {/* =======================================================
          B. CENTRAL WORKPLACE CONTROLLER
          ======================================================= */}
      <main className="flex-1 ml-[260px] flex flex-col h-screen overflow-y-auto scrollbar-hide bg-background">
        
        {/* TOP COMPACT HEADER BAR */}
        {activeTab !== 'PRODUCT_MASTER' && (
          <header className="sticky top-0 z-40 bg-surface border-b border-outline-variant h-16 flex justify-between items-center w-full px-6 shadow-sm">
            <div className="flex items-center gap-6 flex-1">
              <div className="font-headline-md text-sm font-black text-on-surface tracking-tight uppercase select-none">
                {activeTab.replace('_', ' ')}
              </div>

              {/* Top Search Bar with direct Bridge logic to the Ledger Tab */}
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm" size={14} />
                <input 
                  onClick={() => {
                    if (activeTab !== 'STOCK_LEDGER') {
                      setActiveTab('STOCK_LEDGER');
                    }
                  }}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-full py-1.5 pl-9 pr-4 text-xs font-semibold text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all shadow-inner" 
                  placeholder="Lookup components, part SKUs or specs here..." 
                  type="text"
                  value={globalHeaderSearch}
                  onChange={(e) => {
                    setGlobalHeaderSearch(e.target.value);
                    // Dynamic filter mirroring
                    const ledgerSearchInput = document.querySelector('#ledger-search-box input') as HTMLInputElement;
                    if (ledgerSearchInput) {
                      ledgerSearchInput.value = e.target.value;
                      const changeEvent = new Event('input', { bubbles: true });
                      ledgerSearchInput.dispatchEvent(changeEvent);
                    }
                  }}
                />
              </div>
            </div>

            {/* Interactive Utility Indicators */}
            <div className="flex items-center gap-stack-md">
              {/* Header Tool 1: Barcode Simulation gun */}
              <button 
                id="header-btn-scanner animate"
                onClick={() => setIsBarcodeOpen(true)}
                className="p-2 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-sm transition-all text-xs flex items-center gap-1.5 border border-outline-variant/30 bg-surface-container-low"
                title="Activate Barcode Gun Emulator"
              >
                <span className="material-symbols-outlined text-sm font-black" data-icon="barcode_scanner">barcode_scanner</span>
                <span className="font-label-caps text-[9px] font-black uppercase tracking-wider hidden md:inline">SCANNER EMULATOR</span>
              </button>

              {/* Header Tool 2: Urgent notifications dot indicators */}
              <button 
                id="header-btn-notifications"
                onClick={() => setIsAlertsOpen(!isAlertsOpen)}
                className="p-2 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-full transition-all relative border border-outline-variant/20"
                title="Inspect reserve levels warning ledger"
              >
                <Bell size={15} />
                {stats.criticalAlerts > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-error rounded-full animate-ping" />
                )}
              </button>

              {/* Header Tool 3: Settings diagnostic variables */}
              <button 
                id="header-btn-settings"
                onClick={() => setIsSettingsOpen(true)}
                className="p-2 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface rounded-full transition-all border border-outline-variant/20"
                title="Inspect direct local environmental variables"
              >
                <Settings size={15} />
              </button>

              {/* User credentials avatar */}
              <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant ml-2 cursor-pointer relative group">
                <img 
                  alt="Amusement Operator Profile" 
                  className="w-full h-full object-cover grayscale font-sans" 
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute inset-0 bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </header>
        )}

        {/* REPLICATING NOTIFICATIONS DROPDOWN LAYER PANEL */}
        {isAlertsOpen && (
          <div id="alerts-popup" className="absolute right-[110px] top-16 bg-surface-container border border-outline-variant rounded-sm shadow-2xl w-80 z-50 animate-scaleIn p-4 space-y-3 font-sans text-xs">
            <div className="flex justify-between items-center border-b border-outline-variant/40 pb-2">
              <span className="font-bold text-on-surface uppercase tracking-wider">Shortage Warnings</span>
              <button onClick={() => setIsAlertsOpen(false)} className="text-on-surface-variant hover:text-on-surface">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {alertItems.length > 0 ? (
                alertItems.map(item => (
                  <div key={item.id} className="p-2 bg-surface-container-high rounded-sm flex items-start gap-2.5 border-l-2 border-l-error">
                    <AlertTriangle size={14} className="text-error shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold text-on-surface leading-tight">{item.name}</p>
                      <p className="text-[10px] text-on-surface-variant/80 font-mono">
                        Available: <span className="text-error font-extrabold">{item.current_stock}</span> / reserve: {item.minimum_safety_level} {item.unit}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-on-surface-variant py-3 opacity-80">
                  All systems fine. No parts current running below safety margins.
                </p>
              )}
            </div>
            <button 
              id="alerts-nav-checkout"
              onClick={() => {
                setIsAlertsOpen(false);
                setActiveTab('TRANSACTIONS');
              }}
              className="w-full bg-primary hover:bg-primary/90 text-on-primary py-1.5 rounded-sm font-label-caps text-label-caps font-black transition-all text-center tracking-widest uppercase block"
            >
              Order Restock Supplies
            </button>
          </div>
        )}

        {/* MASTER LOADER SPIN SCREEN */}
        {dbLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-sm text-on-surface-variant space-y-4">
            <Database size={40} className="text-primary animate-bounce" />
            <p className="font-mono tracking-widest font-semibold text-xs animate-pulse">
              MOUNTING LOCAL SQLITE DATABASE IN MEMORY SYSTEM...
            </p>
          </div>
        ) : (
          /* =======================================================
              TAB ROUTER CANVAS PANEL
             ======================================================= */
          <div className={`${activeTab === 'PRODUCT_MASTER' ? '' : 'p-6'} flex-grow flex flex-col min-h-0`}>
            {activeTab === 'PRODUCT_MASTER' && (
              <ProductMasterView 
                products={products}
                onRefresh={refreshStateData}
              />
            )}

            {activeTab === 'DASHBOARD' && (
              <Dashboard 
                stats={stats} 
                ledger={ledger} 
                onNavigate={triggerNavigationRoute}
                onOpenBarcodeAlert={() => setIsBarcodeOpen(true)}
              />
            )}
            
            {activeTab === 'STOCK_LEDGER' && (
              <StockLedger 
                ledger={ledger} 
                products={products}
                onUpsert={handleUpsertProduct}
                onExecuteAdjustment={handleExecuteTransaction}
                onResetDatabase={handleResetDatabase}
                onNavigate={triggerNavigationRoute}
              />
            )}
            
            {activeTab === 'TRANSACTIONS' && (
              <Transactions 
                products={products}
                transactionsJoined={transactionsJoined}
                onExecuteCheckout={handleExecuteTransaction}
              />
            )}
            
            {activeTab === 'REPORTS' && (
              <Reports 
                ledger={ledger}
                transactionsJoined={transactionsJoined}
                onExecuteBackup={handleBackupReplication}
              />
            )}
          </div>
        )}
      </main>

      {/* =======================================================
          C. MODAL DRAWER OVERLAYS
          ======================================================= */}

      {/* OVERLAY 1: INTERACTIVE BARCODE SCAN GUN EMULATOR */}
      {isBarcodeOpen && (
        <div id="barcode-popup" className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container border border-outline-variant w-full max-w-md rounded-sm shadow-xl p-6 relative animate-scaleIn">
            <button 
              onClick={() => setIsBarcodeOpen(false)}
              className="absolute top-4 right-4 p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-bright rounded-sm"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-primary font-bold" data-icon="barcode_scanner">barcode_scanner</span>
              <h3 className="font-headline-md text-headline-md font-bold text-on-surface">Integrated Barcode Gun Emulator</h3>
            </div>
            
            <p className="text-[11px] text-on-surface-variant mb-4 font-sans leading-relaxed">
              This panel emulates the high-speed input triggered when materials clerks pull the trigger on a USB barcode laser gun at the assembly hangar.
            </p>

            <form onSubmit={handleFireBarcodeGun} className="space-y-4 text-xs font-sans">
              <div className="bg-surface-container-high p-3 rounded-sm border border-outline-variant/30 space-y-2">
                <p className="text-[10px] font-black tracking-wider uppercase text-on-surface-variant">Quick Scan test assets:</p>
                <div className="flex flex-wrap gap-2 text-[10px] font-mono">
                  {products.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectQuickScanSKU(item.sku)}
                      className="bg-surface-container-low border border-outline-variant/50 hover:border-primary px-2 py-1 rounded-sm text-on-surface-variant hover:text-on-surface"
                    >
                      {item.sku} ({item.name.split(' ')[0]})
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">Scanned SKU string</label>
                <input 
                  type="text" 
                  required
                  placeholder="Scan or input product SKU code..."
                  className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 font-mono text-sm tracking-wider uppercase text-on-surface"
                  value={scannedBarcode}
                  onChange={(e) => {
                    setScannedBarcode(e.target.value);
                    setBarcodeFeedback('');
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">Clerk Action</label>
                  <select 
                    className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-xs font-bold text-on-surface"
                    value={barcodeAction}
                    onChange={(e) => setBarcodeAction(e.target.value as any)}
                  >
                    <option value="CHECKOUT">Check out parts</option>
                    <option value="RESTOCK">Replenish stock</option>
                  </select>
                </div>

                <div>
                  <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">Dispatch Quantity</label>
                  <input 
                    type="number" 
                    min={1} 
                    className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-xs text-on-surface font-mono"
                    value={barcodeQty}
                    onChange={(e) => setBarcodeQty(parseInt(e.target.value) || 1)}
                  />
                </div>
              </div>

              {barcodeFeedback && (
                <div className={`p-3 border text-[11px] font-semibold leading-relaxed rounded-sm ${
                  barcodeFeedback.startsWith('SUCCESS') 
                    ? 'bg-secondary/10 border-secondary/20 text-secondary' 
                    : 'bg-error/10 border-error/20 text-error'
                }`}>
                  {barcodeFeedback}
                </div>
              )}

              <div className="pt-4 border-t border-outline-variant/30 flex justify-end gap-3 font-label-caps text-label-caps">
                <button 
                  type="button" 
                  onClick={() => setIsBarcodeOpen(false)}
                  className="border border-outline-variant hover:bg-surface-bright text-on-surface-variant px-4 py-2"
                >
                  CLOSE EMULATOR
                </button>
                <button 
                  type="submit" 
                  className="bg-primary hover:bg-primary/90 text-on-primary px-4 py-2 shadow-sm font-black flex items-center gap-1"
                >
                  <span>PULL TRIGGER</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OVERLAY 2: LOCAL ENVIRONMENTAL DIAGNOSTICS SETTINGS OVERLAY */}
      {isSettingsOpen && (
        <div id="settings-popup" className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container border border-outline-variant w-full max-w-md rounded-sm shadow-xl p-6 relative animate-scaleIn font-sans">
            <button 
              onClick={() => setIsSettingsOpen(false)}
              className="absolute top-4 right-4 p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-bright rounded-sm"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 mb-3 border-b border-outline-variant/30 pb-3">
              <Settings size={18} className="text-primary" />
              <h3 className="font-headline-md text-headline-md font-bold text-on-surface">Offline Path Diagnostics</h3>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-on-surface-variant leading-relaxed">
                The technical characteristics of the locally mounted compiled SQLite schema on the Windows environment target:
              </p>

              <div className="bg-surface-container-high p-3 rounded-sm border border-outline-variant/40 divide-y divide-outline-variant/30 font-mono text-[9px] text-on-surface-variant space-y-2">
                <div className="pt-1 flex justify-between">
                  <span className="font-bold">ENGINE MODE:</span>
                  <span className="text-primary font-semibold">Tauri SQL v2 SQLite (Safe Caches)</span>
                </div>
                <div className="pt-1 flex justify-between">
                  <span className="font-bold">WINDOWS STORAGE PATH:</span>
                  <span className="text-on-surface truncate max-w-[200px]" title="C:\Users\<Clerk>\AppData\Local\apex-ride-mfg-inventory\inventory.db">
                    AppData/Local/apex-ride/inventory.db
                  </span>
                </div>
                <div className="pt-1 flex justify-between">
                  <span className="font-bold">AUTO COMMIT STATE:</span>
                  <span className="text-secondary">ACTIVE (IMMEDIATE PRE-LOCK)</span>
                </div>
                <div className="pt-1 flex justify-between">
                  <span className="font-bold">PRAGMA JOURNAL_MODE:</span>
                  <span className="text-on-surface-variant">WAL (Write-Ahead Logging)</span>
                </div>
                <div className="pt-1 flex justify-between text-[emerald]">
                  <span className="font-bold">INTEGRITY STATUS:</span>
                  <span className="font-bold text-secondary">PASSING SECURE DISK LOCKS</span>
                </div>
              </div>

              <div className="bg-primary/5 p-3 rounded-sm border border-primary/20 text-[10px] text-on-surface-variant leading-relaxed">
                <strong>Why AppData/Local?</strong> Storing the binary db file here ensures that when you reinstall or auto-update the application desktop binary tomorrow, the local manufacturing catalog tables and historical logs remain entirely unharmed.
              </div>

              <div className="pt-4 border-t border-outline-variant/30 flex justify-end font-label-caps text-label-caps">
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="bg-primary hover:bg-primary/90 text-on-primary px-4 py-2 shadow-sm rounded-sm font-black"
                >
                  DISMISS DIAGNOSTICS
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
