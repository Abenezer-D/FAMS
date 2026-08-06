import { Branch, Category, Asset, TransferRequest, SystemNotification, AuditLog, UserSession } from '../types.js';
import { saveDocToFirestore, deleteDocFromFirestore } from './firestoreStore.js';

class DataStore {
  public activeSessions: UserSession[] = [];
  public failedLoginAttempts: Map<string, { count: number; lockUntil?: number }> = new Map();

  public createSession(session: UserSession): UserSession {
    this.activeSessions = this.activeSessions.filter(s => s.sessionId !== session.sessionId);
    this.activeSessions.push(session);
    saveDocToFirestore('userSessions', session.sessionId, session);
    return session;
  }

  public getSession(sessionId: string): UserSession | undefined {
    return this.activeSessions.find(s => s.sessionId === sessionId);
  }

  public touchSession(sessionId: string): boolean {
    const session = this.getSession(sessionId);
    if (!session) return false;
    session.lastActiveAt = new Date().toISOString();
    saveDocToFirestore('userSessions', session.sessionId, session);
    return true;
  }

  public removeSession(sessionId: string): boolean {
    const initialLen = this.activeSessions.length;
    this.activeSessions = this.activeSessions.filter(s => s.sessionId !== sessionId);
    deleteDocFromFirestore('userSessions', sessionId);
    return this.activeSessions.length < initialLen;
  }

  public removeUserSessions(userId: string): number {
    const removedSessions = this.activeSessions.filter(s => s.userId === userId);
    this.activeSessions = this.activeSessions.filter(s => s.userId !== userId);
    for (const s of removedSessions) {
      deleteDocFromFirestore('userSessions', s.sessionId);
    }
    return removedSessions.length;
  }

  public checkLoginLockout(key: string): { locked: boolean; remainingSeconds?: number } {
    const attempt = this.failedLoginAttempts.get(key.toLowerCase());
    if (!attempt || !attempt.lockUntil) return { locked: false };

    const now = Date.now();
    if (now < attempt.lockUntil) {
      return {
        locked: true,
        remainingSeconds: Math.ceil((attempt.lockUntil - now) / 1000)
      };
    }

    // Lock expired, reset
    this.failedLoginAttempts.delete(key.toLowerCase());
    return { locked: false };
  }

  public recordFailedLogin(key: string): { attempts: number; locked: boolean; remainingSeconds?: number } {
    const lowerKey = key.toLowerCase();
    const current = this.failedLoginAttempts.get(lowerKey) || { count: 0 };
    current.count += 1;

    if (current.count >= 5) {
      // Lock for 15 minutes
      const lockDurationMs = 15 * 60 * 1000;
      current.lockUntil = Date.now() + lockDurationMs;
      this.failedLoginAttempts.set(lowerKey, current);
      return {
        attempts: current.count,
        locked: true,
        remainingSeconds: 15 * 60
      };
    }

    this.failedLoginAttempts.set(lowerKey, current);
    return {
      attempts: current.count,
      locked: false
    };
  }

  public clearFailedLogin(key: string): void {
    this.failedLoginAttempts.delete(key.toLowerCase());
  }

  public branches: Branch[] = [
    {
      id: 'br-1',
      code: 'BR-DOWNTOWN',
      name: 'Downtown HQ Branch',
      managerName: 'Sarah Jenkins',
      email: 'downtown@fams.org',
      phone: '+1 (555) 019-2831',
      location: 'Floor 12, Financial Center Tower, NY',
      status: 'active',
      createdAt: '2025-01-15T08:00:00Z',
      updatedAt: '2025-01-15T08:00:00Z'
    },
    {
      id: 'br-2',
      code: 'BR-NORTH',
      name: 'North Regional Branch',
      managerName: 'David Miller',
      email: 'north@fams.org',
      phone: '+1 (555) 014-8820',
      location: '450 Northway Plaza, Chicago, IL',
      status: 'active',
      createdAt: '2025-02-01T09:30:00Z',
      updatedAt: '2025-02-01T09:30:00Z'
    },
    {
      id: 'br-3',
      code: 'BR-WEST',
      name: 'West Coast Operations',
      managerName: 'Elena Rostova',
      email: 'west@fams.org',
      phone: '+1 (555) 017-4491',
      location: '88 Tech Boulevard, San Francisco, CA',
      status: 'active',
      createdAt: '2025-02-10T11:00:00Z',
      updatedAt: '2025-02-10T11:00:00Z'
    },
    {
      id: 'br-4',
      code: 'BR-TECHPARK',
      name: 'Tech Park Innovation Lab',
      managerName: 'Marcus Vance',
      email: 'techpark@fams.org',
      phone: '+1 (555) 012-3344',
      location: 'Building 4B, Innovation Campus, Austin, TX',
      status: 'active',
      createdAt: '2025-03-05T14:15:00Z',
      updatedAt: '2025-03-05T14:15:00Z'
    },
    {
      id: 'br-5',
      code: 'BR-FINANCE',
      name: 'Financial District Hub',
      managerName: 'Amanda Zhao',
      email: 'finance@fams.org',
      phone: '+1 (555) 018-9900',
      location: '100 Wall Street Suite 400, New York, NY',
      status: 'active',
      createdAt: '2025-03-20T10:00:00Z',
      updatedAt: '2025-03-20T10:00:00Z'
    }
  ];

