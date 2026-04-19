import { useState, useEffect } from 'react'
import { Calendar, Search, Download, Filter, Eye, X, ExternalLink } from 'lucide-react'

interface Allocation {
  id: string
  patientId: string
  patientName: string
  donorId: string
  donorName: string
  organType: string
  bloodType: string
  allocationDate: string
  status: 'Completed' | 'In Progress' | 'Cancelled'
  admin: string
  txHash: string
  details?: {
    surgeryDate?: string
    hospital?: string
    notes?: string
    complications?: string
  }
}

export default function DoctorAllocationHistory() {
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [filteredAllocations, setFilteredAllocations] = useState<Allocation[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedAllocation, setSelectedAllocation] = useState<Allocation | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)

  // Filter states
  const [organTypeFilter, setOrganTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string[]>(['Completed', 'In Progress'])
  const [dateRangeStart, setDateRangeStart] = useState<string>('')
  const [dateRangeEnd, setDateRangeEnd] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState<string>('')

  const fetchAllocations = async () => {
    setIsLoading(true);
    try {
      // Try multiple token storage keys for compatibility
      const token = localStorage.getItem('medlink_auth_token') || localStorage.getItem('token');
      
      if (!token) {
        console.error('[ALLOCATION HISTORY] No token found in localStorage');
        console.error('[ALLOCATION HISTORY] Checked keys: medlink_auth_token, token');
        setAllocations([]);
        setIsLoading(false);
        return;
      }
      
      console.log('[ALLOCATION HISTORY] Fetching allocations...');
      console.log('[ALLOCATION HISTORY] Using token:', token.substring(0, 20) + '...');
      
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/allocation-history`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('[ALLOCATION HISTORY] Response status:', response.status);

      if (response.ok) {
        const result = await response.json();
        console.log('[ALLOCATION HISTORY] Result:', result);
        if (result.success) {
          setAllocations(result.data || []);
          console.log('[ALLOCATION HISTORY] Set allocations:', result.data?.length || 0);
        }
      } else {
        console.error('[ALLOCATION HISTORY] Error response:', await response.text());
      }
    } catch (error) {
      console.error('[ALLOCATION HISTORY] Error fetching allocations:', error);
      setAllocations([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllocations();
  }, []);

  useEffect(() => {
    applyFilters()
  }, [allocations, organTypeFilter, statusFilter, dateRangeStart, dateRangeEnd, searchQuery])

  const applyFilters = () => {
    let filtered = [...allocations]

    // Organ type filter
    if (organTypeFilter !== 'all') {
      filtered = filtered.filter(a => a.organType === organTypeFilter)
    }

    // Status filter
    if (statusFilter.length > 0) {
      filtered = filtered.filter(a => statusFilter.includes(a.status))
    }

    // Date range filter
    if (dateRangeStart) {
      filtered = filtered.filter(a => new Date(a.allocationDate) >= new Date(dateRangeStart))
    }
    if (dateRangeEnd) {
      filtered = filtered.filter(a => new Date(a.allocationDate) <= new Date(dateRangeEnd))
    }

    // Search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(a => 
        a.id.toLowerCase().includes(query) ||
        a.patientName.toLowerCase().includes(query) ||
        a.donorName.toLowerCase().includes(query) ||
        a.patientId.toLowerCase().includes(query) ||
        a.donorId.toLowerCase().includes(query)
      )
    }

    setFilteredAllocations(filtered)
  }

  const exportToCSV = () => {
    const headers = ['Allocation ID', 'Patient', 'Donor', 'Organ Type', 'Blood Type', 'Date', 'Status', 'Admin', 'Tx Hash']
    const rows = filteredAllocations.map(a => [
      a.id,
      `${a.patientName} (${a.patientId})`,
      `${a.donorName} (${a.donorId})`,
      a.organType,
      a.bloodType,
      new Date(a.allocationDate).toLocaleString(),
      a.status,
      a.admin,
      a.txHash
    ])

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `allocation-history-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const viewDetails = (allocation: Allocation) => {
    setSelectedAllocation(allocation)
    setShowDetailModal(true)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-green-100 text-green-800'
      case 'In Progress':
        return 'bg-blue-100 text-blue-800'
      case 'Cancelled':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const toggleStatusFilter = (status: string) => {
    if (statusFilter.includes(status)) {
      setStatusFilter(statusFilter.filter(s => s !== status))
    } else {
      setStatusFilter([...statusFilter, status])
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Organ Allocation History</h2>
          <p className="text-sm text-gray-600 mt-1">
            View completed and ongoing organ allocation records
          </p>
        </div>
        <button
          onClick={exportToCSV}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Download className="w-4 h-4" />
          Export to CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-600" />
          <h3 className="text-lg font-semibold">Filters</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ID, Patient, or Donor"
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Organ Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Organ Type</label>
            <select
              value={organTypeFilter}
              onChange={(e) => setOrganTypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Organs</option>
              <option value="Kidney">Kidney</option>
              <option value="Liver">Liver</option>
              <option value="Heart">Heart</option>
              <option value="Lung">Lung</option>
              <option value="Pancreas">Pancreas</option>
            </select>
          </div>

          {/* Date Range Start */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
            <input
              type="date"
              value={dateRangeStart}
              onChange={(e) => setDateRangeStart(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Date Range End */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
            <input
              type="date"
              value={dateRangeEnd}
              onChange={(e) => setDateRangeEnd(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Status Checkboxes */}
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
          <div className="flex gap-4">
            {['Completed', 'In Progress', 'Cancelled'].map(status => (
              <label key={status} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={statusFilter.includes(status)}
                  onChange={() => toggleStatusFilter(status)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">{status}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="text-sm text-gray-600">
        Showing {filteredAllocations.length} of {allocations.length} allocations
      </div>

      {/* Allocations Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : filteredAllocations.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">No allocations found matching your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Allocation ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Patient
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Donor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Organ
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Blood Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAllocations.map((allocation) => (
                  <tr key={allocation.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {allocation.id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{allocation.patientName}</div>
                      <div className="text-xs text-gray-500">{allocation.patientId}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{allocation.donorName}</div>
                      <div className="text-xs text-gray-500">{allocation.donorId}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {allocation.organType}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {allocation.bloodType}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(allocation.allocationDate).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(allocation.status)}`}>
                        {allocation.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <button
                        onClick={() => viewDetails(allocation)}
                        className="text-blue-600 hover:text-blue-900 flex items-center gap-1"
                      >
                        <Eye className="w-4 h-4" />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {showDetailModal && selectedAllocation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900">Allocation Details</h3>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Basic Info */}
              <div>
                <h4 className="text-lg font-semibold text-gray-900 mb-3">Basic Information</h4>
                <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
                  <div>
                    <p className="text-sm text-gray-600">Allocation ID</p>
                    <p className="text-sm font-medium text-gray-900">{selectedAllocation.id}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Status</p>
                    <span className={`inline-block px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(selectedAllocation.status)}`}>
                      {selectedAllocation.status}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Organ Type</p>
                    <p className="text-sm font-medium text-gray-900">{selectedAllocation.organType}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Blood Type</p>
                    <p className="text-sm font-medium text-gray-900">{selectedAllocation.bloodType}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Allocation Date</p>
                    <p className="text-sm font-medium text-gray-900">
                      {new Date(selectedAllocation.allocationDate).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Admin</p>
                    <p className="text-sm font-medium text-gray-900">{selectedAllocation.admin}</p>
                  </div>
                </div>
              </div>

              {/* Patient & Donor Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="text-lg font-semibold text-gray-900 mb-3">Patient Information</h4>
                  <div className="bg-blue-50 p-4 rounded-lg space-y-2">
                    <div>
                      <p className="text-sm text-gray-600">Patient ID</p>
                      <p className="text-sm font-medium text-gray-900">{selectedAllocation.patientId}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Name</p>
                      <p className="text-sm font-medium text-gray-900">{selectedAllocation.patientName}</p>
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="text-lg font-semibold text-gray-900 mb-3">Donor Information</h4>
                  <div className="bg-green-50 p-4 rounded-lg space-y-2">
                    <div>
                      <p className="text-sm text-gray-600">Donor ID</p>
                      <p className="text-sm font-medium text-gray-900">{selectedAllocation.donorId}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Name</p>
                      <p className="text-sm font-medium text-gray-900">{selectedAllocation.donorName}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Details */}
              {selectedAllocation.details && (
                <div>
                  <h4 className="text-lg font-semibold text-gray-900 mb-3">Additional Details</h4>
                  <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                    {selectedAllocation.details.surgeryDate && (
                      <div>
                        <p className="text-sm text-gray-600">Surgery Date</p>
                        <p className="text-sm font-medium text-gray-900">
                          {new Date(selectedAllocation.details.surgeryDate).toLocaleString()}
                        </p>
                      </div>
                    )}
                    {selectedAllocation.details.hospital && (
                      <div>
                        <p className="text-sm text-gray-600">Hospital</p>
                        <p className="text-sm font-medium text-gray-900">{selectedAllocation.details.hospital}</p>
                      </div>
                    )}
                    {selectedAllocation.details.notes && (
                      <div>
                        <p className="text-sm text-gray-600">Notes</p>
                        <p className="text-sm font-medium text-gray-900">{selectedAllocation.details.notes}</p>
                      </div>
                    )}
                    {selectedAllocation.details.complications && (
                      <div>
                        <p className="text-sm text-gray-600">Complications</p>
                        <p className="text-sm font-medium text-gray-900">{selectedAllocation.details.complications}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Blockchain Info */}
              <div>
                <h4 className="text-lg font-semibold text-gray-900 mb-3">Blockchain Transaction</h4>
                <div className="bg-purple-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Transaction Hash</p>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-mono text-gray-900 break-all">{selectedAllocation.txHash}</p>
                    <a
                      href={`https://etherscan.io/tx/${selectedAllocation.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex justify-end">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
