import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { Cloud, Droplets, ThermometerSun, Wind, Bell, ShieldAlert, Sparkles, CheckCircle2, X, AlertTriangle, MessageSquare, ChevronRight } from 'lucide-react';
import { IMAGES } from '@/utils/mockData';
import { weatherAPI, notificationsAPI, systemAPI } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

const StatCard = ({ title, value, icon, trend, color, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-card border border-surface-100 dark:border-dark-border flex items-center gap-4"
  >
    <div className={`p-4 rounded-xl ${color}`}>
      {icon}
    </div>
    <div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
      <div className="flex items-baseline gap-2">
        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{value}</h3>
        {trend && <span className="text-xs font-medium text-green-600 dark:text-green-400">{trend}</span>}
      </div>
    </div>
  </motion.div>
);

const WeatherCard = ({ day, temp, icon, condition }) => (
  <div className="min-w-[100px] flex-shrink-0 bg-white dark:bg-dark-card p-4 rounded-xl border border-surface-100 dark:border-dark-border text-center shadow-sm">
    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">{day}</p>
    <div className="flex justify-center mb-2 text-primary-600 dark:text-primary-400">
      {icon === 'sun' ? <ThermometerSun className="h-6 w-6" /> : icon === 'rain' ? <Droplets className="h-6 w-6" /> : <Cloud className="h-6 w-6" />}
    </div>
    <p className="text-lg font-bold text-slate-900 dark:text-white">{temp}°</p>
    <p className="text-xs text-slate-500 mt-1">{condition}</p>
  </div>
);

const ProgressBar = ({ label, value, color }) => (
  <div className="mb-3">
    <div className="flex justify-between text-sm mb-1">
      <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <span className="text-slate-500">{value}%</span>
    </div>
    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2">
      <div className={`h-2 rounded-full ${color}`} style={{ width: `${value}%` }}></div>
    </div>
  </div>
);

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [currentWeather, setCurrentWeather] = useState(null);
  const [liveForecast, setLiveForecast] = useState(null);
  const [weatherError, setWeatherError] = useState('');
  const [systemStatus, setSystemStatus] = useState(null);

  // ── Popup Notification State ──────────────────────────────────────────────
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [popupNotification, setPopupNotification] = useState(null);
  const [dismissedPopupIds, setDismissedPopupIds] = useState(new Set());

  const fetchLiveNotifications = useCallback(async () => {
    try {
      const [notifRes, sysRes] = await Promise.allSettled([
        notificationsAPI.list(),
        systemAPI.getStatus(),
      ]);

      if (sysRes.status === 'fulfilled') {
        setSystemStatus(sysRes.value.data);
      }

      if (notifRes.status === 'fulfilled') {
        const list = Array.isArray(notifRes.value.data) ? notifRes.value.data : [];
        // Show only notifications explicitly marked urgent or as broadcasts.
        const urgent = list.filter(n => !n.read && (
          n.type === 'broadcast' ||
          n.type === 'admin_alert' ||
          n.priority === 'high' ||
          n.priority === 'popup'
        ));

        setActiveAlerts(urgent);
      }
    } catch {
      // Backend offline or error — silent fallback
    }
  }, [dismissedPopupIds]);

  useEffect(() => {
    window.scrollTo(0, 0);
    Promise.all([weatherAPI.current(), weatherAPI.forecast()])
      .then(([currentResponse, forecastResponse]) => {
        setCurrentWeather(currentResponse.data);
        setLiveForecast(forecastResponse.data.forecast);
      })
      .catch((error) => {
        setWeatherError(error.response?.data?.detail || 'Live weather data is unavailable.');
      });

    // Initial fetch of notifications
    fetchLiveNotifications();
    // Poll every 12 seconds for real-time popups when admin/pro sends a message
    const timer = setInterval(fetchLiveNotifications, 12000);
    return () => clearInterval(timer);
  }, [fetchLiveNotifications]);

  const handleDismissPopup = (id) => {
    setDismissedPopupIds(prev => new Set([...prev, id]));
    setPopupNotification(null);
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
    } catch {}
    setActiveAlerts(prev => prev.filter(n => n.id !== id));
    handleDismissPopup(id);
  };

  const liveStats = currentWeather ? [
    { title: 'Temperature', value: `${currentWeather.temperature}°C`, icon: <ThermometerSun />, trend: currentWeather.condition, color: 'bg-orange-100 text-orange-600' },
    { title: 'Humidity', value: `${currentWeather.humidity}%`, icon: <Droplets />, trend: 'Current', color: 'bg-blue-100 text-blue-600' },
    { title: 'Rain Chance', value: `${currentWeather.rainChance}%`, icon: <Cloud />, trend: 'Forecast', color: 'bg-indigo-100 text-indigo-600' },
    { title: 'Wind Speed', value: `${currentWeather.wind} km/h`, icon: <Wind />, trend: 'Current', color: 'bg-teal-100 text-teal-600' },
  ] : null;

  const liveWeather = liveForecast?.map((day) => ({
    day: day.day,
    temp: day.high,
    icon: day.icon === 'sun' ? 'sun' : day.icon === 'cloud-rain' ? 'rain' : 'cloud',
    condition: day.icon === 'sun' ? 'Sunny' : day.icon === 'cloud-rain' ? 'Rain' : 'Cloudy',
  }));

  return (
    <div className="p-4 md:p-8 space-y-6 bg-surface-50 dark:bg-dark-bg min-h-screen">
      {/* ── REAL-TIME POPUP NOTIFICATION MODAL (From Admin / Professional) ── */}
      <AnimatePresence>
        {popupNotification && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-lg bg-white dark:bg-dark-card rounded-3xl shadow-2xl border-2 border-red-200 dark:border-red-900 overflow-hidden"
            >
              {/* Modal Header */}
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

              {/* Modal Body */}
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
                  <span>This high-priority message was broadcast directly to your farmer dashboard.</span>
                </div>
              </div>

              {/* Modal Footer */}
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

      {/* ── TOP PERSISTENT NOTIFICATION BANNER (When unread alerts exist) ── */}
      {activeAlerts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-2xl bg-gradient-to-r from-red-500/10 via-amber-500/10 to-red-500/10 border-2 border-red-300 dark:border-red-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 rounded-xl shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                  🛡️ Admin Announcement
                </span>
                <span className="text-[10px] bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 px-2 py-0.2 rounded-full font-bold">
                  {activeAlerts.length} Unread Notice{activeAlerts.length > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-white truncate mt-0.5">
                {activeAlerts[0].title ? `${activeAlerts[0].title}: ` : ''}{activeAlerts[0].message}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              onClick={() => setPopupNotification(activeAlerts[0])}
              className="text-xs font-bold px-3 py-1.5 bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              View Full Notice
            </button>
            <button
              onClick={() => handleMarkRead(activeAlerts[0].id)}
              className="text-xs font-bold px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center gap-1"
            >
              <CheckCircle2 size={13} /> Mark Read
            </button>
          </div>
        </motion.div>
      )}

      {/* ── MAINTENANCE MODE ALERT BANNER (Direct effect from Admin Settings) ── */}
      {systemStatus?.maintenance && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-2xl bg-amber-500/15 border-2 border-amber-500/50 flex items-center gap-3 text-amber-900 dark:text-amber-200 shadow-sm"
        >
          <ShieldAlert className="w-6 h-6 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm">⚠️ Platform Maintenance Mode Active</p>
            <p className="text-xs opacity-90">An administrator has enabled maintenance mode. Certain AI prediction models and features may be temporarily limited.</p>
          </div>
        </motion.div>
      )}

      {/* ── LIVE AGRICULTURAL AI MODELS & QUICK TOOLS (Direct effect from Admin Controls) ── */}
      {(() => {
        const isModelEnabled = (modelKey) => {
          if (!systemStatus?.models) return true;
          const found = systemStatus.models.find(m => m.id === modelKey);
          return found ? found.enabled : true;
        };

        const modelServices = [
          { id: 'crop_rec',    name: 'Crop Recommend',  path: '/crop-prediction',   icon: '🌾', enabled: isModelEnabled('crop_rec') },
          { id: 'soil_anal',   name: 'Soil Analysis',   path: '/soil-analysis',     icon: '🧪', enabled: isModelEnabled('soil_anal') },
          { id: 'disease_det', name: 'Disease Detect',  path: '/disease-detection', icon: '🍃', enabled: isModelEnabled('disease_det') },
          { id: 'yield_pred',  name: 'Yield Forecast',  path: '/yield-prediction',  icon: '📈', enabled: isModelEnabled('yield_pred') },
          { id: 'irrigation',  name: 'Smart Irrigation',path: '/irrigation',        icon: '💧', enabled: isModelEnabled('irrigation') },
          { id: 'profit_pred', name: 'Profit Forecast', path: '/profit-prediction', icon: '💰', enabled: isModelEnabled('profit_pred') },
          { id: 'chatbot',     name: 'AI Farm Chat',    path: '/chatbot',           icon: '🤖', enabled: systemStatus ? systemStatus.chatbot !== false : true },
        ];

        return (
          <div className="bg-white dark:bg-dark-card p-5 rounded-2xl shadow-card border border-surface-100 dark:border-dark-border">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Agricultural AI Models & Quick Tools
                </h4>
              </div>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Status controlled via Admin Oversight
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {modelServices.map((svc) => (
                <button
                  key={svc.path}
                  onClick={() => {
                    if (svc.enabled) {
                      navigate(svc.path);
                    } else {
                      alert(`⚠️ ${svc.name} is currently disabled by administrator maintenance.`);
                    }
                  }}
                  className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden group ${
                    svc.enabled
                      ? 'bg-slate-50 dark:bg-dark-bg border-slate-200 dark:border-dark-border hover:border-primary-500 hover:shadow-sm'
                      : 'bg-red-50/50 dark:bg-red-900/10 border-red-200 dark:border-red-900/40 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xl">{svc.icon}</span>
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                      svc.enabled
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
                        : 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400'
                    }`}>
                      {svc.enabled ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{svc.name}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {svc.enabled ? 'Click to Launch' : 'Disabled by Admin'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {liveStats ? liveStats.map((stat, i) => (
          <StatCard key={i} {...stat} delay={i * 0.1} />
        )) : <p className="col-span-full text-center text-slate-500">Loading live weather data...</p>}
      </div>

      {/* AI Recommendation Banner */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.4 }}
        className="relative w-full rounded-2xl overflow-hidden shadow-card"
      >
        <div className="absolute inset-0">
          <img src={IMAGES?.wheat || 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?q=80&w=2089&auto=format&fit=crop'} alt="Wheat field" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 to-primary-900/70" />
        </div>
        <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-white">
            <h2 className="text-2xl md:text-3xl font-bold mb-2 flex items-center gap-2">
              <span className="text-yellow-400">✨</span> AI Recommendation
            </h2>
            <p className="text-white/90 text-lg">Your current soil and weather conditions are highly suitable for Wheat.</p>
          </div>
          <button
            onClick={() => navigate('/crop-prediction')}
            className="bg-white text-primary-800 hover:bg-surface-50 font-semibold py-3 px-6 rounded-lg whitespace-nowrap transition-colors shadow-sm"
          >
            View Full Analysis
          </button>
        </div>
      </motion.div>

      {/* Two-column Layout */}
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="w-full lg:w-2/3 space-y-8">
          {/* Weather Forecast */}
          <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-card border border-surface-100 dark:border-dark-border">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">7-Day Weather Forecast</h3>
            <div className="flex overflow-x-auto gap-4 pb-2 snap-x">
              {liveWeather?.map((w, i) => (
                <div key={i} className="snap-start">
                  <WeatherCard {...w} />
                </div>
              ))}
            </div>
            {weatherError && <p className="mt-3 text-sm text-red-600">{weatherError}</p>}
            {!liveWeather && !weatherError && <p className="text-sm text-slate-500">Loading live forecast...</p>}
          </div>

          {/* Crop Growth Chart */}
          <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-card border border-surface-100 dark:border-dark-border">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-6">Crop Growth</h3>
            <div className="h-72 w-full">
              {<div className="h-full flex items-center justify-center text-slate-500">Live crop growth data is not available yet.</div>}
              {/* Crop growth chart requires a persisted crop observation API. */}
              {/* <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B'}} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B'}} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Area type="monotone" dataKey="growth" stroke="#16A34A" strokeWidth={3} fillOpacity={1} fill="url(#colorGrowth)" />
                </AreaChart>
              </ResponsiveContainer> */}
            </div>
          </div>
        </div>

        <div className="w-full lg:w-1/3">
          {/* Soil Health Card */}
          <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-card border border-surface-100 dark:border-dark-border h-full flex flex-col">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-6">Soil Health</h3>
            
            <div className="flex justify-center items-center mb-8 flex-1">
              {/* Simple mock gauge */}
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-100 dark:text-slate-800" />
                  <circle cx="50" cy="50" r="45" fill="none" stroke="#16A34A" strokeWidth="8" strokeDasharray={`${87 * 2.83} 283`} className="transition-all duration-1000 ease-out" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-3xl font-bold text-slate-900 dark:text-white">87%</span>
                  <span className="text-sm text-green-600 dark:text-green-400 font-medium">Excellent</span>
                </div>
              </div>
            </div>

            <div className="space-y-2 mt-auto">
              <ProgressBar label="Nitrogen (N)" value={75} color="bg-blue-500" />
              <ProgressBar label="Phosphorus (P)" value={60} color="bg-orange-500" />
              <ProgressBar label="Potassium (K)" value={82} color="bg-purple-500" />
              <ProgressBar label="Moisture" value={68} color="bg-teal-500" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
