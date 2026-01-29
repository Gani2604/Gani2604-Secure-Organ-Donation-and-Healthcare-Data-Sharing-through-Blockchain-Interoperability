import React, { useState, useEffect } from 'react';
import { Users, Filter } from 'lucide-react';

interface Donor {
  donorId: string;
  bloodType: string;
  organs: string[];
  ageRange: string;
  registrationDate: string;
  status: 'active' | 'matched' | 'revoked';
}

const DoctorDonorsList: React.FC = () => {
  const [bloodTypeFilter, setBloodTypeFilter] = useState('all');
  const [organFilter, setOrganFilter] = useState('all');
  const [donors, setDonors] = useState<Donor[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchDonors();
  }, [bloodTypeFilter, organFilter]);

  const fetchDonors = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/donors/verified?bloodType=${bloodTypeFilter}&organType=${organFilter}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setDonors(result.data.donors || []);
        }
      }
    } catch (error) {
      console.error('Error fetching donors:', error);
      setDonors([]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Users className="w-6 h-6 text-blue-600" />
          Verified Organ Donors
        </h2>

        {/* Filters */}
        <div className="flex gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Blood Type</label>
            <select
              value={bloodTypeFilter}
              onChange={(e) => setBloodTypeFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="O_NEG">O-</option>
              <option value="O_POS">O+</option>
              <option value="A_NEG">A-</option>
              <option value="A_POS">A+</option>
              <option value="B_NEG">B-</option>
              <option value="B_POS">B+</option>
              <option value="AB_NEG">AB-</option>
              <option value="AB_POS">AB+</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Organ Type</label>
            <select
              value={organFilter}
              onChange={(e) => setOrganFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="HEART">Heart</option>
              <option value="LIVER">Liver</option>
              <option value="KIDNEY">Kidney</option>
              <option value="LUNGS">Lungs</option>
              <option value="PANCREAS">Pancreas</option>
            </select>
          </div>
        </div>

        {/* Donors Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Donor ID</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Blood Type</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Organs</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Age Range</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Registration Date</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {donors.map((donor) => (
                <tr key={donor.donorId} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm font-mono text-gray-900">{donor.donorId}</td>
                  <td className="py-3 px-4 text-sm text-gray-900">{donor.bloodType.replace('_', ' ')}</td>
                  <td className="py-3 px-4 text-sm text-gray-900">{donor.organs.join(', ')}</td>
                  <td className="py-3 px-4 text-sm text-gray-900">{donor.ageRange}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    {new Date(donor.registrationDate).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      donor.status === 'active' ? 'bg-green-100 text-green-800' :
                      donor.status === 'matched' ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {donor.status.charAt(0).toUpperCase() + donor.status.slice(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DoctorDonorsList;
