/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  readonly VITE_WS_URL: string
  readonly VITE_BLOCKCHAIN_NETWORK: string
  readonly VITE_GANACHE_URL: string
  readonly VITE_SEPOLIA_URL: string
  readonly VITE_ACCESS_CONTROL_ADDRESS: string
  readonly VITE_DONOR_REGISTRY_ADDRESS: string
  readonly VITE_EHR_REGISTRY_ADDRESS: string
  readonly VITE_ORGAN_ALLOCATION_ADDRESS: string
  readonly VITE_IPFS_GATEWAY: string
  readonly VITE_IPFS_API_URL: string
  readonly VITE_APP_NAME: string
  readonly VITE_APP_VERSION: string
  readonly VITE_DEBUG_MODE: string
  readonly VITE_GOOGLE_ANALYTICS_ID: string
  readonly VITE_SENTRY_DSN: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}