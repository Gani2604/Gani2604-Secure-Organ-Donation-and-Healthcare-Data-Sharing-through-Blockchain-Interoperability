import { BlockchainEventLog } from '@/components/admin/AdminComponents'

export function AdminEvents() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Blockchain Event Viewer</h1>
      <p className="text-gray-600">Monitor and export blockchain events</p>
      <BlockchainEventLog />
    </div>
  )
}
