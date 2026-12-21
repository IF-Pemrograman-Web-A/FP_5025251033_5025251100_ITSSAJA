import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormField, { FieldMessage, inputClass } from '../components/FormField'
import CategorySelect from '../components/CategorySelect'
import { api, ApiError, isAbort, isUnreachable, type FieldErrors, type Item } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { newId, productForm, queueProduct } from '../lib/outbox'

const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export default function ItemFormPage() {
  const { id } = useParams()
  if (!id) return <ItemForm />
  return <EditItem id={id} />
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-3 md:p-5">
      <div className="max-w-2xl rounded-lg bg-white/90 p-6 shadow-md space-y-4">
        <h1 className="text-2xl md:text-3xl font-bold text-blue-800">{title}</h1>
        {children}
      </div>
    </div>
  )
}

function EditItem({ id }: { id: string }) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; item: Item }>({
    status: 'loading',
  })

  useEffect(() => {
    const ac = new AbortController()
    setState({ status: 'loading' })
    api
      .getItem(id, ac.signal)
      .then((item) =>
        setState(
          item.is_owner
            ? { status: 'ok', item }
            : { status: 'error', message: 'You can only edit your own items.' },
        ),
      )
      .catch((e) => {
        if (isAbort(e)) return
        const message =
          e instanceof ApiError && (e.status === 404 || e.status === 400) ? 'Item not found.' : e instanceof ApiError ? e.message : 'Something went wrong.'
        setState({ status: 'error', message })
      })
    return () => ac.abort()
  }, [id])

  if (state.status === 'loading') {
    return (
      <p role="status" className="p-5 text-gray-700">
        Loading...
      </p>
    )
  }
  if (state.status === 'error') {
    return (
      <Shell title="Edit item">
        <p role="alert" className="text-red-700">
          {state.message}
        </p>
        <Link to="/my-items" className="text-blue-700 hover:underline">
          Back to My Items
        </Link>
      </Shell>
    )
  }
  return <ItemForm key={state.item.id} item={state.item} />
}

