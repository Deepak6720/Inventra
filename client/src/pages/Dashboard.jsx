import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { LogOut, Shield, User } from 'lucide-react'
import { Link } from 'react-router-dom'

const Dashboard = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-lg p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Shield className="text-white" size={24} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              DRDO Inventory
            </h1>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>

        <div className="bg-blue-50 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <User className="text-blue-600" size={20} />
            <h2 className="text-lg font-semibold text-gray-800">
              Logged In Successfully
            </h2>
          </div>

          <div className="space-y-2 text-gray-700">
            <p>
              <span className="font-medium">Name:</span> {user?.name}
            </p>

            <p>
              <span className="font-medium">Email:</span> {user?.email}
            </p>

            <p>
              <span className="font-medium">Role:</span>{' '}
              <span
                className={`px-2 py-1 rounded text-sm font-semibold ${
                  user?.role === 'ADMIN'
                    ? 'bg-red-100 text-red-700'
                    : user?.role === 'OPERATOR'
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-green-100 text-green-700'
                }`}
              >
                {user?.role}
              </span>
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <Link
              to="/upload"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
            >
              Upload Inventory File →
            </Link>
          </div>
        </div>

        <p className="text-center text-gray-400 text-sm mt-6">
          Phase 2 — File Upload coming next
        </p>
      </div>
    </div>
  )
}

export default Dashboard