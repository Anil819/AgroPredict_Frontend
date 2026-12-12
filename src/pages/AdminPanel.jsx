/**
 * AgroPredict AI — Admin Control Panel
 *
 * Every tab reads from the backend and writes persist through the admin API.
 *
 * Tabs:
 *   1. Overview     — live stats + quick actions + recent prediction activity
 *   2. Users        — full CRUD, role change, active toggle
 *   3. Videos       — add YouTube / upload file, edit, delete
 *   4. Photos       — upload files / image URL, gallery, edit, delete
 *   5. Models       — prediction model management: enable/disable, update metadata, upload
 *   6. Analytics    — live prediction logs + per-model usage chart (bar)
 *   7. Settings     — system toggles, broadcast notification
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, ShieldCheck, BarChart3, Settings2, CheckCircle2, XCircle,
  Clock, AlertTriangle, Trash2, Edit3, Plus, Upload, X, Save,
  RefreshCw, TrendingUp, Database, Cpu, Activity, Phone, Film,
  Camera, FileImage, Link2, PlayCircle, ExternalLink, Brain,
  Zap, FlaskConical, ToggleLeft, ToggleRight, Bell, AlertCircle,
  CheckCircle, ArrowUpRight, ArrowDownRight, ChevronRight,
  Layers, Server, Wifi, WifiOff, BarChart, Eye, Search,
  FileText, Download, CheckSquare, Square, UserPlus
} from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { ADMIN_MODULES, ROLE_META, ROLES } from '@/utils/roles';
import { adminAPI, reportsAPI } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import AdminModuleSection, { CentralAdminOverview } from '@/pages/AdminModules';

const SETTINGS_OPTIONS = [
  { key: 'maintenance',   label: 'Maintenance Mode',        desc: 'Take the platform offline for maintenance',      value: false, icon: '🔧' },
  { key: 'registrations', label: 'Allow New Registrations', desc: 'Enable or disable new user sign-ups',            value: true,  icon: '✅' },
  { key: 'chatbot',       label: 'AI Chatbot',              desc: 'Enable the AI farm assistant for all users',     value: true,  icon: '🤖' },
  { key: 'email',         label: 'Email Notifications',     desc: 'Send system emails to users',                    value: true,  icon: '📧' },
  { key: 'analytics',     label: 'Analytics Tracking',      desc: 'Collect usage analytics across the platform',    value: true,  icon: '📊' },
  { key: 'videoUpload',   label: 'Video Uploads',           desc: 'Allow admins to upload video content',           value: true,  icon: '📹' },
  { key: 'photoUpload',   label: 'Photo Uploads',           desc: 'Allow admins to upload photos & images',         value: true,  icon: '📷' },
  { key: 'apiDebug',      label: 'API Debug Mode',          desc: 'Enable verbose API logging for development',     value: false, icon: '🐛' },
];

const VIDEO_CATEGORIES = ['Modern Farming', 'Crop Management', 'Soil Health', 'Irrigation', 'Disease Prevention', 'Organic Farming'];

// ─────────────────────────────────────────────────────────────
//  GENERIC LIVE-DATA HOOK
// ─────────────────────────────────────────────────────────────
function useLiveData(apiMethod, transform = d => d, initialData = [], reloadKey) {
  const [data, setData]       = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [isLive, setIsLive]   = useState(false);

  // stable ref so the callback identity never changes
  const apiRef = useRef(apiMethod);
  const transformRef = useRef(transform);
  const initialDataRef = useRef(initialData);
  useEffect(() => {
    apiRef.current = apiMethod;
    transformRef.current = transform;
    initialDataRef.current = initialData;
  }, [apiMethod, transform, initialData]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRef.current();
      const payload = res?.data;
      const transformed = transformRef.current(payload);
      setData(transformed ?? initialDataRef.current);
      setIsLive(true);
    } catch (e) {
      const msg = e?.response?.data?.detail || e?.message || 'Backend not reachable';
      setError(msg);
      setIsLive(false);
      setData(initialDataRef.current);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, reloadKey]);

  return { data, setData, loading, error, isLive, reload: load };
}

// ─────────────────────────────────────────────────────────────
//  SHARED UI ATOMS
// ─────────────────────────────────────────────────────────────
const SectionHeader = ({ icon: Icon, title, children, iconColor = 'text-slate-500', liveTag }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 border-b border-surface-100 dark:border-dark-border">
    <div className="flex items-center gap-2">
      <Icon size={18} className={iconColor} />
      <h2 className="font-bold text-slate-900 dark:text-white">{title}</h2>
      {liveTag !== undefined && (
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1 ${liveTag ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${liveTag ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
          {liveTag ? 'LIVE' : 'OFFLINE'}
        </span>
      )}
    </div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

const LiveBadge = ({ isLive }) => (
  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${isLive ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400'}`}>
    <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
    {isLive ? 'LIVE' : 'OFFLINE'}
  </span>
);

const TabBtn = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
      active
        ? 'bg-primary-600 text-white shadow-sm'
        : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 hover:bg-primary-50 dark:hover:bg-primary-900/20 hover:text-primary-700'
    }`}
  >
    {children}
  </button>
);

const ModalOverlay = ({ onClose, children, wide }) => (
  <AnimatePresence>
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 12 }}
        className={`w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} bg-white dark:bg-dark-card rounded-2xl shadow-2xl border border-surface-100 dark:border-dark-border overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  </AnimatePresence>
);

const LoadingRow = () => (
  <tr><td colSpan={10} className="py-10 text-center text-slate-400">
    <RefreshCw className="w-6 h-6 mx-auto animate-spin mb-2" />Loading…
  </td></tr>
);

const EmptyRow = ({ cols, message }) => (
  <tr><td colSpan={cols} className="py-10 text-center text-slate-400">{message}</td></tr>
);

const ErrorNotice = ({ message }) => message ? (
  <div role="alert" className="mx-5 mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl text-red-700 dark:text-red-300 text-xs">
    {message}
  </div>
) : null;

// ─────────────────────────────────────────────────────────────
//  1. OVERVIEW TAB
// ─────────────────────────────────────────────────────────────
function OverviewTab({ onTabChange }) {
  const { data: stats, loading, error, isLive, reload } = useLiveData(
    adminAPI.systemStats,
    (d) => ({
      totalUsers: d?.total_users ?? 0,
      activeUsers: d?.active_users ?? 0,
      predictionsToday: d?.predictions_today ?? 0,
      videosUploaded: d?.videos_uploaded ?? 0,
      photosUploaded: d?.photos_uploaded ?? 0,
      modelsRunning: d?.models_running ?? 0,
      modelErrors: d?.model_errors ?? 0,
      avgResponseMs: d?.avg_response_ms ?? null,
    }),
    { totalUsers: 0, activeUsers: 0, predictionsToday: 0, videosUploaded: 0, photosUploaded: 0, modelsRunning: 0, modelErrors: 0, avgResponseMs: null }
  );
  const { data: recentLogs, loading: logsLoading, error: logsError, isLive: logsLive } = useLiveData(
    () => adminAPI.predictionLogs({ limit: 4, days: 30 }),
    (d) => Array.isArray(d) ? d : (d?.logs ?? [])
  );

  const STAT_CARDS = [
    { label: 'Total Users',        value: stats.totalUsers,       icon: Users,     color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',     delta: 'Registered' },
    { label: 'Active Users',       value: stats.activeUsers,      icon: Activity,  color: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400', delta: 'Enabled accounts' },
    { label: 'Predictions Today',  value: stats.predictionsToday, icon: BarChart3, color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400', delta: 'All models' },
    { label: 'Videos',             value: stats.videosUploaded,   icon: Film,      color: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400', delta: 'Uploaded' },
    { label: 'Photos',             value: stats.photosUploaded,   icon: Camera,    color: 'bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400',     delta: 'Uploaded' },
    { label: 'Models Running',     value: stats.modelsRunning,    icon: Brain,     color: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400', delta: `${stats.modelErrors} errors` },
    { label: 'Avg Response',       value: stats.avgResponseMs == null ? '—' : `${stats.avgResponseMs}ms`, icon: Zap, color: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-400', delta: 'Per prediction' },
    { label: 'Model Errors',       value: stats.modelErrors,      icon: AlertCircle, color: stats.modelErrors > 0 ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-green-100 text-green-600', delta: 'Today' },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LiveBadge isLive={isLive} />
          {error && <span className="text-xs text-red-600 dark:text-red-400">Live statistics unavailable: {error}</span>}
        </div>
        <button onClick={reload} disabled={loading} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-primary-600 font-medium">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STAT_CARDS.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="bg-white dark:bg-dark-card p-4 rounded-2xl shadow-sm border border-surface-100 dark:border-dark-border flex items-center gap-3"
          >
            <div className={`p-2.5 rounded-xl shrink-0 ${stat.color}`}><stat.icon size={18} /></div>
            <div className="min-w-0">
              <p className="text-xl font-bold text-slate-900 dark:text-white truncate">{loading || !isLive ? '—' : stat.value}</p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{stat.label}</p>
              <p className="text-[10px] text-primary-600 dark:text-primary-400">{stat.delta}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Quick navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Users',    icon: Users,      tab: 'users',    color: 'from-blue-500 to-blue-700' },
          { label: 'Reports',  icon: FileText,   tab: 'reports',  color: 'from-emerald-500 to-teal-700' },
          { label: 'Videos',   icon: Film,       tab: 'videos',   color: 'from-amber-500 to-orange-600' },
          { label: 'Photos',   icon: Camera,     tab: 'photos',   color: 'from-pink-500 to-rose-600' },
          { label: 'Models',   icon: Brain,      tab: 'models',   color: 'from-indigo-500 to-purple-700' },
          { label: 'Analytics',icon: BarChart3,  tab: 'analytics',color: 'from-teal-500 to-cyan-700' },
          { label: 'Settings', icon: Settings2,  tab: 'settings', color: 'from-slate-500 to-slate-700' },
        ].map(a => (
          <button
            key={a.tab}
            onClick={() => onTabChange(a.tab)}
            className={`bg-gradient-to-br ${a.color} p-4 rounded-xl text-white flex flex-col items-center gap-2 hover:scale-[1.03] transition-transform shadow-sm`}
          >
            <a.icon size={20} />
            <span className="text-xs font-bold">{a.label}</span>
          </button>
        ))}
      </div>

      {/* Recent prediction activity */}
      <div className="bg-white dark:bg-dark-card rounded-xl border border-surface-100 dark:border-dark-border overflow-hidden">
        <div className="px-5 py-3 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
          <h3 className="font-semibold text-sm text-slate-800 dark:text-white flex items-center gap-2">
            <Activity size={15} className="text-green-500" /> Recent Prediction Activity
          </h3>
          <button onClick={() => onTabChange('analytics')} className="text-xs text-primary-600 hover:underline flex items-center gap-0.5">View all <ChevronRight size={12} /></button>
        </div>
        <div className="divide-y divide-surface-50 dark:divide-dark-border">
          {logsLoading ? <p className="px-5 py-4 text-xs text-slate-400">Loading recent activity…</p> : logsError ? <p className="px-5 py-4 text-xs text-red-500">Recent activity unavailable: {logsError}</p> : !logsLive ? <p className="px-5 py-4 text-xs text-slate-400">Recent activity unavailable.</p> : recentLogs.length === 0 ? <p className="px-5 py-4 text-xs text-slate-400">No prediction activity recorded.</p> : recentLogs.map(log => (
            <div key={log.id} className="px-5 py-2.5 flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full shrink-0 ${log.success ? 'bg-green-400' : 'bg-red-400'}`} />
              <span className="text-xs text-slate-500 dark:text-slate-400 w-32 shrink-0 truncate">{log.user}</span>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200 flex-1 truncate">{log.result}</span>
              <span className="text-[10px] text-slate-400 shrink-0">{log.ms == null ? '—' : `${log.ms}ms`}</span>
              <span className="text-[10px] text-slate-400 shrink-0 hidden sm:block">{log.timestamp}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  2. USERS TAB (Live)
// ─────────────────────────────────────────────────────────────
function UsersTab() {
  const { data: users, setData: setUsers, loading, error, isLive, reload } = useLiveData(
    adminAPI.listUsers,
    (d) => Array.isArray(d) ? d : (d?.users ?? [])
  );

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editUser, setEditUser] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [actionError, setActionError]     = useState(null);
  const [saving, setSaving] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [userMsg, setUserMsg] = useState(null);
  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    password: '',
    accountType: ROLES.FARMER,
    district: '',
    state: 'Madhya Pradesh',
    village: ''
  });

  const [actionErr, setActionErr] = useState(null);

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    const matchSearch = (u.fullName || u.full_name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
    const matchRole = roleFilter === 'all' || u.accountType === roleFilter;
    return matchSearch && matchRole;
  });

  const toggleActive = async (id) => {
    const user = users.find(u => u.id === id || u._id === id);
    if (!user) return;
    const newActive = !user.active;
    setUsers(prev => prev.map(u => (u.id === id || u._id === id) ? { ...u, active: newActive } : u));
    try {
      await adminAPI.toggleActive(id, newActive);
      setActionErr(null);
    } catch (err) {
      // revert on failure
      setUsers(prev => prev.map(u => (u.id === id || u._id === id) ? { ...u, active: !newActive } : u));
      setActionErr(err?.response?.data?.detail || 'Failed to toggle user status. Please try again.');
    }
  };

  const changeRole = async (id, role) => {
    const prev_role = users.find(u => u.id === id || u._id === id)?.accountType;
    setUsers(prev => prev.map(u => (u.id === id || u._id === id) ? { ...u, accountType: role } : u));
    try {
      await adminAPI.changeRole(id, role);
      setActionErr(null);
    } catch (err) {
      // revert on failure
      setUsers(prev => prev.map(u => (u.id === id || u._id === id) ? { ...u, accountType: prev_role } : u));
      setActionErr(err?.response?.data?.detail || 'Failed to change user role. Please try again.');
    }
  };

  const saveEdit = async (updated) => {
    setSaving(true);
    try {
      const userId = updated.id || updated._id;
      await adminAPI.updateUser(userId, updated);
      if (updated.accountType !== ROLES.ADMIN && updated.role !== 'admin') {
        await adminAPI.setUserPermissions(userId, updated.adminPermissions || []);
      }
      setUsers(prev => prev.map(u => (u.id === updated.id || u._id === updated._id) ? updated : u));
      setEditUser(null);
      setActionErr(null);
    } catch (err) {
      setActionErr(err?.response?.data?.detail || 'Failed to save user. Changes may not have been saved.');
      setEditUser(null);
    } finally { setSaving(false); }
  };

  const deleteUser = async (id) => {
    try {
      await adminAPI.deleteUser(id);
      setUsers(prev => prev.filter(u => u.id !== id && u._id !== id));
      setActionErr(null);
    } catch (err) {
      setActionErr(err?.response?.data?.detail || 'Failed to delete user.');
    }
    setDeleteConfirm(null);
  };

  const handleCreateUser = async (e) => {
    e?.preventDefault();
    if (!newUser.fullName || !newUser.email || !newUser.mobileNumber) {
      setUserMsg('Please fill in Name, Email, and Mobile Number.');
      return;
    }
    setCreatingUser(true);
    setUserMsg(null);
    try {
      const res = await adminAPI.createUser(newUser);
      const created = res.data;
      setUsers(prev => [created, ...prev]);
      setShowAddUser(false);
      setNewUser({ fullName: '', email: '', mobileNumber: '', password: '', accountType: ROLES.FARMER, district: '', state: 'Madhya Pradesh', village: '' });
    } catch (err) {
      setUserMsg(err.response?.data?.detail || 'Failed to create user. Please check if email/mobile is already in use.');
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <div>
      <SectionHeader icon={Users} title={`Users (${users.length})`} iconColor="text-blue-500" liveTag={isLive}>
        <button
          onClick={() => { setShowAddUser(true); setUserMsg(null); setActionErr(null); }}
          className="flex items-center gap-1 text-xs px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-semibold shadow-sm transition-colors"
        >
          <UserPlus size={13} /> Add User
        </button>
        <button onClick={reload} disabled={loading} className="flex items-center gap-1 text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium">
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users…" className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500 w-44" />
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-700 dark:text-slate-200">
          <option value="all">All Roles</option>
          <option value={ROLES.FARMER}>🌾 Farmer</option>
        </select>
      </SectionHeader>
      <ErrorNotice message={actionError} />

      {actionErr && (
        <div className="mx-5 mt-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-300 text-xs font-medium">
            <AlertCircle size={14} className="shrink-0" /> {actionErr}
          </div>
          <button onClick={() => setActionErr(null)} className="text-red-400 hover:text-red-600"><X size={14} /></button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-dark-bg text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3 hidden md:table-cell">Mobile</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3 hidden lg:table-cell">Location</th>
              <th className="px-5 py-3 hidden sm:table-cell">Joined</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-100 dark:divide-dark-border">
            {loading && <LoadingRow />}
            {!loading && filtered.map(u => (
              <tr key={u.id || u._id} className="hover:bg-slate-50 dark:hover:bg-dark-bg transition-colors">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 flex items-center justify-center font-bold text-sm shrink-0">
                      {(u.fullName || u.full_name || 'U').charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{u.fullName || u.full_name}</p>
                      <p className="text-xs text-slate-400 truncate">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-500 dark:text-slate-400 hidden md:table-cell text-xs">{u.mobileNumber || u.mobile_number || '—'}</td>
                <td className="px-5 py-3">
                  <select value={u.accountType} onChange={e => changeRole(u.id || u._id, e.target.value)} className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg dark:text-white">
                    <option value={ROLES.FARMER}>🌾 Farmer</option>
                    <option value={ROLES.ADMIN}>🛡️ Admin</option>
                  </select>
                </td>
                <td className="px-5 py-3 text-slate-500 dark:text-slate-400 text-xs hidden lg:table-cell">{u.district}, {u.state}</td>
                <td className="px-5 py-3 text-slate-500 text-xs hidden sm:table-cell">{u.createdAt || u.created_at || '—'}</td>
                <td className="px-5 py-3">
                  <button onClick={() => toggleActive(u.id || u._id)} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${u.active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                    {u.active ? <CheckCircle2 size={11} /> : <XCircle size={11} />} {u.active ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => setEditUser({ ...u })} className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg"><Edit3 size={14} /></button>
                    <button onClick={() => setDeleteConfirm(u)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && !error && filtered.length === 0 && <EmptyRow cols={7} message="No users found." />}
          </tbody>
        </table>
      </div>
      <div className="px-5 py-3 text-xs text-slate-400 border-t border-surface-100 dark:border-dark-border flex items-center gap-2">
        <LiveBadge isLive={isLive} /> {filtered.length} of {users.length} users
      </div>

      {/* Add User Modal */}
      {showAddUser && (
        <ModalOverlay onClose={() => setShowAddUser(false)}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><UserPlus size={16} /> Add New User</h3>
            <button onClick={() => setShowAddUser(false)}><X size={18} className="text-slate-400" /></button>
          </div>
          {userMsg && (
            <div className="mx-5 mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-xs font-medium border border-red-200">
              {userMsg}
            </div>
          )}
          <form onSubmit={handleCreateUser}>
            <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Full Name *</label>
                <input required type="text" value={newUser.fullName} onChange={e => setNewUser({...newUser, fullName: e.target.value})} placeholder="e.g. Ramesh Patel" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Email Address *</label>
                  <input required type="email" value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} placeholder="ramesh@example.com" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Mobile Number *</label>
                  <input required type="tel" value={newUser.mobileNumber} onChange={e => setNewUser({...newUser, mobileNumber: e.target.value})} placeholder="9876543210" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Password</label>
                  <input type="password" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} placeholder="Default: AgroPredict@123" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Role *</label>
                  <select value={newUser.accountType} onChange={e => setNewUser({...newUser, accountType: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white">
                    <option value={ROLES.FARMER}>🌾 Farmer</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">State</label>
                  <input type="text" value={newUser.state} onChange={e => setNewUser({...newUser, state: e.target.value})} placeholder="State" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">District</label>
                  <input type="text" value={newUser.district} onChange={e => setNewUser({...newUser, district: e.target.value})} placeholder="District" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Village</label>
                  <input type="text" value={newUser.village} onChange={e => setNewUser({...newUser, village: e.target.value})} placeholder="Village" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white" />
                </div>
              </div>
            </div>
            <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
              <button type="button" onClick={() => setShowAddUser(false)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button>
              <button type="submit" disabled={creatingUser} className="px-5 py-2 text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-lg flex items-center gap-2">
                {creatingUser ? <RefreshCw size={14} className="animate-spin" /> : <UserPlus size={14} />} Create User
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

      {/* Edit Modal */}
      {editUser && (
        <ModalOverlay onClose={() => setEditUser(null)}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Edit3 size={16} /> Edit User</h3>
            <button onClick={() => setEditUser(null)}><X size={18} className="text-slate-400" /></button>
          </div>
          <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
            {[['Full Name','fullName','text'],['Email','email','email'],['Mobile','mobileNumber','tel'],['District','district','text'],['State','state','text']].map(([label, key, type]) => (
              <div key={key}>
                <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">{label}</label>
                <input type={type} value={editUser[key] || ''} onChange={e => setEditUser({...editUser, [key]: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            ))}
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Role</label>
              <select value={editUser.accountType} onChange={e => setEditUser({...editUser, accountType: e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white">
                <option value={ROLES.FARMER}>🌾 Farmer</option>
                <option value={ROLES.ADMIN}>🛡️ Admin</option>
              </select>
            </div>
            {editUser.accountType !== ROLES.ADMIN && editUser.role !== 'admin' && (
              <fieldset className="rounded-lg border border-slate-200 p-3 dark:border-dark-border">
                <legend className="px-1 text-xs font-semibold text-slate-500">Module manager permissions</legend>
                <div className="grid grid-cols-2 gap-2">
                  {ADMIN_MODULES.map(module => (
                    <label key={module.key} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={(editUser.adminPermissions || []).includes(module.key)}
                        onChange={event => {
                          const existing = editUser.adminPermissions || [];
                          const adminPermissions = event.target.checked
                            ? [...new Set([...existing, module.key])]
                            : existing.filter(permission => permission !== module.key);
                          setEditUser({ ...editUser, adminPermissions });
                        }}
                      />
                      {module.label}
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">Scoped permissions do not create another Super Admin account.</p>
              </fieldset>
            )}
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-500 uppercase">Status</label>
              <button onClick={() => setEditUser({...editUser, active: !editUser.active})} className={`px-3 py-1 rounded-full text-xs font-bold ${editUser.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {editUser.active ? '✅ Active' : '❌ Inactive'}
              </button>
            </div>
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
            <button onClick={() => setEditUser(null)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button>
            <button onClick={() => saveEdit(editUser)} disabled={saving} className="px-5 py-2 text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-lg flex items-center gap-2">
              {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />} Save
            </button>
          </div>
        </ModalOverlay>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <ModalOverlay onClose={() => setDeleteConfirm(null)}>
          <div className="p-6 text-center">
            <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4"><Trash2 className="text-red-600" size={24} /></div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete User?</h3>
            <p className="text-slate-500 text-sm mb-6">Delete <strong>{deleteConfirm.fullName}</strong>? This cannot be undone.</p>
            <div className="flex justify-center gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2 text-sm bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 rounded-lg">Cancel</button>
              <button onClick={() => deleteUser(deleteConfirm.id || deleteConfirm._id)} className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg">Delete</button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  3. REPORTS TAB (Live Admin Oversight)
// ─────────────────────────────────────────────────────────────
function ReportsTab() {
  const { data: reports, setData: setReports, loading, error: loadError, isLive, reload } = useLiveData(
    adminAPI.listReports,
    (d) => Array.isArray(d) ? d : (d?.reports ?? [])
  );

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [busy, setBusy] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const filtered = reports.filter(r => {
    const q = search.toLowerCase();
    const title = (r.title || r.name || '').toLowerCase();
    const repId = (r.id || '').toLowerCase();
    const email = (r.email || r.user_email || '').toLowerCase();
    const matchSearch = title.includes(q) || repId.includes(q) || email.includes(q);
    const rType = (r.type || r.reportType || '').toLowerCase();
    const matchType = typeFilter === 'all' || rType.includes(typeFilter.toLowerCase());
    return matchSearch && matchType;
  });

  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length && filtered.length > 0) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(r => r.id)));
    }
  };

  const openPdf = async (report, action) => {
    setBusy(`${action}-${report.id}`);
    setMsg(null);
    try {
      const response = action === 'view'
        ? await reportsAPI.view(report.id)
        : await reportsAPI.download(report.id);
      const url = URL.createObjectURL(response.data);
      if (action === 'view') {
        window.open(url, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `${report.id || 'report'}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.detail || `Unable to ${action} report.` });
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (id) => {
    try {
      await adminAPI.deleteReport(id);
      setReports(prev => prev.filter(r => r.id !== id));
      setDeleteConfirm(null);
      setSelected(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.detail || 'Failed to delete report.' });
    }
  };

  const handleBulkDelete = async () => {
    if (selected.size === 0) return;
    setBulkBusy(true);
    setMsg(null);
    try {
      const ids = Array.from(selected);
      await reportsAPI.bulkDelete(ids);
      setReports(prev => prev.filter(r => !selected.has(r.id)));
      setSelected(new Set());
      setMsg({ type: 'success', text: `Successfully deleted ${ids.length} reports.` });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.detail || 'Failed to delete selected reports.' });
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader icon={FileText} title={`Reports Oversight (${reports.length})`} iconColor="text-emerald-500" liveTag={isLive}>
        {selected.size > 0 && (
          <button
            onClick={handleBulkDelete}
            disabled={bulkBusy}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold shadow-sm transition-colors"
          >
            <Trash2 size={12} className={bulkBusy ? 'animate-spin' : ''} /> Delete Selected ({selected.size})
          </button>
        )}
        <button onClick={reload} disabled={loading} className="flex items-center gap-1 text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium">
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reports or user…" className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500 w-48" />
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-700 dark:text-slate-200">
          <option value="all">All Types</option>
          <option value="crop">🌾 Crop Recommendation</option>
          <option value="disease">🔬 Disease Detection</option>
          <option value="soil">🧪 Soil Analysis</option>
          <option value="yield">📈 Yield Prediction</option>
          <option value="irrigation">💧 Irrigation</option>
          <option value="profit">💰 Profit Prediction</option>
        </select>
      </SectionHeader>

      <ErrorNotice message={loadError} />
      {msg && (
        <div className={`mx-5 mt-4 p-3 rounded-xl text-xs font-medium flex items-center justify-between ${msg.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)}><X size={14} /></button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-dark-bg text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
              <th className="px-5 py-3 w-10">
                <button onClick={toggleSelectAll} className="text-slate-500 hover:text-slate-700">
                  {selected.size === filtered.length && filtered.length > 0 ? <CheckSquare size={16} className="text-primary-600" /> : <Square size={16} />}
                </button>
              </th>
              <th className="px-5 py-3">Report Title</th>
              <th className="px-5 py-3 hidden md:table-cell">User / Owner</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3 hidden sm:table-cell">Created</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-100 dark:divide-dark-border">
            {loading && <LoadingRow />}
            {!loading && filtered.map(r => (
              <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-dark-bg transition-colors">
                <td className="px-5 py-3">
                  <button onClick={() => toggleSelect(r.id)} className="text-slate-400 hover:text-slate-700">
                    {selected.has(r.id) ? <CheckSquare size={16} className="text-primary-600" /> : <Square size={16} />}
                  </button>
                </td>
                <td className="px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{r.title || 'AgroPredict Analysis'}</p>
                    <p className="text-[11px] font-mono text-slate-400 truncate">{r.id}</p>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-600 dark:text-slate-300 hidden md:table-cell text-xs">
                  {r.email ? (
                    <span className="font-medium bg-slate-100 dark:bg-dark-bg px-2 py-0.5 rounded text-slate-700 dark:text-slate-300">{r.email}</span>
                  ) : (
                    <span className="text-slate-400">User: {r.userId?.slice(-6) || 'N/A'}</span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                    {r.type || 'General Report'}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-500 text-xs hidden sm:table-cell">{r.date || '—'}</td>
                <td className="px-5 py-3">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-green-600 bg-green-50 dark:bg-green-900/20 px-2 py-0.5 rounded-full">
                    <CheckCircle2 size={12} /> {r.status || 'Ready'}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={() => openPdf(r, 'view')}
                      disabled={busy === `view-${r.id}`}
                      title="View PDF"
                      className="p-1.5 text-slate-500 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg transition-colors"
                    >
                      {busy === `view-${r.id}` ? <RefreshCw size={14} className="animate-spin" /> : <Eye size={14} />}
                    </button>
                    <button
                      onClick={() => openPdf(r, 'download')}
                      disabled={busy === `download-${r.id}`}
                      title="Download PDF"
                      className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-colors"
                    >
                      {busy === `download-${r.id}` ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(r)}
                      title="Delete Report"
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && !loadError && filtered.length === 0 && <EmptyRow cols={7} message="No reports found matching your criteria." />}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-3 text-xs text-slate-400 border-t border-surface-100 dark:border-dark-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LiveBadge isLive={isLive} /> {filtered.length} of {reports.length} total reports across all users
        </div>
        {selected.size > 0 && <span className="font-semibold text-primary-600">{selected.size} selected</span>}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <ModalOverlay onClose={() => setDeleteConfirm(null)}>
          <div className="p-6 text-center">
            <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 className="text-red-600" size={24} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete Report?</h3>
            <p className="text-slate-500 text-sm mb-6">
              Permanently delete <strong>{deleteConfirm.title || deleteConfirm.id}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-center gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2 text-sm bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 rounded-lg">
                Cancel
              </button>
              <button onClick={() => handleDelete(deleteConfirm.id)} className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg">
                Delete Report
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  3. VIDEOS TAB (Live)
// ─────────────────────────────────────────────────────────────
function VideosTab() {
  const { data: videos, setData: setVideos, loading, error: loadError, isLive, reload } = useLiveData(
    adminAPI.listVideos,
    (d) => Array.isArray(d) ? d : (d?.videos ?? [])
  );

  const [showAdd, setShowAdd] = useState(false);
  const [uploadTab, setUploadTab] = useState('youtube');
  const [form, setForm] = useState({ title: '', category: 'Modern Farming', author: 'AgroPredict', duration: '', url: '' });
  const [fileUpload, setFileUpload] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [editVideo, setEditVideo] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [actionError, setActionError] = useState(null);
  const fileRef = useRef(null);

  const getYtId = (url) => url?.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i)?.[1];

  const resetForm = () => { setForm({ title: '', category: 'Modern Farming', author: 'AgroPredict', duration: '', url: '' }); setFileUpload(null); setUploadTab('youtube'); };

  const handleAdd = async () => {
    if (!form.title.trim()) return setActionError('Title is required.');
    if (uploadTab === 'file' && !fileUpload) return setActionError('Select a video file.');
    setUploading(true);
    setActionError(null);
    try {
      let newVideo;
      if (uploadTab === 'file' && fileUpload) {
        const fd = new FormData(); fd.append('file', fileUpload); fd.append('title', form.title); fd.append('category', form.category); fd.append('author', form.author);
        const r = await adminAPI.uploadVideo(fd);
        newVideo = r.data;
      } else {
        if (!form.url.trim()) throw new Error('YouTube URL is required.');
        const r = await adminAPI.addVideo({ ...form });
        newVideo = r.data;
      }
      setVideos(prev => [newVideo, ...prev]);
      resetForm(); setShowAdd(false);
    } catch (err) {
      setActionError(err.response?.data?.detail || err.message || 'Failed to add video.');
    } finally { setUploading(false); }
  };

  const handleSaveEdit = async () => {
    try {
      await adminAPI.updateVideo(editVideo.id, editVideo);
      setVideos(prev => prev.map(v => v.id === editVideo.id ? editVideo : v));
      setEditVideo(null);
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to update video.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await adminAPI.deleteVideo(id);
      setVideos(prev => prev.filter(v => v.id !== id));
      setDeleteConfirm(null);
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to delete video.');
    }
  };

  return (
    <div>
      <SectionHeader icon={Film} title={`Videos (${videos.length})`} iconColor="text-amber-500" liveTag={isLive}>
        <button onClick={reload} disabled={loading} className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium flex items-center gap-1">
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 px-4 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-lg">
          <Plus size={15} /> Add Video
        </button>
      </SectionHeader>
      <ErrorNotice message={loadError || actionError} />

      {loading ? (
        <div className="p-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-slate-400" /></div>
      ) : (
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {videos.map(v => {
            const ytId = getYtId(v.url);
            const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : (v.thumbnail || '');
            return (
              <div key={v.id} className="bg-white dark:bg-dark-bg rounded-xl border border-surface-100 dark:border-dark-border overflow-hidden shadow-sm group">
                <div className="relative aspect-video bg-slate-200 dark:bg-slate-800">
                  {thumb ? <img src={thumb} alt={v.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-slate-400"><Film size={32} /></div>}
                  <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded">{v.duration}</div>
                  {v.isLocal && <div className="absolute top-2 left-2 bg-primary-600 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">LOCAL</div>}
                </div>
                <div className="p-3">
                  <p className="text-xs font-bold text-primary-600 dark:text-primary-400 uppercase tracking-wider mb-1">{v.category}</p>
                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm line-clamp-2 mb-2">{v.title}</h4>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">{v.author} · {v.views} views</span>
                    <div className="flex gap-1">
                      <button onClick={() => setEditVideo({ ...v })} className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg"><Edit3 size={13} /></button>
                      <button onClick={() => setDeleteConfirm(v)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><Trash2 size={13} /></button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Modal */}
      {showAdd && (
        <ModalOverlay onClose={() => { setShowAdd(false); resetForm(); }}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Upload size={16} className="text-primary-600" /> Add Video</h3>
            <button onClick={() => { setShowAdd(false); resetForm(); }}><X size={18} className="text-slate-400" /></button>
          </div>
          <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="flex gap-2">
              <button onClick={() => setUploadTab('youtube')} className={`flex-1 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${uploadTab==='youtube'?'bg-red-600 text-white':'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300'}`}><PlayCircle size={14} /> YouTube URL</button>
              <button onClick={() => setUploadTab('file')} className={`flex-1 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${uploadTab==='file'?'bg-primary-600 text-white':'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300'}`}><Upload size={14} /> Upload File</button>
            </div>
            {uploadTab === 'youtube' ? (
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">YouTube URL *</label>
                <input value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://www.youtube.com/watch?v=..." className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
                {getYtId(form.url) && <img src={`https://img.youtube.com/vi/${getYtId(form.url)}/hqdefault.jpg`} alt="preview" className="mt-2 w-full aspect-video object-cover rounded-lg" />}
              </div>
            ) : (
              <div onClick={() => fileRef.current?.click()} className="border-2 border-dashed border-primary-300 dark:border-primary-700 rounded-xl p-6 text-center cursor-pointer hover:bg-primary-50 dark:hover:bg-primary-900/10">
                <Film className="mx-auto text-primary-400 mb-2" size={28} />
                {fileUpload ? <p className="text-sm font-semibold text-primary-700 dark:text-primary-300">{fileUpload.name} ({(fileUpload.size/1024/1024).toFixed(1)} MB)</p> : <><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Click to select video file</p><p className="text-xs text-slate-400 mt-1">MP4, MOV, AVI — max 200 MB</p></>}
                <input ref={fileRef} type="file" accept="video/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f&&f.type.startsWith('video/')&&f.size<=200*1024*1024)setFileUpload(f);}} />
              </div>
            )}
            <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Title *</label><input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Video title" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Category</label><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white">{VIDEO_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
              <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Duration</label><input value={form.duration} onChange={e=>setForm({...form,duration:e.target.value})} placeholder="5:30" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div>
            </div>
            <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Author</label><input value={form.author} onChange={e=>setForm({...form,author:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div>
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
            <button onClick={() => { setShowAdd(false); resetForm(); }} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button>
            <button onClick={handleAdd} disabled={uploading} className="px-5 py-2 text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-lg flex items-center gap-2">
              {uploading ? <><RefreshCw size={14} className="animate-spin" />Uploading…</> : <><Upload size={14} />Add Video</>}
            </button>
          </div>
        </ModalOverlay>
      )}

      {/* Edit Modal */}
      {editVideo && (
        <ModalOverlay onClose={() => setEditVideo(null)}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Edit3 size={16} /> Edit Video</h3>
            <button onClick={() => setEditVideo(null)}><X size={18} className="text-slate-400" /></button>
          </div>
          <div className="p-5 space-y-3">
            {[['Title','title'],['Author','author'],['Duration','duration']].map(([l,k])=>(
              <div key={k}><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">{l}</label><input value={editVideo[k]||''} onChange={e=>setEditVideo({...editVideo,[k]:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div>
            ))}
            <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Category</label><select value={editVideo.category} onChange={e=>setEditVideo({...editVideo,category:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white">{VIDEO_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
            <button onClick={() => setEditVideo(null)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button>
            <button onClick={handleSaveEdit} className="px-5 py-2 text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-lg flex items-center gap-2"><Save size={14} /> Save</button>
          </div>
        </ModalOverlay>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <ModalOverlay onClose={() => setDeleteConfirm(null)}>
          <div className="p-6 text-center">
            <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4"><Trash2 className="text-red-600" size={24} /></div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete Video?</h3>
            <p className="text-slate-500 text-sm mb-6">Delete <strong>{deleteConfirm.title}</strong>?</p>
            <div className="flex justify-center gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2 text-sm bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 rounded-lg">Cancel</button>
              <button onClick={() => handleDelete(deleteConfirm.id)} className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg">Delete</button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  4. PHOTOS TAB (Live)
// ─────────────────────────────────────────────────────────────
function PhotosTab() {
  const { data: photos, setData: setPhotos, loading, error: loadError, isLive, reload } = useLiveData(
    adminAPI.listPhotos,
    (d) => Array.isArray(d) ? d : (d?.photos ?? [])
  );

  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editPhoto, setEditPhoto] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [previews, setPreviews] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [photoMeta, setPhotoMeta] = useState({ title: '', category: 'General', urlInput: '' });
  const [urlMode, setUrlMode] = useState(false);
  const [actionError, setActionError] = useState(null);
  const fileRef = useRef(null);
  const CATS = ['Crops','Soil','Water','Machinery','Infra','General','Weather','Farmers'];

  const handleFilesSelect = (e) => {
    const files = Array.from(e.target.files||[]).filter(f=>f.type.startsWith('image/')&&f.size<=5*1024*1024);
    setSelectedFiles(files);
    setPreviews(files.map(f=>URL.createObjectURL(f)));
  };

  const handleUpload = async () => {
    setActionError(null);
    setUploading(true);
    if (urlMode) {
      if (!photoMeta.urlInput.trim()) {
        setActionError('Enter an image URL.');
        setUploading(false);
        return;
      }
    }
    if (!urlMode && !selectedFiles.length) {
      setActionError('Select image files.');
      setUploading(false);
      return;
    }
    try {
      if (urlMode) {
        const response = await adminAPI.uploadPhoto({
          url: photoMeta.urlInput,
          title: photoMeta.title,
          category: photoMeta.category,
        });
        setPhotos(prev => [response.data, ...prev]);
      } else {
        for (const file of selectedFiles) {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('title', photoMeta.title || file.name.split('.')[0]);
          fd.append('category', photoMeta.category);
          const response = await adminAPI.uploadPhoto(fd);
          setPhotos(prev => [response.data, ...prev]);
        }
      }
      setSelectedFiles([]); setPreviews([]); setPhotoMeta({ title:'', category:'General', urlInput:'' }); setShowUpload(false);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to upload photo.');
    } finally { setUploading(false); }
  };

  const handleDelete = async (id) => {
    try {
      await adminAPI.deletePhoto(id);
      setPhotos(prev => prev.filter(p => p.id !== id));
      setDeleteConfirm(null);
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to delete photo.');
    }
  };

  const handleSaveEdit = async () => {
    try {
      await adminAPI.updatePhoto(editPhoto.id, editPhoto);
      setPhotos(prev => prev.map(photo => photo.id === editPhoto.id ? editPhoto : photo));
      setEditPhoto(null);
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to update photo.');
    }
  };

  return (
    <div>
      <SectionHeader icon={Camera} title={`Photos (${photos.length})`} iconColor="text-pink-500" liveTag={isLive}>
        <button onClick={reload} disabled={loading} className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium flex items-center gap-1"><RefreshCw size={12} className={loading?'animate-spin':''} /> Refresh</button>
        <button onClick={() => setShowUpload(true)} className="flex items-center gap-2 px-4 py-1.5 bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold rounded-lg"><Plus size={15} /> Upload</button>
      </SectionHeader>
      <ErrorNotice message={loadError || actionError} />

      {loading ? <div className="p-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-slate-400" /></div> : (
        <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {photos.map(p => (
            <div key={p.id} className="group relative bg-white dark:bg-dark-bg rounded-xl border border-surface-100 dark:border-dark-border overflow-hidden shadow-sm">
              <div className="aspect-square bg-slate-100 dark:bg-slate-800"><img src={p.url} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" /></div>
              <div className="p-2"><p className="text-xs font-semibold text-slate-800 dark:text-white truncate">{p.title}</p><p className="text-[10px] text-slate-400">{p.category} · {p.size}</p></div>
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button onClick={() => setEditPhoto({...p})} className="p-2 bg-white/20 hover:bg-white/30 rounded-full text-white"><Edit3 size={14} /></button>
                <button onClick={() => setDeleteConfirm(p)} className="p-2 bg-red-600/70 hover:bg-red-600 rounded-full text-white"><Trash2 size={14} /></button>
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="p-2 bg-white/20 hover:bg-white/30 rounded-full text-white"><ExternalLink size={14} /></a>
              </div>
            </div>
          ))}
        </div>
      )}

      {showUpload && (
        <ModalOverlay onClose={() => { setShowUpload(false); setSelectedFiles([]); setPreviews([]); }}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between"><h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Camera size={16} className="text-pink-500" /> Upload Photos</h3><button onClick={() => setShowUpload(false)}><X size={18} className="text-slate-400" /></button></div>
          <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="flex gap-2">
              <button onClick={() => setUrlMode(false)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${!urlMode?'bg-pink-600 text-white':'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300'}`}><Upload size={14} className="inline mr-1" />Upload Files</button>
              <button onClick={() => setUrlMode(true)} className={`flex-1 py-2 rounded-lg text-sm font-semibold ${urlMode?'bg-pink-600 text-white':'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300'}`}><Link2 size={14} className="inline mr-1" />Image URL</button>
            </div>
            {!urlMode ? (
              <div onClick={() => fileRef.current?.click()} className="border-2 border-dashed border-pink-300 dark:border-pink-700 rounded-xl p-6 text-center cursor-pointer hover:bg-pink-50 dark:hover:bg-pink-900/10">
                <FileImage className="mx-auto text-pink-400 mb-2" size={28} />
                {selectedFiles.length > 0 ? <p className="text-sm font-semibold text-pink-700 dark:text-pink-300">{selectedFiles.length} file(s) selected</p> : <><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Click to select images</p><p className="text-xs text-slate-400 mt-1">JPG, PNG, WEBP — max 5 MB each</p></>}
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handleFilesSelect} />
              </div>
            ) : (
              <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Image URL</label><input value={photoMeta.urlInput} onChange={e=>setPhotoMeta({...photoMeta,urlInput:e.target.value})} placeholder="https://example.com/photo.jpg" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-pink-500" />{photoMeta.urlInput&&<img src={photoMeta.urlInput} alt="preview" className="mt-2 w-full aspect-video object-cover rounded-lg" onError={e=>e.target.style.display='none'} />}</div>
            )}
            {previews.length > 0 && <div className="grid grid-cols-3 gap-2">{previews.map((s,i)=><img key={i} src={s} alt="" className="aspect-square object-cover rounded-lg border border-slate-200 dark:border-dark-border" />)}</div>}
            <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Title (optional)</label><input value={photoMeta.title} onChange={e=>setPhotoMeta({...photoMeta,title:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div>
            <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Category</label><select value={photoMeta.category} onChange={e=>setPhotoMeta({...photoMeta,category:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none">{CATS.map(c=><option key={c}>{c}</option>)}</select></div>
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
            <button onClick={() => setShowUpload(false)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button>
            <button onClick={handleUpload} disabled={uploading} className="px-5 py-2 text-sm font-semibold bg-pink-600 hover:bg-pink-700 text-white rounded-lg flex items-center gap-2">{uploading?<><RefreshCw size={14} className="animate-spin"/>Uploading…</>:<><Upload size={14}/>Upload</>}</button>
          </div>
        </ModalOverlay>
      )}
      {editPhoto && (
        <ModalOverlay onClose={() => setEditPhoto(null)}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between"><h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Edit3 size={16} />Edit Photo</h3><button onClick={() => setEditPhoto(null)}><X size={18} className="text-slate-400" /></button></div>
          <div className="p-5 space-y-3"><img src={editPhoto.url} alt="" className="w-full aspect-video object-cover rounded-lg mb-2" /><div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Title</label><input value={editPhoto.title} onChange={e=>setEditPhoto({...editPhoto,title:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div><div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Category</label><select value={editPhoto.category} onChange={e=>setEditPhoto({...editPhoto,category:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none">{CATS.map(c=><option key={c}>{c}</option>)}</select></div></div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3"><button onClick={() => setEditPhoto(null)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button><button onClick={handleSaveEdit} className="px-5 py-2 text-sm font-semibold bg-pink-600 hover:bg-pink-700 text-white rounded-lg flex items-center gap-2"><Save size={14}/>Save</button></div>
        </ModalOverlay>
      )}
      {deleteConfirm && (
        <ModalOverlay onClose={() => setDeleteConfirm(null)}>
          <div className="p-6 text-center"><div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4"><Trash2 className="text-red-600" size={24} /></div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete Photo?</h3><p className="text-slate-500 text-sm mb-6">Delete <strong>{deleteConfirm.title}</strong>?</p><div className="flex justify-center gap-3"><button onClick={() => setDeleteConfirm(null)} className="px-5 py-2 text-sm bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 rounded-lg">Cancel</button><button onClick={() => handleDelete(deleteConfirm.id)} className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg">Delete</button></div></div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  5. PREDICTION MODELS TAB (Live)
// ─────────────────────────────────────────────────────────────
function ModelsTab() {
  const { data: models, setData: setModels, loading, error: loadError, isLive, reload } = useLiveData(
    adminAPI.listModels,
    (d) => Array.isArray(d) ? d : (d?.models ?? [])
  );

  const [editModel, setEditModel]         = useState(null);
  const [testModel, setTestModel]         = useState(null);
  const [testInput, setTestInput]         = useState('');
  const [testResult, setTestResult]       = useState(null);
  const [testing, setTesting]             = useState(false);
  const [uploadModel, setUploadModel]     = useState(false);
  const [modelFile, setModelFile]         = useState(null);
  const [uploadMeta, setUploadMeta]       = useState({ name: '', type: '', version: '' });
  const [uploading, setUploading]         = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const modelFileRef = useRef(null);

  const STATUS_COLORS = {
    healthy:  'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    error:    'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    disabled: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
    loading:  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  };

  const toggleModel = async (modelId, current) => {
    const newVal = !current;
    try {
      await adminAPI.toggleModel(modelId, newVal);
      setModels(prev => prev.map(m => m.id === modelId ? { ...m, enabled: newVal, status: newVal ? 'healthy' : 'disabled' } : m));
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to update model status.');
    }
  };

  const handleTest = async () => {
    if (!testInput.trim()) return alert('Enter test input.');
    setTesting(true); setTestResult(null);
    try {
      const r = await adminAPI.testModel(testModel.id, { input: testInput });
      setTestResult({ success: true, data: r.data });
    } catch (e) {
      setTestResult({ success: false, data: { message: e.response?.data?.detail || e.message || 'Model test failed.' } });
    } finally { setTesting(false); }
  };

  const handleUploadModel = async () => {
    if (!modelFile) return alert('Select a model file.');
    if (!uploadMeta.name.trim()) return alert('Enter a model name.');
    setUploading(true);
    setActionError(null);
    try {
      const fd = new FormData();
      fd.append('file', modelFile);
      fd.append('name', uploadMeta.name);
      fd.append('type', uploadMeta.type || 'Unknown');
      fd.append('version', uploadMeta.version || 'v1.0.0');
      const response = await adminAPI.uploadModel(fd);
      const newModel = response.data;
      setModels(prev => [...prev, newModel]);
      setUploadModel(false); setModelFile(null); setUploadMeta({ name:'', type:'', version:'' });
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to upload model.');
    } finally { setUploading(false); }
  };

  const handleDeleteModel = async (id) => {
    try {
      await adminAPI.deleteModel(id);
      setModels(prev => prev.filter(m => m.id !== id));
      setDeleteConfirm(null);
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to delete model.');
    }
  };

  const saveModelEdit = async () => {
    try {
      await adminAPI.updateModelMeta(editModel.id, editModel);
      setModels(prev => prev.map(m => m.id === editModel.id ? editModel : m));
      setEditModel(null);
      setActionError(null);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to update model.');
    }
  };

  return (
    <div>
      <SectionHeader icon={Brain} title="Prediction Models" iconColor="text-indigo-500" liveTag={isLive}>
        <button onClick={reload} disabled={loading} className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium flex items-center gap-1"><RefreshCw size={12} className={loading?'animate-spin':''} /> Refresh</button>
        <button onClick={() => setUploadModel(true)} className="flex items-center gap-2 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"><Upload size={15} /> Upload Model</button>
      </SectionHeader>
      <ErrorNotice message={loadError} />

      {/* Summary bar */}
      <div className="px-5 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-surface-100 dark:border-dark-border">
        {[
          { label: 'Total Models',    value: models.length,                                  color: 'text-slate-700 dark:text-white' },
          { label: 'Running',         value: models.filter(m=>m.enabled).length,             color: 'text-green-600' },
          { label: 'Disabled',        value: models.filter(m=>!m.enabled).length,            color: 'text-slate-400' },
          { label: 'Avg Accuracy',    value: models.some(m => m.accuracy != null) ? `${(models.filter(m => m.accuracy != null).reduce((a,m)=>a+m.accuracy,0)/models.filter(m => m.accuracy != null).length).toFixed(1)}%` : '—', color: 'text-indigo-600' },
        ].map(s => (
          <div key={s.label} className="text-center">
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-slate-500">{s.label}</p>
          </div>
        ))}
      </div>

      {loading ? <div className="p-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-slate-400" /></div> : (
        <div className="divide-y divide-surface-100 dark:divide-dark-border">
          {models.map(m => (
            <div key={m.id} className="p-5 hover:bg-slate-50 dark:hover:bg-dark-bg transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                {/* Icon + status */}
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={`p-2.5 rounded-xl shrink-0 ${m.enabled ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'bg-slate-100 dark:bg-slate-800'}`}>
                    <Brain size={18} className={m.enabled ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">{m.name}</h4>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLORS[m.status] || STATUS_COLORS.healthy}`}>
                        {m.status?.toUpperCase()}
                      </span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded font-mono">{m.version}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{m.type} · {m.file}</p>
                    {/* Metrics */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-slate-50 dark:bg-dark-bg rounded-lg p-2 text-center">
                        <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{m.accuracy == null ? '—' : `${m.accuracy}%`}</p>
                        <p className="text-[10px] text-slate-400">Accuracy</p>
                      </div>
                      <div className="bg-slate-50 dark:bg-dark-bg rounded-lg p-2 text-center">
                        <p className="text-sm font-bold text-slate-700 dark:text-white">{(m.calls ?? 0).toLocaleString()}</p>
                        <p className="text-[10px] text-slate-400">Total Calls</p>
                      </div>
                      <div className="bg-slate-50 dark:bg-dark-bg rounded-lg p-2 text-center">
                        <p className="text-sm font-bold text-slate-700 dark:text-white">{m.avgMs == null ? '—' : `${m.avgMs}ms`}</p>
                        <p className="text-[10px] text-slate-400">Avg Latency</p>
                      </div>
                    </div>
                    {/* Accuracy bar */}
                    <div className="mt-2.5">
                      <div className="flex justify-between text-[10px] text-slate-400 mb-1"><span>Model Accuracy</span><span>{m.accuracy == null ? 'Not measured' : `${m.accuracy}%`}</span></div>
                      <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        {m.accuracy != null && <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${m.accuracy}%` }} />}
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">Last updated: {m.lastUpdated}</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex sm:flex-col gap-2 shrink-0">
                  {/* Enable/Disable toggle */}
                  <button
                    onClick={() => toggleModel(m.id, m.enabled)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${m.enabled ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-200' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 hover:bg-slate-200'}`}
                  >
                    {m.enabled ? <><CheckCircle2 size={13} />Enabled</> : <><XCircle size={13} />Disabled</>}
                  </button>
                  {/* Test */}
                  {m.id === 'crop_rec' && (
                    <button
                      onClick={() => { setTestModel(m); setTestResult(null); setTestInput(''); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400 hover:bg-teal-200 transition-colors"
                    >
                      <FlaskConical size={13} /> Test
                    </button>
                  )}
                  {/* Edit */}
                  <button onClick={() => setEditModel({...m})} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 hover:bg-blue-200 transition-colors">
                    <Edit3 size={13} /> Edit
                  </button>
                  {/* Delete */}
                  <button onClick={() => setDeleteConfirm(m)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 hover:bg-red-200 transition-colors">
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
          {isLive && models.length === 0 && <p className="p-10 text-center text-sm text-slate-400">No models are registered.</p>}
        </div>
      )}

      {/* Upload Model Modal */}
      {uploadModel && (
        <ModalOverlay onClose={() => { setUploadModel(false); setModelFile(null); }}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Upload size={16} className="text-indigo-600" /> Upload New Model</h3>
            <button onClick={() => setUploadModel(false)}><X size={18} className="text-slate-400" /></button>
          </div>
          <div className="p-5 space-y-4">
            <div onClick={() => modelFileRef.current?.click()} className="border-2 border-dashed border-indigo-300 dark:border-indigo-700 rounded-xl p-6 text-center cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/10">
              <Brain className="mx-auto text-indigo-400 mb-2" size={28} />
              {modelFile ? <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{modelFile.name} ({(modelFile.size/1024/1024).toFixed(1)} MB)</p> : <><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Click to select model file</p><p className="text-xs text-slate-400 mt-1">.pkl, .h5, .joblib, .onnx, .pt</p></>}
              <input ref={modelFileRef} type="file" accept=".pkl,.h5,.joblib,.onnx,.pt,.pth,.bin" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) setModelFile(f); }} />
            </div>
            {[['Model Name *','name','text','e.g. Crop Recommendation v3'],['Model Type','type','text','e.g. Random Forest, CNN, XGBoost'],['Version','version','text','e.g. v3.0.0']].map(([l,k,t,p])=>(
              <div key={k}><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">{l}</label><input type={t} value={uploadMeta[k]} onChange={e=>setUploadMeta({...uploadMeta,[k]:e.target.value})} placeholder={p} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500" /></div>
            ))}
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
            <button onClick={() => { setUploadModel(false); setModelFile(null); }} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button>
            <button onClick={handleUploadModel} disabled={uploading} className="px-5 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-2">
              {uploading ? <><RefreshCw size={14} className="animate-spin" />Uploading…</> : <><Upload size={14} />Upload Model</>}
            </button>
          </div>
        </ModalOverlay>
      )}

      {/* Test Model Modal */}
      {testModel && (
        <ModalOverlay onClose={() => setTestModel(null)}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><FlaskConical size={16} className="text-teal-600" /> Test Model: {testModel.name}</h3>
            <button onClick={() => setTestModel(null)}><X size={18} className="text-slate-400" /></button>
          </div>
          <div className="p-5 space-y-4">
            <div className="bg-slate-50 dark:bg-dark-bg rounded-xl p-3 text-xs text-slate-500 grid grid-cols-3 gap-3">
              <div><p className="font-bold text-slate-700 dark:text-white">{testModel.type}</p><p>Model Type</p></div>
              <div><p className="font-bold text-indigo-600">{testModel.accuracy == null ? '—' : `${testModel.accuracy}%`}</p><p>Accuracy</p></div>
              <div><p className="font-bold text-slate-700 dark:text-white">{testModel.avgMs == null ? '—' : `${testModel.avgMs}ms`}</p><p>Avg Latency</p></div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Test Input (JSON)</label>
              <textarea
                rows={5} value={testInput} onChange={e=>setTestInput(e.target.value)}
                placeholder='{"nitrogen": 40, "phosphorus": 60, "potassium": 30, "temperature": 24, "rainfall": 900}'
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              />
            </div>
            {testResult && (
              <div className={`p-3 rounded-xl border text-sm ${testResult.success ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700' : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700'}`}>
                <p className={`font-semibold mb-1 flex items-center gap-1.5 ${testResult.success ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
                  {testResult.success ? <CheckCircle2 size={14} /> : <XCircle size={14} />} {testResult.success ? 'Prediction Result' : 'Error'}
                </p>
                <pre className="text-xs text-slate-600 dark:text-slate-300 overflow-x-auto">{JSON.stringify(testResult.data, null, 2)}</pre>
              </div>
            )}
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
            <button onClick={() => setTestModel(null)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Close</button>
            <button onClick={handleTest} disabled={testing} className="px-5 py-2 text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-lg flex items-center gap-2">
              {testing ? <><RefreshCw size={14} className="animate-spin" />Testing…</> : <><Zap size={14} />Run Test</>}
            </button>
          </div>
        </ModalOverlay>
      )}

      {/* Edit Model Modal */}
      {editModel && (
        <ModalOverlay onClose={() => setEditModel(null)}>
          <div className="p-5 border-b border-surface-100 dark:border-dark-border flex items-center justify-between"><h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Edit3 size={16} />Edit Model Metadata</h3><button onClick={() => setEditModel(null)}><X size={18} className="text-slate-400" /></button></div>
          <div className="p-5 space-y-3">
            {[['Name','name'],['Type','type'],['Version','version']].map(([l,k])=>(
              <div key={k}><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">{l}</label><input value={editModel[k]||''} onChange={e=>setEditModel({...editModel,[k]:e.target.value})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div>
            ))}
            <div><label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Accuracy (%)</label><input type="number" min="0" max="100" step="0.1" value={editModel.accuracy||0} onChange={e=>setEditModel({...editModel,accuracy:parseFloat(e.target.value)})} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none" /></div>
          </div>
          <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3"><button onClick={() => setEditModel(null)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-lg">Cancel</button><button onClick={saveModelEdit} className="px-5 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-2"><Save size={14}/>Save</button></div>
        </ModalOverlay>
      )}

      {/* Delete Model Confirm */}
      {deleteConfirm && (
        <ModalOverlay onClose={() => setDeleteConfirm(null)}>
          <div className="p-6 text-center"><div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4"><Trash2 className="text-red-600" size={24} /></div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Delete Model?</h3><p className="text-slate-500 text-sm mb-6">Permanently delete <strong>{deleteConfirm.name}</strong>? All predictions using this model will fail.</p><div className="flex justify-center gap-3"><button onClick={() => setDeleteConfirm(null)} className="px-5 py-2 text-sm bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 rounded-lg">Cancel</button><button onClick={() => handleDeleteModel(deleteConfirm.id)} className="px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg">Delete Model</button></div></div>
        </ModalOverlay>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  6. ANALYTICS TAB (Live)
// ─────────────────────────────────────────────────────────────
function AnalyticsTab() {
  const [days, setDays] = useState(30);
  const { data: logs, loading: logsLoading, error: logsError, isLive, reload } = useLiveData(
    () => adminAPI.predictionLogs({ days }),
    (d) => Array.isArray(d) ? d : (d?.logs ?? []),
    [],
    days
  );
  const {
    data: stats,
    loading: statsLoading,
    error: statsError,
    isLive: statsLive,
    reload: reloadStats,
  } = useLiveData(
    () => adminAPI.predictionStats({ days }),
    (d) => d ?? { totalPredictions: 0, successRate: null, avgLatency: null, byType: [] },
    { totalPredictions: 0, successRate: null, avgLatency: null, byType: [] },
    days
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const MODEL_NAME = { crop_rec:'Crop Recommendation', disease_det:'Disease Detection', yield_pred:'Yield Prediction', profit_pred:'Profit Prediction', soil_anal:'Soil Analysis', irrigation:'Irrigation Advisor' };
  const modelStats = stats.byType ?? [];

  const filteredLogs = logs.filter(l => {
    const matchSearch = (MODEL_NAME[l.modelId]||l.modelId).toLowerCase().includes(search.toLowerCase()) || (l.user||'').toLowerCase().includes(search.toLowerCase()) || (l.result||'').toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || (statusFilter === 'success' && l.success === true) || (statusFilter === 'error' && l.success === false);
    return matchSearch && matchStatus;
  });

  return (
    <div>
      <SectionHeader icon={BarChart3} title="Prediction Analytics" iconColor="text-teal-500" liveTag={isLive}>
        <select value={days} onChange={e => setDays(Number(e.target.value))} className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-slate-600 dark:text-slate-300">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
          <option value={365}>Last year</option>
        </select>
        <button onClick={() => { reload(); reloadStats(); }} disabled={logsLoading || statsLoading} className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium flex items-center gap-1"><RefreshCw size={12} className={logsLoading || statsLoading ? 'animate-spin' : ''} /> Refresh</button>
      </SectionHeader>
      <ErrorNotice message={statsError} />
      <ErrorNotice message={logsError} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-5 border-b border-surface-100 dark:border-dark-border">
        {[
          { label: 'Predictions', value: stats.totalPredictions },
          { label: 'Success rate', value: stats.successRate == null ? '—' : `${stats.successRate}%` },
          { label: 'Average latency', value: stats.avgLatency == null ? '—' : `${stats.avgLatency}ms` },
          { label: 'Failed predictions', value: modelStats.reduce((total, model) => total + model.errors, 0) },
        ].map(metric => (
          <div key={metric.label} className="rounded-xl bg-slate-50 dark:bg-dark-bg p-4">
            <p className="text-xl font-bold text-slate-900 dark:text-white">{statsLoading || !statsLive ? '—' : metric.value}</p>
            <p className="text-xs text-slate-500">{metric.label} · last {days} days</p>
          </div>
        ))}
      </div>

      {/* Per-model bar chart (CSS bars) */}
      <div className="p-5 border-b border-surface-100 dark:border-dark-border">
        <h3 className="text-sm font-bold text-slate-700 dark:text-white mb-4">Predictions by Type</h3>
        <div className="space-y-3">
          {modelStats.length === 0 && !statsLoading && statsLive && <p className="text-sm text-slate-400">No prediction data recorded for this period.</p>}
          {modelStats.map(m => {
            const maxCalls = Math.max(...modelStats.map(x => x.calls), 1);
            const pct = ((m.calls / maxCalls) * 100).toFixed(1);
            return (
              <div key={m.modelId}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[60%]">{m.name}</span>
                  <div className="flex items-center gap-3 text-slate-400">
                    <span className="text-green-600 dark:text-green-400">{m.success} ok</span>
                    {m.errors > 0 && <span className="text-red-500">{m.errors} err</span>}
                    <span className="font-semibold text-slate-600 dark:text-slate-200">{m.calls.toLocaleString()} calls</span>
                  </div>
                </div>
                <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all bg-indigo-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Log table */}
      <div className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search logs…" className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500" />
          <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg dark:text-white">
            <option value="all">All Status</option>
            <option value="success">✅ Success</option>
            <option value="error">❌ Error</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="bg-slate-50 dark:bg-dark-bg text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">Model</th>
            <th className="px-5 py-3 hidden sm:table-cell">User</th>
            <th className="px-5 py-3">Result</th>
            <th className="px-5 py-3 hidden md:table-cell">Latency</th>
            <th className="px-5 py-3 hidden lg:table-cell">Time</th>
          </tr></thead>
          <tbody className="divide-y divide-surface-100 dark:divide-dark-border">
            {logsLoading && <LoadingRow />}
            {!logsLoading && filteredLogs.map(log => (
              <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-dark-bg transition-colors">
                <td className="px-5 py-3">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center ${log.success === true ? 'text-green-600' : log.success === false ? 'text-red-500' : 'text-slate-400'}`}>
                    {log.success === true ? <CheckCircle2 size={16} /> : log.success === false ? <XCircle size={16} /> : '—'}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <span className="text-xs font-semibold bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">{MODEL_NAME[log.modelId] || log.modelId}</span>
                </td>
                <td className="px-5 py-3 text-slate-500 text-xs hidden sm:table-cell truncate max-w-[140px]">{log.user}</td>
                <td className="px-5 py-3 text-slate-700 dark:text-slate-200 text-xs truncate max-w-[180px]">{log.result}</td>
                <td className="px-5 py-3 text-xs hidden md:table-cell">
                  <span className={`font-mono ${log.ms == null ? 'text-slate-400' : log.ms > 1000 ? 'text-red-500' : log.ms > 500 ? 'text-amber-500' : 'text-green-600'}`}>{log.ms == null ? '—' : `${log.ms}ms`}</span>
                </td>
                <td className="px-5 py-3 text-slate-400 text-xs hidden lg:table-cell">{log.timestamp}</td>
              </tr>
            ))}
            {!logsLoading && logsLive && filteredLogs.length === 0 && <EmptyRow cols={6} message="No prediction logs found." />}
          </tbody>
        </table>
      </div>
      <div className="px-5 py-3 text-xs text-slate-400 border-t border-surface-100 dark:border-dark-border flex items-center gap-2">
        <LiveBadge isLive={isLive} /> {logsLive ? `${filteredLogs.length} of ${logs.length} logs in last ${days} days · ${logs.filter(l=>l.success === true).length} success · ${logs.filter(l=>l.success === false).length} errors` : 'Log data unavailable'}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  7. SYSTEM SETTINGS TAB (Live)
// ─────────────────────────────────────────────────────────────
function SystemSettingsTab() {
  const { data: rawSettings, loading, error: settingsError, isLive, reload } = useLiveData(
    adminAPI.getSettings,
    (d) => {
      if (!d) return [];
      if (!Array.isArray(d)) {
        return SETTINGS_OPTIONS.map(s => ({ ...s, value: d[s.key] !== undefined ? d[s.key] : s.value }));
      }
      return d;
    },
    []
  );

  const [settings, setSettings] = useState([]);
  const [saved, setSaved]       = useState(false);
  const [saving, setSaving]     = useState(false);
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastType, setBroadcastType] = useState('broadcast');
  const [broadcastPriority, setBroadcastPriority] = useState('high');
  const [broadcastTarget, setBroadcastTarget] = useState('all');
  const [targetEmail, setTargetEmail] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => { if (!loading) setSettings(rawSettings); }, [rawSettings, loading]);

  const toggle = (key) => setSettings(prev => prev.map(s => s.key === key ? { ...s, value: !s.value } : s));

  const save = async () => {
    if (!isLive) {
      setActionError('Settings could not be saved because the backend is unavailable.');
      return;
    }
    setSaving(true);
    setActionError(null);
    setSaved(false);
    try {
      const payload = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
      await adminAPI.saveSettings(payload);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const broadcast = async () => {
    if (!broadcastMsg.trim()) return setActionError('Enter a notification message.');
    if (broadcastTarget === 'user' && !targetEmail.trim()) return setActionError('Enter the recipient email.');
    setBroadcasting(true);
    setActionError(null);
    setBroadcastResult(null);
    try {
      const response = await adminAPI.broadcast({
        title: broadcastTitle.trim() || undefined,
        message: broadcastMsg.trim(),
        type: broadcastType,
        priority: broadcastPriority,
        target: broadcastTarget,
        targetEmail: broadcastTarget === 'user' ? targetEmail.trim() : undefined,
      });
      setBroadcastResult(response.data.recipientsCount);
      setBroadcastMsg('');
      setBroadcastTitle('');
      setTargetEmail('');
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to send notification.');
    } finally {
      setBroadcasting(false);
    }
  };

  return (
    <div>
      <SectionHeader icon={Settings2} title="System Settings" iconColor="text-slate-500" liveTag={isLive}>
        <button onClick={reload} disabled={loading} className="text-xs px-3 py-1.5 bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-200 font-medium flex items-center gap-1"><RefreshCw size={12} className={loading?'animate-spin':''} /> Reload</button>
        <button onClick={save} disabled={saving || !isLive} className="flex items-center gap-2 px-4 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-lg disabled:opacity-50">
          {saved ? <><CheckCircle2 size={14} />Saved!</> : saving ? <><RefreshCw size={14} className="animate-spin" />Saving…</> : <><Save size={14} />Save Settings</>}
        </button>
      </SectionHeader>
      <ErrorNotice message={settingsError} />
      <ErrorNotice message={actionError} />

      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {loading ? (
          <p className="col-span-full py-8 text-center text-sm text-slate-400">Loading saved settings…</p>
        ) : settingsError ? (
          <p className="col-span-full py-8 text-center text-sm text-slate-400">Saved settings are unavailable until the backend reconnects.</p>
        ) : settings.map(s => (
          <div key={s.key} className="flex items-center justify-between gap-4 p-4 rounded-xl border border-surface-100 dark:border-dark-border bg-slate-50 dark:bg-dark-bg hover:border-primary-200 dark:hover:border-primary-700 transition-colors">
            <div className="flex items-start gap-3 min-w-0">
              <span className="text-xl shrink-0">{s.icon}</span>
              <div className="min-w-0">
                <p className="font-semibold text-slate-800 dark:text-white text-sm">{s.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{s.desc}</p>
              </div>
            </div>
            <button disabled={!isLive} onClick={() => toggle(s.key)} className={`relative shrink-0 w-11 h-6 rounded-full transition-colors disabled:opacity-50 ${s.value ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'}`}>
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${s.value ? 'translate-x-5' : ''}`} />
            </button>
          </div>
        ))}
      </div>

      {/* Admin-only notification composer */}
      <div className="mx-5 mb-5 p-5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl">
        <h3 className="font-semibold text-blue-800 dark:text-blue-300 text-sm mb-3 flex items-center gap-2"><Bell size={15} /> Administrator Notifications</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Notification type
            <select value={broadcastType} onChange={e => setBroadcastType(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-bg text-sm">
              <option value="info">Information</option><option value="alert">Alert</option><option value="warning">Warning</option><option value="disease">Disease</option><option value="weather">Weather</option><option value="crop">Crop</option><option value="irrigation">Irrigation</option><option value="advisory">Advisory</option><option value="broadcast">Broadcast</option><option value="admin_alert">Admin alert</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Priority
            <select value={broadcastPriority} onChange={e => setBroadcastPriority(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-bg text-sm">
              <option value="normal">Normal</option><option value="high">High</option><option value="popup">Popup</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Recipients
            <select value={broadcastTarget} onChange={e => setBroadcastTarget(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-bg text-sm">
              <option value="all">All registered users</option><option value="farmers">Farmers only</option><option value="user">One user by email</option>
            </select>
          </label>
          {broadcastTarget === 'user' && <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Recipient email
            <input type="email" value={targetEmail} onChange={e => setTargetEmail(e.target.value)} placeholder="user@example.com" className="mt-1 w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-bg dark:text-white text-sm" />
          </label>}
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">Title (optional)
            <input value={broadcastTitle} onChange={e => setBroadcastTitle(e.target.value)} maxLength={120} placeholder="Notification title" className="mt-1 w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-bg dark:text-white text-sm" />
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">Message
            <textarea value={broadcastMsg} onChange={e => setBroadcastMsg(e.target.value)} maxLength={2000} rows={3} placeholder="Write the notification message…" className="mt-1 w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-dark-bg dark:text-white text-sm" />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Sent only to app notifications. High-priority and popup messages appear as alerts.</p>
          <button onClick={broadcast} disabled={broadcasting || !isLive} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg flex items-center gap-2 disabled:opacity-50">
            {broadcasting ? <><RefreshCw size={14} className="animate-spin" />Sending…</> : <><Bell size={14} />Send notification</>}
          </button>
        </div>
        {broadcastResult != null && <p role="status" className="mt-3 text-sm text-green-700 dark:text-green-300">Notification delivered to {broadcastResult} account{broadcastResult === 1 ? '' : 's'}.</p>}
      </div>

      <div className="mx-5 mb-5 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-700 flex items-center gap-2">
        <AlertTriangle className="text-amber-500 shrink-0" size={15} />
        <p className="text-xs text-amber-700 dark:text-amber-300">
          <LiveBadge isLive={isLive} /> &nbsp;
          {isLive ? 'Settings loaded from backend. Changes will be saved to your server.' : 'Backend unavailable — settings are read-only until the connection returns.'}
        </p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  MAIN PAGE
// ─────────────────────────────────────────────────────────────
const TABS = [
  { key: 'overview',  label: '📊 Overview'  },
  { key: 'schemes', label: '🌱 AgroSahay', permission: 'AGRO_SAHAY_ADMIN' },
  { key: 'mandi', label: '📈 AgroMandi', permission: 'AGRO_MANDI_ADMIN' },
  { key: 'marketplace', label: '🛒 AgroMarket', permission: 'AGRO_MARKET_ADMIN' },
  { key: 'rental', label: '🚜 AgroRent', permission: 'AGRO_RENT_ADMIN' },
  { key: 'finance', label: '💰 AgroFinance', permission: 'AGRO_FINANCE_ADMIN' },
  { key: 'community', label: '💬 AgroCommunity', permission: 'AGRO_COMMUNITY_ADMIN' },
  { key: 'voice', label: '🎙 AgroVoice', permission: 'AGRO_VOICE_ADMIN' },
  { key: 'users',     label: '👥 Users', superAdminOnly: true },
  { key: 'reports',   label: '📄 Reports', superAdminOnly: true },
  { key: 'videos',    label: '🎬 Videos', superAdminOnly: true },
  { key: 'photos',    label: '📷 Photos', superAdminOnly: true },
  { key: 'models',    label: '🧠 Models', superAdminOnly: true },
  { key: 'analytics', label: '📈 Analytics', superAdminOnly: true },
  { key: 'settings',  label: '⚙️ Settings', superAdminOnly: true },
];

const TAB_COMPONENTS = {
  overview:  OverviewTab,
  users:     UsersTab,
  reports:   ReportsTab,
  videos:    VideosTab,
  photos:    PhotosTab,
  models:    ModelsTab,
  analytics: AnalyticsTab,
  settings:  SystemSettingsTab,
};

export default function AdminPanel() {
  const { roleMeta, can } = usePermissions();
  const { user } = useAuth();
  const isSuperAdmin = user?.accountType === ROLES.ADMIN || user?.role === 'admin';
  const visibleTabs = TABS.filter(tab => (
    tab.superAdminOnly ? isSuperAdmin : tab.permission ? can(tab.permission) : true
  ));
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(queryTab && visibleTabs.some(tab => tab.key === queryTab) ? queryTab : 'overview');

  useEffect(() => {
    const t = searchParams.get('tab') || 'overview';
    if (visibleTabs.some(tab => tab.key === t)) {
      setActiveTab(t);
    } else {
      setActiveTab('overview');
    }
  }, [searchParams, visibleTabs]);

  const handleTabChange = (key) => {
    if (!visibleTabs.some(tab => tab.key === key)) return;
    setActiveTab(key);
    if (key === 'overview') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: key });
    }
  };

  const ActiveComponent = TAB_COMPONENTS[activeTab] ?? OverviewTab;

  return (
    <div className="p-4 md:p-8 space-y-6 bg-surface-50 dark:bg-dark-bg min-h-screen">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-wrap items-center gap-3 mb-1">
          <ShieldCheck className="text-red-500" size={28} />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Admin Control Panel</h1>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${roleMeta.color}`}>{roleMeta.icon} {roleMeta.label}</span>
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Full administration oversight — users, platform reports, media, prediction models, analytics & system configuration.
          <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">Live backend data; unavailable sections show an error.</span>
        </p>
      </motion.div>

      <div className="flex flex-wrap gap-2">
        {visibleTabs.map(t => <TabBtn key={t.key} active={activeTab === t.key} onClick={() => handleTabChange(t.key)}>{t.label}</TabBtn>)}
      </div>

      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}
        className="bg-white dark:bg-dark-card rounded-2xl shadow-card border border-surface-100 dark:border-dark-border overflow-hidden"
      >
        {activeTab === 'overview'
          ? <CentralAdminOverview onNavigate={handleTabChange} showLegacy={isSuperAdmin} LegacyOverview={OverviewTab} />
          : ['schemes', 'mandi', 'marketplace', 'rental', 'finance', 'community', 'voice'].includes(activeTab)
            ? <AdminModuleSection module={activeTab} />
            : <ActiveComponent />}
      </motion.div>
    </div>
  );
}
