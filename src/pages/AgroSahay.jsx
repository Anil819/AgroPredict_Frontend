import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Landmark, Search, Bookmark, BookmarkCheck, ExternalLink, CheckCircle2,
  AlertTriangle, Bell, ShieldCheck, Plus, Edit3, Trash2, Filter,
  FileText, ClipboardList, MapPin, Sparkles, RefreshCw, ChevronLeft, ChevronRight
} from 'lucide-react';
import { schemesAPI } from '@/services/api';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';

const EMPTY_FORM = {
  title: '',
  shortName: '',
  ministry: '',
  level: 'Central',
  applicableStates: ['All India'],
  applicableDistricts: ['All Districts'],
  category: 'Income Support',
  description: '',
  benefits: '',
  subsidyDetails: '',
  eligibilitySummary: '',
  requiredDocumentsText: '',
  applicationProcedureText: '',
  officialUrl: 'https://',
  status: 'Ongoing',
  deadline: '',
  verificationStatus: 'State-Specific — Verify Locally',
  lastVerifiedDate: new Date().toISOString().slice(0, 10),
  sourceName: '',
  disclaimer: '',
};

const SCHEME_CATEGORIES = [
  'Income Support',
  'Crop Insurance',
  'Credit & Finance',
  'Soil & Inputs',
  'Market Access',
  'Farm Mechanization',
  'Solar & Irrigation',
  'Organic Farming',
  'Horticulture & Post-Harvest',
  'State Welfare',
];

function VerificationBadge({ status }) {
  if (status === 'Verified Official') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 size={12} /> Verified Official
      </span>
    );
  }
  if (status === 'State-Specific — Verify Locally') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        <AlertTriangle size={12} /> Verify Locally
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
      <AlertTriangle size={12} /> Unverified
    </span>
  );
}

