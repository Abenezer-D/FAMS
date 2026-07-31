import React, { useState, useEffect } from 'react';
import {
  ArrowRightLeft,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  AlertCircle,
  CheckCheck
} from 'lucide-react';
import { TransferRequest, User } from '../types';
import { fetchApi } from '../utils/api';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/ToastContext';

interface TransfersPageProps {
  user: User;
}

export const TransfersPage: React.FC<TransfersPageProps> = ({ user }) => {
  const { success, error } = useToast();
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    action: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    action: async () => {}
  });

  const loadTransfers = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<TransferRequest[]>('/api/transfers');
      setTransfers(data);
    } catch (err: any) {
      error(err.message || 'Failed to load transfer records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransfers();
  }, []);

  const handleApprove = (t: TransferRequest) => {
    setConfirmState({
      isOpen: true,
      title: 'Approve Asset Transfer',
      message: `Approve transfer of ${t.assetName} (${t.assetCode}) from ${t.fromBranchName} to ${t.toBranchName}?`,
      action: async () => {
        try {
          await fetchApi(`/api/transfers/${t.id}/approve`, { method: 'POST' });
          success('Transfer approved. Destination branch notified to confirm physical receipt.');
          loadTransfers();
        } catch (err: any) {
          error(err.message || 'Failed to approve transfer');
        }
      }
    });
  };

  const handleReject = (t: TransferRequest) => {
    setConfirmState({
      isOpen: true,
      title: 'Reject Asset Transfer',
      message: `Reject transfer request ${t.transferCode} for ${t.assetName}?`,
      action: async () => {
        try {
          await fetchApi(`/api/transfers/${t.id}/reject`, {
            method: 'POST',
            body: JSON.stringify({ reason: 'Admin rejected request.' })
          });
          success('Transfer request rejected');
          loadTransfers();
        } catch (err: any) {
          error(err.message || 'Failed to reject transfer');
        }
      }
    });
  };

  const handleConfirmReceipt = (t: TransferRequest) => {
    setConfirmState({
      isOpen: true,
      title: 'Confirm Physical Asset Receipt',
      message: `Confirm that ${t.assetName} (${t.assetCode}) has been physically received at ${t.toBranchName}?`,
      action: async () => {
        try {
          await fetchApi(`/api/transfers/${t.id}/confirm-receipt`, { method: 'POST' });
          success('Asset receipt confirmed. Transfer workflow completed!');
          loadTransfers();
        } catch (err: any) {
          error(err.message || 'Failed to confirm receipt');
        }
      }
    });
  };

  const filteredTransfers = transfers.filter(t => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      t.transferCode.toLowerCase().includes(q) ||
      t.assetName.toLowerCase().includes(q) ||
      t.assetCode.toLowerCase().includes(q) ||
      t.fromBranchName.toLowerCase().includes(q) ||
      t.toBranchName.toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowRightLeft className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Inter-Branch Asset Transfer Workflow
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Governance pipeline for requesting, approving, and confirming custody transitions between branches.
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search transfer code, asset name, or branch..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="w-full sm:w-56 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white"
        >
          <option value="all">All Transfer Statuses</option>
          <option value="Pending">Pending Admin Approval</option>
          <option value="Awaiting Receipt Confirmation">Awaiting Receipt Confirmation</option>
          <option value="Completed">Completed Transfers</option>
          <option value="Rejected">Rejected Requests</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Fetching transfer records...
          </div>
        ) : filteredTransfers.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No transfer workflow records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3.5 px-4">Transfer #</th>
                  <th className="py-3.5 px-4">Asset Details</th>
                  <th className="py-3.5 px-4">From (Source)</th>
                  <th className="py-3.5 px-4">To (Destination)</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Workflow Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransfers.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {t.transferCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{t.assetName}</div>
                      <div className="text-[10px] text-slate-400">Tag: {t.assetCode}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                      {t.fromBranchName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-semibold">
                      {t.toBranchName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {new Date(t.requestedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {/* Admin Approve / Reject actions */}
                      {user.role === 'admin' && t.status === 'Pending' && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleApprove(t)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] shadow-sm flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(t)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[11px] shadow-sm flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      )}

                      {/* Destination Branch Confirm Receipt action */}
                      {(user.role === 'branch' && user.branchId === t.toBranchId || user.role === 'admin') &&
                        t.status === 'Awaiting Receipt Confirmation' && (
                        <button
                          onClick={() => handleConfirmReceipt(t)}
                          className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs shadow-md flex items-center gap-1 ml-auto"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Confirm Receipt
                        </button>
                      )}

                      {t.status === 'Completed' && (
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" />
                          Receipt Confirmed
                        </span>
                      )}

                      {t.status === 'Rejected' && (
                        <span className="text-[11px] text-rose-500 font-semibold">
                          Request Rejected
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={async () => {
          await confirmState.action();
          setConfirmState(prev => ({ ...prev, isOpen: false }));
        }}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
      />

    </div>
  );
};
