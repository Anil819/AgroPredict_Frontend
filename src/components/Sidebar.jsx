import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Wheat, Layers, CloudSun, Scan, TrendingUp,
  Droplets, IndianRupee, Bot, History, FileText, Play, User,
  Settings, LogOut, X, ShieldCheck, Users, Brain, BarChart3,
  Sliders, MessageSquarePlus, Landmark, Store, Wallet, ShoppingBag, Tractor
} from 'lucide-react';
import Logo from './Logo';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { usePermissions } from '@/hooks/usePermissions';

const Sidebar = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const { can, isAdmin, roleMeta } = usePermissions();
  const location = useLocation();
  const currentUrl = location.pathname + (location.search || '');

  const isLinkActive = (targetPath) => {
    if (targetPath === '/admin') {
      return location.pathname === '/admin' && (!location.search || location.search === '' || location.search === '?tab=overview');
    }
    return currentUrl === targetPath;
  };

  // ── Navigation for ADMIN (Strictly Administration — No end-user model usage) ──
  const adminLinks = [
    { icon: ShieldCheck, name: 'Admin Dashboard', path: '/admin' },
    { icon: Users,       name: 'Manage Users',    path: '/admin?tab=users' },
    { icon: FileText,    name: 'Manage Reports',  path: '/admin?tab=reports' },
    { icon: Brain,       name: 'Model Oversight', path: '/admin?tab=models' },
    { icon: Play,        name: 'Videos & Media',  path: '/admin?tab=videos' },
    { icon: BarChart3,   name: 'Live Analytics',  path: '/admin?tab=analytics' },
    { icon: Landmark,    name: 'Manage Schemes',  path: '/agrosahay' },
    { icon: Store,       name: 'Mandi & MSP',     path: '/agromandi' },
    { icon: Wallet,      name: 'Finance Oversight', path: '/agrofinance' },
    { icon: ShoppingBag, name: 'Market Moderation', path: '/agromarket' },
    { icon: Tractor,     name: 'Rental Oversight',  path: '/agrorent' },
    { icon: Users,       name: 'Community Moderation', path: '/agrocommunity' },
    { icon: Sliders,     name: 'System Settings', path: '/admin?tab=settings' },
  ];

  // ── Navigation for FARMER & PROFESSIONAL (Uses Prediction Models) ──
  const mainLinks = [
    { icon: LayoutDashboard, name: t('dashboard'),        path: '/dashboard',         feature: null },
    { icon: Wheat,           name: t('cropPrediction'),   path: '/crop-prediction',   feature: 'CROP_PREDICTION' },
    { icon: Layers,          name: t('soilAnalysis'),     path: '/soil-analysis',     feature: 'SOIL_ANALYSIS' },
    { icon: CloudSun,        name: t('weather'),          path: '/weather',            feature: 'WEATHER' },
    { icon: Scan,            name: t('diseaseDetection'), path: '/disease-detection',  feature: 'DISEASE_DETECTION' },
    { icon: TrendingUp,      name: t('yieldPrediction'),  path: '/yield-prediction',   feature: 'YIELD_PREDICTION' },
    { icon: Droplets,        name: t('irrigation'),       path: '/irrigation',         feature: 'IRRIGATION' },
    { icon: IndianRupee,     name: t('profitPrediction'), path: '/profit-prediction',  feature: 'PROFIT_PREDICTION' },
    { icon: Bot,             name: t('aiAssistant'),      path: '/chatbot',            feature: 'CHATBOT' },
    { icon: Landmark,        name: t('agroSahay'),        path: '/agrosahay',          feature: 'AGRO_SAHAY' },
    { icon: Store,           name: t('agroMandi'),        path: '/agromandi',          feature: 'AGRO_MANDI' },
    { icon: Wallet,          name: t('agroFinance'),      path: '/agrofinance',        feature: 'AGRO_FINANCE' },
    { icon: ShoppingBag,     name: t('agroMarket'),       path: '/agromarket',         feature: 'AGRO_MARKET' },
    { icon: Tractor,         name: t('agroRent'),         path: '/agrorent',           feature: 'AGRO_RENT' },
    { icon: Users,           name: t('agroCommunity'),    path: '/agrocommunity',      feature: 'AGRO_COMMUNITY' },
  ].filter(link => link.feature === null || can(link.feature));

  const secondaryLinks = [
    { icon: History,  name: t('predictionHistory'), path: '/prediction-history', feature: 'PREDICTION_HISTORY' },
    { icon: FileText, name: t('reports'),            path: '/reports',            feature: 'REPORTS' },
    { icon: Play,     name: t('videos'),             path: '/videos',             feature: 'VIDEOS' },
  ].filter(link => can(link.feature));

  const userLinks = [
    { icon: User,     name: t('profile'),  path: '/profile' },
    { icon: Settings, name: t('settings'), path: '/settings' },
    { icon: LogOut,   name: t('logout'),   path: '/logout' },
  ];

  const navClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 font-semibold'
        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-bg'
    }`;

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-dark-surface border-r border-slate-100 dark:border-dark-border w-64 overflow-y-auto pb-4">
      {/* Logo + close button */}
      <div className="p-6 sticky top-0 bg-white dark:bg-dark-surface z-10 flex justify-between items-center">
        <Logo size="md" />
        {onClose && (
          <button onClick={onClose} className="md:hidden text-slate-500">
            <X size={20} />
          </button>
        )}
      </div>

      {/* Role badge */}
      <div className="px-6 pb-4 -mt-2">
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${roleMeta.color}`}>
          {roleMeta.icon} {roleMeta.label}
        </span>
        {isAdmin && (
          <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
            Platform Administration Mode
          </p>
        )}
      </div>

      <div className="px-4 flex-1">
        {isAdmin ? (
          /* ── ADMIN ONLY NAVIGATION ── */
          <div className="space-y-6">
            <div>
              <NavLink
                to="/admin"
                onClick={onClose}
                className="block px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-red-500 dark:text-red-400 hover:text-red-600 transition-colors"
              >
                Administration & Control
              </NavLink>
              <nav className="space-y-1">
                {adminLinks.map((link) => {
                  const active = isLinkActive(link.path);
                  return (
                    <NavLink
                      key={link.path}
                      to={link.path}
                      onClick={onClose}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        active
                          ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 font-semibold border-l-4 border-red-500'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-bg'
                      }`}
                    >
                      <link.icon size={19} className="shrink-0" />
                      <span>{link.name}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          </div>
        ) : (
          /* ── FARMER & PROFESSIONAL NAVIGATION ── */
          <>
            <nav className="space-y-1 mb-6">
              {mainLinks.map((link) => (
                <NavLink key={link.path} to={link.path} className={navClass}>
                  <link.icon size={19} className="shrink-0" />
                  <span>{link.name}</span>
                </NavLink>
              ))}
            </nav>

            {secondaryLinks.length > 0 && (
              <div className="border-t border-slate-100 dark:border-dark-border pt-4 mb-6">
                <nav className="space-y-1">
                  {secondaryLinks.map((link) => (
                    <NavLink key={link.path} to={link.path} className={navClass}>
                      <link.icon size={19} className="shrink-0" />
                      <span>{link.name}</span>
                    </NavLink>
                  ))}
                </nav>
              </div>
            )}
          </>
        )}

        {/* User / account links */}
        <div className="border-t border-slate-100 dark:border-dark-border pt-4 mt-6">
          <nav className="space-y-1">
            {userLinks.map((link) => (
              <NavLink key={link.path} to={link.path} className={navClass}>
                <link.icon size={19} className="shrink-0" />
                <span>{link.name}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden md:block fixed left-0 top-0 h-screen">
        <SidebarContent />
      </div>
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
              onClick={onClose}
            />
            <motion.div
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.3 }}
              className="fixed top-0 left-0 h-full z-50 md:hidden"
            >
              <SidebarContent />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
