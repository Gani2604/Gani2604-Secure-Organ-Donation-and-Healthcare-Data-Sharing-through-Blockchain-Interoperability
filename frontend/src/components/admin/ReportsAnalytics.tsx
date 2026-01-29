import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import axios from '@/lib/axios'
import toast from 'react-hot-toast'
import { FileText, Download, Calendar, Clock, Mail } from 'lucide-react'

interface Report {
  _id: string
  reportId: string
  type: string
  title: string
  description?: string
  format: 'pdf' | 'excel' | 'csv'
  status: 'generating' | 'completed' | 'failed'
  fileUrl?: string
  fileSize?: number
  generatedBy: {
    userId: string
    userName: string
  }
  metadata: {
    totalRecords?: number
    generationDuration?: number
    errorMessage?: string
  }
  createdAt: string
}

interface ScheduledReport {
  _id: string
  scheduleId: string
  reportType: string
  title: string
  description?: string
  frequency: 'daily' | 'weekly' | 'monthly'
  filters: any
  format: 'pdf' | 'excel' | 'csv'
  recipients: { email: string; name?: string }[]
  isActive: boolean
  createdBy: {
    userId: string
    userName: string
  }
  lastRun?: string
  nextRun?: string
  statistics: {
    totalRuns: number
    successfulRuns: number
    failedRuns: number
  }
  createdAt: string
}

