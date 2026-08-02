import React, { useState, useEffect } from 'react';
import { Settings, KeyRound, Sun, Moon, ShieldCheck, Building2, CheckCircle2, Lock, ShieldAlert, Laptop, Trash2, RefreshCw, Clock } from 'lucide-react';
import { User, UserSession } from '../types';
import { fetchApi } from '../utils/api';
import { useToast } from '../components/ToastContext';

interface SettingsPageProps {
  user: User;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  inactivityMinutes: number;
  onChangeInactivityMinutes: (mins: number) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  isDarkMode,
  onToggleDarkMode,
  inactivityMinutes,
  onChangeInactivityMinutes
}) => {
  const { success, error } = useToast();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Active Sessions
  const [currentSession, setCurrentSession] = useState<UserSession | null>(null);
  const [allSessions, setAllSessions] = useState<UserSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const fetchSessionInfo = async () => {
    try {
      const res = await fetchApi<{ session: UserSession }>('/api/auth/session');
      if (res.session) setCurrentSession(res.session);
    } catch (err) {
      //
    }
  };

  const fetchAllActiveSessions = async () => {
    if (user.role !== 'admin') return;
    setLoadingSessions(true);
    try {
      const res = await fetchApi<UserSession[]>('/api/auth/sessions');
      setAllSessions(res);
    } catch (err) {
      //
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    fetchSessionInfo();
    if (user.role === 'admin') {
      fetchAllActiveSessions();
    }
  }, [user.role]);

  const handleTerminateSession = async (sessionId: string) => {
    try {
      await fetchApi(`/api/auth/sessions/${sessionId}`, { method: 'DELETE' });
      success(`Session ${sessionId} terminated.`);
      fetchAllActiveSessions();
    } catch (err: any) {
      error(err.message || 'Failed to terminate session.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      error('New password and confirmation do not match.');
      return;
    }
    if (newPassword.length < 6) {
      error('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await fetchApi('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword })
      });
      success('Password updated successfully!');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      error(err.message || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
          System Settings & Enterprise Security Governance
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Manage session security thresholds, password controls, active token invalidation, and dark mode theme.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Security / Password Form */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
            <KeyRound className="w-4 h-4 text-indigo-500" />
            <span>Change Account Password</span>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Current Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={oldPassword}
                onChange={e => setOldPassword(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                New Password (min 6 chars)
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-md transition-colors"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* System & Session Timeout Controls */}
        <div className="space-y-6">
          
          {/* Session Inactivity Timeout Setting */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span>Inactivity Session Timeout</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically disconnect idle sessions after period of non-interaction to prevent unauthorized access.
            </p>

            <div className="grid grid-cols-4 gap-2 pt-1 text-xs font-semibold">
              {[5, 15, 30, 60].map(mins => (
                <button
                  key={mins}
                  onClick={() => onChangeInactivityMinutes(mins)}
                  className={`py-2 rounded-xl border transition-all ${
                    inactivityMinutes === mins
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-md'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          {/* Theme Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              {isDarkMode ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
              <span>Appearance & Theme</span>
            </h3>
            <p className="text-xs text-slate-500">
              Toggle between high-contrast light layout and eye-friendly dark workspace theme.
            </p>
            <button
              onClick={onToggleDarkMode}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-200 transition-colors flex items-center gap-2"
            >
              {isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>

          {/* Account Profile Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Current Session Details</span>
            </h3>
            <div className="space-y-1.5 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
              <p>User: <strong className="text-slate-900 dark:text-white font-sans">{user.name} ({user.email})</strong></p>
              <p>Session ID: <strong className="text-indigo-600 dark:text-indigo-400">{currentSession?.sessionId || 'Active JWT Session'}</strong></p>
              <p>Logged In IP: <strong className="text-slate-900 dark:text-white">{currentSession?.ipAddress || '127.0.0.1'}</strong></p>
              <p>Security Headers: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Active (SAMEORIGIN, Anti-XSS, No-Cache)</span></p>
            </div>
          </div>

        </div>

      </div>

      {/* Admin Session Governance Section */}
      {user.role === 'admin' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Laptop className="w-5 h-5 text-indigo-500" />
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                Active System Sessions ({allSessions.length})
              </h3>
            </div>
            <button
              onClick={fetchAllActiveSessions}
              disabled={loadingSessions}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 transition-colors flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Administrators can monitor live connected sessions across all branch offices and forcibly revoke sessions if suspicious activity occurs.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-2.5 rounded-l-xl">User / Branch</th>
                  <th className="px-4 py-2.5">Session ID</th>
                  <th className="px-4 py-2.5">IP Address</th>
                  <th className="px-4 py-2.5">Login Time</th>
                  <th className="px-4 py-2.5">Last Active</th>
                  <th className="px-4 py-2.5 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {allSessions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                      No active tracked sessions found.
                    </td>
                  </tr>
                ) : (
                  allSessions.map(s => (
                    <tr key={s.sessionId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {s.userName}
                        <div className="text-[10px] text-slate-400 font-normal">{s.branchName}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-indigo-500">{s.sessionId}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{s.ipAddress}</td>
                      <td className="px-4 py-3 text-slate-500">{new Date(s.createdAt).toLocaleTimeString()}</td>
                      <td className="px-4 py-3 text-slate-500">{new Date(s.lastActiveAt).toLocaleTimeString()}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleTerminateSession(s.sessionId)}
                          className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold transition-colors flex items-center gap-1 ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
