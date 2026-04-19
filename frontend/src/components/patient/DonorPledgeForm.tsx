import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { useWallet } from '@/hooks/useWallet'
import { BloodType, OrganType, DonorRegistrationForm } from '@/types'

const bloodTypes = Object.values(BloodType)
const organTypes = Object.values(OrganType)

export function DonorPledgeForm({ onSubmit }: { onSubmit: (data: DonorRegistrationForm) => void }) {
  const { address } = useWallet()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string>('')
  const [formData, setFormData] = useState<DonorRegistrationForm>({
    name: '',
    age: 0,
    bloodType: BloodType.O_POS,
    organs: [],
    medicalHistory: null,
    emergencyContact: {
      name: '',
      phone: '',
      relation: ''
    }
  })

  const handleInputChange = (field: string, value: any) => {
    if (error) setError('')
    if (field.includes('.')) {
      const [parent, child] = field.split('.')
      if (parent === 'emergencyContact') {
        setFormData(prev => ({
          ...prev,
          emergencyContact: {
            ...prev.emergencyContact,
            [child]: value
          }
        }))
      }
    } else {
      setFormData(prev => ({ ...prev, [field]: value }))
    }
  }

  const handleOrganToggle = (organ: OrganType) => {
    if (error) setError('')
    setFormData(prev => ({
      ...prev,
      organs: prev.organs.includes(organ)
        ? prev.organs.filter(o => o !== organ)
        : [...prev.organs, organ]
    }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setFormData(prev => ({ ...prev, medicalHistory: file }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!address) {
      setError('Wallet not connected')
      return
    }
    if (formData.organs.length === 0) {
      setError('Please select at least one organ to pledge')
      return
    }
    
    setIsSubmitting(true)
    try {
      setError('')
      console.log('📊 Donor Registration Details Being Sent:')
      console.log('========================================')
      console.log('👤 Name:', formData.name)
      console.log('🎂 Age:', formData.age)
      console.log('🩸 Blood Type:', formData.bloodType)
      console.log('🫀 Organs:', formData.organs.join(', '))
      console.log('👨‍👩‍👦 Emergency Contact:', formData.emergencyContact)
      console.log('💼 Wallet Address:', address)
      console.log('========================================')
      
      await onSubmit(formData)
      console.log('🔄 Donor pledge form submitted:', formData)
    } catch (error) {
      console.error('Failed to submit donor pledge:', error)
      setError('Failed to submit donor pledge. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-blue-600 flex items-center">
          🫀 Donor Pledge Registration
        </CardTitle>
      </CardHeader>
      <CardContent>
        {error ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Full Name *</label>
              <Input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                required
                placeholder="Enter your full name"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Age *</label>
              <Input
                type="number"
                value={formData.age}
                onChange={(e) => {
                  const val = e.target.value;
                  handleInputChange('age', val === '' ? 0 : parseInt(val));
                }}
                required
                min="18"
                max="80"
                placeholder="Enter your age"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Blood Type *</label>
            <Select
              value={formData.bloodType}
              onValueChange={(value) => handleInputChange('bloodType', value as BloodType)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select blood type" />
              </SelectTrigger>
              <SelectContent>
                {bloodTypes.map(type => (
                  <SelectItem key={type} value={type}>
                    {type.replace('_', ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Organs to Pledge *</label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {organTypes.map(organ => (
                <label key={organ} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.organs.includes(organ)}
                    onChange={() => handleOrganToggle(organ)}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span className="text-sm">{organ.replace('_', ' ')}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Medical History Document</label>
            <input
              type="file"
              onChange={handleFileChange}
              accept=".pdf,.jpg,.jpeg,.png"
              className="w-full p-2 border border-gray-300 rounded-md"
            />
            <p className="text-xs text-gray-500 mt-1">Upload PDF or image file (optional)</p>
          </div>

          <div className="border-t pt-4">
            <h3 className="text-lg font-medium mb-4">Emergency Contact</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Contact Name *</label>
                <Input
                  type="text"
                  value={formData.emergencyContact.name}
                  onChange={(e) => handleInputChange('emergencyContact.name', e.target.value)}
                  required
                  placeholder="Emergency contact name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Phone Number *</label>
                <Input
                  type="tel"
                  value={formData.emergencyContact.phone}
                  onChange={(e) => handleInputChange('emergencyContact.phone', e.target.value)}
                  required
                  placeholder="Phone number"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Relationship *</label>
                <Input
                  type="text"
                  value={formData.emergencyContact.relation}
                  onChange={(e) => handleInputChange('emergencyContact.relation', e.target.value)}
                  required
                  placeholder="Relationship"
                />
              </div>
            </div>
          </div>

          <Button 
            type="submit" 
            disabled={isSubmitting || formData.organs.length === 0 || !formData.name}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {isSubmitting ? 'Submitting to Blockchain...' : 'Submit Donor Pledge'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}