import { useState } from 'react'
import { HospitalInteroperability } from '@/components/admin/HospitalInteroperability'
import { InterHospitalRequestsZKP } from '@/components/admin/InterHospitalRequestsZKP'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BookOpen, ChevronDown, ChevronUp, Shield, Lock, CheckCircle } from 'lucide-react'

export default function AdminHospitals() {
  const [activeTab, setActiveTab] = useState('requests')
  const [showLearnMore, setShowLearnMore] = useState(false)

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="requests">🔄 Inter-Hospital Requests (ZKP)</TabsTrigger>
          <TabsTrigger value="management">🏥 Hospital Management</TabsTrigger>
        </TabsList>

        <TabsContent value="requests">
          <InterHospitalRequestsZKP />
        </TabsContent>

        <TabsContent value="management">
          <HospitalInteroperability />
        </TabsContent>
      </Tabs>

      {/* Learn More Section */}
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-lg overflow-hidden mt-8">
        <button
          onClick={() => setShowLearnMore(!showLearnMore)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-amber-100 transition-colors"
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-amber-600" />
            <h3 className="text-lg font-bold text-amber-900">Learn More</h3>
          </div>
          {showLearnMore ? (
            <ChevronUp className="w-6 h-6 text-amber-600" />
          ) : (
            <ChevronDown className="w-6 h-6 text-amber-600" />
          )}
        </button>

        {showLearnMore && (
          <div className="px-6 py-5 bg-white border-t border-amber-200 space-y-5">
            <div className="prose max-w-none">
              <h4 className="text-lg font-bold text-gray-900 mb-3">🏥 Overview: Secure Cross-Hospital Organ Donation</h4>
              <p className="text-sm text-gray-700 leading-relaxed">
                This system enables secure organ donation coordination between Hospital A (donor) and Hospital B (recipient) 
                using <strong>Zero-Knowledge Proofs</strong> and blockchain-based interoperability, ensuring donor privacy 
                while maintaining trust and transparency—all without requiring smart contracts.
              </p>
            </div>

            {/* Step-by-Step Process */}
            <div className="space-y-4">
              <h4 className="text-md font-bold text-gray-900 flex items-center gap-2">
                <Shield className="w-5 h-5 text-orange-600" />
                Step-by-Step: How Inter-Hospital ZKP Works
              </h4>

              {/* Step 1 */}
              <div className="flex gap-4 bg-blue-50 rounded-lg p-4 border border-blue-200">
                <div className="flex-shrink-0 w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  1
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Donor Data Storage at Hospital A</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    Hospital A securely stores donor medical information:
                  </p>
                  <div className="space-y-2 text-sm">
                    <div className="bg-white rounded p-2 border border-blue-300">
                      <p className="font-semibold text-blue-900">🔒 Encrypted & Private:</p>
                      <ul className="list-disc list-inside text-xs text-gray-700 ml-2">
                        <li>Donor identity (name, address, contact)</li>
                        <li>Medical history and test reports</li>
                        <li>Organ function status and blood work results</li>
                        <li>Infection test results and clearance documents</li>
                      </ul>
                    </div>
                    <div className="bg-white rounded p-2 border border-blue-300">
                      <p className="font-semibold text-blue-900">🔓 Metadata Only (Public):</p>
                      <ul className="list-disc list-inside text-xs text-gray-700 ml-2">
                        <li>Organ type available (e.g., Kidney, Liver)</li>
                        <li>Blood group compatibility flag (compatible: YES/NO)</li>
                        <li>General eligibility score (e.g., 85/100)</li>
                        <li>Donor availability timestamp</li>
                      </ul>
                    </div>
                  </div>
                  <p className="text-xs text-blue-800 mt-2 italic">
                    ⚠️ Raw medical data NEVER leaves Hospital A's secure database
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex gap-4 bg-purple-50 rounded-lg p-4 border border-purple-200">
                <div className="flex-shrink-0 w-10 h-10 bg-purple-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  2
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Zero-Knowledge Proof Generation (Hospital A)</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    Hospital A generates a cryptographic proof of donor eligibility:
                  </p>
                  <div className="bg-white rounded p-3 border border-purple-300 font-mono text-xs mb-2">
                    <div className="text-purple-700 font-semibold mb-2">// Eligibility Logic (Rule-Based)</div>
                    <div className="space-y-1 text-gray-800">
                      <div><span className="text-purple-600">IF</span> medical_score ≥ <span className="text-blue-600">70</span></div>
                      <div><span className="text-purple-600">AND</span> organ_function_status == <span className="text-blue-600">NORMAL</span></div>
                      <div><span className="text-purple-600">AND</span> blood_group_compatible == <span className="text-blue-600">TRUE</span></div>
                      <div><span className="text-purple-600">AND</span> infection_tests == <span className="text-blue-600">NEGATIVE</span></div>
                      <div><span className="text-purple-600">AND</span> legal_consent == <span className="text-blue-600">APPROVED</span></div>
                      <div className="mt-2"><span className="text-orange-600">THEN</span> donor_is_eligible = <span className="text-green-600 font-bold">TRUE</span></div>
                      <div><span className="text-orange-600">ELSE</span> donor_is_eligible = <span className="text-red-600 font-bold">FALSE</span></div>
                    </div>
                  </div>
                  <ol className="text-sm text-gray-700 space-y-1 list-decimal list-inside">
                    <li><strong>Evaluate Criteria:</strong> Check if donor meets all eligibility requirements</li>
                    <li><strong>Generate Commitment:</strong> Create hash of eligibility result: <code className="bg-gray-100 px-1">C = Hash(eligible=TRUE + secret)</code></li>
                    <li><strong>Create ZK Proof:</strong> Prove evaluation was done correctly without revealing actual test values</li>
                    <li><strong>Publish Metadata:</strong> Share proof + commitment on blockchain (no sensitive data)</li>
                  </ol>
                  <div className="bg-amber-50 border border-amber-300 rounded p-2 mt-2">
                    <p className="text-xs text-amber-900">
                      <Lock className="w-4 h-4 inline mr-1" />
                      <strong>Privacy:</strong> The proof shows ONLY that final evaluation is TRUE/FALSE. 
                      Actual medical_score, test results, and donor identity remain hidden.
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex gap-4 bg-green-50 rounded-lg p-4 border border-green-200">
                <div className="flex-shrink-0 w-10 h-10 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  3
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Hospital B Reviews Metadata & Sends Request</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    Hospital B (recipient hospital) searches for compatible donors:
                  </p>
                  <ul className="text-sm text-gray-700 space-y-2 list-disc list-inside">
                    <li><strong>Browse Donor Pool:</strong> Views blockchain for available donor proofs (only metadata visible)</li>
                    <li><strong>Check Compatibility:</strong> Filters by blood group, organ type, eligibility flag</li>
                    <li><strong>Manual Request:</strong> Doctor at Hospital B initiates formal request to Hospital A</li>
                    <li><strong>Request Contains:</strong> Recipient details, urgency level, medical justification</li>
                  </ul>
                  <div className="bg-white border border-green-300 rounded p-2 mt-2">
                    <p className="text-xs text-green-900">
                      📤 <strong>Request Packet:</strong> Hospital B sends signed request via secure FHIR/HL7 message 
                      to Hospital A asking for donor allocation
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 4 */}
              <div className="flex gap-4 bg-indigo-50 rounded-lg p-4 border border-indigo-200">
                <div className="flex-shrink-0 w-10 h-10 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  4
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Hospital A Verifies Request & Responds</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    Hospital A reviews the request from Hospital B:
                  </p>
                  <ol className="text-sm text-gray-700 space-y-2 list-decimal list-inside">
                    <li><strong>Authenticate Request:</strong> Verify Hospital B's digital signature</li>
                    <li><strong>Check Eligibility:</strong> Confirm recipient meets transplant criteria</li>
                    <li><strong>Medical Review:</strong> Doctor at Hospital A reviews recipient case</li>
                    <li><strong>Approval Decision:</strong> If approved, Hospital A generates consent token</li>
                    <li><strong>Send Confirmation:</strong> Blockchain transaction confirms approval (with request_id)</li>
                  </ol>
                  <div className="bg-green-50 border border-green-300 rounded p-3 mt-2">
                    <p className="text-sm text-green-900 font-semibold">✅ Approval Response</p>
                    <p className="text-xs text-green-800 mt-1">
                      Hospital A sends: <code className="bg-white px-1">approval_token</code>, <code className="bg-white px-1">consent_hash</code>, <code className="bg-white px-1">validity_period</code>
                      <br />
                      Still NO sensitive donor data disclosed at this stage
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 5 */}
              <div className="flex gap-4 bg-teal-50 rounded-lg p-4 border border-teal-200">
                <div className="flex-shrink-0 w-10 h-10 bg-teal-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  5
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Consent-Based Limited Data Sharing</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    After approval, controlled data sharing begins:
                  </p>
                  <div className="space-y-2">
                    <div className="bg-white rounded p-2 border border-teal-300">
                      <p className="font-semibold text-teal-900 text-sm">Shared with Hospital B (Encrypted):</p>
                      <ul className="list-disc list-inside text-xs text-gray-700 ml-2">
                        <li>Donor blood group and tissue type</li>
                        <li>Organ-specific medical compatibility data</li>
                        <li>Recent test results relevant to transplant</li>
                        <li>Logistics information (availability, transport)</li>
                      </ul>
                    </div>
                    <div className="bg-white rounded p-2 border border-teal-300">
                      <p className="font-semibold text-teal-900 text-sm">Still NOT Shared:</p>
                      <ul className="list-disc list-inside text-xs text-gray-700 ml-2">
                        <li>Donor identity and personal contact information</li>
                        <li>Full medical history or unrelated health records</li>
                        <li>Genetic data or family medical history</li>
                      </ul>
                    </div>
                  </div>
                  <p className="text-xs text-teal-800 mt-2 italic">
                    🔐 Data is encrypted end-to-end using Hospital B's public key, ensuring only authorized personnel can decrypt
                  </p>
                </div>
              </div>

              {/* Step 6 */}
              <div className="flex gap-4 bg-pink-50 rounded-lg p-4 border border-pink-200">
                <div className="flex-shrink-0 w-10 h-10 bg-pink-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  6
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Blockchain Usage: Immutability & Trust</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    Blockchain provides transparency without revealing sensitive data:
                  </p>
                  <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                    <li><strong>Proof Registry:</strong> ZK proof commitments stored on-chain (tamper-proof)</li>
                    <li><strong>Request Tracking:</strong> All requests and approvals logged with timestamps</li>
                    <li><strong>Audit Trail:</strong> Complete history of organ allocation decisions (for regulatory compliance)</li>
                    <li><strong>Consent Records:</strong> Digital signatures ensure legal compliance</li>
                    <li><strong>No Smart Contracts:</strong> Uses blockchain as append-only ledger, not for automated execution</li>
                  </ul>
                  <div className="bg-blue-50 border border-blue-300 rounded p-2 mt-2">
                    <p className="text-xs text-blue-900">
                      📋 <strong>Blockchain Stores:</strong> Proof hashes, request IDs, approval tokens, timestamps
                      <br />
                      <strong>Blockchain Does NOT Store:</strong> Medical data, donor identity, sensitive records
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 7 */}
              <div className="flex gap-4 bg-orange-50 rounded-lg p-4 border border-orange-200">
                <div className="flex-shrink-0 w-10 h-10 bg-orange-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                  7
                </div>
                <div className="flex-1">
                  <h5 className="font-bold text-gray-900 mb-2">Interoperability: FHIR/HL7 Standards</h5>
                  <p className="text-sm text-gray-700 mb-2">
                    Cross-hospital communication uses healthcare industry standards:
                  </p>
                  <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                    <li><strong>FHIR Resources:</strong> Medical data packaged as standardized FHIR resources (Patient, Observation, Procedure)</li>
                    <li><strong>HL7 Messaging:</strong> Request/response messages follow HL7 v2.x or v3 protocols</li>
                    <li><strong>Secure Transport:</strong> HTTPS/TLS for API communication between hospitals</li>
                    <li><strong>Authentication:</strong> OAuth 2.0 or SAML for hospital-to-hospital authentication</li>
                    <li><strong>Format Agnostic:</strong> Works with different EHR systems (Epic, Cerner, etc.)</li>
                  </ul>
                  <div className="bg-green-50 border border-green-300 rounded p-2 mt-2">
                    <p className="text-xs text-green-900">
                      🌐 <strong>Real-World Example:</strong>
                      <br />
                      Hospital A uses Epic EHR → Exports donor data as FHIR Bundle
                      <br />
                      Hospital B uses Cerner EHR → Imports FHIR Bundle seamlessly
                      <br />
                      Both systems verify ZK proof independently using shared blockchain
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Key Advantages */}
            <div className="bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg p-4 border border-blue-300">
              <h4 className="text-md font-bold text-blue-900 mb-3 flex items-center gap-2">
                <CheckCircle className="w-5 h-5" />
                Why This Approach Works
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="font-semibold text-blue-900">🔒 Privacy-First</p>
                  <p className="text-xs text-gray-700">Donor identity protected until final approval stage</p>
                </div>
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="font-semibold text-blue-900">✅ Zero-Trust Model</p>
                  <p className="text-xs text-gray-700">Hospitals don't need to trust each other's claims—ZKP provides mathematical proof</p>
                </div>
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="font-semibold text-blue-900">🌐 Standards-Based</p>
                  <p className="text-xs text-gray-700">Uses FHIR/HL7—works with existing hospital systems</p>
                </div>
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="font-semibold text-blue-900">📋 Transparent</p>
                  <p className="text-xs text-gray-700">Blockchain audit trail for regulatory compliance</p>
                </div>
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="font-semibold text-blue-900">⚖️ Consent-Driven</p>
                  <p className="text-xs text-gray-700">Data sharing only after explicit approval and legal consent</p>
                </div>
                <div className="bg-white rounded p-3 border border-blue-200">
                  <p className="font-semibold text-blue-900">🚀 Efficient</p>
                  <p className="text-xs text-gray-700">Automated proof verification reduces manual coordination overhead</p>
                </div>
              </div>
            </div>

            {/* Comparison Table */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-300">
              <h4 className="text-sm font-bold text-gray-900 mb-3">📊 Traditional vs ZKP-Based Approach</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="text-left p-2 border border-gray-300">Aspect</th>
                      <th className="text-left p-2 border border-gray-300">Traditional Method</th>
                      <th className="text-left p-2 border border-gray-300">ZKP-Based Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="p-2 border border-gray-300 font-semibold">Data Sharing</td>
                      <td className="p-2 border border-gray-300">Full medical records transferred</td>
                      <td className="p-2 border border-gray-300 text-green-700">Only proof + metadata shared</td>
                    </tr>
                    <tr className="bg-gray-100">
                      <td className="p-2 border border-gray-300 font-semibold">Privacy</td>
                      <td className="p-2 border border-gray-300">Donor identity exposed early</td>
                      <td className="p-2 border border-gray-300 text-green-700">Identity hidden until approval</td>
                    </tr>
                    <tr>
                      <td className="p-2 border border-gray-300 font-semibold">Trust Model</td>
                      <td className="p-2 border border-gray-300">Must trust source hospital</td>
                      <td className="p-2 border border-gray-300 text-green-700">Cryptographic proof, no trust needed</td>
                    </tr>
                    <tr className="bg-gray-100">
                      <td className="p-2 border border-gray-300 font-semibold">Verification Time</td>
                      <td className="p-2 border border-gray-300">Manual review (hours/days)</td>
                      <td className="p-2 border border-gray-300 text-green-700">Instant cryptographic verification</td>
                    </tr>
                    <tr>
                      <td className="p-2 border border-gray-300 font-semibold">Audit Trail</td>
                      <td className="p-2 border border-gray-300">Paper/email logs (mutable)</td>
                      <td className="p-2 border border-gray-300 text-green-700">Blockchain records (immutable)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