export function ReportsAnalytics() {
  const [reports, setReports] = useState<Report[]>([])
  const [scheduledReports, setScheduledReports] = useState<ScheduledReport[]>([])
  const [loading, setLoading] = useState(true)
  const [showGenerateReport, setShowGenerateReport] = useState(false)
  const [showScheduleReport, setShowScheduleReport] = useState(false)
  const [newReport, setNewReport] = useState({
    type: 'organ-status',
    title: '',
    description: '',
    filters: {
      dateRange: {
        startDate: '',
        endDate: ''
      },
      status: '',
      hospitalId: ''
    },
    format: 'csv' as 'pdf' | 'excel' | 'csv'
  })
  const [newSchedule, setNewSchedule] = useState({
    reportType: 'organ-status',
    title: '',
    description: '',
    frequency: 'weekly' as 'daily' | 'weekly' | 'monthly',
    filters: {},
    format: 'csv' as 'pdf' | 'excel' | 'csv',
    recipients: [{ email: '', name: '' }]
  })

  useEffect(() => {
    fetchReports()
    fetchScheduledReports()
  }, [])

  const fetchReports = async () => {
    try {
      setLoading(true)
      const response = await axios.get('/api/admin/reports/history', {
        params: { limit: 50 }
      })
      setReports(response.data.data || [])
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch reports')
    } finally {
      setLoading(false)
    }
  }

  const fetchScheduledReports = async () => {
    try {
      const response = await axios.get('/api/admin/reports/scheduled')
      setScheduledReports(response.data.data || [])
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to fetch scheduled reports')
    }
  }

  const handleGenerateReport = async () => {
    try{
      toast.loading('Generating report...', { id: 'generate-report' })
      await axios.post('/api/admin/reports/generate', newReport)
      toast.dismiss('generate-report')
      toast.success('Report generation started. Check history for status.')
      setShowGenerateReport(false)
      fetchReports()
      // Reset form
      setNewReport({
        type: 'organ-status',
        title: '',
        description: '',
        filters: { dateRange: { startDate: '', endDate: '' }, status: '', hospitalId: '' },
        format: 'csv'
      })
    } catch (error: any) {
      toast.dismiss('generate-report')
      toast.error(error.response?.data?.message || 'Failed to generate report')
    }
  }

  const handleScheduleReport = async () => {
    try {
      await axios.post('/api/admin/reports/schedule', newSchedule, {
      })
      toast.success('Report scheduled successfully')
      setShowScheduleReport(false)
      fetchScheduledReports()
      // Reset form
      setNewSchedule({
        reportType: 'organ-status',
        title: '',
        description: '',
        frequency: 'weekly',
        filters: {},
        format: 'csv',
        recipients: [{ email: '', name: '' }]
      })
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to schedule report')
    }
  }

  const handleDownloadReport = async (reportId: string) => {
    try {
      toast.loading('Downloading report...', { id: 'download' })
      const response = await axios.get(`/api/admin/reports/download/${reportId}`, {
        responseType: 'blob'
      })
      
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `${reportId}.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      
      toast.dismiss('download')
      toast.success('Report downloaded successfully')
    } catch (error: any) {
      toast.dismiss('download')
      toast.error(error.response?.data?.message || 'Failed to download report')
    }
  }

  const handleToggleSchedule = async (scheduleId: string, isActive: boolean) => {
    try {
      await axios.put(
        `/api/admin/reports/scheduled/${scheduleId}`,
        { isActive: !isActive }
      )
      toast.success(`Schedule ${!isActive ? 'enabled' : 'disabled'} successfully`)
      fetchScheduledReports()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update schedule')
    }
  }

  const handleDeleteSchedule = async (scheduleId: string) => {
    if (!confirm('Are you sure you want to delete this scheduled report?')) return

    try {
      await axios.delete(`/api/admin/reports/scheduled/${scheduleId}`, {
      })
      toast.success('Scheduled report deleted successfully')
      fetchScheduledReports()
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete schedule')
    }
  }

  const getStatusBadge = (status: string) => {
    const colors: { [key: string]: string } = {
      generating: 'bg-blue-500',
      completed: 'bg-green-500',
      failed: 'bg-red-500'
    }
    return <Badge className={`${colors[status]} text-white`}>{status}</Badge>
  }

  const getReportTypeName = (type: string) => {
    const names: { [key: string]: string } = {
      'organ-status': 'Organ Status',
      'hospital-performance': 'Hospital Performance',
      'user-activity': 'User Activity',
      'blockchain-transactions': 'Blockchain Transactions',
      'audit-summary': 'Audit Summary',
      'system-health': 'System Health'
    }
    return names[type] || type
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
          <h2 className="text-2xl font-bold">Reports & Analytics</h2>
          <p className="text-gray-600 mt-1">Generate reports, schedule automated reports, and download history</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowGenerateReport(true)} className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Generate Report
          </Button>
          <Button onClick={() => setShowScheduleReport(true)} variant="outline" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Schedule Report
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{reports.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {reports.filter(r => r.status === 'completed').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Scheduled Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {scheduledReports.filter(s => s.isActive).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Failed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {reports.filter(r => r.status === 'failed').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="history">Report History</TabsTrigger>
          <TabsTrigger value="scheduled">Scheduled Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Report History</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Report ID</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Generated By</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.map((report) => (
                    <TableRow key={report._id}>
                      <TableCell className="font-mono text-sm">{report.reportId}</TableCell>
                      <TableCell className="font-medium">{report.title}</TableCell>
                      <TableCell>{getReportTypeName(report.type)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{report.format.toUpperCase()}</Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(report.status)}</TableCell>
                      <TableCell>{report.metadata.totalRecords || 'N/A'}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {report.generatedBy.userName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {new Date(report.createdAt).toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {report.status === 'completed' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadReport(report.reportId)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scheduled">
          <Card>
            <CardHeader>
              <CardTitle>Scheduled Reports</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Schedule ID</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Recipients</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Next Run</TableHead>
                    <TableHead>Statistics</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scheduledReports.map((schedule) => (
                    <TableRow key={schedule._id}>
                      <TableCell className="font-mono text-sm">{schedule.scheduleId}</TableCell>
                      <TableCell className="font-medium">{schedule.title}</TableCell>
                      <TableCell>{getReportTypeName(schedule.reportType)}</TableCell>
                      <TableCell>
                        <Badge>
                          <Clock className="h-3 w-3 mr-1" />
                          {schedule.frequency}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <Mail className="h-3 w-3 inline mr-1" />
                          {schedule.recipients.length} recipient(s)
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={schedule.isActive ? 'bg-green-500' : 'bg-gray-500'}>
                          {schedule.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {schedule.nextRun ? new Date(schedule.nextRun).toLocaleString() : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <div>Total: {schedule.statistics.totalRuns}</div>
                          <div className="text-green-600">Success: {schedule.statistics.successfulRuns}</div>
                          <div className="text-red-600">Failed: {schedule.statistics.failedRuns}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleSchedule(schedule.scheduleId, schedule.isActive)}
                          >
                            {schedule.isActive ? 'Disable' : 'Enable'}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteSchedule(schedule.scheduleId)}
                          >
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Generate Report Dialog */}
      <Dialog open={showGenerateReport} onOpenChange={setShowGenerateReport}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Report Type *</Label>
              <Select value={newReport.type} onValueChange={(value) => setNewReport({ ...newReport, type: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="organ-status">Organ Status</SelectItem>
                  <SelectItem value="hospital-performance">Hospital Performance</SelectItem>
                  <SelectItem value="user-activity">User Activity</SelectItem>
                  <SelectItem value="blockchain-transactions">Blockchain Transactions</SelectItem>
                  <SelectItem value="audit-summary">Audit Summary</SelectItem>
                  <SelectItem value="system-health">System Health</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Report Title</Label>
              <Input
                value={newReport.title}
                onChange={(e) => setNewReport({ ...newReport, title: e.target.value })}
                placeholder="Enter report title (optional)"
              />
            </div>

            <div>
              <Label>Description</Label>
              <Input
                value={newReport.description}
                onChange={(e) => setNewReport({ ...newReport, description: e.target.value })}
                placeholder="Enter description (optional)"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={newReport.filters.dateRange.startDate}
                  onChange={(e) => setNewReport({
                    ...newReport,
                    filters: {
                      ...newReport.filters,
                      dateRange: { ...newReport.filters.dateRange, startDate: e.target.value }
                    }
                  })}
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={newReport.filters.dateRange.endDate}
                  onChange={(e) => setNewReport({
                    ...newReport,
                    filters: {
                      ...newReport.filters,
                      dateRange: { ...newReport.filters.dateRange, endDate: e.target.value }
                    }
                  })}
                />
              </div>
            </div>

            <div>
              <Label>Output Format *</Label>
              <Select value={newReport.format} onValueChange={(value: any) => setNewReport({ ...newReport, format: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>
                  <SelectItem value="excel">Excel</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleGenerateReport}>Generate Report</Button>
              <Button variant="outline" onClick={() => setShowGenerateReport(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Schedule Report Dialog */}
      <Dialog open={showScheduleReport} onOpenChange={setShowScheduleReport}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Schedule Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Report Type *</Label>
              <Select value={newSchedule.reportType} onValueChange={(value) => setNewSchedule({ ...newSchedule, reportType: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="organ-status">Organ Status</SelectItem>
                  <SelectItem value="hospital-performance">Hospital Performance</SelectItem>
                  <SelectItem value="user-activity">User Activity</SelectItem>
                  <SelectItem value="blockchain-transactions">Blockchain Transactions</SelectItem>
                  <SelectItem value="audit-summary">Audit Summary</SelectItem>
                  <SelectItem value="system-health">System Health</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Schedule Title *</Label>
              <Input
                value={newSchedule.title}
                onChange={(e) => setNewSchedule({ ...newSchedule, title: e.target.value })}
                placeholder="Enter schedule title"
              />
            </div>

            <div>
              <Label>Frequency *</Label>
              <Select value={newSchedule.frequency} onValueChange={(value: any) => setNewSchedule({ ...newSchedule, frequency: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Output Format *</Label>
              <Select value={newSchedule.format} onValueChange={(value: any) => setNewSchedule({ ...newSchedule, format: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV</SelectItem>
                  <SelectItem value="excel">Excel</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Recipients *</Label>
              {newSchedule.recipients.map((recipient, index) => (
                <div key={index} className="grid grid-cols-2 gap-2 mt-2">
                  <Input
                    value={recipient.email}
                    onChange={(e) => {
                      const newRecipients = [...newSchedule.recipients]
                      newRecipients[index].email = e.target.value
                      setNewSchedule({ ...newSchedule, recipients: newRecipients })
                    }}
                    placeholder="email@example.com"
                  />
                  <Input
                    value={recipient.name}
                    onChange={(e) => {
                      const newRecipients = [...newSchedule.recipients]
                      newRecipients[index].name = e.target.value
                      setNewSchedule({ ...newSchedule, recipients: newRecipients })
                    }}
                    placeholder="Name (optional)"
                  />
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={() => setNewSchedule({
                  ...newSchedule,
                  recipients: [...newSchedule.recipients, { email: '', name: '' }]
                })}
              >
                Add Recipient
              </Button>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleScheduleReport}>Schedule Report</Button>
              <Button variant="outline" onClick={() => setShowScheduleReport(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

