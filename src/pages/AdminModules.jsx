import React, { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Edit3, Plus, RefreshCw, Save, Trash2, XCircle } from 'lucide-react'
import {
  communityAPI,
  adminAPI,
  financeAPI,
  mandiAPI,
  marketplaceAPI,
  rentalAPI,
  schemesAPI,
  voiceAPI,
} from '@/services/api'

const fieldClass = 'w-full rounded-lg border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-bg px-3 py-2 text-sm text-slate-800 dark:text-white'
const buttonClass = 'inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-2 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-50'
const secondaryButtonClass = 'inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-dark-bg px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200'
const dangerButtonClass = 'inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700'

function useLiveData(loader, initial = null) {
  const [data, setData] = useState(initial)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await loader()
      setData(response.data)
    } catch (requestError) {
      setError(requestError.response?.data?.detail || requestError.message || 'Unable to load module data.')
    } finally {
      setLoading(false)
    }
  }, [loader])
  useEffect(() => { reload() }, [reload])
  return { data, setData, loading, error, reload }
}

function Notice({ error, message }) {
  if (!error && !message) return null
  return (
    <div role={error ? 'alert' : 'status'} className={`mb-4 rounded-lg border px-3 py-2 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300' : 'border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-900/20 dark:text-green-300'}`}>
      {error || message}
    </div>
  )
}

function ModuleShell({ title, children, reload, loading, error, message }) {
  return (
    <section className="p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
        <button type="button" className={secondaryButtonClass} disabled={loading} onClick={reload}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>
      <Notice error={error} message={message} />
      {children}
    </section>
  )
}

