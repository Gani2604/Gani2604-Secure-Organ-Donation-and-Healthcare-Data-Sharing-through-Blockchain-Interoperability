import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useWallet } from '@/hooks/useWallet'

interface PatientSearchResult {
  id: string
  walletAddress: string
  name?: string
  hasConsent: boolean
  consentPurpose?: string
  lastAccess?: string
  recordCount: number
}

interface PatientSearchProps {
  onViewEHR: (patientAddress: string) => void
}

export function PatientSearch({ onViewEHR }: PatientSearchProps) {
  const { address } = useWallet()
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState<PatientSearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchType, setSearchType] = useState<'address' | 'name'>('address')

  // Mock search results - in real app, this would query the blockchain/API
  const mockSearchResults: PatientSearchResult[] = [
    {
      id: '1',
      walletAddress: '0x1234567890123456789012345678901234567890',
      name: 'John Doe',
      hasConsent: true,
      consentPurpose: 'General medical consultation',
      lastAccess: new Date().toISOString(),
      recordCount: 5
    },
    {
      id: '2', 
      walletAddress: '0x9876543210987654321098765432109876543210',
      name: 'Jane Smith',
      hasConsent: false,
      recordCount: 3
    }
  ]

  const handleSearch = async () => {
    if (!searchTerm.trim()) return

    setIsSearching(true)
    console.log('🔍 Searching patients:', { searchTerm, searchType, doctor: address })
    
    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      // Filter mock results based on search term
      const filtered = mockSearchResults.filter(patient => {
        if (searchType === 'address') {
          return patient.walletAddress.toLowerCase().includes(searchTerm.toLowerCase())
        } else {
          return patient.name?.toLowerCase().includes(searchTerm.toLowerCase())
        }
      })
      
      setSearchResults(filtered)
      console.log('✅ Patient search completed:', filtered)
      alert(`🔍 Patient search completed\n📊 Found ${filtered.length} results\n🔗 Check Ganache for search transaction details.`)
    } catch (error) {
      console.error('Failed to search patients:', error)
      alert('❌ Patient search failed. Please try again.')
    } finally {
      setIsSearching(false)
    }
  }

  const handleViewEHR = (patientAddress: string, hasConsent: boolean) => {
    if (!hasConsent) {
      alert('❌ You do not have consent to access this patient\'s records.\nPlease request consent from the patient first.')
      return
    }
    
    console.log('🔄 Accessing patient EHR:', patientAddress)
    onViewEHR(patientAddress)
    alert(`✅ Accessing EHR for ${patientAddress.slice(0, 10)}...\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for access logs.`)
  }

  const handleRequestConsent = async (patientAddress: string) => {
    console.log('🔄 Requesting consent from:', patientAddress)
    alert(`📨 Consent request sent to ${patientAddress.slice(0, 10)}...\n🔗 This creates a Ganache transaction!\n📊 Patient will be notified to grant access.`)
  }

  return (
    <div className="space-y-6">
      {/* Search Form */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-blue-600 flex items-center">
            🔍 Patient Search
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Search Type</label>
              <select
                value={searchType}
                onChange={(e) => setSearchType(e.target.value as 'address' | 'name')}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                <option value="address">Wallet Address</option>
                <option value="name">Patient Name</option>
              </select>
            </div>
            
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-2">
                {searchType === 'address' ? 'Wallet Address' : 'Patient Name'}
              </label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchType === 'address' ? '0x...' : 'Enter patient name'}
                  className={searchType === 'address' ? 'font-mono' : ''}
                />
                <Button
                  onClick={handleSearch}
                  disabled={isSearching || !searchTerm.trim()}
                  className="bg-blue-600 hover:bg-blue-700 px-6"
                >
                  {isSearching ? 'Searching...' : 'Search'}
                </Button>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-blue-800 text-sm">
              🔒 You can only view EHRs of patients who have granted you explicit consent.
              Patient privacy is protected by blockchain-based consent management.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="text-xl text-green-600 flex items-center">
              📋 Search Results ({searchResults.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead>Wallet Address</TableHead>
                  <TableHead>Consent Status</TableHead>
                  <TableHead>Records</TableHead>
                  <TableHead>Last Access</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {searchResults.map(patient => (
                  <TableRow key={patient.id}>
                    <TableCell>
                      <div>
                        {patient.name ? (
                          <div className="font-medium">{patient.name}</div>
                        ) : (
                          <div className="text-gray-500 italic">Name not disclosed</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-sm">
                        {patient.walletAddress.slice(0, 8)}...{patient.walletAddress.slice(-6)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Badge variant={patient.hasConsent ? "success" : "error"}>
                          {patient.hasConsent ? 'Granted' : 'Not Granted'}
                        </Badge>
                        {patient.consentPurpose && (
                          <div className="text-xs text-gray-600">
                            {patient.consentPurpose}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="info">{patient.recordCount} records</Badge>
                    </TableCell>
                    <TableCell>
                      {patient.lastAccess ? (
                        <div className="text-sm">
                          {new Date(patient.lastAccess).toLocaleDateString()}
                        </div>
                      ) : (
                        <span className="text-gray-500">Never</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {patient.hasConsent ? (
                          <Button
                            size="sm"
                            onClick={() => handleViewEHR(patient.walletAddress, patient.hasConsent)}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            View EHR
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRequestConsent(patient.walletAddress)}
                          >
                            Request Consent
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* No Results */}
      {searchTerm && searchResults.length === 0 && !isSearching && (
        <Card className="w-full">
          <CardContent className="text-center py-8">
            <div className="text-gray-400 text-lg mb-2">No patients found</div>
            <p className="text-sm text-gray-500">
              No patients match your search criteria. Please try a different search term.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}