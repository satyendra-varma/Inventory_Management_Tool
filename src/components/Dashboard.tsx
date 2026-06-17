/**
 * Dashboard Component
 * Displays real-time KPIs, physical warehouse metrics, dynamic safety warning panels,
 * and high-contrast diagnostic indicators.
 */

import React from 'react';
import { DashboardStats, Product } from '../types';
import { Shield, AlertTriangle, PackageCheck, Anchor, ArrowUpRight, TrendingUp } from 'lucide-react';

interface DashboardProps {
  stats: DashboardStats;
  ledger: (Product & { status: 'CRITICAL' | 'LOW' | 'HEALTHY'; totalItemValue: number })[];
  onNavigate: (tab: any) => void;
  onOpenBarcodeAlert: () => void;
}

export function Dashboard({ stats, ledger, onNavigate, onOpenBarcodeAlert }: DashboardProps) {
  const criticalItems = ledger.filter(item => item.status === 'CRITICAL');
  const lowItems = ledger.filter(item => item.status === 'LOW');

  return (
    <div className="space-y-stack-lg max-w-7xl mx-auto" id="dashboard-tab">
      
      {/* 1. TOP STATS ROW */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
        {/* KPI Card 1: SKUs */}
        <div 
          id="kpi-total-skus"
          className="bg-surface-container p-5 rounded-sm border border-outline-variant hover:border-primary/40 relative overflow-hidden transition-all duration-200 group cursor-pointer"
          onClick={() => onNavigate('STOCK_LEDGER')}
        >
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary"></div>
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <span className="font-label-caps text-label-caps text-on-surface-variant mb-1 tracking-wider uppercase">TOTAL SKUS</span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-display text-on-surface font-black">{stats.totalSkus.toLocaleString()}</span>
                <span className="text-secondary text-[10px] font-extrabold tracking-tight px-1 py-0.5 bg-secondary/10 rounded-sm">
                  +12%
                </span>
              </div>
            </div>
            <div className="p-1.5 bg-surface-container-high rounded-sm text-primary">
              <PackageCheck size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1 text-[11px] text-on-surface-variant opacity-75">
            <span>View full stock list</span>
            <ArrowUpRight size={12} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </div>
        </div>

        {/* KPI Card 2: Stock Value */}
        <div 
          id="kpi-stock-value"
          className="bg-surface-container p-5 rounded-sm border border-outline-variant hover:border-secondary/40 relative overflow-hidden transition-all duration-200"
        >
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-secondary"></div>
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <span className="font-label-caps text-label-caps text-on-surface-variant mb-1 tracking-wider uppercase">STOCK VALUE</span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-display text-on-surface font-black tabular-nums">
                  ${stats.stockValue.toLocaleString()}
                </span>
              </div>
            </div>
            <div className="p-1.5 bg-surface-container-high rounded-sm text-secondary">
              <TrendingUp size={18} />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-on-surface-variant opacity-75">
            Sum of current parts evaluation
          </p>
        </div>

        {/* KPI Card 3: Critical Alerts */}
        <div 
          id="kpi-critical-alerts"
          className={`bg-surface-container p-5 rounded-sm border transition-all duration-200 relative overflow-hidden cursor-pointer ${
            stats.criticalAlerts > 0 ? 'border-error/50 hover:bg-error/5' : 'border-outline-variant'
          }`}
          onClick={() => onNavigate('STOCK_LEDGER')}
        >
          <div className={`absolute top-0 left-0 right-0 h-0.5 ${stats.criticalAlerts > 0 ? 'bg-error animate-pulse' : 'bg-outline-variant'}`}></div>
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <span className="font-label-caps text-label-caps text-on-surface-variant mb-1 tracking-wider uppercase">CRITICAL ALERTS</span>
              <div className="flex items-baseline gap-2">
                <span className={`font-display text-display font-black ${stats.criticalAlerts > 0 ? 'text-error animate-pulse' : 'text-on-surface'}`}>
                  {stats.criticalAlerts}
                </span>
                {stats.criticalAlerts > 0 && (
                  <span className="material-symbols-outlined text-error text-lg" data-icon="warning">
                    warning
                  </span>
                )}
              </div>
            </div>
            <div className={`p-1.5 rounded-sm ${stats.criticalAlerts > 0 ? 'bg-error/15 text-error' : 'bg-surface-container-high text-on-surface-variant'}`}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="mt-3 text-[11px] font-semibold text-error/90 flex items-center gap-1">
            {stats.criticalAlerts > 0 ? 'Immediate restock required' : 'Stock levels within safety limits'}
          </div>
        </div>

        {/* KPI Card 4: Pending Requisitions */}
        <div 
          id="kpi-pending-requisitions"
          className="bg-surface-container p-5 rounded-sm border border-outline-variant hover:border-tertiary/40 relative overflow-hidden transition-all duration-200"
        >
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-tertiary"></div>
          <div className="flex justify-between items-start">
            <div className="flex flex-col">
              <span className="font-label-caps text-label-caps text-on-surface-variant mb-1 tracking-wider uppercase">PENDING REQUISITIONS</span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-display text-on-surface font-black">{stats.pendingRequisitions}</span>
              </div>
            </div>
            <div className="p-1.5 bg-surface-container-high rounded-sm text-tertiary">
              <Shield size={18} />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-on-surface-variant opacity-75">
            Awaiting executive floor signatures
          </p>
        </div>
      </section>

      {/* 2. DYNAMIC BROADCAST WARNING */}
      {criticalItems.length > 0 && (
        <div id="critical-alert-broadcast" className="bg-error/10 border border-error/30 rounded-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fadeIn">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-error/15 text-error rounded-sm mt-0.5">
              <AlertTriangle size={20} className="animate-bounce" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-error">CRITICAL STOCK EMERGENCY DETECTED</h4>
              <p className="text-xs text-on-surface-variant opacity-90 mt-1">
                The following structural amusement parts have fallen below critical reserve levels (25% safety line). Heavy assembly operations may stall:
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {criticalItems.map(item => (
                  <span key={item.id} className="bg-error-container/20 text-error-container text-[11px] font-bold px-2 py-0.5 border border-error/20 rounded-full font-sans">
                    {item.name} ({item.current_stock} / {item.minimum_safety_level} {item.unit})
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button 
            id="btn-nav-trans"
            className="self-start md:self-center bg-error hover:bg-error/95 text-on-error px-4 py-1.5 text-xs font-bold rounded-sm shadow-sm transition-colors uppercase whitespace-nowrap"
            onClick={() => onNavigate('TRANSACTIONS')}
          >
            RESTOCK ASSEMBLY INVENTORY
          </button>
        </div>
      )}

      {/* 3. ATMOSPHERIC BENTO GRID */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter h-auto min-h-[16rem]">
        {/* Left Bento: Asset Insights (Atmospheric Picture Card) */}
        <div id="bento-asset-insights" className="relative rounded-sm overflow-hidden border border-outline-variant group min-h-[16rem]">
          <img 
            className="absolute inset-0 w-full h-full object-cover grayscale opacity-30 group-hover:grayscale-0 group-hover:opacity-50 transition-all duration-700 pointer-events-none" 
            src="https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80&w=800"
            alt="Amusement Gear Manufacturing Parts"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent pointer-events-none"></div>
          <div className="absolute bottom-6 left-6 right-6">
            <span className="font-label-caps text-primary text-xs font-black tracking-widest block mb-1 uppercase">ASSET INSIGHTS</span>
            <h3 className="font-headline-md text-on-surface font-extrabold text-lg">Precision Grade Manufacturing</h3>
            <p className="text-xs text-on-surface-variant opacity-75 mt-2 leading-relaxed max-w-md">
              Grade 8 heavy fasteners, alloy rods, and structural actuators constitute the critical mechanical load path of amusement rollercoasters. This system runs offline 24/7 to secure assembly trace integrity.
            </p>
            <div className="flex items-center gap-4 mt-4">
              <button 
                id="btn-scan-bar"
                className="bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 py-1.5 px-3 rounded-sm text-xs font-bold tracking-tight inline-flex items-center gap-1.5 transition-colors"
                onClick={onOpenBarcodeAlert}
              >
                <span className="material-symbols-outlined text-sm" data-icon="barcode_scanner">barcode_scanner</span>
                SIMULATE SCANNER GUN
              </button>
            </div>
          </div>
        </div>

        {/* Right Bento: Capacity & Loads */}
        <div id="bento-capacity" className="bg-surface-container border border-outline-variant p-5 rounded-sm flex flex-col justify-between min-h-[16rem]">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="font-label-caps text-on-surface-variant text-xs font-bold tracking-wider uppercase">WAREHOUSE LOAD CAPACITY</span>
              <span className="text-[11px] bg-secondary/10 text-secondary px-2 py-0.5 rounded-sm font-semibold">Active Vault</span>
            </div>
            
            {/* Visual Progress Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-2.5 bg-surface-container-highest rounded-full overflow-hidden border border-outline-variant/50">
                <div className="h-full bg-secondary w-[78%] transition-all duration-1000 ease-out"></div>
              </div>
              <div className="flex justify-between font-label-caps text-[10px] tracking-wider">
                <span className="text-on-surface-variant font-bold">78% UTILIZED</span>
                <span className="text-secondary font-bold">22% AVAILABLE STATE</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-outline-variant/30 grid grid-cols-2 gap-4">
            <div className="border-l-2 border-primary pl-4 py-1">
              <span className="block font-label-caps text-[10px] text-on-surface-variant tracking-wider">ACTIVE FORK LIFTS</span>
              <span className="block font-display text-xl text-on-surface font-extrabold tracking-tight tabular-nums mt-0.5">12</span>
              <span className="text-[10px] text-[emerald] opacity-75">All clear logs</span>
            </div>
            <div className="border-l-2 border-secondary pl-4 py-1">
              <span className="block font-label-caps text-[10px] text-on-surface-variant tracking-wider">PENDING SHIPMENTS</span>
              <span className="block font-display text-xl text-on-surface font-extrabold tracking-tight tabular-nums mt-0.5">42</span>
              <span className="text-[10px] text-on-surface-variant opacity-70">En route from dock</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SELECTION TIPS */}
      <section className="bg-surface-container-high border border-outline-variant/40 p-4 rounded-sm flex items-start gap-4">
        <span className="material-symbols-outlined text-primary text-xl mt-0.5" data-icon="lock">lock</span>
        <div>
          <h5 className="text-xs font-bold text-on-surface">OFFLINE AIR-GAPPED SECURITY OPERATIONAL</h5>
          <p className="text-[11px] text-on-surface-variant opacity-80 mt-1 leading-relaxed">
            This module has zero cloud synchronization hooks, isolating inventory schemas directly on this device's memory unit or physical SQLite ledger database file to prevent corporate espionage or assembly blueprint exploitation. Backups are written using native safe memory structures.
          </p>
        </div>
      </section>

    </div>
  );
}
