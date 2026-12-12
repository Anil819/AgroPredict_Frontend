import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useSystem } from '@/context/SystemContext';
import { Mail, Lock, User, Phone, Cloud, Wind, Droplets, Thermometer, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { IMAGES, indianStates } from '@/utils/mockData';
import { weatherAPI } from '@/services/api';

export default function Register() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    state: '',
    district: '',
    village: '',
    language: 'Hindi',
    agreed: false
  });
  const [loading, setLoading] = useState(false);
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const debounceRef = useRef(null);
  const { register } = useAuth();
  const { isRegistrationAllowed } = useSystem();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Debounced weather fetch when district changes
  useEffect(() => {
    const city = formData.district.trim();
    if (!city || city.length < 3) {
      setWeather(null);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setWeatherLoading(true);
      try {
        const res = await weatherAPI.current(city);
        setWeather(res.data);
      } catch {
        setWeather(null);
      } finally {
        setWeatherLoading(false);
      }
    }, 600);
    return () => clearTimeout(debounceRef.current);
  }, [formData.district]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.agreed) {
      alert('Please agree to the Terms & Privacy Policy');
      return;
    }
    setLoading(true);
    try {
      if (register) {
        await register({
          fullName: formData.name,
          email: formData.email,
          mobileNumber: formData.phone,
          password: formData.password,
          state: formData.state,
          district: formData.district,
          village: formData.village,
          preferredLanguage: formData.language,
        });
      }
      navigate('/dashboard');
    } catch (error) {
      console.error(error);
      alert(error.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Weather icon mapping
  const getWeatherEmoji = (condition = '') => {
    const c = condition.toLowerCase();
    if (c.includes('rain') || c.includes('drizzle')) return '🌧️';
    if (c.includes('thunder') || c.includes('storm')) return '⛈️';
    if (c.includes('snow') || c.includes('sleet')) return '❄️';
    if (c.includes('cloud')) return '☁️';
    if (c.includes('haze') || c.includes('fog') || c.includes('mist')) return '🌫️';
    if (c.includes('clear') || c.includes('sunny')) return '☀️';
    return '🌤️';
  };

  return (
    <div className="min-h-screen flex overflow-hidden bg-surface-50 dark:bg-dark-bg">
      {/* Left Half */}
      <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-end p-12">
        <div className="absolute inset-0">
          <img src={IMAGES?.registerBg || 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?q=80&w=2070&auto=format&fit=crop'} alt="Farming field" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-primary-900/70" />
        </div>
        <div className="relative z-10 text-white max-w-xl">
          <h1 className="text-4xl font-bold mb-4">Better Data.<br/>Better Decisions.<br/>Better Harvests.</h1>
        </div>
      </div>

      {/* Right Half */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 overflow-y-auto max-h-screen">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-xl bg-white dark:bg-dark-card rounded-2xl p-8 shadow-card border border-surface-100 dark:border-dark-border my-auto"
        >
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Create Account</h2>
            {!isRegistrationAllowed && (
              <div className="mt-3 p-3.5 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 rounded-xl text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-2.5">
                <ShieldAlert size={18} className="shrink-0 text-amber-600 dark:text-amber-400" />
                <span>🔒 New registrations are currently closed by platform administration. Please contact support or try again later.</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <User className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <input type="text" name="name" required value={formData.name} onChange={handleChange} placeholder="Full Name" className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600 transition-shadow" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input type="email" name="email" required value={formData.email} onChange={handleChange} placeholder="Email Address" className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600 transition-shadow" />
              </div>
              <div className="relative">
                <Phone className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input type="tel" name="phone" required value={formData.phone} onChange={handleChange} placeholder="Mobile Number" className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600 transition-shadow" />
              </div>
            </div>

            <div className="relative">
              <Lock className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <input type="password" name="password" required minLength={6} value={formData.password} onChange={handleChange} placeholder="Password" className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600 transition-shadow" />
              {formData.password && (
                <div className="mt-1 text-xs text-primary-600">Password strength: {formData.password.length > 8 ? 'Strong' : 'Weak'}</div>
              )}
            </div>

            {/* Location Fields */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <select name="state" required value={formData.state} onChange={handleChange} className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600">
                <option value="" disabled>State</option>
                {(indianStates || ['Maharashtra', 'Punjab', 'Haryana']).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <input type="text" name="district" required value={formData.district} onChange={handleChange} placeholder="District / City" className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600" />
              <input type="text" name="village" value={formData.village} onChange={handleChange} placeholder="Village" className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-dark-border bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-600" />
            </div>

            {/* Live Weather Card */}
            <AnimatePresence>
              {(weatherLoading || weather) && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="rounded-xl border border-primary-200 dark:border-primary-800 bg-gradient-to-r from-primary-50 to-blue-50 dark:from-primary-900/20 dark:to-blue-900/20 p-4"
                >
                  {weatherLoading ? (
                    <div className="flex items-center gap-3 text-primary-600 dark:text-primary-400">
                      <div className="w-5 h-5 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm">Fetching weather for {formData.district}...</span>
                    </div>
                  ) : weather && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="text-xs font-semibold text-primary-600 dark:text-primary-400 uppercase tracking-wider mb-0.5">
                            📍 {weather.city || formData.district}, {weather.country || 'IN'}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Live Weather — your farm location</p>
                        </div>
                        <span className="text-4xl">{getWeatherEmoji(weather.condition || weather.description)}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        <div className="flex flex-col items-center bg-white/60 dark:bg-dark-bg/40 rounded-lg p-2">
                          <Thermometer className="w-4 h-4 text-orange-500 mb-1" />
                          <span className="text-lg font-bold text-slate-800 dark:text-white">{Math.round(weather.temperature ?? weather.temp ?? 0)}°</span>
                          <span className="text-[10px] text-slate-500">Temp</span>
                        </div>
                        <div className="flex flex-col items-center bg-white/60 dark:bg-dark-bg/40 rounded-lg p-2">
                          <Droplets className="w-4 h-4 text-blue-500 mb-1" />
                          <span className="text-lg font-bold text-slate-800 dark:text-white">{weather.humidity ?? '--'}%</span>
                          <span className="text-[10px] text-slate-500">Humidity</span>
                        </div>
                        <div className="flex flex-col items-center bg-white/60 dark:bg-dark-bg/40 rounded-lg p-2">
                          <Wind className="w-4 h-4 text-teal-500 mb-1" />
                          <span className="text-lg font-bold text-slate-800 dark:text-white">{weather.windSpeed ?? weather.wind_speed ?? '--'}</span>
                          <span className="text-[10px] text-slate-500">Wind km/h</span>
                        </div>
                        <div className="flex flex-col items-center bg-white/60 dark:bg-dark-bg/40 rounded-lg p-2">
                          <Cloud className="w-4 h-4 text-slate-400 mb-1" />
                          <span className="text-xs font-semibold text-slate-700 dark:text-white text-center leading-tight">{weather.condition || weather.description || 'Clear'}</span>
                          <span className="text-[10px] text-slate-500">Sky</span>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Language Picker */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">🌐 Choose Your Language / अपनी भाषा चुनें</label>
              <div className="grid grid-cols-2 gap-3">
                {[{ value: 'English', label: 'English', sub: 'English' }, { value: 'Hindi', label: 'हिंदी', sub: 'Hindi' }].map(lang => (
                  <label key={lang.value} className={`flex flex-col items-center justify-center p-3 border-2 rounded-xl cursor-pointer transition-all ${
                    formData.language === lang.value
                      ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-slate-200 dark:border-dark-border hover:border-primary-300'
                  }`}>
                    <input type="radio" name="language" value={lang.value} checked={formData.language === lang.value} onChange={handleChange} className="hidden" />
                    <span className="text-2xl font-bold text-slate-800 dark:text-white">{lang.label}</span>
                    <span className="text-xs text-slate-500 mt-0.5">{lang.sub}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center text-sm pt-2">
              <label className="flex items-center text-slate-600 dark:text-slate-400 cursor-pointer">
                <input type="checkbox" name="agreed" checked={formData.agreed} onChange={handleChange} className="mr-2 rounded border-slate-300 text-primary-600 focus:ring-primary-600" />
                I agree to Terms & Privacy Policy
              </label>
            </div>

            <button type="submit" disabled={loading || !isRegistrationAllowed} className="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center mt-4 disabled:opacity-50 disabled:cursor-not-allowed">
              {!isRegistrationAllowed ? '🔒 Registrations Closed' : loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 hover:text-primary-800 font-semibold transition-colors">
              Login
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
