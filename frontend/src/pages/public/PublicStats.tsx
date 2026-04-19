import { motion } from 'framer-motion'
import { Activity, Award, FileText, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useState, useEffect } from 'react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  AreaChart,
  Area,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

type PublicDashboardStats = {
  overview: {
    totalUsers: number
    verifiedDonors: number
    completedAllocations: number
    ehrRecords: number
    blockchainTransactions: number
    totalUsersGrowth?: number
    verifiedDonorsGrowth?: number
    completedAllocationsGrowth?: number
    ehrRecordsGrowth?: number
  }
  registrationTrend?: Array<{ date: string; count: number }>
  donorsByBloodType?: Array<{ bloodType: string; count: number }>
  organRequestsByType?: Array<{ organ: string; count: number }>
  ehrUploadsTrend?: Array<{ date: string; count: number }>
  allocationSuccess?: { successful: number; failed: number; pending: number }
}

export function PublicStats() {
  const [stats, setStats] = useState<PublicDashboardStats | null>(null)

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']

  useEffect(() => {
    const load = async () => {
      try {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
        const response = await fetch(`${baseUrl}/api/public/dashboard/stats`)
        if (!response.ok) return

        const payload = await response.json()
        if (payload?.success && payload?.data?.overview) {
          setStats(payload.data as PublicDashboardStats)
        }
      } catch {
        // keep fallback zeros if backend is offline
      }
    }

    load()
  }, [])

  const overview = stats?.overview

  const keyStats = [
    {
      title: 'Total Users',
      value: (overview?.totalUsers ?? 0).toLocaleString(),
      change: 'Live dashboard data',
      icon: <Users className="h-8 w-8 text-blue-500" />,
      color: "text-red-600",
      bgColor: "bg-red-50"
    },
    {
      title: 'Verified Donors',
      value: (overview?.verifiedDonors ?? 0).toLocaleString(),
      change: 'Live dashboard data',
      icon: <Award className="h-8 w-8 text-green-500" />,
      color: "text-green-600",
      bgColor: "bg-green-50"
    },
    {
      title: 'Completed Allocations',
      value: (overview?.completedAllocations ?? 0).toLocaleString(),
      change: 'Live dashboard data',
      icon: <Activity className="h-8 w-8 text-blue-500" />,
      color: "text-blue-600",
      bgColor: "bg-blue-50"
    },
    {
      title: 'EHR Records',
      value: (overview?.ehrRecords ?? 0).toLocaleString(),
      change: 'Live dashboard data',
      icon: <FileText className="h-8 w-8 text-purple-500" />,
      color: "text-purple-600",
      bgColor: "bg-purple-50"
    }
  ]

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8"
      >
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
          MedLink Public Statistics
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          Real-time insights into our global organ donation network and healthcare impact
        </p>
        <div className="flex items-center justify-center mt-4 space-x-2">
          <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
          <span className="text-sm text-gray-500">Live Data • {(overview?.totalUsers ?? 0).toLocaleString()} total users</span>
        </div>
      </motion.div>

      {/* Key Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {keyStats.map((stat, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                    <p className={`text-3xl font-bold ${stat.color} mt-1`}>
                      {stat.value}
                    </p>
                    <p className="text-xs text-gray-500 mt-2">{stat.change}</p>
                  </div>
                  <div className={`${stat.bgColor} p-3 rounded-full`}>
                    {stat.icon}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* System Statistics Charts (matches Admin System Statistics, without recent activity) */}
      {stats && (
        <div className="space-y-8 mb-8">
          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">📈 User Registrations Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={stats.registrationTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} name="Registrations" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">🩸 Donors by Blood Type</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={stats.donorsByBloodType || []}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry: any) => `${entry.bloodType}: ${entry.count}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {(stats.donorsByBloodType || []).map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">🫀 Organ Requests by Type</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={stats.organRequestsByType || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="organ" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" fill="#10b981" name="Requests" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">📊 EHR Uploads Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={stats.ehrUploadsTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Area type="monotone" dataKey="count" stroke="#8b5cf6" fill="#8b5cf6" name="Uploads" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 3 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">✅ Allocation Success Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Successful', value: stats.allocationSuccess?.successful ?? 0 },
                      { name: 'Failed', value: stats.allocationSuccess?.failed ?? 0 },
                      { name: 'Pending', value: stats.allocationSuccess?.pending ?? 0 },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    fill="#8884d8"
                    paddingAngle={5}
                    dataKey="value"
                    label
                  >
                    <Cell fill="#10b981" />
                    <Cell fill="#ef4444" />
                    <Cell fill="#f59e0b" />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}