/**
 * API Service for MedLink Frontend
 * Handles communication with the backend API
 */

import { API_BASE_URL } from '@/utils/constants'
import { 
  User, 
  Donor, 
  OrganRequest,
  EHRRecord,
  ApiResponse 
} from '@/types'

// Define blockchain-related interfaces here since they don't exist in types
export interface PatientRecord {
  id: number
  name: string
  age: number
  bloodType: string
  medicalHistory: string
  patientAddress: string
}

export interface Diagnosis {
  diagnosis: string
  treatment: string
  doctor: string
  timestamp: number
}

export interface OrganDonation {
  id: number
  blockchainId: number
  transactionHash: string
  organType: string
  medicalConditions: string
  donorAddress: string
}

export interface BlockchainSync {
  transactionHash: string
  blockNumber: number
  contractAddress: string
  eventType: 'PatientRecordCreated' | 'DiagnosisAdded' | 'OrganDonorRegistered' | 'OrganMatchRequested'
  data: any
}

class ApiService {
  private baseUrl: string
  private authToken: string | null = null

  constructor() {
    this.baseUrl = API_BASE_URL
    // Get auth token from localStorage and normalize it
    const storedToken = localStorage.getItem('authToken') || localStorage.getItem('token');
    if (storedToken) {
      this.authToken = String(storedToken).replace(/^["']|["']$/g, '').trim();
    } else {
      this.authToken = null;
    }
  }

  /**
   * Set authentication token
   */
  setAuthToken(token: string) {
    // Normalize token: strip quotes and whitespace
    const normalizedToken = String(token).replace(/^["']|["']$/g, '').trim();
    this.authToken = normalizedToken;
    localStorage.setItem('authToken', normalizedToken);
    // Keep legacy/other components in sync
    localStorage.setItem('token', normalizedToken);
    console.debug('[API] Token set:', normalizedToken.slice(0, 8) + '...');
  }

  /**
   * Clear authentication token
   */
  clearAuthToken() {
    this.authToken = null
    localStorage.removeItem('authToken')
  }

  /**
   * Get request headers with authentication
   */
  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json'
    }

    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`
    }

    // Add patient/user address if available (support legacy + current keys)
    const userAddress =
      localStorage.getItem('walletAddress') ||
      localStorage.getItem('medlink_wallet_address') ||
      localStorage.getItem('medlink_walletAddress');

    if (userAddress) {
      headers['x-patient-address'] = userAddress;
    }

    return headers
  }

  /**
   * Generic API request method
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`
    
    try {
      console.log(`🌐 API Request: ${options.method || 'GET'} ${url}`)
      
      const response = await fetch(url, {
        ...options,
        headers: {
          ...this.getHeaders(),
          ...options.headers
        }
      })

      console.log(`📡 API Response: ${response.status} ${response.statusText}`)

      // Try to parse JSON even for error responses
      let data: any
      try {
        data = await response.json()
        console.log(`📦 Response Data:`, data)
      } catch (parseError) {
        console.error('Failed to parse JSON response:', parseError)
        data = {}
      }

      // Handle 404 as valid "not found" response (not an error)
      if (response.status === 404) {
        console.log('ℹ️ Resource not found (404), returning empty result')
        return data || { success: false, data: null, message: 'Not found' }
      }

      if (!response.ok) {
        console.error(`❌ API Error: ${response.status} ${response.statusText}`, data)
        throw new Error(data.message || `API Error: ${response.status} ${response.statusText}`)
      }

      return data
    } catch (error: any) {
      console.error('❌ API Request Failed:', {
        url,
        method: options.method || 'GET',
        error: error.message,
        stack: error.stack
      })
      throw error
    }
  }

  /**
   * GET request
   */
  private async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' })
  }

  /**
   * POST request
   */
  private async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined
    })
  }

  /**
   * PUT request
   */
  private async put<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined
    })
  }

  /**
   * DELETE request
   */
  private async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }

  // ==========================================================================
  // AUTHENTICATION ENDPOINTS
  // ==========================================================================

  /**
   * Authenticate user with wallet signature
   */
  async authenticate(walletAddress: string, signature: string, message: string, role: string) {
    return this.post<{ token: string; user: User }>('/auth/wallet', {
      walletAddress,
      signature,
      message,
      role
    })
  }

  /**
   * Verify authentication token
   */
  async verifyToken(token: string) {
    return this.post<{ user: User; valid: boolean }>('/auth/verify', { token })
  }

  /**
   * Logout user
   */
  async logout() {
    const response = await this.post('/auth/logout')
    this.clearAuthToken()
    return response
  }

  // ==========================================================================
  // BLOCKCHAIN SYNC ENDPOINTS
  // ==========================================================================

  /**
   * Sync blockchain transaction with backend
   */
  async syncBlockchainTransaction(syncData: BlockchainSync) {
    return this.post<{ synced: boolean; id: string }>('/blockchain/sync', syncData)
  }

  /**
   * Get blockchain sync status for transaction
   */
  async getBlockchainSyncStatus(transactionHash: string) {
    return this.get<{ synced: boolean; data: any }>(`/blockchain/sync/${transactionHash}`)
  }

  // ==========================================================================
  // PATIENT ENDPOINTS
  // ==========================================================================

  /**
   * Sync patient record creation with backend
   */
  async syncPatientRecord(record: {
    blockchainId: number
    transactionHash: string
    name: string
    age: number
    bloodType: string
    patientAddress: string
  }) {
    return this.post<PatientRecord>('/patients/sync', record)
  }

  /**
   * Get patient records for user
   */
  async getPatientRecords(walletAddress: string) {
    return this.get<PatientRecord[]>(`/patients/${walletAddress}`)
  }

  /**
   * Update patient record
   */
  async updatePatientRecord(recordId: string, updates: Partial<PatientRecord>) {
    return this.put<PatientRecord>(`/patients/${recordId}`, updates)
  }

  // ==========================================================================
  // ORGAN DONATION ENDPOINTS
  // ==========================================================================

  /**
   * Sync organ donor registration with backend
   */
  async syncOrganDonor(donor: {
    blockchainId: number
    transactionHash: string
    organType: string
    medicalConditions: string
    donorAddress: string
  }) {
    return this.post<OrganDonation>('/donors/sync', donor)
  }

  /**
   * Get organ donors
   */
  async getOrganDonors(organType?: string) {
    const endpoint = organType ? `/donors?organType=${organType}` : '/donors'
    return this.get<OrganDonation[]>(endpoint)
  }

  /**
   * Sync organ request with backend
   */
  async syncOrganRequest(request: {
    blockchainId: number
    transactionHash: string
    organType: string
    urgency: string
    patientAddress: string
  }) {
    return this.post<OrganRequest>('/requests/sync', request)
  }

  /**
   * Get organ requests
   */
  async getOrganRequests(patientAddress?: string) {
    const endpoint = patientAddress ? `/requests?patient=${patientAddress}` : '/requests'
    return this.get<OrganRequest[]>(endpoint)
  }

  // ==========================================================================
  // DOCTOR ENDPOINTS
  // ==========================================================================

  /**
   * Sync diagnosis with backend
   */
  async syncDiagnosis(diagnosis: {
    blockchainId: number
    transactionHash: string
    patientId: number
    diagnosis: string
    treatment: string
    doctorAddress: string
  }) {
    return this.post<Diagnosis>('/diagnoses/sync', diagnosis)
  }

  /**
   * Get diagnoses for patient
   */
  async getDiagnoses(patientId: number) {
    return this.get<Diagnosis[]>(`/diagnoses/patient/${patientId}`)
  }

  // ==========================================================================
  // ADMIN ENDPOINTS
  // ==========================================================================

  /**
   * Sync doctor authorization with backend
   */
  async syncDoctorAuthorization(auth: {
    transactionHash: string
    doctorAddress: string
    authorized: boolean
    adminAddress: string
  }) {
    return this.post<{ success: boolean }>('/admin/doctors/sync', auth)
  }

  /**
   * Get authorized doctors
   */
  async getAuthorizedDoctors() {
    return this.get<{ address: string; authorized: boolean; authorizedAt: string }[]>('/admin/doctors')
  }

  // ==========================================================================
  // DONOR PLEDGE ENDPOINTS (NEW BACKEND)
  // ==========================================================================

  /**
   * Create a donor pledge with file upload
   */
  async createDonorPledge(formData: FormData) {
    const url = `${this.baseUrl}/donors/pledge`
    const headers: HeadersInit = {}
    
    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData // Don't set Content-Type, let browser set it with boundary
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Failed to create donor pledge')
    }

    return response.json()
  }

  /**
   * Get donor pledge by wallet address
   */
  async getDonorPledge(walletAddress: string) {
    return this.get<any>(`/donors/my-pledge/${walletAddress}`)
  }

  /**
   * Revoke donor pledge
   */
  async revokeDonorPledge(pledgeId: string, donorAddress: string) {
    return this.put<any>(`/donors/revoke/${pledgeId}`, { donorAddress })
  }

  /**
   * Get all donor pledges (Admin)
   */
  async getAllDonorPledges(filters?: { status?: string; organType?: string }) {
    let endpoint = '/donors/all'
    const params = new URLSearchParams()
    
    if (filters?.status) params.append('status', filters.status)
    if (filters?.organType) params.append('organType', filters.organType)
    
    if (params.toString()) {
      endpoint += `?${params.toString()}`
    }
    
    return this.get<any>(endpoint)
  }

  /**
   * Verify donor pledge (Admin)
   */
  async verifyDonorPledge(pledgeId: string, verifiedBy: string) {
    return this.put<any>(`/donors/verify/${pledgeId}`, { verifiedBy })
  }

  // ==========================================================================
  // ORGAN REQUEST ENDPOINTS (NEW BACKEND)
  // ==========================================================================

  /**
   * Create an organ request with file upload
   */
  async createOrganRequest(formData: FormData) {
    const url = `${this.baseUrl}/requests/create`
    const headers: HeadersInit = {}
    
    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Failed to create organ request')
    }

    return response.json()
  }

  /**
   * Get organ requests by patient address
   */
  async getMyOrganRequests(patientAddress: string) {
    return this.get<any>(`/requests/my-requests/${patientAddress}`)
  }

  /**
   * Cancel organ request
   */
  async cancelOrganRequest(requestId: string, patientAddress: string) {
    return this.put<any>(`/requests/cancel/${requestId}`, { patientAddress })
  }

  /**
   * Get all organ requests (Admin/Doctor)
   */
  async getAllOrganRequests(filters?: { status?: string; organType?: string }) {
    let endpoint = '/requests/all'
    const params = new URLSearchParams()
    
    if (filters?.status) params.append('status', filters.status)
    if (filters?.organType) params.append('organType', filters.organType)
    
    if (params.toString()) {
      endpoint += `?${params.toString()}`
    }
    
    return this.get<any>(endpoint)
  }

  // ==========================================================================
  // EHR (ELECTRONIC HEALTH RECORDS) ENDPOINTS (NEW BACKEND)
  // ==========================================================================

  /**
   * Upload medical record with file
   */
  async uploadMedicalRecord(formData: FormData) {
    const url = `${this.baseUrl}/ehr/upload`
    const headers: HeadersInit = {}
    
    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Failed to upload medical record')
    }

    return response.json()
  }

  /**
   * Get medical records by patient address
   */
  async getMedicalRecords(patientAddress: string) {
    return this.get<any>(`/ehr/records/${patientAddress}`)
  }

  /**
   * Attach a blockchain txHash to an already uploaded EHR record
   */
  async attachEhrTxHash(recordId: string, txHash: string) {
    return this.put<any>(`/ehr/record/${encodeURIComponent(recordId)}/tx`, { txHash })
  }

  /**
   * Get specific medical record
   */
  async getMedicalRecord(recordId: string, includeFile: boolean = false) {
    const endpoint = `/ehr/record/${recordId}${includeFile ? '?includeFile=true' : ''}`
    
    if (includeFile) {
      // Download file
      const url = `${this.baseUrl}${endpoint}`
      const headers: HeadersInit = {}
      
      if (this.authToken) {
        headers.Authorization = `Bearer ${this.authToken}`
      }

      const response = await fetch(url, { headers })
      
      if (!response.ok) {
        throw new Error('Failed to download medical record')
      }

      // Return blob for download
      const blob = await response.blob()
      const contentDisposition = response.headers.get('Content-Disposition')
      const filename = contentDisposition?.match(/filename="(.+)"/)?.[1] || 'medical_record.pdf'
      
      return { blob, filename }
    }
    
    return this.get<any>(endpoint)
  }

  /**
   * Grant consent for medical records access
   */
  async grantMedicalRecordConsent(data: {
    patientAddress: string
    granteeAddress: string
    recordIds?: string[]
    expiresAt?: string
  }) {
    return this.post<any>('/ehr/consent/grant', data)
  }

  /**
   * Get consent records for patient
   */
  async getMedicalRecordConsents(patientAddress: string) {
    return this.get<any>(`/ehr/consent/${patientAddress}`)
  }

  /**
   * Revoke medical record consent
   */
  async revokeMedicalRecordConsent(consentId: string, patientAddress: string) {
    return this.put<any>(`/ehr/consent/revoke/${consentId}`, { patientAddress })
  }

  /**
   * Verify medical record (Doctor/Admin)
   */
  async verifyMedicalRecord(recordId: string, verifiedBy: string) {
    return this.put<any>(`/ehr/verify/${recordId}`, { verifiedBy })
  }

  // ==========================================================================
  // PROFILE MANAGEMENT ENDPOINTS
  // ==========================================================================

  /**
   * Get user basic profile from auth
   */
  async getProfile() {
    return this.get<{ user: User }>('/auth/profile')
  }

  /**
   * Update user basic profile (name, phone)
   */
  async updateProfile(data: {
    name?: string
    phone?: string
    hospitalId?: string
  }) {
    return this.put<{ user: User; message: string }>('/auth/profile', data)
  }

  /**
   * Get extended user profile (medical info, emergency contacts)
   */
  async getUserProfile(walletAddress: string) {
    return this.get<{
      walletAddress: string
      bloodType?: string
      dateOfBirth?: string
      gender?: string
      height?: number
      weight?: number
      allergies?: string[]
      medications?: string[]
      medicalConditions?: string[]
      emergencyContactName?: string
      emergencyContactPhone?: string
      emergencyContactRelation?: string
      insuranceProvider?: string
      insuranceId?: string
      address?: {
        street?: string
        city?: string
        state?: string
        zipCode?: string
        country?: string
      }
    }>(`/profile/${walletAddress}`)
  }

  /**
   * Update extended user profile
   */
  async updateUserProfile(walletAddress: string, data: {
    bloodType?: string
    dateOfBirth?: string
    gender?: string
    height?: number
    weight?: number
    allergies?: string[]
    medications?: string[]
    medicalConditions?: string[]
    emergencyContactName?: string
    emergencyContactPhone?: string
    emergencyContactRelation?: string
    insuranceProvider?: string
    insuranceId?: string
    address?: {
      street?: string
      city?: string
      state?: string
      zipCode?: string
      country?: string
    }
  }) {
    return this.put<{ message: string }>(`/profile/${walletAddress}`, data)
  }

  // ==========================================================================
  // NOTIFICATION ENDPOINTS
  // ==========================================================================

  /**
   * Get all notifications for a user
   */
  async getNotifications(walletAddress: string, unreadOnly: boolean = false) {
    const params = unreadOnly ? '?unreadOnly=true' : '';
    return this.get<Array<{
      _id: string
      recipientAddress: string
      type: string
      priority: string
      title: string
      message: string
      data?: any
      read: boolean
      actionUrl?: string
      actionLabel?: string
      expiresAt?: string
      createdAt: string
      updatedAt: string
    }>>(`/notifications/${walletAddress}${params}`)
  }

  /**
   * Get unread notification count
   */
  async getUnreadNotificationCount(walletAddress: string) {
    return this.get<{ count: number }>(`/notifications/${walletAddress}/unread-count`)
  }

  /**
   * Mark notification as read
   */
  async markNotificationAsRead(notificationId: string) {
    return this.put<{ message: string }>(`/notifications/${notificationId}/read`, {})
  }

  /**
   * Mark all notifications as read
   */
  async markAllNotificationsAsRead(walletAddress: string) {
    return this.put<{ message: string }>(`/notifications/${walletAddress}/read-all`, {})
  }

  /**
   * Delete a notification
   */
  async deleteNotification(notificationId: string) {
    return this.delete<{ message: string }>(`/notifications/${notificationId}`)
  }

  /**
   * Create a test notification (for development)
   */
  async createTestNotification(walletAddress: string, data?: {
    type?: string
    title?: string
    message?: string
  }) {
    return this.post<any>(`/notifications/test/${walletAddress}`, data || {})
  }

  // ==========================================================================
  // HEALTH ENDPOINTS
  // ==========================================================================

  /**
   * Get decoded transaction details (contract/function/args/events)
   */
  async getTransactionDetails(txHash: string) {
    return this.get<any>(`/tx/${txHash}/details`)
  }

  /**
   * Check API health
   */
  async checkHealth() {
    return this.get<{
      status: string
      timestamp: string
      services: {
        database: { status: string }
        blockchain: { status: string }
        api: { status: string }
      }
    }>('/health')
  }

  /**
   * Get API information
   */
  async getApiInfo() {
    return this.get<{
      name: string
      version: string
      description: string
      endpoints: string[]
    }>('/')
  }

  // ========================================
  // Zero-Knowledge Proof Methods
  // ========================================

  /**
   * Generate a zero-knowledge proof for organ transplant eligibility
   */
  async generateEligibilityProof(data: {
    age: number
    bloodType: string
    weight: number
    height: number
    medicalConditions: string[]
    organType: string
    requiredBloodType: string
  }) {
    return this.post<{
      success: boolean
      proofId?: string
      proof: {
        proof: {
          pi_a: string[]
          pi_b: string[][]
          pi_c: string[]
          protocol: string
          curve: string
        }
        publicSignals: string[]
      }
      eligible: boolean
      commitment: string
      publicInputs: {
        requiredBloodType: number
        organType: string
        requestId: string
      }
    }>('/zkp/generate-eligibility-proof', data)
  }

  /**
   * Fetch the authenticated patient's ZKP proofs with verification status
   */
  async getMyZkpProofs() {
    return this.get<{
      proofs: Array<{
        id: string
        organType: string
        proofType: string
        createdAt: string
        expiresAt: string
        verified: boolean
        verifiedAt?: string
        verifiedBy?: string
        proofValid?: boolean
        eligible?: boolean
      }>
      count: number
    }>('/zkp/my-proofs')
  }

  /**
   * Verify a zero-knowledge proof
   */
  async verifyEligibilityProof(data: {
    proof: any
    publicInputs: any
  }) {
    return this.post<{
      success: boolean
      valid: boolean
    }>('/zkp/verify-eligibility-proof', data)
  }

  /**
   * Check eligibility with detailed report
   */
  async checkEligibility(data: {
    age: number
    bloodType: string
    weight: number
    height: number
    medicalConditions: string[]
    organType: string
    requiredBloodType: string
  }) {
    return this.post<{
      success: boolean
      eligible: boolean
      details: {
        ageCheck: { pass: boolean; value: number; range: string }
        bloodTypeCheck: { pass: boolean; donor: string; recipient: string }
        physicalCheck: { pass: boolean; bmi: number; range: string }
        medicalCheck: { pass: boolean; disqualifying: string[] }
      }
    }>('/zkp/check-eligibility', data)
  }
}

// Export singleton instance
export const apiService = new ApiService()

// Export class for testing
export { ApiService }