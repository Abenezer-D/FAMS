import React from 'react';
import { X, Layers, Building2, Calendar, Tag, ShieldCheck, History, ArrowRightLeft, DollarSign, Clock, AlertTriangle } from 'lucide-react';
import { Asset } from '../types';
import { StatusBadge } from './StatusBadge';

interface AssetDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset | null;
  onInitiateTransfer?: (asset: Asset) => void;
  onRequestDeletion?: (asset: Asset) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  isOpen,
  onClose,
  asset,
  onInitiateTransfer,
  onRequestDeletion
}) => {
  if (!isOpen || !asset) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-slate-900 dark:text-white text-base">
                  {asset.assetName || asset.assetCode || 'Asset Detail'}
                </h2>
                <StatusBadge status={asset.status} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tag ID: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{asset.assetCode}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">

          {/* Deletion Pending Alert Banner */}
          {asset.deletionStatus === 'pending' && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Asset Deletion Pending Administrator Approval</span>
              </div>
              <p className="text-slate-600 dark:text-rose-300">
                Reason: {asset.deletionReason}
              </p>
              <p className="text-[10px] text-slate-400">
                Requested by {asset.deletionRequestedBy} on {asset.deletionRequestedAt ? new Date(asset.deletionRequestedAt).toLocaleString() : '-'}
              </p>
            </div>
          )}

          {/* Main Attributes Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <span className="text-slate-400 block font-medium mb-1">Branch Location</span>
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                {asset.branchName}
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium mb-1">Category</span>
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-indigo-500" />
                {asset.category || 'N/A'}
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium mb-1">Brand</span>
              <div className="font-semibold text-slate-900 dark:text-white">
                {asset.brand || 'N/A'}
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium mb-1">Serial Number</span>
              <div className="font-mono font-semibold text-slate-900 dark:text-white">
                {asset.serialNumber || 'N/A'}
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium mb-1">Asset Condition</span>
              <div className="font-semibold text-slate-900 dark:text-white">
                {asset.condition}
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium mb-1">Purchase Date</span>
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                {asset.purchaseDate || 'N/A'}
              </div>
            </div>
          </div>

          {/* Valuation Section */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500 font-medium">Purchase Cost</span>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                ${(asset.purchaseValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800"></div>
            <div>
              <span className="text-xs text-slate-500 font-medium">Current Book Valuation</span>
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                ${(asset.currentValue || asset.purchaseValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          {/* Description */}
          {asset.description && (
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1">
                Description / Technical Specifications
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/30 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                {asset.description}
              </p>
            </div>
          )}

          {/* Complete Asset Audit Timeline */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-indigo-500" />
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Asset Audit & Transfer History
              </h4>
            </div>

            <div className="space-y-3 relative pl-4 border-l-2 border-slate-200 dark:border-slate-800">
              {asset.history && asset.history.length > 0 ? (
                asset.history.map((h, idx) => (
                  <div key={h.id || idx} className="relative group">
                    <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-indigo-500 ring-4 ring-white dark:ring-slate-900"></div>
                    <div className="text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white">{h.action}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(h.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{h.details}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">By: {h.performedBy}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic">No historical changes logged.</p>
              )}
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {onInitiateTransfer && asset.status === 'Active' && asset.deletionStatus !== 'pending' && (
              <button
                onClick={() => onInitiateTransfer(asset)}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Transfer Asset
              </button>
            )}

            {onRequestDeletion && asset.deletionStatus !== 'pending' && asset.status !== 'Disposed' && (
              <button
                onClick={() => onRequestDeletion(asset)}
                className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 transition-colors"
              >
                Request Deletion
              </button>
            )}
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
