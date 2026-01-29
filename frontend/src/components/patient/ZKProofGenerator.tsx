import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { ZKProof } from '@/types'

type ProofType = 'ELIGIBILITY' | 'COMPATIBILITY' | 'MEDICAL_HISTORY'

interface ZKProofGeneratorProps {
  proofs: ZKProof[]
  onGenerateProof: (type: ProofType) => void
  onShareProof: (proof: ZKProof, doctorAddress: string) => void
}

export function ZKProofGenerator({ proofs, onGenerateProof, onShareProof }: ZKProofGeneratorProps) {
  const [selectedProofType, setSelectedProofType] = useState<ProofType>('ELIGIBILITY')
  const [isGenerating, setIsGenerating] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [selectedProof, setSelectedProof] = useState<ZKProof | null>(null)
  const [doctorAddress, setDoctorAddress] = useState('')

  const proofTypes = [
    { value: 'ELIGIBILITY', label: 'Medical Eligibility Proof', description: 'Prove you meet medical criteria without revealing details' },
    { value: 'COMPATIBILITY', label: 'Organ Compatibility Proof', description: 'Prove compatibility with donor without revealing medical data' },
    { value: 'MEDICAL_HISTORY', label: 'Medical History Proof', description: 'Prove aspects of medical history without full disclosure' }
  ]

  const handleGenerateProof = async () => {
    setIsGenerating(true)
    try {
      await onGenerateProof(selectedProofType)
      console.log('🔄 ZK Proof generation started for:', selectedProofType)
      alert(`✅ ZK Proof generation initiated for ${selectedProofType}\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for transaction details.`)
    } catch (error) {
      console.error('Failed to generate proof:', error)
      alert('❌ Failed to generate proof. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleDownloadProof = (proof: ZKProof) => {
    const proofData = {
      id: proof.id,
      type: proof.proofType,
      publicSignals: proof.publicSignals,
      proofData: proof.proofData,
      generatedAt: proof.createdAt,
      proverAddress: proof.proverAddress
    }

    const blob = new Blob([JSON.stringify(proofData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `zk-proof-${proof.proofType.toLowerCase()}-${proof.id.slice(0, 8)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleShareProof = async () => {
    if (!selectedProof || !doctorAddress) return

    try {
      await onShareProof(selectedProof, doctorAddress)
      console.log('🔄 ZK Proof shared with:', doctorAddress)
      alert(`✅ ZK Proof shared with ${doctorAddress}\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for transaction details.`)
      setShowShareModal(false)
      setSelectedProof(null)
      setDoctorAddress('')
    } catch (error) {
      console.error('Failed to share proof:', error)
      alert('❌ Failed to share proof. Please try again.')
    }
  }

  const getProofStatus = (proof: ZKProof) => {
    if (new Date(proof.expiresAt) < new Date()) {
      return <Badge variant="error">Expired</Badge>
    }
    if (proof.isVerified) {
      return <Badge variant="success">Verified</Badge>
    }
    return <Badge variant="warning">Pending</Badge>
  }

  return (
    <div className="space-y-6">
      {/* Proof Generator */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-cyan-600 flex items-center">
            🔐 ZK Proof Generator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">Select Proof Type</label>
            <Select
              value={selectedProofType}
              onValueChange={(value) => setSelectedProofType(value as ProofType)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select proof type" />
              </SelectTrigger>
              <SelectContent>
                {proofTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-4">
            <h3 className="font-medium text-cyan-900 mb-2">
              {proofTypes.find(t => t.value === selectedProofType)?.label}
            </h3>
            <p className="text-sm text-cyan-800">
              {proofTypes.find(t => t.value === selectedProofType)?.description}
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h3 className="font-medium text-gray-900 mb-2">How ZK Proofs Work</h3>
            <div className="space-y-1 text-sm text-gray-700">
              <p>• Zero-Knowledge proofs allow you to prove facts without revealing the underlying data</p>
              <p>• Proofs are cryptographically verifiable and tamper-proof</p>
              <p>• Only public signals are revealed, private medical data remains encrypted</p>
              <p>• Proofs have expiration dates for security and freshness</p>
            </div>
          </div>

          <Button
            onClick={handleGenerateProof}
            disabled={isGenerating}
            className="w-full bg-cyan-600 hover:bg-cyan-700"
          >
            {isGenerating ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Generating Proof...
              </span>
            ) : (
              'Generate ZK Proof'
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Proofs */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl text-cyan-600 flex items-center">
            📜 My ZK Proofs ({proofs.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {proofs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No ZK proofs generated yet
            </div>
          ) : (
            <div className="space-y-4">
              {proofs.map(proof => (
                <div
                  key={proof.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium">{proof.proofType.replace('_', ' ')}</h3>
                        {getProofStatus(proof)}
                      </div>
                      <p className="text-sm text-gray-600">
                        Generated: {new Date(proof.createdAt).toLocaleString()}
                      </p>
                      <p className="text-sm text-gray-600">
                        Expires: {new Date(proof.expiresAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadProof(proof)}
                      >
                        📥 Download
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedProof(proof)
                          setShowShareModal(true)
                        }}
                      >
                        📤 Share
                      </Button>
                    </div>
                  </div>

                  <div className="text-xs text-gray-500 space-y-1">
                    <p>Proof ID: {proof.id}</p>
                    <p>Public Signals: {proof.publicSignals.length} parameters</p>
                    {proof.verifierAddress && (
                      <p>Verified by: {proof.verifierAddress.slice(0, 8)}...{proof.verifierAddress.slice(-6)}</p>
                    )}
                  </div>

                  {proof.publicSignals.length > 0 && (
                    <div className="mt-3 p-2 bg-gray-100 rounded text-xs">
                      <div className="font-medium mb-1">Public Signals:</div>
                      <div className="text-gray-600">
                        {proof.publicSignals.slice(0, 3).map((signal, idx) => (
                          <div key={idx}>Signal {idx + 1}: {signal}</div>
                        ))}
                        {proof.publicSignals.length > 3 && (
                          <div>... and {proof.publicSignals.length - 3} more</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Share Proof Modal */}
      {showShareModal && selectedProof && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex justify-between items-center">
                Share ZK Proof
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowShareModal(false)}
                >
                  ✕
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Proof Type</label>
                <p className="text-sm bg-gray-100 p-2 rounded">{selectedProof.proofType}</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Doctor Wallet Address *</label>
                <input
                  type="text"
                  value={doctorAddress}
                  onChange={(e) => setDoctorAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full p-2 border border-gray-300 rounded-md font-mono text-sm"
                />
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-blue-800 text-sm">
                  📤 This will share your ZK proof with the specified doctor, 
                  allowing them to verify your claims without accessing your raw medical data.
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowShareModal(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleShareProof}
                  disabled={!doctorAddress}
                  className="flex-1 bg-cyan-600 hover:bg-cyan-700"
                >
                  Share Proof
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}