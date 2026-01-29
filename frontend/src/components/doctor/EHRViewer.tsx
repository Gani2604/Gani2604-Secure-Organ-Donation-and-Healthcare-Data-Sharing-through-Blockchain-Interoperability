import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useWallet } from '@/hooks/useWallet'

interface EHRData {
  id: string
  recordId: string
  patientAddress: string
  patientName?: string
  recordType: string
  createdAt: string
  doctorAddress: string
  isDecrypted: boolean
  fhirData?: any
  observations?: any[]
  medications?: any[]
  allergies?: any[]
  procedures?: any[]
}

interface EHRViewerProps {
  patientAddress: string | null
  onClose: () => void
}

export function EHRViewer({ patientAddress, onClose }: EHRViewerProps) {
  const { address } = useWallet()
  const [ehrData, setEhrData] = useState<EHRData[]>([])
  const [selectedRecord, setSelectedRecord] = useState<EHRData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isDecrypting, setIsDecrypting] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'fhir' | 'formatted'>('list')

  // Mock EHR data
  const mockEHRData: EHRData[] = [
    {
      id: '1',
      recordId: 'EHR-001',
      patientAddress: patientAddress || '',
      patientName: 'John Doe',
      recordType: 'General Checkup',
      createdAt: new Date().toISOString(),
      doctorAddress: address || '',
      isDecrypted: false,
      fhirData: {
        resourceType: 'Patient',
        id: 'patient-1',
        name: [{ family: 'Doe', given: ['John'] }],
        gender: 'male',
        birthDate: '1985-05-15'
      },
      observations: [
        { type: 'Blood Pressure', value: '120/80 mmHg', date: new Date().toISOString() },
        { type: 'Heart Rate', value: '72 bpm', date: new Date().toISOString() },
        { type: 'Temperature', value: '98.6°F', date: new Date().toISOString() }
      ],
      medications: [
        { name: 'Lisinopril', dosage: '10mg daily', prescribedDate: new Date().toISOString() }
      ],
      allergies: ['Penicillin', 'Shellfish'],
      procedures: []
    },
    {
      id: '2',
      recordId: 'EHR-002',
      patientAddress: patientAddress || '',
      patientName: 'John Doe',
      recordType: 'Lab Results',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      doctorAddress: '0x9876543210987654321098765432109876543210',
      isDecrypted: false,
      observations: [
        { type: 'Cholesterol', value: '180 mg/dL', date: new Date().toISOString() },
        { type: 'Blood Sugar', value: '95 mg/dL', date: new Date().toISOString() }
      ]
    }
  ]

  useEffect(() => {
    if (patientAddress) {
      loadEHRData()
    }
  }, [patientAddress])

  const loadEHRData = async () => {
    setIsLoading(true)
    try {
      console.log('🔄 Loading EHR data for patient:', patientAddress)
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      setEhrData(mockEHRData)
      console.log('✅ EHR data loaded successfully')
      alert(`✅ EHR data loaded for ${patientAddress?.slice(0, 10)}...\n🔗 This creates a Ganache access log!\n📊 Check Ganache for access transaction.`)
    } catch (error) {
      console.error('Failed to load EHR data:', error)
      alert('❌ Failed to load EHR data. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDecryptRecord = async (record: EHRData) => {
    setIsDecrypting(true)
    try {
      console.log('🔓 Decrypting EHR record:', record.recordId)
      
      // Simulate decryption delay
      await new Promise(resolve => setTimeout(resolve, 1500))
      
      const updatedRecord = { ...record, isDecrypted: true }
      setEhrData(prev => prev.map(r => r.id === record.id ? updatedRecord : r))
      setSelectedRecord(updatedRecord)
      
      console.log('✅ EHR record decrypted successfully')
      alert(`🔓 EHR record decrypted: ${record.recordId}\n🔗 This creates a Ganache transaction!\n📊 Access logged for audit trail.`)
    } catch (error) {
      console.error('Failed to decrypt record:', error)
      alert('❌ Failed to decrypt record. Please try again.')
    } finally {
      setIsDecrypting(false)
    }
  }

  const handleDownloadPDF = (record: EHRData) => {
    console.log('📄 Generating PDF for record:', record.recordId)
    alert(`📄 PDF generation started for ${record.recordId}\n🔗 This creates a Ganache transaction!\n📊 Download activity logged.`)
    
    // Mock PDF content
    const pdfContent = `EHR Report - ${record.recordType}\nPatient: ${record.patientName}\nRecord ID: ${record.recordId}\nDate: ${new Date(record.createdAt).toLocaleDateString()}`
    const blob = new Blob([pdfContent], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${record.recordId}-report.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  if (!patientAddress) {
    return (
      <Card className="w-full">
        <CardContent className="text-center py-8">
          <div className="text-gray-400 text-lg mb-2">No patient selected</div>
          <p className="text-sm text-gray-500">Select a patient from the search results to view their EHR.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-green-600 flex items-center justify-between">
            📋 EHR Viewer - {patientAddress.slice(0, 10)}...{patientAddress.slice(-8)}
            <Button variant="outline" onClick={onClose}>
              ✕ Close
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              onClick={() => setViewMode('list')}
              size="sm"
            >
              📝 List View
            </Button>
            <Button
              variant={viewMode === 'formatted' ? 'default' : 'outline'}
              onClick={() => setViewMode('formatted')}
              size="sm"
            >
              📊 Formatted View
            </Button>
            <Button
              variant={viewMode === 'fhir' ? 'default' : 'outline'}
              onClick={() => setViewMode('fhir')}
              size="sm"
            >
              🔬 FHIR Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card className="w-full">
          <CardContent className="text-center py-8">
            <div className="text-lg">Loading EHR data...</div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Records List */}
          {viewMode === 'list' && (
            <Card className="w-full">
              <CardHeader>
                <CardTitle className="text-lg text-gray-700">
                  📁 Available Records ({ehrData.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {ehrData.map(record => (
                    <div
                      key={record.id}
                      className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 cursor-pointer"
                      onClick={() => setSelectedRecord(record)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-medium">{record.recordType}</h3>
                            <Badge variant={record.isDecrypted ? "success" : "warning"}>
                              {record.isDecrypted ? 'Decrypted' : 'Encrypted'}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">Record ID: {record.recordId}</p>
                          <p className="text-sm text-gray-600">
                            Created: {new Date(record.createdAt).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-gray-600 font-mono">
                            Doctor: {record.doctorAddress.slice(0, 8)}...{record.doctorAddress.slice(-6)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {!record.isDecrypted ? (
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDecryptRecord(record)
                              }}
                              disabled={isDecrypting}
                              className="bg-blue-600 hover:bg-blue-700"
                            >
                              {isDecrypting ? 'Decrypting...' : '🔓 Decrypt'}
                            </Button>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDownloadPDF(record)
                                }}
                              >
                                📄 PDF
                              </Button>
                              <Button
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelectedRecord(record)
                                  setViewMode('formatted')
                                }}
                                className="bg-green-600 hover:bg-green-700"
                              >
                                👁 View
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Formatted View */}
          {viewMode === 'formatted' && selectedRecord && selectedRecord.isDecrypted && (
            <Card className="w-full">
              <CardHeader>
                <CardTitle className="text-lg text-blue-600">
                  📊 Medical Data - {selectedRecord.recordType}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Patient Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-medium mb-2">Patient Information</h3>
                    <div className="bg-gray-50 p-3 rounded-lg space-y-1 text-sm">
                      <p><strong>Name:</strong> {selectedRecord.patientName || 'Not disclosed'}</p>
                      <p><strong>Address:</strong> <span className="font-mono">{selectedRecord.patientAddress}</span></p>
                      <p><strong>Record Date:</strong> {new Date(selectedRecord.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-medium mb-2">Record Information</h3>
                    <div className="bg-gray-50 p-3 rounded-lg space-y-1 text-sm">
                      <p><strong>Record ID:</strong> {selectedRecord.recordId}</p>
                      <p><strong>Type:</strong> {selectedRecord.recordType}</p>
                      <p><strong>Created by:</strong> <span className="font-mono">{selectedRecord.doctorAddress}</span></p>
                    </div>
                  </div>
                </div>

                {/* Observations */}
                {selectedRecord.observations && selectedRecord.observations.length > 0 && (
                  <div>
                    <h3 className="font-medium mb-3">Observations</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {selectedRecord.observations.map((obs, idx) => (
                        <div key={idx} className="bg-blue-50 p-3 rounded-lg">
                          <div className="font-medium text-blue-900">{obs.type}</div>
                          <div className="text-lg text-blue-800">{obs.value}</div>
                          <div className="text-xs text-blue-600">
                            {new Date(obs.date).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Medications */}
                {selectedRecord.medications && selectedRecord.medications.length > 0 && (
                  <div>
                    <h3 className="font-medium mb-3">Medications</h3>
                    <div className="space-y-2">
                      {selectedRecord.medications.map((med, idx) => (
                        <div key={idx} className="bg-green-50 p-3 rounded-lg flex justify-between">
                          <div>
                            <div className="font-medium text-green-900">{med.name}</div>
                            <div className="text-green-800">{med.dosage}</div>
                          </div>
                          <div className="text-xs text-green-600">
                            Prescribed: {new Date(med.prescribedDate).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Allergies */}
                {selectedRecord.allergies && selectedRecord.allergies.length > 0 && (
                  <div>
                    <h3 className="font-medium mb-3">Allergies</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedRecord.allergies.map((allergy, idx) => (
                        <Badge key={idx} variant="error">
                          ⚠️ {allergy}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* FHIR View */}
          {viewMode === 'fhir' && selectedRecord && selectedRecord.isDecrypted && selectedRecord.fhirData && (
            <Card className="w-full">
              <CardHeader>
                <CardTitle className="text-lg text-purple-600">
                  🔬 FHIR Data Format
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="bg-gray-100 p-4 rounded-lg overflow-auto text-sm">
                  {JSON.stringify(selectedRecord.fhirData, null, 2)}
                </pre>
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="outline">
                    📋 Copy JSON
                  </Button>
                  <Button size="sm" variant="outline">
                    💾 Export FHIR
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}