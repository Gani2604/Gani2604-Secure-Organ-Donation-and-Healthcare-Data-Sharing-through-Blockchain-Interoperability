import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useWallet } from '@/hooks/useWallet'
import { OrganType, OrganRequestForm as OrganRequestFormType } from '@/types'

const organTypes = Object.values(OrganType)

interface OrganRequestFormProps {
  userBloodType?: string
  onSubmit: (data: OrganRequestFormType) => void
}

export function OrganRequestForm({ userBloodType, onSubmit }: OrganRequestFormProps) {
  const { address } = useWallet()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState<OrganRequestFormType>({
    organType: OrganType.KIDNEY,
    urgencyLevel: 1,
    medicalNotes: '',
    medicalReport: null
  })

  const handleInputChange = (field: keyof OrganRequestFormType, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setFormData(prev => ({ ...prev, medicalReport: file }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!address) return
    
    setIsSubmitting(true)
    try {
      await onSubmit(formData)
      console.log('🔄 Organ request submitted:', formData)
      alert(`✅ Organ request submitted for ${address}\n🔗 This creates a Ganache transaction!\n📊 Check Ganache for transaction details.`)
      
      // Reset form
      setFormData({
        organType: OrganType.KIDNEY,
        urgencyLevel: 1,
        medicalNotes: '',
        medicalReport: null
      })
    } catch (error) {
      console.error('Failed to submit organ request:', error)
      alert('❌ Failed to submit organ request. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const getUrgencyLabel = (level: number) => {
    const labels = {
      1: 'Low - Stable condition',
      2: 'Medium - Progressive condition', 
      3: 'High - Deteriorating condition',
      4: 'Critical - Life threatening',
      5: 'Emergency - Immediate attention required'
    }
    return labels[level as keyof typeof labels] || 'Unknown'
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-green-600 flex items-center">
          🩺 Request Organ Donation
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Organ Type *</label>
              <Select
                value={formData.organType}
                onValueChange={(value) => handleInputChange('organType', value as OrganType)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select organ type" />
                </SelectTrigger>
                <SelectContent>
                  {organTypes.map(type => (
                    <SelectItem key={type} value={type}>
                      {type.replace('_', ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Blood Type</label>
              <Input
                type="text"
                value={userBloodType || 'Not specified'}
                disabled
                className="bg-gray-100"
              />
              <p className="text-xs text-gray-500 mt-1">Auto-filled from your profile</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Urgency Level: {formData.urgencyLevel} - {getUrgencyLabel(formData.urgencyLevel)}
            </label>
            <input
              type="range"
              min="1"
              max="5"
              value={formData.urgencyLevel}
              onChange={(e) => handleInputChange('urgencyLevel', parseInt(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>Low</span>
              <span>Medium</span>
              <span>High</span>
              <span>Critical</span>
              <span>Emergency</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Medical Notes *</label>
            <Textarea
              value={formData.medicalNotes}
              onChange={(e) => handleInputChange('medicalNotes', e.target.value)}
              required
              placeholder="Describe your medical condition, reason for organ request, and any relevant details..."
              className="min-h-[100px]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Medical Report</label>
            <input
              type="file"
              onChange={handleFileChange}
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              className="w-full p-2 border border-gray-300 rounded-md"
            />
            <p className="text-xs text-gray-500 mt-1">
              Upload supporting medical documentation (PDF, images, or documents)
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-medium text-blue-900 mb-2">Request Information</h3>
            <div className="space-y-1 text-sm text-blue-800">
              <p>• Your request will be reviewed by medical professionals</p>
              <p>• Compatible donors will be matched based on blood type and medical criteria</p>
              <p>• You will be notified when a potential match is found</p>
              <p>• Higher urgency requests receive priority in the matching process</p>
            </div>
          </div>

          <Button 
            type="submit" 
            disabled={isSubmitting || !formData.medicalNotes.trim()}
            className="w-full bg-green-600 hover:bg-green-700"
          >
            {isSubmitting ? 'Submitting to Blockchain...' : 'Submit Organ Request'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}