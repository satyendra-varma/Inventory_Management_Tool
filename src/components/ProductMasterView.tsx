/**
 * ProductMasterView.tsx
 * High-fidelity Master Engineering Configuration and Schema Catalog.
 * Connects directly to the underlying SQLite database adapter for CRUD services on product specifications.
 */

import React, { useState, useEffect } from 'react';
import { Product } from '../types';
import { dbAdapter } from '../db/sqliteAdapter';
import { 
  Plus, 
  Search, 
  Barcode, 
  Trash2, 
  Edit3, 
  X, 
  GripVertical, 
  ChevronDown, 
  SlidersHorizontal,
  RefreshCw
} from 'lucide-react';

interface ProductMasterViewProps {
  products: Product[];
  onRefresh: () => Promise<void>;
}

export function ProductMasterView({ products, onRefresh }: ProductMasterViewProps) {
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentProduct, setCurrentProduct] = useState<Product | null>(null);

  // Custom Delete Confirmation Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Form State
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [name, setName] = useState('');
  const [specification, setSpecification] = useState('');
  const [unit, setUnit] = useState('EA');
  const [minimumSafetyLevel, setMinimumSafetyLevel] = useState<number>(0);

  // Interactive UI configurations
  const [searchTerm, setSearchTerm] = useState('');
  const [wedgeScan, setWedgeScan] = useState(true);
  const [operationMessage, setOperationMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Open helper with clean state
  const handleOpenRegisterNew = () => {
    setCurrentProduct(null);
    setSku('SYS-');
    setCategory('');
    setName('');
    setSpecification('');
    setUnit('EA');
    setMinimumSafetyLevel(0);
    setOperationMessage(null);
    setIsModalOpen(true);
  };

  // Open helper with populated edit data
  const handleEditSelect = (product: Product) => {
    setCurrentProduct(product);
    setSku(product.sku);
    setCategory(product.category);
    setName(product.name);
    setSpecification(product.specification);
    setUnit(product.unit);
    setMinimumSafetyLevel(product.minimum_safety_level);
    setOperationMessage(null);
    setIsModalOpen(true);
    console.log('[ProductMaster] Loading existing product for modification:', product);
  };

  // Close helper
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCurrentProduct(null);
    setOperationMessage(null);
  };

  // Triggered on form submit for either creation or updating
  const handleCreateOrUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validations
    if (!sku.trim()) {
      setOperationMessage({ type: 'error', text: 'Catalog requirement: System SKU is required.' });
      return;
    }
    if (!category.trim() || category === 'Select Classification...') {
      setOperationMessage({ type: 'error', text: 'Catalog requirement: Classification group category is required.' });
      return;
    }
    if (!name.trim()) {
      setOperationMessage({ type: 'error', text: 'Catalog requirement: Product Nomenclature name is required.' });
      return;
    }

    const payload: Omit<Product, 'id'> & { id?: number } = {
      sku: sku.trim(),
      category: category.trim(),
      name: name.trim(),
      specification: specification.trim(),
      unit,
      minimum_safety_level: Number(minimumSafetyLevel) || 0,
      current_stock: currentProduct ? (currentProduct.current_stock ?? 0) : 0,
      is_active: currentProduct ? (currentProduct.is_active ?? true) : true,
      ...(currentProduct ? { id: currentProduct.id } : {})
    };

    try {
      console.log('[ProductMaster] Committing design payload formulation to persistence service:', payload);
      await dbAdapter.upsertProduct(payload);
      
      // Update UI state & close
      await onRefresh();
      setIsModalOpen(false);
      setCurrentProduct(null);
      console.log('[ProductMaster] Successful specification record commit completed.');
    } catch (err: any) {
      console.error('[ProductMaster] Error during database upsert mutation:', err);
      setOperationMessage({ type: 'error', text: `Database error: ${err.message || 'Operation failed'}` });
    }
  };

  // Triggered on raw delete trigger execution (opens verification modal)
  const handleDeleteProduct = (id: number) => {
    const targetProduct = products.find(p => p.id === id);
    if (targetProduct) {
      setProductToDelete(targetProduct);
      setIsDeleteModalOpen(true);
    }
  };

  const handleConfirmDelete = async () => {
    if (productToDelete) {
      try {
        console.log('[ProductMaster] Soft deleting/deactivating product SKU:', productToDelete.sku);
        await dbAdapter.upsertProduct({
          ...productToDelete,
          is_active: false
        });
        await onRefresh();
        setIsDeleteModalOpen(false);
        setProductToDelete(null);
      } catch (err: any) {
        console.error('[ProductMaster] Soft deactivation process failed:', err);
        alert(`Failed to deactivate SKU: ${err.message || 'database error'}`);
      }
    }
  };

  // Filtered master catalog list matching the active search inputs
  const filteredProducts = products.filter(product => {
    if (product.is_active === false) return false;

    const term = searchTerm.toLowerCase();
    return (
      product.sku.toLowerCase().includes(term) ||
      product.name.toLowerCase().includes(term) ||
      product.category.toLowerCase().includes(term) ||
      product.specification.toLowerCase().includes(term)
    );
  });

  return (
    <div className="flex-1 flex flex-col h-full bg-background" id="product-master-catalog-view">
      
      {/* 1. Header Navigation & Command Panel */}
      <header className="bg-surface border-b border-outline-variant h-16 flex justify-between items-center px-6 md:px-8 shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="font-headline-md text-headline-md text-on-surface font-semibold tracking-tight">Master Engineering Configuration</h2>
        </div>
        
        <div className="flex items-center gap-stack-md">
          {/* Header Live Search input matching layout specification */}
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant w-[18px] h-[18px] pointer-events-none" />
            <input 
              type="text"
              placeholder="Search SKU or Definition..."
              className="bg-background border border-outline-variant text-on-surface text-body-sm pl-10 pr-4 py-1.5 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none w-[280px] transition-all group-hover:border-outline placeholder:text-outline"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Wedge scan toggle state implementation */}
          <div className="flex items-center gap-stack-sm bg-surface-container py-1.5 px-3 rounded border border-outline-variant">
            <span className="font-label-caps text-label-caps text-on-surface-variant select-none">WEDGE SCAN</span>
            <button 
              onClick={() => setWedgeScan(!wedgeScan)}
              className="w-8 h-4 bg-primary/20 rounded-full relative focus:outline-none transition-colors duration-200"
            >
              <div className={`w-3 h-3 rounded-full absolute top-0.5 shadow-[0_0_4px_rgba(173,198,255,0.8)] transition-all duration-200 ${wedgeScan ? 'bg-primary right-0.5' : 'bg-outline-variant left-0.5'}`}></div>
            </button>
            <span className={`font-label-caps text-label-caps selection:bg-transparent ${wedgeScan ? 'text-primary' : 'text-on-surface-variant'}`}>
              {wedgeScan ? 'ON' : 'OFF'}
            </span>
          </div>

          {/* Catalog Register Trigger Button */}
          <button 
            onClick={handleOpenRegisterNew}
            className="bg-inverse-primary hover:bg-primary-container text-white px-4 py-1.5 rounded font-tabular-nums text-tabular-nums flex items-center gap-2 transition-colors border border-transparent font-medium cursor-pointer"
          >
            <Plus className="w-[18px] h-[18px]" />
            Register New Master SKU
          </button>
        </div>
      </header>

      {/* 2. Main Catalog Workspaces */}
      <div className="flex-1 overflow-auto p-6 md:p-8">
        <div className="mb-stack-lg flex justify-between items-end">
          <div>
            <h3 className="font-display text-display text-on-surface">Material Schema Catalog</h3>
            <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">Define standard components and part tracking thresholds.</p>
          </div>
          <div className="font-label-caps text-label-caps text-on-surface-variant bg-surface-container border border-outline-variant px-3 py-1.5 rounded flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>ACTIVE MONITORED RECORDS: {filteredProducts.length}</span>
          </div>
        </div>

        {/* 3. Main Specification Table Grid */}
        <div className="border border-outline-variant rounded bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-surface-variant border-b border-outline-variant text-on-surface-variant font-label-caps text-label-caps uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold w-12 text-center"></th>
                  <th className="px-4 py-3 font-semibold">System SKU</th>
                  <th className="px-4 py-3 font-semibold">Component Category</th>
                  <th className="px-4 py-3 font-semibold">Description Name</th>
                  <th className="px-4 py-3 font-semibold">Engineering Specifications</th>
                  <th className="px-4 py-3 font-semibold">Unit</th>
                  <th className="px-4 py-3 font-semibold">Safety Threshold</th>
                  <th className="px-4 py-3 font-semibold text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="font-tabular-nums text-tabular-nums text-on-surface">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-on-surface-variant bg-surface-container-lowest/30">
                      <p className="font-medium text-base mb-1">No material specifications detected</p>
                      <p className="text-xs">Adjust search query syntax or click "Register New Master SKU" above.</p>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr 
                      key={product.id} 
                      className="border-b border-outline-variant/50 hover:bg-surface-variant/30 even:bg-white/[0.01] h-12 transition-colors duration-150"
                    >
                      <td className="px-4 py-2 text-center text-outline cursor-grab">
                        <GripVertical className="w-4 h-4 text-outline-variant inline" />
                      </td>
                      <td className="px-4 py-2 font-mono text-primary font-semibold select-all">
                        {product.sku}
                      </td>
                      <td className="px-4 py-2">
                        <span className="bg-surface-container border border-outline-variant px-2.5 py-0.5 rounded text-xs text-on-surface font-medium">
                          {product.category}
                        </span>
                      </td>
                      <td className="px-4 py-2 font-medium">
                        {product.name}
                      </td>
                      <td className="px-4 py-2 text-on-surface-variant whitespace-normal max-w-sm font-normal text-xs">
                        {product.specification || 'N/A'}
                      </td>
                      <td className="px-4 py-2 text-on-surface-variant uppercase text-xs font-semibold">
                        {product.unit}
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-1.5 h-1.5 rounded-full ${
                            product.minimum_safety_level > 100 ? 'bg-secondary' : 'bg-tertiary'
                          }`}></div>
                          <span>{product.minimum_safety_level.toLocaleString()}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-right pr-6">
                        <button 
                          id={`edit-product-${product.id}`}
                          onClick={() => handleEditSelect(product)}
                          className="text-on-surface-variant hover:text-primary transition-colors p-1.5 hover:bg-surface-bright rounded mr-1"
                          title="Edit Specification Matrix"
                        >
                          <Edit3 className="w-[18px] h-[18px]" />
                        </button>
                        <button 
                          id={`delete-product-${product.id}`}
                          onClick={() => handleDeleteProduct(product.id)}
                          className="text-on-surface-variant hover:text-error transition-colors p-1.5 hover:bg-error-container/20 rounded"
                          title="Purge Specification"
                        >
                          <Trash2 className="w-[18px] h-[18px]" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. Overlay Modal: Register / Edit Material Specification Matrix */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 md:p-6 transition-opacity duration-200"
          onClick={handleCloseModal}
        >
          <div 
            className="bg-surface-variant border border-outline-variant shadow-2xl rounded w-full max-w-2xl flex flex-col overflow-hidden transition-all duration-200 scale-100"
            onClick={(e) => e.stopPropagation()}
            id="register-material-specification-modal"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 className="font-headline-md text-headline-md text-on-surface font-semibold">
                {currentProduct ? 'Modify Material Specification Matrix' : 'Register Material Specification Matrix'}
              </h3>
              <button 
                onClick={handleCloseModal}
                className="text-on-surface-variant hover:text-on-surface focus:outline-none p-1 rounded hover:bg-surface-bright"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Container */}
            <form onSubmit={handleCreateOrUpdateProduct}>
              {/* Modal Body */}
              <div className="p-6 flex flex-col gap-6 bg-surface">
                
                {operationMessage && (
                  <div className={`p-3 rounded text-xs font-semibold ${
                    operationMessage.type === 'error' ? 'bg-error-container/20 text-error border border-error/30' : 'bg-secondary-container/20 text-secondary border border-secondary/30'
                  }`}>
                    {operationMessage.text}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  {/* Field 1: SKU */}
                  <div className="flex flex-col gap-2">
                    <label className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-wider block">Part SKU</label>
                    <div className="relative">
                      <input 
                        type="text"
                        className="w-full bg-background border border-outline-variant text-primary font-mono text-tabular-nums pl-3 pr-10 py-2 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none font-bold"
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder="SYS-8890"
                        required
                      />
                      <Barcode className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 text-primary animate-pulse" />
                    </div>
                  </div>

                  {/* Field 2: Classification Group Category */}
                  <div className="flex flex-col gap-2">
                    <label className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-wider block">Classification Group</label>
                    <div className="relative">
                      <select 
                        className="w-full bg-background border border-outline-variant text-on-surface text-body-sm pl-3 pr-10 py-2 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none appearance-none cursor-pointer"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        required
                      >
                        <option value="">Select Classification...</option>
                        <option value="Structural">Structural</option>
                        <option value="Alloys">Alloys</option>
                        <option value="Hydraulics">Hydraulics</option>
                        <option value="Assemblies">Assemblies</option>
                        <option value="Fasteners">Fasteners</option>
                        <option value="Bearings">Bearings</option>
                        <option value="Electrical">Electrical</option>
                        <option value="Raw Material">Raw Material</option>
                      </select>
                      <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Field 3: Product Nomenclature Title */}
                <div className="flex flex-col gap-1">
                  <label className="font-label-caps text-label-caps text-on-surface-variant uppercase">Product Catalog Nomenclature</label>
                  <input 
                    type="text"
                    className="w-full bg-background border border-outline-variant text-on-surface text-body-sm px-3 py-2 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                    placeholder="e.g. Hex Bolt, Grade 8"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                {/* Field 4: Dimensional Tolerances Textarea */}
                <div className="flex flex-col gap-1">
                  <label className="font-label-caps text-label-caps text-on-surface-variant uppercase">Dimensional Matrix / Tolerances</label>
                  <textarea 
                    className="w-full bg-background border border-outline-variant text-on-surface text-body-sm px-3 py-2 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
                    placeholder="Define physical specifications (e.g. M12 x 1.75 x 50mm, Zinc Plating specs)"
                    rows={2}
                    value={specification}
                    onChange={(e) => setSpecification(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  {/* Field 5: Packaging Units Option dropdown */}
                  <div className="flex flex-col gap-2">
                    <label className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-wider block">Standard Packaging Metric</label>
                    <div className="relative">
                      <select 
                        className="w-full bg-background border border-outline-variant text-on-surface text-body-sm pl-3 pr-10 py-2 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none appearance-none cursor-pointer"
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                      >
                        <option value="EA">EA (Each)</option>
                        <option value="BX">BX (Box)</option>
                        <option value="FT">FT (Feet)</option>
                        <option value="KG">KG (Kilogram)</option>
                        <option value="length">Length</option>
                        <option value="unit">Unit</option>
                        <option value="pcs">Pieces</option>
                      </select>
                      <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
                    </div>
                  </div>

                  {/* Field 6: Reorder Warning Alert levels */}
                  <div className="flex flex-col gap-2 overflow-visible">
                    <label className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-wider block whitespace-nowrap overflow-visible" title="Minimum System Reorder Alert Point">Minimum System Reorder Alert Point</label>
                    <input 
                      type="number"
                      className="w-full bg-background border border-outline-variant text-on-surface text-tabular-nums px-3 py-2 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                      placeholder="0"
                      value={minimumSafetyLevel}
                      onChange={(e) => setMinimumSafetyLevel(Number(e.target.value))}
                      min={0}
                    />
                  </div>
                </div>
              </div>

              {/* Modal Footer Controls */}
              <div className="px-6 py-4 border-t border-outline-variant bg-surface-container flex justify-end gap-3">
                <button 
                  type="button"
                  onClick={handleCloseModal}
                  className="bg-transparent border border-outline-variant text-on-surface hover:bg-surface-variant px-4 py-2 rounded font-tabular-nums text-tabular-nums transition-colors cursor-pointer"
                >
                  Cancel Execution
                </button>
                <button 
                  type="submit"
                  className="bg-inverse-primary hover:bg-primary-container text-white px-4 py-2 rounded font-tabular-nums text-tabular-nums transition-colors shadow-sm font-semibold cursor-pointer"
                >
                  Commit Definition Matrix
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Custom Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div 
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 md:p-6 transition-opacity duration-200"
          onClick={() => {
            setIsDeleteModalOpen(false);
            setProductToDelete(null);
          }}
        >
          <div 
            className="bg-surface-variant border border-outline-variant shadow-2xl rounded w-full max-w-md flex flex-col overflow-hidden transition-all duration-200 scale-100"
            onClick={(e) => e.stopPropagation()}
            id="delete-specification-confirmation-modal"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-outline-variant flex justify-between items-center bg-surface-container">
              <h3 className="font-headline-md text-headline-md text-on-surface font-semibold">
                Confirm Master SKU Record Deletion
              </h3>
              <button 
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setProductToDelete(null);
                }}
                className="text-on-surface-variant hover:text-on-surface focus:outline-none p-1 rounded hover:bg-surface-bright"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 flex flex-col gap-4 bg-surface text-on-surface">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded bg-error/10 text-error flex items-center justify-center shrink-0 border border-error/20">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-sm">Deactivating Master Definition SKU:</p>
                  <p className="font-mono text-xs text-primary font-bold mt-1 bg-surface-container px-2 py-1 rounded inline-block">
                    {productToDelete?.sku} - {productToDelete?.name}
                  </p>
                </div>
              </div>
              <p className="text-body-sm text-on-surface-variant leading-relaxed">
                Are you sure you want to deactivate this item? Removing this SKU definition from the active master catalog can disrupt historical ledger and tracking logs.
              </p>
            </div>

            {/* Modal Footer Controls */}
            <div className="px-6 py-4 border-t border-outline-variant bg-surface-container flex justify-end gap-3">
              <button 
                type="button"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setProductToDelete(null);
                }}
                className="bg-transparent border border-outline-variant text-on-surface hover:bg-surface-variant px-4 py-2 rounded font-tabular-nums text-tabular-nums transition-colors cursor-pointer"
              >
                Cancel Execution
              </button>
              <button 
                type="button"
                id="confirm-delete-action"
                onClick={handleConfirmDelete}
                className="bg-error hover:bg-error-container text-white px-4 py-2 rounded font-tabular-nums text-tabular-nums transition-colors shadow-sm font-semibold cursor-pointer"
              >
                Confirm Purge
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
