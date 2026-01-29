import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useWallet } from '@/hooks/useWallet'

interface PatientStatsProps {
  stats: {
    totalPledges: number
    activeRequests: number
    ehrRecordsCount: number
    consentGrants: number
    zkProofsGenerated: number
    lastEHRAccess: string | null
  }
  ehrAccessTimeline: Array<{ date: string; accessCount: number }>
}

export function PatientStats({ stats, ehrAccessTimeline }: PatientStatsProps) {
  const { address } = useWallet()

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never'
    return new Date(dateString).toLocaleDateString()
  }

  // Simple line chart data preparation
  const maxAccess = Math.max(...ehrAccessTimeline.map(d => d.accessCount), 1)

  return (
    <div className="space-y-6">
      {/* Overview Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-700">Total Pledges</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.totalPledges}</div>
            <p className="text-xs text-blue-600 mt-1">Organ donation pledges</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-700">Active Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.activeRequests}</div>
            <p className="text-xs text-green-600 mt-1">Pending organ requests</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-purple-700">EHR Records</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-900">{stats.ehrRecordsCount}</div>
            <p className="text-xs text-purple-600 mt-1">Health records uploaded</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100 border-indigo-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-indigo-700">Consent Grants</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-900">{stats.consentGrants}</div>
            <p className="text-xs text-indigo-600 mt-1">Access permissions granted</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-cyan-50 to-cyan-100 border-cyan-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-cyan-700">ZK Proofs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-cyan-900">{stats.zkProofsGenerated}</div>
            <p className="text-xs text-cyan-600 mt-1">Zero-knowledge proofs</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-orange-700">Last EHR Access</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-orange-900">
              {formatDate(stats.lastEHRAccess)}
            </div>
            <p className="text-xs text-orange-600 mt-1">Most recent record access</p>
          </CardContent>
        </Card>
      </div>

      {/* EHR Access Timeline Chart */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-gray-700 flex items-center justify-between">
            📊 EHR Access Timeline
            <Badge variant="info">{ehrAccessTimeline.length} data points</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ehrAccessTimeline.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No EHR access data available
            </div>
          ) : (
            <div className="space-y-4">
              {/* Simple Line Chart */}
              <div className="h-40 flex items-end gap-1 bg-gray-50 p-4 rounded-lg">
                {ehrAccessTimeline.map((data, index) => (
                  <div
                    key={index}
                    className="flex-1 flex flex-col items-center"
                  >
                    <div
                      className="w-full bg-blue-500 rounded-t"
                      style={{
                        height: `${(data.accessCount / maxAccess) * 100}%`,
                        minHeight: data.accessCount > 0 ? '4px' : '0px'
                      }}
                      title={`${data.date}: ${data.accessCount} accesses`}
                    />
                    <div className="text-xs text-gray-600 mt-1 transform -rotate-45 origin-top-left">
                      {new Date(data.date).toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Timeline Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <div className="text-lg font-semibold text-blue-900">
                    {ehrAccessTimeline.reduce((sum, d) => sum + d.accessCount, 0)}
                  </div>
                  <div className="text-sm text-blue-600">Total Accesses</div>
                </div>
                
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <div className="text-lg font-semibold text-green-900">
                    {Math.round(ehrAccessTimeline.reduce((sum, d) => sum + d.accessCount, 0) / ehrAccessTimeline.length * 10) / 10}
                  </div>
                  <div className="text-sm text-green-600">Avg per Day</div>
                </div>
                
                <div className="text-center p-3 bg-purple-50 rounded-lg">
                  <div className="text-lg font-semibold text-purple-900">
                    {Math.max(...ehrAccessTimeline.map(d => d.accessCount))}
                  </div>
                  <div className="text-sm text-purple-600">Peak Day</div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Patient Overview */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-gray-700 flex items-center">
            👤 Patient Overview
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-600">Wallet Address</label>
              <p className="font-mono text-sm bg-gray-100 p-2 rounded">
                {address?.slice(0, 16)}...{address?.slice(-12)}
              </p>
            </div>
            
            <div>
              <label className="text-sm font-medium text-gray-600">Account Status</label>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="success">Active</Badge>
                <Badge variant="info">Verified</Badge>
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-medium mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div className="text-center p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                <div className="text-2xl mb-1">🫀</div>
                <div className="text-xs">Pledge Organs</div>
              </div>
              
              <div className="text-center p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                <div className="text-2xl mb-1">🩺</div>
                <div className="text-xs">Request Organ</div>
              </div>
              
              <div className="text-center p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                <div className="text-2xl mb-1">📋</div>
                <div className="text-xs">Upload EHR</div>
              </div>
              
              <div className="text-center p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                <div className="text-2xl mb-1">🔐</div>
                <div className="text-xs">Generate Proof</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}