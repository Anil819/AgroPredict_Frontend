import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, Search, Plus, Heart, MessageCircle, Flag, Trash2,
  Upload, Send, ShieldAlert, EyeOff, Eye
} from 'lucide-react';
import { communityAPI, schemesAPI } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/components/Toast';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';

const CATEGORIES = [
  'Crop Advice',
  'Soil & Fertilizer',
  'Pest & Disease',
  'Irrigation',
  'Market & Prices',
  'Machinery & Tools',
  'Government Schemes',
  'Success Stories',
];

export default function AgroCommunity() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const showToast = useToast();
  const isAdmin = can('AGRO_COMMUNITY_ADMIN');

  const [posts, setPosts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [stateFilter, setStateFilter] = useState('All India');
  const [reportedOnly, setReportedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Create Post Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [postForm, setPostForm] = useState({
    title: '',
    content: '',
    category: 'Crop Advice',
    state: '',
    images: [],
  });
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingPost, setSavingPost] = useState(false);

  // Comments Drawer/Modal
  const [activePost, setActivePost] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  // Report / Delete
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    schemesAPI.locations()
      .then((res) => setLocations(res.data.locations || []))
      .catch(() => {});
  }, []);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await communityAPI.listPosts({
        search: search.trim() || undefined,
        category: category !== 'All' ? category : undefined,
        state: stateFilter !== 'All India' ? stateFilter : undefined,
        reported_only: (isAdmin && reportedOnly) || undefined,
        page,
        limit: 10,
      });
      setPosts(res.data.items || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to load discussions.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, stateFilter, reportedOnly, isAdmin, page, showToast]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await communityAPI.uploadImage(fd);
      setPostForm((p) => ({ ...p, images: [...p.images, res.data.url].slice(0, 4) }));
      showToast('Image uploaded.', 'success');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Upload failed.', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setSavingPost(true);
    try {
      await communityAPI.createPost({
        ...postForm,
        state: postForm.state || user?.state || '',
      });
      showToast('Discussion posted!', 'success');
      setCreateOpen(false);
      setPostForm({ title: '', content: '', category: 'Crop Advice', state: '', images: [] });
      fetchPosts();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to create post.', 'error');
    } finally {
      setSavingPost(false);
    }
  };

  const handleLike = async (post) => {
    try {
      const res = await communityAPI.toggleLike(post.id);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, isLiked: res.data.liked, likesCount: res.data.likesCount }
            : p
        )
      );
    } catch {
      showToast('Could not update like.', 'error');
    }
  };

  const openComments = async (post) => {
    setActivePost(post);
    setLoadingComments(true);
    try {
      const res = await communityAPI.listComments(post.id);
      setComments(res.data.items || []);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!activePost || !commentText.trim()) return;
    try {
      const res = await communityAPI.addComment(activePost.id, { content: commentText.trim() });
      setComments((prev) => [...prev, res.data]);
      setPosts((prev) =>
        prev.map((p) => (p.id === activePost.id ? { ...p, commentsCount: p.commentsCount + 1 } : p))
      );
      setCommentText('');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to post comment.', 'error');
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await communityAPI.reportPost(reportTarget.id, { reason: reportReason });
      showToast('Post reported for moderation.', 'success');
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Could not report post.', 'error');
    }
  };

  const handleModerate = async (post) => {
    const nextStatus = post.status === 'Active' ? 'Hidden' : 'Active';
    try {
      await communityAPI.moderatePost(post.id, { status: nextStatus });
      showToast(`Post marked ${nextStatus}.`, 'success');
      fetchPosts();
    } catch {
      showToast('Moderation failed.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await communityAPI.deletePost(deleteTarget.id);
      showToast('Post deleted.', 'success');
      setDeleteTarget(null);
      fetchPosts();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400">
            <Users size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              AgroCommunity — Farmer Discussion Forum
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ask farming questions, share crop photos, and learn from farmers across India.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => { setReportedOnly((v) => !v); setPage(1); }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                reportedOnly ? 'bg-red-600 text-white border-red-600' : 'bg-white dark:bg-dark-surface border-slate-200 dark:border-dark-border'
              }`}
            >
              <ShieldAlert size={15} /> Reported Only
            </button>
          )}
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold"
          >
            <Plus size={16} /> New Discussion
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-4 grid grid-cols-1 md:grid-cols-3 gap-3 shadow-sm">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search discussions & questions..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => { setCategory(e.target.value); setPage(1); }}
          className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={stateFilter}
          onChange={(e) => { setStateFilter(e.target.value); setPage(1); }}
          className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-sm"
        >
          <option value="All India">All India (28 States &amp; 8 UTs)</option>
          {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
        </select>
      </div>

      {/* Posts Feed */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl bg-white dark:bg-dark-surface animate-pulse" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          icon="Users"
          title="No discussions found"
          description="Start a new farming question or discussion to connect with the community."
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const isAuthor = post.authorId === user?.id;
            return (
              <div
                key={post.id}
                className="bg-white dark:bg-dark-surface rounded-2xl border border-slate-100 dark:border-dark-border p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                        {post.category}
                      </span>
                      {post.state && (
                        <span className="text-xs text-slate-500">{post.state}</span>
                      )}
                      {post.status === 'Hidden' && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">Hidden</span>
                      )}
                      {isAdmin && post.reportCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                          Reports: {post.reportCount}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{post.title}</h3>
                    <p className="text-xs text-slate-500">
                      Posted by <strong>{post.authorName}</strong> • {post.createdAt ? new Date(post.createdAt).toLocaleString() : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isAdmin && (
                      <button
                        onClick={() => handleModerate(post)}
                        title={post.status === 'Active' ? 'Hide Post' : 'Restore Post'}
                        className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                      >
                        {post.status === 'Active' ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    )}
                    {(isAuthor || isAdmin) && (
                      <button
                        onClick={() => setDeleteTarget(post)}
                        title="Delete Post"
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  {post.content}
                </p>

                {post.images?.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {post.images.map((url, idx) => (
                      <img key={idx} src={url} alt="post attachment" className="h-32 w-44 object-cover rounded-xl border" />
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-dark-border text-xs">
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => handleLike(post)}
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        post.isLiked ? 'text-red-600' : 'text-slate-600 dark:text-slate-300 hover:text-red-600'
                      }`}
                    >
                      <Heart size={16} className={post.isLiked ? 'fill-current' : ''} />
                      {post.likesCount} Likes
                    </button>
                    <button
                      onClick={() => openComments(post)}
                      className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:text-primary-600"
                    >
                      <MessageCircle size={16} />
                      {post.commentsCount} Comments
                    </button>
                  </div>

                  {!isAuthor && !isAdmin && (
                    <button
                      onClick={() => setReportTarget(post)}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-amber-600"
                    >
                      <Flag size={14} /> Report
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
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

      {/* Create Post Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Start a Community Discussion" size="lg">
        <form onSubmit={handleCreatePost} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium mb-1">Question / Title *</label>
            <input required minLength={4} value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} placeholder="e.g., Best organic control for wheat rust?" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={postForm.category} onChange={(e) => setPostForm({ ...postForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">State / UT (Optional)</label>
              <select value={postForm.state} onChange={(e) => setPostForm({ ...postForm, state: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border">
                <option value="">All India / Profile State</option>
                {locations.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Details *</label>
            <textarea required minLength={10} rows={4} value={postForm.content} onChange={(e) => setPostForm({ ...postForm, content: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          </div>
          <div>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-dark-bg cursor-pointer text-xs font-semibold">
              <Upload size={14} /> {uploadingImg ? 'Uploading...' : 'Attach Image'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} disabled={uploadingImg} />
            </label>
            {postForm.images.length > 0 && (
              <div className="flex gap-2 mt-2">
                {postForm.images.map((url, idx) => (
                  <img key={idx} src={url} alt="preview" className="w-12 h-12 rounded-lg object-cover border" />
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
            <button type="submit" disabled={savingPost} className="px-5 py-2 rounded-xl bg-primary-600 text-white text-xs font-semibold">
              {savingPost ? 'Posting...' : 'Publish Post'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Comments Modal */}
      <Modal isOpen={Boolean(activePost)} onClose={() => setActivePost(null)} title={activePost?.title || 'Comments'} size="lg">
        <div className="space-y-4 text-sm">
          <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
            {loadingComments ? (
              <p className="text-xs text-slate-400">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-slate-400">No comments yet. Be the first to reply!</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-100 dark:border-dark-border">
                  <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                    <strong>{c.authorName}</strong>
                    <div className="flex items-center gap-2">
                      <span>{c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}</span>
                      {(isAdmin || c.authorId === user?.id) && (
                        <button
                          onClick={async () => {
                            try {
                              await communityAPI.deleteComment(c.id);
                              setComments((prev) => prev.filter((item) => item.id !== c.id));
                              setPosts((prev) =>
                                prev.map((p) => (p.id === activePost.id ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) } : p))
                              );
                              showToast('Comment deleted.', 'success');
                            } catch {
                              showToast('Could not delete comment.', 'error');
                            }
                          }}
                          className="text-red-500 hover:text-red-700"
                          title="Delete comment"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{c.content}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              required
              minLength={2}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a helpful reply..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-primary-600 text-white font-semibold inline-flex items-center gap-1">
              <Send size={14} /> Reply
            </button>
          </form>
        </div>
      </Modal>

      {/* Report Modal */}
      <Modal isOpen={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Report Discussion" size="sm">
        <form onSubmit={handleReport} className="space-y-3 text-sm">
          <textarea required minLength={5} rows={3} placeholder="Describe why this content is inappropriate..." value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-bg border" />
          <button type="submit" className="w-full py-2 rounded-xl bg-amber-600 text-white font-semibold">Submit Report</button>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete Discussion" size="sm">
        <div className="space-y-4 text-sm">
          <p>Delete post <strong>{deleteTarget?.title}</strong>?</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">Cancel</button>
            <button onClick={handleDelete} className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold">Delete</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