export default function AgroSahay() {
  const { can } = usePermissions();
  const showToast = useToast();
  const isAdmin = can('AGRO_SAHAY_ADMIN');

  // Pan-India locations
  const [locations, setLocations] = useState([]);
  const [locationCounts, setLocationCounts] = useState({ states: 28, uts: 8 });

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState('All India');
  const [selectedDistrict, setSelectedDistrict] = useState('All Districts');
  const [levelFilter, setLevelFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Schemes Data
  const [schemes, setSchemes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [bookmarkedCount, setBookmarkedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [detailScheme, setDetailScheme] = useState(null);
  const [eligibilityScheme, setEligibilityScheme] = useState(null);
  const [eligibilityForm, setEligibilityForm] = useState({
    state: 'Maharashtra',
    district: '',
    farmerCategory: 'Small & Marginal',
    landHoldingAcres: '2.5',
    hasAadhaar: true,
    hasBankAccount: true,
    hasLandRecord: true,
    isInstitutionalTaxpayer: false,
  });
  const [eligibilityResult, setEligibilityResult] = useState(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  const [reminderScheme, setReminderScheme] = useState(null);
  const [reminderForm, setReminderForm] = useState({ remindDate: '', note: '' });
  const [savingReminder, setSavingReminder] = useState(false);

  // Admin Create / Edit / Delete
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [schemeForm, setSchemeForm] = useState(EMPTY_FORM);
  const [savingScheme, setSavingScheme] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    schemesAPI.locations()
      .then((res) => {
        setLocations(res.data.locations || []);
        setLocationCounts({
          states: res.data.totalStates ?? 28,
          uts: res.data.totalUnionTerritories ?? 8,
        });
      })
      .catch(() => {});
  }, []);

  const availableDistricts = useMemo(() => {
    if (!selectedState || selectedState === 'All India') return [];
    const found = locations.find((l) => l.name === selectedState);
    return found?.districts || [];
  }, [locations, selectedState]);

  const eligibilityDistricts = useMemo(() => {
    const found = locations.find((l) => l.name === eligibilityForm.state);
    return found?.districts || [];
  }, [locations, eligibilityForm.state]);

  const fetchSchemes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await schemesAPI.list({
        search: search.trim() || undefined,
        level: levelFilter !== 'All' ? levelFilter : undefined,
        state: selectedState !== 'All India' ? selectedState : undefined,
        district: selectedDistrict !== 'All Districts' ? selectedDistrict : undefined,
        category: categoryFilter !== 'All' ? categoryFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        bookmarked_only: bookmarkedOnly || undefined,
        page,
        limit: 9,
      });
      setSchemes(res.data.items || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.totalPages || 1);
      setCategories(res.data.categories || []);
      setBookmarkedCount(res.data.bookmarkedCount || 0);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load government schemes.');
    } finally {
      setLoading(false);
    }
  }, [search, levelFilter, selectedState, selectedDistrict, categoryFilter, statusFilter, bookmarkedOnly, page]);

  useEffect(() => {
    fetchSchemes();
  }, [fetchSchemes]);

  const handleStateChange = (val) => {
    setSelectedState(val);
    setSelectedDistrict('All Districts');
    setPage(1);
  };

  const handleToggleBookmark = async (scheme) => {
    try {
      const res = await schemesAPI.toggleBookmark(scheme.id);
      const isBookmarked = res.data.bookmarked;
      setSchemes((prev) =>
        prev.map((item) => (item.id === scheme.id ? { ...item, isBookmarked } : item))
      );
      setBookmarkedCount((prev) => (isBookmarked ? prev + 1 : Math.max(0, prev - 1)));
      if (detailScheme?.id === scheme.id) {
        setDetailScheme((prev) => (prev ? { ...prev, isBookmarked } : prev));
      }
      showToast(res.data.message, 'success');
    } catch {
      showToast('Could not update bookmark.', 'error');
    }
  };

  const openEligibilityModal = (scheme) => {
    setEligibilityScheme(scheme);
    setEligibilityResult(null);
    const defaultState = selectedState !== 'All India' ? selectedState : (locations[0]?.name || 'Andhra Pradesh');
    setEligibilityForm((prev) => ({ ...prev, state: defaultState, district: '' }));
  };

  const handleCheckEligibility = async (e) => {
    e.preventDefault();
    if (!eligibilityScheme) return;
    setCheckingEligibility(true);
    try {
      const res = await schemesAPI.checkEligibility(eligibilityScheme.id, {
        ...eligibilityForm,
        landHoldingAcres: Number(eligibilityForm.landHoldingAcres) || 0,
      });
      setEligibilityResult(res.data);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Eligibility check failed.', 'error');
    } finally {
      setCheckingEligibility(false);
    }
  };

  const handleSaveReminder = async (e) => {
    e.preventDefault();
    if (!reminderScheme) return;
    setSavingReminder(true);
    try {
      const res = await schemesAPI.remind(reminderScheme.id, reminderForm);
      showToast(res.data.message || 'Deadline reminder saved to notifications.', 'success');
      setReminderScheme(null);
      setReminderForm({ remindDate: '', note: '' });
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not save reminder.', 'error');
    } finally {
      setSavingReminder(false);
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setSchemeForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (scheme) => {
    setEditingId(scheme.id);
    setSchemeForm({
      title: scheme.title || '',
      shortName: scheme.shortName || '',
      ministry: scheme.ministry || '',
      level: scheme.level || 'Central',
      applicableStates: scheme.applicableStates?.length ? scheme.applicableStates : ['All India'],
      applicableDistricts: scheme.applicableDistricts?.length ? scheme.applicableDistricts : ['All Districts'],
      category: scheme.category || 'Income Support',
      description: scheme.description || '',
      benefits: scheme.benefits || '',
      subsidyDetails: scheme.subsidyDetails || '',
      eligibilitySummary: scheme.eligibilitySummary || '',
      requiredDocumentsText: (scheme.requiredDocuments || []).join('\n'),
      applicationProcedureText: (scheme.applicationProcedure || []).join('\n'),
      officialUrl: scheme.officialUrl || 'https://',
      status: scheme.status || 'Ongoing',
      deadline: scheme.deadline || '',
      verificationStatus: scheme.verificationStatus || 'State-Specific — Verify Locally',
      lastVerifiedDate: scheme.lastVerifiedDate || new Date().toISOString().slice(0, 10),
      sourceName: scheme.sourceName || '',
      disclaimer: scheme.disclaimer || '',
    });
    setFormOpen(true);
  };

  const handleSaveScheme = async (e) => {
    e.preventDefault();
    if (!schemeForm.officialUrl.startsWith('http')) {
      showToast('Please enter a valid official government URL (starting with http/https).', 'warning');
      return;
    }
    setSavingScheme(true);
    const payload = {
      title: schemeForm.title.trim(),
      shortName: schemeForm.shortName.trim(),
      ministry: schemeForm.ministry.trim(),
      level: schemeForm.level,
      applicableStates: schemeForm.applicableStates,
      applicableDistricts: schemeForm.applicableDistricts,
      category: schemeForm.category,
      description: schemeForm.description.trim(),
      benefits: schemeForm.benefits.trim(),
      subsidyDetails: schemeForm.subsidyDetails.trim(),
      eligibilitySummary: schemeForm.eligibilitySummary.trim(),
      requiredDocuments: schemeForm.requiredDocumentsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      applicationProcedure: schemeForm.applicationProcedureText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      officialUrl: schemeForm.officialUrl.trim(),
      status: schemeForm.status,
      deadline: schemeForm.deadline.trim() || null,
      verificationStatus: schemeForm.verificationStatus,
      lastVerifiedDate: schemeForm.lastVerifiedDate,
      sourceName: schemeForm.sourceName.trim() || 'Official Government Portal',
      disclaimer: schemeForm.disclaimer.trim() || null,
    };

    try {
      if (editingId) {
        await schemesAPI.update(editingId, payload);
        showToast('Scheme updated successfully.', 'success');
      } else {
        await schemesAPI.create(payload);
        showToast('New scheme added successfully.', 'success');
      }
      setFormOpen(false);
      fetchSchemes();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to save scheme.', 'error');
    } finally {
      setSavingScheme(false);
    }
  };

  const handleDeleteScheme = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await schemesAPI.remove(deleteTarget.id);
      showToast('Scheme deleted.', 'success');
      setDeleteTarget(null);
      fetchSchemes();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to delete scheme.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400">
              <Landmark size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                AgroSahay — Government Agriculture Schemes
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pan-India coverage across {locationCounts.states} States &amp; {locationCounts.uts} Union Territories with verified official portals.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setBookmarkedOnly((v) => !v);
              setPage(1);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
              bookmarkedOnly
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white dark:bg-dark-surface text-slate-700 dark:text-slate-200 border-slate-200 dark:border-dark-border hover:bg-slate-50 dark:hover:bg-dark-bg'
            }`}
          >
            <BookmarkCheck size={16} />
            Saved ({bookmarkedCount})
          </button>

          {isAdmin && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white shadow-sm transition-colors"
            >
              <Plus size={16} /> Add Scheme
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search schemes (PM-KISAN, insurance, solar pump, subsidy...)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* State / UT */}
          <select
            value={selectedState}
            onChange={(e) => handleStateChange(e.target.value)}
            aria-label="Select State or Union Territory"
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="All India">All India (28 States &amp; 8 UTs)</option>
            {locations.map((loc) => (
              <option key={loc.name} value={loc.name}>
                {loc.name} ({loc.type === 'Union Territory' ? 'UT' : 'State'})
              </option>
            ))}
          </select>

          {/* District */}
          <select
            value={selectedDistrict}
            onChange={(e) => {
              setSelectedDistrict(e.target.value);
              setPage(1);
            }}
            disabled={availableDistricts.length === 0}
            aria-label="Select District"
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="All Districts">
              {availableDistricts.length === 0 ? 'Select State first' : 'All Districts'}
            </option>
            {availableDistricts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          {/* Level */}
          <select
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Scheme Level"
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="All">All Levels (Central &amp; State)</option>
            <option value="Central">Central Government</option>
            <option value="State">State Government</option>
            <option value="Union Territory">Union Territory</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Filter size={13} /> Category:
            </span>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Statuses</option>
              <option value="Ongoing">Ongoing</option>
              <option value="Active">Active</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{schemes.length}</span> of{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">{total}</span> schemes
          </p>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-red-700 dark:text-red-300 text-sm">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchSchemes}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700"
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 rounded-2xl bg-white dark:bg-dark-surface border border-slate-100 dark:border-dark-border p-5 animate-pulse space-y-4"
            >
              <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-6 w-3/4 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-16 w-full bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="h-9 w-full bg-slate-200 dark:bg-slate-700 rounded-xl" />
            </div>
          ))}
        </div>
      ) : schemes.length === 0 ? (
        <EmptyState
          icon="Landmark"
          title="No matching schemes found"
          description="Try clearing your search or selecting 'All India' to view all available Central and State schemes."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {schemes.map((scheme, idx) => (
            <motion.div
              key={scheme.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                      {scheme.level}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {scheme.category}
                    </span>
                  </div>
                  <button
                    onClick={() => handleToggleBookmark(scheme)}
                    title={scheme.isBookmarked ? 'Remove bookmark' : 'Save scheme'}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors"
                  >
                    {scheme.isBookmarked ? (
                      <BookmarkCheck size={18} className="text-primary-600 dark:text-primary-400" />
                    ) : (
                      <Bookmark size={18} />
                    )}
                  </button>
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug mb-1">
                  {scheme.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  {scheme.ministry}
                </p>

                <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 mb-3">
                  {scheme.benefits}
                </p>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <VerificationBadge status={scheme.verificationStatus} />
                  <span className="text-[11px] text-slate-400">
                    Verified: {scheme.lastVerifiedDate || 'N/A'}
                  </span>
                </div>

                {scheme.disclaimer && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1.5 rounded-lg mb-3">
                    {scheme.disclaimer}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-dark-border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => setDetailScheme(scheme)}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                  >
                    View Details
                  </button>
                  <button
                    onClick={() => openEligibilityModal(scheme)}
                    className="flex-1 py-2 px-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-xs font-semibold text-white transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <Sparkles size={13} /> Eligibility
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <a
                    href={scheme.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline font-medium"
                  >
                    Official Portal <ExternalLink size={12} />
                  </a>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setReminderScheme(scheme)}
                      title="Set deadline reminder"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg"
                    >
                      <Bell size={13} /> Remind
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          onClick={() => openEditModal(scheme)}
                          title="Edit scheme"
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(scheme)}
                          title="Delete scheme"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-2 rounded-xl border border-slate-200 dark:border-dark-border disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-dark-surface"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-2 rounded-xl border border-slate-200 dark:border-dark-border disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-dark-surface"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* Scheme Details Modal */}
      <Modal
        isOpen={Boolean(detailScheme)}
        onClose={() => setDetailScheme(null)}
        title={detailScheme?.title || 'Scheme Details'}
        size="lg"
      >
        {detailScheme && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <VerificationBadge status={detailScheme.verificationStatus} />
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-300">
                Status: {detailScheme.status}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300">
                <MapPin size={11} className="inline mr-1" />
                {detailScheme.applicableStates?.join(', ')}
              </span>
            </div>

            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {detailScheme.description}
            </p>

            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
              <h4 className="font-semibold text-emerald-900 dark:text-emerald-200 mb-1">
                Benefits &amp; Subsidy
              </h4>
              <p className="text-emerald-800 dark:text-emerald-300">{detailScheme.benefits}</p>
              {detailScheme.subsidyDetails && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1.5">
                  {detailScheme.subsidyDetails}
                </p>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
                <ShieldCheck size={16} className="text-primary-600" /> Eligibility
              </h4>
              <p className="text-slate-600 dark:text-slate-300">{detailScheme.eligibilitySummary}</p>
            </div>

            {detailScheme.requiredDocuments?.length > 0 && (
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                  <FileText size={16} className="text-primary-600" /> Required Documents
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                  {detailScheme.requiredDocuments.map((doc, i) => (
                    <li key={i}>{doc}</li>
                  ))}
                </ul>
              </div>
            )}

            {detailScheme.applicationProcedure?.length > 0 && (
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                  <ClipboardList size={16} className="text-primary-600" /> How to Apply
                </h4>
                <ol className="list-decimal pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                  {detailScheme.applicationProcedure.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-dark-bg text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <p><strong>Deadline / Window:</strong> {detailScheme.deadline || 'Check official portal'}</p>
              <p><strong>Source:</strong> {detailScheme.sourceName || 'Official Government Portal'}</p>
              <p><strong>Last Verified:</strong> {detailScheme.lastVerifiedDate}</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-dark-border">
              <button
                onClick={() => openEligibilityModal(detailScheme)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs"
              >
                Check Eligibility
              </button>
              <a
                href={detailScheme.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-xs"
              >
                Apply on Official Portal <ExternalLink size={14} />
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Eligibility Checker Modal */}
      <Modal
        isOpen={Boolean(eligibilityScheme)}
        onClose={() => setEligibilityScheme(null)}
        title={`Eligibility Checker — ${eligibilityScheme?.shortName || eligibilityScheme?.title || ''}`}
        size="md"
      >
        <form onSubmit={handleCheckEligibility} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                State / Union Territory
              </label>
              <select
                value={eligibilityForm.state}
                onChange={(e) => setEligibilityForm({ ...eligibilityForm, state: e.target.value, district: '' })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-white"
              >
                {locations.map((loc) => (
                  <option key={loc.name} value={loc.name}>{loc.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                District
              </label>
              <select
                value={eligibilityForm.district}
                onChange={(e) => setEligibilityForm({ ...eligibilityForm, district: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-white"
              >
                <option value="">Any District</option>
                {eligibilityDistricts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Farmer Category
              </label>
              <select
                value={eligibilityForm.farmerCategory}
                onChange={(e) => setEligibilityForm({ ...eligibilityForm, farmerCategory: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-white"
              >
                <option value="Small & Marginal">Small &amp; Marginal</option>
                <option value="Medium">Medium</option>
                <option value="Large">Large</option>
                <option value="Tenant / Sharecropper">Tenant / Sharecropper</option>
                <option value="FPO / Cooperative">FPO / Cooperative</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Landholding (Acres)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={eligibilityForm.landHoldingAcres}
                onChange={(e) => setEligibilityForm({ ...eligibilityForm, landHoldingAcres: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              ['hasAadhaar', 'Have Aadhaar Card'],
              ['hasBankAccount', 'Have Bank Account'],
              ['hasLandRecord', 'Have Land Record (RoR)'],
              ['isInstitutionalTaxpayer', 'Income Tax Payer / Institutional'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-dark-bg cursor-pointer">
                <input
                  type="checkbox"
                  checked={eligibilityForm[key]}
                  onChange={(e) => setEligibilityForm({ ...eligibilityForm, [key]: e.target.checked })}
                  className="rounded text-primary-600"
                />
                <span className="text-slate-700 dark:text-slate-300">{label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={checkingEligibility}
            className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold disabled:opacity-60"
          >
            {checkingEligibility ? 'Checking...' : 'Evaluate Eligibility'}
          </button>

          {eligibilityResult && (
            <div
              className={`p-4 rounded-xl border ${
                eligibilityResult.eligible
                  ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
              }`}
            >
              <p className="font-bold text-slate-900 dark:text-white mb-1">
                Result: {eligibilityResult.confidence}
              </p>
              {eligibilityResult.matchedCriteria.length > 0 && (
                <ul className="text-xs text-emerald-700 dark:text-emerald-300 list-disc pl-4 space-y-0.5 mb-2">
                  {eligibilityResult.matchedCriteria.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              )}
              {eligibilityResult.unmetCriteria.length > 0 && (
                <ul className="text-xs text-red-700 dark:text-red-300 list-disc pl-4 space-y-0.5 mb-2">
                  {eligibilityResult.unmetCriteria.map((u, i) => <li key={i}>{u}</li>)}
                </ul>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {eligibilityResult.notes.join(' ')}
              </p>
            </div>
          )}
        </form>
      </Modal>

      {/* Deadline Reminder Modal */}
      <Modal
        isOpen={Boolean(reminderScheme)}
        onClose={() => setReminderScheme(null)}
        title="Set Scheme Deadline Reminder"
        size="sm"
      >
        <form onSubmit={handleSaveReminder} className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Save a notification reminder for <strong>{reminderScheme?.shortName || reminderScheme?.title}</strong>.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Target Date (Optional)
            </label>
            <input
              type="date"
              value={reminderForm.remindDate}
              onChange={(e) => setReminderForm({ ...reminderForm, remindDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Personal Note (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Visit CSC with Aadhaar & Khatauni"
              value={reminderForm.note}
              onChange={(e) => setReminderForm({ ...reminderForm, note: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingReminder}
            className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold disabled:opacity-60"
          >
            {savingReminder ? 'Saving...' : 'Save Reminder'}
          </button>
        </form>
      </Modal>

      {/* Admin Add / Edit Scheme Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Agriculture Scheme' : 'Add Agriculture Scheme'}
        size="lg"
      >
        <form onSubmit={handleSaveScheme} className="space-y-3 max-h-[75vh] overflow-y-auto pr-1 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Scheme Title *</label>
              <input
                required
                minLength={3}
                value={schemeForm.title}
                onChange={(e) => setSchemeForm({ ...schemeForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Short Name</label>
              <input
                value={schemeForm.shortName}
                onChange={(e) => setSchemeForm({ ...schemeForm, shortName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Ministry / Dept *</label>
              <input
                required
                value={schemeForm.ministry}
                onChange={(e) => setSchemeForm({ ...schemeForm, ministry: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Level</label>
              <select
                value={schemeForm.level}
                onChange={(e) => setSchemeForm({ ...schemeForm, level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                <option value="Central">Central</option>
                <option value="State">State</option>
                <option value="Union Territory">Union Territory</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={schemeForm.category}
                onChange={(e) => setSchemeForm({ ...schemeForm, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                {SCHEME_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Applicable State / UT</label>
              <select
                value={schemeForm.applicableStates[0] || 'All India'}
                onChange={(e) => setSchemeForm({ ...schemeForm, applicableStates: [e.target.value] })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                <option value="All India">All India</option>
                {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Official Portal URL *</label>
              <input
                required
                type="url"
                value={schemeForm.officialUrl}
                onChange={(e) => setSchemeForm({ ...schemeForm, officialUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description *</label>
            <textarea
              required
              minLength={10}
              rows={2}
              value={schemeForm.description}
              onChange={(e) => setSchemeForm({ ...schemeForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Benefits *</label>
            <textarea
              required
              minLength={5}
              rows={2}
              value={schemeForm.benefits}
              onChange={(e) => setSchemeForm({ ...schemeForm, benefits: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Eligibility Summary *</label>
            <textarea
              required
              minLength={5}
              rows={2}
              value={schemeForm.eligibilitySummary}
              onChange={(e) => setSchemeForm({ ...schemeForm, eligibilitySummary: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Required Documents (one per line)</label>
              <textarea
                rows={3}
                value={schemeForm.requiredDocumentsText}
                onChange={(e) => setSchemeForm({ ...schemeForm, requiredDocumentsText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Application Steps (one per line)</label>
              <textarea
                rows={3}
                value={schemeForm.applicationProcedureText}
                onChange={(e) => setSchemeForm({ ...schemeForm, applicationProcedureText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={schemeForm.status}
                onChange={(e) => setSchemeForm({ ...schemeForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                <option value="Ongoing">Ongoing</option>
                <option value="Active">Active</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Verification Status</label>
              <select
                value={schemeForm.verificationStatus}
                onChange={(e) => setSchemeForm({ ...schemeForm, verificationStatus: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              >
                <option value="Verified Official">Verified Official</option>
                <option value="State-Specific — Verify Locally">State-Specific — Verify Locally</option>
                <option value="Unverified / Pending Review">Unverified / Pending Review</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Last Verified Date</label>
              <input
                type="date"
                value={schemeForm.lastVerifiedDate}
                onChange={(e) => setSchemeForm({ ...schemeForm, lastVerifiedDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
              />
            </div>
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
              disabled={savingScheme}
              className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {savingScheme ? 'Saving...' : editingId ? 'Update Scheme' : 'Create Scheme'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Delete Scheme"
        size="sm"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            Are you sure you want to delete <strong>{deleteTarget?.title}</strong>? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-dark-border text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteScheme}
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
