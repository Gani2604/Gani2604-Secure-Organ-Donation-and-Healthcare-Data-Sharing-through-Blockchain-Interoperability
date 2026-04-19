import { useState, useEffect } from 'react'
import { useWalletStore } from '@/store/walletStore'
import { apiService } from '@/services/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Lock, Unlock, Trash2, Plus, Shield, AlertCircle, CheckCircle2, Clock } from 'lucide-react'

interface Consent {
  id: string
  patientAddress: string
  doctorAddress: string
  recordId: string
  isGranted: boolean
  grantedAt: string
  expiresAt?: string
  revokedAt?: string
}

export function ConsentManagementPage() {
  const { address } = useWalletStore()
  const [consents, setConsents] = useState<Consent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showGrantForm, setShowGrantForm] = useState(false)
  const [grantFormData, setGrantFormData] = useState({
    doctorAddress: '',
    recordId: '',
    expiryDays: '30'
  })

  useEffect(() => {
    loadConsents()
  }, [address])

  const loadConsents = async () => {
    if (!address) return

    try {
      setLoading(true)
      setError('')
      const response = await apiService.getMedicalRecordConsents(address)
      
      if (response.success && response.data) {
        setConsents(response.data)
      }
    } catch (err: any) {
      console.error('Error loading consents:', err)
      setError('Failed to load consent records')
    } finally {
      setLoading(false)
    }
  }

  const handleGrantConsent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!address) return

    try {
      setError('')
      setSuccess('')

      // Calculate expiry date
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + parseInt(grantFormData.expiryDays))

      const response = await apiService.grantMedicalRecordConsent({
        patientAddress: address,
        granteeAddress: grantFormData.doctorAddress,
        recordIds: [grantFormData.recordId],
        expiresAt: expiresAt.toISOString()
      })

      if (response.success) {
        setSuccess('Access granted successfully!')
        setShowGrantForm(false)
        setGrantFormData({ doctorAddress: '', recordId: '', expiryDays: '30' })
        loadConsents()
        setTimeout(() => setSuccess(''), 3000)
      } else {
        setError(response.message || 'Failed to grant access')
      }
    } catch (err: any) {
      console.error('Error granting consent:', err)
      setError(err.message || 'Failed to grant access')
    }
  }

  const handleRevokeConsent = async (consentId: string, granteeAddress: string) => {
    if (!confirm('Are you sure you want to revoke access? This action cannot be undone.')) {
      return
    }

    try {
      setError('')
      setSuccess('')

      const response = await apiService.revokeMedicalRecordConsent(consentId, address!)

      if (response.success) {
        setSuccess('Access revoked successfully!')
        loadConsents()
        setTimeout(() => setSuccess(''), 3000)
      } else {
        setError(response.message || 'Failed to revoke access')
      }
    } catch (err: any) {
      console.error('Error revoking consent:', err)
      setError(err.message || 'Failed to revoke access')
    }
  }

  const isExpired = (expiresAt?: string) => {
    if (!expiresAt) return false
    return new Date(expiresAt) < new Date()
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const truncateAddress = (addr: string | undefined) => {
    if (!addr) return 'N/A'
    return `${addr.substring(0, 10)}...${addr.substring(addr.length - 8)}`
  }

  if (!address) {
    return (
      <div className="text-center py-12">
        <Shield className="w-16 h-16 mx-auto text-gray-400 mb-4" />
        <p className="text-gray-600">Please connect your wallet to manage consent</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Consent Management</h1>
          <p className="text-gray-600">
            Manage who has access to your medical records
          </p>
        </div>

        <Button
          onClick={() => setShowGrantForm(!showGrantForm)}
          className="bg-green-600 hover:bg-green-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Grant Access
        </Button>
      </div>

      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert className="bg-red-50 border-red-200">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <AlertDescription className="text-red-800">{error}</AlertDescription>
        </Alert>
      )}

      {/* Grant Access Form */}
      {showGrantForm && (
        <Card className="border-2 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Unlock className="w-5 h-5" />
              <span>Grant Record Access</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGrantConsent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Doctor's Wallet Address</label>
                <Input
                  type="text"
                  value={grantFormData.doctorAddress}
                  onChange={(e) => setGrantFormData({ ...grantFormData, doctorAddress: e.target.value })}
                  placeholder="0x..."
                  required
                  pattern="^0x[a-fA-F0-9]{40}$"
                  title="Enter a valid Ethereum address"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Record ID</label>
                <Input
                  type="text"
                  value={grantFormData.recordId}
                  onChange={(e) => setGrantFormData({ ...grantFormData, recordId: e.target.value })}
                  placeholder="EHR-..."
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  You can find the Record ID in your Medical Records page
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Access Duration (days)</label>
                <Input
                  type="number"
                  value={grantFormData.expiryDays}
                  onChange={(e) => setGrantFormData({ ...grantFormData, expiryDays: e.target.value })}
                  min="1"
                  max="365"
                  required
                />
              </div>

              <div className="flex items-center space-x-2">
                <Button type="submit" className="bg-green-600 hover:bg-green-700">
                  <Unlock className="w-4 h-4 mr-2" />
                  Grant Access
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowGrantForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Consent List */}
      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            Loading consent records...
          </CardContent>
        </Card>
      ) : consents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Shield className="w-16 h-16 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-600">No consent records yet</p>
            <p className="text-sm text-gray-500 mt-2">
              Grant access to healthcare providers to view your medical records
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {consents.map((consent) => (
            <Card
              key={consent.id}
              className={`${
                !(consent.isGranted || consent.isActive)
                  ? 'border-red-200 bg-red-50'
                  : isExpired(consent.expiresAt)
                  ? 'border-orange-200 bg-orange-50'
                  : 'border-green-200 bg-green-50'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0 mt-1">
                      {(consent.isGranted || consent.isActive) && !isExpired(consent.expiresAt) ? (
                        <Unlock className="w-6 h-6 text-green-600" />
                      ) : (
                        <Lock className="w-6 h-6 text-red-600" />
                      )}
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <h3 className="font-semibold text-gray-900">
                          {(consent.isGranted || consent.isActive) ? 'Access Granted' : 'Access Revoked'}
                        </h3>
                        {(consent.isGranted || consent.isActive) && !isExpired(consent.expiresAt) && (
                          <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded">
                            Active
                          </span>
                        )}
                        {isExpired(consent.expiresAt) && (
                          <span className="px-2 py-0.5 bg-orange-100 text-orange-800 text-xs font-medium rounded flex items-center">
                            <Clock className="w-3 h-3 mr-1" />
                            Expired
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 text-sm text-gray-600">
                        <div>
                          <span className="font-medium">Doctor:</span>{' '}
                          <code className="text-xs bg-gray-100 px-2 py-0.5 rounded">
                            {truncateAddress(consent.granteeAddress || consent.doctorAddress)}
                          </code>
                        </div>
                        <div>
                          <span className="font-medium">Record ID:</span>{' '}
                          <span className="text-xs">{consent.recordId}</span>
                        </div>
                        <div>
                          <span className="font-medium">Granted:</span>{' '}
                          {formatDate(consent.grantedAt)}
                        </div>
                        {consent.expiresAt && (
                          <div>
                            <span className="font-medium">Expires:</span>{' '}
                            {formatDate(consent.expiresAt)}
                          </div>
                        )}
                        {consent.revokedAt && (
                          <div>
                            <span className="font-medium">Revoked:</span>{' '}
                            {formatDate(consent.revokedAt)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {(consent.isGranted || consent.isActive) && !isExpired(consent.expiresAt) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRevokeConsent(consent.consentId, consent.granteeAddress || consent.doctorAddress)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Revoke
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Info Card */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="p-4">
          <div className="flex items-start space-x-3">
            <Shield className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-900">
              <p className="font-medium mb-1">About Consent Management</p>
              <ul className="space-y-1 list-disc list-inside text-blue-800">
                <li>Grant healthcare providers temporary access to your medical records</li>
                <li>Set expiry dates for automatic access revocation</li>
                <li>Revoke access at any time</li>
                <li>All access is logged on the blockchain for transparency</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
