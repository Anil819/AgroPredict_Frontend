import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, Bell, CheckCircle2, X } from 'lucide-react';
import { systemAPI, notificationsAPI } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

const SystemContext = createContext();

export function SystemProvider({ children }) {
  const { user } = useAuth();
  const [systemStatus, setSystemStatus] = useState({
    settings: {
      maintenance: false,
      registrations: true,
      chatbot: true,
      email: true,
      analytics: true,
      videoUpload: true,
      photoUpload: true,
      apiDebug: false,
    },
    models: [
      { id: 'crop_rec', name: 'Crop Recommendation', enabled: true, status: 'healthy' },
      { id: 'disease_det', name: 'Disease Detection', enabled: true, status: 'healthy' },
      { id: 'yield_pred', name: 'Yield Prediction', enabled: true, status: 'healthy' },
      { id: 'profit_pred', name: 'Profit Prediction', enabled: true, status: 'healthy' },
      { id: 'soil_anal', name: 'Soil Analysis', enabled: true, status: 'healthy' },
      { id: 'irrigation', name: 'Irrigation Advisor', enabled: true, status: 'healthy' },
    ],
    maintenance: false,
    chatbot: true,
    registrations: true,
  });

  const [loading, setLoading] = useState(true);
  const [popupNotification, setPopupNotification] = useState(null);
  const [dismissedPopupIds, setDismissedPopupIds] = useState(new Set());

  const fetchStatus = useCallback(async () => {
    try {
      const res = await systemAPI.getStatus();
      if (res?.data) {
        setSystemStatus(prev => ({
          ...prev,
          ...res.data,
          settings: {
            ...prev.settings,
            ...(res.data.settings || {})
          }
        }));
      }
    } catch {
      // Backend unreachable; keep fallback defaults
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll notifications for real-time admin broadcasts across the whole platform
  const fetchBroadcasts = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationsAPI.list();
      const list = Array.isArray(res?.data) ? res.data : [];
      const urgent = list.filter(n => !n.read && (
        n.type === 'broadcast' ||
        n.type === 'admin_alert' ||
        n.priority === 'high' ||
        n.priority === 'popup'
      ));

      if (urgent.length > 0) {
        const top = urgent.find(n => !dismissedPopupIds.has(n.id));
        if (top) {
          setPopupNotification(top);
        }
      }
    } catch {
      // Silent catch
    }
  }, [user, dismissedPopupIds]);

  useEffect(() => {
    fetchStatus();
    const statusInterval = setInterval(fetchStatus, 10000);
    return () => clearInterval(statusInterval);
  }, [fetchStatus]);

  const handleDismissPopup = (id) => {
    setDismissedPopupIds(prev => new Set([...prev, id]));
    setPopupNotification(null);
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
    } catch {}
    handleDismissPopup(id);
  };

  const isModelEnabled = (modelId) => {
    if (!systemStatus?.models) return true;
    const found = systemStatus.models.find(m => m.id === modelId);
    return found ? Boolean(found.enabled) : true;
  };

  const isChatbotEnabled = systemStatus?.settings?.chatbot !== false && systemStatus?.chatbot !== false;
  const isRegistrationAllowed = systemStatus?.settings?.registrations !== false && systemStatus?.registrations !== false;
  const isMaintenance = Boolean(systemStatus?.settings?.maintenance || systemStatus?.maintenance);
  const isMediaUploadAllowed = (type = 'video') => {
    const key = type === 'video' ? 'videoUpload' : 'photoUpload';
    return systemStatus?.settings?.[key] !== false;
  };

  const isAdmin = user?.accountType === 'Admin' || user?.role === 'admin';

  return (
    <SystemContext.Provider value={{
      systemStatus,
      loading,
      refreshSystemStatus: fetchStatus,
      isModelEnabled,
      isChatbotEnabled,
      isRegistrationAllowed,
      isMaintenance,
      isMediaUploadAllowed,
    }}>
      {/* ── GLOBAL MAINTENANCE BANNER (For non-admin users across entire website) ── */}
      {isMaintenance && !isAdmin && (
        <div className="bg-amber-600 text-white px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-md sticky top-0 z-50">
          <ShieldAlert size={16} className="animate-pulse" />
          <span>⚠️ Platform Maintenance Mode: AgroPredict AI is undergoing scheduled maintenance by administrators. Model predictions are temporarily paused.</span>
        </div>
      )}

      {/* ── REAL-TIME POPUP MODAL (Admin Broadcast to ALL users on ANY page) ── */}
      <AnimatePresence>
        {popupNotification && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-lg bg-white dark:bg-dark-card rounded-3xl shadow-2xl border-2 border-red-200 dark:border-red-900 overflow-hidden"
            >
              <div className="p-5 text-white flex items-center justify-between bg-gradient-to-r from-red-600 to-rose-700">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-sm">
                    <ShieldAlert size={24} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-white/25">
                      🛡️ Admin Announcement
                    </span>
                    <h3 className="text-lg font-bold mt-0.5">
                      {popupNotification.title || 'Official Platform Notice'}
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => handleDismissPopup(popupNotification.id)}
                  className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-dark-border pb-3">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    From: {popupNotification.sender || 'System Administrator'}
                  </span>
                  <span>{popupNotification.createdAt?.slice(0, 10)}</span>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-100 dark:border-dark-border text-slate-800 dark:text-slate-100 text-sm leading-relaxed whitespace-pre-wrap">
                  {popupNotification.message}
                </div>

                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Bell size={13} className="text-primary-500" />
                  <span>Broadcast announcement from system administration.</span>
                </div>
              </div>

              <div className="p-5 bg-slate-50 dark:bg-dark-bg border-t border-slate-100 dark:border-dark-border flex justify-end gap-3">
                <button
                  onClick={() => handleDismissPopup(popupNotification.id)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Dismiss
                </button>
                <button
                  onClick={() => handleMarkRead(popupNotification.id)}
                  className="px-5 py-2 text-sm font-bold bg-primary-600 hover:bg-primary-700 text-white rounded-xl shadow-md flex items-center gap-2 transition-colors"
                >
                  <CheckCircle2 size={16} /> Acknowledge & Mark Read
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {children}
    </SystemContext.Provider>
  );
}

export const useSystem = () => {
  const context = useContext(SystemContext);
  if (!context) {
    throw new Error('useSystem must be used within a SystemProvider');
  }
  return context;
};
