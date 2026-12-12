import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet, Plus, TrendingUp, TrendingDown, IndianRupee, Download,
  Edit3, Trash2, Search, ArrowRight, FileSpreadsheet, FileText, Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { financeAPI } from '@/services/api';
import { cropsList, seasonsList } from '@/utils/mockData';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';

const EXPENSE_CATEGORIES = [
  'Seeds', 'Fertilizer', 'Pesticide', 'Labour',
  'Machinery', 'Irrigation', 'Transport', 'Other',
];

const INCOME_CATEGORIES = [
  'Crop Sale', 'Government Subsidy', 'By-Product Sale', 'Other Income',
];

const CHART_COLORS = [
  '#16a34a', '#0284c7', '#f59e0b', '#ef4444',
  '#8b5cf6', '#06b6d4', '#ec4899', '#64748b',
];

const EMPTY_FORM = {
  type: 'expense',
  category: 'Seeds',
  title: '',
  amount: '',
  crop: 'Wheat',
  season: 'Kharif',
  date: new Date().toISOString().slice(0, 10),
  notes: '',
};

export default function AgroFinance() {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const showToast = useToast();
  const isAdmin = can('AGRO_FINANCE_ADMIN');
  const [adminOverview, setAdminOverview] = useState(null);

  const [entries, setEntries] = useState([]);
  const [crops, setCrops] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [typeFilter, setTypeFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [cropFilter, setCropFilter] = useState('All');
  const [seasonFilter, setSeasonFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const res = await financeAPI.adminOverview({ page, limit: 20 });
        setAdminOverview(res.data);
        setEntries(res.data.items || []);
        setTotalPages(res.data.totalPages || 1);
      } else {
        const [entriesRes, summaryRes] = await Promise.all([
          financeAPI.listEntries({
            type: typeFilter !== 'All' ? typeFilter : undefined,
            category: categoryFilter !== 'All' ? categoryFilter : undefined,
            crop: cropFilter !== 'All' ? cropFilter : undefined,
            season: seasonFilter !== 'All' ? seasonFilter : undefined,
            search: search.trim() || undefined,
            page,
            limit: 15,
          }),
          financeAPI.summary({
            crop: cropFilter !== 'All' ? cropFilter : undefined,
            season: seasonFilter !== 'All' ? seasonFilter : undefined,
          }),
        ]);
        setEntries(entriesRes.data.items || []);
        setCrops(entriesRes.data.crops || []);
        setTotalPages(entriesRes.data.totalPages || 1);
        setSummary(summaryRes.data);
      }
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to load AgroFinance records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, typeFilter, categoryFilter, cropFilter, seasonFilter, search, page, showToast]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openCreate = (defaultType = 'expense') => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      type: defaultType,
      category: defaultType === 'income' ? 'Crop Sale' : 'Seeds',
    });
    setFormOpen(true);
  };

  const openEdit = (entry) => {
    setEditingId(entry.id);
    setForm({
      type: entry.type,
      category: entry.category,
      title: entry.title,
      amount: String(entry.amount),
      crop: entry.crop,
      season: entry.season,
      date: entry.date,
      notes: entry.notes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const amountNum = Number(form.amount);
    if (!amountNum || amountNum <= 0) {
      showToast('Please enter a valid positive amount.', 'warning');
      return;
    }
    setSaving(true);
    const payload = { ...form, amount: amountNum };
    try {
      if (editingId) {
        await financeAPI.updateEntry(editingId, payload);
        showToast('Financial record updated.', 'success');
      } else {
        await financeAPI.createEntry(payload);
        showToast('Financial record added.', 'success');
      }
      setFormOpen(false);
      fetchAll();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not save entry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (isAdmin) {
        await financeAPI.adminDeleteEntry(deleteTarget.id);
      } else {
        await financeAPI.deleteEntry(deleteTarget.id);
      }
      showToast('Record deleted.', 'success');
      setDeleteTarget(null);
      fetchAll();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Delete failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const res = await financeAPI.exportReport({
        format,
        crop: cropFilter !== 'All' ? cropFilter : undefined,
        season: seasonFilter !== 'All' ? seasonFilter : undefined,
      });
      const blob = new Blob([res.data], {
        type: format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8;',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AgroFinance_Report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Downloaded ${format.toUpperCase()} report.`, 'success');
    } catch {
      showToast('Failed to export report.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const sendToProfitPrediction = (cropRow) => {
    const params = new URLSearchParams({
      crop: cropRow.crop,
      fertilizer: String(cropRow.fertilizerCost || 0),
      labor: String(cropRow.laborCost || 0),
      irrigation: String(cropRow.irrigationCost || 0),
      other: String(cropRow.otherCosts || 0),
    });
    navigate(`/profit-prediction?${params.toString()}`);
  };

  const totals = isAdmin
    ? {
        income: adminOverview?.totals?.totalIncome || 0,
        expense: adminOverview?.totals?.totalExpense || 0,
        netProfit: (adminOverview?.totals?.totalIncome || 0) - (adminOverview?.totals?.totalExpense || 0),
        roiPercentage: adminOverview?.totals?.uniqueFarmers || 0,
        entryCount: adminOverview?.totals?.totalEntries || 0,
      }
    : (summary?.totals || { income: 0, expense: 0, netProfit: 0, roiPercentage: 0, entryCount: 0 });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400">
            <Wallet size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              AgroFinance — Farm Expense &amp; Income Manager
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Track crop-wise &amp; season-wise expenses, income, profit/loss, and compare with Profit Prediction.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleExport('csv')}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-surface text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-dark-bg"
          >
            <FileSpreadsheet size={15} /> CSV
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-surface text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-dark-bg"
          >
            <FileText size={15} /> PDF
          </button>
          <button
            onClick={() => openCreate('income')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <Plus size={15} /> Add Income
          </button>
          <button
            onClick={() => openCreate('expense')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold"
          >
            <Plus size={15} /> Add Expense
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Total Income</span>
            <TrendingUp size={16} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ₹{totals.income.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Total Expenses</span>
            <TrendingDown size={16} className="text-red-500" />
          </div>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400">
            ₹{totals.expense.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Net Profit / Loss</span>
            <IndianRupee size={16} className="text-primary-600" />
          </div>
          <p className={`text-2xl font-bold ${totals.netProfit >= 0 ? 'text-primary-600 dark:text-primary-400' : 'text-red-600'}`}>
            {totals.netProfit >= 0 ? '+' : '-'}₹{Math.abs(totals.netProfit).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>ROI &amp; Records</span>
            <Sparkles size={16} className="text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {totals.roiPercentage}%
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{totals.entryCount} transactions</p>
        </div>
      </div>

      {/* Charts */}
      {(summary?.expenseByCategory?.length > 0 || summary?.monthlyTrend?.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Expense Breakdown by Category
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary?.expenseByCategory || []}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {(summary?.expenseByCategory || []).map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Monthly Income vs. Expenses
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary?.monthlyTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="income" name="Income (₹)" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expense (₹)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Crop-wise Breakdown + Profit Prediction Integration */}
      {summary?.cropBreakdown?.length > 0 && (
        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-dark-border flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Crop-Wise Financial Summary &amp; Profit Prediction Link
            </h3>
            <button
              onClick={() => navigate('/profit-prediction')}
              className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1"
            >
              Open Profit Prediction <ArrowRight size={13} />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-dark-bg text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Crop</th>
                  <th className="px-4 py-3 text-right">Income</th>
                  <th className="px-4 py-3 text-right">Expense</th>
                  <th className="px-4 py-3 text-right">Net Profit/Loss</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                {summary.cropBreakdown.map((c) => (
                  <tr key={c.crop}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{c.crop}</td>
                    <td className="px-4 py-3 text-right text-emerald-600">₹{c.income.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3 text-right text-red-600">₹{c.expense.toLocaleString('en-IN')}</td>
                    <td className={`px-4 py-3 text-right font-bold ${c.profit >= 0 ? 'text-primary-600' : 'text-red-600'}`}>
                      ₹{c.profit.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => sendToProfitPrediction(c)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 text-xs font-semibold hover:bg-primary-100"
                      >
                        Predict Profit <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filters & Transactions Table */}
      <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search title, crop, notes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          >
            <option value="All">All Types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          >
            <option value="All">All Categories</option>
            {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <select
            value={cropFilter}
            onChange={(e) => { setCropFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          >
            <option value="All">All Crops</option>
            {crops.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={seasonFilter}
            onChange={(e) => { setSeasonFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          >
            <option value="All">All Seasons</option>
            {[...seasonsList, 'Annual'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="space-y-2 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-11 rounded-xl bg-slate-100 dark:bg-dark-bg" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon="Wallet"
            title="No financial records yet"
            description="Start logging your seed, fertilizer, labour, irrigation, machinery, and crop sale records to track farm profitability."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-dark-bg text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  {isAdmin && <th className="px-4 py-3">Farmer</th>}
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Crop / Season</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                {entries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-dark-bg/60">
                    <td className="px-4 py-3 text-xs text-slate-500">{item.date}</td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {item.farmerName || 'Farmer'} {item.farmerState ? `(${item.farmerState})` : ''}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{item.title}</div>
                      {item.notes && <div className="text-xs text-slate-400">{item.notes}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          item.type === 'income'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {item.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {item.crop} • {item.season}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold ${
                        item.type === 'income' ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {item.type === 'income' ? '+' : '-'}₹{item.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isAdmin && (
                        <button
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                          title="Edit"
                        >
                          <Edit3 size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 ml-1"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-end gap-2 text-xs">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-lg border border-slate-200 dark:border-dark-border disabled:opacity-40"
            >
              Prev
            </button>
            <span className="py-1">Page {page} / {totalPages}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded-lg border border-slate-200 dark:border-dark-border disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Recent Profit Prediction Comparison */}
      {summary?.profitPredictions?.length > 0 && (
        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
            Recent Profit Predictions (For Actual vs. Projected Comparison)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {summary.profitPredictions.map((p) => (
              <div key={p.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">{p.crop}</div>
                <div className="text-slate-500">Projected Revenue: ₹{Number(p.predictedRevenue).toLocaleString('en-IN')}</div>
                <div className="text-slate-500">Projected Cost: ₹{Number(p.predictedCost).toLocaleString('en-IN')}</div>
                <div className="font-semibold text-primary-600">
                  Projected Profit: ₹{Number(p.predictedProfit).toLocaleString('en-IN')} ({p.roiPercentage}% ROI)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Financial Record' : 'Add Financial Record'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Type</label>
              <select
                value={form.type}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setForm({
                    ...form,
                    type: nextType,
                    category: nextType === 'income' ? 'Crop Sale' : 'Seeds',
                  });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                {(form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Title / Description *</label>
            <input
              required
              minLength={2}
              placeholder="e.g., DAP Fertilizer 4 Bags"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (INR) *</label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                required
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Crop *</label>
              <input
                required
                list="agrofinance-crops"
                value={form.crop}
                onChange={(e) => setForm({ ...form, crop: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
              <datalist id="agrofinance-crops">
                {cropsList.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Season</label>
              <select
                value={form.season}
                onChange={(e) => setForm({ ...form, season: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                {[...seasonsList, 'Annual'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Notes (Optional)</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-dark-border text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Financial Record"
        size="sm"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Delete <strong>{deleteTarget?.title}</strong> (₹{deleteTarget?.amount})?
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-dark-border text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
