import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Tractor, Search, Plus, Edit3, Trash2, MapPin, Phone, Calendar,
  CheckCircle2, XCircle, Upload, Image as ImageIcon, Clock
} from 'lucide-react';
import { rentalAPI, schemesAPI } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';

const EQUIPMENT_CATEGORIES = [
  'Tractor', 'Rotavator', 'Harvester', 'Cultivator',
  'Seed Drill', 'Sprayer', 'Thresher', 'Other',
];

const EMPTY_EQUIP = {
  name: '',
  category: 'Tractor',
  brandModel: '',
  pricePerHour: '',
  pricePerDay: '',
  state: 'Maharashtra',
  district: '',
  location: '',
  ownerPhone: '',
  available: true,
  description: '',
  images: [],
};

export default function AgroRent() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const showToast = useToast();
  const isAdmin = can('AGRO_RENT_ADMIN');

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'my_equipment' | 'my_bookings' | 'owner_requests'
  const [locations, setLocations] = useState([]);
  const [selectedState, setSelectedState] = useState('All India');
  const [selectedDistrict, setSelectedDistrict] = useState('All Districts');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [equipment, setEquipment] = useState([]);
  const [equipmentCategories, setEquipmentCategories] = useState(EQUIPMENT_CATEGORIES);
  const [totalPages, setTotalPages] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [bookingsError, setBookingsError] = useState('');
  const [loading, setLoading] = useState(true);

  // Equipment Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_EQUIP);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);

  // Booking Modal
  const [bookTarget, setBookTarget] = useState(null);
  const [bookForm, setBookForm] = useState({
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    durationUnit: 'days',
    durationValue: '1',
    renterPhone: '',
    notes: '',
  });
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingActionId, setBookingActionId] = useState(null);
  const [equipmentActionId, setEquipmentActionId] = useState(null);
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

  const fetchEquipment = useCallback(async () => {
    if (activeTab === 'my_bookings' || activeTab === 'owner_requests') return;
    setLoading(true);
    try {
      const res = await rentalAPI.listEquipment({
        search: search.trim() || undefined,
        category: categoryFilter !== 'All' ? categoryFilter : undefined,
        state: selectedState !== 'All India' ? selectedState : undefined,
        district: selectedDistrict !== 'All Districts' ? selectedDistrict : undefined,
        my_equipment: activeTab === 'my_equipment' || undefined,
        page,
        limit: 12,
      });
      setEquipment(res.data.items || []);
      if (Array.isArray(res.data.categories) && res.data.categories.length > 0) {
        setEquipmentCategories(res.data.categories);
      }
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to load equipment.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, categoryFilter, selectedState, selectedDistrict, page, showToast]);

  const fetchBookings = useCallback(async () => {
    if (activeTab !== 'my_bookings' && activeTab !== 'owner_requests') return true;
    setLoading(true);
    setBookingsError('');
    try {
      const role = isAdmin ? 'all' : activeTab === 'owner_requests' ? 'owner' : 'renter';
      const res = await rentalAPI.listBookings({ role });
      setBookings(res.data.items || []);
      return true;
    } catch (err) {
      setBookingsError(err.response?.data?.detail || 'Failed to load rental bookings. Please retry.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [activeTab, isAdmin]);

  useEffect(() => {
    if (activeTab === 'my_bookings' || activeTab === 'owner_requests') {
      fetchBookings();
    } else {
      fetchEquipment();
    }
  }, [activeTab, fetchEquipment, fetchBookings]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_EQUIP,
      category: equipmentCategories.includes(EMPTY_EQUIP.category) ? EMPTY_EQUIP.category : equipmentCategories[0],
      state: user?.state || locations[0]?.name || 'Maharashtra',
      district: user?.district || '',
      ownerPhone: user?.mobileNumber || '',
    });
    setFormOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setEquipmentCategories((current) => current.includes(item.category) ? current : [...current, item.category]);
    setForm({
      name: item.name,
      category: item.category,
      brandModel: item.brandModel || '',
      pricePerHour: String(item.pricePerHour),
      pricePerDay: String(item.pricePerDay),
      state: item.state,
      district: item.district,
      location: item.location || '',
      ownerPhone: item.ownerPhone || '',
      available: item.available,
      description: item.description || '',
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
      const res = await rentalAPI.uploadImage(fd);
      setForm((prev) => ({ ...prev, images: [...prev.images, res.data.url].slice(0, 5) }));
      showToast('Image uploaded.', 'success');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Upload failed.', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      pricePerHour: Number(form.pricePerHour) || 0,
      pricePerDay: Number(form.pricePerDay),
    };
    try {
      if (editingId) {
        await rentalAPI.updateEquipment(editingId, payload);
        showToast('Equipment updated.', 'success');
      } else {
        await rentalAPI.createEquipment(payload);
        showToast('Equipment listed for rent.', 'success');
      }
      setFormOpen(false);
      fetchEquipment();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to save equipment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!bookTarget) return;
    setBookingSubmitting(true);
    try {
      await rentalAPI.bookEquipment(bookTarget.id, {
        ...bookForm,
        durationValue: Number(bookForm.durationValue),
      });
      showToast('Booking request sent to owner!', 'success');
      setBookTarget(null);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Booking failed.', 'error');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleBookingStatus = async (booking, nextStatus) => {
    setBookingActionId(booking.id);
    try {
      await rentalAPI.updateBookingStatus(booking.id, { status: nextStatus });
      const refreshed = await fetchBookings();
      showToast(
        refreshed ? `Booking ${nextStatus.toLowerCase()}.` : 'Booking updated, but the list could not be refreshed.',
        refreshed ? 'success' : 'warning'
      );
    } catch (err) {
      showToast(err.response?.data?.detail || 'Status update failed.', 'error');
    } finally {
      setBookingActionId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setEquipmentActionId(deleteTarget.id);
    try {
      await rentalAPI.deleteEquipment(deleteTarget.id);
      showToast('Equipment deleted.', 'success');
      setDeleteTarget(null);
      await fetchEquipment();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Delete failed.', 'error');
    } finally {
      setEquipmentActionId(null);
    }
  };

  const handleAdminToggle = async (item) => {
    setEquipmentActionId(item.id);
    try {
      await rentalAPI.adminToggle(item.id, !item.adminApproved);
      showToast(`Equipment ${!item.adminApproved ? 'approved' : 'suspended'}.`, 'success');
      await fetchEquipment();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to update status.', 'error');
    } finally {
      setEquipmentActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400">
            <Tractor size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              AgroRent — Agriculture Equipment Rental
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Rent tractors, harvesters, rotavators, seed drills, and sprayers across India.
            </p>
          </div>
        </div>

        {!isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold self-start md:self-auto"
          >
            <Plus size={16} /> List Equipment
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-dark-border pb-2">
        {[
          { id: 'browse', label: 'Browse Equipment' },
          ...(!isAdmin
            ? [
                { id: 'my_equipment', label: 'Owner Dashboard (My Equipment)' },
                { id: 'owner_requests', label: 'Incoming Booking Requests' },
                { id: 'my_bookings', label: 'My Rental History' },
              ]
            : [{ id: 'my_bookings', label: 'All Platform Bookings' }]),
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

      {/* Filters on Browse / My Equipment */}
      {(activeTab === 'browse' || activeTab === 'my_equipment') && (
        <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 grid grid-cols-1 md:grid-cols-4 gap-3 shadow-sm">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search tractor, harvester, model..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          >
            <option value="All">All Equipment Types</option>
            {equipmentCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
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

      {/* Bookings / Requests View */}
      {(activeTab === 'my_bookings' || activeTab === 'owner_requests') ? (
        loading ? (
          <div className="h-40 rounded-2xl bg-white dark:bg-dark-surface animate-pulse" />
        ) : bookingsError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
            <p>{bookingsError}</p>
            <button type="button" onClick={fetchBookings} className="mt-2 underline">Retry</button>
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon="Calendar"
            title="No rental bookings found"
            description="Booking requests and rental history will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookings.map((b) => (
              <div key={b.id} className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{b.equipmentName}</h3>
                    <p className="text-xs text-slate-500">{b.equipmentCategory}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                    {b.status}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="flex items-center gap-1.5"><Calendar size={13} /> {b.startDate} to {b.endDate} ({b.durationValue} {b.durationUnit})</p>
                  <p>Estimated Total: <strong>₹{Number(b.estimatedTotal).toLocaleString('en-IN')}</strong></p>
                  <p>Owner: {b.ownerName} ({b.ownerPhone}) • Renter: {b.renterName} ({b.renterPhone})</p>
                  {b.notes && <p className="text-slate-400">Notes: {b.notes}</p>}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {(activeTab === 'owner_requests' || isAdmin) && b.status === 'Pending' && (
                    <>
                      <button disabled={bookingActionId === b.id} onClick={() => handleBookingStatus(b, 'Approved')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50">{bookingActionId === b.id ? 'Updating…' : 'Approve'}</button>
                      <button disabled={bookingActionId === b.id} onClick={() => handleBookingStatus(b, 'Rejected')} className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-50">{bookingActionId === b.id ? 'Updating…' : 'Reject'}</button>
                    </>
                  )}
                  {(activeTab === 'owner_requests' || isAdmin) && b.status === 'Approved' && (
                    <button disabled={bookingActionId === b.id} onClick={() => handleBookingStatus(b, 'Completed')} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold disabled:opacity-50">{bookingActionId === b.id ? 'Updating…' : 'Mark Completed'}</button>
                  )}
                  {activeTab === 'my_bookings' && !isAdmin && b.status === 'Pending' && (
                    <button disabled={bookingActionId === b.id} onClick={() => handleBookingStatus(b, 'Cancelled')} className="px-3 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-50">{bookingActionId === b.id ? 'Updating…' : 'Cancel Request'}</button>
                  )}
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
      ) : equipment.length === 0 ? (
        <EmptyState
          icon="Tractor"
          title="No equipment listed yet"
          description="List your tractor, rotavator, or harvester for rent, or clear your state/category filters."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {equipment.map((item) => {
            const isOwner = item.ownerId === user?.id;
            return (
              <div key={item.id} className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border overflow-hidden shadow-sm flex flex-col justify-between">
                <div>
                  <div className="h-44 bg-slate-100 dark:bg-dark-bg relative flex items-center justify-center">
                    {item.images?.[0] ? (
                      <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon size={36} className="text-slate-300 dark:text-slate-600" />
                    )}
                    <span className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-xs font-semibold ${item.available ? 'bg-emerald-600 text-white' : 'bg-slate-600 text-white'}`}>
                      {item.available ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-primary-600">{item.category}</span>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.name}</h3>
                        {item.brandModel && <p className="text-xs text-slate-500">{item.brandModel}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-primary-600">₹{Number(item.pricePerDay).toLocaleString('en-IN')}/day</p>
                        {item.pricePerHour > 0 && <p className="text-[11px] text-slate-400">₹{item.pricePerHour}/hr</p>}
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin size={13} /> {item.location ? `${item.location}, ` : ''}{item.district}, {item.state}
                    </p>
                    <p className="text-xs text-slate-500">Owner: {item.ownerName} • {item.ownerPhone}</p>
                    {!item.adminApproved && <p className="text-xs text-red-600 font-semibold">Suspended by Admin</p>}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 dark:border-dark-border flex items-center justify-between gap-2">
                  {!isOwner && !isAdmin && (
                    <>
                      <button
                        disabled={!item.available}
                        onClick={() => {
                          setBookTarget(item);
                          setBookForm((b) => ({ ...b, renterPhone: user?.mobileNumber || '' }));
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        Request Booking
                      </button>
                      <a href={`tel:${item.ownerPhone}`} className="p-2 rounded-xl border text-slate-600 dark:text-slate-300" title="Call Owner">
                        <Phone size={14} />
                      </a>
                    </>
                  )}

                  {(isOwner || isAdmin) && (
                    <div className="flex items-center gap-2 w-full justify-end">
                      {isAdmin && (
                        <button disabled={equipmentActionId === item.id} onClick={() => handleAdminToggle(item)} className="px-2.5 py-1 rounded-lg border text-xs font-semibold disabled:opacity-50">
                          {equipmentActionId === item.id ? 'Updating…' : item.adminApproved ? 'Suspend' : 'Approve'}
                        </button>
                      )}
                      {isOwner && (
                        <button onClick={() => openEdit(item)} className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50" title="Edit">
                          <Edit3 size={16} />
                        </button>
                      )}
                      <button onClick={() => setDeleteTarget(item)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete">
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

      {/* Equipment Create / Edit Modal */}
      <Modal isOpen={formOpen} onClose={() => setFormOpen(false)} title={editingId ? 'Edit Equipment' : 'List Equipment for Rent'} size="lg">
        <form onSubmit={handleSave} className="space-y-3 max-h-[75vh] overflow-y-auto pr-1 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Equipment Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Mahindra 575 DI Tractor" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border">
                {equipmentCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Brand / Model</label>
              <input value={form.brandModel} onChange={(e) => setForm({ ...form, brandModel: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Price per Hour (₹)</label>
              <input type="number" min="0" value={form.pricePerHour} onChange={(e) => setForm({ ...form, pricePerHour: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Price per Day (₹) *</label>
              <input required type="number" min="1" value={form.pricePerDay} onChange={(e) => setForm({ ...form, pricePerDay: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Owner Phone *</label>
              <input required minLength={10} value={form.ownerPhone} onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">State / UT *</label>
              <select required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value, district: '' })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border">
                {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">District *</label>
              <select required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border">
                <option value="">Select District</option>
                {formDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Village / Location</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} />
            Currently Available for Booking
          </label>

          <div>
            <label className="block text-xs font-medium mb-1">Equipment Images</label>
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
              {saving ? 'Saving...' : editingId ? 'Update' : 'Publish Equipment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Booking Modal */}
      <Modal isOpen={Boolean(bookTarget)} onClose={() => setBookTarget(null)} title={`Book ${bookTarget?.name || ''}`} size="sm">
        <form onSubmit={handleBook} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Start Date *</label>
              <input required type="date" value={bookForm.startDate} onChange={(e) => setBookForm({ ...bookForm, startDate: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">End Date *</label>
              <input required type="date" value={bookForm.endDate} onChange={(e) => setBookForm({ ...bookForm, endDate: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Unit</label>
              <select value={bookForm.durationUnit} onChange={(e) => setBookForm({ ...bookForm, durationUnit: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border">
                <option value="days">Days (₹{bookTarget?.pricePerDay}/day)</option>
                {bookTarget?.pricePerHour > 0 && <option value="hours">Hours (₹{bookTarget?.pricePerHour}/hr)</option>}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Duration *</label>
              <input required type="number" min="1" value={bookForm.durationValue} onChange={(e) => setBookForm({ ...bookForm, durationValue: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Your Phone *</label>
            <input required minLength={10} value={bookForm.renterPhone} onChange={(e) => setBookForm({ ...bookForm, renterPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input value={bookForm.notes} onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <button type="submit" disabled={bookingSubmitting} className="w-full py-2.5 rounded-xl bg-primary-600 text-white font-semibold">
            {bookingSubmitting ? 'Submitting...' : 'Send Booking Request'}
          </button>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete Equipment" size="sm">
        <div className="space-y-4 text-sm">
          <p>Delete <strong>{deleteTarget?.name}</strong>?</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
            <button disabled={equipmentActionId === deleteTarget?.id} onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold disabled:opacity-50">
              {equipmentActionId === deleteTarget?.id ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
