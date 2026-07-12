import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import toast from 'react-hot-toast'
import {
  Upload, FileSpreadsheet, X, CheckCircle,
  AlertCircle, XCircle, ChevronRight, Bot, RefreshCw
} from 'lucide-react'
import api from '../api/axios'

const STANDARD_FIELDS = [
  { value: 'niv_number', label: 'NIV Number' },
  { value: 'lp_ref', label: 'L/P Reference' },
  { value: 'item_name', label: 'Item Name' },
  { value: 'unit', label: 'Unit (A/U)' },
  { value: 'quantity', label: 'Quantity' },
  { value: 'skip', label: '— Skip this column —' },
]

const StatusBadge = ({ status }) => {
  const config = {
    pass: { icon: <CheckCircle size={14} />, text: 'Pass', cls: 'bg-green-100 text-green-700' },
    warn: { icon: <AlertCircle size={14} />, text: 'Warn', cls: 'bg-yellow-100 text-yellow-700' },
    fail: { icon: <XCircle size={14} />, text: 'Fail', cls: 'bg-red-100 text-red-700' },
  }
  const c = config[status]
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${c.cls}`}>
      {c.icon} {c.text}
    </span>
  )
}

const UploadPage = () => {
  const [currentStep, setCurrentStep] = useState(1)    
  const [file, setFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('')

  const [sessionId, setSessionId] = useState(null)
  const [headers, setHeaders] = useState([])          
  const [mapping, setMapping] = useState({})           
  const [previewRows, setPreviewRows] = useState([])

  const [validationResults, setValidationResults] = useState([])
  const [validationSummary, setValidationSummary] = useState(null)

  const [insertResult, setInsertResult] = useState(null)
  const [progress, setProgress] = useState(null)

  const fileInputRef = useRef(null)
  const socketRef = useRef(null)
  const [socketId, setSocketId] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    socketRef.current = io(
      import.meta.env.VITE_SOCKET_URL || 'http://localhost:8000'
    )
    socketRef.current.on('connect', () => setSocketId(socketRef.current.id))
    socketRef.current.on('upload_progress', (data) => setProgress(data))
    return () => socketRef.current.disconnect()
  }, [])

  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true) }
  const handleDragLeave = () => setIsDragging(false)
  const handleDrop = (e) => {
    e.preventDefault(); setIsDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) validateAndSetFile(f)
  }
  const validateAndSetFile = (f) => {
    const ext = f.name.split('.').pop().toLowerCase()
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      toast.error('Only .xlsx, .xls, .csv files allowed'); return
    }
    setFile(f)
  }

  const handleStep1 = async () => {
    if (!file) return
    setIsLoading(true)
    setLoadingMsg('Uploading file and analyzing columns with Gemini AI...')

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await api.post('/upload/step1', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      setSessionId(res.data.sessionId)
      setHeaders(res.data.headers)
      setPreviewRows(res.data.previewRows || [])
      setMapping(res.data.claudeMapping || {})

      setCurrentStep(2)
      toast.success('Gemini has analyzed your columns!')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Analysis failed')
    } finally {
      setIsLoading(false)
      setLoadingMsg('')
    }
  }

  const updateMapping = (header, newField) => {
    setMapping(prev => ({ ...prev, [header]: newField }))
  }

  const handleStep2 = async () => {
    setIsLoading(true)
    setLoadingMsg('Validating all rows with Zod...')

    try {
      const res = await api.post('/upload/step2', { sessionId, confirmedMapping: mapping })
      setValidationResults(res.data.results)
      setValidationSummary(res.data.summary)
      setCurrentStep(3)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Validation failed')
    } finally {
      setIsLoading(false)
      setLoadingMsg('')
    }
  }

  const handleStep3 = async () => {
    setIsLoading(true)
    setProgress({ stage: 'starting', percent: 0, message: 'Starting bulk insert...' })

    try {
      const res = await api.post('/upload/step3', {
        sessionId,
        confirmedMapping: mapping,
        socketId
      })
      setInsertResult(res.data)
      setCurrentStep(4)
      toast.success(`Inserted ${res.data.inserted} records!`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Insert failed')
    } finally {
      setIsLoading(false)
    }
  }

  const StepBar = () => (
    <div className="flex items-center justify-center gap-2 mb-8">
      {['Upload & Analyze', 'Map Columns', 'Validate', 'Complete'].map((label, i) => {
        const step = i + 1
        const isActive = step === currentStep
        const isDone = step < currentStep
        return (
          <div key={step} className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 text-sm font-medium ${
              isActive ? 'text-blue-600' : isDone ? 'text-green-600' : 'text-gray-400'
            }`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                isActive ? 'bg-blue-600 text-white' :
                isDone ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'
              }`}>
                {isDone ? '✓' : step}
              </div>
              <span className="hidden sm:block">{label}</span>
            </div>
            {i < 3 && <ChevronRight size={14} className="text-gray-300" />}
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Upload Inventory File</h1>
        <p className="text-gray-500 text-sm mb-6">
          Gemini AI will auto-detect your column names — even if they don't match the standard format.
        </p>

        <StepBar />

        {currentStep === 1 && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !file && fileInputRef.current.click()}
              className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
                isDragging ? 'border-blue-500 bg-blue-50' :
                file ? 'border-green-400 bg-green-50' :
                'border-gray-300 hover:border-blue-400 hover:bg-blue-50'
              }`}
            >
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv"
                onChange={e => validateAndSetFile(e.target.files[0])} className="hidden" />
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <FileSpreadsheet className="text-green-500" size={28} />
                  <div className="text-left">
                    <p className="font-semibold text-gray-800">{file.name}</p>
                    <p className="text-sm text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button onClick={e => { e.stopPropagation(); setFile(null) }}
                    className="ml-2 text-gray-400 hover:text-red-500">
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="mx-auto text-gray-400 mb-2" size={36} />
                  <p className="text-gray-600 font-medium">
                    {isDragging ? 'Drop here!' : 'Drag & drop your file here'}
                  </p>
                  <p className="text-gray-400 text-sm mt-1">or click to browse • .xlsx, .csv • max 10MB</p>
                </>
              )}
            </div>

            {file && (
              <button onClick={handleStep1} disabled={isLoading}
                className="mt-4 w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
                {isLoading ? (
                  <><RefreshCw size={16} className="animate-spin" /> {loadingMsg}</>
                ) : (
                  <><Bot size={18} /> Analyze Columns with Gemini AI</>
                )}
              </button>
            )}
          </div>
        )}

        {currentStep === 2 && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-2 mb-1">
              <Bot className="text-blue-600" size={20} />
              <h2 className="font-semibold text-gray-800">Gemini's Column Analysis</h2>
            </div>
            <p className="text-sm text-gray-500 mb-5">
              Gemini has mapped your columns. Review and correct any mistakes using the dropdowns.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-2 px-3 text-gray-500 font-medium">Column in your file</th>
                    <th className="text-left py-2 px-3 text-gray-500 font-medium">Gemini mapped it to</th>
                    <th className="text-left py-2 px-3 text-gray-500 font-medium">Override</th>
                  </tr>
                </thead>
                <tbody>
                  {headers.filter(h => h !== null && h !== '').map((header, i) => {
                    const claudeSuggestion = mapping[header] || 'skip'
                    const fieldLabel = STANDARD_FIELDS.find(f => f.value === claudeSuggestion)?.label || '— Skip —'
                    return (
                      <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="py-2.5 px-3 font-mono text-gray-700 text-xs bg-gray-50 rounded">
                          "{header}"
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                            claudeSuggestion === 'skip'
                              ? 'bg-gray-100 text-gray-500'
                              : 'bg-blue-100 text-blue-700'
                          }`}>
                            {fieldLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            value={mapping[header] || 'skip'}
                            onChange={e => updateMapping(header, e.target.value)}
                            className="text-xs border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                          >
                            {STANDARD_FIELDS.map(f => (
                              <option key={f.value} value={f.value}>{f.label}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {previewRows.length > 0 && (
              <details className="mt-4">
                <summary className="text-sm text-blue-600 cursor-pointer hover:underline">
                  Preview first {previewRows.length} data rows
                </summary>
                <div className="mt-2 overflow-x-auto text-xs text-gray-600 bg-gray-50 rounded p-2">
                  {previewRows.map((row, ri) => (
                    <div key={ri} className="py-1 border-b border-gray-100 last:border-0">
                      {row.filter(Boolean).join(' | ')}
                    </div>
                  ))}
                </div>
              </details>
            )}

            <div className="flex gap-3 mt-6">
              <button onClick={() => setCurrentStep(1)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm">
                ← Back
              </button>
              <button onClick={handleStep2} disabled={isLoading}
                className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
                {isLoading
                  ? <><RefreshCw size={14} className="animate-spin" /> {loadingMsg}</>
                  : 'Confirm Mapping & Validate Rows →'}
              </button>
            </div>
          </div>
        )}

        {currentStep === 3 && validationSummary && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="font-semibold text-gray-800 mb-4">Validation Results</h2>

            <div className="grid grid-cols-4 gap-3 mb-5">
              {[
                { label: 'Total', value: validationSummary.total, cls: 'bg-gray-50 text-gray-700' },
                { label: 'Pass ✅', value: validationSummary.pass, cls: 'bg-green-50 text-green-700' },
                { label: 'Warn ⚠️', value: validationSummary.warn, cls: 'bg-yellow-50 text-yellow-700' },
                { label: 'Fail ❌', value: validationSummary.fail, cls: 'bg-red-50 text-red-700' },
              ].map(s => (
                <div key={s.label} className={`rounded-xl p-3 text-center ${s.cls}`}>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="overflow-y-auto max-h-72 rounded-lg border border-gray-100">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="text-left py-2 px-3 text-gray-500 font-medium text-xs">Row</th>
                    <th className="text-left py-2 px-3 text-gray-500 font-medium text-xs">Item Name</th>
                    <th className="text-left py-2 px-3 text-gray-500 font-medium text-xs">Status</th>
                    <th className="text-left py-2 px-3 text-gray-500 font-medium text-xs">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {validationResults.map((r, i) => (
                    <tr key={i} className="border-t border-gray-50 hover:bg-gray-50">
                      <td className="py-2 px-3 text-gray-400 text-xs">{r.rowIndex}</td>
                      <td className="py-2 px-3 text-gray-700 text-xs max-w-xs truncate">
                        {r.data.item_name || <span className="text-red-400 italic">missing</span>}
                      </td>
                      <td className="py-2 px-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="py-2 px-3 text-xs text-gray-500">
                        {[...r.errors, ...r.warnings].join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {progress && (
              <div className="mt-4">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{progress.message}</span>
                  <span>{progress.percent}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-1.5">
                  <div className="bg-blue-500 h-1.5 rounded-full transition-all"
                    style={{ width: `${progress.percent}%` }} />
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-5">
              <button onClick={() => setCurrentStep(2)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm">
                ← Back
              </button>
              <button
                onClick={handleStep3}
                disabled={isLoading || (validationSummary.pass + validationSummary.warn) === 0}
                className="flex-1 bg-green-600 text-white py-2.5 rounded-xl font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading
                  ? <><RefreshCw size={14} className="animate-spin" /> Inserting...</>
                  : `Insert ${validationSummary.pass + validationSummary.warn} valid records →`}
              </button>
            </div>

            {validationSummary.fail > 0 && (
              <p className="text-xs text-red-500 mt-2 text-center">
                {validationSummary.fail} failed rows will be skipped (missing item name)
              </p>
            )}
          </div>
        )}

        {currentStep === 4 && insertResult && (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <CheckCircle className="mx-auto text-green-500 mb-3" size={48} />
            <h2 className="text-xl font-bold text-gray-800 mb-1">Upload Complete!</h2>
            <p className="text-gray-500 text-sm mb-6">Your inventory has been updated.</p>

            <div className="grid grid-cols-3 gap-3 mb-6">
              {[
                { label: 'Inserted', value: insertResult.inserted, cls: 'bg-green-50 text-green-700' },
                { label: 'Duplicates Skipped', value: insertResult.duplicatesSkipped, cls: 'bg-yellow-50 text-yellow-700' },
                { label: 'Failed Rows', value: insertResult.failedRows, cls: 'bg-red-50 text-red-700' },
              ].map(s => (
                <div key={s.label} className={`rounded-xl p-3 text-center ${s.cls}`}>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>

            <button onClick={() => navigate('/inventory')}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700">
              View Inventory →
            </button>
          </div>
        )}

      </div>
    </div>
  )
}

export default UploadPage