import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Shield, LayoutDashboard, Package, Upload, LogOut,ClipboardList, PenLine } from 'lucide-react'
import toast from 'react-hot-toast'


const Navbar = () => {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    toast.success('Logged out')
    navigate('/login')
  }

  const navLinks = [
    { path: '/dashboard', label: 'Dashboard',  icon: LayoutDashboard, roles: null },
    { path: '/inventory', label: 'Inventory',  icon: Package,          roles: null },
    { path: '/upload',    label: 'Upload',      icon: Upload,           roles: ['ADMIN', 'OPERATOR'] },
    { path: '/manual',    label: 'Manual Entry',  icon: PenLine,          roles: ['ADMIN', 'OPERATOR'] },
    { path: '/audit',     label: 'Audit Log',   icon: ClipboardList,    roles: ['ADMIN'] }
  ]

  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-6">

        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="bg-blue-600 p-1.5 rounded-lg">
            <Shield className="text-white" size={18} />
          </div>
          <span className="font-bold text-gray-900 text-sm hidden sm:block">DRDO Inventory</span>
        </Link>


        <div className="flex items-center gap-1">
          {navLinks.map(link => {
            if (link.roles && !link.roles.includes(user?.role)) return null
            const Icon = link.icon
            const isActive = location.pathname === link.path
            return (
              <Link key={link.path} to={link.path}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-100'
                }`}>
                <Icon size={15} />
                <span className="hidden sm:block">{link.label}</span>
              </Link>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="text-right hidden sm:block">
          <p className="text-sm font-medium text-gray-800 leading-tight">{user?.name}</p>
          <p className={`text-xs font-semibold ${
            user?.role === 'ADMIN'    ? 'text-red-500' :
            user?.role === 'OPERATOR' ? 'text-yellow-500' : 'text-green-500'
          }`}>{user?.role}</p>
        </div>
        <button onClick={handleLogout}
          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
          <LogOut size={16} />
        </button>
      </div>
    </nav>
  )
}

export default Navbar