import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sprout,
  FlaskConical,
  CloudSun,
  Bug,
  TrendingUp,
  Droplets,
  Bot,
  Store,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';

const featuresList = [
  {
    title: 'AI Crop Prediction',
    description: 'Get data-driven crop recommendations tailored to your soil NPK levels, pH, rainfall, and regional climate across India.',
    icon: Sprout,
    color: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30',
    highlights: ['95% model accuracy', 'Supports 50+ Indian crops', 'Season-aware suggestions']
  },
  {
    title: 'Soil Health Analysis',
    description: 'Analyze nitrogen, phosphorus, potassium, and organic carbon levels with actionable fertilizer and soil-enrichment plans.',
    icon: FlaskConical,
    color: 'text-amber-600 bg-amber-100 dark:bg-amber-900/30',
    highlights: ['NPK balance insights', 'pH correction tips', 'Organic & chemical guidance']
  },
  {
    title: 'Weather Intelligence',
    description: 'Hyper-local 7-day forecasts, rainfall alerts, humidity tracking, and heatwave advisories for your district and village.',
    icon: CloudSun,
    color: 'text-sky-600 bg-sky-100 dark:bg-sky-900/30',
    highlights: ['Live district weather', 'Rainfall & storm alerts', 'Sowing window advice']
  },
  {
    title: 'Plant Disease Detection',
    description: 'Upload a leaf photo to instantly detect crop diseases and receive organic and chemical treatment recommendations.',
    icon: Bug,
    color: 'text-rose-600 bg-rose-100 dark:bg-rose-900/30',
    highlights: ['Instant image diagnosis', 'Prevention & cure steps', 'Multi-crop support']
  },
  {
    title: 'Yield & Profit Forecasting',
    description: 'Estimate expected harvest quantity and net profit before sowing, factoring in input costs and mandi price trends.',
    icon: TrendingUp,
    color: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-900/30',
    highlights: ['ROI estimation', 'Cost vs revenue breakdown', 'Risk mitigation']
  },
  {
    title: 'Smart Irrigation Scheduling',
    description: 'Optimize water usage with AI-calculated irrigation schedules based on crop stage, soil moisture, and weather.',
    icon: Droplets,
    color: 'text-cyan-600 bg-cyan-100 dark:bg-cyan-900/30',
    highlights: ['Save up to 30% water', 'Drip & sprinkler friendly', 'Stage-wise watering']
  },
  {
    title: 'AgroMandi & AgroSahay',
    description: 'Check live mandi prices, explore government schemes, and connect with agricultural equipment rentals and finance.',
    icon: Store,
    color: 'text-orange-600 bg-orange-100 dark:bg-orange-900/30',
    highlights: ['Live mandi rates', 'PM-KISAN & scheme info', 'Equipment rental access']
  },
  {
    title: '24/7 AI Krishi Assistant',
    description: 'Ask farming questions anytime in English or Hindi and get instant, practical advice from our AI assistant.',
    icon: Bot,
    color: 'text-primary-600 bg-primary-100 dark:bg-primary-900/30',
    highlights: ['Hindi & English support', '24/7 availability', 'Context-aware answers']
  }
];

export default function Features() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="w-full bg-surface-50 dark:bg-dark-bg min-h-screen pt-24 pb-20">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 text-sm font-semibold mb-4">
            <Sprout size={16} /> Platform Features
          </span>
          <h1 className="text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white mb-5">
            Everything Indian Farmers Need in <span className="text-gradient">One Smart Platform</span>
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            From soil testing and crop selection to disease detection and mandi prices, AgroPredict AI empowers every stage of your farming journey.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {featuresList.map((feature, idx) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
              className="bg-white dark:bg-dark-card rounded-2xl p-6 shadow-card border border-surface-100 dark:border-dark-border hover:-translate-y-1.5 transition-all duration-300 flex flex-col"
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 ${feature.color}`}>
                <feature.icon size={24} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{feature.title}</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-5 flex-1">{feature.description}</p>
              <ul className="space-y-2 border-t border-gray-100 dark:border-dark-border pt-4">
                {feature.highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300">
                    <CheckCircle2 size={14} className="text-primary-600 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="bg-gradient-to-r from-primary-700 to-emerald-600 rounded-3xl p-8 md:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl"
        >
          <div>
            <h2 className="text-2xl md:text-3xl font-bold mb-2">Ready to Transform Your Harvest?</h2>
            <p className="text-primary-100 max-w-xl">
              Create your free farmer account today and start using AI-powered crop, soil, and weather insights.
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link
              to="/register"
              className="px-6 py-3 bg-white text-primary-700 font-semibold rounded-xl hover:bg-primary-50 transition-colors flex items-center gap-2"
            >
              Get Started <ArrowRight size={18} />
            </Link>
            <Link
              to="/contact"
              className="px-6 py-3 bg-primary-800/60 hover:bg-primary-800 text-white font-semibold rounded-xl border border-white/20 transition-colors"
            >
              Contact Support
            </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
