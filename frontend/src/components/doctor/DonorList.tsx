import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BloodType, OrganType, DonorStatus, Donor } from '@/types'

interface DonorListProps {
  onViewDonorDetails: (donor: Donor) => void
}

export function DonorList({ onViewDonorDetails }: DonorListProps) {
  const [donors] = useState<Donor[]>([
    {
      id: '1', donorId: 101, walletAddress: '0x1111111111111111111111111111111111111111',
      name: 'Alice Johnson', age: 28, bloodType: BloodType.O_NEG, 
      organs: [OrganType.KIDNEY, OrganType.LIVER], medicalHistory: 'Good health',
      status: DonorStatus.VERIFIED, verifiedBy: '0x2222222222222222222222222222222222222222',
      verificationDate: new Date().toISOString(), createdAt: new Date().toISOString(), isActive: true
    },
    {
      id: '2', donorId: 102, walletAddress: '0x3333333333333333333333333333333333333333',
      name: 'Bob Smith', age: 35, bloodType: BloodType.A_POS,
      organs: [OrganType.HEART], medicalHistory: 'Excellent condition',
      status: DonorStatus.ACTIVE, createdAt: new Date().toISOString(), isActive: true
    }
  ])

  const [filters, setFilters] = useState({
    bloodType: 'ALL',
    organType: 'ALL',
    status: 'ALL'
  })

  const filteredDonors = donors.filter(donor => {
    if (filters.bloodType !== 'ALL' && donor.bloodType !== filters.bloodType) return false
    if (filters.organType !== 'ALL' && !donor.organs.includes(filters.organType as OrganType)) return false
    if (filters.status !== 'ALL' && donor.status !== filters.status) return false
    return true
  })

  const getStatusBadge = (status: DonorStatus) => {
    const variants = {
      [DonorStatus.PENDING]: { variant: 'warning' as const, text: 'Pending' },
      [DonorStatus.VERIFIED]: { variant: 'info' as const, text: 'Verified' },
      [DonorStatus.ACTIVE]: { variant: 'success' as const, text: 'Active' },
      [DonorStatus.INACTIVE]: { variant: 'default' as const, text: 'Inactive' },
      [DonorStatus.REVOKED]: { variant: 'error' as const, text: 'Revoked' }
    }
    return <Badge variant={variants[status].variant}>{variants[status].text}</Badge>
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-purple-600 flex items-center">
          🫀 Verified Donor List ({filteredDonors.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Blood Type</label>
            <Select 
              value={filters.bloodType}
              onChange={(e) => setFilters(prev => ({...prev, bloodType: e.target.value}))}
            >
              <option value="ALL">All Blood Types</option>
              {Object.values(BloodType).map(type => (
                <option key={type} value={type}>{type.replace('_', ' ')}</option>
              ))}
            </Select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">Organ Type</label>
            <Select
              value={filters.organType}
              onChange={(e) => setFilters(prev => ({...prev, organType: e.target.value}))}
            >
              <option value="ALL">All Organs</option>
              {Object.values(OrganType).map(type => (
                <option key={type} value={type}>{type.replace('_', ' ')}</option>
              ))}
            </Select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-2">Status</label>
            <Select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({...prev, status: e.target.value}))}
            >
              <option value="ALL">All Statuses</option>
              {Object.values(DonorStatus).map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </Select>
          </div>
        </div>

        {/* Donor Table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Donor ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Age</TableHead>
              <TableHead>Blood Type</TableHead>
              <TableHead>Organs</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDonors.map(donor => (
              <TableRow key={donor.id}>
                <TableCell className="font-mono">#{donor.donorId}</TableCell>
                <TableCell className="font-medium">{donor.name}</TableCell>
                <TableCell>{donor.age}</TableCell>
                <TableCell>
                  <Badge variant="info">{donor.bloodType.replace('_', ' ')}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {donor.organs.map(organ => (
                      <Badge key={organ} variant="default" className="text-xs">
                        {organ.replace('_', ' ')}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>{getStatusBadge(donor.status)}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    onClick={() => onViewDonorDetails(donor)}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    View Details
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}