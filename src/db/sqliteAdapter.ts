/**
 * SQL Database Adapter & Initialization (SQLite / Tauri / Local Fallback)
 * Handles raw schema definitions, seed data execution, SQL transactions,
 * and dual mode (Tauri-SQL plugin vs web browser simulator).
 */

import { Product, StockTransaction, TransactionItem, StockTransactionJoined, TransactionType, StockLocation, StockLedgerEntry } from '../types';

// ==========================================
// 1. RAW SQL SCHEMAS & SEED DATA (SQLite)
// ==========================================

export const SQL_DDL_SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  specification TEXT NOT NULL,
  current_stock REAL NOT NULL,
  unit TEXT NOT NULL,
  minimum_safety_level REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS stock_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_type TEXT NOT NULL,
  project_destination TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transaction_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity REAL NOT NULL,
  FOREIGN KEY(transaction_id) REFERENCES stock_transactions(id) ON DELETE CASCADE,
  FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
);
`;

export const SQL_SEED_DATA = `
INSERT OR IGNORE INTO products (id, sku, category, name, specification, current_stock, unit, minimum_safety_level) VALUES
(1, '#SKU-882', 'Structural', 'Grade 8 Bolts', '1/2\"-13 x 2.5\"', 45.0, 'pcs', 200.0),
(2, '#SKU-414', 'Alloys', 'Solid Steel Rods', '2\" Diameter', 12.0, 'length', 10.0),
(3, '#SKU-ACT-10', 'Hydraulics', 'Hydraulic Actuator', '10-inch stroke', 4.0, 'unit', 2.0),
(4, '#SKU-WHL-12', 'Assemblies', 'Polyurethane Wheel', '12\" OD', 32.0, 'unit', 16.0);
`;

// ==========================================
// DUAL MODE DETECTION & TAURI IMPORT
// ==========================================

class SQLiteDatabaseAdapter {
  private useTauri: boolean;
  private tauriDb: any | null = null;

  // Local storage state keys for simulated browser preview
  private storageKeyProducts = 'apex_mfg_products';
  private storageKeyTransactions = 'apex_mfg_transactions';
  private storageKeyTxItems = 'apex_mfg_tx_items';
  private storageKeyLocations = 'apex_mfg_locations';
  private storageKeyLedgerEntries = 'apex_mfg_ledger_entries';

  constructor() {
    // Detect if running inside Tauri context
    this.useTauri = typeof window !== 'undefined' && (window as any).__TAURI__ !== undefined;
    if (!this.useTauri) {
      console.log('Apex Inventory Core: Tauri context not found. Operating in Simulated Offline LocalStorage mode.');
      this.initBrowserMock();
    }
  }

  /**
   * Initializes SQLite Database on app boot.
   * Compiles tables and populates seed components automatically.
   */
  async initializeDatabase(): Promise<void> {
    if (this.useTauri) {
      try {
        // Dynamically import Tauri SQL plugin to avoid errors in pure web builds
        // @ts-ignore
        const Database = (await import('@tauri-apps/plugin-sql')).default;
        
        // Connect to sqlite database. Tauri handles locating this safe file path inside standard local application data
        this.tauriDb = await Database.load('sqlite:inventory.db');
        
        // Execute DDL Table Initializations
        await this.tauriDb.execute(SQL_DDL_SCHEMA);
        
        // Seed initial mock items if products table is currently empty
        const countResult: any[] = await this.tauriDb.select('SELECT COUNT(*) as count FROM products');
        if (countResult && countResult[0] && countResult[0].count === 0) {
          // Execute products seeding
          await this.tauriDb.execute(SQL_SEED_DATA);
          console.log('SQLite: Seed data populated successfully inside local Tauri app data.');
        }
      } catch (err) {
        console.error('Error initializing Tauri SQLite Database:', err);
        throw err;
      }
    } else {
      // In the browser preview, we already have mock data initialized on construction
      return Promise.resolve();
    }
  }

  // Helper to resolve safe list representation
  private getBrowserProducts(): Product[] {
    const raw = localStorage.getItem(this.storageKeyProducts);
    return raw ? JSON.parse(raw) : [];
  }

  private setBrowserProducts(items: Product[]): void {
    localStorage.setItem(this.storageKeyProducts, JSON.stringify(items));
  }

  private getBrowserTransactions(): StockTransaction[] {
    const raw = localStorage.getItem(this.storageKeyTransactions);
    return raw ? JSON.parse(raw) : [];
  }

  private setBrowserTransactions(txs: StockTransaction[]): void {
    localStorage.setItem(this.storageKeyTransactions, JSON.stringify(txs));
  }

  private getBrowserTxItems(): TransactionItem[] {
    const raw = localStorage.getItem(this.storageKeyTxItems);
    return raw ? JSON.parse(raw) : [];
  }

  private setBrowserTxItems(items: TransactionItem[]): void {
    localStorage.setItem(this.storageKeyTxItems, JSON.stringify(items));
  }

  private getBrowserLocations(): StockLocation[] {
    const raw = localStorage.getItem(this.storageKeyLocations);
    return raw ? JSON.parse(raw) : [];
  }

  private setBrowserLocations(items: StockLocation[]): void {
    localStorage.setItem(this.storageKeyLocations, JSON.stringify(items));
  }

  private getBrowserLedgerEntries(): StockLedgerEntry[] {
    const raw = localStorage.getItem(this.storageKeyLedgerEntries);
    return raw ? JSON.parse(raw) : [];
  }

  private setBrowserLedgerEntries(entries: StockLedgerEntry[]): void {
    localStorage.setItem(this.storageKeyLedgerEntries, JSON.stringify(entries));
  }

  private initBrowserMock() {
    // Scaffold database in localStorage if absent
    if (!localStorage.getItem(this.storageKeyProducts)) {
      const defaultProducts: Product[] = [
        { id: 1, sku: '#SKU-882', category: 'Structural', name: 'Grade 8 Bolts', specification: '1/2"-13 x 2.5"', current_stock: 45, unit: 'pcs', minimum_safety_level: 200 },
        { id: 2, sku: '#SKU-414', category: 'Alloys', name: 'Solid Steel Rods', specification: '2" Diameter', current_stock: 12, unit: 'length', minimum_safety_level: 10 },
        { id: 3, sku: '#SKU-ACT-10', category: 'Hydraulics', name: 'Hydraulic Actuator', specification: '10-inch stroke', current_stock: 4, unit: 'unit', minimum_safety_level: 2 },
        { id: 4, sku: '#SKU-WHL-12', category: 'Assemblies', name: 'Polyurethane Wheel', specification: '12" OD', current_stock: 32, unit: 'unit', minimum_safety_level: 16 }
      ];
      this.setBrowserProducts(defaultProducts);
    }

    if (!localStorage.getItem(this.storageKeyTransactions)) {
      const defaultTxs: StockTransaction[] = [
        { id: 1, transaction_type: 'RESTOCK', project_destination: 'Main Bay A Delivery', created_at: '2026-06-14T08:30:00Z' },
        { id: 2, transaction_type: 'CHECKOUT', project_destination: 'Rollercoaster Chassis Assembly', created_at: '2026-06-15T09:12:00Z' }
      ];
      this.setBrowserTransactions(defaultTxs);
    }

    if (!localStorage.getItem(this.storageKeyTxItems)) {
      const defaultTxItems: TransactionItem[] = [
        { id: 1, transaction_id: 1, product_id: 1, quantity: 100 },
        { id: 2, transaction_id: 1, product_id: 2, quantity: 5 },
        { id: 3, transaction_id: 2, product_id: 1, quantity: 20 },
        { id: 4, transaction_id: 2, product_id: 3, quantity: 1 }
      ];
      this.setBrowserTxItems(defaultTxItems);
    }

    if (!localStorage.getItem(this.storageKeyLocations)) {
      const defaultLocations: StockLocation[] = [
        { id: 'VAN-MAIN', name: 'Main Facility Vancouver', code: 'VAN-MAIN' },
        { id: 'SUR-DEPOT', name: 'Surrey Logistics Depot', code: 'SUR-DEPOT' },
        { id: 'BBY-FLOOR', name: 'Burnaby Assembly Floor', code: 'BBY-FLOOR' }
      ];
      this.setBrowserLocations(defaultLocations);
    }

    if (!localStorage.getItem(this.storageKeyLedgerEntries)) {
      const defaultEntries: StockLedgerEntry[] = [
        // Product 1
        { product_id: 1, location_id: 'VAN-MAIN', available_stock: 15 },
        { product_id: 1, location_id: 'SUR-DEPOT', available_stock: 20 },
        { product_id: 1, location_id: 'BBY-FLOOR', available_stock: 10 },
        // Product 2
        { product_id: 2, location_id: 'VAN-MAIN', available_stock: 2 },
        { product_id: 2, location_id: 'SUR-DEPOT', available_stock: 10 },
        { product_id: 2, location_id: 'BBY-FLOOR', available_stock: 0 },
        // Product 3
        { product_id: 3, location_id: 'VAN-MAIN', available_stock: 0 },
        { product_id: 3, location_id: 'SUR-DEPOT', available_stock: 4 },
        { product_id: 3, location_id: 'BBY-FLOOR', available_stock: 0 },
        // Product 4
        { product_id: 4, location_id: 'VAN-MAIN', available_stock: 10 },
        { product_id: 4, location_id: 'SUR-DEPOT', available_stock: 22 },
        { product_id: 4, location_id: 'BBY-FLOOR', available_stock: 0 }
      ];
      this.setBrowserLedgerEntries(defaultEntries);
    }
  }

  /**
   * 1. GET ALL PRODUCTS
   */
  async getProducts(): Promise<Product[]> {
    if (this.useTauri && this.tauriDb) {
      return await this.tauriDb.select('SELECT * FROM products ORDER BY id ASC');
    } else {
      const products = this.getBrowserProducts();
      const entries = this.getBrowserLedgerEntries();
      return products.map(p => {
        const productEntries = entries.filter(e => e.product_id === p.id);
        const sum = productEntries.reduce((acc, curr) => acc + curr.available_stock, 0);
        return { ...p, current_stock: sum };
      });
    }
  }

  /**
   * 2. SAVE OR UPDATE A PRODUCT
   */
  async upsertProduct(product: Omit<Product, 'id'> & { id?: number }): Promise<void> {
    if (this.useTauri && this.tauriDb) {
      if (product.id) {
        await this.tauriDb.execute(
          `UPDATE products 
           SET sku = $1, category = $2, name = $3, specification = $4, current_stock = $5, unit = $6, minimum_safety_level = $7
           WHERE id = $8`,
          [product.sku, product.category, product.name, product.specification, product.current_stock, product.unit, product.minimum_safety_level, product.id]
        );
      } else {
        await this.tauriDb.execute(
          `INSERT INTO products (sku, category, name, specification, current_stock, unit, minimum_safety_level)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [product.sku, product.category, product.name, product.specification, product.current_stock, product.unit, product.minimum_safety_level]
        );
      }
    } else {
      // Browser LocalStorage Simulation
      const products = this.getBrowserProducts();
      let nextId = product.id;
      if (product.id) {
        const index = products.findIndex(p => p.id === product.id);
        if (index !== -1) {
          products[index] = { ...products[index], ...product } as Product;
        }
      } else {
        nextId = products.length > 0 ? Math.max(...products.map(p => p.id)) + 1 : 1;
        products.push({ id: nextId, ...product } as Product);
      }
      this.setBrowserProducts(products);

      // If it is a brand new product, create corresponding entries in each location
      if (!product.id && nextId) {
        const ledgerEntries = this.getBrowserLedgerEntries();
        const locations = this.getBrowserLocations();
        
        locations.forEach((loc, idx) => {
          ledgerEntries.push({
            product_id: nextId!,
            location_id: loc.id,
            // Assign initial product current_stock to Vancouver, others get 0
            available_stock: idx === 0 ? (product.current_stock || 0) : 0
          });
        });
        
        this.setBrowserLedgerEntries(ledgerEntries);
      }
    }
  }

  /**
   * DELETE A PRODUCT
   */
  async deleteProduct(id: number): Promise<void> {
    if (this.useTauri && this.tauriDb) {
      await this.tauriDb.execute('DELETE FROM products WHERE id = $1', [id]);
    } else {
      const products = this.getBrowserProducts();
      const updated = products.filter(p => p.id !== id);
      this.setBrowserProducts(updated);
      
      const txItems = this.getBrowserTxItems();
      const updatedTxItems = txItems.filter(ti => ti.product_id !== id);
      this.setBrowserTxItems(updatedTxItems);
    }
  }

  /**
   * 3. INVENTORY DASHBOARD COMPUTATIONS
   * Retrieves all inventory items, calculated values, and formats the safety thresholds
   * Tagging items as Critical, Low, or Healthy.
   */
  async fetchInventoryDashboard() {
    const products = await this.getProducts();
    
    // Calculated values
    const totalSkus = products.length;
    
    // Lets calculate static mock dollar values per unit based on SKU to show realistic data
    // (Grade 8 Bolts = $3, Rods = $75, Actuators = $1200, Wheels = $310, etc.)
    const getSkuMockValue = (sku: string): number => {
      if (sku.includes('882')) return 1.5; // bolts
      if (sku.includes('414')) return 120; // rods
      if (sku.includes('ACT')) return 1450; // actuators
      if (sku.includes('WHL')) return 420; // wheels
      return 25.0; // default generic part value
    };

    let totalStockValue = 0;
    let criticalAlertsCount = 0;
    
    const formattedLedger = products.map(item => {
      const unitVal = getSkuMockValue(item.sku);
      totalStockValue += item.current_stock * unitVal;

      let status: 'CRITICAL' | 'LOW' | 'HEALTHY' = 'HEALTHY';
      
      // Compute thresholds:
      // - CRITICAL: current_stock <= minimum_safety_level * 0.25 (Very extreme under-safety level)
      // - LOW: current_stock < minimum_safety_level
      // - HEALTHY: current_stock >= minimum_safety_level
      if (item.current_stock <= item.minimum_safety_level * 0.25) {
        status = 'CRITICAL';
        criticalAlertsCount++;
      } else if (item.current_stock < item.minimum_safety_level) {
        status = 'LOW';
      }

      return {
        ...item,
        status,
        unitValue: unitVal,
        totalItemValue: item.current_stock * unitVal
      };
    });

    return {
      stats: {
        totalSkus,
        stockValue: Math.round(totalStockValue),
        criticalAlerts: criticalAlertsCount,
        pendingRequisitions: Math.max(3, criticalAlertsCount) // realistic requisition requirement
      },
      ledger: formattedLedger
    };
  }

  /**
   * 4. EXECUTE BATCH TRANSACTION (CHECKOUT / RESTOCK / ADJUSTMENT)
   * Wraps SQLite writes in a robust transaction logic block.
   * Multi-item updates must maintain consistency (deducting/adding quantities to product stock).
   */
  async executeStockCheckout(
    itemsList: { productId: number; quantity: number }[],
    projectDestination: string,
    transactionType: TransactionType = 'CHECKOUT',
    locationId?: string
  ): Promise<void> {
    if (this.useTauri && this.tauriDb) {
      try {
        // execute multi-record safe database transactional operation
        // tauri-plugin-sql doesn't support nested callbacks, so we execute manual transactional SQLite checks
        await this.tauriDb.execute('BEGIN TRANSACTION');
        
        // 1. Create the general transaction log
        const ts = new Date().toISOString().replace('T', ' ').substring(0, 19);
        await this.tauriDb.execute(
          'INSERT INTO stock_transactions (transaction_type, project_destination, created_at) VALUES ($1, $2, $3)',
          [transactionType, projectDestination, ts]
        );
        
        // Retrieve last inserted ID
        const lastTxRes: any[] = await this.tauriDb.select('SELECT last_insert_rowid() as id');
        const transactionId = lastTxRes[0]?.id;

        if (!transactionId) {
          throw new Error('SQLite: Failed to fetch transaction row auto-increment ID.');
        }

        // 2. Loop through each line item, insert to trans_items, update current_stock and check constraints
        for (const line of itemsList) {
          // Get product row
          const prodCheck: any[] = await this.tauriDb.select('SELECT current_stock, name FROM products WHERE id = $1', [line.productId]);
          if (!prodCheck || prodCheck.length === 0) {
            throw new Error(`Product ID ${line.productId} does not exist.`);
          }

          const currentStock = prodCheck[0].current_stock;
          const name = prodCheck[0].name;

          // Deduct for checkouts, add for restocks, force absolute update if adjustment
          let newStock = currentStock;
          if (transactionType === 'CHECKOUT') {
            if (currentStock < line.quantity) {
              throw new Error(`Insufficient stock for "${name}". Available: ${currentStock}, Requested: ${line.quantity}`);
            }
            newStock = currentStock - line.quantity;
          } else if (transactionType === 'RESTOCK') {
            newStock = currentStock + line.quantity;
          } else if (transactionType === 'ADJUSTMENT') {
            newStock = line.quantity; // direct override
          }

          // Insert link item
          await this.tauriDb.execute(
            'INSERT INTO transaction_items (transaction_id, product_id, quantity) VALUES ($1, $2, $3)',
            [transactionId, line.productId, line.quantity]
          );

          // Write updated current_stock
          await this.tauriDb.execute(
            'UPDATE products SET current_stock = $1 WHERE id = $2',
            [newStock, line.productId]
          );
        }

        await this.tauriDb.execute('COMMIT');
        console.log(`SQLite: Transaction of type ${transactionType} committed successfully.`);
      } catch (err: any) {
        await this.tauriDb.execute('ROLLBACK');
        console.error('SQLite: Transaction failed and rolled back safely.', err);
        throw err;
      }
    } else {
      // LocalStorage Simulation
      try {
        const products = this.getBrowserProducts();
        const transactions = this.getBrowserTransactions();
        const txItems = this.getBrowserTxItems();
        const ledgerEntries = this.getBrowserLedgerEntries();

        // 1. Create Transaction
        const newTxId = transactions.length > 0 ? Math.max(...transactions.map(t => t.id)) + 1 : 1;
        const newTx: StockTransaction = {
          id: newTxId,
          transaction_type: transactionType,
          project_destination: projectDestination,
          created_at: new Date().toISOString()
        };

        // 2. Process check
        const nextTxItemStartId = txItems.length > 0 ? Math.max(...txItems.map(ti => ti.id)) + 1 : 1;
        const productsUpdates: Product[] = JSON.parse(JSON.stringify(products));
        const addedTxItems: TransactionItem[] = [];

        itemsList.forEach((line, index) => {
          const prod = productsUpdates.find(p => p.id === line.productId);
          if (!prod) {
            throw new Error(`Product id ${line.productId} not found.`);
          }

          const targetLocId = locationId || 'VAN-MAIN';

          let entry = ledgerEntries.find(e => e.product_id === line.productId && e.location_id === targetLocId);
          if (!entry) {
            entry = { product_id: line.productId, location_id: targetLocId, available_stock: 0 };
            ledgerEntries.push(entry);
          }

          if (transactionType === 'CHECKOUT') {
            if (entry.available_stock < line.quantity) {
              throw new Error(`Insufficient stock at location "${targetLocId}" for "${prod.name}". Available at location is only ${entry.available_stock}, but requested ${line.quantity}.`);
            }
            entry.available_stock -= line.quantity;
          } else if (transactionType === 'RESTOCK') {
            entry.available_stock += line.quantity;
          } else if (transactionType === 'ADJUSTMENT') {
            entry.available_stock = line.quantity;
          }

          // Force synchronizing aggregated prod current_stock
          const productSum = ledgerEntries
            .filter(e => e.product_id === line.productId)
            .reduce((acc, curr) => acc + curr.available_stock, 0);
          prod.current_stock = productSum;

          addedTxItems.push({
            id: nextTxItemStartId + index,
            transaction_id: newTxId,
            product_id: line.productId,
            quantity: line.quantity
          });
        });

        // Save successfully
        transactions.unshift(newTx); // pre-pend to show newest transactions first in logs
        this.setBrowserTransactions(transactions);
        this.setBrowserProducts(productsUpdates);
        this.setBrowserTxItems([...txItems, ...addedTxItems]);
        this.setBrowserLedgerEntries(ledgerEntries);

        return Promise.resolve();
      } catch (e: any) {
        console.error('LocalStorage Mock Transaction Error:', e);
        return Promise.reject(e);
      }
    }
  }

  /**
   * 5. GET DETAILED TRANSACTION LOGS
   */
  async getTransactionHistory(): Promise<StockTransactionJoined[]> {
    if (this.useTauri && this.tauriDb) {
      // Read relational query joining transaction items to log high level detail lists
      const query = `
        SELECT 
          st.id as id,
          st.transaction_type as transaction_type,
          st.project_destination as project_destination,
          st.created_at as created_at,
          (
            SELECT GROUP_CONCAT(p.name || ' (' || ti.quantity || ')' , ', ')
            FROM transaction_items ti
            JOIN products p ON ti.product_id = p.id
            WHERE ti.transaction_id = st.id
          ) as items_summary,
          (
            SELECT SUM(ti.quantity)
            FROM transaction_items ti
            WHERE ti.transaction_id = st.id
          ) as total_parts
        FROM stock_transactions st
        ORDER BY st.created_at DESC
      `;
      return await this.tauriDb.select(query);
    } else {
      // Browser LocalStorage Join Mock logic
      const txs = this.getBrowserTransactions();
      const txItems = this.getBrowserTxItems();
      const products = this.getBrowserProducts();

      const joined: StockTransactionJoined[] = txs.map(t => {
        const lines = txItems.filter(ti => ti.transaction_id === t.id);
        const summaries: string[] = [];
        let totalParts = 0;
        
        lines.forEach(line => {
          const item = products.find(p => p.id === line.product_id);
          if (item) {
            summaries.push(`${item.name} (${line.quantity} ${item.unit})`);
            totalParts += line.quantity;
          }
        });

        return {
          id: t.id,
          transaction_type: t.transaction_type,
          project_destination: t.project_destination,
          created_at: t.created_at,
          items_summary: summaries.join(', ') || 'No line items recorded',
          total_parts: totalParts
        };
      });

      return joined;
    }
  }

  /**
   * 6. RESTORE / RESET ORIGINAL DATA FOR TESTING
   */
  async resetToDefault() {
    if (this.useTauri && this.tauriDb) {
      await this.tauriDb.execute('DROP TABLE IF EXISTS transaction_items');
      await this.tauriDb.execute('DROP TABLE IF EXISTS stock_transactions');
      await this.tauriDb.execute('DROP TABLE IF EXISTS products');
      await this.initializeDatabase();
    } else {
      localStorage.removeItem(this.storageKeyProducts);
      localStorage.removeItem(this.storageKeyTransactions);
      localStorage.removeItem(this.storageKeyTxItems);
      localStorage.removeItem(this.storageKeyLocations);
      localStorage.removeItem(this.storageKeyLedgerEntries);
      this.initBrowserMock();
    }
  }

  async getLocations(): Promise<StockLocation[]> {
    if (this.useTauri && this.tauriDb) {
      return [
        { id: 'VAN-MAIN', name: 'Main Facility Vancouver', code: 'VAN-MAIN' },
        { id: 'SUR-DEPOT', name: 'Surrey Logistics Depot', code: 'SUR-DEPOT' },
        { id: 'BBY-FLOOR', name: 'Burnaby Assembly Floor', code: 'BBY-FLOOR' }
      ];
    } else {
      return this.getBrowserLocations();
    }
  }

  async getLedgerEntries(): Promise<StockLedgerEntry[]> {
    if (this.useTauri && this.tauriDb) {
      const products = await this.getProducts();
      const entries: StockLedgerEntry[] = [];
      products.forEach(p => {
        const total = p.current_stock;
        const van = Math.floor(total * 0.4);
        const bby = Math.floor(total * 0.2);
        const sur = total - van - bby;
        entries.push({ product_id: p.id, location_id: 'VAN-MAIN', available_stock: van });
        entries.push({ product_id: p.id, location_id: 'SUR-DEPOT', available_stock: sur });
        entries.push({ product_id: p.id, location_id: 'BBY-FLOOR', available_stock: bby });
      });
      return entries;
    } else {
      return this.getBrowserLedgerEntries();
    }
  }

  /**
   * 7. BACKUP ACTIVE SQL DATABASE
   * Triggers the native Tauri Rust command to duplicate the single index.db file
   * directly to a safe location or user device.
   */
  async executeBackupTauri(): Promise<boolean> {
    if (this.useTauri) {
      try {
        // Call Rust backend command via Tauri's IPC broker
        // @ts-ignore
        const invoke = (await import('@tauri-apps/api/core')).invoke;
        const result: boolean = await invoke('backup_inventory_db');
        return result;
      } catch (err) {
        console.error('Error invoking native Tauri DB backup routine:', err);
        return false;
      }
    } else {
      // Simulating database backup inside browser with JSON download
      try {
        const dbBackup = {
          products: this.getBrowserProducts(),
          transactions: this.getBrowserTransactions(),
          txItems: this.getBrowserTxItems(),
          exportedAt: new Date().toISOString(),
          version: '1.0'
        };
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dbBackup, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `apex_ride_inventory_local_backup_${Date.now()}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        return true;
      } catch (err) {
        console.error('Browser JSON backup simulation error:', err);
        return false;
      }
    }
  }
}

// Single active database adapter instance
export const dbAdapter = new SQLiteDatabaseAdapter();
