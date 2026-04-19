import React, { useEffect, useState } from 'react'
import { Settings, CheckCircle, AlertCircle } from 'lucide-react'

const AdminSettings: React.FC = () => {
  const [apiStatus, setApiStatus] = useState<'unknown' | 'ok' | 'error'>('unknown')
  const [apiMessage, setApiMessage] = useState<string>('')

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
        const res = await fetch(`${baseUrl}/health`)
        if (!res.ok) throw new Error(`Health check failed (${res.status})`)
        const data = await res.json()
        setApiStatus('ok')
        setApiMessage(`API healthy • ${data?.system?.env || 'unknown'} • uptime ${Math.round(data?.system?.uptime || 0)}s`)
      } catch (e: any) {
        setApiStatus('error')
        setApiMessage(e?.message || 'API not reachable')
      }
    }

    checkHealth()
  }, [])

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Settings className="w-7 h-7 text-blue-600" />
          System Settings
        </h1>
        <p className="text-sm text-gray-600 mt-1">Basic configuration and system health.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Backend Status</h2>
          <div className="flex items-start gap-2">
            {apiStatus === 'ok' ? (
              <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
            ) : apiStatus === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-gray-400 mt-0.5" />
            )}
            <div>
              <p className="text-sm font-medium text-gray-900">
                {apiStatus === 'ok' ? 'Connected' : apiStatus === 'error' ? 'Not reachable' : 'Checking…'}
              </p>
              <p className="text-sm text-gray-600">{apiMessage || ' '}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Demo Notes</h2>
          <ul className="text-sm text-gray-700 list-disc pl-5 space-y-2">
            <li>SMTP/email settings are controlled via backend <code className="font-mono">.env</code>.</li>
            <li>Inter-hospital EHR file sharing uses base64 payloads in demo mode.</li>
            <li>For production, replace with secure file storage + signed URLs.</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default AdminSettings
