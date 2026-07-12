import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Shield, Upload, Edit2, Trash2, LogIn, UserPlus, Filter, PenLine } from 'lucide-react'
import Navbar from '../components/Navbar'
import api from '../api/axios'

const ACTION_CONFIG = {
  UPLOAD:   { label: 'Upload',   color: 'bg-blue-100 text-blue-700',   icon: Upload   },
  EDIT:     { label: 'Edit',     color: 'bg-yellow-100 text-yellow-700', icon: Edit2   },
  DELETE:   { label: 'Delete',   color: 'bg-red-100 text-red-700',     icon: Trash2   },
  LOGIN:    { label: 'Login',    color: 'bg-green-100 text-green-700', icon: LogIn    },
  REGISTER: { label: 'Register', color: 'bg-purple-100 text-purple-700', icon: UserPlus },
  MANUAL_ENTRY: { label: 'Manual Entry', color: 'bg-teal-100 text-teal-700',   icon: PenLine  }
}

const ActionBadge = ({ action }) => {
  const config = ACTION_CONFIG[action] || { label: action, color: 'bg-gray-100 text-gray-700', icon: Shield }
  const Icon = config.icon
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${config.color}`}>
      <Icon size={11} />
      {config.label}
    </span>
  )
}

const formatDetails = (details) => {
  if (!details) return '—'
  try {
    const parsed = JSON.parse(details)
    if (parsed.filename) {
      return `File: ${parsed.filename} · ${parsed.inserted ?? 0} inserted · ${parsed.duplicatesSkipped ?? 0} duplicates`
    }
    if (parsed.before && parsed.after) {
      const changed = []
      const fields = ['itemName', 'quantity', 'status', 'unit', 'year']
      fields.forEach(field => {
        if (parsed.before[field] !== parsed.after[field]) {
          changed.push(`${field}: "${parsed.before[field]}" → "${parsed.after[field]}"`)
        }
      })
      return changed.length > 0 ? changed.join(' · ') : 'No changes detected'
    }
    if (parsed.deletedItem) {
      return `Deleted: ${parsed.deletedItem.itemName}`
    }
    return typeof details === 'string' ? details : JSON.stringify(parsed)
  } catch {
    return String(details)
  }
}

const formatTime = (dateStr) => {
  const date = new Date(dateStr)
  return date.toLocaleString('en-IN', {
    day:    '2-digit',
    month:  'short',
    year:   'numeric',
    hour:   '2-digit',
    minute: '2-digit',
    hour12: true
  })
}

const SkeletonRow = () => (
  <tr className="animate-pulse">
    {Array(5).fill(0).map((_, i) => (
      <td key={i} className="px-4 py-3.5">
        <div className="h-4 bg-gray-100 rounded w-full"></div>
      </td>
    ))}
  </tr>
)

const AuditLogPage = () => {
  const [actionFilter, setActionFilter] = useState('')
  const [search, setSearch]             = useState('')
  const [searchInput, setSearchInput]   = useState('')
  const [page, setPage]                 = useState(1)
  const LIMIT = 15

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', actionFilter, search, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        page, limit: LIMIT,
        ...(actionFilter && { action: actionFilter }),
        ...(search && { search })
      })
      const res = await api.get(`/audit?${params}`)
      return res.data
    }
  })

  const handleSearch = (e) => {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  const clearFilters = () => {
    setActionFilter(''); setSearch(''); setSearchInput(''); setPage(1)
  }

  const hasFilters = actionFilter || search

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-6xl mx-auto p-6">

        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Shield className="text-blue-600" size={22} />
              Audit Log
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Complete history of every action performed in the system
            </p>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {Object.entries(ACTION_CONFIG).map(([key, cfg]) => (
              <button key={key}
                onClick={() => { setActionFilter(prev => prev === key ? '' : key); setPage(1) }}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all border ${
                  actionFilter === key
                    ? cfg.color + ' border-transparent'
                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                }`}>
                {cfg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <form onSubmit={handleSearch} className="flex flex-wrap gap-3 items-center">
            <div className="flex-1 min-w-48 relative">
              <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder="Search by user name, email, or file..."
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <select value={actionFilter}
              onChange={e => { setActionFilter(e.target.value); setPage(1) }}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white">
              <option value="">All Actions</option>
              {Object.entries(ACTION_CONFIG).map(([key, cfg]) => (
                <option key={key} value={key}>{cfg.label}</option>
              ))}
            </select>

            <button type="submit"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
              Search
            </button>

            {hasFilters && (
              <button type="button" onClick={clearFilters}
                className="text-sm text-gray-400 hover:text-red-500">
                Clear ✕
              </button>
            )}
          </form>
        </div>

        <p className="text-xs text-gray-400 mb-3 px-1">
          {isLoading ? 'Loading...' : `${data?.total ?? 0} total log entries`}
          {hasFilters && <span className="text-blue-400 ml-1">(filtered)</span>}
        </p>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['#', 'Action', 'Details', 'Performed By', 'Time'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-50">
                {isLoading ? (
                  Array(8).fill(0).map((_, i) => <SkeletonRow key={i} />)
                ) : data?.logs?.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-16 text-gray-400">
                      <Shield className="mx-auto mb-2 opacity-30" size={32} />
                      <p>No audit logs found</p>
                      {hasFilters && <p className="text-xs mt-1">Try clearing your filters</p>}
                    </td>
                  </tr>
                ) : (
                  data?.logs?.map((log, index) => (
                    <tr key={log.id} className="hover:bg-gray-50 transition-colors">

                      <td className="px-4 py-3.5 text-gray-300 text-xs font-mono">
                        {((page - 1) * LIMIT) + index + 1}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ActionBadge action={log.action} />
                      </td>

                      <td className="px-4 py-3.5 max-w-md">
                        <p className="text-gray-600 text-xs leading-relaxed">
                          {formatDetails(log.details)}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-gray-800 text-xs font-medium">{log.user?.name || 'Unknown'}</p>
                        <p className="text-gray-400 text-xs">{log.user?.email}</p>
                        <span className={`text-xs font-medium ${
                          log.user?.role === 'ADMIN' ? 'text-red-400' :
                          log.user?.role === 'OPERATOR' ? 'text-yellow-500' : 'text-green-500'
                        }`}>{log.user?.role}</span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-gray-600 text-xs">{formatTime(log.createdAt)}</p>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {data && data.totalPages > 1 && (
            <div className="border-t border-gray-100 px-4 py-3 flex items-center justify-between">
              <p className="text-xs text-gray-500">
                Showing {((page - 1) * LIMIT) + 1}–{Math.min(page * LIMIT, data.total)} of {data.total}
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30">
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: data.totalPages }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => setPage(p)}
                    className={`w-8 h-8 text-xs rounded font-medium ${
                      p === page ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                    }`}>
                    {p}
                  </button>
                ))}
                <button onClick={() => setPage(p => Math.min(data.totalPages, p + 1))} disabled={page === data.totalPages}
                  className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}

export default AuditLogPage