import React, { useState, useEffect } from 'react';
import { User } from './types';
import { getAuthToken, setAuthToken, fetchApi } from './utils/api';
import { ToastProvider, useToast } from './components/ToastContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { SessionTimeoutModal } from './components/SessionTimeoutModal';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BranchesPage } from './pages/BranchesPage';
import { AssetsPage } from './pages/AssetsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { TransfersPage } from './pages/TransfersPage';
import { ReportsPage } from './pages/ReportsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsPage } from './pages/SettingsPage';

function MainApp() {
  const { success, error } = useToast();
  
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Inactivity Minutes (Default 15 min)
  const [inactivityMinutes, setInactivityMinutes] = useState<number>(() => {
    const saved = localStorage.getItem('fams_inactivity_mins');
    return saved ? parseInt(saved, 10) : 15;
  });

  const handleInactivityChange = (mins: number) => {
    setInactivityMinutes(mins);
    localStorage.setItem('fams_inactivity_mins', mins.toString());
    success(`Inactivity session timeout set to ${mins} minutes.`);
  };

  // Dark mode
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const stored = localStorage.getItem('fams_theme');
    return stored ? stored === 'dark' : true; // Default dark / slate mode
  });

  // Cross-page state helpers
  const [preselectedBranchId, setPreselectedBranchId] = useState<string | undefined>();
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');

  // Apply dark mode class to html document
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('fams_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('fams_theme', 'light');
    }
  }, [isDarkMode]);

  // Check auth session
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }

    fetchApi<{ user: User }>('/api/auth/me')
      .then(res => {
        setUser(res.user);
      })
      .catch(() => {
        setAuthToken(null);
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleLoginSuccess = (token: string, userData: User) => {
    setAuthToken(token);
    setUser(userData);
    setActiveTab('dashboard');
  };

  const handleLogout = async (reason?: string) => {
    try {
      await fetchApi('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setUser(null);
    if (reason) {
      error(reason);
    } else {
      success('Logged out safely');
    }
  };

  const handleQuickRoleSwitch = async (email: string, pass: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass })
      });
      const data = await res.json();
      if (res.ok) {
        setAuthToken(data.token);
        setUser(data.user);
        success(`Switched role to: ${data.user.name}`);
      }
    } catch (err) {
      //
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400 font-medium">Initializing Enterprise Portal...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors">
      
      {/* Top Navbar */}
      <Navbar
        user={user}
        onLogout={handleLogout}
        onOpenChangePassword={() => setActiveTab('settings')}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        onGlobalSearch={(q) => {
          setGlobalSearchQuery(q);
          if (q.trim()) {
            setActiveTab('assets');
          }
        }}
      />

      <div className="flex">
        {/* Left Collapsible Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab !== 'assets') {
              setPreselectedBranchId(undefined);
            }
          }}
          userRole={user.role}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          onLogout={handleLogout}
        />

        {/* Main Content Area */}
        <main
          className={`flex-1 transition-all duration-300 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto ${
            isSidebarCollapsed ? 'ml-16' : 'ml-64'
          }`}
        >
          {activeTab === 'dashboard' && (
            <DashboardPage
              user={user}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'branches' && (
            <BranchesPage
              userRole={user.role}
              onSelectBranchForAssets={(branchId) => {
                setPreselectedBranchId(branchId);
                setActiveTab('assets');
              }}
            />
          )}

          {activeTab === 'assets' && (
            <AssetsPage
              user={user}
              preselectedBranchId={preselectedBranchId}
              globalSearchQuery={globalSearchQuery}
            />
          )}

          {activeTab === 'categories' && (
            <CategoriesPage
              userRole={user.role}
              onSelectCategoryForAssets={(catName) => {
                setGlobalSearchQuery(catName);
                setActiveTab('assets');
              }}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersPage user={user} />
          )}

          {activeTab === 'reports' && (
            <ReportsPage user={user} />
          )}

          {activeTab === 'audit-logs' && user.role === 'admin' && (
            <AuditLogsPage />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              user={user}
              isDarkMode={isDarkMode}
              onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
              inactivityMinutes={inactivityMinutes}
              onChangeInactivityMinutes={handleInactivityChange}
            />
          )}
        </main>
      </div>

      {/* Auto Session Inactivity Timeout Modal */}
      <SessionTimeoutModal
        onLogout={handleLogout}
        inactivityMinutes={inactivityMinutes}
      />

    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <MainApp />
    </ToastProvider>
  );
}
