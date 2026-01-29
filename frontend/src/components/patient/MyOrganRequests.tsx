import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { OrganRequest, RequestStatus } from '@/types'

interface MyOrganRequestsProps {
  requests: OrganRequest[]
  onViewDetails: (request: OrganRequest) => void
}

export function MyOrganRequests({ requests, onViewDetails }: MyOrganRequestsProps) {
  const [selectedRequest, setSelectedRequest] = useState<OrganRequest | null>(null)

  const getStatusBadge = (status: RequestStatus) => {
    const variants = {
      [RequestStatus.PENDING]: { variant: 'warning' as const, text: 'Pending' },
      [RequestStatus.MATCHED]: { variant: 'info' as const, text: 'Matched' },
      [RequestStatus.APPROVED]: { variant: 'success' as const, text: 'Approved' },
      [RequestStatus.COMPLETED]: { variant: 'success' as const, text: 'Completed' },
      [RequestStatus.CANCELLED]: { variant: 'error' as const, text: 'Cancelled' }
    }
    
    const config = variants[status]
    return <Badge variant={config.variant}>{config.text}</Badge>
  }

  const getUrgencyBadge = (level: number) => {
    if (level >= 4) return <Badge variant="error">Emergency</Badge>
    if (level >= 3) return <Badge variant="warning">High</Badge>
    if (level >= 2) return <Badge variant="info">Medium</Badge>
    return <Badge variant="default">Low</Badge>
  }

  if (requests.length === 0) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-gray-600 flex items-center">
            📊 My Organ Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="text-gray-400 text-lg mb-2">No requests found</div>
            <p className="text-sm text-gray-500">You haven't submitted any organ requests yet.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-green-600 flex items-center">
            📊 My Organ Requests ({requests.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request ID</TableHead>
                <TableHead>Organ Type</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Matched Donor</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map(request => (
                <TableRow key={request.id}>
                  <TableCell className="font-mono">#{request.requestId}</TableCell>
                  <TableCell>{request.organType.replace('_', ' ')}</TableCell>
                  <TableCell>{getUrgencyBadge(request.urgencyLevel)}</TableCell>
                  <TableCell>{getStatusBadge(request.status)}</TableCell>
                  <TableCell>
                    {request.matchedDonorId ? (
                      <span className="font-mono text-green-600">
                        Donor #{request.matchedDonorId}
                      </span>
                    ) : (
                      <span className="text-gray-400">Not matched</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {new Date(request.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedRequest(request)
                        onViewDetails(request)
                      }}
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

      {/* Request Details Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-auto">
            <CardHeader>
              <CardTitle className="flex justify-between items-center">
                <span>Request Details #{selectedRequest.requestId}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedRequest(null)}
                >
                  ✕
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Organ Type</label>
                  <p className="text-lg">{selectedRequest.organType.replace('_', ' ')}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Blood Type</label>
                  <p className="text-lg">{selectedRequest.bloodType.replace('_', ' ')}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Urgency Level</label>
                  <div className="flex items-center gap-2">
                    {getUrgencyBadge(selectedRequest.urgencyLevel)}
                    <span className="text-sm text-gray-500">
                      Level {selectedRequest.urgencyLevel}/5
                    </span>
                  </div>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Status</label>
                  <div>{getStatusBadge(selectedRequest.status)}</div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-600 block mb-2">Medical Notes</label>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm whitespace-pre-wrap">{selectedRequest.medicalNotes}</p>
                </div>
              </div>

              {selectedRequest.matchedDonorId && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h3 className="font-medium text-green-900 mb-2">Matched Donor Found</h3>
                  <p className="text-sm text-green-800">
                    Your request has been matched with Donor #{selectedRequest.matchedDonorId}.
                    The medical team will contact you with next steps.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-sm font-medium text-gray-600">Created Date</label>
                  <p>{new Date(selectedRequest.createdAt).toLocaleString()}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Last Updated</label>
                  <p>{new Date(selectedRequest.updatedAt).toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}