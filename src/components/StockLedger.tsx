/**
 * Stock Ledger Component
 * Implements a dense, high-fidelity table overview of all parts.
 * Features: live search, category/safety filtering, multi-location scoping,
 * expandable site stock tables, add product dialogs, and instant stock override/adjustments.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { Product, TransactionType, StockLocation, StockLedgerEntry } from '../types';
import { Search, Filter, Plus, Edit2, RotateCcw, X, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { dbAdapter } from '../db/sqliteAdapter';

interface StockLedgerProps {
  ledger: (Product & { status: 'CRITICAL' | 'LOW' | 'HEALTHY'; totalItemValue: number })[];
  products: Product[];
  onUpsert: (prod: Omit<Product, 'id'> & { id?: number }) => Promise<void>;
  onExecuteAdjustment: (lineItems: { productId: number; quantity: number }[], dest: string, type: TransactionType, locationId?: string) => Promise<void>;
  onResetDatabase: () => void;
  onNavigate: (tab: any) => void;
}

export function StockLedger({ ledger, products, onUpsert, onExecuteAdjustment, onResetDatabase, onNavigate }: StockLedgerProps) {
  // Filters & State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Multi-location State
  const [selectedLocationId, setSelectedLocationId] = useState<string>('ALL');
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<StockLedgerEntry[]>([]);
  const [expandedRowId, setExpandedRowId] = useState<number | null>(null);

  // Load locations and ledger-entries from DB
  useEffect(() => {
    async function loadSites() {
      try {
        const locs = await dbAdapter.getLocations();
        const entries = await dbAdapter.getLedgerEntries();
        setLocations(locs);
        setLedgerEntries(entries);
      } catch (err) {
        console.error("Failed loading site nodes:", err);
      }
    }
    loadSites();
  }, [ledger]);

  // Dialog Overlays
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [activeProductToAdjust, setActiveProductToAdjust] = useState<Product | null>(null);

  // Form states for Initialize Stock Allocation
  const [selectedProductId, setSelectedProductId] = useState<number | ''>('');
  const [initialPhysicalCount, setInitialPhysicalCount] = useState<number>(0);
  const [targetAllocationLocationId, setTargetAllocationLocationId] = useState<string>('VAN-MAIN');
  const [warehouseLocation, setWarehouseLocation] = useState<string>('');
  const [pickerSearch, setPickerSearch] = useState<string>('');

  // Form states for Adjust Stock Override
  const [adjustmentValue, setAdjustmentValue] = useState(0);
  const [targetAuditLocationId, setTargetAuditLocationId] = useState<string>('VAN-MAIN');
  const [adjustmentReason, setAdjustmentReason] = useState('Safety Audit Override');

  // Filter products from master catalog that are NOT yet active/initialized in the selected location
  const uninitializedProducts = useMemo(() => {
    return products.filter(masterItem => {
      // Must be active in the master catalog
      if (masterItem.is_active === false) return false;
      
      const targetLoc = selectedLocationId === 'ALL' ? 'VAN-MAIN' : selectedLocationId;

      // Filter out any SKU that already exists in the selected location with stock > 0
      const existsInLedger = ledgerEntries.some(entry => 
        entry.product_id === masterItem.id && 
        entry.location_id === targetLoc && 
        entry.available_stock > 0
      );
      
      return !existsInLedger;
    });
  }, [products, ledgerEntries, selectedLocationId]);

  // Selected product lookup
  const selectedProduct = useMemo(() => {
    return products.find(p => p.id === selectedProductId && p.is_active !== false) || null;
  }, [products, selectedProductId]);

  const filteredPickerProducts = useMemo(() => {
    return uninitializedProducts.filter(p => 
      p.sku.toLowerCase().includes(pickerSearch.toLowerCase()) ||
      p.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(pickerSearch.toLowerCase())
    );
  }, [uninitializedProducts, pickerSearch]);

  // Computed unique categories in ledger
  const categories = useMemo(() => {
    const list = ledger.filter(item => item.is_active !== false).map(item => item.category);
    return ['ALL', ...Array.from(new Set(list))];
  }, [ledger]);

  // Filter products list based on search and selected options
  const filteredProducts = useMemo(() => {
    return ledger.filter(item => {
      if (item.is_active === false) return false;

      // Search logic across multiple fields
      const matchesSearch = 
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.specification.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.category.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;

      // Status check (either custom location status or aggregated fleet status)
      let localStatus: 'CRITICAL' | 'LOW' | 'HEALTHY' = item.status;
      if (selectedLocationId !== 'ALL') {
        const localStock = ledgerEntries.find(e => e.product_id === item.id && e.location_id === selectedLocationId)?.available_stock ?? 0;
        if (localStock === 0) {
          localStatus = 'CRITICAL';
        } else if (localStock <= item.minimum_safety_level * 0.25) {
          localStatus = 'CRITICAL';
        } else if (localStock < item.minimum_safety_level) {
          localStatus = 'LOW';
        } else {
          localStatus = 'HEALTHY';
        }
      }

      const matchesStatus = selectedStatus === 'ALL' || localStatus === selectedStatus;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [ledger, searchTerm, selectedCategory, selectedStatus, selectedLocationId, ledgerEntries]);

  // Paginated chunk
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredProducts.slice(start, start + itemsPerPage);
  }, [filteredProducts, currentPage, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));

  // Reset pagination if filters alter counts
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, selectedStatus, selectedLocationId]);

  // Handle saving new physical stock allocation to existing product specification
  const handleCreateProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) {
      alert('Required parameter missing: Please select a Master SKU specification.');
      return;
    }

    try {
      // Execute adjustment transaction with physical stock count targeting specified location id
      await onExecuteAdjustment(
        [{ productId: Number(selectedProductId), quantity: initialPhysicalCount }],
        warehouseLocation ? `Initialize @ ${warehouseLocation}` : 'Allocation Entry',
        'ADJUSTMENT',
        targetAllocationLocationId
      );
      setIsAddOpen(false);
      // Reset form controls
      setSelectedProductId('');
      setInitialPhysicalCount(0);
      setWarehouseLocation('');
      setPickerSearch('');
      setTargetAllocationLocationId('VAN-MAIN');
    } catch (err: any) {
      alert(`Database rejected physical stock allocation: ${err.message}`);
    }
  };

  // Open adjustment drawer
  const openAdjustDrawer = (prod: Product) => {
    setActiveProductToAdjust(prod);
    const activeLoc = selectedLocationId === 'ALL' ? 'VAN-MAIN' : selectedLocationId;
    setTargetAuditLocationId(activeLoc);
    
    // Find stock at that specific location
    const initialVal = ledgerEntries.find(e => e.product_id === prod.id && e.location_id === activeLoc)?.available_stock ?? 0;
    setAdjustmentValue(initialVal);
    setAdjustmentReason('Monthly Physical Floor Reconciliation');
    setIsAdjustOpen(true);
  };

  const handleAuditLocationChange = (locId: string) => {
    if (!activeProductToAdjust) return;
    setTargetAuditLocationId(locId);
    const stockVal = ledgerEntries.find(e => e.product_id === activeProductToAdjust.id && e.location_id === locId)?.available_stock ?? 0;
    setAdjustmentValue(stockVal);
  };

  // Submit direct direct adjustment override
  const handleAdjustmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProductToAdjust) return;

    try {
      // Adjust stock specifically at selected location
      await onExecuteAdjustment(
        [{ productId: activeProductToAdjust.id, quantity: adjustmentValue }],
        adjustmentReason ? `${adjustmentReason} [Site: ${targetAuditLocationId}]` : `Audit Override [Site: ${targetAuditLocationId}]`,
        'ADJUSTMENT',
        targetAuditLocationId
      );
      setIsAdjustOpen(false);
      setActiveProductToAdjust(null);
    } catch (err: any) {
      alert(`Database rejected adjustment audit: ${err.message}`);
    }
  };

  return (
    <div className="space-y-stack-md max-w-7xl mx-auto" id="ledger-view">
      
      {/* 1. CONTROLS HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-headline-md text-headline-md font-bold text-on-surface">Live Inventory Ledger</h2>
          <p className="text-xs text-on-surface-variant opacity-75 mt-0.5">Real-time status updates from safe Local Application Data directory</p>
        </div>
        
        <div className="flex flex-wrap gap-stack-sm w-full sm:w-auto">
          <button 
            id="btn-new-stock-entry"
            onClick={() => {
              // Set default location to active filter if specific
              if (selectedLocationId !== 'ALL') {
                setTargetAllocationLocationId(selectedLocationId);
              }
              setIsAddOpen(true);
            }}
            className="flex-1 sm:flex-initial bg-primary hover:bg-primary/95 text-on-primary px-4 py-2 font-label-caps text-label-caps rounded-sm hover:opacity-90 flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <Plus size={14} />
            NEW STOCK ENTRY
          </button>
          
          <button 
            id="btn-revert-db"
            onClick={() => {
              if (confirm('Delete local SQLite databases and reinstall default ride parts seed variables? This is irreversible.')) {
                onResetDatabase();
              }
            }}
            className="border border-outline-variant hover:border-error/50 hover:bg-error/5 text-on-surface-variant hover:text-error px-4 py-2 font-label-caps text-label-caps rounded-sm transition-all flex items-center justify-center gap-2"
            title="Reset Database to original seeds"
          >
            <RotateCcw size={14} />
            RESET LEDGER
          </button>
        </div>
      </div>

      {/* 2. LIVE QUERY SEARCH AND FILTER BAR */}
      <div id="ledger-search-box" className="bg-surface-container p-4 rounded-sm border border-outline-variant flex flex-col lg:flex-row gap-4 items-center justify-between">
        {/* Full Text Search Input */}
        <div className="relative w-full lg:max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input 
            type="text"
            className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 pl-10 pr-4 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
            placeholder="Search parts by name, SKU identifiers, categories..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button 
              onClick={() => setSearchTerm('')} 
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant hover:text-on-surface"
            >
              Clear
            </button>
          )}
        </div>

        {/* Dynamic Interactive Select Fields */}
        <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
          {/* Location Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest whitespace-nowrap">Filter Fleet Location Target:</span>
            <select
              value={selectedLocationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
              className="bg-surface-container-high border border-outline-variant text-[11px] font-bold rounded-sm px-2.5 py-1.5 focus:ring-1 focus:ring-primary text-on-surface cursor-pointer"
            >
              <option value="ALL">All Facilities (Aggregated Fleet View)</option>
              {locations.map(loc => (
                <option key={loc.id} value={loc.id}>{loc.name} ({loc.code})</option>
              ))}
            </select>
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-surface-container-high border border-outline-variant text-[11px] font-bold rounded-sm px-2 py-1.5 focus:ring-1 focus:ring-primary text-on-surface cursor-pointer"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat.toUpperCase()}</option>
              ))}
            </select>
          </div>

          {/* Status Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-widest">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-surface-container-high border border-outline-variant text-[11px] font-bold rounded-sm px-2 py-1.5 focus:ring-1 focus:ring-primary text-on-surface cursor-pointer"
            >
              <option value="ALL">ALL LEVELS</option>
              <option value="HEALTHY">HEALTHY STATUS</option>
              <option value="LOW">LOW EXPOSURE</option>
              <option value="CRITICAL">CRITICAL RESERVE</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. INVENTORY DATA GRID */}
      <div id="inventory-data-grid" className="bg-surface-container border border-outline-variant rounded-sm overflow-hidden">
        <div className="overflow-x-auto scrollbar-hide">
          <table className="w-full text-left border-collapse min-w-[950px]">
            <thead>
              <tr className="bg-surface-container-high border-b border-outline-variant">
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider">SKU / Part ID</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider">Category</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider">Part Identifier Name</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Engineering Specs</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider text-right pr-6">Available Stock</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider">Unit</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider text-right">Safety Goal</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider text-center">Security Level</th>
                <th className="py-3 px-4 font-label-caps text-[10px] text-on-surface-variant uppercase tracking-wider text-right">Direct Operations</th>
              </tr>
            </thead>
            <tbody className="font-body-sm text-body-sm divide-y divide-outline-variant/30">
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((item) => {
                  let displayStock = item.current_stock;
                  let itemStatusText: 'CRITICAL' | 'LOW' | 'HEALTHY' = item.status;
                  let isAlternativeAvailable = false;
                  let alternativeCount = 0;

                  if (selectedLocationId !== 'ALL') {
                    displayStock = ledgerEntries.find(e => e.product_id === item.id && e.location_id === selectedLocationId)?.available_stock ?? 0;
                    if (displayStock === 0) {
                      itemStatusText = 'CRITICAL';
                    } else if (displayStock <= item.minimum_safety_level * 0.25) {
                      itemStatusText = 'CRITICAL';
                    } else if (displayStock < item.minimum_safety_level) {
                      itemStatusText = 'LOW';
                    } else {
                      itemStatusText = 'HEALTHY';
                    }

                    // Check alternative fleet quantities
                    alternativeCount = ledgerEntries
                      .filter(e => e.product_id === item.id && e.location_id !== selectedLocationId)
                      .reduce((acc, curr) => acc + curr.available_stock, 0);
                    isAlternativeAvailable = alternativeCount > 0;
                  } else {
                    alternativeCount = displayStock;
                  }

                  let badgeColors = "bg-secondary/15 text-secondary border-secondary/30";
                  let displayStatusText: string = itemStatusText;
                  
                  if (displayStock === 0) {
                    badgeColors = "bg-error/20 text-error border-error/40 font-bold px-2 py-0.5 rounded";
                    displayStatusText = "CRITICAL OUT-OF-STOCK";
                  } else if (itemStatusText === 'CRITICAL') {
                    badgeColors = "bg-error/15 text-error border-error/30 animate-pulse";
                    displayStatusText = "CRITICAL";
                  } else if (itemStatusText === 'LOW') {
                    badgeColors = "bg-tertiary/15 text-tertiary border-tertiary/30";
                    displayStatusText = "LOW";
                  }

                  const isExpanded = expandedRowId === item.id;

                  return (
                    <React.Fragment key={item.id}>
                      <tr className={`data-row-hover hover:bg-white/[0.02] transition-colors ${isExpanded ? 'bg-white/[0.01]' : ''}`}>
                        <td className="py-3 px-4 font-mono font-medium text-primary text-xs">{item.sku}</td>
                        <td className="py-3 px-4 text-xs font-semibold uppercase tracking-wider text-on-surface/80">{item.category}</td>
                        <td className="py-3 px-4 font-bold text-on-surface">{item.name}</td>
                        <td className="py-3 px-4 text-on-surface-variant italic font-sans text-xs">{item.specification}</td>
                        <td className={`py-3 px-4 text-right pr-6 font-black tabular-nums text-sm ${
                          displayStock === 0 ? 'text-error font-extrabold' : 
                          displayStock < item.minimum_safety_level ? 'text-tertiary' : 'text-secondary'
                        }`}>
                          <div className="flex flex-col items-end">
                            <div className="flex items-center gap-1.5 justify-end">
                              <span>{displayStock.toLocaleString()}</span>
                              <button 
                                type="button" 
                                onClick={() => setExpandedRowId(isExpanded ? null : item.id)}
                                className="p-1 hover:bg-surface-bright rounded text-on-surface-variant hover:text-on-surface transition-all"
                                title="Inspect distribution across fleet locations"
                              >
                                {isExpanded ? <ChevronUp size={14} className="text-primary" /> : <ChevronDown size={14} />}
                              </button>
                            </div>
                            {displayStock === 0 && isAlternativeAvailable && (
                              <span className="inline-block mt-0.5 text-[8.5px] bg-secondary/15 text-secondary px-1 py-0.5 rounded border border-secondary/20 font-bold uppercase tracking-wider animate-pulse max-w-[170px] truncate leading-none">
                                ALT AVAILABLE: {alternativeCount} {item.unit} IN FLEET
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant">{item.unit}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-on-surface-variant/90">{item.minimum_safety_level.toLocaleString()}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2 text-[10px] font-black border uppercase tracking-widest rounded-sm ${badgeColors}`}>
                            {displayStatusText}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-3 text-xs">
                            <button 
                              onClick={() => openAdjustDrawer(item)}
                              className="text-primary hover:text-primary-container font-semibold uppercase tracking-tight flex items-center gap-1 hover:underline"
                              title="Directly audit stock quantities"
                            >
                              <Edit2 size={11} />
                              Adjust
                            </button>
                          </div>
                        </td>
                      </tr>
                      
                      {/* SITE DISTRIBUTION EXPANSION TABLE */}
                      {isExpanded && (
                        <tr className="bg-surface-container-low/40">
                          <td colSpan={9} className="py-3 px-6 border-b border-outline-variant/30">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-surface-container-high/60 p-3 rounded-sm border border-outline-variant/30 animate-fadeIn">
                              <span className="font-label-caps text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                                Fleet Location Stock Distribution:
                              </span>
                              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                                {locations.map(loc => {
                                  const bal = ledgerEntries.find(e => e.product_id === item.id && e.location_id === loc.id)?.available_stock ?? 0;
                                  return (
                                    <div key={loc.id} className="flex items-center gap-1.5 bg-surface-container-low px-2.5 py-1 rounded border border-outline-variant/20">
                                      <span className="font-sans text-on-surface-variant text-[11px]">{loc.name.replace(' Facility', '').replace(' Logistics', '').replace(' Assembly', '')}:</span>
                                      <span className={`font-mono font-bold ${bal === 0 ? 'text-on-surface-variant/40' : 'text-primary'}`}>{bal} {item.unit}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-on-surface-variant text-xs opacity-60">
                    No amusement ride material records matched configuration or lookup filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 4. PAGINATION FOOTER */}
        <div className="p-4 bg-surface-container-high border-t border-outline-variant flex justify-between items-center font-label-caps text-[10px] text-on-surface-variant">
          <div className="uppercase tracking-wider">
            SHOWING {filteredProducts.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} - {Math.min(filteredProducts.length, currentPage * itemsPerPage)} OF {filteredProducts.length} ITEMS MATCHED
          </div>
          <div className="flex items-center gap-3">
            <button 
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className="hover:text-primary tracking-widest disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              PREVIOUS
            </button>
            <div className="flex gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`px-1.5 py-0.5 rounded-sm font-bold transition-all ${
                    currentPage === pageNum 
                      ? 'text-primary underline underline-offset-4 font-black scale-105' 
                      : 'text-on-surface-variant/80 hover:text-on-surface'
                  }`}
                >
                  {pageNum}
                </button>
              ))}
            </div>
            <button 
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className="hover:text-primary tracking-widest disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              NEXT
            </button>
          </div>
        </div>
      </div>

      {/* OVERLAY 1: NEW STOCK CATALOG ENTRY */}
      {isAddOpen && (
        <div id="add-stock-modal" className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container border border-outline-variant w-full max-w-lg rounded-sm shadow-xl p-6 relative animate-scaleIn">
            <button 
              onClick={() => setIsAddOpen(false)}
              className="absolute top-4 right-4 p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-bright rounded-sm"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 mb-4 border-b border-outline-variant/30 pb-3">
              <Plus size={18} className="text-primary" />
              <h3 className="font-headline-md text-headline-md font-bold text-on-surface">Initialize Physical Stock Allocation</h3>
            </div>

            <form onSubmit={handleCreateProductSubmit} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">SELECT MASTER SKU SPECIFICATION *</label>
                <div className="space-y-1.5">
                  {uninitializedProducts.length === 0 ? (
                    <div className="space-y-2">
                      <select 
                        disabled
                        className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-on-surface-variant opacity-50 cursor-not-allowed text-xs font-medium"
                      >
                        <option value="">No Active Catalog Items Available</option>
                      </select>
                      <div className="bg-error/10 border border-error/20 p-3 rounded flex items-start gap-2 text-on-surface text-xs leading-relaxed">
                        <AlertTriangle size={14} className="text-error shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-error">All Active Items Allocated</p>
                          <p className="text-on-surface-variant text-[11px] mt-0.5">
                            All master catalog items are currently active in the ledger. To modify current inventory quantities, please close this window and use the inline 'ADJUST' action link next to the target row.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <input 
                        type="text"
                        placeholder="Type to filter master SKU catalog..."
                        className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 focus:ring-1 focus:ring-primary text-on-surface text-xs placeholder:text-on-surface-variant/40"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                      />
                      <select 
                        required
                        className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 focus:ring-1 focus:ring-primary text-on-surface cursor-pointer text-xs"
                        value={selectedProductId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedProductId(val ? parseInt(val) : '');
                        }}
                      >
                        <option value="">-- Choose Active Catalog Item --</option>
                        {filteredPickerProducts.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.sku} - {p.name} ({p.category})
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">INITIAL PHYSICAL COUNT TO RECORD *</label>
                  <input 
                    type="number" 
                    min={1}
                    step="any"
                    required
                    className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 focus:ring-1 focus:ring-primary text-on-surface font-mono text-sm"
                    value={initialPhysicalCount === 0 ? '' : initialPhysicalCount}
                    onChange={(e) => setInitialPhysicalCount(parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">Unit Type</label>
                  <input 
                    type="text" 
                    disabled
                    readOnly
                    placeholder="pcs"
                    className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-on-surface-variant opacity-60 cursor-not-allowed font-medium"
                    value={selectedProduct?.unit || ''}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">ALLOCATION TARGET SITE *</label>
                  <select 
                    required
                    className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 focus:ring-1 focus:ring-primary text-on-surface cursor-pointer text-xs font-bold"
                    value={targetAllocationLocationId}
                    onChange={(e) => setTargetAllocationLocationId(e.target.value)}
                  >
                    {locations.map(loc => (
                      <option key={loc.id} value={loc.id}>{loc.name} ({loc.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">SPECIFIC WORKSPACE BIN / BAY</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Bay D, Rack 3"
                    className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 focus:ring-1 focus:ring-primary text-on-surface"
                    value={warehouseLocation}
                    onChange={(e) => setWarehouseLocation(e.target.value)}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-outline-variant/30 flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsAddOpen(false)}
                  className="border border-outline-variant hover:bg-surface-bright text-on-surface-variant px-4 py-2 font-label-caps text-label-caps rounded-sm"
                >
                  CANCEL
                </button>
                <button 
                  type="submit" 
                  disabled={!selectedProductId || initialPhysicalCount <= 0}
                  className="bg-primary hover:bg-primary/90 text-on-primary px-4 py-2 font-label-caps text-label-caps rounded-sm shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  ALLOCATE STOCK
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OVERLAY 2: DIRECT ADJUSTMENT OVERRIDE */}
      {isAdjustOpen && activeProductToAdjust && (
        <div id="adjust-stock-modal" className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-container border border-outline-variant w-full max-w-md rounded-sm shadow-xl p-6 relative animate-scaleIn">
            <button 
              onClick={() => setIsAdjustOpen(false)}
              className="absolute top-4 right-4 p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-bright rounded-sm"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-primary font-bold" data-icon="tune">tune</span>
              <h3 className="font-headline-md text-headline-md font-bold text-on-surface">Reconcile Stock Volume</h3>
            </div>
            
            <p className="text-[11px] text-on-surface-variant mb-4 font-sans border-b border-outline-variant/30 pb-3">
              Directly override current physical stock calculations for <strong className="text-primary font-mono">{activeProductToAdjust.sku}</strong> ({activeProductToAdjust.name}).
            </p>

            <form onSubmit={handleAdjustmentSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">TARGET RECONCILIATION SITE *</label>
                <select 
                  className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-xs font-bold text-on-surface cursor-pointer"
                  value={targetAuditLocationId}
                  onChange={(e) => handleAuditLocationChange(e.target.value)}
                >
                  {locations.map(loc => (
                    <option key={loc.id} value={loc.id}>{loc.name} ({loc.code})</option>
                  ))}
                </select>
                <p className="text-[10px] text-on-surface-variant/60 mt-1">Audit counts will apply exclusively to this designated node</p>
              </div>

              <div>
                <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">New Audited Material Level ({activeProductToAdjust.unit}) *</label>
                <input 
                  type="number" 
                  required
                  min={0}
                  step="any"
                  className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 font-mono font-bold text-sm text-[emerald] focus:ring-1 focus:ring-primary text-on-surface"
                  value={adjustmentValue}
                  onChange={(e) => setAdjustmentValue(parseFloat(e.target.value) || 0)}
                />
                <p className="text-[10px] text-on-surface-variant/60 mt-1">Specify exact physical floor count matching real bins</p>
              </div>

              <div>
                <label className="block text-on-surface-variant font-bold uppercase tracking-wider mb-1">Adjustment Audit Reason</label>
                <input 
                  type="text" 
                  required
                  placeholder="Monthly Physical Floor Reconciliation"
                  className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-on-surface"
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                />
              </div>

              {adjustmentValue < activeProductToAdjust.minimum_safety_level && (
                <div className="bg-error/10 border border-error/20 p-3 rounded-sm flex items-start gap-2">
                  <AlertTriangle size={16} className="text-error shrink-0 mt-0.5" />
                  <p className="text-[10px] text-error">
                    Warning: Audited inventory count ({adjustmentValue}) falls below the specified safety goal limit ({activeProductToAdjust.minimum_safety_level} {activeProductToAdjust.unit}). Parts category will be auto-flagged for restock procurement.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-outline-variant/30 flex justify-end gap-3 font-label-caps text-label-caps">
                <button 
                  type="button" 
                  onClick={() => setIsAdjustOpen(false)}
                  className="border border-outline-variant hover:bg-surface-bright text-on-surface-variant px-4 py-2"
                >
                  CANCEL LOG
                </button>
                <button 
                  type="submit" 
                  className="bg-secondary hover:bg-secondary/90 text-on-secondary px-4 py-2 shadow-sm font-black"
                >
                  RECORD DIRECT OVERRIDE
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
