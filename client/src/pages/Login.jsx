import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { LogIn, Eye, EyeOff, Shield } from 'lucide-react'

const Login = () => {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { login } = useAuth()
  const navigate  = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const user = await login(email, password)
      toast.success(`Welcome, ${user.name}`)
      navigate('/dashboard')
    } catch (error) {
      toast.error(error.response?.data?.error || 'Login failed')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">

      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0a1628] via-[#0d2144] to-[#1a3a6b] flex-col items-center justify-between p-12 relative overflow-hidden">

        <div className="absolute inset-0 opacity-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="absolute border border-white rounded-full"
              style={{
                width:  `${(i + 1) * 120}px`,
                height: `${(i + 1) * 120}px`,
                top:    '50%', left: '50%',
                transform: 'translate(-50%, -50%)'
              }}
            />
          ))}
        </div>

        <div className="relative text-center">
          <p className="text-blue-300 text-xs font-medium tracking-widest uppercase">
            Government of India
          </p>
          <p className="text-blue-200 text-xs tracking-wider mt-1">
            Ministry of Defence
          </p>
        </div>

        <div className="relative flex flex-col items-center text-center gap-6">
 
          <div className="w-28 h-28 rounded-full bg-white/10 border-2 border-white/20 flex items-center justify-center shadow-2xl backdrop-blur-sm">
            <img
              src="/drdo-logo.png"
              alt="DRDO"
              className="w-20 h-20 object-contain"
              onError={e => {

                e.target.style.display = 'none'
                e.target.nextSibling.style.display = 'flex'
              }}
            />

            <div style={{ display: 'none' }}
              className="w-20 h-20 items-center justify-center">
              <Shield className="text-white" size={48} />
            </div>
          </div>

          <div>
            <h1 className="text-white text-3xl font-black tracking-tight leading-tight">
              DRDO
            </h1>
            <p className="text-blue-200 text-sm font-medium tracking-widest uppercase mt-1">
              Defence Research & Development Organisation
            </p>
          </div>

          <div className="w-12 h-0.5 bg-gradient-to-r from-transparent via-blue-300 to-transparent" />

          <div>
            <h2 className="text-white text-xl font-bold">
              Inventory Management System
            </h2>
            <p className="text-blue-300 text-sm mt-2 max-w-xs leading-relaxed">
              Secure, digital asset tracking for defence laboratories and research establishments
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-2 w-full max-w-sm">
            {[
              '🔐  JWT Secured',
              '📊  Real-time Stats',
              '📁  Excel Import',
              '📄  PDF Export',
              '🤖  AI Column Mapping',
              '📋  Full Audit Trail'
            ].map(f => (
              <div key={f} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-blue-200">
                {f}
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-center">
          <p className="text-blue-400 text-xs">
            ITR — Integrated Test Range · Chandipur, Odisha
          </p>
          <p className="text-blue-500 text-xs mt-1">
            Classified System · Authorised Access Only
          </p>
        </div>
      </div>

      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center bg-gray-50 p-8">

        <div className="flex lg:hidden items-center gap-3 mb-8">
          <img src="/drdo-logo.png" alt="DRDO" className="w-10 h-10 object-contain"
            onError={e => e.target.style.display='none'} />
          <div>
            <p className="font-black text-gray-900 text-lg leading-none">DRDO</p>
            <p className="text-xs text-gray-500">Inventory Management</p>
          </div>
        </div>

        <div className="w-full max-w-sm">

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Sign in</h2>
            <p className="text-gray-500 text-sm mt-1">
              Access your inventory dashboard
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="officer@drdo.gov.in"
                required
                className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white transition pr-11"
                />
                <button type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#0d2144] text-white py-3 rounded-xl font-semibold hover:bg-[#1a3a6b] disabled:opacity-50 flex items-center justify-center gap-2 transition text-sm"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Authenticating...
                </span>
              ) : (
                <>
                  <LogIn size={16} />
                  Sign In
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            New officer?{' '}
            <Link to="/register" className="text-blue-600 font-medium hover:underline">
              Request access
            </Link>
          </p>

          <div className="mt-8 p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-xs text-amber-700 text-center leading-relaxed">
              🔒 This is a secure government system. Unauthorised access is a punishable offence under the IT Act, 2000.
            </p>
          </div>

          <div className="mt-4 p-3 bg-gray-100 rounded-xl">
            <p className="text-xs text-gray-500 text-center font-medium mb-1">Demo Access</p>
            <p className="text-xs text-gray-500 text-center">admin@drdo.gov.in / Admin@123</p>
          </div>
        </div>

        <p className="text-xs text-gray-400 mt-8 text-center">
          © 2026 Defence Research & Development Organisation · All rights reserved
        </p>
      </div>
    </div>
  )
}

export default Login