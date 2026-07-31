import React, { useState } from 'react';
import { X, ArrowRightLeft, Building2, AlertCircle } from 'lucide-react';
import { Asset, Branch } from '../types';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset | null;
  branches: Branch[];
  onSubmitTransfer: (assetId: string, toBranchId: string, remarks: string) => Promise<void>;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  isOpen,
  onClose,
  asset,
  branches,
  onSubmitTransfer
}) => {
  const [toBranchId, setToBranchId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !asset) return null;

  const availableDestinationBranches = branches.filter(b => b.id !== asset.branchId && b.status === 'active');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toBranchId) {
      setErrorMsg('Please select a destination branch.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await onSubmitTransfer(asset.id, toBranchId, remarks);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit transfer request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base">Request Asset Transfer</h3>
            <p className="text-xs text-slate-500">
              Initiate transfer workflow for Admin approval
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Selected Asset Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 text-xs space-y-1">
            <div className="font-bold text-slate-900 dark:text-white">
              {asset.assetName || asset.assetCode}
            </div>
            <div className="text-slate-500 flex items-center gap-2">
              <span>Code: <strong className="text-slate-700 dark:text-slate-300 font-mono">{asset.assetCode}</strong></span>
              <span>•</span>
              <span>Current Branch: <strong className="text-slate-700 dark:text-slate-300">{asset.branchName}</strong></span>
            </div>
          </div>

          {/* Destination Branch Select */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Destination Branch
            </label>
            <select
              value={toBranchId}
              onChange={e => setToBranchId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              required
            >
              <option value="">-- Choose Target Branch --</option>
              {availableDestinationBranches.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code}) - {b.location}
                </option>
              ))}
            </select>
          </div>

          {/* Transfer Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Transfer Reason / Operational Notes
            </label>
            <textarea
              rows={3}
              placeholder="Explain why this asset is being transferred..."
              value={remarks}
              onChange={e => setRemarks(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !toBranchId}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-md disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Transfer Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
