import { useState, type FormEvent } from 'react'
import { api, ApiError, type Category } from '../lib/api'
import { invalidateCategories, useCategories } from '../lib/categories'
import { useOnline } from '../lib/outbox'

const message = (e: unknown) => (e instanceof ApiError ? (e.fields.name ? `Name ${e.fields.name}.` : e.message) : 'Something went wrong.')
const primary = 'rounded-md bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50'
const secondary = 'rounded-md bg-gray-200 px-4 py-2 font-bold hover:bg-gray-300 disabled:opacity-50'
const input = 'min-w-0 flex-1 rounded-md border border-gray-500 bg-white p-2'

export default function CategoriesPage() {
  const { categories, loading, failed, retry } = useCategories()
  const online = useOnline()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(op: () => Promise<unknown>, done: string) {
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await op()
      setStatus(done)
      invalidateCategories()
      return true
    } catch (e) {
      setError(message(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (await run(() => api.createCategory(name), `Category “${name.trim()}” added.`)) setName('')
  }

  return (
    <div className="p-3 md:p-5">
      <div className="max-w-2xl space-y-4 rounded-lg bg-white/95 p-4 shadow-md md:p-6">
        <h1 className="text-2xl font-bold text-blue-800 md:text-3xl">Categories</h1>
        <p className="text-sm text-gray-700">Categories are shared by all stores. You can rename or delete the ones you created.</p>

        <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-2">
          <label htmlFor="new-category" className="w-full text-sm font-medium">
            New category name
          </label>
          <input id="new-category" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={input} />
          <button type="submit" disabled={busy || !online} className={primary}>
            Add category
          </button>
        </form>

        <p role="status" className="text-sm text-green-800">{status}</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {loading && <p role="status">Loading...</p>}
        {failed && (
          <button type="button" onClick={retry} className="text-red-700 underline">
            Categories failed to load. Retry
          </button>
        )}

        <ul className="divide-y divide-gray-200">
          {categories.map((c) => (
            <Row key={c.id} category={c} disabled={busy || !online} run={run} />
          ))}
        </ul>
      </div>
    </div>
  )
}

interface RowProps {
  category: Category
  disabled: boolean
  run: (op: () => Promise<unknown>, done: string) => Promise<boolean>
}

function Row({ category: c, disabled, run }: RowProps) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [name, setName] = useState(c.label)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (await run(() => api.updateCategory(c.id, name), 'Category renamed.')) setMode('view')
  }

  return (
    <li className="py-3" onKeyDown={(e) => e.key === 'Escape' && setMode('view')}>
      {mode === 'edit' ? (
        <form onSubmit={save} className="flex flex-wrap gap-2">
          <input autoFocus aria-label={`New name for ${c.label}`} required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={input} />
          <button type="submit" disabled={disabled} className={primary}>
            Save
          </button>
          <button type="button" onClick={() => setMode('view')} className={secondary}>
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 break-words">
            <span className="font-semibold">{c.label}</span>{' '}
            <span className="text-sm text-gray-600">({c.product_count} product{c.product_count === 1 ? '' : 's'})</span>
          </span>
          {mode === 'delete' ? (
            <div role="alertdialog" aria-label={`Delete ${c.label}`} className="flex gap-2">
              <button type="button" disabled={disabled} onClick={() => void run(() => api.deleteCategory(c.id), 'Category deleted.').then(() => setMode('view'))} className="rounded-md bg-red-700 px-4 py-2 font-bold text-white disabled:opacity-50">
                Yes, delete
              </button>
              <button type="button" autoFocus onClick={() => setMode('view')} className={secondary}>
                Cancel
              </button>
            </div>
          ) : c.editable ? (
            <div className="flex gap-2">
              <button type="button" aria-label={`Rename ${c.label}`} onClick={() => { setName(c.label); setMode('edit') }} className={secondary}>
                Rename
              </button>
              <button type="button" aria-label={`Delete ${c.label}`} onClick={() => setMode('delete')} className={secondary}>
                Delete
              </button>
            </div>
          ) : (
            <span className="text-xs text-gray-600">Read only</span>
          )}
        </div>
      )}
    </li>
  )
}
