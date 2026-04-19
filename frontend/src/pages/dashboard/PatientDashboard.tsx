import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useWallet } from '@/hooks/useWallet'
import { useDeployedContractSync } from '@/hooks/useDeployedContractSync'
import { apiService } from '@/services/api'

import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { Activity, Heart, Database } from 'lucide-react'
import { SuccessDialog } from '@/components/ui/success-dialog'

// Import Patient Components
import { DonorPledgeForm } from '@/components/patient/DonorPledgeForm'
import { MyPledgeStatus } from '@/components/patient/MyPledgeStatus'
import { OrganRequestForm } from '@/components/patient/OrganRequestForm'
import { MyOrganRequests } from '@/components/patient/MyOrganRequests'
import { EHRUpload } from '@/components/patient/EHRUpload'
import { ConsentManagement } from '@/components/patient/ConsentManagement'
import { ZKProofGenerator } from '@/components/patient/ZKProofGenerator'
import { PatientStats } from '@/components/patient/PatientStats'

// Types
import { 
  DonorRegistrationForm, 
  OrganRequestForm as OrganRequestFormType, 
  EHRUploadForm,
  Donor,
  OrganRequest,
  EHRRecord,
  ConsentRecord,
  EHRAccessLog,
  ZKProof,
  BloodType
} from '@/types'

type TabType = 'overview' | 'donor' | 'requests' | 'ehr' | 'consent' | 'proofs' | 'stats'