  public categories: Category[] = [
    { id: 'cat-1', code: 'FUR', name: 'Furniture', description: 'Office desks, ergonomic chairs, conference tables, and cabinets', createdAt: '2025-01-10T00:00:00Z' },
    { id: 'cat-2', code: 'CMP', name: 'Computer', description: 'Workstations, laptops, servers, and high-performance desktops', createdAt: '2025-01-10T00:00:00Z' },
    { id: 'cat-3', code: 'PRN', name: 'Printer', description: 'Enterprise multi-function printers, plotters, and heavy-duty scanners', createdAt: '2025-01-10T00:00:00Z' },
    { id: 'cat-4', code: 'VEH', name: 'Vehicle', description: 'Executive sedans, delivery vans, and branch transport fleet', createdAt: '2025-01-10T00:00:00Z' },
    { id: 'cat-5', code: 'BLD', name: 'Building', description: 'Real estate properties, branch structures, and annex facilities', createdAt: '2025-01-10T00:00:00Z' },
    { id: 'cat-6', code: 'OEQ', name: 'Office Equipment', description: 'Shredders, AV equipment, projectors, and VoIP telecom consoles', createdAt: '2025-01-10T00:00:00Z' }
  ];

  public assets: Asset[] = [
    {
      id: 'ast-101',
      assetName: 'MacBook Pro M3 Max 16"',
      assetCode: 'AST-CMP-2025-001',
      category: 'Computer',
      brand: 'Apple',
      description: '16-inch M3 Max, 36GB RAM, 1TB SSD for Senior Systems Architect',
      serialNumber: 'C02G3918M3X1',
      branchId: 'br-1',
      branchName: 'Downtown HQ Branch',
      purchaseDate: '2025-01-20',
      purchaseValue: 3499.00,
      currentValue: 3200.00,
      condition: 'Excellent',
      status: 'Active',
      deletionStatus: 'none',
      history: [
        { id: 'h-1', timestamp: '2025-01-20T10:00:00Z', action: 'Asset Registered', performedBy: 'Sarah Jenkins', details: 'Registered under Downtown HQ Branch' }
      ],
      createdAt: '2025-01-20T10:00:00Z',
      updatedAt: '2025-01-20T10:00:00Z'
    },
    {
      id: 'ast-102',
      assetName: 'Herman Miller Aeron Ergonomic Chair',
      assetCode: 'AST-FUR-2025-004',
      category: 'Furniture',
      brand: 'Herman Miller',
      description: 'Fully adjustable Size B Onyx Black mesh executive chair',
      serialNumber: 'HM-AER-884920',
      branchId: 'br-1',
      branchName: 'Downtown HQ Branch',
      purchaseDate: '2025-01-22',
      purchaseValue: 1450.00,
      currentValue: 1380.00,
      condition: 'Excellent',
      status: 'Active',
      deletionStatus: 'none',
      history: [
        { id: 'h-2', timestamp: '2025-01-22T14:30:00Z', action: 'Asset Registered', performedBy: 'Sarah Jenkins', details: 'Added to Executive Boardroom' }
      ],
      createdAt: '2025-01-22T14:30:00Z',
      updatedAt: '2025-01-22T14:30:00Z'
    },
    {
      id: 'ast-103',
      assetName: 'HP Color LaserJet Enterprise X677',
      assetCode: 'AST-PRN-2025-012',
      category: 'Printer',
      brand: 'HP',
      description: 'High-speed secure network color laser printer',
      serialNumber: 'CNB1984210X',
      branchId: 'br-2',
      branchName: 'North Regional Branch',
      purchaseDate: '2025-02-05',
      purchaseValue: 2850.00,
      currentValue: 2600.00,
      condition: 'Good',
      status: 'Active',
      deletionStatus: 'none',
      history: [
        { id: 'h-3', timestamp: '2025-02-05T09:15:00Z', action: 'Asset Registered', performedBy: 'David Miller', details: 'Deployed at North Regional Reception' }
      ],
      createdAt: '2025-02-05T09:15:00Z',
      updatedAt: '2025-02-05T09:15:00Z'
    },
    {
      id: 'ast-104',
      assetName: 'Dell PowerEdge R760 Server',
      assetCode: 'AST-CMP-2025-020',
      category: 'Computer',
      brand: 'Dell',
      description: 'Rackmount server 2x Xeon 8480+, 256GB RAM, 8x 3.84TB NVMe SSD',
      serialNumber: 'DELL-R760-9921',
      branchId: 'br-3',
      branchName: 'West Coast Operations',
      purchaseDate: '2025-02-15',
      purchaseValue: 12500.00,
      currentValue: 11800.00,
      condition: 'Excellent',
      status: 'Active',
      deletionStatus: 'none',
      history: [
        { id: 'h-4', timestamp: '2025-02-15T16:00:00Z', action: 'Asset Registered', performedBy: 'Elena Rostova', details: 'Installed in Data Center Rack 04' }
      ],
      createdAt: '2025-02-15T16:00:00Z',
      updatedAt: '2025-02-15T16:00:00Z'
    },
    {
      id: 'ast-105',
      assetName: 'Toyota RAV4 Hybrid Fleet Vehicle',
      assetCode: 'AST-VEH-2025-001',
      category: 'Vehicle',
      brand: 'Toyota',
      description: 'Branch transport AWD SUV metallic gray',
      serialNumber: 'VIN-4T1B11HK5NW00881',
      branchId: 'br-2',
      branchName: 'North Regional Branch',
      purchaseDate: '2025-02-18',
      purchaseValue: 36500.00,
      currentValue: 34000.00,
      condition: 'Good',
      status: 'In Transfer',
      deletionStatus: 'none',
      history: [
        { id: 'h-5', timestamp: '2025-02-18T11:00:00Z', action: 'Asset Registered', performedBy: 'David Miller', details: 'Added to branch transport fleet' },
        { id: 'h-6', timestamp: '2025-07-28T10:00:00Z', action: 'Transfer Requested', performedBy: 'David Miller', details: 'Requested transfer to Tech Park Innovation Lab' }
      ],
      createdAt: '2025-02-18T11:00:00Z',
      updatedAt: '2025-07-28T10:00:00Z'
    },
    {
      id: 'ast-106',
      assetName: 'Cisco Catalyst 9300 48-Port Switch',
      assetCode: 'AST-OEQ-2025-033',
      category: 'Office Equipment',
      brand: 'Cisco',
      description: 'PoE+ Gigabit Managed Switch with 10G SFP+ Uplinks',
      serialNumber: 'FOC2441098X',
      branchId: 'br-4',
      branchName: 'Tech Park Innovation Lab',
      purchaseDate: '2025-03-08',
      purchaseValue: 4200.00,
      currentValue: 3950.00,
      condition: 'Excellent',
      status: 'Active',
      deletionStatus: 'none',
      history: [
        { id: 'h-7', timestamp: '2025-03-08T13:20:00Z', action: 'Asset Registered', performedBy: 'Marcus Vance', details: 'Core switch for Innovation Lab server room' }
      ],
      createdAt: '2025-03-08T13:20:00Z',
      updatedAt: '2025-03-08T13:20:00Z'
    },
    {
      id: 'ast-107',
      assetName: 'Epson Pro EX11000 Wireless Laser Projector',
      assetCode: 'AST-OEQ-2025-045',
      category: 'Office Equipment',
      brand: 'Epson',
      description: '4K PRO-UHD 4500 lumens laser auditorium projector',
      serialNumber: 'EP-4500-8812',
      branchId: 'br-5',
      branchName: 'Financial District Hub',
      purchaseDate: '2025-03-25',
      purchaseValue: 2100.00,
      currentValue: 1950.00,
      condition: 'Fair',
      status: 'Pending Deletion',
      deletionStatus: 'pending',
      deletionReason: 'Device suffered severe power surge damage during lightning storm; repair cost exceeds replacement.',
      deletionRequestedAt: '2025-07-28T14:30:00Z',
      deletionRequestedBy: 'Amanda Zhao',
      history: [
        { id: 'h-8', timestamp: '2025-03-25T15:00:00Z', action: 'Asset Registered', performedBy: 'Amanda Zhao', details: 'Installed in Main Conference Room A' },
        { id: 'h-9', timestamp: '2025-07-28T14:30:00Z', action: 'Deletion Requested', performedBy: 'Amanda Zhao', details: 'Reason: Surge damage beyond economical repair' }
      ],
      createdAt: '2025-03-25T15:00:00Z',
      updatedAt: '2025-07-28T14:30:00Z'
    },
    {
      id: 'ast-108',
      assetName: 'Lenovo ThinkPad P1 Gen 6 Workstation',
      assetCode: 'AST-CMP-2025-050',
      category: 'Computer',
      brand: 'Lenovo',
      description: 'Core i9, 64GB DDR5, RTX 4080 12GB, 2TB SSD',
      serialNumber: 'PF-49102X9',
      branchId: 'br-5',
      branchName: 'Financial District Hub',
      purchaseDate: '2025-04-10',
      purchaseValue: 3100.00,
      currentValue: 2850.00,
      condition: 'Excellent',
      status: 'Active',
      deletionStatus: 'none',
      history: [
        { id: 'h-10', timestamp: '2025-04-10T10:15:00Z', action: 'Asset Registered', performedBy: 'Amanda Zhao', details: 'Assigned to Lead Financial Analyst' }
      ],
      createdAt: '2025-04-10T10:15:00Z',
      updatedAt: '2025-04-10T10:15:00Z'
    }
  ];

