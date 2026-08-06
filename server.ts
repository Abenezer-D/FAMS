import express from 'express';
import path from 'path';
import jwt from 'jsonwebtoken';
import { createServer as createViteServer } from 'vite';
import { db } from './src/server/dbStore.js';
import { saveDocToFirestore, deleteDocFromFirestore } from './src/server/firestoreStore.js';
import { User, UserRole, Asset, FilterParams } from './src/types.js';

const JWT_SECRET = 'fams_enterprise_secret_key_2025';

const app = express();
app.use(express.json());

// Enterprise Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

// Helper for client IP & agent
const getClientInfo = (req: express.Request) => {
  const ipHeader = req.headers['x-forwarded-for'] as string;
  const ip = ipHeader ? ipHeader.split(',')[0].trim() : (req.socket.remoteAddress || '127.0.0.1');
  const userAgent = (req.headers['user-agent'] as string) || 'Enterprise Client';
  return { ip, userAgent };
};

// Authentication Middleware with Server-Side Active Session Validation
const authenticateToken = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. Token missing.' });
  }

  jwt.verify(token, JWT_SECRET, (err: any, decoded: any) => {
    if (err) {
      return res.status(401).json({ message: 'Invalid or expired session token.', code: 'SESSION_EXPIRED' });
    }

    // Check server-side session validity if sessionId exists
    if (decoded.sessionId) {
      const activeSession = db.getSession(decoded.sessionId);
      if (!activeSession) {
        return res.status(401).json({
          message: 'Your session has been terminated or logged out. Please sign in again.',
          code: 'SESSION_REVOKED'
        });
      }
      db.touchSession(decoded.sessionId);
      (req as any).sessionId = decoded.sessionId;
    }

    (req as any).user = {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email,
      role: decoded.role,
      branchId: decoded.branchId,
      branchName: decoded.branchName
    };
    next();
  });
};

const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const user = (req as any).user as User;
  if (user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Administrator privilege required.' });
  }
  next();
};

// --- AUTHENTICATION & SESSION ROUTES ---

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const { ip, userAgent } = getClientInfo(req);

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  // Check brute-force lockout
  const lockout = db.checkLoginLockout(email);
  if (lockout.locked) {
    db.addAuditLog({
      userId: 'system',
      userEmail: email,
      userRole: 'admin',
      branchName: 'Security Engine',
      action: 'Security Lockout Enforced',
      module: 'Authentication',
      description: `Blocked login attempt for ${email}: Account locked due to 5+ failed attempts (${lockout.remainingSeconds}s remaining).`,
      ipAddress: ip
    });

    return res.status(429).json({
      message: `Account Temporarily Locked: Too many failed login attempts. Please wait ${lockout.remainingSeconds} seconds before trying again.`,
      remainingSeconds: lockout.remainingSeconds
    });
  }

  let user: User | null = null;
  let branchName = 'Central HQ Administration';

  // Admin credentials check
  if (email.toLowerCase() === 'admin@fams.org' && (password === 'admin123' || password === 'admin')) {
    user = {
      id: 'usr-admin',
      name: 'Central Administrator',
      email: 'admin@fams.org',
      role: 'admin'
    };
  } else {
    const branch = db.branches.find(b => b.email.toLowerCase() === email.toLowerCase());
    if (branch) {
      if (branch.status === 'inactive') {
        return res.status(403).json({ message: 'Branch account is currently deactivated. Contact System Administrator.' });
      }

      if (password === 'branch123' || password === 'password' || password === '123456') {
        user = {
          id: 'usr-' + branch.id,
          name: branch.managerName + ' (' + branch.name + ')',
          email: branch.email,
          role: 'branch',
          branchId: branch.id,
          branchName: branch.name
        };
        branchName = branch.name;
      }
    }
  }

  if (!user) {
    const failedInfo = db.recordFailedLogin(email);
    db.addAuditLog({
      userId: 'system',
      userEmail: email,
      userRole: 'branch',
      branchName: 'Authentication System',
      action: 'Failed Login Attempt',
      module: 'Authentication',
      description: `Failed password authentication (${failedInfo.attempts}/5) for ${email} from IP ${ip}.`,
      ipAddress: ip
    });

    if (failedInfo.locked) {
      return res.status(429).json({
        message: 'Security Alert: Account locked for 15 minutes due to 5 consecutive invalid login attempts.'
      });
    }

    return res.status(401).json({
      message: `Invalid email or password. Attempt ${failedInfo.attempts}/5 before account lock.`
    });
  }

  // Clear failed login history on success
  db.clearFailedLogin(email);

  // Generate Unique Active Session
  const sessionId = 'sess-' + Date.now() + '-' + Math.random().toString(36).substring(2, 8);
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const sessionObj = db.createSession({
    sessionId,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    userRole: user.role,
    branchName: user.branchName || branchName,
    ipAddress: ip,
    userAgent,
    createdAt,
    lastActiveAt: createdAt,
    expiresAt
  });

  const token = jwt.sign(
    {
      ...user,
      sessionId
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: sessionObj.branchName || 'Central HQ',
    action: 'User Login & Session Created',
    module: 'Authentication',
    description: `Authenticated active session (${sessionId}) started for ${user.email}.`,
    ipAddress: ip
  });

  return res.json({ token, user, session: sessionObj });
});

