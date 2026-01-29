import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import axios from '@/lib/axios'
import toast from 'react-hot-toast'
import { Building2, Wifi, WifiOff, Activity, Plus, FileText } from 'lucide-react'

interface Hospital {
  _id: string
  hospitalId: string
  name: string
  location: {
    address: string
    city: string
    state: string
    country: string
    zipCode: string
  }
  contactInfo: {
    email: string
    phone: string
    emergencyContact: string
  }
  fhirEndpoint?: string
  hl7Endpoint?: string
  status: 'active' | 'inactive' | 'pending'
  connectionStatus: 'connected' | 'disconnected' | 'error'
  lastConnectionTest?: string
  capabilities: string[]
  dataSharing: {
    enabled: boolean
    permissions: string[]
    lastSyncedAt?: string
  }
  statistics: {
    totalExchanges: number
    successfulExchanges: number
    failedExchanges: number
  }
  createdAt: string
  updatedAt: string
}

interface DataExchange {
  _id: string
  exchangeId: string
  hospitalId: string
  type: 'FHIR' | 'HL7' | 'API' | 'Manual'
  direction: 'inbound' | 'outbound'
  resourceType: string
  status: 'pending' | 'success' | 'failed' | 'partial'
  errorMessage?: string
  size: number
  duration: number
  createdAt: string
  completedAt?: string
}

