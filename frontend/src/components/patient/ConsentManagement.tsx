import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useWallet } from '@/hooks/useWallet'
import { ConsentRecord, EHRAccessLog } from '@/types'

interface ConsentManagementProps {
  consents: ConsentRecord[]
  accessLogs: EHRAccessLog[]
  onGrantConsent: (doctorAddress: string, purpose: string) => void
  onRevokeConsent: (consentId: string) => void
}

export function ConsentManagement({ consents, accessLogs, onGrantConsent, onRevokeConsent }: ConsentManagementProps) {
  const { address } = useWallet()
  const [showGrantForm, setShowGrantForm] = useState(false)
  const [showAccessLogs, setShowAccessLogs] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [grantForm, setGrantForm] = useState({
    doctorAddress: '',
    purpose: ''
  })

  const handleGrantConsent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!grantForm.doctorAddress || !grantForm.purpose) return

    setIsProcessing(true)
    try {
      await onGrantConsent(grantForm.doctorAddress, grantForm.purpose)
      console.log('🔄 Consent granted to:', grantForm.doctorAddress)
      alert(`✅ Consent granted to ${grantForm.doctorAddress}\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for transaction details.`)
      
      setGrantForm({ doctorAddress: '', purpose: '' })
      setShowGrantForm(false)
    } catch (error) {
      console.error('Failed to grant consent:', error)
      alert('❌ Failed to grant consent. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleRevokeConsent = async (consentId: string) => {
    if (!window.confirm('Are you sure you want to revoke this consent?')) return

    setIsProcessing(true)
    try {
      await onRevokeConsent(consentId)
      console.log('🔄 Consent revoked:', consentId)
      alert(`✅ Consent revoked\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for transaction details.`)
    } catch (error) {
      console.error('Failed to revoke consent:', error)
      alert('❌ Failed to revoke consent. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Consent Management */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-indigo-600 flex items-center justify-between">
            🔒 Consent Management
            <Button
              onClick={() => setShowGrantForm(true)}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              Grant New Consent
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {consents.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No consent records found
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Doctor Address</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Granted Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consents.map(consent => (
                  <TableRow key={consent.id}>
                    <TableCell className="font-mono">
                      {consent.doctorAddress.slice(0, 8)}...{consent.doctorAddress.slice(-6)}
                    </TableCell>
                    <TableCell>{consent.purpose}</TableCell>
                    <TableCell>
                      <Badge variant={consent.isGranted ? "success" : "error"}>
                        {consent.isGranted ? "Active" : "Revoked"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(consent.grantedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {consent.isGranted ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleRevokeConsent(consent.id)}
                          disabled={isProcessing}
                        >
                          Revoke
                        </Button>
                      ) : (
                        <Badge variant="default">Revoked</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Access Logs */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-gray-600 flex items-center justify-between">
            📋 Access Log Viewer
            <Button
              variant="outline"
              onClick={() => setShowAccessLogs(!showAccessLogs)}
            >
              {showAccessLogs ? 'Hide Logs' : 'View Access Logs'}
            </Button>
          </CardTitle>
        </CardHeader>
        {showAccessLogs && (
          <CardContent>
            {accessLogs.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No access logs found
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Accessor</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Record ID</TableHead>
                    <TableHead>Access Time</TableHead>
                    <TableHead>IP Address</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accessLogs.map(log => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono">
                        {log.accessorAddress.slice(0, 8)}...{log.accessorAddress.slice(-6)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={log.accessorRole === 'DOCTOR' ? "success" : "info"}>
                          {log.accessorRole}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono">{log.recordId}</TableCell>
                      <TableCell>
                        {new Date(log.accessTime).toLocaleString()}
                      </TableCell>
                      <TableCell>{log.ipAddress || 'N/A'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        )}
      </Card>

      {/* Grant Consent Modal */}
      {showGrantForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex justify-between items-center">
                Grant New Consent
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowGrantForm(false)}
                >
                  ✕
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGrantConsent} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Doctor Wallet Address *</label>
                  <input
                    type="text"
                    value={grantForm.doctorAddress}
                    onChange={(e) => setGrantForm(prev => ({...prev, doctorAddress: e.target.value}))}
                    required
                    placeholder="0x..."
                    className="w-full p-2 border border-gray-300 rounded-md font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Purpose *</label>
                  <textarea
                    value={grantForm.purpose}
                    onChange={(e) => setGrantForm(prev => ({...prev, purpose: e.target.value}))}
                    required
                    placeholder="Describe the purpose for accessing your health records..."
                    className="w-full p-2 border border-gray-300 rounded-md min-h-[80px]"
                  />
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <p className="text-yellow-800 text-sm">
                    ⚠️ This will grant the doctor access to view your encrypted health records.
                    You can revoke this consent at any time.
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowGrantForm(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isProcessing}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                  >
                    {isProcessing ? 'Granting...' : 'Grant Consent'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}