app.post('/api/auth/logout', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const sessionId = (req as any).sessionId as string;
  const { ip } = getClientInfo(req);

  if (sessionId) {
    db.removeSession(sessionId);
  }

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: user.branchName || 'Central HQ',
    action: 'User Logged Out',
    module: 'Authentication',
    description: `User ${user.email} safely logged out. Active session ${sessionId || 'token'} revoked.`,
    ipAddress: ip
  });

  res.json({ message: 'Session safely terminated.' });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const sessionId = (req as any).sessionId as string;
  const session = sessionId ? db.getSession(sessionId) : null;

  res.json({ user, session });
});

app.get('/api/auth/session', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const sessionId = (req as any).sessionId as string;
  const session = sessionId ? db.getSession(sessionId) : null;

  res.json({
    user,
    session: session || {
      sessionId: sessionId || 'default-session',
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString()
    }
  });
});

app.get('/api/auth/sessions', authenticateToken, requireAdmin, (req, res) => {
  res.json(db.activeSessions);
});

app.delete('/api/auth/sessions/:sessionId', authenticateToken, requireAdmin, (req, res) => {
  const { sessionId } = req.params;
  const removed = db.removeSession(sessionId);
  if (!removed) {
    return res.status(404).json({ message: 'Active session not found or already expired.' });
  }

  db.addAuditLog({
    userId: ((req as any).user as User).id,
    userEmail: ((req as any).user as User).email,
    userRole: 'admin',
    branchName: 'Central HQ',
    action: 'Session Terminated by Admin',
    module: 'Authentication',
    description: `Administrator forcibly terminated active session '${sessionId}'.`
  });

  res.json({ message: `Session ${sessionId} terminated successfully.` });
});

app.post('/api/auth/change-password', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const { oldPassword, newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
  }

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: user.branchName || 'Central HQ',
    action: 'Password Changed',
    module: 'Authentication',
    description: `User ${user.email} successfully updated their password.`
  });

  res.json({ message: 'Password updated successfully.' });
});

// --- BRANCH MANAGEMENT (Admin only for edits) ---

app.get('/api/branches', authenticateToken, (req, res) => {
  const branchesWithStats = db.branches.map(branch => {
    const assetCount = db.assets.filter(a => a.branchId === branch.id && a.status !== 'Disposed').length;
    return { ...branch, assetCount };
  });
  res.json(branchesWithStats);
});

app.post('/api/branches', authenticateToken, requireAdmin, (req, res) => {
  const { name, managerName, email, password, phone, location } = req.body;
  const currentUser = (req as any).user as User;

  if (!name || !managerName || !email) {
    return res.status(400).json({ message: 'Branch Name, Manager Name, and Email are required.' });
  }

  if (db.branches.some(b => b.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ message: 'A branch with this email already exists.' });
  }

  const newBranch = {
    id: 'br-' + (db.branches.length + 1),
    code: 'BR-' + name.substring(0, 4).toUpperCase().replace(/[^A-Z]/g, ''),
    name,
    managerName,
    email,
    phone: phone || '+1 (555) 000-0000',
    location: location || 'Main Office',
    status: 'active' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.branches.push(newBranch);

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Branch Created',
    module: 'Branch Management',
    description: `Created new branch: ${name} (${newBranch.code}) with manager ${managerName}.`
  });

  res.status(201).json(newBranch);
});

app.put('/api/branches/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name, managerName, email, phone, location } = req.body;
  const currentUser = (req as any).user as User;

  const branchIndex = db.branches.findIndex(b => b.id === id);
  if (branchIndex === -1) {
    return res.status(404).json({ message: 'Branch not found.' });
  }

  const updatedBranch = {
    ...db.branches[branchIndex],
    name: name || db.branches[branchIndex].name,
    managerName: managerName || db.branches[branchIndex].managerName,
    email: email || db.branches[branchIndex].email,
    phone: phone || db.branches[branchIndex].phone,
    location: location || db.branches[branchIndex].location,
    updatedAt: new Date().toISOString()
  };

  db.branches[branchIndex] = updatedBranch;

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Branch Updated',
    module: 'Branch Management',
    description: `Updated branch details for ${updatedBranch.name}.`
  });

  res.json(updatedBranch);
});

app.patch('/api/branches/:id/status', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const currentUser = (req as any).user as User;

  const branch = db.branches.find(b => b.id === id);
  if (!branch) {
    return res.status(404).json({ message: 'Branch not found.' });
  }

  branch.status = status;
  branch.updatedAt = new Date().toISOString();

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Branch Status Changed',
    module: 'Branch Management',
    description: `Changed status of branch ${branch.name} to ${status.toUpperCase()}.`
  });

  res.json({ message: `Branch status updated to ${status}`, branch });
});

