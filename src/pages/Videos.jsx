import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlayCircle, X, ExternalLink, Plus, Upload, Film, Trash2, Camera, Eye, Sparkles } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { useSystem } from '@/context/SystemContext';
import RoleGate from '@/components/RoleGate';
import { adminAPI, mediaAPI } from '@/services/api';

const VIDEO_CATEGORIES = ['All', 'Modern Farming', 'Crop Management', 'Soil Health', 'Irrigation', 'Disease Prevention', 'Organic Farming'];
const PHOTO_CATEGORIES = ['All', 'Crops', 'Soil', 'Water', 'Machinery', 'Infra', 'General'];

const getYouTubeId = (url) => {
  const match = url?.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  return match ? match[1] : null;
};

const isDirectVideo = (video) => (
  video.isLocal || /\.(mp4|webm|ogg)(?:$|[?#])/i.test(video.url || '')
);

export default function Videos() {
  // ── State ──────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('videos'); // 'videos' | 'photos'
  const [localVideos, setLocalVideos] = useState([]);
  const [localPhotos, setLocalPhotos] = useState([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaError, setMediaError] = useState(null);
  const [activeCat, setActiveCat] = useState('All');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [hoveredVideo, setHoveredVideo] = useState(null);

  // Admin upload modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [uploadTab, setUploadTab] = useState('youtube'); // 'youtube' | 'file'
  const [form, setForm] = useState({ title: '', category: 'Modern Farming', author: 'AgroPredict', duration: '', url: '' });
  const [fileUpload, setFileUpload] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const { can } = usePermissions();
  const { isMediaUploadAllowed } = useSystem();
  const isAdmin = can('VIDEO_UPLOAD');

  useEffect(() => {
    window.scrollTo(0, 0);
    Promise.all([
      mediaAPI.getVideos()
        .then(res => setLocalVideos(Array.isArray(res?.data?.videos) ? res.data.videos : []))
        .catch(err => setMediaError(err.response?.data?.detail || 'Could not load videos.')),
      mediaAPI.getPhotos()
        .then(res => setLocalPhotos(Array.isArray(res?.data?.photos) ? res.data.photos : []))
        .catch(err => setMediaError(err.response?.data?.detail || 'Could not load photos.')),
    ]).finally(() => setMediaLoading(false));
  }, []);

  const filteredVideos = activeCat === 'All'
    ? localVideos
    : localVideos.filter(v => v.category === activeCat);

  const filteredPhotos = activeCat === 'All'
    ? localPhotos
    : localPhotos.filter(p => p.category === activeCat);

  const selectVideo = (video) => {
    const ytId = getYouTubeId(video.url);
    setSelectedVideo({
      ...video,
      embedUrl: ytId ? `https://www.youtube.com/embed/${ytId}?autoplay=1` : video.url,
    });
  };

  // ── Upload handlers ────────────────────────────────────────────────────────
  const resetForm = () => {
    setForm({ title: '', category: 'Modern Farming', author: 'AgroPredict', duration: '', url: '' });
    setFileUpload(null);
    setUploadTab('youtube');
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('video/')) return;
    if (file.size > 200 * 1024 * 1024) { alert('Max video file size is 200 MB.'); return; }
    setFileUpload(file);
  };

  const handleAdd = async () => {
    if (!form.title.trim()) { alert('Please enter a video title.'); return; }
    if (uploadTab === 'file' && !fileUpload) { setMediaError('Select a video file to upload.'); return; }
    if (uploadTab === 'youtube' && !form.url.trim()) { setMediaError('Please enter a YouTube URL.'); return; }
    setMediaError(null);
    setUploading(true);
    try {
      let newVideo;
      if (uploadTab === 'file' && fileUpload) {
        const formData = new FormData();
        formData.append('file', fileUpload);
        formData.append('title', form.title);
        formData.append('category', form.category);
        formData.append('author', form.author || 'AgroPredict');
        formData.append('duration', form.duration || '0:00');
        const res = await adminAPI.uploadVideo(formData);
        newVideo = res.data;
      } else {
        const res = await adminAPI.addVideo({ ...form });
        newVideo = res.data;
      }
      setLocalVideos(prev => [newVideo, ...prev]);
      resetForm();
      setShowAddModal(false);
    } catch (err) {
      setMediaError(err.response?.data?.detail || 'Could not save the video.');
    } finally { setUploading(false); }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this video?')) return;
    try {
      await adminAPI.deleteVideo(id);
      setLocalVideos(prev => prev.filter(v => v.id !== id));
      setMediaError(null);
    } catch (err) {
      setMediaError(err.response?.data?.detail || 'Could not delete the video.');
    }
  };

  const handleDeletePhoto = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this photo?')) return;
    try {
      await adminAPI.deletePhoto(id);
      setLocalPhotos(prev => prev.filter(p => p.id !== id));
      setMediaError(null);
    } catch (err) {
      setMediaError(err.response?.data?.detail || 'Could not delete the photo.');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-7xl mx-auto space-y-8 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-header">Agricultural Media Hub</h1>
          <p className="page-subtitle">Educational farming videos & high-resolution agricultural image gallery curated by experts.</p>
        </div>

        {mediaError && <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">{mediaError}</div>}
        {mediaLoading && <p className="py-4 text-center text-sm text-slate-400">Loading live media…</p>}

        {/* Admin-only upload button */}
        {isAdmin && isMediaUploadAllowed('video') && activeTab === 'videos' && (
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold rounded-xl shadow-sm whitespace-nowrap transition-colors"
          >
            <Plus size={16} /> Add Video
          </button>
        )}
      </div>

      {/* Main Tabs: Videos vs Photos */}
      <div className="flex items-center gap-3 border-b border-surface-200 dark:border-dark-border pb-3">
        <button
          onClick={() => { setActiveTab('videos'); setActiveCat('All'); }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${
            activeTab === 'videos'
              ? 'bg-primary-600 text-white shadow-md'
              : 'bg-white dark:bg-dark-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg border border-slate-200 dark:border-dark-border'
          }`}
        >
          <Film size={18} /> Farming Videos ({localVideos.length})
        </button>
        <button
          onClick={() => { setActiveTab('photos'); setActiveCat('All'); }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${
            activeTab === 'photos'
              ? 'bg-primary-600 text-white shadow-md'
              : 'bg-white dark:bg-dark-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg border border-slate-200 dark:border-dark-border'
          }`}
        >
          <Camera size={18} /> Farm Photo Gallery ({localPhotos.length})
        </button>
      </div>

      {/* Category filter */}
      <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide">
        {(activeTab === 'videos' ? VIDEO_CATEGORIES : PHOTO_CATEGORIES).map((cat, idx) => (
          <button
            key={idx}
            onClick={() => setActiveCat(cat)}
            className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${activeCat === cat ? 'bg-primary-600 text-white shadow-sm' : 'bg-white dark:bg-dark-surface text-surface-600 dark:text-surface-300 border border-surface-200 dark:border-dark-border hover:bg-surface-50'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* ── VIDEOS TAB ── */}
      {activeTab === 'videos' && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => {
            const ytId = getYouTubeId(video.url);
            const thumbnailUrl = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : video.thumbnail;
            const isHovered = hoveredVideo === video.id;

            return (
              <div key={video.id} className="relative group">
                <button
                  type="button"
                  onClick={() => selectVideo(video)}
                  onMouseEnter={() => setHoveredVideo(video.id)}
                  onMouseLeave={() => setHoveredVideo(null)}
                  className="card overflow-hidden cursor-pointer hover:shadow-lg transition-all text-left w-full flex flex-col"
                >
                  <div className="relative aspect-video bg-surface-200 dark:bg-dark-surface w-full">
                    {isHovered && ytId ? (
                      <iframe
                        className="w-full h-full pointer-events-none object-cover"
                        src={`https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&showinfo=0&loop=1&playlist=${ytId}`}
                        title={video.title}
                        allow="autoplay; encrypted-media"
                        frameBorder="0"
                      />
                    ) : isHovered && isDirectVideo(video) ? (
                      <video
                        className="w-full h-full object-cover"
                        src={video.url}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <img src={thumbnailUrl} alt={video.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    )}
                    {!isHovered && (
                      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                        <PlayCircle className="w-12 h-12 text-white opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all drop-shadow-lg" />
                      </div>
                    )}
                    <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs font-medium rounded z-10">
                      {video.duration}
                    </div>
                    {video.isLocal && (
                      <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-primary-600 text-white text-[10px] font-bold rounded z-10">LOCAL</div>
                    )}
                  </div>
                  <div className="p-4 flex flex-col flex-1 w-full">
                    <span className="text-xs font-semibold text-primary-600 dark:text-primary-400 mb-1 block uppercase tracking-wider">{video.category}</span>
                    <h3 className="font-bold text-surface-900 dark:text-white line-clamp-2 mb-2 group-hover:text-primary-600 transition-colors">{video.title}</h3>
                    <div className="flex justify-between items-center text-sm text-surface-500 dark:text-surface-400 mt-auto">
                      <span>{video.author || 'AgroPredict'}</span>
                      <span>{video.views || '1K'} views</span>
                    </div>
                  </div>
                </button>

                {/* Admin delete overlay button */}
                {isAdmin && (
                  <button
                    onClick={(e) => handleDelete(video.id, e)}
                    className="absolute top-2 right-2 p-1.5 bg-red-600/80 hover:bg-red-700 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-20"
                    title="Delete video"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            );
          })}
          {!mediaLoading && filteredVideos.length === 0 && (
            <div className="col-span-full py-12 text-center text-surface-500">
              No videos found for this category.
            </div>
          )}
        </div>
      )}

      {/* ── PHOTOS TAB (Curated agricultural photos from Admin) ── */}
      {activeTab === 'photos' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPhotos.map((photo) => (
            <div key={photo.id} className="relative group">
              <div
                onClick={() => setSelectedPhoto(photo)}
                className="bg-white dark:bg-dark-card rounded-2xl overflow-hidden shadow-card border border-surface-100 dark:border-dark-border cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
              >
                <div className="relative aspect-video bg-slate-100 dark:bg-dark-surface overflow-hidden">
                  <img
                    src={photo.url}
                    alt={photo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="p-3 bg-white/90 text-slate-800 rounded-full shadow-lg">
                      <Eye size={20} />
                    </span>
                  </div>
                  <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm">
                    {photo.category}
                  </span>
                </div>
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">{photo.title}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{photo.uploadedAt || 'Recently added'}</p>
                  </div>
                  <span className="text-xs font-mono text-slate-400">{photo.size}</span>
                </div>
              </div>

              {/* Admin delete button */}
              {isAdmin && (
                <button
                  onClick={(e) => handleDeletePhoto(photo.id, e)}
                  className="absolute top-2 right-2 p-1.5 bg-red-600/80 hover:bg-red-700 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-20"
                  title="Delete photo"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
          {!mediaLoading && filteredPhotos.length === 0 && (
            <div className="col-span-full py-12 text-center text-surface-500">
              No photos found for this category.
            </div>
          )}
        </div>
      )}

      {/* ── Photo Preview Modal ── */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 p-4 flex items-center justify-center backdrop-blur-sm"
            onClick={() => setSelectedPhoto(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 12 }}
              className="w-full max-w-3xl bg-white dark:bg-dark-surface rounded-2xl overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200 dark:border-dark-border">
                <div>
                  <h3 className="font-bold text-surface-900 dark:text-white text-base">{selectedPhoto.title}</h3>
                  <span className="text-xs text-primary-600 font-semibold">{selectedPhoto.category}</span>
                </div>
                <button onClick={() => setSelectedPhoto(null)} className="p-2 text-surface-500 hover:text-surface-900 dark:hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="max-h-[70vh] bg-black flex justify-center items-center overflow-hidden">
                <img src={selectedPhoto.url} alt={selectedPhoto.title} className="max-h-[70vh] w-auto object-contain" />
              </div>
              <div className="px-5 py-3 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 dark:border-dark-border">
                <span>Uploaded: {selectedPhoto.uploadedAt || 'N/A'}</span>
                <a href={selectedPhoto.url} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline flex items-center gap-1 font-semibold">
                  <ExternalLink size={13} /> View Full Resolution
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Admin: Add Video Modal ─────────────────────────────────────────── */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
            onClick={() => { setShowAddModal(false); resetForm(); }}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 12 }}
              className="w-full max-w-lg bg-white dark:bg-dark-card rounded-2xl shadow-2xl border border-surface-100 dark:border-dark-border overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-surface-100 dark:border-dark-border">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Upload size={16} className="text-primary-600" /> Add New Video
                </h3>
                <button onClick={() => { setShowAddModal(false); resetForm(); }}><X size={18} className="text-slate-400" /></button>
              </div>

              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="flex gap-2">
                  <button
                    onClick={() => setUploadTab('youtube')}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${uploadTab === 'youtube' ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300'}`}
                  >
                    <PlayCircle size={15} /> YouTube URL
                  </button>
                  <button
                    onClick={() => setUploadTab('file')}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${uploadTab === 'file' ? 'bg-primary-600 text-white' : 'bg-slate-100 dark:bg-dark-bg text-slate-600 dark:text-slate-300'}`}
                  >
                    <Upload size={15} /> Upload File
                  </button>
                </div>

                {uploadTab === 'youtube' ? (
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">YouTube URL *</label>
                    <input
                      value={form.url}
                      onChange={e => setForm({ ...form, url: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
                    />
                    {getYouTubeId(form.url) && (
                      <img
                        src={`https://img.youtube.com/vi/${getYouTubeId(form.url)}/hqdefault.jpg`}
                        alt="YouTube thumbnail preview"
                        className="mt-2 w-full aspect-video object-cover rounded-xl border border-slate-200 dark:border-dark-border"
                      />
                    )}
                  </div>
                ) : (
                  <div
                    onClick={() => fileRef.current?.click()}
                    className="border-2 border-dashed border-primary-300 dark:border-primary-700 rounded-xl p-8 text-center cursor-pointer hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-colors"
                  >
                    <Film className="mx-auto text-primary-400 mb-2" size={32} />
                    {fileUpload ? (
                      <p className="text-sm font-semibold text-primary-700 dark:text-primary-300">
                        {fileUpload.name} ({(fileUpload.size / 1024 / 1024).toFixed(1)} MB)
                      </p>
                    ) : (
                      <>
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Click to select video file</p>
                        <p className="text-xs text-slate-400 mt-1">MP4, MOV, AVI — max 200 MB</p>
                      </>
                    )}
                    <input ref={fileRef} type="file" accept="video/*" className="hidden" onChange={handleFileSelect} />
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Title *</label>
                  <input
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                    placeholder="Video title"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Category</label>
                    <select
                      value={form.category}
                      onChange={e => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm dark:text-white focus:outline-none"
                    >
                      {VIDEO_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Duration</label>
                    <input
                      value={form.duration}
                      onChange={e => setForm({ ...form, duration: e.target.value })}
                      placeholder="e.g. 5:30"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm focus:outline-none dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Author / Channel</label>
                  <input
                    value={form.author}
                    onChange={e => setForm({ ...form, author: e.target.value })}
                    placeholder="Author name"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm focus:outline-none dark:text-white"
                  />
                </div>
              </div>

              <div className="p-5 border-t border-surface-100 dark:border-dark-border flex justify-end gap-3">
                <button
                  onClick={() => { setShowAddModal(false); resetForm(); }}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-bg rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdd}
                  disabled={uploading}
                  className="px-5 py-2 text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white rounded-xl flex items-center gap-2 disabled:opacity-60"
                >
                  {uploading ? 'Adding…' : <><Plus size={14} /> Add Video</>}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Video Player Modal ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedVideo && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 p-4 flex items-center justify-center"
            onClick={() => setSelectedVideo(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
              className="w-full max-w-4xl bg-white dark:bg-dark-surface rounded-2xl overflow-hidden shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200 dark:border-dark-border">
                <h2 className="font-semibold text-surface-900 dark:text-white truncate pr-4">{selectedVideo.title}</h2>
                <button onClick={() => setSelectedVideo(null)} className="p-2 text-surface-500 hover:text-surface-900 dark:hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="aspect-video bg-black flex justify-center items-center">
                {selectedVideo.embedUrl?.includes('.mp4') || selectedVideo.isLocal ? (
                  <video className="w-full h-full object-contain" src={selectedVideo.embedUrl || selectedVideo.url} autoPlay controls playsInline />
                ) : (
                  <iframe className="w-full h-full" src={selectedVideo.embedUrl} title={selectedVideo.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
                )}
              </div>
              <div className="px-5 py-4 flex justify-end">
                <a href={selectedVideo.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-primary-600 hover:text-primary-700">
                  <ExternalLink className="w-4 h-4" /> Open Source
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
