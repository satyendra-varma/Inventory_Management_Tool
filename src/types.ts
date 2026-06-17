/**
 * Types and Interfaces for Apex Ride Mfg Inventory Core
 */

export interface Product {
  id: number;
  sku: string;
  category: string;
  name: string;
  specification: string;
  current_stock: number;
  unit: string;
  minimum_safety_level: number;
  is_active?: boolean;
}

export interface StockLocation {
  id: string;
  name: string;
  code: string;
}

export interface StockLedgerEntry {
  product_id: number;
  location_id: string;
  available_stock: number;
}

export type TransactionType = 'CHECKOUT' | 'RESTOCK' | 'ADJUSTMENT';

export interface StockTransaction {
  id: number;
  transaction_type: TransactionType;
  project_destination: string;
  created_at: string; // ISO string or TIMESTAMP
}

export interface TransactionItem {
  id: number;
  transaction_id: number;
  product_id: number;
  quantity: number;
}

// Joined representation of a stock transaction inside the log
export interface StockTransactionJoined {
  id: number;
  transaction_type: TransactionType;
  project_destination: string;
  created_at: string;
  items_summary: string;
  total_parts: number;
}

// Dashboard statistics
export interface DashboardStats {
  totalSkus: number;
  stockValue: number;
  criticalAlerts: number;
  pendingRequisitions: number;
}

// Active navigation tabs matching design
export type NavigationTab = 'PRODUCT_MASTER' | 'DASHBOARD' | 'STOCK_LEDGER' | 'TRANSACTIONS' | 'REPORTS';