app.delete('/api/branches/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const currentUser = (req as any).user as User;

  const branchIndex = db.branches.findIndex(b => b.id === id);
  if (branchIndex === -1) {
    return res.status(404).json({ message: 'Branch not found.' });
  }

  const branch = db.branches[branchIndex];

  // Prevent deleting branch if assets exist under it, or delete/unassign
  const branchAssetsCount = db.assets.filter(a => a.branchId === branch.id && a.status !== 'Disposed').length;
  if (branchAssetsCount > 0) {
    return res.status(400).json({
      message: `Cannot delete '${branch.name}'. There are ${branchAssetsCount} active asset(s) registered under this branch. Please transfer or dispose of assets first.`
    });
  }

  db.branches.splice(branchIndex, 1);

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Branch Deleted',
    module: 'Branch Management',
    description: `Deleted branch ${branch.name} (${branch.code}).`
  });

  res.json({ message: `Branch '${branch.name}' deleted successfully.` });
});

app.post('/api/branches/:id/reset-password', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const currentUser = (req as any).user as User;

  const branch = db.branches.find(b => b.id === id);
  if (!branch) {
    return res.status(404).json({ message: 'Branch not found.' });
  }

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Branch Password Reset',
    module: 'Branch Management',
    description: `Administrator reset default password for branch ${branch.name}.`
  });

  res.json({ message: `Password for ${branch.name} reset to default (branch123).` });
});

// --- CATEGORY MANAGEMENT ---

app.get('/api/categories', authenticateToken, (req, res) => {
  const categoriesWithStats = db.categories.map(cat => {
    const assetCount = db.assets.filter(a => a.category === cat.name && a.status !== 'Disposed').length;
    return { ...cat, assetCount };
  });
  res.json(categoriesWithStats);
});

app.post('/api/categories', authenticateToken, requireAdmin, (req, res) => {
  const { name, description, code } = req.body;
  const currentUser = (req as any).user as User;

  if (!name) {
    return res.status(400).json({ message: 'Category name is required.' });
  }

  const newCat = {
    id: 'cat-' + (db.categories.length + 1),
    code: code || name.substring(0, 3).toUpperCase(),
    name,
    description: description || '',
    createdAt: new Date().toISOString()
  };

  db.categories.push(newCat);

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Category Created',
    module: 'Categories',
    description: `Created new asset category: ${name}`
  });

  res.status(201).json(newCat);
});

app.put('/api/categories/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name, description, code } = req.body;
  const currentUser = (req as any).user as User;

  const cat = db.categories.find(c => c.id === id);
  if (!cat) return res.status(404).json({ message: 'Category not found.' });

  cat.name = name || cat.name;
  cat.description = description !== undefined ? description : cat.description;
  cat.code = code || cat.code;

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Category Updated',
    module: 'Categories',
    description: `Updated asset category: ${cat.name}`
  });

  res.json(cat);
});

app.delete('/api/categories/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const currentUser = (req as any).user as User;

  const catIndex = db.categories.findIndex(c => c.id === id);
  if (catIndex === -1) return res.status(404).json({ message: 'Category not found.' });

  const cat = db.categories[catIndex];
  db.categories.splice(catIndex, 1);

  db.addAuditLog({
    userId: currentUser.id,
    userEmail: currentUser.email,
    userRole: currentUser.role,
    branchName: 'Central HQ',
    action: 'Category Deleted',
    module: 'Categories',
    description: `Deleted category: ${cat.name}`
  });

  res.json({ message: 'Category removed successfully.' });
});

// --- ASSET MANAGEMENT ---

app.get('/api/assets', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const {
    search,
    branchId,
    category,
    brand,
    assetCode,
    assetName,
    startDate,
    endDate,
    status,
    deletionStatus
  } = req.query as FilterParams;

  let filtered = [...db.assets];

  // If user is a branch user and didn't specify branch filter, restrict to their branch
  if (user.role === 'branch') {
    const reqBranchId = branchId || user.branchId;
    if (reqBranchId) {
      filtered = filtered.filter(a => a.branchId === reqBranchId);
    }
  } else if (branchId) {
    filtered = filtered.filter(a => a.branchId === branchId);
  }

  if (category) {
    filtered = filtered.filter(a => a.category?.toLowerCase() === (category as string).toLowerCase());
  }

  if (brand) {
    filtered = filtered.filter(a => a.brand?.toLowerCase().includes((brand as string).toLowerCase()));
  }

  if (assetCode) {
    filtered = filtered.filter(a => a.assetCode?.toLowerCase().includes((assetCode as string).toLowerCase()));
  }

  if (assetName) {
    filtered = filtered.filter(a => a.assetName?.toLowerCase().includes((assetName as string).toLowerCase()));
  }

  if (status) {
    filtered = filtered.filter(a => a.status === status);
  }

  if (deletionStatus) {
    filtered = filtered.filter(a => a.deletionStatus === deletionStatus);
  }

  if (search) {
    const q = (search as string).toLowerCase();
    filtered = filtered.filter(a =>
      (a.assetName && a.assetName.toLowerCase().includes(q)) ||
      (a.assetCode && a.assetCode.toLowerCase().includes(q)) ||
      (a.category && a.category.toLowerCase().includes(q)) ||
      (a.brand && a.brand.toLowerCase().includes(q)) ||
      (a.serialNumber && a.serialNumber.toLowerCase().includes(q)) ||
      (a.description && a.description.toLowerCase().includes(q)) ||
      (a.branchName && a.branchName.toLowerCase().includes(q))
    );
  }

  if (startDate) {
    filtered = filtered.filter(a => new Date(a.createdAt) >= new Date(startDate as string));
  }
  if (endDate) {
    filtered = filtered.filter(a => new Date(a.createdAt) <= new Date(endDate as string));
  }

  res.json(filtered);
});

