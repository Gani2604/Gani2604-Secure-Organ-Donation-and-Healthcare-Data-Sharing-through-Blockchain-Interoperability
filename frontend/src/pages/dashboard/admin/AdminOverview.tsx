import { SystemStats, DonorVerificationQueue, BlockchainEventLog } from '@/components/admin/AdminComponents'

export function AdminOverview() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Admin Overview</h1>
      <SystemStats />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DonorVerificationQueue />
        <BlockchainEventLog />
      </div>
    </div>
  )
}
