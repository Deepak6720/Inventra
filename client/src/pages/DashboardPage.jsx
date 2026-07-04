import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import { Package, CheckCircle, AlertCircle, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Navbar from '../components/Navbar'

const SkeletonCard = () => (
  <div className="bg-white rounded-xl p-6 shadow-sm animate-pulse">
    <div className="h-3 bg-gray-200 rounded w-24 mb-4"></div>
    <div className="h-8 bg-gray-200 rounded w-16"></div>
  </div>
)

const StatCard = ({ title, value, icon: Icon, color, bg }) => (
  <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-gray-500 font-medium">{title}</p>
        <p className={`text-3xl font-bold mt-1 ${color}`}>{value ?? '—'}</p>
      </div>
      <div className={`p-3 rounded-xl ${bg}`}>
        <Icon className={color} size={22} />
      </div>
    </div>
  </div>
)

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444']

const DashboardPage = () => {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await api.get('/dashboard/stats')
      return res.data
    },
    staleTime: 60 * 1000 
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-6xl mx-auto p-6">

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">DRDO Inventory Management Overview</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {isLoading ? Array(4).fill(0).map((_, i) => <SkeletonCard key={i} />) : (
            <>
              <StatCard title="Total Assets"  value={stats?.totalItems}  icon={Package}      color="text-blue-600"   bg="bg-blue-50" />
              <StatCard title="Active"        value={stats?.activeItems} icon={CheckCircle}  color="text-green-600"  bg="bg-green-50" />
              <StatCard title="Inactive"      value={stats?.inactiveItems} icon={AlertCircle} color="text-red-500"  bg="bg-red-50" />
              <StatCard title="Sub-Items"     value={stats?.subItems}    icon={Layers}       color="text-purple-600" bg="bg-purple-50" />
            </>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h2 className="font-semibold text-gray-800 mb-1">Assets by Year</h2>
            <p className="text-xs text-gray-400 mb-4">Number of items procured per year</p>
            {isLoading ? (
              <div className="h-52 bg-gray-50 rounded-lg animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={210}>
                <BarChart data={stats?.byYear || []} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '12px' }}
                    formatter={(value) => [value, 'Items']}
                  />
  
                  <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                    {(stats?.byYear || []).map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <h2 className="font-semibold text-gray-800 mb-1">Top NIV Numbers</h2>
            <p className="text-xs text-gray-400 mb-4">Items per purchase voucher</p>
            {isLoading ? (
              <div className="space-y-4">
                {Array(4).fill(0).map((_, i) => (
                  <div key={i} className="h-6 bg-gray-50 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {(stats?.byNIV || []).map((item, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-mono text-gray-600 truncate">{item.niv}</span>
                      <span className="text-gray-400 ml-2 shrink-0">{item.count} items</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="h-2 rounded-full transition-all"
                        style={{
                          width: `${Math.round((item.count / (stats?.totalItems || 1)) * 100)}%`,
                          backgroundColor: COLORS[i % COLORS.length]
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Link to="/inventory"
            className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-medium">
            View Full Inventory →
          </Link>
          <Link to="/upload"
            className="border border-gray-300 text-gray-700 px-5 py-2.5 rounded-lg hover:bg-gray-50 text-sm font-medium">
            Upload New File
          </Link>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage