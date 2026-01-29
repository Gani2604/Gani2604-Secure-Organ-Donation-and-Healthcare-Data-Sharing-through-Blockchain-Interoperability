import { ContractManagement } from '@/components/admin/AdminComponents'

export default function AdminContracts() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Contract Management</h1>
        <p className="text-gray-600 mt-2">
          Manage and monitor smart contracts on the blockchain
        </p>
      </div>
      <ContractManagement />
    </div>
  )
}
