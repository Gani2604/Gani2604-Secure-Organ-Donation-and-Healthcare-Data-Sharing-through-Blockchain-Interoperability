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
  onSubmit: (data: OrganRequestFormType & { patientName: string; age: number; bloodType: string; contactPhone: string }) => void
}

const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export function OrganRequestForm({ onSubmit }: OrganRequestFormProps) {
  const { address } = useWallet()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string>('')
  const [formData, setFormData] = useState({
    patientName: '',
    organType: OrganType.KIDNEY,
    urgencyLevel: 1,
    medicalNotes: '',
    medicalReport: null as File | null,
    age: '',
    bloodType: '',
    contactPhone: ''
  })

  const handleInputChange = (field: string, value: any) => {
    if (error) setError('')
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setFormData(prev => ({ ...prev, medicalReport: file }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!address) return
    
    // Validation
    if (!formData.patientName || !formData.age || !formData.bloodType || !formData.contactPhone) {
      setError('Please fill in all required fields: Name, Age, Blood Type, and Contact Phone')
      return
    }
    
    setIsSubmitting(true)
    try {
      setError('')
      await onSubmit({
        patientName: formData.patientName,
        organType: formData.organType,
        urgencyLevel: formData.urgencyLevel,
        medicalNotes: formData.medicalNotes,
        medicalReport: formData.medicalReport,
        age: parseInt(formData.age),
        bloodType: formData.bloodType,
        contactPhone: formData.contactPhone
      })
      console.log('🔄 Organ request submitted:', formData)
      
      // Reset form
      setFormData({
        patientName: '',
        organType: OrganType.KIDNEY,
        urgencyLevel: 1,
        medicalNotes: '',
        medicalReport: null,
        age: '',
        bloodType: '',
        contactPhone: ''
      })
    } catch (error) {
      console.error('Failed to submit organ request:', error)
      setError('Failed to submit organ request. Please try again.')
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
        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">Full Name *</label>
            <Input
              type="text"
              value={formData.patientName}
              onChange={(e) => handleInputChange('patientName', e.target.value)}
              placeholder="Enter your full name"
              required
            />
          </div>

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
              <label className="block text-sm font-medium mb-2">Blood Type *</label>
              <Select
                value={formData.bloodType}
                onValueChange={(value) => handleInputChange('bloodType', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select blood type" />
                </SelectTrigger>
                <SelectContent>
                  {bloodTypes.map(type => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Age *</label>
              <Input
                type="number"
                value={formData.age}
                onChange={(e) => handleInputChange('age', e.target.value)}
                placeholder="Enter your age"
                min="1"
                max="120"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Contact Phone *</label>
              <Input
                type="tel"
                value={formData.contactPhone}
                onChange={(e) => handleInputChange('contactPhone', e.target.value)}
                placeholder="+91 98765 43210"
                required
              />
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