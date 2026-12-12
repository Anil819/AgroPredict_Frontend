import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Store, Search, RefreshCw, ExternalLink, AlertTriangle, TrendingUp,
  IndianRupee, BarChart3, Calendar, Info, CheckCircle2, ArrowUpRight, ArrowDownRight,
  Plus, Trash2, Database
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ReferenceLine
} from 'recharts';
import { mandiAPI, schemesAPI } from '@/services/api';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';

const COMMON_COMMODITIES = [
  'Wheat', 'Paddy(Dhan)(Common)', 'Maize', 'Soyabean', 'Cotton',
  'Onion', 'Potato', 'Tomato', 'Mustard', 'Bengal Gram(Gram)(Whole)',
  'Arhar (Tur/Red Gram)(Whole)', 'Groundnut',
];

export default function AgroMandi() {
  const { can } = usePermissions();
  const showToast = useToast();
  const isAdmin = can('AGRO_MANDI_ADMIN');

  const [activeTab, setActiveTab] = useState('prices'); // 'prices' | 'analytics' | 'msp'
  const [adminStats, setAdminStats] = useState(null);
  const [mspModalOpen, setMspModalOpen] = useState(false);
  const [mspForm, setMspForm] = useState({ commodity: '', season: 'Kharif 2025-26', msp: '' });

  // Pan-India Locations
  const [locations, setLocations] = useState([]);
  const [selectedState, setSelectedState] = useState('All India');
  const [selectedDistrict, setSelectedDistrict] = useState('All Districts');
  const [commodityQuery, setCommodityQuery] = useState('');
  const [marketQuery, setMarketQuery] = useState('');
  const [page, setPage] = useState(1);

  // Prices State
  const [prices, setPrices] = useState([]);
  const [totalPrices, setTotalPrices] = useState(0);
  const [sourceStatus, setSourceStatus] = useState('');
  const [dataSource, setDataSource] = useState('AGMARKNET / data.gov.in');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [notice, setNotice] = useState('');
  const [officialPortals, setOfficialPortals] = useState([]);
  const [loadingPrices, setLoadingPrices] = useState(true);
  const [priceError, setPriceError] = useState('');

  // Comparison & History State
  const [analyticsCommodity, setAnalyticsCommodity] = useState('Wheat');
  const [compareItems, setCompareItems] = useState([]);
  const [historyPoints, setHistoryPoints] = useState([]);
  const [analyticsMsp, setAnalyticsMsp] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // MSP State
  const [mspList, setMspList] = useState([]);
  const [mspSource, setMspSource] = useState(null);
  const [mspSearch, setMspSearch] = useState('');
  const [mspSeason, setMspSeason] = useState('All');
  const [loadingMsp, setLoadingMsp] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    schemesAPI.locations()
      .then((res) => setLocations(res.data.locations || []))
      .catch(() => {});
    if (isAdmin) {
      mandiAPI.adminStats().then((res) => setAdminStats(res.data)).catch(() => {});
    }
  }, [isAdmin]);

  const availableDistricts = useMemo(() => {
    if (!selectedState || selectedState === 'All India') return [];
    return locations.find((l) => l.name === selectedState)?.districts || [];
  }, [locations, selectedState]);

  const fetchPrices = useCallback(async (forceRefresh = false) => {
    setLoadingPrices(true);
    setPriceError('');
    try {
      const res = await mandiAPI.prices({
        state: selectedState !== 'All India' ? selectedState : undefined,
        district: selectedDistrict !== 'All Districts' ? selectedDistrict : undefined,
        commodity: commodityQuery.trim() || undefined,
        market: marketQuery.trim() || undefined,
        page,
        limit: 20,
        force_refresh: forceRefresh || undefined,
      });
      setPrices(res.data.items || []);
      setTotalPrices(res.data.total || 0);
      setSourceStatus(res.data.sourceStatus || '');
      setDataSource(res.data.dataSource || 'AGMARKNET / data.gov.in');
      setLastUpdated(res.data.lastUpdated || null);
      setNotice(res.data.notice || '');
      setOfficialPortals(res.data.officialPortals || []);
    } catch (err) {
      setPriceError(err.response?.data?.detail || 'Failed to fetch mandi prices.');
    } finally {
      setLoadingPrices(false);
    }
  }, [selectedState, selectedDistrict, commodityQuery, marketQuery, page]);

  useEffect(() => {
    fetchPrices(false);
  }, [fetchPrices]);

  const fetchAnalytics = useCallback(async () => {
    if (!analyticsCommodity.trim()) return;
    setLoadingAnalytics(true);
    try {
      const [compRes, histRes] = await Promise.all([
        mandiAPI.compare({
          commodity: analyticsCommodity.trim(),
          state: selectedState !== 'All India' ? selectedState : undefined,
        }),
        mandiAPI.history({
          commodity: analyticsCommodity.trim(),
          state: selectedState !== 'All India' ? selectedState : undefined,
          district: selectedDistrict !== 'All Districts' ? selectedDistrict : undefined,
        }),
      ]);
      setCompareItems(compRes.data.items || []);
      setHistoryPoints(histRes.data.points || []);
      setAnalyticsMsp(compRes.data.msp || histRes.data.msp || null);
    } catch {
      setCompareItems([]);
      setHistoryPoints([]);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [analyticsCommodity, selectedState, selectedDistrict]);

  useEffect(() => {
    if (activeTab === 'analytics') {
      fetchAnalytics();
    }
  }, [activeTab, fetchAnalytics]);

  const fetchMsp = useCallback(async () => {
    setLoadingMsp(true);
    try {
      const res = await mandiAPI.msp({
        search: mspSearch.trim() || undefined,
        season: mspSeason !== 'All' ? mspSeason : undefined,
      });
      setMspList(res.data.items || []);
      setMspSource(res.data.source || null);
    } catch {
      setMspList([]);
    } finally {
      setLoadingMsp(false);
    }
  }, [mspSearch, mspSeason]);

  useEffect(() => {
    if (activeTab === 'msp') {
      fetchMsp();
    }
  }, [activeTab, fetchMsp]);

  const handleClearCache = async () => {
    try {
      const res = await mandiAPI.clearCache();
      showToast(res.data.message || 'Mandi cache cleared.', 'success');
      mandiAPI.adminStats().then((r) => setAdminStats(r.data)).catch(() => {});
    } catch {
      showToast('Failed to clear cache.', 'error');
    }
  };

  const handleSaveMsp = async (e) => {
    e.preventDefault();
    try {
      await mandiAPI.upsertMsp({ ...mspForm, msp: Number(mspForm.msp) });
      showToast('MSP rate saved.', 'success');
      setMspModalOpen(false);
      setMspForm({ commodity: '', season: 'Kharif 2025-26', msp: '' });
      fetchMsp();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to save MSP rate.', 'error');
    }
  };

  const handleDeleteMsp = async (commodity) => {
    try {
      await mandiAPI.deleteMsp(commodity);
      showToast(`Deleted MSP for ${commodity}.`, 'success');
      fetchMsp();
    } catch {
      showToast('Failed to delete MSP rate.', 'error');
    }
  };

  const handleStateChange = (val) => {
    setSelectedState(val);
    setSelectedDistrict('All Districts');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400">
            <Store size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              AgroMandi — Indian Mandi Prices &amp; MSP
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Official AGMARKNET / data.gov.in market prices, mandi comparison, and Government MSP reference.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              {adminStats && (
                <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-dark-surface text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Database size={14} /> Cache: {adminStats.cachedQueries} • Snapshots: {adminStats.historySnapshots}
                </span>
              )}
              <button
                onClick={handleClearCache}
                className="px-3.5 py-2 rounded-xl border border-amber-300 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-900/20"
              >
                Clear Cache
              </button>
            </>
          )}
          <button
            onClick={() => fetchPrices(true)}
            disabled={loadingPrices}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold disabled:opacity-60 transition-colors self-start md:self-auto"
          >
            <RefreshCw size={16} className={loadingPrices ? 'animate-spin' : ''} />
            Refresh Prices
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-dark-border pb-2">
        {[
          { id: 'prices', label: 'Daily Mandi Prices', icon: IndianRupee },
          { id: 'analytics', label: 'Mandi Comparison & Charts', icon: BarChart3 },
          { id: 'msp', label: 'Official MSP Rates', icon: TrendingUp },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? 'bg-primary-600 text-white'
                  : 'bg-white dark:bg-dark-surface text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-bg border border-slate-200 dark:border-dark-border'
              }`}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Data Source & Last Updated Banner */}
      <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white">
            <Info size={14} className="text-primary-600" />
            Source: {dataSource}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Calendar size={13} />
            Last Updated: {lastUpdated ? new Date(lastUpdated).toLocaleString() : 'Not yet synced'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {officialPortals.map((p) => (
            <a
              key={p.url}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline font-medium"
            >
              {p.name} <ExternalLink size={12} />
            </a>
          ))}
        </div>
      </div>

      {/* Honest API Notice Banner */}
      {notice && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Live Feed Status ({sourceStatus || 'notice'})</p>
            <p className="text-xs mt-0.5">{notice}</p>
          </div>
        </div>
      )}

      {/* TAB 1: DAILY MANDI PRICES */}
      {activeTab === 'prices' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 shadow-sm grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={selectedState}
              onChange={(e) => handleStateChange(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white"
            >
              <option value="All India">All India (28 States &amp; 8 UTs)</option>
              {locations.map((loc) => (
                <option key={loc.name} value={loc.name}>{loc.name}</option>
              ))}
            </select>

            <select
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setPage(1);
              }}
              disabled={availableDistricts.length === 0}
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white disabled:opacity-50"
            >
              <option value="All Districts">
                {availableDistricts.length === 0 ? 'Select State first' : 'All Districts'}
              </option>
              {availableDistricts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={commodityQuery}
                onChange={(e) => {
                  setCommodityQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Commodity (e.g., Wheat, Onion)"
                list="common-commodities"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white"
              />
              <datalist id="common-commodities">
                {COMMON_COMMODITIES.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>

            <input
              type="text"
              value={marketQuery}
              onChange={(e) => {
                setMarketQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Mandi / Market name"
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white"
            />
          </div>

          {priceError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              {priceError}
            </div>
          )}

          {loadingPrices ? (
            <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-6 space-y-3 animate-pulse">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 bg-slate-100 dark:bg-dark-bg rounded-xl" />
              ))}
            </div>
          ) : prices.length === 0 ? (
            <EmptyState
              icon="Store"
              title="No live mandi records available for this query"
              description="AgroMandi never displays fabricated market prices. Configure DATA_GOV_API_KEY in backend .env for live AGMARKNET feeds, or check Official MSP Rates in the tab above."
            />
          ) : (
            <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-dark-bg text-xs uppercase text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Commodity</th>
                      <th className="px-4 py-3">Mandi / District</th>
                      <th className="px-4 py-3">State</th>
                      <th className="px-4 py-3 text-right">Min (₹/q)</th>
                      <th className="px-4 py-3 text-right">Max (₹/q)</th>
                      <th className="px-4 py-3 text-right">Modal (₹/q)</th>
                      <th className="px-4 py-3">MSP Comparison</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                    {prices.map((row, idx) => (
                      <tr key={`${row.market}-${row.commodity}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-dark-bg/60">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{row.commodity}</div>
                          {row.variety && (
                            <div className="text-xs text-slate-500">{row.variety} {row.grade ? `• ${row.grade}` : ''}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800 dark:text-slate-200">{row.market}</div>
                          <div className="text-xs text-slate-500">{row.district}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.state}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">
                          ₹{row.minPrice.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">
                          ₹{row.maxPrice.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-primary-700 dark:text-primary-400">
                          ₹{row.modalPrice.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          {row.msp ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                                (row.mspDifference ?? 0) >= 0
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                  : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                              }`}
                            >
                              {(row.mspDifference ?? 0) >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                              MSP ₹{row.msp} ({row.mspDifference >= 0 ? '+' : ''}{row.mspDifference})
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">No MSP</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{row.arrivalDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t border-slate-100 dark:border-dark-border flex items-center justify-between text-xs text-slate-500">
                <span>Showing {prices.length} of {totalPrices} records</span>
                <div className="flex gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-dark-border disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    disabled={prices.length < 20}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-dark-border disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANDI COMPARISON & HISTORICAL CHARTS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={analyticsCommodity}
              onChange={(e) => setAnalyticsCommodity(e.target.value)}
              placeholder="Enter commodity (e.g., Wheat, Paddy, Onion)"
              list="common-commodities"
              className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
            />
            <button
              onClick={fetchAnalytics}
              disabled={loadingAnalytics}
              className="px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold"
            >
              {loadingAnalytics ? 'Loading...' : 'Compare & Chart'}
            </button>
            {analyticsMsp && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <CheckCircle2 size={14} /> Official MSP: ₹{analyticsMsp.msp}/q ({analyticsMsp.season})
              </span>
            )}
          </div>

          {compareItems.length === 0 && historyPoints.length === 0 ? (
            <EmptyState
              icon="BarChart3"
              title="No recorded price snapshots yet for this commodity"
              description="Comparison and historical trend charts are generated from real AGMARKNET snapshots fetched in Daily Mandi Prices. Fetch live prices first to build historical charts."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Mandi Comparison Bar Chart */}
              <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                  Mandi Price Comparison ({analyticsCommodity})
                </h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compareItems}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="market" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="minPrice" name="Min (₹/q)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="modalPrice" name="Modal (₹/q)" fill="#16a34a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="maxPrice" name="Max (₹/q)" fill="#0284c7" radius={[4, 4, 0, 0]} />
                      {analyticsMsp && (
                        <ReferenceLine y={analyticsMsp.msp} stroke="#dc2626" strokeDasharray="4 4" label="MSP" />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Historical Trend Line Chart */}
              <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                  Historical Price Trend ({analyticsCommodity})
                </h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={historyPoints}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="modalPrice" name="Modal Price (₹/q)" stroke="#16a34a" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="maxPrice" name="Max Price (₹/q)" stroke="#0284c7" strokeWidth={1.5} />
                      <Line type="monotone" dataKey="minPrice" name="Min Price (₹/q)" stroke="#94a3b8" strokeWidth={1.5} />
                      {analyticsMsp && (
                        <ReferenceLine y={analyticsMsp.msp} stroke="#dc2626" strokeDasharray="4 4" label="MSP" />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OFFICIAL MSP RATES */}
      {activeTab === 'msp' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={mspSearch}
                  onChange={(e) => setMspSearch(e.target.value)}
                  placeholder="Search crop (Paddy, Wheat, Mustard, Cotton...)"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
                />
              </div>
              <select
                value={mspSeason}
                onChange={(e) => setMspSeason(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
              >
                <option value="All">All Seasons</option>
                <option value="Kharif">Kharif</option>
                <option value="Rabi">Rabi</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              {isAdmin && (
                <button
                  onClick={() => setMspModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-600 text-white text-xs font-semibold"
                >
                  <Plus size={14} /> Add / Update MSP
                </button>
              )}
              {mspSource && (
                <a
                  href={mspSource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 dark:text-primary-400 hover:underline"
                >
                  {mspSource.name} <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border overflow-hidden shadow-sm">
            {loadingMsp ? (
              <div className="p-6 text-sm text-slate-500">Loading official MSP rates...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-dark-bg text-xs uppercase text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Commodity</th>
                      <th className="px-4 py-3">Marketing Season</th>
                      <th className="px-4 py-3 text-right">Official MSP (INR / Quintal)</th>
                      {isAdmin && <th className="px-4 py-3 text-right">Admin</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                    {mspList.map((item) => (
                      <tr key={`${item.commodity}-${item.season}`} className="hover:bg-slate-50/70 dark:hover:bg-dark-bg/60">
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{item.commodity}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.season}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          ₹{item.msp.toLocaleString('en-IN')}
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleDeleteMsp(item.commodity)}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                              title="Delete MSP"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin MSP Upsert Modal */}
      <Modal isOpen={mspModalOpen} onClose={() => setMspModalOpen(false)} title="Add or Update Official MSP Rate" size="sm">
        <form onSubmit={handleSaveMsp} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Commodity *</label>
            <input required value={mspForm.commodity} onChange={(e) => setMspForm({ ...mspForm, commodity: e.target.value })} placeholder="e.g., Wheat" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Marketing Season *</label>
            <input required value={mspForm.season} onChange={(e) => setMspForm({ ...mspForm, season: e.target.value })} placeholder="e.g., Rabi 2025-26" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">MSP (INR / Quintal) *</label>
            <input required type="number" min="1" value={mspForm.msp} onChange={(e) => setMspForm({ ...mspForm, msp: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-primary-600 text-white font-semibold">Save MSP Rate</button>
        </form>
      </Modal>
    </div>
  );
}
