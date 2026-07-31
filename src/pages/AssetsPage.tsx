import React, { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  ArrowRightLeft,
  CheckCircle2,
  XCircle,
  Building2,
  Tag,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  Download,
  AlertTriangle
} from 'lucide-react';
import { Asset, Branch, Category, User } from '../types';
import { fetchApi, buildQueryString } from '../utils/api';
import { StatusBadge } from '../components/StatusBadge';
import { AssetFormModal } from '../components/AssetFormModal';
import { AssetDetailModal } from '../components/AssetDetailModal';
import { TransferModal } from '../components/TransferModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/ToastContext';

interface AssetsPageProps {
  user: User;
  preselectedBranchId?: string;
  globalSearchQuery?: string;
}

export const AssetsPage: React.FC<AssetsPageProps> = ({ user, preselectedBranchId, globalSearchQuery }) => {
  const { success, error, warning } = useToast();
  
  const [assets, setAssets] = useState<Asset[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState(globalSearchQuery || '');
  const [branchFilter, setBranchFilter] = useState(preselectedBranchId || '');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deletionFilter, setDeletionFilter] = useState('');

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferAssetTarget, setTransferAssetTarget] = useState<Asset | null>(null);

  // Deletion Reason Prompt Modal
  const [deletionModalAsset, setDeletionModalAsset] = useState<Asset | null>(null);
  const [deletionReasonText, setDeletionReasonText] = useState('');

  // Confirmation dialog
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

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    if (globalSearchQuery !== undefined) {
      setSearch(globalSearchQuery);
    }
  }, [globalSearchQuery]);

  useEffect(() => {
    if (preselectedBranchId) {
      setBranchFilter(preselectedBranchId);
    }
  }, [preselectedBranchId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [branchData, catData] = await Promise.all([
        fetchApi<Branch[]>('/api/branches'),
        fetchApi<Category[]>('/api/categories')
      ]);
      setBranches(branchData);
      setCategories(catData);

      const queryStr = buildQueryString({
        search,
        branchId: branchFilter,
        category: categoryFilter,
        brand: brandFilter,
        status: statusFilter,
        deletionStatus: deletionFilter
      });

      const assetData = await fetchApi<Asset[]>(`/api/assets${queryStr}`);
      setAssets(assetData);
    } catch (err: any) {
      error(err.message || 'Failed to load asset register');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    setCurrentPage(1);
  }, [search, branchFilter, categoryFilter, brandFilter, statusFilter, deletionFilter]);

  const handleSaveAsset = async (assetData: Partial<Asset>) => {
    try {
      if (editingAsset) {
        await fetchApi(`/api/assets/${editingAsset.id}`, {
          method: 'PUT',
          body: JSON.stringify(assetData)
        });
        success('Asset updated successfully');
      } else {
        await fetchApi('/api/assets', {
          method: 'POST',
          body: JSON.stringify(assetData)
        });
        success('New asset registered successfully');
      }
      loadData();
    } catch (err: any) {
      throw err;
    }
  };

  // Request Asset Deletion (Branch User)
  const handleRequestDeletionSubmit = async () => {
    if (!deletionModalAsset || !deletionReasonText.trim()) {
      warning('Please state a clear reason for deletion.');
      return;
    }

    try {
      await fetchApi(`/api/assets/${deletionModalAsset.id}/request-deletion`, {
        method: 'POST',
        body: JSON.stringify({ reason: deletionReasonText })
      });
      success('Asset deletion request submitted for Admin review');
      setDeletionModalAsset(null);
      setDeletionReasonText('');
      loadData();
    } catch (err: any) {
      error(err.message || 'Failed to submit deletion request');
    }
  };

  // Approve Deletion (Admin)
  const handleApproveDeletion = (asset: Asset) => {
    setConfirmState({
      isOpen: true,
      title: 'Approve Asset Deletion',
      message: `Approve permanent disposal of asset ${asset.assetName || asset.assetCode} (${asset.branchName})?`,
      action: async () => {
        try {
          await fetchApi(`/api/assets/${asset.id}/approve-deletion`, { method: 'POST' });
          success('Asset deletion approved. Asset removed from active register.');
          loadData();
        } catch (err: any) {
          error(err.message || 'Failed to approve deletion');
        }
      }
    });
  };

  // Reject Deletion (Admin)
  const handleRejectDeletion = (asset: Asset) => {
    setConfirmState({
      isOpen: true,
      title: 'Reject Deletion Request',
      message: `Reject deletion request for ${asset.assetName || asset.assetCode}?`,
      action: async () => {
        try {
          await fetchApi(`/api/assets/${asset.id}/reject-deletion`, { method: 'POST' });
          success('Deletion request rejected. Asset restored to active state.');
          loadData();
        } catch (err: any) {
          error(err.message || 'Failed to reject deletion');
        }
      }
    });
  };

  // Submit Transfer Request
  const handleSubmitTransfer = async (assetId: string, toBranchId: string, remarks: string) => {
    try {
      await fetchApi('/api/transfers/request', {
        method: 'POST',
        body: JSON.stringify({ assetId, toBranchId, remarks })
      });
      success('Transfer request submitted to Administrator');
      loadData();
    } catch (err: any) {
      throw err;
    }
  };

  // Pagination slicing
  const totalPages = Math.ceil(assets.length / pageSize) || 1;
  const paginatedAssets = assets.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Fixed Asset Register
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Complete lifecycle tracking, valuations, condition logs, and transfer governance.
          </p>
        </div>

        {user.role === 'branch' ? (
          <button
            onClick={() => {
              setEditingAsset(null);
              setIsFormOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Register New Asset</span>
          </button>
        ) : (
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 shrink-0">
            <Eye className="w-4 h-4 text-indigo-500" />
            <span>Admin View (Read-Only Register)</span>
          </div>
        )}
      </div>

      {/* Filter Bar Panel */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Search Box */}
          <div className="relative col-span-1 sm:col-span-2 lg:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by name, code, brand, serial..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Branch Filter */}
          {user.role === 'admin' && (
            <select
              value={branchFilter}
              onChange={e => setBranchFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white"
            >
              <option value="">All Branches</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white"
          >
            <option value="">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>

          {/* Deletion Status Filter */}
          <select
            value={deletionFilter}
            onChange={e => setDeletionFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white"
          >
            <option value="">All Deletion Statuses</option>
            <option value="none">Active Register (No Deletion)</option>
            <option value="pending">Pending Deletion Approvals</option>
            <option value="approved">Approved / Disposed</option>
          </select>

        </div>
      </div>

      {/* Asset Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Fetching asset records...
          </div>
        ) : assets.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs space-y-2">
            <Layers className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="font-semibold">No assets found matching the selected parameters.</p>
            <p className="text-[11px] text-slate-400">Try adjusting your filters or click 'Register New Asset' to create one.</p>
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                    <th className="py-3.5 px-4">Asset Tag #</th>
                    <th className="py-3.5 px-4">Asset Name & Details</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Branch Location</th>
                    <th className="py-3.5 px-4">Value ($)</th>
                    <th className="py-3.5 px-4">Condition</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedAssets.map(ast => (
                    <tr
                      key={ast.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {ast.assetCode || 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {ast.assetName || ast.assetCode}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Brand: {ast.brand || 'N/A'} • Serial: {ast.serialNumber || 'N/A'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium">
                        {ast.category || 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                        <div className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="truncate">{ast.branchName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                        ${(ast.currentValue || ast.purchaseValue || 0).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                          {ast.condition}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={ast.deletionStatus === 'pending' ? 'Pending Deletion' : ast.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => {
                              setSelectedAsset(ast);
                              setIsDetailOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="View Asset Lifecycle & Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit action for Branch users only */}
                          {user.role === 'branch' && ast.status !== 'Disposed' && (
                            <button
                              onClick={() => {
                                setEditingAsset(ast);
                                setIsFormOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit Asset Details"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          )}

                          {/* Transfer action for Branch users only */}
                          {user.role === 'branch' && ast.status === 'Active' && ast.deletionStatus !== 'pending' && (
                            <button
                              onClick={() => {
                                setTransferAssetTarget(ast);
                                setIsTransferOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Transfer to another Branch"
                            >
                              <ArrowRightLeft className="w-4 h-4" />
                            </button>
                          )}

                          {/* Deletion Request Action for Branch users only */}
                          {user.role === 'branch' && ast.deletionStatus === 'none' && ast.status !== 'Disposed' && (
                            <button
                              onClick={() => {
                                setDeletionModalAsset(ast);
                                setDeletionReasonText('');
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Request Asset Deletion"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Deletion Approve/Reject for Admin */}
                          {user.role === 'admin' && ast.deletionStatus === 'pending' && (
                            <div className="flex items-center gap-1 ml-1 border-l pl-1 border-slate-200 dark:border-slate-800">
                              <button
                                onClick={() => handleApproveDeletion(ast)}
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
                                title="Approve Deletion Request"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleRejectDeletion(ast)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                                title="Reject Deletion Request"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <div>
                Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, assets.length)} of {assets.length} assets
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(p => p - 1)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-semibold text-slate-900 dark:text-white">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(p => p + 1)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Asset Form Modal */}
      <AssetFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSaveAsset}
        initialData={editingAsset}
        categories={categories}
        branches={branches}
        userRole={user.role}
        userBranchId={user.branchId}
      />

      {/* Asset Detail & Lifecycle History Modal */}
      <AssetDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        asset={selectedAsset}
        onInitiateTransfer={user.role === 'branch' ? (ast) => {
          setIsDetailOpen(false);
          setTransferAssetTarget(ast);
          setIsTransferOpen(true);
        } : undefined}
        onRequestDeletion={user.role === 'branch' ? (ast) => {
          setIsDetailOpen(false);
          setDeletionModalAsset(ast);
          setDeletionReasonText('');
        } : undefined}
      />

      {/* Transfer Request Modal */}
      <TransferModal
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
        asset={transferAssetTarget}
        branches={branches}
        onSubmitTransfer={handleSubmitTransfer}
      />

      {/* Deletion Reason Prompt Modal */}
      {deletionModalAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Request Asset Deletion</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
              Submitting a deletion request for asset <strong className="text-slate-900 dark:text-white">{deletionModalAsset.assetName || deletionModalAsset.assetCode}</strong>. Administrator approval is required before removal.
            </p>
            <textarea
              rows={3}
              placeholder="Provide specific reason for deletion (e.g. damaged, obsolete, disposed)..."
              value={deletionReasonText}
              onChange={e => setDeletionReasonText(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500 mb-4 resize-none"
            />
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletionModalAsset(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRequestDeletionSubmit}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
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
