import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useWalletStore } from '@/store/walletStore'
import { UserRole } from '@/types'
import { LoadingSpinner } from './LoadingSpinner'
import { useToast } from '@/components/ui/notification'

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: UserRole
  allowedRoles?: UserRole[]
}

export function ProtectedRoute({ children, requiredRole, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, user, isLoading, logout } = useAuthStore()
  const { isConnected, address } = useWalletStore()
  const { warning } = useToast()

  console.log('[ProtectedRoute] Auth check:', { isAuthenticated, user: user?.role, requiredRole, allowedRoles })

  // Auto-logout if wallet is disconnected but user is still authenticated
  useEffect(() => {
    if (isAuthenticated && user && (!isConnected || !address)) {
      console.log('[ProtectedRoute] Wallet disconnected, logging out user')
      warning('Session Expired', 'Wallet disconnected. Please reconnect to continue.')
      logout()
    }
  }, [isAuthenticated, user, isConnected, address, logout, warning])

  // Check if wallet address matches authenticated user
  useEffect(() => {
    if (isAuthenticated && user && isConnected && address) {
      if (user.walletAddress.toLowerCase() !== address.toLowerCase()) {
        console.log('[ProtectedRoute] Wallet address mismatch, logging out')
        warning('Account Mismatch', 'Different wallet account detected. Please reconnect.')
        logout()
      }
    }
  }, [isAuthenticated, user, isConnected, address, logout, warning])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-gray-600">Verifying authentication...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    console.log('[ProtectedRoute] Not authenticated, redirecting to /connect')
    return <Navigate to="/connect" replace />
  }

  // NOTE: Removed wallet connection check here as it causes race condition
  // The wallet may not be connected yet when navigating from ConnectWallet
  // Authentication through authStore is sufficient

  // Role-based access control
  if (requiredRole && user.role !== requiredRole) {
    console.log('[ProtectedRoute] Role mismatch:', user.role, 'required:', requiredRole)
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <div className="bg-red-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
            <span className="text-red-600 text-2xl">🚫</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
          <p className="text-gray-600 mb-4">
            You need {requiredRole} role to access this page. Your current role is {user.role}.
          </p>
          <Navigate to={getDashboardPath(user.role)} replace />
        </div>
      </div>
    )
  }

  // Multiple allowed roles check
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    console.log('[ProtectedRoute] Role not in allowed list:', user.role, 'allowed:', allowedRoles)
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <div className="bg-yellow-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
            <span className="text-yellow-600 text-2xl">⚠️</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Role Restricted</h2>
          <p className="text-gray-600 mb-4">
            This page is restricted to {allowedRoles.join(', ')} roles only.
          </p>
          <Navigate to={getDashboardPath(user.role)} replace />
        </div>
      </div>
    )
  }

  return <>{children}</>
}

// Helper function to get dashboard path based on role
function getDashboardPath(role: UserRole): string {
  switch (role) {
    case UserRole.ADMIN:
      return '/dashboard/admin'
    case UserRole.DOCTOR:
      return '/dashboard/doctor'
    case UserRole.PATIENT:
    default:
      return '/dashboard/patient'
  }
}

// Role-specific route guards
export function AdminRoute({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute requiredRole={UserRole.ADMIN}>{children}</ProtectedRoute>
}

export function DoctorRoute({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute requiredRole={UserRole.DOCTOR}>{children}</ProtectedRoute>
}

export function PatientRoute({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute requiredRole={UserRole.PATIENT}>{children}</ProtectedRoute>
}

// Multi-role route guard
export function MedicalStaffRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={[UserRole.ADMIN, UserRole.DOCTOR]}>
      {children}
    </ProtectedRoute>
  )
}