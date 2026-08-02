export type UserRole = 'admin' | 'branch';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId?: string;
  branchName?: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  managerName: string;
  email: string;
  phone: string;
  location: string;
  status: 'active' | 'inactive';
  assetCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  code: string;
  description: string;
  assetCount?: number;
  createdAt: string;
}

export interface Asset {
  id: string;
  assetName?: string;
  assetCode?: string;
  category?: string;
  brand?: string;
  description?: string;
  serialNumber?: string;
  branchId: string;
  branchName: string;
  purchaseDate?: string;
  purchaseValue?: number;
  currentValue?: number;
  condition: 'Excellent' | 'Good' | 'Fair' | 'Poor' | 'Under Maintenance';
  status: 'Active' | 'In Transfer' | 'Pending Deletion' | 'Disposed';
  deletionStatus: 'none' | 'pending' | 'approved' | 'rejected';
  deletionReason?: string;
  deletionRequestedAt?: string;
  deletionRequestedBy?: string;
  history: AssetHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AssetHistoryEntry {
  id: string;
  timestamp: string;
  action: string;
  performedBy: string;
  details: string;
}

export type TransferStatus = 'Pending' | 'Approved' | 'Rejected' | 'Awaiting Receipt Confirmation' | 'Completed';

export interface TransferRequest {
  id: string;
  transferCode: string;
  assetId: string;
  assetName: string;
  assetCode: string;
  fromBranchId: string;
  fromBranchName: string;
  toBranchId: string;
  toBranchName: string;
  status: TransferStatus;
  requestedBy: string;
  requestedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedReason?: string;
  receivedBy?: string;
  receivedAt?: string;
  remarks?: string;
}

export interface SystemNotification {
  id: string;
  recipientRole: UserRole | 'all';
  recipientBranchId?: string;
  title: string;
  message: string;
  type: 'asset' | 'transfer' | 'deletion' | 'branch' | 'system';
  isRead: boolean;
  createdAt: string;
  link?: string;
}

export interface UserSession {
  sessionId: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  branchName?: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  userRole: UserRole;
  branchName: string;
  action: string;
  module: 'Authentication' | 'Branch Management' | 'Asset Management' | 'Categories' | 'Transfers' | 'Reports' | 'System';
  timestamp: string;
  description: string;
  ipAddress?: string;
}

export interface FilterParams {
  search?: string;
  branchId?: string;
  category?: string;
  assetName?: string;
  assetCode?: string;
  brand?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  deletionStatus?: string;
}

export interface AdminDashboardStats {
  totalBranches: number;
  totalAssets: number;
  totalAssetValue: number;
  pendingTransfers: number;
  pendingDeletions: number;
  totalCategories: number;
  assetsByBranch: { name: string; count: number; value: number }[];
  assetsByCategory: { name: string; count: number }[];
  monthlyRegistrations: { month: string; count: number }[];
  monthlyTransfers: { month: string; count: number }[];
  recentActivities: AuditLog[];
}

export interface BranchDashboardStats {
  totalAssets: number;
  totalAssetValue: number;
  assetsByCategory: { name: string; count: number }[];
  pendingTransfers: number;
  incomingTransfers: number;
  pendingDeletions: number;
  monthlyRegistered: { month: string; count: number }[];
  recentAssets: Asset[];
}
