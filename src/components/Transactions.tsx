/**
 * Transactions Component
 * Implements the checkout console (building multi-item transactions) and
 * displays detailed joined relational transaction/stock ledger logs.
 */

import React, { useState, useEffect } from 'react';
import { Product, StockTransactionJoined, TransactionType, StockLocation, StockLedgerEntry } from '../types';
import { ShoppingCart, Calendar, Trash2, ShieldCheck, Plus } from 'lucide-react';
import { dbAdapter } from '../db/sqliteAdapter';

interface TransactionsProps {
  products: Product[];
  transactionsJoined: StockTransactionJoined[];
  onExecuteCheckout: (itemsList: { productId: number; quantity: number }[], dest: string, type: TransactionType, locationId?: string) => Promise<void>;
}

export function Transactions({ products, transactionsJoined, onExecuteCheckout }: TransactionsProps) {
  // New transaction cart state
  const [cart, setCart] = useState<{ productId: number; quantity: number; product: Product }[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<number | ''>('');
  const [checkoutQuantity, setCheckoutQuantity] = useState<number>(1);
  const [projectDestination, setProjectDestination] = useState('');
  const [transactionType, setTransactionType] = useState<TransactionType>('CHECKOUT');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Location-specific states
  const [sourceLocationId, setSourceLocationId] = useState<string>('VAN-MAIN');
  const [locations, setLocations] = useState<StockLocation[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<StockLedgerEntry[]>([]);

  // Load locations and stock ledger distribution when product states change
  useEffect(() => {
    async function fetchSites() {
      try {
        const locs = await dbAdapter.getLocations();
        const entries = await dbAdapter.getLedgerEntries();
        setLocations(locs);
        setLedgerEntries(entries);
      } catch (err) {
        console.error("Failed to load site nodes in transactions:", err);
      }
    }
    fetchSites();
  }, [products]);

  // Selected item reference for live availability helper
  const selectedProduct = products.find(p => p.id === selectedProductId);

  // Selected product stock count specifically at the active selected location
  const selectedProductSiteStock = selectedProduct
    ? (ledgerEntries.find(e => e.product_id === selectedProduct.id && e.location_id === sourceLocationId)?.available_stock ?? 0)
    : 0;

  // Add line item to batch cart
  const handleAddToCheckoutCart = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!selectedProductId) {
      setErrorMessage('Please select a material component from the inventory catalog.');
      return;
    }

    const prod = products.find(p => p.id === selectedProductId);
    if (!prod) return;

    if (checkoutQuantity <= 0) {
      setErrorMessage('Verification error: Quantity must be greater than zero.');
      return;
    }

    // Checking site-specific stock bounds for checkout operations
    const activeSiteStock = ledgerEntries.find(e => e.product_id === prod.id && e.location_id === sourceLocationId)?.available_stock ?? 0;
    const activeSiteName = locations.find(l => l.id === sourceLocationId)?.name || sourceLocationId;

    if (transactionType === 'CHECKOUT' && activeSiteStock < checkoutQuantity) {
      setErrorMessage(`Insufficient Stock at designated site: only ${activeSiteStock} ${prod.unit} of "${prod.name}" are active at ${activeSiteName}.`);
      return;
    }

    // Check if item already exists in cart, update quantity
    const existingIndex = cart.findIndex(c => c.productId === selectedProductId);
    if (existingIndex !== -1) {
      const updatedCart = [...cart];
      const newQty = updatedCart[existingIndex].quantity + checkoutQuantity;
      
      if (transactionType === 'CHECKOUT' && activeSiteStock < newQty) {
        setErrorMessage(`Insufficient cumulative count at designated site: New cart request is ${newQty} ${prod.unit}, but only ${activeSiteStock} exist at ${activeSiteName}.`);
        return;
      }

      updatedCart[existingIndex].quantity = newQty;
      setCart(updatedCart);
    } else {
      setCart([...cart, { productId: Number(selectedProductId), quantity: checkoutQuantity, product: prod }]);
    }

    // Reset selection inputs
    setSelectedProductId('');
    setCheckoutQuantity(1);
  };

  // Remove line from cart
  const handleRemoveFromCart = (index: number) => {
    const updated = [...cart];
    updated.splice(index, 1);
    setCart(updated);
  };

  // Submit batch write transaction to database
  const handleExecuteTransactionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (cart.length === 0) {
      setErrorMessage('Checkout cart is empty. Append at least one engineering line item.');
      return;
    }

    const sitePrefixName = locations.find(l => l.id === sourceLocationId)?.code || sourceLocationId;
    const defaultReason = transactionType === 'CHECKOUT' 
      ? `Main Depot Allocation [site: ${sitePrefixName}]` 
      : `Restock Influx Received [site: ${sitePrefixName}]`;

    const targetDest = projectDestination.trim() 
      ? `${projectDestination.trim()} [site: ${sitePrefixName}]` 
      : defaultReason;

    try {
      // Execute transaction method on the parent adapter with targeted locationId
      const list = cart.map(c => ({ productId: c.productId, quantity: c.quantity }));
      await onExecuteCheckout(list, targetDest, transactionType, sourceLocationId);

      setSuccessMessage(`Successfully committed transaction ledger record. Updated offline stock pools specifically at site node: ${sitePrefixName}.`);
      setCart([]);
      setProjectDestination('');
      setTransactionType('CHECKOUT');
      
      // Force refreshing state lists locally
      const updatedEntries = await dbAdapter.getLedgerEntries();
      setLedgerEntries(updatedEntries);
    } catch (err: any) {
      setErrorMessage(`SQLite Rollback: Execution aborted. ${err.message}`);
    }
  };

  return (
    <div id="transactions-console" className="space-y-stack-lg max-w-7xl mx-auto">
      
      {/* SECTION HEADER */}
      <div>
        <h2 className="font-headline-md text-headline-md font-bold text-on-surface">Material Transactions Console</h2>
        <p className="text-xs text-on-surface-variant opacity-75 mt-0.5">Prepare multi-item material records locked inside secure transactional blocks</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        {/* LEFT COLUMN: DYNAMIC CHECKOUT TERMINAL WORKBENCH (7 COLS) */}
        <section className="lg:col-span-7 bg-surface-container border border-outline-variant p-5 rounded-sm space-y-4">
          <div className="flex justify-between items-center border-b border-outline-variant/30 pb-3">
            <div className="flex items-center gap-2 text-primary font-bold">
              <ShoppingCart size={16} />
              <h3 className="text-sm uppercase tracking-wider font-sans">Material Terminal Workbench</h3>
            </div>
            
            {/* Toggle checkout or receive */}
            <div className="flex gap-1 bg-surface-container-low p-1 rounded-sm border border-outline-variant/50 text-xs">
              <button
                id="toggle-checkout"
                type="button"
                onClick={() => {
                  setTransactionType('CHECKOUT');
                  setCart([]);
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className={`px-3 py-1 font-bold rounded-sm ${transactionType === 'CHECKOUT' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                CHECKOUT
              </button>
              <button
                id="toggle-restock"
                type="button"
                onClick={() => {
                  setTransactionType('RESTOCK');
                  setCart([]);
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className={`px-3 py-1 font-bold rounded-sm ${transactionType === 'RESTOCK' ? 'bg-secondary text-on-secondary' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                RESTOCK
              </button>
            </div>
          </div>

          {/* SOURCE INVENTORY SITE ORIGIN select dropdown */}
          <div className="bg-surface-container-high p-4 rounded-sm border border-outline-variant/30 space-y-1.5 text-xs text-on-surface">
            <label className="block text-[11px] font-bold text-on-surface-variant uppercase tracking-widest">
              {transactionType === 'CHECKOUT' ? 'SOURCE INVENTORY SITE ORIGIN *' : 'TARGET RECEIVE POOL SITE *'}
            </label>
            <select
              className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 focus:ring-1 focus:ring-primary text-xs font-bold text-on-surface cursor-pointer"
              value={sourceLocationId}
              onChange={(e) => {
                setSourceLocationId(e.target.value);
                setCart([]); // Clear cart to avoid site mixing errors
                setErrorMessage('');
                setSuccessMessage('');
              }}
              required
            >
              {locations.map(loc => (
                <option key={loc.id} value={loc.id}>{loc.name} ({loc.code})</option>
              ))}
            </select>
            <p className="text-[10px] text-on-surface-variant/60 leading-normal">
              {transactionType === 'CHECKOUT' 
                ? 'Deducts physical stock exclusively from this warehouse node. Note: switching warehouses resets the checkout cart.' 
                : 'Deposits physical stock exclusively into this warehouse node. Note: switching warehouses resets the restock cart.'}
            </p>
          </div>

          {/* Line item appending form */}
          <form onSubmit={handleAddToCheckoutCart} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-3 bg-surface-container-high rounded-sm border border-outline-variant/30 text-xs text-on-surface">
            {/* Pick product */}
            <div className="sm:col-span-6">
              <label className="block text-[10px] font-bold text-on-surface-variant mb-1 uppercase tracking-widest">Select Item Spec</label>
              <select
                className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-1.5 px-3 focus:ring-1 focus:ring-primary text-on-surface text-xs text-ellipsis cursor-pointer"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value ? Number(e.target.value) : '')}
                required
              >
                <option value="">-- Choose Part Catalog SKU --</option>
                {products.map(p => {
                  const siteQty = ledgerEntries.find(e => e.product_id === p.id && e.location_id === sourceLocationId)?.available_stock ?? 0;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.sku} | {p.name} [site stock: {siteQty} {p.unit}]
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Input Quantity */}
            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold text-on-surface-variant mb-1 uppercase tracking-widest">Quantity</label>
              <input
                type="number"
                min={0.1}
                step="any"
                className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-1.5 px-3 focus:ring-1 focus:ring-primary text-on-surface font-mono text-center text-xs"
                value={checkoutQuantity === 0 ? '' : checkoutQuantity}
                onChange={(e) => setCheckoutQuantity(parseFloat(e.target.value) || 0)}
              />
            </div>

            {/* Submit line button */}
            <div className="sm:col-span-3">
              <button
                id="btn-add-line-item"
                type="submit"
                className="w-full bg-primary/20 hover:bg-primary/30 border border-primary/40 text-primary py-1.5 px-2 rounded-sm font-label-caps text-[10px] tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all text-center font-bold"
              >
                <Plus size={12} />
                + ADD LINE
              </button>
            </div>
          </form>

          {/* Quick Item details readout helper */}
          {selectedProduct && (
            <div className="bg-surface-container-lowest p-2 rounded-sm border border-outline-variant/20 flex justify-between items-center text-[10px]">
              <span className="text-on-surface-variant">
                Detail specification: <strong className="text-on-surface italic font-sans">{selectedProduct.specification}</strong>
              </span>
              <span className={`font-mono px-2 py-0.5 rounded-sm ${selectedProductSiteStock <= selectedProduct.minimum_safety_level ? 'text-error bg-error/15' : 'text-secondary bg-secondary/15'}`}>
                Design Site Stock: {selectedProductSiteStock} {selectedProduct.unit} (Min limit: {selectedProduct.minimum_safety_level})
              </span>
            </div>
          )}

          {/* ACTIVE DISPATCH CART */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Pending Dispatch Lines list</label>
            
            <div className="border border-outline-variant/40 rounded-sm divide-y divide-outline-variant/30 overflow-hidden max-h-64 overflow-y-auto">
              {cart.length > 0 ? (
                cart.map((line, idx) => (
                  <div key={idx} className="bg-surface-container-high px-4 py-3 flex items-center justify-between text-xs hover:bg-white/[0.01]">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-primary font-bold text-[11px]">{line.product.sku}</span>
                        <strong className="text-on-surface font-semibold text-xs">{line.product.name}</strong>
                      </div>
                      <p className="text-[10px] text-on-surface-variant italic font-sans">{line.product.specification}</p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="font-mono text-sm font-extrabold text-on-surface"> {line.quantity} </span>
                        <span className="text-[10px] text-on-surface-variant"> {line.product.unit} </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromCart(idx)}
                        className="text-on-surface-variant hover:text-error hover:bg-error/10 p-1.5 rounded-sm transition-colors"
                        title="Remove line item"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="bg-surface-container-high p-8 text-center text-on-surface-variant/70 text-xs">
                  Dispatch queue is currently empty. Append material line items above.
                </div>
              )}
            </div>
          </div>

          {/* ERROR / SUCCESS FEEDBACK */}
          {errorMessage && (
            <div className="bg-error/15 border border-error/30 text-error p-3 rounded-sm text-xs font-semibold flex items-start gap-2">
              <span className="material-symbols-outlined text-sm shrink-0" data-icon="report">report</span>
              <p>{errorMessage}</p>
            </div>
          )}
          {successMessage && (
            <div className="bg-secondary/15 border border-secondary/30 text-secondary p-3 rounded-sm text-xs font-semibold flex items-start gap-2">
              <span className="material-symbols-outlined text-sm shrink-0" data-icon="check_circle">check_circle</span>
              <p>{successMessage}</p>
            </div>
          )}

          {/* FINAL TRANSACTION COMMIT TRIGGER */}
          <form onSubmit={handleExecuteTransactionSubmit} className="space-y-3 pt-3 border-t border-outline-variant/30 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">
                {transactionType === 'CHECKOUT' ? 'Amusement Ride Project / Bay Destination *' : 'Receive Location / Delivery Vendor *'}
              </label>
              <input
                type="text"
                placeholder={transactionType === 'CHECKOUT' ? 'e.g. Rollercoaster Steel Chassis Assembly (Bay D)' : 'e.g. Apex Bay B Delivery Deck / Steel Corp Ltd'}
                className="w-full bg-surface-container-low border border-outline-variant rounded-sm py-2 px-3 text-xs text-on-surface placeholder:text-on-surface-variant/40 focus:ring-1 focus:ring-primary"
                value={projectDestination}
                onChange={(e) => setProjectDestination(e.target.value)}
                required
              />
            </div>

            <div className="flex gap-4">
              <button
                id="btn-clear-cart"
                type="button"
                onClick={() => {
                  setCart([]);
                  setErrorMessage('');
                  setSuccessMessage('');
                }}
                className="border border-outline-variant hover:bg-surface-bright text-on-surface-variant font-label-caps text-label-caps px-4 py-2 flex-grow-0 rounded-sm"
              >
                CLEAR ALL
              </button>
              
              <button
                id="btn-commit-batch"
                type="submit"
                disabled={cart.length === 0}
                className={`flex-1 font-label-caps text-label-caps py-2.5 shadow-sm flex items-center justify-center gap-2 rounded-sm transition-all text-xs font-black select-none ${
                  cart.length === 0 
                  ? 'bg-surface-container-high border border-outline-variant/30 text-on-surface-variant cursor-not-allowed' 
                  : transactionType === 'CHECKOUT' 
                  ? 'bg-primary text-on-primary hover:opacity-95' 
                  : 'bg-secondary text-on-secondary hover:opacity-95'
                }`}
              >
                <ShieldCheck size={14} />
                COMMIT OFFLINE TRANSACTION
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT COLUMN: DETAILED TRANSACTIONS HIGH LEVEL RELATIONAL HISTORY (5 COLS) */}
        <section className="lg:col-span-5 bg-surface-container border border-outline-variant p-5 rounded-sm space-y-4 h-full">
          <div className="flex justify-between items-center border-b border-outline-variant/30 pb-3">
            <div className="flex items-center gap-2 text-on-surface font-bold">
              <Calendar size={16} />
              <h3 className="text-sm uppercase tracking-wider font-sans">SQLite Transaction Log</h3>
            </div>
            <span className="text-[10px] bg-surface-container-high px-2 py-0.5 rounded-sm text-on-surface-variant font-mono">
              Live SQLite Rows
            </span>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto scrollbar-hide">
            {transactionsJoined.length > 0 ? (
              transactionsJoined.map((tx) => {
                const isCheckout = tx.transaction_type === 'CHECKOUT';
                const isRestock = tx.transaction_type === 'RESTOCK';
                
                let accentBorder = "border-l-4 border-l-tertiary";
                let typeBadge = "bg-tertiary/15 text-tertiary border-tertiary/30";
                
                if (isCheckout) {
                  accentBorder = "border-l-4 border-l-primary";
                  typeBadge = "bg-primary/15 text-primary border-primary/30";
                } else if (isRestock) {
                  accentBorder = "border-l-4 border-l-secondary";
                  typeBadge = "bg-secondary/15 text-secondary border-secondary/30";
                }

                // Format timestamp
                let readableTime = 'Just now';
                if (tx.created_at) {
                  try {
                    readableTime = new Date(tx.created_at).toLocaleString();
                  } catch (e) {
                    readableTime = tx.created_at;
                  }
                }

                return (
                  <div key={tx.id} className={`bg-surface-container-high rounded-sm border-y border-r border-outline-variant/50 p-3 h-auto ${accentBorder} flex flex-col gap-2`}>
                    <div className="flex justify-between items-start">
                      <div className="space-y-0.5">
                        <span className={`inline-block px-2 text-[8px] font-black tracking-widest border rounded-sm mb-1 ${typeBadge}`}>
                          {tx.transaction_type}
                        </span>
                        <h4 className="text-xs font-bold text-on-surface leading-tight break-words">{tx.project_destination}</h4>
                      </div>
                      <span className="text-[10px] text-on-surface-variant/70 whitespace-nowrap font-mono">{readableTime}</span>
                    </div>

                    <div className="p-2 bg-surface-container-lowest/55 rounded-sm border border-outline-variant/20 text-xs">
                      <p className="text-[10px] font-semibold text-on-surface-variant border-b border-outline-variant/10 pb-1 uppercase tracking-widest">
                        Payload Sum: {tx.total_parts} {tx.total_parts > 1 ? 'items' : 'item'}
                      </p>
                      <p className="text-xs text-on-surface italic mt-1 leading-relaxed font-sans">{tx.items_summary}</p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-on-surface-variant text-xs opacity-60">
                No stock checkpoints recorded inside the SQLite transaction table yet. Add or request stock above.
              </div>
            )}
          </div>
        </section>
      </div>

    </div>
  );
}