function ItemForm({ item }: { item?: Item }) {
  const navigate = useNavigate()
  const editing = item !== undefined
  const { user } = useAuth()
  const [clientRef] = useState(newId) // sama untuk setiap percobaan kirim form ini

  const [title, setTitle] = useState(item?.title ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [category, setCategory] = useState(item?.category ?? '')
  const [price, setPrice] = useState(item ? String(item.price) : '')
  const [stock, setStock] = useState(item ? String(item.stock) : '')
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [fields, setFields] = useState<FieldErrors>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const currentPhoto = editing && item.photo_url && !removePhoto ? item.photo_url : ''
  const shownPhoto = previewUrl ?? currentPhoto

  function handlePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    if (!file) {
      setPhoto(null)
      return
    }
    let problem = ''
    if (!PHOTO_TYPES.includes(file.type)) problem = 'Must be a JPEG, PNG, or WebP image.'
    else if (file.size > MAX_PHOTO_BYTES) problem = 'Must be at most 5 MB.'
    if (problem) {
      setFields((f) => ({ ...f, photo: problem }))
      setPhoto(null)
      e.target.value = ''
      return
    }
    setFields((f) => {
      const { photo: _drop, ...rest } = f
      return rest
    })
    setPhoto(file)
    setRemovePhoto(false)
  }

  function validate(): FieldErrors {
    const f: FieldErrors = {}
    const t = title.trim()
    if (t.length < 1 || [...t].length > 120) f.title = 'Required, at most 120 characters.'
    if (category === '') f.category = 'Please choose a category.'
    if ([...description.trim()].length > 2000) f.description = 'At most 2000 characters.'
    if (!/^\d+$/.test(price.trim()) || Number(price) > 10_000_000_000) f.price = 'Whole number of Rupiah, 0 to 10,000,000,000.'
    if (!/^\d+$/.test(stock.trim()) || Number(stock) > 1_000_000) f.stock = 'Whole number, 0 to 1,000,000.'
    return f
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const problems = validate()
    if (fields.photo) problems.photo = fields.photo
    setFields(problems)
    if (Object.keys(problems).length > 0) return

    const data: Record<string, string> = {
      title: title.trim(),
      description: description.trim(),
      category,
      price: price.trim(),
      stock: stock.trim(),
    }
    if (!editing) data.client_ref = clientRef
    if (!photo && removePhoto) data.remove_photo = 'true'
    const form = productForm(data, photo)

    setBusy(true)
    try {
      if (editing) await api.updateItem(item.id, form)
      else await api.createItem(form)
      navigate('/my-items')
    } catch (err) {
      if (isUnreachable(err)) {
        if (!editing && user) {
          // Simpan di IndexedDB; SyncStatus mengunggahnya saat tersambung.
          try {
            await queueProduct(user.id, data, photo)
            navigate('/my-items')
          } catch {
            setError('Could not save on this device (storage is full or blocked).')
            setBusy(false)
          }
        } else {
          setError('Editing a product needs a connection.')
          setBusy(false)
        }
        return
      }
      if (err instanceof ApiError) {
        setFields(err.fields)
        if (Object.keys(err.fields).length === 0) {
          setError(err.status === 403 ? 'You can only edit your own items.' : err.status === 404 ? 'This item no longer exists.' : err.message)
        }
      } else {
        setError('Something went wrong.')
      }
      setBusy(false)
    }
  }

  return (
    <Shell title={editing ? 'Edit item' : 'Add item'}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField label="Title" id="title" type="text" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} error={fields.title} />

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={fields.description ? true : undefined}
            aria-describedby={fields.description ? 'description-msg' : undefined}
            className={`${inputClass} ${fields.description ? 'border-red-500' : ''}`}
          />
          <FieldMessage id="description" error={fields.description} />
        </div>

        <div>
          <label htmlFor="category" className="block text-sm font-medium text-gray-700">
            Category
          </label>
          <CategorySelect
            id="category"
            value={category}
            onChange={(v) => {
              setCategory(v)
              setFields((f) => {
                const { category: _drop, ...rest } = f
                return rest
              })
            }}
            emptyLabel="Select a category"
            invalid={!!fields.category}
            describedBy={fields.category ? 'category-msg' : undefined}
            className={`${inputClass} bg-white ${fields.category ? 'border-red-500' : ''}`}
          />
          <FieldMessage id="category" error={fields.category} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Price (Rp)" id="price" type="number" inputMode="numeric" min={0} step={1} required value={price} onChange={(e) => setPrice(e.target.value)} error={fields.price} />
          <FormField label="Stock" id="stock" type="number" inputMode="numeric" min={0} step={1} required value={stock} onChange={(e) => setStock(e.target.value)} error={fields.stock} />
        </div>

        <div>
          <label htmlFor="photo" className="block text-sm font-medium text-gray-700">
            Photo (optional)
          </label>
          {shownPhoto && (
            <img src={shownPhoto} alt="Item preview" className="mt-2 h-40 w-40 rounded-md object-cover border border-gray-200" />
          )}
          <input
            ref={fileRef}
            id="photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhoto}
            aria-invalid={fields.photo ? true : undefined}
            aria-describedby="photo-msg"
            className="mt-2 block w-full text-sm"
          />
          <FieldMessage id="photo" error={fields.photo} hint="JPEG, PNG, or WebP, up to 5 MB." />
          {editing && item.photo_url && !photo && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} />
              Remove current photo
            </label>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <button type="submit" disabled={busy} className="bg-blue-600 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-2 px-5 rounded-md">
            {busy ? 'Saving...' : editing ? 'Save changes' : 'Add item'}
          </button>
          <Link to="/my-items" className="bg-gray-300 hover:bg-gray-400 font-bold py-2 px-5 rounded-md">
            Cancel
          </Link>
        </div>
      </form>
    </Shell>
  )
}