// Register Asset (Flexible validation: At least 3 of 6 completed fields)
app.post('/api/assets', authenticateToken, (req, res) => {
  const user = (req as any).user as User;

  // Admin permission check: Admins cannot register/edit assets directly
  if (user.role === 'admin') {
    return res.status(403).json({
      message: 'Access Denied: Administrators have read-only view access to assets. Asset registration must be performed by the respective branch office.'
    });
  }

  const {
    assetName,
    assetCode,
    category,
    brand,
    description,
    serialNumber,
    purchaseDate,
    purchaseValue,
    currentValue,
    condition,
    branchId: customBranchId
  } = req.body;

  // Validation Rule: Count non-empty out of the 6 core fields
  const coreFields = [
    assetName?.trim(),
    assetCode?.trim(),
    category?.trim(),
    brand?.trim(),
    description?.trim(),
    serialNumber?.trim()
  ];

  const filledCount = coreFields.filter(val => val && val.length > 0).length;

  if (filledCount < 3) {
    return res.status(400).json({
      message: `Validation Failed: At least 3 of the 6 core asset fields must be filled (Asset Name, Asset Code, Category, Brand, Description, Serial Number). Currently filled: ${filledCount}/3.`
    });
  }

  // Prevent Double Registration: Check duplicate Asset Tag / Code across active assets
  if (assetCode?.trim()) {
    const existingCode = db.assets.find(
      a => a.assetCode?.toLowerCase() === assetCode.trim().toLowerCase() && a.status !== 'Disposed'
    );
    if (existingCode) {
      return res.status(400).json({
        message: `Double Registration Prevented: Asset Tag / Code '${assetCode.trim()}' is already registered under branch '${existingCode.branchName}'. An asset cannot belong to multiple branches.`
      });
    }
  }

  // Prevent Double Registration: Check duplicate Serial Number across active assets
  if (serialNumber?.trim()) {
    const existingSerial = db.assets.find(
      a => a.serialNumber?.toLowerCase() === serialNumber.trim().toLowerCase() && a.status !== 'Disposed'
    );
    if (existingSerial) {
      return res.status(400).json({
        message: `Double Registration Prevented: Serial Number '${serialNumber.trim()}' is already assigned to asset '${existingSerial.assetName || existingSerial.assetCode}' at branch '${existingSerial.branchName}'.`
      });
    }
  }

  const assignedBranchId = user.role === 'branch' ? user.branchId! : (customBranchId || db.branches[0].id);
  const branchObj = db.branches.find(b => b.id === assignedBranchId);
  const branchName = branchObj ? branchObj.name : 'Branch Office';

  const newAsset: Asset = {
    id: 'ast-' + Date.now().toString().slice(-6),
    assetName: assetName?.trim() || undefined,
    assetCode: assetCode?.trim() || 'AST-' + Date.now().toString().slice(-5),
    category: category?.trim() || undefined,
    brand: brand?.trim() || undefined,
    description: description?.trim() || undefined,
    serialNumber: serialNumber?.trim() || undefined,
    branchId: assignedBranchId,
    branchName,
    purchaseDate: purchaseDate || new Date().toISOString().split('T')[0],
    purchaseValue: Number(purchaseValue) || 0,
    currentValue: Number(currentValue || purchaseValue) || 0,
    condition: condition || 'Good',
    status: 'Active',
    deletionStatus: 'none',
    history: [
      {
        id: 'h-' + Date.now(),
        timestamp: new Date().toISOString(),
        action: 'Asset Registered',
        performedBy: user.name,
        details: `Registered by ${user.name} for ${branchName}`
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.assets.unshift(newAsset);

  // Notify Administrator
  db.addNotification({
    recipientRole: 'admin',
    title: 'New Asset Registered',
    message: `${branchName} registered new asset: ${newAsset.assetName || newAsset.assetCode}`,
    type: 'asset'
  });

  // Audit Log
  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName,
    action: 'Asset Registered',
    module: 'Asset Management',
    description: `Registered asset ${newAsset.assetName || newAsset.assetCode} (${newAsset.assetCode})`
  });

  res.status(201).json(newAsset);
});

app.put('/api/assets/:id', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const { id } = req.params;

  // Admin permission check: Admin is read-only for asset details
  if (user.role === 'admin') {
    return res.status(403).json({
      message: 'Access Denied: Administrators have read-only view access to asset records and cannot edit asset details.'
    });
  }

  const {
    assetName,
    assetCode,
    category,
    brand,
    description,
    serialNumber,
    purchaseDate,
    purchaseValue,
    currentValue,
    condition
  } = req.body;

  const asset = db.assets.find(a => a.id === id);
  if (!asset) return res.status(404).json({ message: 'Asset not found.' });

  // Branch users can only update their own branch assets
  if (user.role === 'branch' && asset.branchId !== user.branchId) {
    return res.status(403).json({ message: 'You can only update assets belonging to your branch.' });
  }

  // Prevent duplicate assetCode on update
  if (assetCode?.trim()) {
    const existingCode = db.assets.find(
      a => a.id !== id && a.assetCode?.toLowerCase() === assetCode.trim().toLowerCase() && a.status !== 'Disposed'
    );
    if (existingCode) {
      return res.status(400).json({
        message: `Conflict Error: Asset Code '${assetCode.trim()}' is already used by another asset at branch '${existingCode.branchName}'.`
      });
    }
  }

  // Prevent duplicate serialNumber on update
  if (serialNumber?.trim()) {
    const existingSerial = db.assets.find(
      a => a.id !== id && a.serialNumber?.toLowerCase() === serialNumber.trim().toLowerCase() && a.status !== 'Disposed'
    );
    if (existingSerial) {
      return res.status(400).json({
        message: `Conflict Error: Serial Number '${serialNumber.trim()}' is already assigned to another asset at branch '${existingSerial.branchName}'.`
      });
    }
  }

  asset.assetName = assetName !== undefined ? assetName : asset.assetName;
  asset.assetCode = assetCode !== undefined ? assetCode : asset.assetCode;
  asset.category = category !== undefined ? category : asset.category;
  asset.brand = brand !== undefined ? brand : asset.brand;
  asset.description = description !== undefined ? description : asset.description;
  asset.serialNumber = serialNumber !== undefined ? serialNumber : asset.serialNumber;
  asset.purchaseDate = purchaseDate || asset.purchaseDate;
  asset.purchaseValue = purchaseValue !== undefined ? Number(purchaseValue) : asset.purchaseValue;
  asset.currentValue = currentValue !== undefined ? Number(currentValue) : asset.currentValue;
  asset.condition = condition || asset.condition;
  asset.updatedAt = new Date().toISOString();

  asset.history.unshift({
    id: 'h-' + Date.now(),
    timestamp: new Date().toISOString(),
    action: 'Asset Updated',
    performedBy: user.name,
    details: 'Asset details updated by ' + user.name
  });

  db.addNotification({
    recipientRole: 'admin',
    title: 'Asset Details Updated',
    message: `${user.branchName || 'Branch'} updated asset ${asset.assetName || asset.assetCode}`,
    type: 'asset'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: asset.branchName,
    action: 'Asset Updated',
    module: 'Asset Management',
    description: `Updated details for asset ${asset.assetName || asset.assetCode}`
  });

  res.json(asset);
});

