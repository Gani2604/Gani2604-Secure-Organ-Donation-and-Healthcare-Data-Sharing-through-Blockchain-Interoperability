import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import axios from '@/lib/axios'
import toast from 'react-hot-toast'
import { AlertTriangle, Lock, Unlock, Pause, Play, Database, Bell, Shield, Activity, Server, HardDrive, Cpu, MemoryStick } from 'lucide-react'

interface SystemHealth {
  status: 'healthy' | 'warning' | 'critical'
  timestamp: string
  metrics: {
    database: {
      status: string
      collections: {
        organs: number
        users: number
        hospitals: number
      }
    }
    memory: {
      total: string
      used: string
      free: string
      usagePercent: number
    }
    cpu: {
      cores: number
      usagePercent: number
      model: string
    }
    disk: {
      usagePercent: number
    }
    uptime: {
      days: number
      hours: number
      minutes: number
    }
  }
  issues: string[]
}

export function EmergencyActionsPanel() {
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null)
  const [loading, setLoading] = useState(true)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<{
    title: string
    action: () => Promise<void>
    requiresReason?: boolean
  } | null>(null)
  const [actionReason, setActionReason] = useState('')
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const [showBroadcastDialog, setShowBroadcastDialog] = useState(false)

  useEffect(() => {
    fetchSystemHealth()
    // Poll system health every 30 seconds
    const interval = setInterval(fetchSystemHealth, 30000)
    return () => clearInterval(interval)
  }, [])

  const fetchSystemHealth = async () => {
    try {
      const response = await axios.get('/api/admin/emergency/system-status')
      setSystemHealth(response.data.data)
      setLoading(false)
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch system health')
      setLoading(false)
    }
  }

  const handlePauseContracts = async () => {
    try {
      await axios.post(
        '/api/admin/emergency/pause-contracts',
        { reason: actionReason }
      )
      toast.success('All contracts paused successfully')
      setShowConfirmDialog(false)
      setActionReason('')
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to pause contracts')
    }
  }

  const handleResumeContracts = async () => {
    try {
      await axios.post(
        '/api/admin/emergency/resume-contracts',
        {}
      )
      toast.success('All contracts resumed successfully')
      setShowConfirmDialog(false)
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to resume contracts')
    }
  }

  const handleBroadcast = async () => {
    try {
      await axios.post(
        '/api/admin/emergency/broadcast',
        {
          message: broadcastMessage,
          priority: 'high',
          targetRoles: ['admin', 'doctor', 'hospital', 'donor', 'patient']
        }
      )
      toast.success('Emergency broadcast sent successfully')
      setShowBroadcastDialog(false)
      setBroadcastMessage('')
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to send broadcast')
    }
  }

  const handleLockAccounts = async () => {
    try {
      await axios.post(
        '/api/admin/emergency/lock-accounts',
        { reason: actionReason, excludeAdmins: true }
      )
      toast.success('All user accounts locked successfully')
      setShowConfirmDialog(false)
      setActionReason('')
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to lock accounts')
    }
  }

  const handleUnlockAccounts = async () => {
    try {
      await axios.post(
        '/api/admin/emergency/unlock-accounts',
        {}
      )
      toast.success('All user accounts unlocked successfully')
      setShowConfirmDialog(false)
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to unlock accounts')
    }
  }

  const handleBackup = async () => {
    try {
      toast.loading('Creating backup...', { id: 'backup' })
      await axios.post('/api/admin/emergency/backup', {})
      toast.dismiss('backup')
      toast.success('Database backup completed successfully')
      setShowConfirmDialog(false)
    } catch (error: any) {
      toast.dismiss('backup')
      toast.error(error.response?.data?.message || 'Failed to create backup')
    }
  }

  const confirmAction = (title: string, action: () => Promise<void>, requiresReason = false) => {
    setPendingAction({ title, action, requiresReason })
    setShowConfirmDialog(true)
    setActionReason('')
  }

  const executeAction = async () => {
    if (pendingAction) {
      await pendingAction.action()
      setPendingAction(null)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-500'
      case 'warning':
        return 'bg-yellow-500'
      case 'critical':
        return 'bg-red-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <Shield className="h-6 w-6 text-green-600" />
      case 'warning':
        return <AlertTriangle className="h-6 w-6 text-yellow-600" />
      case 'critical':
        return <AlertTriangle className="h-6 w-6 text-red-600" />
      default:
        return <Activity className="h-6 w-6 text-gray-600" />
    }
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
      <div>
        <h2 className="text-2xl font-bold">Emergency Actions Panel</h2>
        <p className="text-gray-600 mt-1">Monitor system health and perform critical emergency actions</p>
      </div>

      {/* System Status Overview */}
      <Card className={`border-2 ${systemHealth?.status === 'critical' ? 'border-red-500' : systemHealth?.status === 'warning' ? 'border-yellow-500' : 'border-green-500'}`}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {systemHealth && getStatusIcon(systemHealth.status)}
              <div>
                <CardTitle>System Status</CardTitle>
                <div className="text-sm text-gray-600 mt-1">
                  Last updated: {systemHealth ? new Date(systemHealth.timestamp).toLocaleString() : 'N/A'}
                </div>
              </div>
            </div>
            <Badge className={`${systemHealth ? getStatusColor(systemHealth.status) : 'bg-gray-500'} text-white text-lg px-4 py-2`}>
              {systemHealth?.status.toUpperCase() || 'UNKNOWN'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {systemHealth?.issues && systemHealth.issues.length > 0 && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Active Issues</AlertTitle>
              <AlertDescription>
                <ul className="list-disc list-inside space-y-1">
                  {systemHealth.issues.map((issue, index) => (
                    <li key={index}>{issue}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {/* System Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Database */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Server className="h-4 w-4" />
                  Database
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge className={systemHealth?.metrics.database.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'}>
                  {systemHealth?.metrics.database.status}
                </Badge>
                <div className="mt-2 text-xs text-gray-600 space-y-1">
                  <div>Organs: {systemHealth?.metrics.database.collections.organs}</div>
                  <div>Users: {systemHealth?.metrics.database.collections.users}</div>
                  <div>Hospitals: {systemHealth?.metrics.database.collections.hospitals}</div>
                </div>
              </CardContent>
            </Card>

            {/* Memory */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <MemoryStick className="h-4 w-4" />
                  Memory
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{systemHealth?.metrics.memory.usagePercent.toFixed(1)}%</div>
                <div className="mt-2 text-xs text-gray-600 space-y-1">
                  <div>Total: {systemHealth?.metrics.memory.total}</div>
                  <div>Used: {systemHealth?.metrics.memory.used}</div>
                  <div>Free: {systemHealth?.metrics.memory.free}</div>
                </div>
              </CardContent>
            </Card>

            {/* CPU */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Cpu className="h-4 w-4" />
                  CPU
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{systemHealth?.metrics.cpu.usagePercent.toFixed(1)}%</div>
                <div className="mt-2 text-xs text-gray-600 space-y-1">
                  <div>Cores: {systemHealth?.metrics.cpu.cores}</div>
                  <div className="truncate">{systemHealth?.metrics.cpu.model}</div>
                </div>
              </CardContent>
            </Card>

            {/* Uptime */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Activity className="h-4 w-4" />
                  Uptime
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{systemHealth?.metrics.uptime.days}d</div>
                <div className="mt-2 text-xs text-gray-600">
                  {systemHealth?.metrics.uptime.hours}h {systemHealth?.metrics.uptime.minutes}m
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      {/* Emergency Actions */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Emergency Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Pause Contracts */}
          <Card className="hover:shadow-lg transition-shadow border-2 border-orange-200">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-orange-100 rounded-full">
                  <Pause className="h-8 w-8 text-orange-600" />
                </div>
                <div>
                  <h4 className="font-semibold">Pause All Contracts</h4>
                  <p className="text-sm text-gray-600 mt-1">Temporarily halt all organ transactions</p>
                </div>
                <Button
                  variant="outline"
                  className="w-full border-orange-500 text-orange-600 hover:bg-orange-50"
                  onClick={() => confirmAction('Pause All Contracts', handlePauseContracts, true)}
                >
                  Pause Contracts
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Resume Contracts */}
          <Card className="hover:shadow-lg transition-shadow border-2 border-green-200">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-green-100 rounded-full">
                  <Play className="h-8 w-8 text-green-600" />
                </div>
                <div>
                  <h4 className="font-semibold">Resume All Contracts</h4>
                  <p className="text-sm text-gray-600 mt-1">Resume all paused organ transactions</p>
                </div>
                <Button
                  variant="outline"
                  className="w-full border-green-500 text-green-600 hover:bg-green-50"
                  onClick={() => confirmAction('Resume All Contracts', handleResumeContracts)}
                >
                  Resume Contracts
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Emergency Broadcast */}
          <Card className="hover:shadow-lg transition-shadow border-2 border-blue-200">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-blue-100 rounded-full">
                  <Bell className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-semibold">Emergency Broadcast</h4>
                  <p className="text-sm text-gray-600 mt-1">Send alert to all users</p>
                </div>
                <Button
                  variant="outline"
                  className="w-full border-blue-500 text-blue-600 hover:bg-blue-50"
                  onClick={() => setShowBroadcastDialog(true)}
                >
                  Send Broadcast
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Lock Accounts */}
          <Card className="hover:shadow-lg transition-shadow border-2 border-red-200">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-red-100 rounded-full">
                  <Lock className="h-8 w-8 text-red-600" />
                </div>
                <div>
                  <h4 className="font-semibold">Lock All Accounts</h4>
                  <p className="text-sm text-gray-600 mt-1">Prevent all user access (admins excluded)</p>
                </div>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={() => confirmAction('Lock All Accounts', handleLockAccounts, true)}
                >
                  Lock Accounts
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Unlock Accounts */}
          <Card className="hover:shadow-lg transition-shadow border-2 border-green-200">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-green-100 rounded-full">
                  <Unlock className="h-8 w-8 text-green-600" />
                </div>
                <div>
                  <h4 className="font-semibold">Unlock All Accounts</h4>
                  <p className="text-sm text-gray-600 mt-1">Restore access to all locked accounts</p>
                </div>
                <Button
                  variant="outline"
                  className="w-full border-green-500 text-green-600 hover:bg-green-50"
                  onClick={() => confirmAction('Unlock All Accounts', handleUnlockAccounts)}
                >
                  Unlock Accounts
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Force Backup */}
          <Card className="hover:shadow-lg transition-shadow border-2 border-purple-200">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-4 bg-purple-100 rounded-full">
                  <Database className="h-8 w-8 text-purple-600" />
                </div>
                <div>
                  <h4 className="font-semibold">Force Backup</h4>
                  <p className="text-sm text-gray-600 mt-1">Create immediate database backup</p>
                </div>
                <Button
                  variant="outline"
                  className="w-full border-purple-500 text-purple-600 hover:bg-purple-50"
                  onClick={() => confirmAction('Force Database Backup', handleBackup)}
                >
                  Create Backup
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Confirm Emergency Action
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Warning</AlertTitle>
              <AlertDescription>
                You are about to perform: <strong>{pendingAction?.title}</strong>
                <br />
                This action may have significant system-wide effects.
              </AlertDescription>
            </Alert>

            {pendingAction?.requiresReason && (
              <div>
                <Label>Reason (Required) *</Label>
                <Textarea
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Enter the reason for this emergency action..."
                  rows={3}
                  className="mt-2"
                />
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="destructive"
                onClick={executeAction}
                disabled={pendingAction?.requiresReason && !actionReason}
              >
                Confirm Action
              </Button>
              <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Broadcast Dialog */}
      <Dialog open={showBroadcastDialog} onOpenChange={setShowBroadcastDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Send Emergency Broadcast
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Broadcast Message *</Label>
              <Textarea
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Enter emergency message to broadcast to all users..."
                rows={4}
                className="mt-2"
              />
            </div>

            <Alert>
              <Bell className="h-4 w-4" />
              <AlertDescription>
                This message will be sent to all active users across all roles.
              </AlertDescription>
            </Alert>

            <div className="flex gap-2">
              <Button
                onClick={handleBroadcast}
                disabled={!broadcastMessage}
              >
                Send Broadcast
              </Button>
              <Button variant="outline" onClick={() => setShowBroadcastDialog(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}


