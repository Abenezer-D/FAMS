import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ShieldAlert, Clock, RefreshCw, LogOut } from 'lucide-react';
import { fetchApi } from '../utils/api';

interface SessionTimeoutModalProps {
  onLogout: (reason?: string) => void;
  inactivityMinutes?: number; // Default 15 mins
}

export const SessionTimeoutModal: React.FC<SessionTimeoutModalProps> = ({
  onLogout,
  inactivityMinutes = 15
}) => {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const lastActivityRef = useRef<number>(Date.now());
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const WARNING_DURATION_SEC = 60; // 60 seconds warning before auto logout
  const INACTIVITY_MS = Math.max(1, inactivityMinutes) * 60 * 1000;

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    if (showWarning) {
      // User performed action while modal was up (or clicked stay logged in)
      setShowWarning(false);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    }
  }, [showWarning]);

  // Listen to user activity
  useEffect(() => {
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    const handleUserActivity = () => {
      // Only reset activity timestamp if not currently showing warning modal
      if (!showWarning) {
        lastActivityRef.current = Date.now();
      }
    };

    events.forEach(evt => window.addEventListener(evt, handleUserActivity, { passive: true }));

    return () => {
      events.forEach(evt => window.removeEventListener(evt, handleUserActivity));
    };
  }, [showWarning]);

  // Periodic inactivity check
  useEffect(() => {
    const checkInactivity = () => {
      const idleTime = Date.now() - lastActivityRef.current;
      const warningThreshold = INACTIVITY_MS - WARNING_DURATION_SEC * 1000;

      if (idleTime >= warningThreshold && !showWarning) {
        setShowWarning(true);
        setSecondsLeft(WARNING_DURATION_SEC);
      }
    };

    const interval = setInterval(checkInactivity, 3000); // Check every 3 seconds
    return () => clearInterval(interval);
  }, [INACTIVITY_MS, showWarning]);

  // Countdown when warning is active
  useEffect(() => {
    if (!showWarning) return;

    countdownIntervalRef.current = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          setShowWarning(false);
          onLogout('Session expired due to 15 minutes of inactivity for enterprise data security.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, [showWarning, onLogout]);

  const handleExtendSession = async () => {
    try {
      await fetchApi('/api/auth/session');
    } catch (err) {
      // ignore
    }
    lastActivityRef.current = Date.now();
    setShowWarning(false);
  };

  if (!showWarning) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 text-slate-900 dark:text-slate-100 relative overflow-hidden">
        
        {/* Top Accent bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 animate-pulse" />

        <div className="flex items-start gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl shrink-0 border border-amber-500/20">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>Session Inactivity Warning</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              For security compliance, inactive sessions are automatically disconnected.
            </p>
          </div>
        </div>

        {/* Countdown Box */}
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
            <Clock className="w-5 h-5 text-amber-500 animate-spin" />
            <span className="text-xs font-medium">Auto Logout In:</span>
          </div>
          <div className="text-2xl font-black font-mono tracking-tight text-amber-600 dark:text-amber-400">
            {secondsLeft}s
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={() => onLogout('User manually terminated session during inactivity warning.')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4 text-slate-400" />
            <span>Logout Now</span>
          </button>

          <button
            onClick={handleExtendSession}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Stay Logged In</span>
          </button>
        </div>
      </div>
    </div>
  );
};