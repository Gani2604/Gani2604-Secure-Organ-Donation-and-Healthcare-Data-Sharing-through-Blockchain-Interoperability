import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function PatientDonorPage() {
  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <CardTitle>Donor Registration</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Register as an organ donor here.</p>
          {/* Donor registration form would go here */}
        </CardContent>
      </Card>
    </div>
  )
}