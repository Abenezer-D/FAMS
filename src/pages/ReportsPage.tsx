import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  FileSpreadsheet,
  FileType,
  Filter,
  Search,
  Building2,
  Calendar,
  Layers,
  ArrowRightLeft,
  Trash2,
  History
} from 'lucide-react';
import { Asset, Branch, Category, TransferRequest, AuditLog, User } from '../types';
import { fetchApi, buildQueryString } from '../utils/api';
import { generatePdfReport } from '../utils/exportPdf';
import { generateExcelReport } from '../utils/exportExcel';
import { useToast } from '../components/ToastContext';

interface ReportsPageProps {
  user: User;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ user }) => {
  const { success, error } = useToast();

  const [reportType, setReportType] = useState<
    'asset_register' | 'branch_assets' | 'category_assets' | 'transfers' | 'deletions' | 'audit_log'
  >('asset_register');

  const [branches, setBranches] = useState<Branch[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Filter params
  const [selectedBranch, setSelectedBranch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Report raw data
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchApi<Branch[]>('/api/branches'),
      fetchApi<Category[]>('/api/categories')
    ]).then(([b, c]) => {
      setBranches(b);
      setCategories(c);
    }).catch(() => {});
  }, []);

  const loadReportData = async () => {
    setLoading(true);
    try {
      if (reportType === 'asset_register' || reportType === 'branch_assets' || reportType === 'category_assets') {
        const query = buildQueryString({
          branchId: selectedBranch,
          category: selectedCategory,
          startDate,
          endDate
        });
        const data = await fetchApi<Asset[]>(`/api/assets${query}`);
        setReportData(data);
      } else if (reportType === 'transfers') {
        const data = await fetchApi<TransferRequest[]>('/api/transfers');
        setReportData(data);
      } else if (reportType === 'deletions') {
        const data = await fetchApi<Asset[]>('/api/assets?deletionStatus=pending');
        setReportData(data);
      } else if (reportType === 'audit_log') {
        const data = await fetchApi<AuditLog[]>('/api/audit-logs');
        setReportData(data);
      }
    } catch (err: any) {
      error(err.message || 'Failed to fetch report data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, [reportType, selectedBranch, selectedCategory, startDate, endDate]);

  // Configure Columns based on selected report type
  const getColumns = () => {
    if (reportType === 'asset_register' || reportType === 'branch_assets' || reportType === 'category_assets') {
      return [
        { header: 'Asset Code', dataKey: 'assetCode' },
        { header: 'Asset Name', dataKey: 'assetName' },
        { header: 'Category', dataKey: 'category' },
        { header: 'Branch', dataKey: 'branchName' },
        { header: 'Brand', dataKey: 'brand' },
        { header: 'Serial #', dataKey: 'serialNumber' },
        { header: 'Purchase Value ($)', dataKey: 'purchaseValue' },
        { header: 'Current Value ($)', dataKey: 'currentValue' },
        { header: 'Condition', dataKey: 'condition' },
        { header: 'Status', dataKey: 'status' }
      ];
    } else if (reportType === 'transfers') {
      return [
        { header: 'Transfer Code', dataKey: 'transferCode' },
        { header: 'Asset Tag', dataKey: 'assetCode' },
        { header: 'Asset Name', dataKey: 'assetName' },
        { header: 'Source Branch', dataKey: 'fromBranchName' },
        { header: 'Destination Branch', dataKey: 'toBranchName' },
        { header: 'Status', dataKey: 'status' },
        { header: 'Requested By', dataKey: 'requestedBy' },
        { header: 'Requested At', dataKey: 'requestedAt' }
      ];
    } else if (reportType === 'deletions') {
      return [
        { header: 'Asset Tag', dataKey: 'assetCode' },
        { header: 'Asset Name', dataKey: 'assetName' },
        { header: 'Branch', dataKey: 'branchName' },
        { header: 'Requested By', dataKey: 'deletionRequestedBy' },
        { header: 'Requested At', dataKey: 'deletionRequestedAt' },
        { header: 'Deletion Reason', dataKey: 'deletionReason' },
        { header: 'Deletion Status', dataKey: 'deletionStatus' }
      ];
    } else {
      // audit_log
      return [
        { header: 'Timestamp', dataKey: 'timestamp' },
        { header: 'User Email', dataKey: 'userEmail' },
        { header: 'User Role', dataKey: 'userRole' },
        { header: 'Branch', dataKey: 'branchName' },
        { header: 'Module', dataKey: 'module' },
        { header: 'Action', dataKey: 'action' },
        { header: 'Description', dataKey: 'description' }
      ];
    }
  };

  const handleExportPdf = () => {
    try {
      const columns = getColumns();
      generatePdfReport({
        title: reportType.replace('_', ' ').toUpperCase() + ' REPORT',
        subtitle: `Generated by ${user.name} on ${new Date().toLocaleDateString()}`,
        columns,
        data: reportData,
        filename: `fams_${reportType}_report.pdf`,
        appliedFilters: {
          Branch: branches.find(b => b.id === selectedBranch)?.name || 'All',
          Category: selectedCategory || 'All',
          'Date Range': startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Present'}` : 'All Time'
        }
      });
      success('PDF report exported successfully!');
    } catch (err: any) {
      error(err.message || 'PDF export failed');
    }
  };

  const handleExportExcel = () => {
    try {
      const columns = getColumns();
      generateExcelReport({
        title: reportType.replace('_', ' '),
        columns,
        data: reportData,
        filename: `fams_${reportType}_report.xlsx`
      });
      success('Excel spreadsheet generated successfully!');
    } catch (err: any) {
      error(err.message || 'Excel export failed');
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Enterprise Reports & Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Generate printable PDF documents and Excel data exports for compliance and auditing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportPdf}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-2"
          >
            <FileType className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Report Selection Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {[
          { id: 'asset_register', label: 'Asset Register', icon: Layers },
          { id: 'branch_assets', label: 'Branch Assets', icon: Building2 },
          { id: 'category_assets', label: 'Category Report', icon: FileText },
          { id: 'transfers', label: 'Transfer Report', icon: ArrowRightLeft },
          { id: 'deletions', label: 'Deletion Report', icon: Trash2 },
          ...(user.role === 'admin' ? [{ id: 'audit_log', label: 'Audit Log', icon: History }] : [])
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = reportType === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setReportType(tab.id as any)}
              className={`p-3 rounded-2xl border text-xs font-semibold transition-all flex flex-col items-center gap-1.5 ${
                isActive
                  ? 'bg-slate-900 text-white dark:bg-indigo-600 border-transparent shadow-md'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-center">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filters Panel */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
          <Filter className="w-4 h-4 text-indigo-500" />
          <span>Report Export Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {user.role === 'admin' && (
            <div>
              <label className="block text-slate-400 font-medium mb-1">Branch</label>
              <select
                value={selectedBranch}
                onChange={e => setSelectedBranch(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              >
                <option value="">All Branches</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-slate-400 font-medium mb-1">Category</label>
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-medium mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Live Table Preview */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Live Preview ({reportData.length} records)
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Generating live report dataset...
          </div>
        ) : reportData.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No records match the report filter settings.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold sticky top-0 bg-white dark:bg-slate-900">
                  {getColumns().map((col, idx) => (
                    <th key={idx} className="py-3 px-4">{col.header}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reportData.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    {getColumns().map((col, cIdx) => (
                      <td key={cIdx} className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300">
                        {row[col.dataKey] !== undefined && row[col.dataKey] !== null ? String(row[col.dataKey]) : '-'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
