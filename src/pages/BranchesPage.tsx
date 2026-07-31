import React, { useState, useEffect } from 'react';
import { Building2, Plus, Search, KeyRound, Edit, Power, Layers, Trash2 } from 'lucide-react';
import { Branch, UserRole } from '../types';
import { fetchApi } from '../utils/api';
import { StatusBadge } from '../components/StatusBadge';
import { BranchModal } from '../components/BranchModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/ToastContext';

interface BranchesPageProps {
  userRole: UserRole;
  onSelectBranchForAssets?: (branchId: string) => void;
}

export const BranchesPage: React.FC<BranchesPageProps> = ({ userRole, onSelectBranchForAssets }) => {
  const { success, error } = useToast();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);

  // Confirm dialog state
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

  const loadBranches = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<Branch[]>('/api/branches');
      setBranches(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch branches';
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const handleSaveBranch = async (data: Partial<Branch>) => {
    if (editingBranch) {
      await fetchApi(`/api/branches/${editingBranch.id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
      });
      success('Branch updated successfully');
    } else {
      await fetchApi('/api/branches', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      success('New branch registered successfully');
    }
    loadBranches();
  };

  const handleToggleStatus = (branch: Branch) => {
    const newStatus = branch.status === 'active' ? 'inactive' : 'active';
    setConfirmState({
      isOpen: true,
      title: `${newStatus === 'active' ? 'Activate' : 'Deactivate'} Branch`,
      message: `Are you sure you want to change status of ${branch.name} to ${newStatus}? ${
        newStatus === 'inactive' ? 'Deactivated branches cannot log into FAMS.' : ''
      }`,
      action: async () => {
        try {
          await fetchApi(`/api/branches/${branch.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: newStatus })
          });
          success(`Branch ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
          loadBranches();
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Failed to update branch status';
          error(msg);
        }
      }
    });
  };

  const handleResetPassword = (branch: Branch) => {
    setConfirmState({
      isOpen: true,
      title: 'Reset Branch Password',
      message: `Reset password for ${branch.name} to default ('branch123')?`,
      action: async () => {
        try {
          await fetchApi(`/api/branches/${branch.id}/reset-password`, { method: 'POST' });
          success(`Password for ${branch.name} reset to 'branch123'`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Failed to reset password';
          error(msg);
        }
      }
    });
  };

  const handleDeleteBranch = (branch: Branch) => {
    setConfirmState({
      isOpen: true,
      title: `Delete Branch '${branch.name}'`,
      message: `Are you sure you want to permanently delete branch '${branch.name}' (${branch.code})? This action cannot be undone.`,
      action: async () => {
        try {
          await fetchApi(`/api/branches/${branch.id}`, { method: 'DELETE' });
          success(`Branch '${branch.name}' deleted successfully`);
          loadBranches();
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Failed to delete branch';
          error(msg);
        }
      }
    });
  };

  const filteredBranches = branches.filter(b => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      (b.name || '').toLowerCase().includes(term) ||
      (b.code || '').toLowerCase().includes(term) ||
      (b.managerName || '').toLowerCase().includes(term) ||
      (b.email || '').toLowerCase().includes(term) ||
      (b.location || '').toLowerCase().includes(term);

    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Branch Directory & Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Central management of regional branch offices, managers, and system permissions.
          </p>
        </div>

        {userRole === 'admin' && (
          <button
            onClick={() => {
              setEditingBranch(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-2 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Branch</span>
          </button>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search branch name, code, manager, email, or location..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="w-full sm:w-44 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-900 dark:text-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Branches</option>
          <option value="inactive">Deactivated Branches</option>
        </select>
      </div>

      {/* Branch Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Loading branches...
          </div>
        ) : filteredBranches.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No branch records matched your search filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Branch Office</th>
                  <th className="py-3.5 px-4">Manager Name</th>
                  <th className="py-3.5 px-4">Email / Contact</th>
                  <th className="py-3.5 px-4">Assets</th>
                  <th className="py-3.5 px-4">Status</th>
                  {userRole === 'admin' && <th className="py-3.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBranches.map(branch => (
                  <tr
                    key={branch.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {branch.code}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{branch.name}</div>
                      <div className="text-[11px] text-slate-500">{branch.location}</div>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                      {branch.managerName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                      <div>{branch.email}</div>
                      <div className="text-[10px] text-slate-400">{branch.phone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => onSelectBranchForAssets && onSelectBranchForAssets(branch.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                      >
                        <Layers className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{branch.assetCount || 0} Assets</span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={branch.status} />
                    </td>
                    {userRole === 'admin' && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingBranch(branch);
                              setIsModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit Branch Details"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleResetPassword(branch)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Reset Branch Password"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleToggleStatus(branch)}
                            className={`p-1.5 rounded-lg ${
                              branch.status === 'active'
                                ? 'text-slate-500 hover:text-amber-600'
                                : 'text-slate-500 hover:text-emerald-600'
                            } hover:bg-slate-100 dark:hover:bg-slate-800`}
                            title={branch.status === 'active' ? 'Deactivate Branch' : 'Activate Branch'}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteBranch(branch)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Delete Branch"
                          >
                            <Trash2 className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Branch Modal */}
      <BranchModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveBranch}
        initialData={editingBranch}
      />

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