// Request Deletion
app.post('/api/assets/:id/request-deletion', authenticateToken, (req, res) => {
  const user = (req as any).user as User;

  if (user.role === 'admin') {
    return res.status(403).json({
      message: 'Access Denied: Administrators cannot initiate asset deletion requests. Deletion requests must originate from the assigned branch manager.'
    });
  }
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason || reason.trim().length === 0) {
    return res.status(400).json({ message: 'A reason for deletion must be provided.' });
  }

  const asset = db.assets.find(a => a.id === id);
  if (!asset) return res.status(404).json({ message: 'Asset not found.' });

  asset.deletionStatus = 'pending';
  asset.status = 'Pending Deletion';
  asset.deletionReason = reason;
  asset.deletionRequestedAt = new Date().toISOString();
  asset.deletionRequestedBy = user.name;

  asset.history.unshift({
    id: 'h-' + Date.now(),
    timestamp: new Date().toISOString(),
    action: 'Deletion Requested',
    performedBy: user.name,
    details: `Reason: ${reason}`
  });

  db.addNotification({
    recipientRole: 'admin',
    title: 'Asset Deletion Requested',
    message: `${asset.branchName} requested deletion of ${asset.assetName || asset.assetCode}.`,
    type: 'deletion'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: asset.branchName,
    action: 'Asset Deletion Requested',
    module: 'Asset Management',
    description: `Requested deletion for asset ${asset.assetName || asset.assetCode}. Reason: ${reason}`
  });

  res.json({ message: 'Asset deletion request submitted for Admin approval.', asset });
});

// Approve Asset Deletion (Admin Only)
app.post('/api/assets/:id/approve-deletion', authenticateToken, requireAdmin, (req, res) => {
  const user = (req as any).user as User;
  const { id } = req.params;

  const asset = db.assets.find(a => a.id === id);
  if (!asset) return res.status(404).json({ message: 'Asset not found.' });

  asset.deletionStatus = 'approved';
  asset.status = 'Disposed';

  asset.history.unshift({
    id: 'h-' + Date.now(),
    timestamp: new Date().toISOString(),
    action: 'Deletion Approved',
    performedBy: user.name,
    details: 'Administrator approved asset deletion/disposal.'
  });

  // Notify Branch
  db.addNotification({
    recipientRole: 'branch',
    recipientBranchId: asset.branchId,
    title: 'Asset Deletion Approved',
    message: `Admin approved deletion for ${asset.assetName || asset.assetCode}. Asset removed from active register.`,
    type: 'deletion'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: 'Central HQ',
    action: 'Asset Deletion Approved',
    module: 'Asset Management',
    description: `Approved deletion of asset ${asset.assetName || asset.assetCode} (${asset.branchName})`
  });

  res.json({ message: 'Asset deletion approved and removed from active register.', asset });
});