  public transfers: TransferRequest[] = [
    {
      id: 'tr-501',
      transferCode: 'TRF-2025-001',
      assetId: 'ast-105',
      assetName: 'Toyota RAV4 Hybrid Fleet Vehicle',
      assetCode: 'AST-VEH-2025-001',
      fromBranchId: 'br-2',
      fromBranchName: 'North Regional Branch',
      toBranchId: 'br-4',
      toBranchName: 'Tech Park Innovation Lab',
      status: 'Pending',
      requestedBy: 'David Miller',
      requestedAt: '2025-07-28T10:00:00Z',
      remarks: 'Reallocating branch vehicle to support new tech park client operations'
    }
  ];

  public notifications: SystemNotification[] = [
    {
      id: 'notif-1',
      recipientRole: 'admin',
      title: 'Transfer Request Received',
      message: 'North Regional Branch requested transfer of Toyota RAV4 Hybrid Fleet Vehicle to Tech Park Innovation Lab.',
      type: 'transfer',
      isRead: false,
      createdAt: '2025-07-28T10:00:00Z'
    },
    {
      id: 'notif-2',
      recipientRole: 'admin',
      title: 'Asset Deletion Requested',
      message: 'Financial District Hub requested deletion of Epson Pro EX11000 Wireless Laser Projector due to power surge damage.',
      type: 'deletion',
      isRead: false,
      createdAt: '2025-07-28T14:30:00Z'
    },
    {
      id: 'notif-3',
      recipientRole: 'branch',
      recipientBranchId: 'br-5',
      title: 'Asset Registration Confirmed',
      message: 'Lenovo ThinkPad P1 Gen 6 Workstation (AST-CMP-2025-050) successfully registered.',
      type: 'asset',
      isRead: true,
      createdAt: '2025-04-10T10:15:00Z'
    }
  ];