function DataTable({ columns, rows, empty = 'No records found.' }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 10
  const filtered = rows.filter(row => JSON.stringify(row).toLowerCase().includes(search.trim().toLowerCase()))
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visibleRows = filtered.slice((page - 1) * pageSize, page * pageSize)
  useEffect(() => { setPage(current => Math.min(current, totalPages)) }, [totalPages])
  return (
    <div className="overflow-x-auto rounded-xl border border-surface-100 dark:border-dark-border">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <input className={`${fieldClass} max-w-sm`} value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Search records…" />
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>{filtered.length} record(s)</span>
          <button type="button" className={secondaryButtonClass} disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</button>
          <span>{page} / {totalPages}</span>
          <button type="button" className={secondaryButtonClass} disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>Next</button>
        </div>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-dark-bg dark:text-slate-400">
          <tr>{columns.map(column => <th key={column.label} className="px-3 py-3">{column.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-surface-100 dark:divide-dark-border">
          {visibleRows.length ? visibleRows.map((row, index) => (
            <tr key={row.id || row._id || index} className="align-top text-slate-700 dark:text-slate-200">
              {columns.map(column => <td key={column.label} className="px-3 py-3">{column.render ? column.render(row) : (row[column.key] ?? '—')}</td>)}
            </tr>
          )) : <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-slate-400">{filtered.length ? 'No records on this page.' : empty}</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

function CategoryEditor({ title, categories, onSave }) {
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    const updated = [...new Set(value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))]
    if (!updated.length) return setError('At least one category is required.')
    setSaving(true)
    setError('')
    try {
      await onSave(updated)
      setValue('')
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Unable to save categories.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border">
      <h3 className="mb-2 font-semibold text-slate-800 dark:text-white">{title}</h3>
      <p className="mb-2 text-xs text-slate-500">Current: {categories.join(', ') || 'None'}</p>
      <div className="flex flex-wrap gap-2">
        <input className={`${fieldClass} min-w-64 flex-1`} value={value} onChange={event => setValue(event.target.value)} placeholder="Replace list (one category per line)" />
        <button type="button" className={buttonClass} disabled={saving} onClick={save}><Save size={13} /> Save</button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}

const blankScheme = {
  title: '', shortName: '', ministry: '', level: 'Central', applicableStates: ['All India'],
  applicableDistricts: ['All Districts'], category: 'General', description: '', benefits: '',
  subsidyDetails: '', eligibilitySummary: '', eligibilityRules: {}, requiredDocuments: [],
  applicationProcedure: [], officialUrl: '', status: 'Ongoing', deadline: '',
  verificationStatus: 'Unverified / Pending Review', lastVerifiedDate: '', sourceName: '',
  disclaimer: '', published: false,
}

function SchemesSection() {
  const loader = useCallback(() => schemesAPI.adminList(), [])
  const categoriesLoader = useCallback(() => schemesAPI.adminCategories(), [])
  const { data, loading, error, reload } = useLiveData(loader, { items: [] })
  const categories = useLiveData(categoriesLoader, { categories: [] })
  const [form, setForm] = useState(blankScheme)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [noticeTitle, setNoticeTitle] = useState('')
  const [noticeText, setNoticeText] = useState('')
  const [noticeTarget, setNoticeTarget] = useState('farmers')
  const [eligibilityRulesText, setEligibilityRulesText] = useState('{}')
  const rows = data?.items || []
  const refresh = () => Promise.all([reload(), categories.reload()])
  const setField = (key, value) => setForm(previous => ({ ...previous, [key]: value }))
  const save = async event => {
    event.preventDefault()
    setSaving(true); setActionError(''); setMessage('')
    let eligibilityRules
    try {
      eligibilityRules = JSON.parse(eligibilityRulesText || '{}')
      if (!eligibilityRules || typeof eligibilityRules !== 'object' || Array.isArray(eligibilityRules)) {
        throw new Error('Eligibility rules must be a JSON object.')
      }
    } catch (requestError) {
      setActionError(requestError.message || 'Eligibility rules must be valid JSON.')
      setSaving(false)
      return
    }
    const payload = {
      ...form,
      eligibilityRules,
      applicableStates: Array.isArray(form.applicableStates) ? form.applicableStates : form.applicableStates.split(',').map(value => value.trim()).filter(Boolean),
      applicableDistricts: Array.isArray(form.applicableDistricts) ? form.applicableDistricts : form.applicableDistricts.split(',').map(value => value.trim()).filter(Boolean),
      requiredDocuments: Array.isArray(form.requiredDocuments) ? form.requiredDocuments : form.requiredDocuments.split(/\r?\n/).map(value => value.trim()).filter(Boolean),
      applicationProcedure: Array.isArray(form.applicationProcedure) ? form.applicationProcedure : form.applicationProcedure.split(/\r?\n/).map(value => value.trim()).filter(Boolean),
    }
    try {
      if (editingId) await schemesAPI.update(editingId, payload)
      else await schemesAPI.create(payload)
      setForm(blankScheme); setEligibilityRulesText('{}'); setEditingId(null); setMessage('Scheme saved. New schemes remain unpublished until verified.')
      await reload()
    } catch (requestError) {
      setActionError(requestError.response?.data?.detail || 'Unable to save scheme.')
    } finally { setSaving(false) }
  }
  const remove = async scheme => {
    if (!window.confirm(`Delete “${scheme.title}”? This cannot be undone.`)) return
    try { await schemesAPI.remove(scheme.id); setMessage('Scheme deleted.'); await reload() }
    catch (requestError) { setActionError(requestError.response?.data?.detail || 'Unable to delete scheme.') }
  }
  const verifyAndPublish = async scheme => {
    const verified = scheme.verificationStatus === 'Verified Official'
    try {
      await schemesAPI.update(scheme.id, {
        verificationStatus: verified ? 'Unverified / Pending Review' : 'Verified Official',
        lastVerifiedDate: verified ? '' : new Date().toISOString().slice(0, 10),
        published: !verified,
      })
      setMessage(verified ? 'Scheme returned to pending review and unpublished.' : 'Scheme verified and published.')
      await reload()
    } catch (requestError) { setActionError(requestError.response?.data?.detail || 'Unable to update verification.') }
  }
  const sendNotification = async event => {
    event.preventDefault()
    try {
      const response = await schemesAPI.sendAdminNotification({ title: noticeTitle, message: noticeText, target: noticeTarget })
      setMessage(`Scheme notice sent to ${response.data.recipientsCount} accounts.`)
      setNoticeTitle(''); setNoticeText('')
    } catch (requestError) { setActionError(requestError.response?.data?.detail || 'Unable to send scheme notification.') }
  }
  const text = (key, label, required = false, type = 'text') => (
    <label key={key} className="text-xs font-semibold text-slate-600 dark:text-slate-300">{label}
      <input required={required} type={type} className={`${fieldClass} mt-1`} value={form[key] || ''} onChange={event => setField(key, event.target.value)} />
    </label>
  )
  return (
    <ModuleShell title="AgroSahay — Scheme Management" reload={refresh} loading={loading} error={error || categories.error || actionError} message={message}>
      <CategoryEditor title="Scheme categories" categories={categories.data?.categories || []} onSave={async next => { await schemesAPI.saveAdminCategories(next); await categories.reload() }} />
      <form onSubmit={sendNotification} className="grid gap-2 rounded-xl border border-surface-100 p-4 dark:border-dark-border md:grid-cols-3">
        <h3 className="font-semibold md:col-span-3">Scheme notification</h3>
        <input required minLength={3} maxLength={120} className={fieldClass} value={noticeTitle} onChange={event => setNoticeTitle(event.target.value)} placeholder="Notification title" />
        <input required minLength={5} maxLength={2000} className={fieldClass} value={noticeText} onChange={event => setNoticeText(event.target.value)} placeholder="Message for farmers" />
        <div className="flex gap-2"><select className={fieldClass} value={noticeTarget} onChange={event => setNoticeTarget(event.target.value)}><option value="farmers">Farmers</option><option value="all">All active users</option></select><button className={buttonClass}>Send</button></div>
      </form>
      <form onSubmit={save} className="grid gap-3 rounded-xl border border-surface-100 p-4 dark:border-dark-border md:grid-cols-2">
        {text('title', 'Scheme title', true)}
        {text('shortName', 'Short name')}
        {text('ministry', 'Ministry / authority', true)}
        {text('category', 'Category', true)}
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Government level
          <select className={`${fieldClass} mt-1`} value={form.level} onChange={event => setField('level', event.target.value)}><option>Central</option><option>State</option><option>Union Territory</option></select>
        </label>
        {text('applicableStates', 'Applicable states (comma-separated)', false)}
        {text('officialUrl', 'Official application URL', true, 'url')}
        {text('deadline', 'Deadline')}
        {text('sourceName', 'Information source')}
        {text('status', 'Scheme status')}
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Description<textarea required minLength={10} className={`${fieldClass} mt-1`} rows={3} value={form.description} onChange={event => setField('description', event.target.value)} /></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Benefits<textarea required minLength={5} className={`${fieldClass} mt-1`} rows={3} value={form.benefits} onChange={event => setField('benefits', event.target.value)} /></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Eligibility summary<textarea required minLength={5} className={`${fieldClass} mt-1`} rows={3} value={form.eligibilitySummary} onChange={event => setField('eligibilitySummary', event.target.value)} /></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Eligibility rules (JSON)<textarea className={`${fieldClass} mt-1 font-mono`} rows={3} value={eligibilityRulesText} onChange={event => setEligibilityRulesText(event.target.value)} /></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Required documents (one per line)<textarea className={`${fieldClass} mt-1`} rows={3} value={Array.isArray(form.requiredDocuments) ? form.requiredDocuments.join('\n') : form.requiredDocuments} onChange={event => setField('requiredDocuments', event.target.value)} /></label>
        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Application steps (one per line)<textarea className={`${fieldClass} mt-1`} rows={3} value={Array.isArray(form.applicationProcedure) ? form.applicationProcedure.join('\n') : form.applicationProcedure} onChange={event => setField('applicationProcedure', event.target.value)} /></label>
        <div className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={event => setField('published', event.target.checked)} /> Publish (requires verified official source and date)</div>
        <div className="flex items-center gap-2 md:col-span-2">
          <button className={buttonClass} disabled={saving}><Save size={13} /> {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add scheme'}</button>
          {editingId && <button type="button" className={secondaryButtonClass} onClick={() => { setForm(blankScheme); setEligibilityRulesText('{}'); setEditingId(null) }}>Cancel edit</button>}
        </div>
      </form>
      <DataTable columns={[
        { label: 'Scheme', render: item => <><strong>{item.title}</strong><div className="text-xs text-slate-500">{item.level} · {item.category}</div></> },
        { label: 'Status', render: item => <>{item.published ? 'Published' : 'Unpublished'} · {item.verificationStatus}<div className="text-xs text-slate-500">Verified: {item.lastVerifiedDate || 'Never'}</div></> },
        { label: 'Deadline', key: 'deadline' },
        { label: 'Actions', render: item => <div className="flex flex-wrap gap-1"><button className={secondaryButtonClass} onClick={() => { setForm(item); setEligibilityRulesText(JSON.stringify(item.eligibilityRules || {}, null, 2)); setEditingId(item.id) }}><Edit3 size={12} /> Edit</button><button className={buttonClass} onClick={() => verifyAndPublish(item)}>{item.verificationStatus === 'Verified Official' ? 'Unpublish' : 'Verify & publish'}</button><button className={dangerButtonClass} onClick={() => remove(item)}><Trash2 size={12} /></button></div> },
      ]} rows={rows} />
    </ModuleShell>
  )
}

const blankMandiRecord = {
  state: '', district: '', market: '', commodity: '', variety: '', grade: '',
  arrivalDate: new Date().toISOString().slice(0, 10), minPrice: '', modalPrice: '', maxPrice: '',
  sourceName: 'AGMARKNET', sourceUrl: 'https://agmarknet.gov.in/',
}

function MandiSection() {
  const recordsLoader = useCallback(() => mandiAPI.adminRecords({ page: 1, limit: 100 }), [])
  const sourceLoader = useCallback(() => mandiAPI.sourceConfig(), [])
  const syncLoader = useCallback(() => mandiAPI.syncHistory({ limit: 50 }), [])
  const statsLoader = useCallback(() => mandiAPI.adminStats(), [])
  const records = useLiveData(recordsLoader, { items: [] })
  const source = useLiveData(sourceLoader, {})
  const sync = useLiveData(syncLoader, { items: [] })
  const stats = useLiveData(statsLoader, {})
  const [form, setForm] = useState(blankMandiRecord)
  const [editingId, setEditingId] = useState(null)
  const [resourceId, setResourceId] = useState('')
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const reload = () => Promise.all([records.reload(), source.reload(), sync.reload(), stats.reload()])
  useEffect(() => { if (source.data?.resourceId) setResourceId(source.data.resourceId) }, [source.data?.resourceId])
  const saveRecord = async event => {
    event.preventDefault(); setActionError(''); setMessage('')
    const payload = { ...form, minPrice: Number(form.minPrice), modalPrice: Number(form.modalPrice), maxPrice: Number(form.maxPrice) }
    try {
      if (editingId) await mandiAPI.updateAdminRecord(editingId, payload)
      else await mandiAPI.createAdminRecord(payload)
      setForm(blankMandiRecord); setEditingId(null); setMessage('Saved as an unverified admin record; it is not shown as live market data.')
      await reload()
    } catch (requestError) { setActionError(requestError.response?.data?.detail || 'Unable to save price record.') }
  }
  const importRecords = async () => {
    setActionError(''); setMessage('')
    try {
      const rows = JSON.parse(importText)
      if (!Array.isArray(rows)) throw new Error('Import JSON must be an array of records.')
      const response = await mandiAPI.importAdminRecords(rows)
      setMessage(`${response.data.imported} record(s) imported as unverified.`); setImportText(''); await reload()
    } catch (requestError) { setActionError(requestError.response?.data?.detail || requestError.message || 'Unable to import records.') }
  }
  const saveSource = async () => {
    try { await mandiAPI.saveSourceConfig({ resourceId }); setMessage('Official data source settings saved; API keys remain server-side.'); await reload() }
    catch (requestError) { setActionError(requestError.response?.data?.detail || 'Unable to save source configuration.') }
  }
  return (
    <ModuleShell title="AgroMandi — Price Data & Synchronization" reload={reload} loading={records.loading} error={records.error || source.error || sync.error || actionError} message={message}>
      <div className="grid gap-3 sm:grid-cols-3">
        {[['Live history records', stats.data?.historySnapshots], ['Admin-only imported records', stats.data?.adminPriceRecords], ['Pending source verification', stats.data?.pendingVerification]].map(([label, count]) => <div key={label} className="rounded-xl border border-surface-100 p-4 dark:border-dark-border"><p className="text-xl font-bold">{count ?? '—'}</p><p className="text-xs text-slate-500">{label}</p></div>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border">
          <h3 className="mb-2 font-semibold">Official API configuration</h3>
          <p className="mb-2 text-xs text-slate-500">API key: {source.data?.apiKeyConfigured ? 'Configured on server' : 'Not configured'}; keys are never returned by this API.</p>
          <div className="flex gap-2"><input className={fieldClass} value={resourceId} onChange={event => setResourceId(event.target.value)} aria-label="data.gov.in resource ID" /><button className={buttonClass} onClick={saveSource}><Save size={13} /> Save</button></div>
        </div>
        <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border">
          <h3 className="mb-2 font-semibold">Import authorized source data</h3>
          <p className="mb-2 text-xs text-slate-500">Paste a JSON array with sourceName and sourceUrl per row. Imported records stay unverified and separate from live AGMARKNET data.</p>
          <textarea className={fieldClass} rows={4} value={importText} onChange={event => setImportText(event.target.value)} placeholder='[{"state":"...","district":"...","market":"...","commodity":"...","arrivalDate":"YYYY-MM-DD","minPrice":1,"modalPrice":2,"maxPrice":3,"sourceName":"...","sourceUrl":"https://..."}]' />
          <button className={`${buttonClass} mt-2`} onClick={importRecords}><Plus size={13} /> Import up to 500</button>
        </div>
      </div>
      <form onSubmit={saveRecord} className="grid gap-2 rounded-xl border border-surface-100 p-4 dark:border-dark-border sm:grid-cols-2 lg:grid-cols-4">
        <h3 className="font-semibold sm:col-span-2 lg:col-span-4">{editingId ? 'Edit price record' : 'Add price record (unverified)'}</h3>
        {Object.keys(blankMandiRecord).map(key => <label key={key} className="text-xs text-slate-500">{key}<input required className={`${fieldClass} mt-1`} type={['minPrice', 'maxPrice', 'modalPrice'].includes(key) ? 'number' : key === 'arrivalDate' ? 'date' : 'text'} step={['minPrice', 'maxPrice', 'modalPrice'].includes(key) ? '0.01' : undefined} value={form[key]} onChange={event => setForm(previous => ({ ...previous, [key]: event.target.value }))} /></label>)}
        <div className="flex items-end gap-2"><button className={buttonClass}><Save size={13} /> Save</button>{editingId && <button type="button" className={secondaryButtonClass} onClick={() => { setForm(blankMandiRecord); setEditingId(null) }}>Cancel</button>}</div>
      </form>
      <DataTable columns={[
        { label: 'Market / Commodity', render: item => <>{item.market} · {item.commodity}<div className="text-xs text-slate-500">{item.district}, {item.state}</div></> },
        { label: 'Prices (INR/quintal)', render: item => `${item.minPrice} / ${item.modalPrice} / ${item.maxPrice}` },
        { label: 'Source status', render: item => <>{item.verificationStatus}<div><a className="text-primary-600 underline" href={item.sourceUrl} target="_blank" rel="noreferrer">{item.sourceName}</a></div></> },
        { label: 'Actions', render: item => <div className="flex flex-wrap gap-1"><button className={secondaryButtonClass} onClick={() => { setForm(item); setEditingId(item.id) }}><Edit3 size={12} /> Edit</button>{item.verificationStatus !== 'Verified Source' && <button className={buttonClass} onClick={async () => { try { await mandiAPI.verifyAdminRecord(item.id); setMessage('Source marked verified for admin review; record remains outside the live feed.'); await reload() } catch (e) { setActionError(e.response?.data?.detail || 'Verification failed.') } }}>Verify source</button>}<button className={dangerButtonClass} onClick={async () => { if (!window.confirm('Delete this price record?')) return; try { await mandiAPI.deleteAdminRecord(item.id); await reload() } catch (e) { setActionError(e.response?.data?.detail || 'Delete failed.') } }}><Trash2 size={12} /></button></div> },
      ]} rows={records.data?.items || []} />
      <div><h3 className="mb-2 font-semibold">Synchronization history and API errors</h3><DataTable columns={[{ label: 'Time', key: 'createdAt' }, { label: 'Status', key: 'status' }, { label: 'Error type', key: 'errorType' }, { label: 'Records', key: 'recordCount' }]} rows={sync.data?.items || []} /></div>
    </ModuleShell>
  )
}

function MarketplaceSection() {
  const [reportedOnly, setReportedOnly] = useState(false)
  const loader = useCallback(() => marketplaceAPI.list({ status: 'All', reported_only: reportedOnly, page: 1, limit: 50 }), [reportedOnly])
  const statsLoader = useCallback(() => marketplaceAPI.adminStats(), [])
  const reportsLoader = useCallback(() => marketplaceAPI.adminReports(), [])
  const categoriesLoader = useCallback(() => marketplaceAPI.categories(), [])
  const listings = useLiveData(loader, { items: [] })
  const stats = useLiveData(statsLoader, {})
  const reports = useLiveData(reportsLoader, { items: [] })
  const categories = useLiveData(categoriesLoader, { categories: [] })
  const [editId, setEditId] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const reload = () => Promise.all([listings.reload(), stats.reload(), reports.reload(), categories.reload()])
  const moderate = async (item, status) => {
    try { await marketplaceAPI.moderate(item.id, { status, moderationNote: status === 'Approved' ? '' : 'Reviewed by marketplace moderation.' }); setMessage(`Listing ${status.toLowerCase()}.`); await reload() }
    catch (e) { setActionError(e.response?.data?.detail || 'Moderation failed.') }
  }
  const saveEdit = async () => {
    try { await marketplaceAPI.update(editId, editForm); setEditId(null); setMessage('Listing updated.'); await reload() }
    catch (e) { setActionError(e.response?.data?.detail || 'Listing update failed.') }
  }
  const remove = async item => {
    if (!window.confirm(`Remove listing “${item.cropName}”?`)) return
    try { await marketplaceAPI.remove(item.id); setMessage('Listing removed.'); await reload() }
    catch (e) { setActionError(e.response?.data?.detail || 'Delete failed.') }
  }
  const setCategories = async next => { await marketplaceAPI.saveCategories(next); await categories.reload() }
  return (
    <ModuleShell title="AgroMarket — Listings & Reports" reload={reload} loading={listings.loading} error={listings.error || stats.error || reports.error || categories.error || actionError} message={message}>
      <div className="grid gap-3 sm:grid-cols-3">{[['Listings', stats.data?.totalListings], ['Pending approvals', stats.data?.pendingListings], ['Reported listings', stats.data?.reportedListings]].map(([label, value]) => <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border" key={label}><p className="text-xl font-bold">{value ?? '—'}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
      <CategoryEditor title="Marketplace categories" categories={categories.data?.categories || []} onSave={setCategories} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reportedOnly} onChange={event => setReportedOnly(event.target.checked)} /> Show reported listings only</label>
      {editId && <div className="grid gap-2 rounded-xl border border-surface-100 p-4 dark:border-dark-border sm:grid-cols-2"><h3 className="font-semibold sm:col-span-2">Edit Listing</h3>{['cropName', 'category', 'expectedPrice', 'description'].map(key => <label key={key} className="text-xs">{key}<input className={`${fieldClass} mt-1`} value={editForm[key] ?? ''} onChange={event => setEditForm(previous => ({ ...previous, [key]: key === 'expectedPrice' ? Number(event.target.value) : event.target.value }))} /></label>)}<button className={buttonClass} onClick={saveEdit}><Save size={13} /> Save</button><button className={secondaryButtonClass} onClick={() => setEditId(null)}>Cancel</button></div>}
      <DataTable columns={[
        { label: 'Listing / Seller', render: item => <><strong>{item.cropName}</strong> · {item.category}<div className="text-xs text-slate-500">{item.sellerName} · {item.sellerId}</div></> },
        { label: 'Price / Location', render: item => <>₹{item.expectedPrice} {item.priceUnit}<div className="text-xs text-slate-500">{item.district}, {item.state}</div></> },
        { label: 'Status / Reports', render: item => `${item.status} · ${item.reportCount || 0}` },
        { label: 'Actions', render: item => <div className="flex flex-wrap gap-1">{item.status !== 'Approved' && <button className={buttonClass} onClick={() => moderate(item, 'Approved')}><CheckCircle2 size={12} /> Approve</button>}<button className={secondaryButtonClass} onClick={() => moderate(item, 'Rejected')}><XCircle size={12} /> Reject</button><button className={dangerButtonClass} onClick={() => moderate(item, 'Blocked')}>Block</button><button className={secondaryButtonClass} onClick={() => { setEditId(item.id); setEditForm({ cropName: item.cropName, category: item.category, expectedPrice: item.expectedPrice, description: item.description }) }}><Edit3 size={12} /> Edit</button><button className={dangerButtonClass} onClick={() => remove(item)}><Trash2 size={12} /></button></div> },
      ]} rows={listings.data?.items || []} />
      <div><h3 className="mb-2 font-semibold">Reported listing complaints</h3><DataTable columns={[{ label: 'Listing ID', key: 'listingId' }, { label: 'Reason', key: 'reason' }, { label: 'Reported', key: 'createdAt' }]} rows={reports.data?.items || []} /></div>
      <div><h3 className="mb-2 font-semibold">Buyer / seller activity</h3><p className="text-sm text-slate-600 dark:text-slate-300">{stats.data?.sellerAccounts ?? 0} seller accounts · {stats.data?.buyerAccounts ?? 0} buyer accounts · {stats.data?.enquiries ?? 0} enquiries</p></div>
    </ModuleShell>
  )
}

function RentalSection() {
  const equipmentLoader = useCallback(() => rentalAPI.listEquipment({ page: 1, limit: 50 }), [])
  const bookingsLoader = useCallback(() => rentalAPI.listBookings({ role: 'all' }), [])
  const categoriesLoader = useCallback(() => rentalAPI.categories(), [])
  const reportsLoader = useCallback(() => rentalAPI.reports(), [])
  const equipment = useLiveData(equipmentLoader, { items: [] })
  const bookings = useLiveData(bookingsLoader, { items: [] })
  const categories = useLiveData(categoriesLoader, { categories: [] })
  const reports = useLiveData(reportsLoader, { items: [] })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pendingActionId, setPendingActionId] = useState(null)
  const reload = () => Promise.all([equipment.reload(), bookings.reload(), categories.reload(), reports.reload()])
  const setBooking = async (booking, status) => {
    setPendingActionId(booking.id)
    try { await rentalAPI.updateBookingStatus(booking.id, { status }); setMessage(`Booking ${status.toLowerCase()}.`); await bookings.reload() }
    catch (e) { setError(e.response?.data?.detail || 'Booking status update failed.') }
    finally { setPendingActionId(null) }
  }
  const toggleApproval = async (item, approved) => {
    setPendingActionId(item.id)
    try { await rentalAPI.adminToggle(item.id, approved); setMessage(approved ? 'Equipment listing approved.' : 'Equipment listing suspended.'); await equipment.reload() }
    catch (e) { setError(e.response?.data?.detail || 'Equipment update failed.') }
    finally { setPendingActionId(null) }
  }
  const ownerAction = async (item, verified) => {
    setPendingActionId(`verify:${item.ownerId}`)
    try { await rentalAPI.verifyOwner(item.ownerId, verified); setMessage(verified ? 'Equipment owner verified.' : 'Owner verification revoked.'); await equipment.reload() }
    catch (e) { setError(e.response?.data?.detail || 'Owner verification failed.') }
    finally { setPendingActionId(null) }
  }
  const suspendOwner = async item => {
    if (!window.confirm(`Suspend owner ${item.ownerName}? This disables their rental listings.`)) return
    setPendingActionId(`suspend:${item.ownerId}`)
    try { await rentalAPI.suspendOwner(item.ownerId); setMessage('Owner and their rental listings suspended.'); await equipment.reload() }
    catch (e) { setError(e.response?.data?.detail || 'Owner suspension failed.') }
    finally { setPendingActionId(null) }
  }
  const setCategories = async next => { await rentalAPI.saveCategories(next); await categories.reload() }
  return (
    <ModuleShell title="AgroRent — Equipment & Bookings" reload={reload} loading={equipment.loading} error={equipment.error || bookings.error || categories.error || reports.error || error} message={message}>
      <CategoryEditor title="Equipment categories" categories={categories.data?.categories || []} onSave={setCategories} />
      <div><h3 className="mb-2 font-semibold">Equipment listings</h3><DataTable columns={[
        { label: 'Equipment / Owner', render: item => <><strong>{item.name}</strong> · {item.category}<div className="text-xs text-slate-500">{item.ownerName} · {item.ownerId}</div></> },
        { label: 'Listing / Owner state', render: item => `Listing ${item.adminApproved ? 'Approved' : 'Pending'} · Owner ${item.ownerVerified ? 'Verified' : 'Unverified'}` },
        { label: 'Actions', render: item => <div className="flex flex-wrap gap-1"><button disabled={pendingActionId === item.id} className={buttonClass} onClick={() => toggleApproval(item, !item.adminApproved)}>{pendingActionId === item.id ? 'Updating…' : item.adminApproved ? 'Suspend listing' : 'Approve listing'}</button><button disabled={pendingActionId === `verify:${item.ownerId}`} className={secondaryButtonClass} onClick={() => ownerAction(item, !item.ownerVerified)}>{pendingActionId === `verify:${item.ownerId}` ? 'Updating…' : item.ownerVerified ? 'Revoke owner verification' : 'Verify owner'}</button><button disabled={pendingActionId === `suspend:${item.ownerId}`} className={dangerButtonClass} onClick={() => suspendOwner(item)}>{pendingActionId === `suspend:${item.ownerId}` ? 'Suspending…' : 'Suspend owner'}</button></div> },
      ]} rows={equipment.data?.items || []} /></div>
      <div><h3 className="mb-2 font-semibold">Rental requests</h3><DataTable columns={[
        { label: 'Equipment', key: 'equipmentName' }, { label: 'Owner / Renter', render: item => `${item.ownerName} / ${item.renterName}` },
        { label: 'Dates / Status', render: item => `${item.startDate} – ${item.endDate} · ${item.status}` },
        { label: 'Actions', render: item => <div className="flex flex-wrap gap-1">{['Approved', 'Rejected', 'Completed', 'Cancelled'].filter(status => status !== item.status).map(status => <button key={status} disabled={pendingActionId === item.id} className={`${status === 'Rejected' || status === 'Cancelled' ? dangerButtonClass : secondaryButtonClass} disabled:opacity-50`} onClick={() => setBooking(item, status)}>{pendingActionId === item.id ? 'Updating…' : status}</button>)}</div> },
      ]} rows={bookings.data?.items || []} /></div>
      <div><h3 className="mb-2 font-semibold">Reported equipment</h3><DataTable columns={[{ label: 'Equipment ID', key: 'equipmentId' }, { label: 'Reason', key: 'reason' }, { label: 'Reported', key: 'createdAt' }]} rows={reports.data?.items || []} /></div>
    </ModuleShell>
  )
}

function FinanceSection() {
  const overviewLoader = useCallback(() => financeAPI.adminOverview(), [])
  const settingsLoader = useCallback(() => financeAPI.adminSettings(), [])
  const overview = useLiveData(overviewLoader, { totals: {} })
  const settings = useLiveData(settingsLoader, { expenseCategories: [], incomeCategories: [], reportSettings: {} })
  const [expenseText, setExpenseText] = useState('')
  const [incomeText, setIncomeText] = useState('')
  const [reportText, setReportText] = useState('{}')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    setExpenseText((settings.data?.expenseCategories || []).join('\n'))
    setIncomeText((settings.data?.incomeCategories || []).join('\n'))
    setReportText(JSON.stringify(settings.data?.reportSettings || {}, null, 2))
  }, [settings.data])
  const reload = () => Promise.all([overview.reload(), settings.reload()])
  const save = async () => {
    setError(''); setMessage('')
    try {
      const categories = value => value.split(/\r?\n/).map(item => item.trim()).filter(Boolean)
      await financeAPI.saveAdminSettings({
        expenseCategories: categories(expenseText),
        incomeCategories: categories(incomeText),
        reportSettings: JSON.parse(reportText),
      })
      setMessage('Finance module settings saved. Farmer transaction details and amounts are not accessible here.')
      await settings.reload()
    } catch (e) { setError(e.response?.data?.detail || e.message || 'Settings update failed.') }
  }
  const totals = overview.data?.totals || {}
  return (
    <ModuleShell title="AgroFinance — Privacy-Safe Management" reload={reload} loading={overview.loading} error={overview.error || settings.error || error} message={message}>
      <div className="grid gap-3 sm:grid-cols-3">{[['Financial entries (count only)', totals.totalEntries], ['Participating farmer accounts', totals.uniqueFarmers], ['Entries today', totals.entriesToday]].map(([label, value]) => <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border" key={label}><p className="text-xl font-bold">{value ?? '—'}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200"><AlertTriangle size={16} className="mr-2 inline" />Individual farmer records, names, notes, and amounts are intentionally unavailable to admins.</div>
      <div className="grid gap-4 md:grid-cols-2">
        {[['Expense categories', expenseText, setExpenseText], ['Income categories', incomeText, setIncomeText]].map(([label, value, setter]) => <label key={label} className="text-xs font-semibold">{label}<textarea className={`${fieldClass} mt-1`} rows={7} value={value} onChange={event => setter(event.target.value)} /></label>)}
      </div>
      <label className="block text-xs font-semibold">Financial report settings (JSON)<textarea className={`${fieldClass} mt-1 font-mono`} rows={5} value={reportText} onChange={event => setReportText(event.target.value)} /></label>
      <button className={buttonClass} onClick={save}><Save size={13} /> Save finance settings</button>
    </ModuleShell>
  )
}

function CommunitySection() {
  const postsLoader = useCallback(() => communityAPI.listPosts({ page: 1, limit: 50 }), [])
  const reportsLoader = useCallback(() => communityAPI.adminReports(), [])
  const commentsLoader = useCallback(() => communityAPI.adminComments(), [])
  const settingsLoader = useCallback(() => communityAPI.adminSettings(), [])
  const posts = useLiveData(postsLoader, { items: [] })
  const reports = useLiveData(reportsLoader, { items: [] })
  const comments = useLiveData(commentsLoader, { items: [] })
  const settings = useLiveData(settingsLoader, { categories: [], guidelines: '' })
  const [guidelines, setGuidelines] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => setGuidelines(settings.data?.guidelines || ''), [settings.data?.guidelines])
  const reload = () => Promise.all([posts.reload(), reports.reload(), comments.reload(), settings.reload()])
  const moderate = async (post, status) => {
    try { await communityAPI.moderatePost(post.id, { status }); setMessage(`Post ${status.toLowerCase()}.`); await posts.reload() }
    catch (e) { setError(e.response?.data?.detail || 'Post moderation failed.') }
  }
  const saveSettings = async categories => {
    try { await communityAPI.saveAdminSettings({ categories, guidelines }); await settings.reload(); setMessage('Community policy settings saved.') }
    catch (e) { setError(e.response?.data?.detail || 'Unable to save community settings.') }
  }
  return (
    <ModuleShell title="AgroCommunity — Moderation & Complaints" reload={reload} loading={posts.loading} error={posts.error || reports.error || comments.error || settings.error || error} message={message}>
      <CategoryEditor title="Discussion categories" categories={settings.data?.categories || []} onSave={saveSettings} />
      <label className="block text-xs font-semibold">Community guidelines<textarea className={`${fieldClass} mt-1`} rows={4} value={guidelines} onChange={event => setGuidelines(event.target.value)} /></label>
      <button className={buttonClass} onClick={() => saveSettings(settings.data?.categories || [])}><Save size={13} /> Save guidelines</button>
      <div><h3 className="mb-2 font-semibold">Posts and reported images</h3><DataTable columns={[
        { label: 'Post / Author', render: item => <><strong>{item.title}</strong><div className="text-xs text-slate-500">{item.authorName} · {item.authorId}</div></> },
        { label: 'Category / Reports', render: item => <>{item.category} · {item.reportCount || 0}<div className="flex gap-1">{(item.images || []).map(image => <a key={image} href={image} target="_blank" rel="noreferrer" className="text-primary-600 underline">Image</a>)}</div></> },
        { label: 'Status / Actions', render: item => <div><div>{item.status}</div><div className="flex flex-wrap gap-1">{['Active', 'Rejected', 'Hidden'].map(status => <button key={status} className={status === 'Rejected' || status === 'Hidden' ? dangerButtonClass : buttonClass} onClick={() => moderate(item, status)}>{status}</button>)}<button className={dangerButtonClass} onClick={async () => { if (!window.confirm(`Suspend ${item.authorName}?`)) return; try { await communityAPI.suspendUser(item.authorId); setMessage('Community user suspended.'); } catch (e) { setError(e.response?.data?.detail || 'User suspension failed.') } }}>Suspend author</button><button className={dangerButtonClass} onClick={async () => { if (!window.confirm('Delete this post and its comments?')) return; try { await communityAPI.deletePost(item.id); setMessage('Post deleted.'); await posts.reload() } catch (e) { setError(e.response?.data?.detail || 'Delete failed.') } }}>Delete</button></div></div> },
      ]} rows={posts.data?.items || []} /></div>
      <div><h3 className="mb-2 font-semibold">User complaints / reports</h3><DataTable columns={[{ label: 'Post ID', key: 'postId' }, { label: 'Complaint', key: 'reason' }, { label: 'Reported', key: 'createdAt' }]} rows={reports.data?.items || []} /></div>
      <div><h3 className="mb-2 font-semibold">Comments</h3><DataTable columns={[
        { label: 'Post ID', key: 'postId' }, { label: 'Comment', key: 'content' }, { label: 'Author', key: 'authorName' },
        { label: 'Action', render: item => <button className={dangerButtonClass} onClick={async () => { if (!window.confirm('Delete this comment?')) return; try { await communityAPI.deleteComment(item.id); setMessage('Comment deleted.'); await comments.reload() } catch (e) { setError(e.response?.data?.detail || 'Delete failed.') } }}>Delete</button> },
      ]} rows={comments.data?.items || []} /></div>
    </ModuleShell>
  )
}

const commandOptions = [
  ['dashboard', 'Dashboard'], ['crop-prediction', 'Crop prediction'], ['soil-analysis', 'Soil analysis'],
  ['weather', 'Weather'], ['disease-detection', 'Disease detection'], ['yield-prediction', 'Yield prediction'],
  ['irrigation', 'Irrigation'], ['profit-prediction', 'Profit prediction'], ['agrosahay', 'AgroSahay'],
  ['agromandi', 'AgroMandi'], ['agrofinance', 'AgroFinance'], ['agromarket', 'AgroMarket'],
  ['agrorent', 'AgroRent'], ['agrocommunity', 'AgroCommunity'],
]
const voiceLanguages = ['Hindi', 'English', 'Marathi', 'Punjabi', 'Gujarati', 'Tamil', 'Telugu', 'Bengali']

function VoiceSection() {
  const settingsLoader = useCallback(() => voiceAPI.adminSettings(), [])
  const usageLoader = useCallback(() => voiceAPI.usage(), [])
  const errorsLoader = useCallback(() => voiceAPI.errors(), [])
  const settings = useLiveData(settingsLoader, {})
  const usage = useLiveData(usageLoader, {})
  const errors = useLiveData(errorsLoader, { items: [] })
  const [form, setForm] = useState({ enabled: false, supportedLanguages: [], sttProvider: 'browser', ttsProvider: 'browser', commands: [], assistantSettings: { autoSpeak: true, welcomeMessage: '' } })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (settings.data?.supportedLanguages) setForm({
      enabled: settings.data.enabled,
      supportedLanguages: settings.data.supportedLanguages,
      sttProvider: settings.data.sttProvider,
      ttsProvider: settings.data.ttsProvider,
      commands: settings.data.commands,
      assistantSettings: settings.data.assistantSettings || { autoSpeak: true, welcomeMessage: '' },
    })
  }, [settings.data])
  const reload = () => Promise.all([settings.reload(), usage.reload(), errors.reload()])
  const toggleItem = (key, value) => setForm(previous => ({ ...previous, [key]: previous[key].includes(value) ? previous[key].filter(item => item !== value) : [...previous[key], value] }))
  const save = async () => {
    try { await voiceAPI.saveAdminSettings(form); setMessage('AgroVoice settings saved. API credentials are only configured through server environment variables.'); await reload() }
    catch (e) { setError(e.response?.data?.detail || 'Unable to save voice settings.') }
  }
  return (
    <ModuleShell title="AgroVoice — Voice Services" reload={reload} loading={settings.loading} error={settings.error || usage.error || errors.error || error} message={message}>
      <div className="grid gap-3 sm:grid-cols-3">{[['Usage events', usage.data?.total], ['Errors', usage.data?.errors], ['STT API secret', settings.data?.sttApiKeyConfigured ? 'Configured' : 'Not configured']].map(([label, value]) => <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border" key={label}><p className="text-xl font-bold">{value ?? '—'}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
      <div className="rounded-xl border border-surface-100 p-4 dark:border-dark-border">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.enabled} onChange={event => setForm(previous => ({ ...previous, enabled: event.target.checked }))} /> Enable AgroVoice</label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {['sttProvider', 'ttsProvider'].map(key => <label key={key} className="text-xs font-semibold">{key === 'sttProvider' ? 'Speech-to-text provider' : 'Text-to-speech provider'}<select className={`${fieldClass} mt-1`} value={form[key]} onChange={event => setForm(previous => ({ ...previous, [key]: event.target.value }))}><option value="browser">Browser native provider</option><option value="disabled">Disabled</option></select></label>)}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.assistantSettings.autoSpeak} onChange={event => setForm(previous => ({ ...previous, assistantSettings: { ...previous.assistantSettings, autoSpeak: event.target.checked } }))} /> Speak assistant responses automatically</label>
          <label className="text-xs font-semibold">Assistant welcome message<input maxLength={500} className={`${fieldClass} mt-1`} value={form.assistantSettings.welcomeMessage || ''} onChange={event => setForm(previous => ({ ...previous, assistantSettings: { ...previous.assistantSettings, welcomeMessage: event.target.value } }))} /></label>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <fieldset className="rounded-xl border border-surface-100 p-4 dark:border-dark-border"><legend className="px-1 font-semibold">Supported languages</legend>{voiceLanguages.map(language => <label key={language} className="mr-4 inline-flex items-center gap-1 py-1 text-sm"><input type="checkbox" checked={form.supportedLanguages.includes(language)} onChange={() => toggleItem('supportedLanguages', language)} />{language}</label>)}</fieldset>
        <fieldset className="rounded-xl border border-surface-100 p-4 dark:border-dark-border"><legend className="px-1 font-semibold">Voice navigation commands</legend>{commandOptions.map(([key, label]) => <label key={key} className="mr-4 inline-flex items-center gap-1 py-1 text-sm"><input type="checkbox" checked={form.commands.includes(key)} onChange={() => toggleItem('commands', key)} />{label}</label>)}</fieldset>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200"><AlertTriangle size={16} className="mr-2 inline" />API keys are never accepted or returned by the Admin API. Configure them as backend environment variables. Voice telemetry stores event types and error codes only, not recordings or transcripts.</div>
      <button className={buttonClass} onClick={save}><Save size={13} /> Save voice settings</button>
      <DataTable columns={[{ label: 'Error code', key: 'errorCode' }, { label: 'Time', key: 'createdAt' }]} rows={errors.data?.items || []} />
    </ModuleShell>
  )
}

export function CentralAdminOverview({ onNavigate, showLegacy, LegacyOverview }) {
  const loader = useCallback(() => adminAPI.moduleOverview(), [])
  const { data, loading, error, reload } = useLiveData(loader, {})
  const cards = [
    ['Registered farmers', data.totalFarmers], ['Total schemes', data.totalSchemes],
    ['Pending scheme verification', data.pendingSchemeVerification], ['Mandi history records', data.totalMandiRecords],
    ['Marketplace listings', data.totalMarketplaceListings], ['Pending listing approvals', data.pendingMarketplaceListings],
    ['Equipment listings', data.totalEquipmentListings], ['Pending rental requests', data.pendingRentalRequests],
    ['Community posts', data.communityPosts], ['Reported community content', data.reportedCommunityContent],
    ['AgroVoice usage events', data.voiceUsageEvents], ['Financial entries (count only)', data.financeEntryCount],
  ].filter(([, value]) => value !== undefined)
  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between"><div><h2 className="font-bold text-slate-900 dark:text-white">Central module overview</h2><p className="text-xs text-slate-500">Operational counts only; no individual finance records are exposed.</p></div><button className={secondaryButtonClass} onClick={reload} disabled={loading}><RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh</button></div>
      <Notice error={error} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label, value]) => <button key={label} className="rounded-xl border border-surface-100 p-4 text-left hover:border-primary-300 dark:border-dark-border" onClick={() => onNavigate(({ 'Total schemes': 'schemes', 'Pending scheme verification': 'schemes', 'Mandi history records': 'mandi', 'Marketplace listings': 'marketplace', 'Pending listing approvals': 'marketplace', 'Equipment listings': 'rental', 'Pending rental requests': 'rental', 'Community posts': 'community', 'Reported community content': 'community', 'AgroVoice usage events': 'voice', 'Financial entries (count only)': 'finance' })[label] || 'users')}><p className="text-2xl font-bold text-slate-900 dark:text-white">{loading ? '—' : value ?? 0}</p><p className="text-xs text-slate-500">{label}</p></button>)}</div>
      {(data.mandiLastSync !== undefined || data.voiceErrors !== undefined) && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200"><AlertTriangle size={15} className="mr-2 inline" />{data.mandiLastSync !== undefined && <>Mandi data: {data.mandiLastSync?.status || 'No sync recorded'} · {data.mandiSyncErrors || 0} sync errors</>}{data.mandiLastSync !== undefined && data.voiceErrors !== undefined && ' · '}{data.voiceErrors !== undefined && <>Voice errors: {data.voiceErrors}</>}</div>}
      <div><h3 className="mb-2 font-semibold">Recent admin activity</h3><DataTable columns={[{ label: 'Time', key: 'createdAt' }, { label: 'Administrator', key: 'actorName' }, { label: 'Action', key: 'action' }, { label: 'Module / Record', render: item => `${item.resource}${item.recordId ? ` · ${item.recordId}` : ''}` }]} rows={data.recentAdminActivities || []} empty="No admin activity has been recorded." /></div>
      {showLegacy && LegacyOverview && <div className="border-t border-surface-100 pt-4 dark:border-dark-border"><h3 className="mb-2 font-semibold">Platform analytics</h3><LegacyOverview onTabChange={onNavigate} /></div>}
    </div>
  )
}

export default function AdminModuleSection({ module }) {
  const sections = {
    schemes: SchemesSection,
    mandi: MandiSection,
    marketplace: MarketplaceSection,
    rental: RentalSection,
    finance: FinanceSection,
    community: CommunitySection,
    voice: VoiceSection,
  }
  const Section = sections[module]
  return Section ? <Section /> : <p className="p-6 text-sm text-slate-500">Select a module to manage.</p>
}