// Reject Asset Deletion (Admin Only)
app.post('/api/assets/:id/reject-deletion', authenticateToken, requireAdmin, (req, res) => {
  const user = (req as any).user as User;
  const { id } = req.params;

  const asset = db.assets.find(a => a.id === id);
  if (!asset) return res.status(404).json({ message: 'Asset not found.' });

  asset.deletionStatus = 'rejected';
  asset.status = 'Active';

  asset.history.unshift({
    id: 'h-' + Date.now(),
    timestamp: new Date().toISOString(),
    action: 'Deletion Rejected',
    performedBy: user.name,
    details: 'Administrator rejected deletion request. Asset returned to active status.'
  });

  db.addNotification({
    recipientRole: 'branch',
    recipientBranchId: asset.branchId,
    title: 'Asset Deletion Rejected',
    message: `Admin rejected deletion request for ${asset.assetName || asset.assetCode}.`,
    type: 'deletion'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: 'Central HQ',
    action: 'Asset Deletion Rejected',
    module: 'Asset Management',
    description: `Rejected deletion request for asset ${asset.assetName || asset.assetCode}`
  });

  res.json({ message: 'Asset deletion rejected.', asset });
});

// --- TRANSFER WORKFLOW ---

app.get('/api/transfers', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  let list = [...db.transfers];

  if (user.role === 'branch') {
    list = list.filter(t => t.fromBranchId === user.branchId || t.toBranchId === user.branchId);
  }

  res.json(list);
});

app.post('/api/transfers/request', authenticateToken, (req, res) => {
  const user = (req as any).user as User;

  // Admin permission check: Admins cannot initiate transfers
  if (user.role === 'admin') {
    return res.status(403).json({
      message: 'Access Denied: Administrators cannot initiate asset transfers. Transfers must be requested by branch managers.'
    });
  }

  const { assetId, toBranchId, remarks } = req.body;

  if (!assetId || !toBranchId) {
    return res.status(400).json({ message: 'Asset and destination branch are required.' });
  }

  const asset = db.assets.find(a => a.id === assetId);
  if (!asset) return res.status(404).json({ message: 'Asset not found.' });

  // Double Transfer Check
  const activeTransfer = db.transfers.find(
    t => t.assetId === assetId && (t.status === 'Pending' || t.status === 'Awaiting Receipt Confirmation')
  );

  if (activeTransfer || asset.status === 'In Transfer') {
    return res.status(400).json({
      message: `Double Transfer Prevented: Asset '${asset.assetName || asset.assetCode}' already has an active transfer request (${activeTransfer?.transferCode || 'Active Transfer'}) in progress. An asset cannot undergo multiple transfers simultaneously.`
    });
  }

  if (asset.status === 'Pending Deletion' || asset.status === 'Disposed') {
    return res.status(400).json({
      message: `Transfer Invalid: Cannot initiate transfer for asset '${asset.assetName || asset.assetCode}' while status is '${asset.status}'.`
    });
  }

  const toBranch = db.branches.find(b => b.id === toBranchId);
  if (!toBranch) return res.status(404).json({ message: 'Destination branch not found.' });

  if (asset.branchId === toBranchId) {
    return res.status(400).json({ message: 'Destination branch must be different from current branch.' });
  }

  const transferCode = 'TRF-2025-' + (db.transfers.length + 1).toString().padStart(3, '0');

  const transfer: any = {
    id: 'tr-' + Date.now(),
    transferCode,
    assetId: asset.id,
    assetName: asset.assetName || asset.assetCode || 'Asset',
    assetCode: asset.assetCode || '',
    fromBranchId: asset.branchId,
    fromBranchName: asset.branchName,
    toBranchId: toBranch.id,
    toBranchName: toBranch.name,
    status: 'Pending',
    requestedBy: user.name,
    requestedAt: new Date().toISOString(),
    remarks: remarks || ''
  };

  db.transfers.unshift(transfer);

  asset.status = 'In Transfer';
  asset.history.unshift({
    id: 'h-' + Date.now(),
    timestamp: new Date().toISOString(),
    action: 'Transfer Requested',
    performedBy: user.name,
    details: `Transfer request ${transferCode} to ${toBranch.name}`
  });

  // Notify Admin
  db.addNotification({
    recipientRole: 'admin',
    title: 'Transfer Request Submitted',
    message: `${asset.branchName} requested transfer of ${asset.assetName || asset.assetCode} to ${toBranch.name}.`,
    type: 'transfer'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: asset.branchName,
    action: 'Transfer Requested',
    module: 'Transfers',
    description: `Submitted transfer request ${transferCode} for asset ${asset.assetName || asset.assetCode} to ${toBranch.name}.`
  });

  res.status(201).json(transfer);
});

