import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export function OrganMatchingTool() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-orange-600">🤖 AI Organ Matching Tool</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p>Advanced organ matching algorithm coming soon...</p>
        <Button className="bg-orange-600 hover:bg-orange-700">
          Run Matching Algorithm
        </Button>
      </CardContent>
    </Card>
  )
}

export function ZKProofVerifier() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-red-600">🔐 ZK Proof Verifier</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p>Upload and verify patient zero-knowledge proofs...</p>
        <Button className="bg-red-600 hover:bg-red-700">
          Verify Proof
        </Button>
      </CardContent>
    </Card>
  )
}

export function UploadPatientEHR() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-indigo-600">📤 Upload Patient EHR</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p>Upload electronic health records for patients...</p>
        <Button className="bg-indigo-600 hover:bg-indigo-700">
          Upload EHR
        </Button>
      </CardContent>
    </Card>
  )
}

export function DoctorStats() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-cyan-600">📊 Doctor Statistics</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-blue-900">42</div>
            <div className="text-sm text-blue-600">Total Patients</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-green-900">15</div>
            <div className="text-sm text-green-600">EHR Uploads</div>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-purple-900">8</div>
            <div className="text-sm text-purple-600">Proofs Verified</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}