import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Edit3, Eye, FileText, Loader2, Send, Trash2, CheckSquare, Square, X } from 'lucide-react';
import { reportsAPI } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';
import { usePermissions } from '@/hooks/usePermissions';

export default function Reports() {
  const { t, lang } = useLanguage();
  const { isAdmin } = usePermissions();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  // Bulk select state
  const [selected, setSelected] = useState(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulk, setConfirmBulk] = useState(false);

  const allSelected = reports.length > 0 && selected.size === reports.length;
  const someSelected = selected.size > 0;

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(reports.map((r) => r.id)));
    }
  };

  const clearSelection = () => {
    setSelected(new Set());
    setConfirmBulk(false);
  };

  // Data loading
  const loadReports = async () => {
    try {
      const response = await reportsAPI.history();
      setReports(response.data);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.detail || t('unableToLoad') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    loadReports();
  }, []);

  // Actions

  const openPdf = async (report, action) => {
    setBusy(`${action}-${report.id}`);
    setMessage(null);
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
        link.download = `${report.id}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.detail || `Unable to ${action} report.` });
    } finally {
      setBusy(null);
    }
  };

  const sendReport = async (report) => {
    setBusy(`send-${report.id}`);
    setMessage(null);
    try {
      const response = await reportsAPI.send(report.id);
      setMessage({ type: 'success', text: `${t('reportSent')} ${response.data.email}.` });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.detail || 'Unable to send report.' });
    } finally {
      setBusy(null);
    }
  };

  const updateReport = async (report) => {
    const title = window.prompt(t('rename'), report.title);
    if (!title || title === report.title) return;
    setBusy(`update-${report.id}`);
    try {
      await reportsAPI.update(report.id, { title });
      await loadReports();
      setMessage({ type: 'success', text: t('reportUpdated') });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.detail || t('unableToDelete') });
    } finally {
      setBusy(null);
    }
  };

  // Single delete
  const deleteReport = async (report) => {
    setBusy(`delete-${report.id}`);
    setConfirmDelete(null);
    try {
      await reportsAPI.remove(report.id);
      setReports((current) => current.filter((item) => item.id !== report.id));
      setSelected((prev) => { const next = new Set(prev); next.delete(report.id); return next; });
      setMessage({ type: 'success', text: t('reportDeleted') });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.detail || t('unableToDelete') });
    } finally {
      setBusy(null);
    }
  };

  // Bulk delete
  const bulkDelete = async () => {
    setBulkBusy(true);
    setConfirmBulk(false);
    const ids = [...selected];
    try {
      await reportsAPI.bulkDelete(ids);
      setReports((current) => current.filter((r) => !ids.includes(r.id)));
      setSelected(new Set());
      setMessage({ type: 'success', text: `${ids.length} ${t('deletedSuccess')}` });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.detail || t('unableToDeleteSelected') });
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-6xl mx-auto space-y-6">
      {/* Admin Mode Banner */}
      {isAdmin && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="text-2xl shrink-0">🛡️</span>
            <div>
              <h3 className="text-sm font-bold text-red-900 dark:text-red-300">
                Administrator Reports Oversight Mode
              </h3>
              <p className="text-xs text-red-700 dark:text-red-400">
                You have global access to manage, preview, download, and delete reports generated across all registered farmers.
              </p>
            </div>
          </div>
          <span className="text-xs font-extrabold px-3 py-1 bg-red-600 text-white rounded-full shrink-0 self-start sm:self-auto">
            ALL USERS
          </span>
        </div>
      )}

      {/* Page header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="page-header">{isAdmin ? 'All Platform Reports' : t('reportsTitle')}</h1>
          <p className="page-subtitle">{isAdmin ? 'Manage generated agronomy, disease, and soil reports platform-wide.' : t('reportsSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl text-sm text-primary-700 dark:text-primary-300">
          <FileText size={15} />
          <span>{reports.length} {t('reportsTitle')}</span>
        </div>
      </div>

      {/* Status message */}
      {message && (
        <div className={`rounded-lg px-4 py-3 text-sm flex justify-between items-center ${message.type === 'error' ? 'bg-red-50 text-red-700 dark:bg-red-900/20' : 'bg-green-50 text-green-700 dark:bg-green-900/20'}`}>
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)}><X size={14} /></button>
        </div>
      )}

      {/* Bulk action toolbar — slides in when something is selected */}
      <AnimatePresence>
        {someSelected && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center justify-between bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <button onClick={toggleSelectAll} className="flex items-center gap-2 text-sm font-medium text-primary-700 dark:text-primary-300 hover:underline">
                {allSelected
                  ? <CheckSquare size={18} className="text-primary-600" />
                  : <Square size={18} className="text-primary-400" />}
                {allSelected ? t('deselectAll') : t('selectAll')}
              </button>
              <span className="text-sm text-primary-600 dark:text-primary-400 font-semibold">
                {selected.size} {t('selectedCount')}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={clearSelection} className="text-sm text-surface-500 hover:text-surface-700 px-3 py-1.5 rounded-lg border border-surface-200 dark:border-dark-border">
                {t('cancelSelection')}
              </button>

              {confirmBulk ? (
                <div className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-3 py-1.5 rounded-lg">
                  <span className="text-sm text-red-600 font-medium">{selected.size} {t('confirmDeleteSelected')}</span>
                  <button
                    onClick={bulkDelete}
                    disabled={bulkBusy}
                    className="text-sm font-bold text-white bg-red-500 hover:bg-red-600 px-3 py-1 rounded-lg disabled:opacity-50 flex items-center gap-1"
                  >
                    {bulkBusy ? <Loader2 size={14} className="animate-spin" /> : null}
                    {t('confirmYes')}
                  </button>
                  <button onClick={() => setConfirmBulk(false)} className="text-sm text-surface-500 hover:text-surface-700 px-2 py-1 rounded-lg border border-surface-200">
                    {t('confirmNo')}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmBulk(true)}
                  className="flex items-center gap-2 text-sm font-semibold text-white bg-red-500 hover:bg-red-600 px-4 py-1.5 rounded-lg transition-colors"
                >
                  <Trash2 size={15} />
                  {t('deleteSelected')} {selected.size}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Report grid */}
      {loading ? (
        <div className="card p-10 text-center text-surface-500">{t('loadingReports')}</div>
      ) : reports.length === 0 ? (
        /* ── Rich empty state ── */
        <div className="space-y-6">
          <div className="card p-8 text-center">
            <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-primary-600 dark:text-primary-400" />
            </div>
            <h2 className="text-xl font-bold text-surface-900 dark:text-white mb-2">
              {lang === 'Hindi' ? 'अभी कोई रिपोर्ट नहीं' : 'No Reports Yet'}
            </h2>
            <p className="text-surface-500 dark:text-surface-400 text-sm max-w-md mx-auto">
              {lang === 'Hindi'
                ? 'रिपोर्ट तब बनती है जब आप नीचे दी गई सुविधाओं का उपयोग करते हैं। कोई भी एक काम करें और रिपोर्ट अपने आप यहाँ आ जाएगी।'
                : 'Reports are automatically created when you run a prediction. Use any feature below and your report will appear here instantly.'}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: '🌾', label: lang === 'Hindi' ? 'फसल सुझाव' : 'Crop Prediction',    path: '/crop-prediction',    color: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300' },
              { icon: '🌿', label: lang === 'Hindi' ? 'रोग पहचान' : 'Disease Detection',   path: '/disease-detection',  color: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300' },
              { icon: '💧', label: lang === 'Hindi' ? 'सिंचाई' : 'Irrigation',              path: '/irrigation',          color: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300' },
              { icon: '🪱', label: lang === 'Hindi' ? 'मिट्टी जाँच' : 'Soil Analysis',     path: '/soil-analysis',      color: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300' },
            ].map(({ icon, label, path, color }) => (
              <a
                key={path}
                href={path}
                className={`flex flex-col items-center justify-center gap-3 p-5 rounded-xl border-2 cursor-pointer hover:scale-105 transition-transform ${color}`}
              >
                <span className="text-3xl">{icon}</span>
                <span className="text-sm font-semibold text-center">{label}</span>
              </a>
            ))}
          </div>
        </div>
      ) : (
        <>
          {!someSelected && (
            <div className="flex items-center gap-2">
              <button onClick={toggleSelectAll} className="flex items-center gap-1.5 text-xs text-surface-500 hover:text-primary-600 transition-colors">
                <Square size={14} /> {t('selectForBulk')}
              </button>
            </div>
          )}

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reports.map((report) => {
              const isSelected = selected.has(report.id);
              return (
                <div
                  key={report.id}
                  className={`card p-6 flex flex-col relative transition-all ${isSelected ? 'ring-2 ring-primary-500 dark:ring-primary-400' : ''}`}
                >
                  {/* Checkbox top-left */}
                  <button
                    onClick={() => toggleSelect(report.id)}
                    className="absolute top-4 left-4 text-surface-400 hover:text-primary-600 transition-colors z-10"
                    title={t('delete')}
                  >
                    {isSelected
                      ? <CheckSquare size={18} className="text-primary-600 dark:text-primary-400" />
                      : <Square size={18} />}
                  </button>

                  <div className="flex justify-between items-start mb-4 pl-7">
                    <div className="p-3 bg-primary-50 dark:bg-primary-900/20 text-primary-600 rounded-lg">
                      <FileText className="w-6 h-6" />
                    </div>
                    <span className="px-3 py-1 bg-surface-100 dark:bg-dark-surface text-surface-600 dark:text-surface-300 text-xs font-medium rounded-full">
                      {report.type}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-surface-900 dark:text-white mb-2 line-clamp-1">{report.title}</h3>
                  <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">{report.date}</p>
                  <p className="text-xs text-surface-500 mb-4">Inputs: {Object.keys(report.inputData || {}).length} · Outputs: {Object.keys(report.outputData || {}).length}</p>

                  <div className="mt-auto flex space-x-3 pt-4 border-t border-surface-100 dark:border-dark-border">
                    <button onClick={() => openPdf(report, 'download')} disabled={!!busy} className="flex-1 flex items-center justify-center space-x-2 py-2 text-sm font-medium text-primary-600 bg-primary-50 dark:bg-primary-900/10 dark:text-primary-400 rounded-lg hover:bg-primary-100 transition-colors disabled:opacity-50">
                      {busy === `download-${report.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      <span>{t('download')}</span>
                    </button>
                    <button onClick={() => openPdf(report, 'view')} disabled={!!busy} className="flex-1 flex items-center justify-center space-x-2 py-2 text-sm font-medium text-surface-700 bg-surface-100 dark:bg-dark-surface dark:text-surface-300 rounded-lg hover:bg-surface-200 transition-colors disabled:opacity-50">
                      {busy === `view-${report.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                      <span>{t('view')}</span>
                    </button>
                  </div>

                  <button onClick={() => sendReport(report)} disabled={!!busy} className="mt-3 w-full flex items-center justify-center space-x-2 py-2 text-sm font-medium text-surface-700 dark:text-surface-200 border border-surface-200 dark:border-dark-border rounded-lg hover:bg-surface-50 transition-colors disabled:opacity-50">
                    {busy === `send-${report.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>{t('sendToEmail')}</span>
                  </button>

                  {/* Rename + single inline delete */}
                  <div className="mt-3 flex justify-end gap-2 items-center">
                    <button onClick={() => updateReport(report)} disabled={!!busy} className="p-2 text-surface-500 hover:text-primary-600 rounded-lg" title={t('rename')}>
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {confirmDelete === report.id ? (
                      <div className="flex items-center gap-2 bg-red-50 dark:bg-red-900/20 px-3 py-1.5 rounded-lg">
                        <span className="text-xs text-red-600 font-medium">{t('confirmDeleteOne')}</span>
                        <button
                          onClick={() => deleteReport(report)}
                          disabled={busy === `delete-${report.id}`}
                          className="text-xs font-bold text-white bg-red-500 hover:bg-red-600 px-2 py-0.5 rounded"
                        >
                          {busy === `delete-${report.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : t('confirmYes')}
                        </button>
                        <button onClick={() => setConfirmDelete(null)} className="text-xs text-surface-500 hover:text-surface-700 px-2 py-0.5 rounded border border-surface-200">
                          {t('confirmNo')}
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDelete(report.id)} className="p-2 text-surface-500 hover:text-red-600 rounded-lg" title={t('delete')}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </motion.div>
  );
}