export function PatientDashboard() {
  const { address, chainId } = useWallet()
  const { 
    isInitialized: isContractInitialized, 
    isSyncing,
    createPatientRecord,
    registerOrganDonor,
    requestOrganMatch,
    authorizeDoctor,
    blockchainStatus,
    lastTransaction
  } = useDeployedContractSync()
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [isLoading, setIsLoading] = useState(false)
  const [patientRecord, setPatientRecord] = useState<any>(null)

  const [successDialogOpen, setSuccessDialogOpen] = useState(false)
  const [successDialogTitle, setSuccessDialogTitle] = useState('Success')
  const [successDialogMessage, setSuccessDialogMessage] = useState<string | undefined>(undefined)
  const [successDialogDetails, setSuccessDialogDetails] = useState<
    Array<{ label: string; value: string; mono?: boolean }>
  >([])

  // Real data from API (no mock data)
  const [donorPledge, setDonorPledge] = useState<Donor | null>(null)
  const [organRequests, setOrganRequests] = useState<OrganRequest[]>([])
  const [ehrRecords, setEhrRecords] = useState<EHRRecord[]>([])
  const [consents, setConsents] = useState<ConsentRecord[]>([])
  const [accessLogs, setAccessLogs] = useState<EHRAccessLog[]>([])
  const [zkProofs, setZkProofs] = useState<ZKProof[]>([])
  
  const [patientStats, setPatientStats] = useState({
    totalPledges: 0,
    activeRequests: 0,
    ehrRecordsCount: 0,
    consentGrants: 0,
    zkProofsGenerated: 0,
    lastEHRAccess: new Date().toISOString()
  })

  const [ehrTimeline, setEhrTimeline] = useState<Array<{date: string; accessCount: number}>>([])

  // Load patient data on mount
  useEffect(() => {
    const loadPatientData = async () => {
      if (!isContractInitialized) return
      
      try {
        setIsLoading(true)
        console.log('📋 Blockchain initialized, ready for patient operations')
        // Patient records will be created on-demand with blockchain transactions
      } catch (error) {
        console.error('Failed to initialize:', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadPatientData()
  }, [isContractInitialized])

  // Handler functions - Real blockchain interactions
  const handleCreatePatientRecord = async () => {
    try {
      setIsLoading(true)
      console.log('🔄 Creating patient record on blockchain...')
      
      const result = await createPatientRecord(
        'John Doe', // In real app, get from form
        30,         // Age from form
        'O+'        // Blood type from form
      )
      
      if (result) {
        console.log('✅ Patient record created:', result)
        // Set the created patient record
        setPatientRecord(result)
      }
    } catch (error) {
      console.error('❌ Failed to create patient record:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDonorRegistration = async (data: DonorRegistrationForm) => {
    try {
      setIsLoading(true)
      console.log('🔄 Registering organ donor with full details:', data)
      console.log('👤 Patient Address:', address)
      
      // Create FormData for file upload to backend API
      const apiFormData = new FormData()
      apiFormData.append('fullName', data.name)
      apiFormData.append('age', data.age.toString())
      apiFormData.append('bloodType', data.bloodType)
      
      // Handle organs array
      data.organs.forEach((organ: string) => {
        apiFormData.append('organsToDonate', organ)
      })
      
      apiFormData.append('medicalHistory', 'No significant medical history')
      
      // Handle emergency contact as JSON string
      if (data.emergencyContact) {
        apiFormData.append('emergencyContact', JSON.stringify(data.emergencyContact))
      }
      
      apiFormData.append('donorAddress', address || '')
      
      // Add file if exists
      if (data.medicalHistory) {
        apiFormData.append('file', data.medicalHistory)
      }
      
      // Call backend API which creates blockchain transaction with ALL parameters
      const response = await apiService.createDonorPledge(apiFormData)
      
      if (response.success) {
        console.log('✅ Donor pledge registered successfully!')
        console.log('📋 Pledge ID:', response.data.pledgeId)
        console.log('🔗 Transaction Hash:', response.data.txHash)
        console.log('⛽ Gas Used:', response.data.gasUsed)
        console.log('📊 Donor Details Sent to Blockchain:')
        console.log('   - Name:', data.name)
        console.log('   - Age:', data.age)
        console.log('   - Blood Type:', data.bloodType)
        console.log('   - Organs:', data.organs.join(', '))
        
        setSuccessDialogTitle('Donor Pledge Created')
        setSuccessDialogMessage('Your donor pledge was submitted successfully.')
        setSuccessDialogDetails([
          { label: 'Name', value: String(data.name) },
          { label: 'Age', value: String(data.age) },
          { label: 'Blood Type', value: String(data.bloodType) },
          { label: 'Organs', value: data.organs.join(', ') },
          { label: 'Pledge ID', value: String(response.data.pledgeId), mono: true },
          { label: 'TX Hash', value: String(response.data.txHash), mono: true },
          { label: 'Status', value: 'Submitted' },
        ])
        setSuccessDialogOpen(true)
      }
    } catch (error: any) {
      console.error('❌ Failed to register organ donor:', error)
      alert(`❌ Failed to register donor: ${error.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  const handleOrganRequest = async (data: OrganRequestFormType) => {
    try {
      setIsLoading(true)
      console.log('🔄 Requesting organ match on blockchain:', data)
      
      const result = await requestOrganMatch(
        data.organType,
        data.urgencyLevel.toString() // Convert number to string
      )
      
      if (result) {
        console.log('✅ Organ match requested:', result)
      }
    } catch (error) {
      console.error('❌ Failed to request organ match:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleEHRUpload = async (data: EHRUploadForm) => {
    console.log('🔄 EHR upload (off-chain storage + blockchain hash):', data)
    // In a real implementation:
    // 1. Upload file to IPFS or secure storage
    // 2. Store file hash on blockchain
    // 3. Encrypt sensitive data
  }

  const handleGrantConsent = async (doctorAddress: string, purpose: string) => {
    console.log('🔄 Grant consent:', { doctorAddress, purpose })
    // Implementation would call smart contract
  }

  const handleRevokeConsent = async (consentId: string) => {
    console.log('� Revoke consent:', consentId)
    // Implementation would call smart contract
  }

  const handleGenerateZKProof = async (type: 'ELIGIBILITY' | 'COMPATIBILITY' | 'MEDICAL_HISTORY') => {
    console.log('🔄 Generate ZK proof:', type)
    // Implementation would generate ZK proof
  }

  const handleShareZKProof = async (proof: ZKProof, doctorAddress: string) => {
    console.log('🔄 Share ZK proof:', { proof: proof.id, doctorAddress })
    // Implementation would share proof
  }

  const handleRevokePledge = async () => {
    console.log('🔄 Revoke pledge')
    // Implementation would call smart contract
  }

  const handleViewRequestDetails = (request: OrganRequest) => {
    console.log('📋 View request details:', request.id)
  }

  const tabs = [
    { id: 'overview' as TabType, label: '📊 Overview', icon: '📊' },
    { id: 'donor' as TabType, label: '🫀 Donor Status', icon: '🫀' },
    { id: 'requests' as TabType, label: '🩺 Organ Requests', icon: '🩺' },
    { id: 'ehr' as TabType, label: '📋 Health Records', icon: '📋' },
    { id: 'consent' as TabType, label: '🔒 Consent Management', icon: '🔒' },
    { id: 'proofs' as TabType, label: '🔐 ZK Proofs', icon: '🔐' },
    { id: 'stats' as TabType, label: '📈 Statistics', icon: '📈' }
  ]

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-6">
            {/* Blockchain Status */}
            <Card className="border-blue-200 bg-blue-50">
              <CardHeader>
                <CardTitle className="flex items-center text-blue-800">
                  <Database className="w-5 h-5 mr-2" />
                  Blockchain Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                      isContractInitialized 
                        ? 'bg-green-100 text-green-800' 
                        : isSyncing 
                        ? 'bg-yellow-100 text-yellow-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {isContractInitialized ? (
                        <>
                          <Activity className="w-4 h-4 mr-1" />
                          Connected
                        </>
                      ) : isSyncing ? (
                        <>
                          <LoadingSpinner size="sm" className="mr-1" />
                          Connecting...
                        </>
                      ) : (
                        'Disconnected'
                      )}
                    </div>
                    <p className="text-xs text-gray-600 mt-1">Contract Status</p>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-lg font-semibold text-gray-900">
                      {blockchainStatus?.chainId ? `Chain ${blockchainStatus.chainId}` : 'Unknown'}
                    </div>
                    <p className="text-xs text-gray-600">Network</p>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-lg font-mono text-gray-900">
                      {blockchainStatus?.userAddress ?
                        `${blockchainStatus.userAddress.slice(0, 6)}...${blockchainStatus.userAddress.slice(-4)}` :
                        'N/A'
                      }
                    </div>
                    <p className="text-xs text-gray-600">Contract Address</p>
                  </div>
                </div>

                {!patientRecord && isContractInitialized && (
                  <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-medium text-yellow-800">
                          Create Patient Record
                        </h4>
                        <p className="text-sm text-yellow-700">
                          Register your medical profile on the blockchain
                        </p>
                      </div>
                      <Button
                        onClick={handleCreatePatientRecord}
                        disabled={isLoading}
                        className="bg-yellow-600 hover:bg-yellow-700 text-white"
                      >
                        {isLoading ? (
                          <>
                            <LoadingSpinner size="sm" className="mr-2" />
                            Creating...
                          </>
                        ) : (
                          <>
                            <Heart className="w-4 h-4 mr-2" />
                            Create Record
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}

                {patientRecord && (
                  <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                    <h4 className="text-sm font-medium text-green-800 mb-2">
                      Patient Record Found
                    </h4>
                    <div className="text-sm text-green-700">
                      <p><strong>Name:</strong> {patientRecord.name}</p>
                      <p><strong>Age:</strong> {patientRecord.age}</p>
                      <p><strong>Blood Type:</strong> {patientRecord.bloodType}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Patient Statistics */}
            <PatientStats 
              stats={patientStats} 
              ehrAccessTimeline={ehrTimeline}
            />
          </div>
        )
      
      case 'donor':
        return (
          <div className="space-y-6">
            <MyPledgeStatus 
              pledge={donorPledge} 
              onRevoke={handleRevokePledge}
            />
            {!donorPledge && (
              <DonorPledgeForm onSubmit={handleDonorRegistration} />
            )}
          </div>
        )
      
      case 'requests':
        return (
          <div className="space-y-6">
            <OrganRequestForm 
              userBloodType={BloodType.O_POS}
              onSubmit={handleOrganRequest}
            />
            <MyOrganRequests 
              requests={organRequests}
              onViewDetails={handleViewRequestDetails}
            />
          </div>
        )
      
      case 'ehr':
        return (
          <EHRUpload 
            onUpload={handleEHRUpload}
            records={ehrRecords}
          />
        )
      
      case 'consent':
        return (
          <ConsentManagement 
            consents={consents}
            accessLogs={accessLogs}
            onGrantConsent={handleGrantConsent}
            onRevokeConsent={handleRevokeConsent}
          />
        )
      
      case 'proofs':
        return (
          <ZKProofGenerator 
            proofs={zkProofs}
            onGenerateProof={handleGenerateZKProof}
            onShareProof={handleShareZKProof}
          />
        )
      
      case 'stats':
        return (
          <PatientStats 
            stats={patientStats} 
            ehrAccessTimeline={ehrTimeline}
          />
        )
      
      default:
        return <div>Tab not found</div>
    }
  }

  return (
    <div className="p-6 bg-gradient-to-br from-blue-50 to-indigo-100 min-h-screen">
      <SuccessDialog
        open={successDialogOpen}
        onOpenChange={setSuccessDialogOpen}
        title={successDialogTitle}
        message={successDialogMessage}
        details={successDialogDetails}
        ganacheText="For more details view in Ganache."
      />
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Patient Dashboard</h1>
            <p className="text-gray-600">Comprehensive healthcare data management on blockchain</p>
          </div>
          <div className="text-sm text-gray-700 bg-white px-4 py-2 rounded-full shadow-md border">
            <span className="font-semibold">Connected:</span> {address?.slice(0, 6)}...{address?.slice(-4)} | 
            <span className="font-semibold ml-2">Chain:</span> {chainId}
          </div>
        </div>
        
        {/* Tab Navigation */}
        <div className="bg-white rounded-lg shadow-lg mb-6 overflow-hidden">
          <div className="flex overflow-x-auto">
            {tabs.map(tab => (
              <Button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                variant={activeTab === tab.id ? 'default' : 'ghost'}
                className={`flex-shrink-0 px-4 py-3 text-sm font-medium rounded-none border-b-2 transition-colors ${
                  activeTab === tab.id 
                    ? 'border-blue-500 bg-blue-50 text-blue-600' 
                    : 'border-transparent hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          {renderTabContent()}
        </div>
      </div>
    </div>
  )
}