import { SystemStats } from '@/components/admin/AdminComponents'

export function AdminStatistics() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">System Statistics</h1>
      <p className="text-gray-600">Comprehensive system analytics and reports</p>
      <SystemStats />
    </div>
  )
}
