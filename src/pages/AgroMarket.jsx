import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag, Search, Plus, Edit3, Trash2, Phone, MapPin,
  MessageSquare, Flag, ShieldCheck, CheckCircle2, XCircle, Upload, Image as ImageIcon
} from 'lucide-react';
import { marketplaceAPI, schemesAPI } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';

const UNITS = ['kg', 'quintal', 'ton', 'bag', 'crate'];

const EMPTY_FORM = {
  cropName: '',
  variety: '',
  quantity: '',
  unit: 'quintal',
  expectedPrice: '',
  priceUnit: 'per quintal',
  description: '',
  state: 'Maharashtra',
  district: '',
  location: '',
  contactPhone: '',
  images: [],
};

export default function AgroMarket() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const showToast = useToast();
  const isAdmin = can('AGRO_MARKET_ADMIN');

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'my' | 'enquiries' | 'moderation'
  const [locations, setLocations] = useState([]);
  const [selectedState, setSelectedState] = useState('All India');
  const [selectedDistrict, setSelectedDistrict] = useState('All Districts');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [listings, setListings] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [enquiries, setEnquiries] = useState([]);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);

  // Enquiry / Report / Delete Modals
  const [enquiryTarget, setEnquiryTarget] = useState(null);
  const [enquiryForm, setEnquiryForm] = useState({ message: '', offeredPrice: '', quantityRequested: '', buyerPhone: '' });
  const [sendingEnquiry, setSendingEnquiry] = useState(false);

  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    schemesAPI.locations()
      .then((res) => setLocations(res.data.locations || []))
      .catch(() => {});
  }, []);

  const availableDistricts = useMemo(() => {
    if (!selectedState || selectedState === 'All India') return [];
    return locations.find((l) => l.name === selectedState)?.districts || [];
  }, [locations, selectedState]);

  const formDistricts = useMemo(() => {
    return locations.find((l) => l.name === form.state)?.districts || [];
  }, [locations, form.state]);

  const fetchListings = useCallback(async () => {
    if (activeTab === 'enquiries') return;
    setLoading(true);
    try {
      const res = await marketplaceAPI.list({
        search: search.trim() || undefined,
        state: selectedState !== 'All India' ? selectedState : undefined,
        district: selectedDistrict !== 'All Districts' ? selectedDistrict : undefined,
        my_listings: activeTab === 'my' || undefined,
        reported_only: activeTab === 'moderation' || undefined,
        page,
        limit: 12,
      });
      setListings(res.data.items || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to load listings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, selectedState, selectedDistrict, page, showToast]);

  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketplaceAPI.receivedEnquiries();
      setEnquiries(res.data.items || []);
    } catch {
      setEnquiries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'enquiries') {
      fetchEnquiries();
    } else {
      fetchListings();
    }
  }, [activeTab, fetchListings, fetchEnquiries]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      state: user?.state || locations[0]?.name || 'Maharashtra',
      district: user?.district || '',
      contactPhone: user?.mobileNumber || '',
    });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      cropName: item.cropName,
      variety: item.variety || '',
      quantity: String(item.quantity),
      unit: item.unit,
      expectedPrice: String(item.expectedPrice),
      priceUnit: item.priceUnit || `per ${item.unit}`,
      description: item.description || '',
      state: item.state,
      district: item.district,
      location: item.location || '',
      contactPhone: item.contactPhone || '',
      images: item.images || [],
    });
    setFormOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await marketplaceAPI.uploadImage(fd);
      setForm((prev) => ({ ...prev, images: [...prev.images, res.data.url].slice(0, 5) }));
      showToast('Image uploaded.', 'success');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Image upload failed.', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      quantity: Number(form.quantity),
      expectedPrice: Number(form.expectedPrice),
    };
    try {
      if (editingId) {
        await marketplaceAPI.update(editingId, payload);
        showToast('Listing updated.', 'success');
      } else {
        await marketplaceAPI.create(payload);
        showToast('Listing published to AgroMarket.', 'success');
      }
      setFormOpen(false);
      fetchListings();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not save listing.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendEnquiry = async (e) => {
    e.preventDefault();
    if (!enquiryTarget) return;
    setSendingEnquiry(true);
    try {
      await marketplaceAPI.enquire(enquiryTarget.id, {
        message: enquiryForm.message,
        buyerPhone: enquiryForm.buyerPhone,
        offeredPrice: enquiryForm.offeredPrice ? Number(enquiryForm.offeredPrice) : undefined,
        quantityRequested: enquiryForm.quantityRequested ? Number(enquiryForm.quantityRequested) : undefined,
      });
      showToast('Enquiry sent to seller!', 'success');
      setEnquiryTarget(null);
      setEnquiryForm({ message: '', offeredPrice: '', quantityRequested: '', buyerPhone: '' });
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to send enquiry.', 'error');
    } finally {
      setSendingEnquiry(false);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await marketplaceAPI.report(reportTarget.id, { reason: reportReason });
      showToast('Listing reported to admin.', 'success');
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not report listing.', 'error');
    }
  };

  const handleModerate = async (item, nextStatus) => {
    try {
      await marketplaceAPI.moderate(item.id, { status: nextStatus });
      showToast(`Listing ${nextStatus.toLowerCase()}.`, 'success');
      fetchListings();
    } catch {
      showToast('Moderation action failed.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await marketplaceAPI.remove(deleteTarget.id);
      showToast('Listing deleted.', 'success');
      setDeleteTarget(null);
      fetchListings();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400">
            <ShoppingBag size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              AgroMarket — Farmer Marketplace
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Buy and sell farm produce directly across India with verified farmer listings and enquiries.
            </p>
          </div>
        </div>

        {!isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold self-start md:self-auto"
          >
            <Plus size={16} /> Post Produce Listing
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-dark-border pb-2">
        {[
          { id: 'browse', label: 'Browse Produce' },
          ...(!isAdmin ? [{ id: 'my', label: 'My Listings' }, { id: 'enquiries', label: 'Buyer Enquiries' }] : []),
          ...(isAdmin ? [{ id: 'moderation', label: 'Reported & Moderation' }] : []),
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); setPage(1); }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-primary-600 text-white'
                : 'bg-white dark:bg-dark-surface text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-dark-border'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters (not shown on Enquiries tab) */}
      {activeTab !== 'enquiries' && (
        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 grid grid-cols-1 md:grid-cols-3 gap-3 shadow-sm">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search crop, variety, village..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
            />
          </div>
          <select
            value={selectedState}
            onChange={(e) => { setSelectedState(e.target.value); setSelectedDistrict('All Districts'); setPage(1); }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          >
            <option value="All India">All India (28 States &amp; 8 UTs)</option>
            {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
          </select>
          <select
            value={selectedDistrict}
            onChange={(e) => { setSelectedDistrict(e.target.value); setPage(1); }}
            disabled={availableDistricts.length === 0}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm disabled:opacity-50"
          >
            <option value="All Districts">{availableDistricts.length === 0 ? 'Select State first' : 'All Districts'}</option>
            {availableDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      )}

      {/* Enquiries Tab */}
      {activeTab === 'enquiries' ? (
        loading ? (
          <div className="h-40 rounded-2xl bg-white dark:bg-dark-surface animate-pulse" />
        ) : enquiries.length === 0 ? (
          <EmptyState
            icon="MessageSquare"
            title="No buyer enquiries yet"
            description="When buyers enquire about your produce listings, their contact details and offers will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enquiries.map((enq) => (
              <div key={enq.id} className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 dark:text-white">{enq.cropName}</h3>
                  <span className="text-xs text-slate-400">{enq.createdAt ? new Date(enq.createdAt).toLocaleDateString() : ''}</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{enq.message}</p>
                <div className="text-xs text-slate-500 flex flex-wrap gap-3 pt-1">
                  <span>Buyer: <strong>{enq.buyerName}</strong></span>
                  <span>Phone: <strong>{enq.buyerPhone}</strong></span>
                  {enq.offeredPrice && <span>Offer: <strong>₹{enq.offeredPrice}</strong></span>}
                  {enq.quantityRequested && <span>Qty: <strong>{enq.quantityRequested}</strong></span>}
                </div>
              </div>
            ))}
          </div>
        )
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-white dark:bg-dark-surface animate-pulse" />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon="ShoppingBag"
          title="No produce listings found"
          description="Be the first to list fresh crops or adjust your state/district filters."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {listings.map((item) => {
            const isOwner = item.sellerId === user?.id;
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border overflow-hidden shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 bg-slate-100 dark:bg-dark-bg relative flex items-center justify-center">
                    {item.images?.[0] ? (
                      <img src={item.images[0]} alt={item.cropName} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon size={36} className="text-slate-300 dark:text-slate-600" />
                    )}
                    <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/90 dark:bg-dark-surface/90 text-slate-800 dark:text-white shadow">
                      {item.status}
                    </span>
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {item.cropName} {item.variety ? `(${item.variety})` : ''}
                        </h3>
                        <p className="text-xs text-slate-500">Seller: {item.sellerName}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-primary-600 dark:text-primary-400">
                          ₹{Number(item.expectedPrice).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] text-slate-400">{item.priceUnit}</p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Available: <strong>{item.quantity} {item.unit}</strong>
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin size={13} /> {item.location ? `${item.location}, ` : ''}{item.district}, {item.state}
                    </p>
                    {item.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.description}</p>
                    )}
                    {item.reportCount > 0 && isAdmin && (
                      <p className="text-xs font-semibold text-red-600">Reports: {item.reportCount}</p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 dark:border-dark-border flex flex-wrap items-center justify-between gap-2">
                  {!isOwner && !isAdmin && (
                    <>
                      <button
                        onClick={() => {
                          setEnquiryTarget(item);
                          setEnquiryForm((f) => ({ ...f, buyerPhone: user?.mobileNumber || '' }));
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <MessageSquare size={14} /> Enquire / Contact
                      </button>
                      <a
                        href={`tel:${item.contactPhone}`}
                        className="p-2 rounded-xl border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                        title={`Call ${item.contactPhone}`}
                      >
                        <Phone size={14} />
                      </a>
                      <button
                        onClick={() => setReportTarget(item)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-dark-border text-amber-600 hover:bg-amber-50"
                        title="Report listing"
                      >
                        <Flag size={14} />
                      </button>
                    </>
                  )}

                  {(isOwner || isAdmin) && (
                    <div className="flex items-center gap-2 w-full justify-end">
                      {isAdmin && (
                        <>
                          <button
                            onClick={() => handleModerate(item, 'Approved')}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                            title="Approve"
                          >
                            <CheckCircle2 size={16} />
                          </button>
                          <button
                            onClick={() => handleModerate(item, 'Rejected')}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                            title="Reject"
                          >
                            <XCircle size={16} />
                          </button>
                        </>
                      )}
                      {isOwner && (
                        <button
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Edit"
                        >
                          <Edit3 size={16} />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {activeTab !== 'enquiries' && totalPages > 1 && (
        <div className="flex justify-center gap-2 text-xs">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg border disabled:opacity-40">
            Prev
          </button>
          <span className="py-1.5">Page {page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg border disabled:opacity-40">
            Next
          </button>
        </div>
      )}

      {/* Create / Edit Listing Modal */}
      <Modal isOpen={formOpen} onClose={() => setFormOpen(false)} title={editingId ? 'Edit Produce Listing' : 'Post Produce Listing'} size="lg">
        <form onSubmit={handleSave} className="space-y-3 max-h-[75vh] overflow-y-auto pr-1 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Crop Name *</label>
              <input required value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Variety</label>
              <input value={form.variety} onChange={(e) => setForm({ ...form, variety: e.target.value })} placeholder="e.g., Sharbati, Basmati" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Quantity *</label>
              <input required type="number" step="0.1" min="0.1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Unit</label>
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value, priceUnit: `per ${e.target.value}` })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border">
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Expected Price (₹) *</label>
              <input required type="number" step="1" min="1" value={form.expectedPrice} onChange={(e) => setForm({ ...form, expectedPrice: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Phone *</label>
              <input required minLength={10} value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">State / UT *</label>
              <select required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value, district: '' })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border">
                {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">District *</label>
              <select required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border">
                <option value="">Select District</option>
                {formDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Village / Location</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border" />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Product Images (JPG/PNG/WEBP, max 5MB)</label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-dark-bg cursor-pointer text-xs font-semibold">
                <Upload size={14} /> {uploadingImg ? 'Uploading...' : 'Upload Image'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} disabled={uploadingImg} />
              </label>
              <div className="flex gap-2">
                {form.images.map((url, idx) => (
                  <img key={idx} src={url} alt="preview" className="w-10 h-10 rounded-lg object-cover border" />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary-600 text-white text-xs font-semibold">
              {saving ? 'Saving...' : editingId ? 'Update Listing' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Buyer Enquiry Modal */}
      <Modal isOpen={Boolean(enquiryTarget)} onClose={() => setEnquiryTarget(null)} title={`Contact Seller — ${enquiryTarget?.cropName || ''}`} size="sm">
        <form onSubmit={handleSendEnquiry} className="space-y-3 text-sm">
          <p className="text-xs text-slate-500">Seller Phone: <strong>{enquiryTarget?.contactPhone}</strong></p>
          <div>
            <label className="block text-xs font-medium mb-1">Your Phone *</label>
            <input required minLength={10} value={enquiryForm.buyerPhone} onChange={(e) => setEnquiryForm({ ...enquiryForm, buyerPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Offer Price (₹)</label>
              <input type="number" value={enquiryForm.offeredPrice} onChange={(e) => setEnquiryForm({ ...enquiryForm, offeredPrice: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Quantity Needed</label>
              <input type="number" value={enquiryForm.quantityRequested} onChange={(e) => setEnquiryForm({ ...enquiryForm, quantityRequested: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Message *</label>
            <textarea required minLength={5} rows={3} value={enquiryForm.message} onChange={(e) => setEnquiryForm({ ...enquiryForm, message: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <button type="submit" disabled={sendingEnquiry} className="w-full py-2.5 rounded-xl bg-primary-600 text-white font-semibold">
            {sendingEnquiry ? 'Sending...' : 'Send Enquiry'}
          </button>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal isOpen={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Report Listing" size="sm">
        <form onSubmit={handleReport} className="space-y-3 text-sm">
          <textarea required minLength={5} rows={3} placeholder="Reason for reporting this listing..." value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          <button type="submit" className="w-full py-2 rounded-xl bg-amber-600 text-white font-semibold">Submit Report</button>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete Listing" size="sm">
        <div className="space-y-4 text-sm">
          <p>Delete listing for <strong>{deleteTarget?.cropName}</strong>?</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
            <button onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold">Delete</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
