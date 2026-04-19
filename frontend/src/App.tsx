import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { useAuthStore } from '@/store/authStore'

// Layout Components
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'

// Public Pages
import { LandingPage } from '@/pages/public/LandingPage'
import { PublicStats } from '@/pages/public/PublicStats'
import { AboutPage } from '@/pages/public/AboutPage'

// Auth Pages
import { ConnectWallet } from '@/pages/auth/ConnectWallet'

// Dashboard Pages
import { DoctorDashboard } from '@/pages/dashboard/DoctorDashboard'

// Admin Pages
import { AdminOverview } from '@/pages/dashboard/admin/AdminOverview'
import { AdminDonorVerification } from '@/pages/dashboard/admin/AdminDonorVerification'
import { AdminAllocation } from '@/pages/dashboard/admin/AdminAllocation'
import { AdminUsers } from '@/pages/dashboard/admin/AdminUsers'
import { AdminEvents } from '@/pages/dashboard/admin/AdminEvents'
import { AdminStatistics } from '@/pages/dashboard/admin/AdminStatistics'
import AdminContracts from '@/pages/dashboard/admin/AdminContracts'
import AdminNotifications from '@/pages/dashboard/admin/AdminNotifications'
import AdminAuditLogs from '@/pages/dashboard/admin/AdminAuditLogs'
import AdminConfig from '@/pages/dashboard/admin/AdminConfig'
import AdminHospitals from '@/pages/dashboard/admin/AdminHospitals'
import AdminReports from '@/pages/dashboard/admin/AdminReports'
import AdminEmergency from '@/pages/dashboard/admin/AdminEmergency'
import AdminSettings from '@/pages/dashboard/admin/AdminSettings'

// Patient Pages
import { PatientDashboard as PatientDashboardOverview } from '@/pages/dashboard/patient/PatientDashboard'
import { DonorPledgePage } from '@/pages/dashboard/patient/DonorPledgePage'
import { PledgeStatusPage } from '@/pages/dashboard/patient/PledgeStatusPage'
import { OrganRequestPage } from '@/pages/dashboard/patient/OrganRequestPage'
import { MyRequestsPage } from '@/pages/dashboard/patient/MyRequestsPage'
import { EHRPage } from '@/pages/dashboard/patient/EHRPage'
import { PatientSettingsPage } from '@/pages/dashboard/patient/PatientSettingsPage'
import { ConsentManagementPage } from '@/pages/dashboard/patient/ConsentManagementPage'
import { NotificationsPage } from '@/pages/dashboard/patient/NotificationsPage'
import ZKPEligibilityPage from '@/pages/dashboard/patient/ZKPEligibilityPage'
import ZKPTestScenariosPage from '@/pages/dashboard/patient/ZKPTestScenariosPage'
import PatientMedicalRecordSharing from '@/pages/dashboard/patient/PatientMedicalRecordSharing'

// Shared Components
import { ProtectedRoute } from '@/components/shared/ProtectedRoute'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { WalletProvider } from '@/components/wallet/WalletProvider'
import { NotificationContainer } from '@/components/ui/notification'

// Types
import { UserRole } from '@/types'

function App() {
  const { isConnecting } = useWallet()
  const { isAuthenticated, user, initializeAuth } = useAuthStore()

  useEffect(() => {
    initializeAuth()
  }, [initializeAuth])

  if (isConnecting) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <WalletProvider>
        <div className="min-h-screen bg-background">
          <Routes>
          {/* Public Routes */}
          <Route path="/" element={<PublicLayout />}>
            <Route index element={<LandingPage />} />
            <Route path="stats" element={<PublicStats />} />
            <Route path="about" element={<AboutPage />} />
          </Route>

          {/* Auth Routes */}
          <Route 
            path="/connect" 
            element={
              isAuthenticated && user ? (
                <Navigate to={getDashboardPath(user.role)} replace />
              ) : (
                <ConnectWallet />
              )
            } 
          />

          {/* Protected Dashboard Routes - Flattened Structure */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <Navigate to={getDashboardPath(user?.role)} replace />
              </ProtectedRoute>
            } 
          />
          
          {/* Patient Dashboard Routes */}
          <Route 
            path="/dashboard/patient" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <PatientDashboardOverview />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/donor-pledge" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <DonorPledgePage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/pledge-status" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <PledgeStatusPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/organ-request" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <OrganRequestPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/my-requests" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <MyRequestsPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/ehr" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <EHRPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/settings" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <PatientSettingsPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/consent" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <ConsentManagementPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/patient/notifications" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <NotificationsPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/dashboard/patient/zkp-eligibility" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <ZKPEligibilityPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/dashboard/patient/zkp-test-scenarios" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <ZKPTestScenariosPage />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/dashboard/patient/medical-records" 
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.PATIENT}>
                  <PatientMedicalRecordSharing />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/doctor"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.DOCTOR}>
                  <DoctorDashboard />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          {/* Admin Dashboard Routes */}
          <Route 
            path="/dashboard/admin"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminOverview />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/verification"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminDonorVerification />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/allocation"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminAllocation />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/users"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminUsers />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/events"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminEvents />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/statistics"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminStatistics />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/contracts"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminContracts />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/notifications"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminNotifications />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/audit-logs"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminAuditLogs />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/config"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminConfig />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/hospitals"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminHospitals />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/reports"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminReports />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/dashboard/admin/emergency"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminEmergency />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/dashboard/admin/settings"
            element={
              <ProtectedRoute>
                <DashboardLayout userRole={UserRole.ADMIN}>
                  <AdminSettings />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />

          {/* Catch-all redirect - removed problematic wildcard */}
        </Routes>
        
        {/* Global notification container */}
        <NotificationContainer />
      </div>
      </WalletProvider>
    </ErrorBoundary>
  )
}

function getDashboardPath(role?: UserRole): string {
  switch (role) {
    case UserRole.DOCTOR:
      return '/dashboard/doctor'
    case UserRole.ADMIN:
      return '/dashboard/admin'
    case UserRole.PATIENT:
    default:
      return '/dashboard/patient'
  }
}

export default App