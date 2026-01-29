import { DonorVerificationQueue } from '@/components/admin/AdminComponents'

export function AdminDonorVerification() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Donor Verification Queue</h1>
      <p className="text-gray-600">Review and approve pending donor pledges</p>
      <DonorVerificationQueue />
    </div>
  )
}