export function HospitalInteroperability() {
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddHospital, setShowAddHospital] = useState(false)
  const [showExchangeLog, setShowExchangeLog] = useState(false)
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null)
  const [exchanges, setExchanges] = useState<DataExchange[]>([])
  const [filters, setFilters] = useState({
    status: '',
    connectionStatus: '',
    search: ''
  })
  const [newHospital, setNewHospital] = useState({
    name: '',
    location: {
      address: '',
      city: '',
      state: '',
      country: '',
      zipCode: ''
    },
    contactInfo: {
      email: '',
      phone: '',
      emergencyContact: ''
    },
    fhirEndpoint: '',
    hl7Endpoint: '',
    credentials: {
      apiKey: '',
      clientId: '',
      clientSecret: ''
    },
    capabilities: [] as string[],
    dataSharing: {
      enabled: false,
      permissions: [] as string[]
    }
  })

  useEffect(() => {
    fetchHospitals()
  }, [filters])

  const fetchHospitals = async () => {
    try {
      setLoading(true)
      const response = await axios.get('/api/admin/hospitals', {
        params: filters
      })
      setHospitals(response.data.data || [])
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch hospitals')
    } finally {
      setLoading(false)
    }
  }

  const handleAddHospital = async () => {
    try {
      await axios.post('/api/admin/hospitals/add', newHospital)
      toast.success('Hospital added successfully')
      setShowAddHospital(false)
      fetchHospitals()
      // Reset form
      setNewHospital({
        name: '',
        location: { address: '', city: '', state: '', country: '', zipCode: '' },
        contactInfo: { email: '', phone: '', emergencyContact: '' },
        fhirEndpoint: '',
        hl7Endpoint: '',
        credentials: { apiKey: '', clientId: '', clientSecret: '' },
        capabilities: [],
        dataSharing: { enabled: false, permissions: [] }
      })
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to add hospital')
    }
  }

  const handleTestConnection = async (hospitalId: string) => {
    try {
      toast.loading('Testing connection...', { id: 'test-connection' })
      const response = await axios.post(
        `/api/admin/hospitals/test-connection/${hospitalId}`,
        {}
      )
      toast.dismiss('test-connection')
      if (response.data.data.success) {
        toast.success(`Connection successful! Response time: ${response.data.data.responseTime}ms`)
      } else {
        toast.error(`Connection failed: ${response.data.data.message}`)
      }
      fetchHospitals()
    } catch (error: any) {
      toast.dismiss('test-connection')
      toast.error(error.response?.data?.message || 'Failed to test connection')
    }
  }

  const handleViewExchangeLog = async (hospital: Hospital) => {
    try {
      setSelectedHospital(hospital)
      setShowExchangeLog(true)
      const response = await axios.get(`/api/admin/hospitals/exchange-log/${hospital.hospitalId}`)
      setExchanges(response.data.data || [])
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch exchange log')
    }
  }

  const handleArchiveHospital = async (hospitalId: string) => {
    if (!confirm('Are you sure you want to archive this hospital?')) return

    try {
      await axios.delete(`/api/admin/hospitals/remove/${hospitalId}`)
      toast.success('Hospital archived successfully')
      fetchHospitals()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to archive hospital')
    }
  }

  const getConnectionStatusBadge = (status: string) => {
    const colors: { [key: string]: string } = {
      connected: 'bg-green-500',
      disconnected: 'bg-gray-500',
      error: 'bg-red-500'
    }
    const icons: { [key: string]: JSX.Element } = {
      connected: <Wifi className="h-3 w-3" />,
      disconnected: <WifiOff className="h-3 w-3" />,
      error: <WifiOff className="h-3 w-3" />
    }
    return (
      <Badge className={`${colors[status]} text-white flex items-center gap-1`}>
        {icons[status]}
        {status}
      </Badge>
    )
  }

  const getStatusBadge = (status: string) => {
    const colors: { [key: string]: string } = {
      active: 'bg-green-500',
      inactive: 'bg-gray-500',
      pending: 'bg-yellow-500'
    }
    return <Badge className={`${colors[status]} text-white`}>{status}</Badge>
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Hospital Interoperability Management</h2>
          <p className="text-gray-600 mt-1">Manage hospital connections, FHIR endpoints, and data exchange</p>
        </div>
        <Button onClick={() => setShowAddHospital(true)} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Add Hospital
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Hospitals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{hospitals.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Connected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {hospitals.filter(h => h.connectionStatus === 'connected').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Disconnected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-600">
              {hospitals.filter(h => h.connectionStatus === 'disconnected').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Exchanges</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {hospitals.reduce((sum, h) => sum + h.statistics.totalExchanges, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Status</Label>
              <Select value={filters.status} onValueChange={(value) => setFilters({ ...filters, status: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Connection Status</Label>
              <Select value={filters.connectionStatus} onValueChange={(value) => setFilters({ ...filters, connectionStatus: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="All connections" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All connections</SelectItem>
                  <SelectItem value="connected">Connected</SelectItem>
                  <SelectItem value="disconnected">Disconnected</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Search</Label>
              <Input
                placeholder="Search hospitals..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Hospitals Table */}
      <Card>
        <CardHeader>
          <CardTitle>Hospitals</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Hospital ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Connection</TableHead>
                <TableHead>FHIR Endpoint</TableHead>
                <TableHead>Exchanges</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {hospitals.map((hospital) => (
                <TableRow key={hospital._id}>
                  <TableCell>{hospital.hospitalId}</TableCell>
                  <TableCell className="font-medium">{hospital.name}</TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {hospital.location.city}, {hospital.location.state}
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(hospital.status)}</TableCell>
                  <TableCell>{getConnectionStatusBadge(hospital.connectionStatus)}</TableCell>
                  <TableCell>
                    <div className="text-sm truncate max-w-xs">
                      {hospital.fhirEndpoint || hospital.hl7Endpoint || 'N/A'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div className="font-medium">{hospital.statistics.totalExchanges} total</div>
                      <div className="text-green-600">{hospital.statistics.successfulExchanges} success</div>
                      <div className="text-red-600">{hospital.statistics.failedExchanges} failed</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTestConnection(hospital.hospitalId)}
                      >
                        <Activity className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewExchangeLog(hospital)}
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleArchiveHospital(hospital.hospitalId)}
                      >
                        Archive
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Hospital Dialog */}
      <Dialog open={showAddHospital} onOpenChange={setShowAddHospital}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Hospital</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Hospital Name *</Label>
              <Input
                value={newHospital.name}
                onChange={(e) => setNewHospital({ ...newHospital, name: e.target.value })}
                placeholder="Enter hospital name"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Address *</Label>
                <Input
                  value={newHospital.location.address}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    location: { ...newHospital.location, address: e.target.value }
                  })}
                  placeholder="Street address"
                />
              </div>
              <div>
                <Label>City *</Label>
                <Input
                  value={newHospital.location.city}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    location: { ...newHospital.location, city: e.target.value }
                  })}
                  placeholder="City"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>State *</Label>
                <Input
                  value={newHospital.location.state}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    location: { ...newHospital.location, state: e.target.value }
                  })}
                  placeholder="State"
                />
              </div>
              <div>
                <Label>Country *</Label>
                <Input
                  value={newHospital.location.country}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    location: { ...newHospital.location, country: e.target.value }
                  })}
                  placeholder="Country"
                />
              </div>
              <div>
                <Label>Zip Code *</Label>
                <Input
                  value={newHospital.location.zipCode}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    location: { ...newHospital.location, zipCode: e.target.value }
                  })}
                  placeholder="Zip code"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={newHospital.contactInfo.email}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    contactInfo: { ...newHospital.contactInfo, email: e.target.value }
                  })}
                  placeholder="email@hospital.com"
                />
              </div>
              <div>
                <Label>Phone *</Label>
                <Input
                  value={newHospital.contactInfo.phone}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    contactInfo: { ...newHospital.contactInfo, phone: e.target.value }
                  })}
                  placeholder="+1234567890"
                />
              </div>
              <div>
                <Label>Emergency Contact *</Label>
                <Input
                  value={newHospital.contactInfo.emergencyContact}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    contactInfo: { ...newHospital.contactInfo, emergencyContact: e.target.value }
                  })}
                  placeholder="+1234567890"
                />
              </div>
            </div>

            <div>
              <Label>FHIR Endpoint</Label>
              <Input
                value={newHospital.fhirEndpoint}
                onChange={(e) => setNewHospital({ ...newHospital, fhirEndpoint: e.target.value })}
                placeholder="https://fhir.hospital.com/api"
              />
            </div>

            <div>
              <Label>HL7 Endpoint</Label>
              <Input
                value={newHospital.hl7Endpoint}
                onChange={(e) => setNewHospital({ ...newHospital, hl7Endpoint: e.target.value })}
                placeholder="https://hl7.hospital.com/api"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>API Key</Label>
                <Input
                  type="password"
                  value={newHospital.credentials.apiKey}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    credentials: { ...newHospital.credentials, apiKey: e.target.value }
                  })}
                  placeholder="API Key"
                />
              </div>
              <div>
                <Label>Client ID</Label>
                <Input
                  value={newHospital.credentials.clientId}
                  onChange={(e) => setNewHospital({
                    ...newHospital,
                    credentials: { ...newHospital.credentials, clientId: e.target.value }
                  })}
                  placeholder="Client ID"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleAddHospital}>Add Hospital</Button>
              <Button variant="outline" onClick={() => setShowAddHospital(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Exchange Log Dialog */}
      <Dialog open={showExchangeLog} onOpenChange={setShowExchangeLog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Data Exchange Log - {selectedHospital?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Exchange ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exchanges.map((exchange) => (
                  <TableRow key={exchange._id}>
                    <TableCell className="font-mono text-sm">{exchange.exchangeId}</TableCell>
                    <TableCell><Badge>{exchange.type}</Badge></TableCell>
                    <TableCell>
                      <Badge variant={exchange.direction === 'inbound' ? 'default' : 'secondary'}>
                        {exchange.direction}
                      </Badge>
                    </TableCell>
                    <TableCell>{exchange.resourceType}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          exchange.status === 'success' ? 'bg-green-500' :
                          exchange.status === 'failed' ? 'bg-red-500' :
                          exchange.status === 'pending' ? 'bg-yellow-500' : 'bg-blue-500'
                        }
                      >
                        {exchange.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{exchange.duration}ms</TableCell>
                    <TableCell>{new Date(exchange.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