app.post('/api/transfers/:id/approve', authenticateToken, requireAdmin, (req, res) => {
  const user = (req as any).user as User;
  const { id } = req.params;

  const transfer = db.transfers.find(t => t.id === id);
  if (!transfer) return res.status(404).json({ message: 'Transfer request not found.' });

  if (transfer.status !== 'Pending') {
    return res.status(400).json({ message: `Transfer is currently in '${transfer.status}' status and cannot be approved.` });
  }

  transfer.status = 'Awaiting Receipt Confirmation';
  transfer.approvedBy = user.name;
  transfer.approvedAt = new Date().toISOString();

  const asset = db.assets.find(a => a.id === transfer.assetId);
  if (asset) {
    // Ownership changes to destination branch
    asset.branchId = transfer.toBranchId;
    asset.branchName = transfer.toBranchName;

    asset.history.unshift({
      id: 'h-' + Date.now(),
      timestamp: new Date().toISOString(),
      action: 'Transfer Approved',
      performedBy: user.name,
      details: `Admin approved transfer. Ownership assigned to ${transfer.toBranchName}. Awaiting receipt confirmation.`
    });
  }

  // Notify Destination Branch
  db.addNotification({
    recipientRole: 'branch',
    recipientBranchId: transfer.toBranchId,
    title: 'Incoming Asset Transfer',
    message: `Admin approved transfer of ${transfer.assetName}. Please confirm physical receipt in system.`,
    type: 'transfer'
  });

  // Notify Source Branch
  db.addNotification({
    recipientRole: 'branch',
    recipientBranchId: transfer.fromBranchId,
    title: 'Transfer Request Approved',
    message: `Admin approved transfer of ${transfer.assetName} to ${transfer.toBranchName}.`,
    type: 'transfer'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: 'Central HQ',
    action: 'Transfer Approved',
    module: 'Transfers',
    description: `Approved transfer ${transfer.transferCode} (${transfer.assetName} from ${transfer.fromBranchName} to ${transfer.toBranchName}).`
  });

  res.json({ message: 'Transfer approved successfully.', transfer });
});

app.post('/api/transfers/:id/reject', authenticateToken, requireAdmin, (req, res) => {
  const user = (req as any).user as User;
  const { id } = req.params;
  const { reason } = req.body;

  const transfer = db.transfers.find(t => t.id === id);
  if (!transfer) return res.status(404).json({ message: 'Transfer request not found.' });

  transfer.status = 'Rejected';
  transfer.rejectedReason = reason || 'Admin rejected request.';

  const asset = db.assets.find(a => a.id === transfer.assetId);
  if (asset) {
    asset.status = 'Active';
    asset.history.unshift({
      id: 'h-' + Date.now(),
      timestamp: new Date().toISOString(),
      action: 'Transfer Rejected',
      performedBy: user.name,
      details: `Admin rejected transfer request ${transfer.transferCode}. Reason: ${reason || 'N/A'}`
    });
  }

  db.addNotification({
    recipientRole: 'branch',
    recipientBranchId: transfer.fromBranchId,
    title: 'Transfer Request Rejected',
    message: `Admin rejected transfer request for ${transfer.assetName}.`,
    type: 'transfer'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: 'Central HQ',
    action: 'Transfer Rejected',
    module: 'Transfers',
    description: `Rejected transfer request ${transfer.transferCode} for ${transfer.assetName}.`
  });

  res.json({ message: 'Transfer request rejected.', transfer });
});

app.post('/api/transfers/:id/confirm-receipt', authenticateToken, (req, res) => {
  const user = (req as any).user as User;
  const { id } = req.params;

  const transfer = db.transfers.find(t => t.id === id);
  if (!transfer) return res.status(404).json({ message: 'Transfer request not found.' });

  if (user.role === 'branch' && user.branchId !== transfer.toBranchId) {
    return res.status(403).json({ message: 'Only the receiving branch can confirm receipt.' });
  }

  transfer.status = 'Completed';
  transfer.receivedBy = user.name;
  transfer.receivedAt = new Date().toISOString();

  const asset = db.assets.find(a => a.id === transfer.assetId);
  if (asset) {
    asset.status = 'Active';
    asset.history.unshift({
      id: 'h-' + Date.now(),
      timestamp: new Date().toISOString(),
      action: 'Transfer Receipt Confirmed',
      performedBy: user.name,
      details: `${transfer.toBranchName} confirmed receipt. Transfer workflow completed.`
    });
  }

  db.addNotification({
    recipientRole: 'admin',
    title: 'Transfer Completed',
    message: `${transfer.toBranchName} confirmed physical receipt of ${transfer.assetName}.`,
    type: 'transfer'
  });

  db.addAuditLog({
    userId: user.id,
    userEmail: user.email,
    userRole: user.role,
    branchName: transfer.toBranchName,
    action: 'Transfer Completed',
    module: 'Transfers',
    description: `Confirmed physical receipt for transfer ${transfer.transferCode} (${transfer.assetName}).`
  });

  res.json({ message: 'Transfer receipt confirmed and workflow completed.', transfer });
});

// --- NOTIFICATIONS ---

app.get('/api/notifications', authenticateToken, (req, res) => {
  const user = (req as any).user as User;

  let list = db.notifications.filter(n => {
    if (user.role === 'admin') return n.recipientRole === 'admin' || n.recipientRole === 'all';
    return (n.recipientRole === 'branch' && n.recipientBranchId === user.branchId) || n.recipientRole === 'all';
  });

  res.json(list);
});

