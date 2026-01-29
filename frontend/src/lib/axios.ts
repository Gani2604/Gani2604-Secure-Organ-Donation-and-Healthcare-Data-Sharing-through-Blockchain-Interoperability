import axios from 'axios'

// Configure axios base URL
const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

console.log('🔧 [axios.ts] Initializing axios with baseURL:', baseURL)

const axiosInstance = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

console.log('🔧 [axios.ts] Axios instance created')

// Add request interceptor to include auth token
axiosInstance.interceptors.request.use(
  (config) => {
    console.log('🔧 [axios.ts] Request interceptor triggered for:', config.url)
    
    // Try both token keys - 'medlink_auth_token' (new) and 'token' (legacy for doctor dashboard)
    const token = localStorage.getItem('medlink_auth_token') || localStorage.getItem('token')
    console.log('🔧 [axios.ts] Token from localStorage:', token ? token.substring(0, 30) + '...' : 'NOT FOUND')
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
      console.log('🔑 Axios: Sending token:', token.substring(0, 20) + '...')
    } else {
      console.warn('⚠️ [axios.ts] NO TOKEN FOUND IN LOCALSTORAGE!')
    }
    
    // Add wallet address header for development mode
    const walletAddress = localStorage.getItem('medlink_wallet_address')
    console.log('🔧 [axios.ts] Wallet from localStorage:', walletAddress || 'NOT FOUND')
    
    if (walletAddress) {
      config.headers['X-Wallet-Address'] = walletAddress
      console.log('👛 Axios: Sending wallet address:', walletAddress)
    } else {
      console.warn('⚠️ [axios.ts] NO WALLET ADDRESS FOUND IN LOCALSTORAGE!')
    }
    
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Add response interceptor for error handling
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('medlink_auth_token')
      localStorage.removeItem('medlink_wallet_address')
      localStorage.removeItem('auth-storage')
      window.location.href = '/connect'
    }
    return Promise.reject(error)
  }
)

export default axiosInstance
