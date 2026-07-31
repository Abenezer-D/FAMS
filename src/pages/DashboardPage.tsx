import React, { useState, useEffect } from 'react';
import {
  Building2,
  Layers,
  ArrowRightLeft,
  Trash2,
  FolderKanban,
  DollarSign,
  TrendingUp,
  Clock,
  PlusCircle,
  AlertCircle,
  ArrowUpRight
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid
} from 'recharts';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { User, Asset } from '../types';
import { fetchApi } from '../utils/api';

interface DashboardPageProps {
  user: User;
  onNavigateTab: (tab: string) => void;
  onSelectAsset?: (asset: Asset) => void;
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#8b5cf6'];

export const DashboardPage: React.FC<DashboardPageProps> = ({ user, onNavigateTab, onSelectAsset }) => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<any>('/api/dashboard/stats');
      setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500 font-medium">Loading FAMS Analytics Dashboard...</p>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      
      {/* Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 rounded-3xl text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-950/80 border border-indigo-800/60 inline-block mb-2">
            {isAdmin ? 'System Administrator Control Center' : `${user.branchName} Overview`}
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Welcome back, {user.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            {isAdmin
              ? 'Centralised asset governance across all enterprise branches with live status updates and audit logs.'
              : 'Manage fixed assets, submit transfer requests, and maintain compliance for your branch.'}
          </p>
        </div>

        <div className="flex items-center gap-2 relative z-10 shrink-0">
          <button
            onClick={() => onNavigateTab('assets')}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Asset Register</span>
          </button>
          <button
            onClick={() => onNavigateTab('transfers')}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700/60 transition-all flex items-center gap-2"
          >
            <ArrowRightLeft className="w-4 h-4 text-indigo-400" />
            <span>Transfers</span>
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isAdmin ? (
          <>
            <StatCard
              title="Total Branches"
              value={stats.totalBranches}
              subtitle="Active enterprise locations"
              icon={Building2}
              colorBg="bg-indigo-50 dark:bg-indigo-950/60"
              colorIcon="text-indigo-600 dark:text-indigo-400"
            />
            <StatCard
              title="Total Active Assets"
              value={stats.totalAssets}
              subtitle={`Total Valuation: $${(stats.totalAssetValue || 0).toLocaleString()}`}
              icon={Layers}
              colorBg="bg-emerald-50 dark:bg-emerald-950/60"
              colorIcon="text-emerald-600 dark:text-emerald-400"
            />
            <StatCard
              title="Pending Transfers"
              value={stats.pendingTransfers}
              subtitle="Awaiting admin review"
              icon={ArrowRightLeft}
              colorBg="bg-amber-50 dark:bg-amber-950/60"
              colorIcon="text-amber-600 dark:text-amber-400"
            />
            <StatCard
              title="Pending Deletions"
              value={stats.pendingDeletions}
              subtitle="Branch disposal requests"
              icon={Trash2}
              colorBg="bg-rose-50 dark:bg-rose-950/60"
              colorIcon="text-rose-600 dark:text-rose-400"
            />
          </>
        ) : (
          <>
            <StatCard
              title="Branch Assets"
              value={stats.totalAssets}
              subtitle={`Valuation: $${(stats.totalAssetValue || 0).toLocaleString()}`}
              icon={Layers}
              colorBg="bg-emerald-50 dark:bg-emerald-950/60"
              colorIcon="text-emerald-600 dark:text-emerald-400"
            />
            <StatCard
              title="Outgoing Transfers"
              value={stats.pendingTransfers}
              subtitle="Submitted transfer requests"
              icon={ArrowRightLeft}
              colorBg="bg-indigo-50 dark:bg-indigo-950/60"
              colorIcon="text-indigo-600 dark:text-indigo-400"
            />
            <StatCard
              title="Incoming Transfers"
              value={stats.incomingTransfers}
              subtitle="Awaiting receipt confirmation"
              icon={ArrowUpRight}
              colorBg="bg-amber-50 dark:bg-amber-950/60"
              colorIcon="text-amber-600 dark:text-amber-400"
            />
            <StatCard
              title="Pending Deletions"
              value={stats.pendingDeletions}
              subtitle="Awaiting admin authorization"
              icon={Trash2}
              colorBg="bg-rose-50 dark:bg-rose-950/60"
              colorIcon="text-rose-600 dark:text-rose-400"
            />
          </>
        )}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Chart 1: Assets by Branch (Admin) or Assets by Category (Branch) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              {isAdmin ? 'Assets Count by Branch Office' : 'Asset Distribution by Category'}
            </h3>
            <span className="text-[11px] text-slate-400">Live Allocation</span>
          </div>

          <div className="h-64 w-full">
            {isAdmin ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.assetsByBranch || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[8, 8, 0, 0]} name="Asset Count" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.assetsByCategory || []}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    labelLine={false}
                  >
                    {(stats.assetsByCategory || []).map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Monthly Registrations / Transfers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              {isAdmin ? 'Monthly Registration & Transfer Trends' : 'Monthly Asset Additions'}
            </h3>
            <span className="text-[11px] text-slate-400">Historical Activity</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={isAdmin ? stats.monthlyRegistrations || [] : stats.monthlyRegistered || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                <Line type="monotone" dataKey="count" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} name="Registrations" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Recent Activities Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              {isAdmin ? 'System Audit Log Feed' : 'Recent Branch Activity'}
            </h3>
          </div>
          <button
            onClick={() => onNavigateTab(isAdmin ? 'audit-logs' : 'assets')}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
          >
            View All
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {isAdmin ? (
            (stats.recentActivities || []).map((act: any) => (
              <div key={act.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{act.action}</div>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">{act.description}</p>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Branch: {act.branchName} • User: {act.userEmail}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 shrink-0">
                  {new Date(act.timestamp).toLocaleString()}
                </div>
              </div>
            ))
          ) : (
            (stats.recentAssets || []).map((ast: Asset) => (
              <div key={ast.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{ast.assetName || ast.assetCode}</div>
                  <p className="text-slate-500">{ast.category} • Tag: {ast.assetCode}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={ast.status} />
                  {onSelectAsset && (
                    <button
                      onClick={() => onSelectAsset(ast)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    >
                      View
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
};
