import { OrganAllocationPanel } from '@/components/admin/AdminComponents'

export function AdminAllocation() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Organ Allocation Management</h1>
      <p className="text-gray-600">Review and approve organ allocation matches</p>
      <OrganAllocationPanel />
    </div>
  )
}
