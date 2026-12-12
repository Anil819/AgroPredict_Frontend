import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { IMAGES } from '@/utils/mockData';
import { ROLES } from '@/utils/roles';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState(ROLES.FARMER);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
    const params = new URLSearchParams(window.location.search);
    if (params.get('deactivated')) {
      setErrorMsg('⚠️ Your account has been deactivated by administration. Please contact support.');
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      if (login) {
        const loggedUser = await login(email, password, selectedRole);
        const userAccountType = loggedUser?.accountType || (loggedUser?.role === 'admin' ? 'Admin' : 'Farmer');
        
        // Strict role validation
        if (selectedRole === ROLES.ADMIN) {
          if (userAccountType !== 'Admin' && loggedUser?.role !== 'admin') {
            setErrorMsg('Access Denied: This account is registered as Farmer. Please select Farmer above to sign in.');
            setLoading(false);
            return;
          }
          navigate('/admin');
        } else {
          // Farmer login
          if (userAccountType === 'Admin' || loggedUser?.role === 'admin') {
            navigate('/admin');
          } else {
            navigate('/dashboard');
          }
        }
      }
    } catch (error) {
      setErrorMsg(error.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isAdminSelected = selectedRole === ROLES.ADMIN;

  return (
    <div className="min-h-screen flex overflow-hidden bg-surface-50 dark:bg-dark-bg">
      {/* Left Half */}
      <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-end p-12">
        <div className="absolute inset-0">
          <img src={IMAGES?.loginBg || 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?q=80&w=2072&auto=format&fit=crop'} alt="Farming" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-primary-900/70" />
        </div>
        <div className="relative z-10 text-white max-w-xl">
          <h1 className="text-4xl font-bold mb-4">The Future Of Farming<br/>Starts Here.</h1>
          <p className="text-lg text-white/90 mb-8">Get personalized crop recommendations for better yields and higher profits.</p>
          <div className="flex flex-wrap gap-4">
            <span className="bg-white/20 rounded-full px-4 py-2 text-sm font-medium">✓ AI Powered</span>
            <span className="bg-white/20 rounded-full px-4 py-2 text-sm font-medium">✓ Secure & Reliable</span>
            <span className="bg-white/20 rounded-full px-4 py-2 text-sm font-medium">✓ Easy To Use</span>
          </div>
        </div>
      </div>

      {/* Right Half */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white dark:bg-dark-card rounded-2xl p-8 shadow-card border border-surface-100 dark:border-dark-border"
        >
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">
              {isAdminSelected ? '🛡️ Admin Sign In' : '🌾 Farmer Sign In'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {isAdminSelected 
                ? 'Sign in to the system administration control center.'
                : 'Sign in to your farming intelligence dashboard.'}
            </p>
          </div>

          {/* ── ROLE SELECTION TABS ── */}
          <div className="mb-6">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Select Your Role
            </label>
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-dark-surface rounded-xl border border-slate-200/60 dark:border-dark-border">
              <button
                type="button"
                onClick={() => { setSelectedRole(ROLES.FARMER); setErrorMsg(null); }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-bold transition-all ${
                  !isAdminSelected
                    ? 'bg-white dark:bg-dark-card text-primary-700 dark:text-primary-400 shadow-sm border border-slate-200/60 dark:border-dark-border'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="text-lg">🌾</span>
                <span>Farmer</span>
              </button>

              <button
                type="button"
                onClick={() => { setSelectedRole(ROLES.ADMIN); setErrorMsg(null); }}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-bold transition-all ${
                  isAdminSelected
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="text-lg">🛡️</span>
                <span>Admin</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 text-center">
              {isAdminSelected
                ? '🔒 Administrator access only — Manage users, models, media & settings'
                : '🌾 Farmer access — Crops, soil, disease diagnosis, weather & yield'}
            </p>
          </div>

          {/* Error Message */}
          <AnimatePresence>
            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-start gap-2"
              >
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600 transition-shadow text-sm"
                />
              </div>
            </div>
            
            <div>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600 transition-shadow text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center text-slate-600 dark:text-slate-400 cursor-pointer">
                <input type="checkbox" className="mr-2 rounded border-slate-300 text-primary-600 focus:ring-primary-600" />
                Remember me
              </label>
              <a href="#" className="text-primary-600 hover:text-primary-800 font-medium transition-colors">Forgot Password?</a>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-70 text-white shadow-sm ${
                isAdminSelected
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-primary-600 hover:bg-primary-700'
              }`}
            >
              {loading 
                ? 'Authenticating...' 
                : (isAdminSelected ? '🛡️ Login as Administrator' : '🌾 Login as Farmer')}
            </button>

            <div className="relative flex items-center py-2">
              <div className="flex-grow border-t border-slate-200 dark:border-dark-border"></div>
              <span className="flex-shrink-0 mx-4 text-slate-400 text-sm">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-dark-border"></div>
            </div>

            <button
              type="button"
              className="w-full flex items-center justify-center gap-2 border border-slate-200 dark:border-dark-border py-2.5 rounded-lg text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-dark-surface transition-colors"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Continue with Google
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Don't have an account?{' '}
            <Link to="/register" className="text-primary-600 hover:text-primary-800 font-semibold transition-colors">
              Create Account
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
