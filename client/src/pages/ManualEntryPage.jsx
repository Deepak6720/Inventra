import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, Save, ChevronDown, Info, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/axios'
import Navbar from '../components/Navbar'

const AutocompleteInput = ({ value, onChange, suggestions, placeholder, label, required }) => {
  const [open, setOpen]     = useState(false)
  const [query, setQuery]   = useState(value)
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const filtered = suggestions.filter(s =>
    s.toLowerCase().includes(query.toLowerCase())
  ).slice(0, 8)

  return (
    <div ref={ref} className="relative">
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative">
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          onChange={e => {
            setQuery(e.target.value)
            onChange(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-8"
        />
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
      </div>

      {open && filtered.length > 0 && (
        <ul className="absolute z-30 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
          {filtered.map((s, i) => (
            <li key={i}
              onMouseDown={() => { setQuery(s); onChange(s); setOpen(false) }}
              className="px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer first:rounded-t-xl last:rounded-b-xl">
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const SubItemRow = ({ index, subItem, parentLpRef, onChange, onRemove }) => {
    const autoLpRef = parentLpRef ? `${parentLpRef}/${index + 1}` : `—/${index + 1}`
  
    return (
      <div className="grid grid-cols-12 gap-2 items-start p-3 bg-purple-50 rounded-xl border border-purple-100">
  
        <div className="col-span-1 flex items-center justify-center pt-6">
          <span className="w-6 h-6 rounded-full bg-purple-200 text-purple-700 text-xs font-bold flex items-center justify-center shrink-0">
            {index + 1}
          </span>
        </div>
  
        <div className="col-span-4">
          <label className="block text-xs font-medium text-gray-600 mb-1">Item Name</label>
          <input
            type="text"
            value={subItem.itemName}
            onChange={e => onChange(index, 'itemName', e.target.value)}
            placeholder="e.g. Item 1, HP, model 567"
            className="w-full border border-purple-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
          />
        </div>
  
        <div className="col-span-2">
          <label className="block text-xs font-medium text-gray-600 mb-1">
            L/P <span className="text-purple-500">(auto)</span>
          </label>
          <div className="border border-purple-100 rounded-lg px-2 py-2 text-xs bg-white text-purple-700 font-mono truncate">
            {autoLpRef}
          </div>
        </div>

        <div className="col-span-2">
          <label className="block text-xs font-medium text-gray-600 mb-1">Unit</label>
          <input
            type="text"
            value={subItem.unit}
            onChange={e => onChange(index, 'unit', e.target.value)}
            placeholder="Nos."
            className="w-full border border-purple-200 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
          />
        </div>
  
        <div className="col-span-2">
          <label className="block text-xs font-medium text-gray-600 mb-1">Qty</label>
          <input
            type="number"
            min="0"
            placeholder="0"

            value={subItem.quantity === undefined || subItem.quantity === null ? '' : subItem.quantity}
            onChange={e => {

              const val = e.target.value === '' ? '' : parseInt(e.target.value, 10)
              onChange(index, 'quantity', isNaN(val) ? '' : val)
            }}
            className="w-full border border-purple-200 rounded-lg px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
          />
        </div>

        <div className="col-span-1 flex items-end justify-center pb-1">
          <button onClick={() => onRemove(index)}
            className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    )
  }

const ManualEntryPage = () => {
  const navigate  = useNavigate()

  const [form, setForm] = useState({
    nivNumber: '',
    nivDate:   '',
    year:      new Date().getFullYear(),
    itemTitle: '',
    lpRef:     '',
    unit:      '',
    quantity:  '',
    status:    'active'
  })

  const [subItems, setSubItems] = useState([])

  const [nivNumberSuggestions, setNivNumberSuggestions] = useState([])
  const [itemTitleSuggestions, setItemTitleSuggestions] = useState([])

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess]           = useState(null)  

  useEffect(() => {
    api.get('/niv/numbers')
      .then(res => setNivNumberSuggestions(res.data.nivNumbers))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!form.nivNumber) { setItemTitleSuggestions([]); return }
    api.get(`/niv/items?nivNumber=${encodeURIComponent(form.nivNumber)}`)
      .then(res => setItemTitleSuggestions(res.data.items.map(i => i.itemName)))
      .catch(() => {})
  }, [form.nivNumber])

  const updateForm = (field, val) => setForm(prev => ({ ...prev, [field]: val }))

  const addSubItem = () => {
    setSubItems(prev => [...prev, { itemName: '', unit: '', quantity: undefined }])
  }

  const updateSubItem = (index, field, value) => {
    setSubItems(prev => prev.map((si, i) => i === index ? { ...si, [field]: value } : si))
  }

  const removeSubItem = (index) => {
    setSubItems(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.nivNumber.trim()) {
      toast.error('NIV number is required')
      return
    }
    if (!form.itemTitle.trim()) {
      toast.error('Item title is required')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await api.post('/inventory/manual', {
        nivNumber: form.nivNumber,
        nivDate:   form.nivDate   || null,
        year:      form.year      ? parseInt(form.year) : null,
        itemTitle: form.itemTitle,
        lpRef:     form.lpRef     || null,
        unit:      form.unit      || null,
        quantity:  form.quantity  || null,
        status:    form.status,
        subItems:  subItems
      })

      setSuccess(res.data)
      toast.success(`Created ${res.data.totalCreated} record(s) successfully!`)

    } catch (err) {
      toast.error(err.response?.data?.error || 'Submission failed')
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetForm = () => {
    setForm({ nivNumber: '', nivDate: '', year: new Date().getFullYear(), itemTitle: '', lpRef: '', unit: '', quantity: '', status: 'active' })
    setSubItems([])
    setSuccess(null)
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-2xl mx-auto p-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            <CheckCircle className="mx-auto text-green-500 mb-4" size={52} />
            <h2 className="text-xl font-bold text-gray-900 mb-1">Entry Created!</h2>
            <p className="text-gray-500 text-sm mb-6">
              {success.totalCreated} record(s) added to inventory
            </p>

            <div className="bg-gray-50 rounded-xl p-4 text-left mb-6">
              <div className="flex gap-3 items-center mb-3">
                <span className="text-xs font-mono bg-blue-100 text-blue-700 px-2 py-1 rounded">
                  {success.nivItem.nivNumber}
                </span>
                <span className="text-sm font-semibold text-gray-800">
                  {success.nivItem.itemName}
                </span>
              </div>

              <div className="flex gap-2 text-xs text-gray-600 py-1.5 border-b border-gray-200">
                <span className="font-mono text-gray-400 w-24">{success.parent.lpRef || '—'}</span>
                <span>{success.parent.itemName}</span>
                {success.parent.quantity && <span className="ml-auto text-gray-500">Qty: {success.parent.quantity}</span>}
              </div>

              {success.subItems.map((si, i) => (
                <div key={i} className="flex gap-2 text-xs text-purple-600 py-1.5 pl-4 border-b border-gray-100 last:border-0">
                  <span className="font-mono text-purple-400 w-24">{si.lpRef || '—'}</span>
                  <span>{si.itemName}</span>
                  {si.quantity && <span className="ml-auto text-purple-400">Qty: {si.quantity}</span>}
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={resetForm}
                className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50">
                Add Another Entry
              </button>
              <button onClick={() => navigate('/inventory')}
                className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl text-sm font-medium hover:bg-blue-700">
                View Inventory →
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-2xl mx-auto p-6">

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Manual Entry</h1>
          <p className="text-gray-500 text-sm mt-1">
            Add a single inventory item with optional sub-items
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">1</span>
              NIV / Purchase Voucher
            </h2>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <AutocompleteInput
                  label="NIV Number"
                  required
                  value={form.nivNumber}
                  onChange={val => updateForm('nivNumber', val)}
                  suggestions={nivNumberSuggestions}
                  placeholder="ITR/S/NIV/480 or type new"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  NIV Date <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.nivDate}
                  onChange={e => updateForm('nivDate', e.target.value)}
                  placeholder="11.12.2005"
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Year</label>
                <input
                  type="number"
                  value={form.year}
                  onChange={e => updateForm('year', e.target.value)}
                  placeholder="2005"
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">2</span>
              Item Details
            </h2>

            <div className="space-y-4">
              <AutocompleteInput
                label="Item Title"
                required
                value={form.itemTitle}
                onChange={val => updateForm('itemTitle', val)}
                suggestions={itemTitleSuggestions}
                placeholder="e.g. GPS Consisting of, or Keyboard, Comp. HP..."
              />

              <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-xl">
                <Info size={14} className="text-blue-500 mt-0.5 shrink-0" />
                <p className="text-xs text-blue-600 leading-relaxed">
                  The <strong>NIV number + Item title</strong> pair is saved as a unique record in the normalized NivItem table.
                  Other inventory details (L/P, qty, sub-items) link to this record via foreign key.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    L/P Reference
                    {subItems.length > 0 && (
                      <span className="ml-1 text-xs text-purple-500">
                        (sub-items get {form.lpRef || '?'}/1, {form.lpRef || '?'}/2...)
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={form.lpRef}
                    onChange={e => updateForm('lpRef', e.target.value)}
                    placeholder="12/150"
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Status</label>
                  <select value={form.status} onChange={e => updateForm('status', e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                {subItems.length === 0 && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Unit</label>
                      <input type="text" value={form.unit}
                        onChange={e => updateForm('unit', e.target.value)}
                        placeholder="Nos., No, etc."
                        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Quantity</label>
                      <input type="number" value={form.quantity} min="0"
                        onChange={e => updateForm('quantity', e.target.value)}
                        placeholder="0"
                        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </>
                )}

                {subItems.length > 0 && (
                  <div className="col-span-2 p-2 bg-purple-50 rounded-lg">
                    <p className="text-xs text-purple-600">
                      ℹ️ Unit and Qty are set per sub-item. The parent item acts as a container ("Consisting of").
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">3</span>
                Sub-items
                <span className="text-gray-400 font-normal text-sm">(optional)</span>
              </h2>
              <button type="button" onClick={addSubItem}
                className="flex items-center gap-1.5 bg-purple-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-purple-700">
                <Plus size={13} /> Add Sub-item
              </button>
            </div>

            {subItems.length === 0 ? (
              <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl">
                <p className="text-sm">No sub-items added</p>
                <p className="text-xs mt-1">
                  For items like "GPS Consisting of", click "Add Sub-item" to add each component
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-12 gap-3 px-3">
                  <div className="col-span-1" />
                  <div className="col-span-4 text-xs font-medium text-gray-500 uppercase tracking-wide">Item Name</div>
                  <div className="col-span-2 text-xs font-medium text-gray-500 uppercase tracking-wide">L/P (auto)</div>
                  <div className="col-span-2 text-xs font-medium text-gray-500 uppercase tracking-wide">Unit</div>
                  <div className="col-span-2 text-xs font-medium text-gray-500 uppercase tracking-wide">Qty</div>
                  <div className="col-span-1" />
                </div>

                {subItems.map((si, i) => (
                  <SubItemRow
                    key={i}
                    index={i}
                    subItem={si}
                    parentLpRef={form.lpRef}
                    onChange={updateSubItem}
                    onRemove={removeSubItem}
                  />
                ))}

                {form.lpRef && (
                  <div className="p-3 bg-gray-50 rounded-xl">
                    <p className="text-xs text-gray-500">
                      <strong>L/P pattern:</strong>{' '}
                      {subItems.map((_, i) => `${form.lpRef}/${i + 1}`).join(', ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <button type="submit" disabled={isSubmitting}
            className="w-full bg-[#0d2144] text-white py-3.5 rounded-xl font-semibold hover:bg-[#1a3a6b] disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
            {isSubmitting ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Saving to database...
              </>
            ) : (
              <>
                <Save size={16} />
                Save Entry to Inventory
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ManualEntryPage