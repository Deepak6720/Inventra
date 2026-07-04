import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { UserPlus, ArrowLeft, Eye, EyeOff } from 'lucide-react'

const Register = () => {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'VIEWER' })
  const [showPass, setShowPass] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      await register(form.name, form.email, form.password, form.role)
      toast.success('Account created! Please sign in.')
      navigate('/login')
    } catch (error) {
      toast.error(error.response?.data?.error || 'Registration failed')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md">

        {/* Header */}
        <div className="text-center mb-8">
          <img src="/drdo-logo.png" alt="DRDO"
            className="w-16 h-16 object-contain mx-auto mb-3"
            onError={e => e.target.style.display='none'} />
          <h1 className="text-2xl font-bold text-gray-900">Request Access</h1>
          <p className="text-gray-500 text-sm mt-1">DRDO Inventory Management System</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-7">
          <form onSubmit={handleSubmit} className="space-y-4">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
              <input name="name" type="text" value={form.name} onChange={handleChange}
                placeholder="Dr. Rajesh Kumar" required
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Official Email</label>
              <input name="email" type="email" value={form.email} onChange={handleChange}
                placeholder="officer@drdo.gov.in" required
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <input name="password" type={showPass ? 'text' : 'password'}
                  value={form.password} onChange={handleChange}
                  placeholder="Minimum 8 characters" required
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10" />
                <button type="button" onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Access Level</label>
              <select name="role" value={form.role} onChange={handleChange}
                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="VIEWER">Viewer — Read-only access</option>
                <option value="OPERATOR">Operator — Upload and edit</option>
                <option value="ADMIN">Admin — Full access</option>
              </select>
            </div>

            <button type="submit" disabled={isLoading}
              className="w-full bg-[#0d2144] text-white py-3 rounded-xl font-semibold hover:bg-[#1a3a6b] disabled:opacity-50 flex items-center justify-center gap-2 text-sm mt-2">
              {isLoading ? 'Creating account...' : <><UserPlus size={16} /> Create Account</>}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-4">
            Already have access?{' '}
            <Link to="/login" className="text-blue-600 font-medium hover:underline flex items-center gap-1 inline-flex">
              <ArrowLeft size={12} /> Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Register