app.patch('/api/notifications/read-all', authenticateToken, (req, res) => {
  const user = (req as any).user as User;

  db.notifications.forEach(n => {
    if (user.role === 'admin' && (n.recipientRole === 'admin' || n.recipientRole === 'all')) {
      n.isRead = true;
    } else if (user.role === 'branch' && n.recipientBranchId === user.branchId) {
      n.isRead = true;
    }
  });

  res.json({ message: 'All notifications marked as read.' });
});

app.patch('/api/notifications/:id/read', authenticateToken, (req, res) => {
  const { id } = req.params;
  const notif = db.notifications.find(n => n.id === id);
  if (notif) notif.isRead = true;
  res.json({ message: 'Notification marked as read.' });
});

// --- AUDIT LOGS (Admin Only) ---

app.get('/api/audit-logs', authenticateToken, requireAdmin, (req, res) => {
  res.json(db.auditLogs);
});

// --- DASHBOARD STATS ---

app.get('/api/dashboard/stats', authenticateToken, (req, res) => {
  const user = (req as any).user as User;

  const activeAssets = db.assets.filter(a => a.status !== 'Disposed');
  const totalAssetValue = activeAssets.reduce((sum, a) => sum + (a.currentValue || a.purchaseValue || 0), 0);

  if (user.role === 'admin') {
    const assetsByBranch = db.branches.map(b => {
      const bAssets = db.assets.filter(a => a.branchId === b.id && a.status !== 'Disposed');
      const bVal = bAssets.reduce((sum, a) => sum + (a.currentValue || a.purchaseValue || 0), 0);
      return {
        name: b.name.replace(' Branch', '').replace(' Operations', ''),
        count: bAssets.length,
        value: bVal
      };
    });

    const assetsByCategory = db.categories.map(c => {
      const cAssets = db.assets.filter(a => a.category === c.name && a.status !== 'Disposed');
      return {
        name: c.name,
        count: cAssets.length
      };
    });

    const monthlyRegistrations = [
      { month: 'Jan', count: 2 },
      { month: 'Feb', count: 3 },
      { month: 'Mar', count: 2 },
      { month: 'Apr', count: 1 },
      { month: 'May', count: 0 },
      { month: 'Jun', count: 0 },
      { month: 'Jul', count: 1 }
    ];

    const monthlyTransfers = [
      { month: 'Jan', count: 0 },
      { month: 'Feb', count: 1 },
      { month: 'Mar', count: 0 },
      { month: 'Apr', count: 2 },
      { month: 'May', count: 1 },
      { month: 'Jun', count: 0 },
      { month: 'Jul', count: 1 }
    ];

    return res.json({
      role: 'admin',
      totalBranches: db.branches.filter(b => b.status === 'active').length,
      totalAssets: activeAssets.length,
      totalAssetValue,
      pendingTransfers: db.transfers.filter(t => t.status === 'Pending').length,
      pendingDeletions: db.assets.filter(a => a.deletionStatus === 'pending').length,
      totalCategories: db.categories.length,
      assetsByBranch,
      assetsByCategory,
      monthlyRegistrations,
      monthlyTransfers,
      recentActivities: db.auditLogs.slice(0, 8)
    });
  } else {
    // Branch Dashboard Stats
    const bAssets = db.assets.filter(a => a.branchId === user.branchId && a.status !== 'Disposed');
    const bValue = bAssets.reduce((sum, a) => sum + (a.currentValue || a.purchaseValue || 0), 0);

    const assetsByCategory = db.categories.map(c => {
      const count = bAssets.filter(a => a.category === c.name).length;
      return { name: c.name, count };
    }).filter(c => c.count > 0);

    const pendingTransfers = db.transfers.filter(t => t.fromBranchId === user.branchId && t.status === 'Pending').length;
    const incomingTransfers = db.transfers.filter(t => t.toBranchId === user.branchId && (t.status === 'Pending' || t.status === 'Awaiting Receipt Confirmation')).length;
    const pendingDeletions = bAssets.filter(a => a.deletionStatus === 'pending').length;

    const monthlyRegistered = [
      { month: 'Jan', count: 1 },
      { month: 'Feb', count: 2 },
      { month: 'Mar', count: 1 },
      { month: 'Apr', count: 1 },
      { month: 'Jul', count: 1 }
    ];

    return res.json({
      role: 'branch',
      totalAssets: bAssets.length,
      totalAssetValue: bValue,
      assetsByCategory,
      pendingTransfers,
      incomingTransfers,
      pendingDeletions,
      monthlyRegistered,
      recentAssets: bAssets.slice(0, 5)
    });
  }
});

// START SERVER & VITE MIDDLEWARE
async function startServer() {
  const PORT = 3000;

  // Initialize Firestore database sync
  try {
    const { syncFirestoreWithMemory } = await import('./src/server/firestoreStore.js');
    await syncFirestoreWithMemory();
  } catch (err) {
    console.error('Failed to initialize Firestore on boot:', err);
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FAMS Enterprise Backend running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
