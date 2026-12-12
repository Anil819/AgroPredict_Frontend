import React, { Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';

// Layouts
import PublicLayout from '@/layouts/PublicLayout';
import DashboardLayout from '@/layouts/DashboardLayout';

// Language
import { LanguageProvider } from '@/context/LanguageContext';

// Components
import LoadingSpinner from '@/components/LoadingSpinner';
import ProtectedRoute from '@/components/ProtectedRoute';

// Lazy loaded pages - Public
const Home = React.lazy(() => import('@/pages/Home'));
const Features = React.lazy(() => import('@/pages/Features'));
const Products = React.lazy(() => import('@/pages/Products'));
const Services = React.lazy(() => import('@/pages/Services'));
const About = React.lazy(() => import('@/pages/About'));
const Contact = React.lazy(() => import('@/pages/Contact'));

// Lazy loaded pages - Auth
const Login = React.lazy(() => import('@/pages/Login'));
const Register = React.lazy(() => import('@/pages/Register'));

// Lazy loaded pages - Dashboard Protected
const Dashboard = React.lazy(() => import('@/pages/Dashboard'));
const CropPrediction = React.lazy(() => import('@/pages/CropPrediction'));
const SoilAnalysis = React.lazy(() => import('@/pages/SoilAnalysis'));
const Weather = React.lazy(() => import('@/pages/Weather'));
const DiseaseDetection = React.lazy(() => import('@/pages/DiseaseDetection'));
const YieldPrediction = React.lazy(() => import('@/pages/YieldPrediction'));
const ProfitPrediction = React.lazy(() => import('@/pages/ProfitPrediction'));
const Irrigation = React.lazy(() => import('@/pages/Irrigation'));
const Chatbot = React.lazy(() => import('@/pages/Chatbot'));
const PredictionHistory = React.lazy(() => import('@/pages/PredictionHistory'));
const Reports = React.lazy(() => import('@/pages/Reports'));
const Videos = React.lazy(() => import('@/pages/Videos'));
const Profile = React.lazy(() => import('@/pages/Profile'));
const Settings = React.lazy(() => import('@/pages/Settings'));
const Logout = React.lazy(() => import('@/pages/Logout'));
const AdminPanel = React.lazy(() => import('@/pages/AdminPanel'));
const AgroSahay = React.lazy(() => import('@/pages/AgroSahay'));
const AgroMandi = React.lazy(() => import('@/pages/AgroMandi'));
const AgroFinance = React.lazy(() => import('@/pages/AgroFinance'));
const AgroMarket = React.lazy(() => import('@/pages/AgroMarket'));
const AgroRent = React.lazy(() => import('@/pages/AgroRent'));
const AgroCommunity = React.lazy(() => import('@/pages/AgroCommunity'));

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

const App = () => {
  return (
    <LanguageProvider>
      <ScrollToTop />
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        <Routes>
          {/* Public routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/features" element={<Features />} />
            <Route path="/products" element={<Products />} />
            <Route path="/services" element={<Services />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
          </Route>

          {/* Auth routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected dashboard routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              {/* Farmer & Professional Dashboard (Admins redirect to /admin) */}
              <Route element={<ProtectedRoute feature="DASHBOARD_FARMER" redirect="/admin" />}>
                <Route path="/dashboard" element={<Dashboard />} />
              </Route>

              {/* End-user Prediction Models (Admin restricted) */}
              <Route element={<ProtectedRoute feature="CROP_PREDICTION" redirect="/admin" />}>
                <Route path="/crop-prediction" element={<CropPrediction />} />
              </Route>
              <Route element={<ProtectedRoute feature="SOIL_ANALYSIS" redirect="/admin" />}>
                <Route path="/soil-analysis" element={<SoilAnalysis />} />
              </Route>
              <Route element={<ProtectedRoute feature="WEATHER" redirect="/admin" />}>
                <Route path="/weather" element={<Weather />} />
              </Route>
              <Route element={<ProtectedRoute feature="DISEASE_DETECTION" redirect="/admin" />}>
                <Route path="/disease-detection" element={<DiseaseDetection />} />
              </Route>
              <Route element={<ProtectedRoute feature="YIELD_PREDICTION" redirect="/admin" />}>
                <Route path="/yield-prediction" element={<YieldPrediction />} />
              </Route>
              <Route element={<ProtectedRoute feature="PROFIT_PREDICTION" redirect="/admin" />}>
                <Route path="/profit-prediction" element={<ProfitPrediction />} />
              </Route>
              <Route element={<ProtectedRoute feature="IRRIGATION" redirect="/admin" />}>
                <Route path="/irrigation" element={<Irrigation />} />
              </Route>
              <Route element={<ProtectedRoute feature="CHATBOT" redirect="/admin" />}>
                <Route path="/chatbot" element={<Chatbot />} />
              </Route>
              <Route element={<ProtectedRoute feature="PREDICTION_HISTORY" redirect="/admin" />}>
                <Route path="/prediction-history" element={<PredictionHistory />} />
              </Route>

              {/* Reports (Professional generates, Admin manages) */}
              <Route element={<ProtectedRoute feature="REPORTS" />}>
                <Route path="/reports" element={<Reports />} />
              </Route>

              <Route element={<ProtectedRoute feature="AGRO_SAHAY" />}>
                <Route path="/agrosahay" element={<AgroSahay />} />
              </Route>
              <Route element={<ProtectedRoute feature="AGRO_MANDI" />}>
                <Route path="/agromandi" element={<AgroMandi />} />
              </Route>
              <Route element={<ProtectedRoute feature="AGRO_FINANCE" redirect="/admin" />}>
                <Route path="/agrofinance" element={<AgroFinance />} />
              </Route>
              <Route element={<ProtectedRoute feature="AGRO_MARKET" />}>
                <Route path="/agromarket" element={<AgroMarket />} />
              </Route>
              <Route element={<ProtectedRoute feature="AGRO_RENT" />}>
                <Route path="/agrorent" element={<AgroRent />} />
              </Route>
              <Route element={<ProtectedRoute feature="AGRO_COMMUNITY" />}>
                <Route path="/agrocommunity" element={<AgroCommunity />} />
              </Route>

              {/* Common platform routes */}
              <Route path="/videos" element={<Videos />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/logout" element={<Logout />} />
            </Route>
          </Route>

          {/* Admin-only route */}
          <Route element={<ProtectedRoute feature="ADMIN_PANEL" />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin" element={<AdminPanel />} />
            </Route>
          </Route>

          {/* 404 Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </LanguageProvider>
  );
};

export default App;
