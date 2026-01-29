import { useState, useEffect } from 'react'
import { Search, Download, Copy, Share2, Check, FileJson, ExternalLink, AlertCircle, CheckCircle } from 'lucide-react'

interface Patient {
  address: string
  name: string
  age: number
  bloodType: string
}

interface FHIRResource {
  resourceType: string
  id: string
  data: any
}

type ResourceType = 'Patient' | 'Observation' | 'Condition' | 'MedicationRequest' | 'AllergyIntolerance'

export default function DoctorFHIRViewer() {
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(false)
  
  const [activeResourceType, setActiveResourceType] = useState<ResourceType>('Patient')
  const [fhirData, setFhirData] = useState<any>(null)
  const [isValidFHIR, setIsValidFHIR] = useState<boolean | null>(null)
  const [copied, setCopied] = useState(false)
  
  const [showShareModal, setShowShareModal] = useState(false)
  const [shareEndpoint, setShareEndpoint] = useState('')
  const [sharing, setSharing] = useState(false)

  // Mock patients
  const mockPatients: Patient[] = [
    { address: '0x1234567890123456789012345678901234567890', name: 'Priya Sharma', age: 45, bloodType: 'A+' },
    { address: '0x2345678901234567890123456789012345678901', name: 'Arjun Patel', age: 38, bloodType: 'O+' },
    { address: '0x3456789012345678901234567890123456789012', name: 'Deepak Reddy', age: 52, bloodType: 'B+' }
  ];

  // Mock FHIR data
  const mockFHIRData: Record<string, Record<ResourceType, any>> = {
    '0x1234567890123456789012345678901234567890': {
      Patient: {
        resourceType: 'Patient',
        id: 'patient-001',
        identifier: [
          {
            system: 'http://hospital.org/patients',
            value: 'P-2024-001'
          }
        ],
        name: [
          {
            use: 'official',
            family: 'Sharma',
            given: ['Priya']
          }
        ],
        gender: 'female',
        birthDate: '1979-01-15',
        address: [
          {
            use: 'home',
            line: ['123 MG Road'],
            city: 'Mumbai',
            state: 'Maharashtra',
            postalCode: '400001',
            country: 'India'
          }
        ],
        telecom: [
          {
            system: 'phone',
            value: '+91-98765-43210',
            use: 'mobile'
          },
          {
            system: 'email',
            value: 'priya.sharma@email.com'
          }
        ]
      },
      Observation: {
        resourceType: 'Observation',
        id: 'obs-001',
        status: 'final',
        category: [
          {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/observation-category',
                code: 'laboratory',
                display: 'Laboratory'
              }
            ]
          }
        ],
        code: {
          coding: [
            {
              system: 'http://loinc.org',
              code: '2160-0',
              display: 'Creatinine'
            }
          ]
        },
        subject: {
          reference: 'Patient/patient-001'
        },
        effectiveDateTime: '2024-01-15T10:30:00Z',
        valueQuantity: {
          value: 2.1,
          unit: 'mg/dL',
          system: 'http://unitsofmeasure.org',
          code: 'mg/dL'
        }
      },
      Condition: {
        resourceType: 'Condition',
        id: 'condition-001',
        clinicalStatus: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/condition-clinical',
              code: 'active'
            }
          ]
        },
        verificationStatus: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status',
              code: 'confirmed'
            }
          ]
        },
        category: [
          {
            coding: [
              {
                system: 'http://terminology.hl7.org/CodeSystem/condition-category',
                code: 'encounter-diagnosis',
                display: 'Encounter Diagnosis'
              }
            ]
          }
        ],
        code: {
          coding: [
            {
              system: 'http://snomed.info/sct',
              code: '709044004',
              display: 'Chronic kidney disease stage 3'
            }
          ],
          text: 'Chronic Kidney Disease Stage 3'
        },
        subject: {
          reference: 'Patient/patient-001'
        },
        onsetDateTime: '2023-06-10'
      },
      MedicationRequest: {
        resourceType: 'MedicationRequest',
        id: 'med-001',
        status: 'active',
        intent: 'order',
        medicationCodeableConcept: {
          coding: [
            {
              system: 'http://www.nlm.nih.gov/research/umls/rxnorm',
              code: '197361',
              display: 'Lisinopril 10 MG Oral Tablet'
            }
          ],
          text: 'Lisinopril 10mg'
        },
        subject: {
          reference: 'Patient/patient-001'
        },
        authoredOn: '2024-01-10',
        dosageInstruction: [
          {
            text: 'Take 1 tablet daily',
            timing: {
              repeat: {
                frequency: 1,
                period: 1,
                periodUnit: 'd'
              }
            },
            route: {
              coding: [
                {
                  system: 'http://snomed.info/sct',
                  code: '26643006',
                  display: 'Oral route'
                }
              ]
            }
          }
        ]
      },
      AllergyIntolerance: {
        resourceType: 'AllergyIntolerance',
        id: 'allergy-001',
        clinicalStatus: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical',
              code: 'active'
            }
          ]
        },
        verificationStatus: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-verification',
              code: 'confirmed'
            }
          ]
        },
        type: 'allergy',
        category: ['medication'],
        criticality: 'high',
        code: {
          coding: [
            {
              system: 'http://www.nlm.nih.gov/research/umls/rxnorm',
              code: '7984',
              display: 'Penicillin'
            }
          ],
          text: 'Penicillin'
        },
        patient: {
          reference: 'Patient/patient-001'
        },
        reaction: [
          {
            manifestation: [
              {
                coding: [
                  {
                    system: 'http://snomed.info/sct',
                    code: '271807003',
                    display: 'Skin rash'
                  }
                ]
              }
            ],
            severity: 'moderate'
          }
        ]
      }
    }
  }

  useEffect(() => {
    fetchPatients()
  }, [])

  useEffect(() => {
    if (selectedPatient) {
      fetchFHIRData(selectedPatient.address, activeResourceType)
    }
  }, [selectedPatient, activeResourceType])

  const fetchPatients = async () => {
    setLoading(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 300))
      setPatients(mockPatients)
    } catch (error) {
      console.error('Error fetching patients:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchFHIRData = async (patientAddress: string, resourceType: ResourceType) => {
    setLoading(true)
    setIsValidFHIR(null)
    try {
      // TODO: Replace with actual API call
      // const response = await fetch(`/api/fhir/patient-data/${patientAddress}?resourceType=${resourceType}`)
      // const data = await response.json()
      // setFhirData(data)
      
      await new Promise(resolve => setTimeout(resolve, 500))
      const data = mockFHIRData[patientAddress]?.[resourceType] || null
      setFhirData(data)
      
      // Validate FHIR
      if (data) {
        await validateFHIR(data)
      }
    } catch (error) {
      console.error('Error fetching FHIR data:', error)
    } finally {
      setLoading(false)
    }
  }

  const validateFHIR = async (data: any) => {
    try {
      // TODO: Replace with actual validation API
      // const response = await fetch('/api/fhir/validate', {
      //   method: 'POST',
      //   body: JSON.stringify(data)
      // })
      // const result = await response.json()
      // setIsValidFHIR(result.valid)
      
      await new Promise(resolve => setTimeout(resolve, 300))
      // Simple validation: check if has resourceType
      setIsValidFHIR(data && data.resourceType !== undefined)
    } catch (error) {
      console.error('Error validating FHIR:', error)
      setIsValidFHIR(false)
    }
  }

  const filteredPatients = patients.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.address.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const copyToClipboard = () => {
    if (fhirData) {
      navigator.clipboard.writeText(JSON.stringify(fhirData, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const downloadFHIRBundle = () => {
    if (!selectedPatient) return

    // Create FHIR Bundle with all resources
    const bundle = {
      resourceType: 'Bundle',
      type: 'collection',
      timestamp: new Date().toISOString(),
      entry: Object.values(mockFHIRData[selectedPatient.address] || {}).map(resource => ({
        resource
      }))
    }

    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fhir-bundle-${selectedPatient.name.replace(' ', '-')}-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const shareWithExternal = async () => {
    if (!shareEndpoint.trim()) {
      alert('Please enter a valid endpoint URL')
      return
    }

    setSharing(true)
    try {
      // TODO: Replace with actual API call
      // await fetch('/api/fhir/share-external', {
      //   method: 'POST',
      //   body: JSON.stringify({ endpoint: shareEndpoint, patientAddress: selectedPatient?.address })
      // })
      
      await new Promise(resolve => setTimeout(resolve, 1000))
      alert('FHIR data shared successfully')
      setShowShareModal(false)
      setShareEndpoint('')
    } catch (error) {
      console.error('Error sharing FHIR data:', error)
      alert('Failed to share FHIR data')
    } finally {
      setSharing(false)
    }
  }

  const resourceTypes: ResourceType[] = ['Patient', 'Observation', 'Condition', 'MedicationRequest', 'AllergyIntolerance']

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">FHIR Data Viewer & Export</h2>
        <p className="text-sm text-gray-600 mt-1">
          View patient data in FHIR R4 format and export/share with external systems
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Patient List */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Select Patient</h3>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                </div>
              ) : filteredPatients.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No patients found</div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {filteredPatients.map((patient) => (
                    <button
                      key={patient.address}
                      onClick={() => setSelectedPatient(patient)}
                      className={`w-full text-left p-4 hover:bg-gray-50 transition ${
                        selectedPatient?.address === patient.address ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                      }`}
                    >
                      <div className="font-medium text-gray-900">{patient.name}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {patient.age} years • {patient.bloodType}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FHIR Data Viewer */}
        <div className="lg:col-span-3">
          {!selectedPatient ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <FileJson className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Patient Selected</h3>
              <p className="text-gray-600">Select a patient to view their FHIR data</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Patient Info & Actions */}
              <div className="bg-white rounded-lg shadow p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{selectedPatient.name}</h3>
                    <p className="text-sm text-gray-600">FHIR R4 Format</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={copyToClipboard}
                      disabled={!fhirData}
                      className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      onClick={downloadFHIRBundle}
                      className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      <Download className="w-4 h-4" />
                      Download Bundle
                    </button>
                    <button
                      onClick={() => setShowShareModal(true)}
                      className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                    >
                      <Share2 className="w-4 h-4" />
                      Share
                    </button>
                  </div>
                </div>

                {/* Validation Status */}
                {isValidFHIR !== null && (
                  <div className={`mt-3 flex items-center gap-2 text-sm ${isValidFHIR ? 'text-green-700' : 'text-red-700'}`}>
                    {isValidFHIR ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>Valid FHIR R4 Resource</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-4 h-4" />
                        <span>Invalid FHIR Format</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Resource Type Tabs */}
              <div className="bg-white rounded-lg shadow">
                <div className="border-b border-gray-200">
                  <div className="flex overflow-x-auto">
                    {resourceTypes.map((type) => (
                      <button
                        key={type}
                        onClick={() => setActiveResourceType(type)}
                        className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition ${
                          activeResourceType === type
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-gray-600 hover:text-gray-900'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* JSON Viewer */}
                <div className="p-4">
                  {loading ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                  ) : !fhirData ? (
                    <div className="text-center py-12">
                      <FileJson className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <p className="text-gray-600">No {activeResourceType} data available</p>
                    </div>
                  ) : (
                    <div className="relative">
                      <pre className="bg-gray-50 p-4 rounded-lg overflow-x-auto text-xs font-mono max-h-[500px] overflow-y-auto">
                        {JSON.stringify(fhirData, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>

              {/* FHIR Specification Link */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <FileJson className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm text-blue-900 font-medium mb-1">FHIR R4 Specification</p>
                    <p className="text-sm text-blue-800 mb-2">
                      This data conforms to the HL7 FHIR R4 standard for healthcare data exchange.
                    </p>
                    <a
                      href="https://hl7.org/fhir/R4/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      View FHIR R4 Documentation
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full">
            <div className="border-b border-gray-200 px-6 py-4">
              <h3 className="text-xl font-bold text-gray-900">Share with External Hospital</h3>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hospital FHIR Endpoint URL
                </label>
                <input
                  type="url"
                  value={shareEndpoint}
                  onChange={(e) => setShareEndpoint(e.target.value)}
                  placeholder="https://hospital.example.com/fhir"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-sm text-yellow-800">
                  <strong>Note:</strong> Ensure the receiving hospital has proper authorization and consent from the patient before sharing.
                </p>
              </div>
            </div>
            <div className="bg-gray-50 border-t border-gray-200 px-6 py-4 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowShareModal(false)
                  setShareEndpoint('')
                }}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={shareWithExternal}
                disabled={sharing}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {sharing ? 'Sharing...' : 'Share Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