  public auditLogs: AuditLog[] = [
    {
      id: 'log-1',
      userId: 'usr-admin',
      userEmail: 'admin@fams.org',
      userRole: 'admin',
      branchName: 'Central HQ Administration',
      action: 'System Initialization',
      module: 'System',
      timestamp: '2025-01-01T08:00:00Z',
      description: 'Fixed Asset Management System (FAMS) initialized with core categories and default branches.'
    },
    {
      id: 'log-2',
      userId: 'usr-br2',
      userEmail: 'north@fams.org',
      userRole: 'branch',
      branchName: 'North Regional Branch',
      action: 'Transfer Requested',
      module: 'Transfers',
      timestamp: '2025-07-28T10:00:00Z',
      description: 'Submitted transfer request TRF-2025-001 for Toyota RAV4 Hybrid Fleet Vehicle to Tech Park Innovation Lab.'
    },
    {
      id: 'log-3',
      userId: 'usr-br5',
      userEmail: 'finance@fams.org',
      userRole: 'branch',
      branchName: 'Financial District Hub',
      action: 'Asset Deletion Requested',
      module: 'Asset Management',
      timestamp: '2025-07-28T14:30:00Z',
      description: 'Requested deletion for asset Epson Pro EX11000 Wireless Laser Projector (AST-OEQ-2025-045).'
    }
  ];

  public addAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>) {
    const newLog: AuditLog = {
      ...log,
      id: 'log-' + (this.auditLogs.length + 1) + '-' + Date.now().toString().slice(-4),
      timestamp: new Date().toISOString()
    };
    this.auditLogs.unshift(newLog);
    saveDocToFirestore('auditLogs', newLog.id, newLog);
    return newLog;
  }

  public addNotification(notif: Omit<SystemNotification, 'id' | 'isRead' | 'createdAt'>) {
    const newNotif: SystemNotification = {
      ...notif,
      id: 'notif-' + (this.notifications.length + 1) + '-' + Date.now().toString().slice(-4),
      isRead: false,
      createdAt: new Date().toISOString()
    };
    this.notifications.unshift(newNotif);
    saveDocToFirestore('notifications', newNotif.id, newNotif);
    return newNotif;
  }
}

export const db = new DataStore();
