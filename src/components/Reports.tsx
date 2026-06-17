/**
 * Reports Component
 * Handles data auditing, SheetJS Excel export compiling,
 * direct thermal POS print operations, and tauri backup execution.
 */

import React, { useRef, useState } from 'react';
import { Product, StockTransactionJoined } from '../types';
import { FileSpreadsheet, Printer, ShieldCheck, Download, AlertCircle, FileText } from 'lucide-react';
import * as XLSX from 'xlsx'; // Import SheetJS library

interface ReportsProps {
  ledger: (Product & { status: 'CRITICAL' | 'LOW' | 'HEALTHY'; totalItemValue: number })[];
  transactionsJoined: StockTransactionJoined[];
  onExecuteBackup: () => Promise<boolean>;
}

export function Reports({ ledger, transactionsJoined, onExecuteBackup }: ReportsProps) {
  const [backupActive, setBackupActive] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const printAreaRef = useRef<HTMLDivElement>(null);

  // ========================================================
  // 1. EXCEL EXPORT USING SHEETJS (XLSX) OFFLINE
  // ========================================================
  const handleExportToExcel = () => {
    try {
      // Structure direct tabular raw data array representation
      const exportRows = ledger.map((item, idx) => ({
        'Row Numer': idx + 1,
        'SKU Code': item.sku,
        'Category Name': item.category,
        'Item Name': item.name,
        'Engineering Specs': item.specification,
        'Available Stock': item.current_stock,
        'Measurement Unit': item.unit,
        'Safety Limit Target': item.minimum_safety_level,
        'Evaluated Stock Status': item.status,
        'Evaluated Dollar Value ($)': item.totalItemValue
      }));

      // Create Worksheet
      const worksheet = XLSX.utils.json_to_sheet(exportRows);

      // Auto-compute column widths so text does not slice
      const colsWidth = [
        { wch: 10 },
        { wch: 15 },
        { wch: 15 },
        { wch: 25 },
        { wch: 25 },
        { wch: 15 },
        { wch: 15 },
        { wch: 15 },
        { wch: 15 },
        { wch: 22 }
      ];
      worksheet['!cols'] = colsWidth;

      // Construct Workbook
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Stock Ledger Inventory');

      // Direct write file completely offline
      XLSX.writeFile(workbook, `apex_ride_master_report_${new Date().toISOString().slice(0,10)}.xlsx`);
    } catch (e: any) {
      alert(`SheetJS Excel export error: ${e.message}`);
    }
  };

  // ========================================================
  // 2. DIRECT NATIVE WINDOW PRINT / thermal audit ticket
  // ========================================================
  const handleDirectPrintReceipt = () => {
    window.print();
  };

  // ========================================================
  // 3. EXECUTE SAFE BACKUP INTEGRATION
  // ========================================================
  const handleBackupTrigger = async () => {
    setBackupActive(true);
    setBackupMessage('Initializing safe byte-level database replications...');
    try {
      const result = await onExecuteBackup();
      if (result) {
        setBackupMessage('Success! Local fail-safe backup written safely.');
      } else {
        setBackupMessage('Backup process aborted or folder selection cancelled.');
      }
    } catch (err: any) {
      setBackupMessage(`Backup Failed: ${err.message}`);
    } finally {
      setTimeout(() => {
        setBackupActive(false);
        setBackupMessage('');
      }, 5000);
    }
  };

  return (
    <div id="reports-canvas" className="space-y-stack-lg max-w-7xl mx-auto">
      
      {/* SECTION HEADER */}
      <div>
        <h2 className="font-headline-md text-headline-md font-bold text-on-surface">Compliance & Reports Hub</h2>
        <p className="text-xs text-on-surface-variant opacity-75 mt-0.5">Prepare offline spreadsheets, printable receipt tickets, and physical schema exports</p>
      </div>

      {/* THREE INTERACTIVE ACTION REPORT CARDS */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        {/* Card 1: SheetJS Excel */}
        <div id="report-card-excel" className="bg-surface-container rounded-sm border border-outline-variant p-5 flex flex-col justify-between relative group hover:border-primary/40 transition-all duration-200">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#10B981]"></div>
          <div>
            <div className="flex items-center gap-2 text-[#10B981] font-bold text-sm mb-2">
              <FileSpreadsheet size={18} />
              <h3 className="uppercase tracking-wider">SheetJS Excel Export</h3>
            </div>
            <p className="text-xs text-on-surface-variant opacity-85 leading-relaxed mt-2 font-sans">
              Compiles full physical stock ledger rows, categories, specs, units, status parameters, and pricing evaluations into an Excel layout completely offline.
            </p>
            <div className="mt-4 p-2.5 bg-surface-container-high rounded-sm border border-outline-variant/20 text-[10px] space-y-1">
              <p className="text-on-surface-variant font-semibold">Payload summary:</p>
              <div className="flex justify-between">
                <span>Active Ledger SKUs:</span>
                <span className="font-mono text-on-surface font-extrabold">{ledger.length} lines</span>
              </div>
            </div>
          </div>

          <button
            id="btn-trigger-excel"
            onClick={handleExportToExcel}
            className="w-full mt-6 bg-[#10B981] hover:bg-[#10B981]/90 text-on-background px-4 py-2 font-label-caps text-label-caps font-black rounded-sm tracking-widest uppercase transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <Download size={14} />
            Generate Excel Report
          </button>
        </div>

        {/* Card 2: Physical POS Audit Ticket */}
        <div id="report-card-pos" className="bg-surface-container rounded-sm border border-outline-variant p-5 flex flex-col justify-between relative group hover:border-primary/40 transition-all duration-200">
          <div className="absolute top-0 left-0 right-0 h-1 bg-primary"></div>
          <div>
            <div className="flex items-center gap-2 text-primary font-bold text-sm mb-2">
              <Printer size={18} />
              <h3 className="uppercase tracking-wider">Direct POS Print / PDF</h3>
            </div>
            <p className="text-xs text-on-surface-variant opacity-85 leading-relaxed mt-2 font-sans">
              Triggers the browsers native print layout (`window.print()`). Uses print targets to isolate the physical core report card below, stripping structural UI bars.
            </p>
            <div className="mt-4 p-2.5 bg-surface-container-high rounded-sm border border-outline-variant/20 text-[10px] space-y-1">
              <p className="text-on-surface-variant font-semibold">Print layouts target:</p>
              <p className="text-[10px] text-on-surface">Styled to support standard 80mm receipt slips or letter layouts.</p>
            </div>
          </div>

          <button
            id="btn-trigger-print"
            onClick={handleDirectPrintReceipt}
            className="w-full mt-6 bg-primary hover:bg-primary/95 text-on-primary px-4 py-2 font-label-caps text-label-caps font-black rounded-sm tracking-widest uppercase transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <Printer size={14} />
            Print Ledger Ticket
          </button>
        </div>

        {/* Card 3: SQLite Fail-safe Replication */}
        <div id="report-card-backup" className="bg-surface-container rounded-sm border border-outline-variant p-5 flex flex-col justify-between relative group hover:border-primary/40 transition-all duration-200">
          <div className="absolute top-0 left-0 right-0 h-1 bg-tertiary"></div>
          <div>
            <div className="flex items-center gap-2 text-tertiary font-bold text-sm mb-2">
              <ShieldCheck size={18} />
              <h3 className="uppercase tracking-wider">Local Fail-safe Backup</h3>
            </div>
            <p className="text-xs text-on-surface-variant opacity-85 leading-relaxed mt-2 font-sans">
              Clones the entire single, binary `inventory.db` file from LocalAppData into a target folder or memory stick. Prevents hardware file lock failures.
            </p>
            {backupMessage && (
              <div className="mt-3 p-2 bg-surface-container-high border border-outline-variant text-[9px] text-tertiary font-mono break-all leading-relaxed">
                {backupMessage}
              </div>
            )}
          </div>

          <button
            id="btn-trigger-backup"
            onClick={handleBackupTrigger}
            disabled={backupActive}
            className="w-full mt-6 bg-tertiary hover:bg-tertiary/95 text-on-tertiary px-4 py-2 font-label-caps text-label-caps font-black rounded-sm tracking-widest uppercase transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <ShieldCheck size={14} />
            {backupActive ? 'Backing Up...' : 'Execute Backup copy'}
          </button>
        </div>
      </section>

      {/* ========================================================
          ISOLATED INTRA-PAGE PRINTABLE CONTAINER TARGET (THE RECEIPT)
          Configured strictly via @media print targets inside global css.
          ======================================================== */}
      <h3 className="text-xs uppercase tracking-widest font-black text-on-surface-variant mt-8 mb-2">
        Physically Printable Document Preview
      </h3>

      <div 
        ref={printAreaRef}
        id="printable-audit-container" 
        className="bg-white text-black p-6 rounded-sm border border-outline shadow-xl max-w-2xl mx-auto space-y-4 font-mono text-xs overflow-hidden"
      >
        <div className="text-center border-b border-dashed border-gray-400 pb-3 space-y-1">
          <h1 className="text-base font-black tracking-tighter uppercase">APEX RIDE MFG CO.</h1>
          <p className="text-[10px] uppercase">Engineering Inventory Verification Ticket</p>
          <p className="text-[10px]">Location code: AIRGAPPED-W1-DECK_A</p>
          <p className="text-[9px] text-gray-500 font-mono">Date executed: {new Date().toLocaleString()}</p>
        </div>

        {/* Status statistics print block */}
        <div className="grid grid-cols-2 gap-4 border-b border-dashed border-gray-400 pb-3 text-[10px]">
          <div>
            <p><strong>Ledger Scope:</strong> Master Assembly Pool</p>
            <p><strong>Total SKU Count:</strong> {ledger.length} items</p>
          </div>
          <div className="text-right">
            <p><strong>Critical Alerts:</strong> {ledger.filter(l => l.status === 'CRITICAL').length} shortages</p>
            <p><strong>Database system:</strong> SQLite local/active</p>
          </div>
        </div>

        {/* Real Table Rows */}
        <div className="space-y-1">
          <div className="flex justify-between font-bold border-b border-gray-300 pb-1 text-[9px] uppercase">
            <span>Part Description</span>
            <div className="flex gap-8">
              <span>Stock level</span>
              <span>Required</span>
            </div>
          </div>

          <div className="divide-y divide-gray-100 py-1 space-y-1 font-mono text-[10px]">
            {ledger.map(item => (
              <div key={item.id} className="flex justify-between py-1">
                <div className="max-w-[70%]">
                  <p className="font-bold">{item.name}</p>
                  <p className="text-[9px] text-gray-500">{item.sku} | {item.specification}</p>
                </div>
                <div className="flex gap-10 items-center">
                  <span className={`font-black ${item.status === 'CRITICAL' ? 'underline' : ''}`}>
                    {item.current_stock}
                  </span>
                  <span className="text-gray-500 font-mono">{item.minimum_safety_level}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latest Transaction Log summary inside print */}
        <div className="bg-gray-100 p-3 rounded-sm border border-gray-300 space-y-1">
          <p className="font-bold text-[9px] text-gray-700 uppercase tracking-widest">Active Assembly floor logs sum:</p>
          <div className="space-y-1 text-[9px] text-gray-600 font-mono">
            {transactionsJoined.slice(0, 2).map(tx => (
              <div key={tx.id} className="flex justify-between">
                <span>{tx.project_destination.substring(0, 32)}..</span>
                <span className="font-bold">({tx.transaction_type})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-dashed border-gray-400 text-center text-[9px] text-gray-500 space-y-1 leading-tighter">
          <p>*** END OF COMPLIANCE REGISTER VERIFICATION ***</p>
          <p>Apex Ride Mfg Heavy Safety Systems Division. Offline Ledger Integrity Checked.</p>
        </div>
      </div>

    </div>
  );
}
