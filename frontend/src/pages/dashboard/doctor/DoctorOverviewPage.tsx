import React, { useState, useEffect } from 'react';
import { 
  Users, FileText, Shield, Activity, Search, Upload,
  CheckCircle, Clock, Building2, AlertCircle
} from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { useAuthStore } from '@/store/authStore';
import { useSearchParams } from 'react-router-dom';

// Import sub-components
import DoctorPatientSearch from './DoctorPatientSearch';
import DoctorEHRViewer from './DoctorEHRViewer';
import DoctorEHRUpload from './DoctorEHRUpload';
import DoctorZKPVerifier from './DoctorZKPVerifier';
import DoctorDonorsList from './DoctorDonorsList';
import DoctorOrganMatching from './DoctorOrganMatching';
import DoctorAllocationHistory from './DoctorAllocationHistory';
import DoctorPatientNotes from './DoctorPatientNotes';
import DoctorFHIRViewer from './DoctorFHIRViewer';

interface DashboardStats {
  totalPatients: number;
  ehrRecordsUploaded: number;
  zkProofsVerified: number;
  organMatchesSuggested: number;
  recentActivity: Activity[];
}

interface Activity {
  id: string;
  type: 'ehr_upload' | 'consent_granted' | 'zkp_verified' | 'match_suggested';
  description: string;
  timestamp: Date;
  patientId?: string;
}

const DoctorOverviewPage: React.FC = () => {
  const { address } = useWallet();
  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Read tab from URL query parameter
  const tabFromUrl = searchParams.get('tab') as 'overview' | 'search' | 'ehr-viewer' | 'ehr-upload' | 'zkp-verify' | 'donors' | 'allocation-history' | 'patient-notes' | 'fhir-viewer' | 'notifications' | 'settings' | null;
  const patientFromUrl = searchParams.get('patient');
  const [activeTab, setActiveTab] = useState<'overview' | 'search' | 'ehr-viewer' | 'ehr-upload' | 'zkp-verify' | 'donors' | 'allocation-history' | 'patient-notes' | 'fhir-viewer' | 'notifications' | 'settings'>(tabFromUrl || 'overview');
  
  const [stats, setStats] = useState<DashboardStats>({
    totalPatients: 0,
    ehrRecordsUploaded: 0,
    zkProofsVerified: 0,
    organMatchesSuggested: 0,
    recentActivity: []
  });
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState<string | null>(null);
  
  // Settings state
  const [doctorName, setDoctorName] = useState<string>('');
  const [hospital, setHospital] = useState<string>('');
  const [specialization, setSpecialization] = useState<string>('Transplant Surgery');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Update active tab when URL changes
  useEffect(() => {
    if (tabFromUrl) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  // If user opens View EHR directly with a patient in URL, restore it.
  useEffect(() => {
    if (tabFromUrl === 'ehr-viewer' && patientFromUrl) {
      setSelectedPatient(patientFromUrl);
    }
  }, [tabFromUrl, patientFromUrl]);

  // If URL switches to ehr-viewer without a patient, clear stale selection.
  useEffect(() => {
    if (tabFromUrl === 'ehr-viewer' && !patientFromUrl) {
      setSelectedPatient(null);
    }
  }, [tabFromUrl, patientFromUrl]);

  const navigateTab = (tab: string, patient?: string) => {
    setActiveTab(tab as any);
    if (tab === 'ehr-viewer' && patient) {
      setSelectedPatient(patient);
      setSearchParams({ tab: 'ehr-viewer', patient });
      return;
    }
    if (tab === 'ehr-viewer') {
      setSelectedPatient(null);
      setSearchParams({ tab: 'ehr-viewer' });
      return;
    }
    if (tab === 'search') {
      setSelectedPatient(null);
    }
    setSearchParams({ tab });
  };

  // Load settings from localStorage
  useEffect(() => {
    const savedName = localStorage.getItem('doctorName');
    const savedHospital = localStorage.getItem('doctorHospital');
    const savedSpecialization = localStorage.getItem('doctorSpecialization');
    const savedEmailNotif = localStorage.getItem('doctorEmailNotifications');
    const savedAutoRefresh = localStorage.getItem('doctorAutoRefresh');

    if (savedName) setDoctorName(savedName);
    else if (user?.name) setDoctorName(user.name);
    else setDoctorName('Dr. Rajesh Kumar');

    if (savedHospital) setHospital(savedHospital);
    else setHospital('Apollo Hospitals');

    if (savedSpecialization) setSpecialization(savedSpecialization);
    if (savedEmailNotif !== null) setEmailNotifications(savedEmailNotif === 'true');
    if (savedAutoRefresh !== null) setAutoRefresh(savedAutoRefresh === 'true');
  }, [user]);

  // Fetch doctor dashboard stats with conditional auto-refresh
  useEffect(() => {
    fetchDashboardStats();
    
    // Only set up polling if autoRefresh is enabled
    if (autoRefresh) {
      const interval = setInterval(fetchDashboardStats, 30000);
      return () => clearInterval(interval);
    }
  }, [address, autoRefresh]);

  const fetchDashboardStats = async () => {
    try {
      // Fetch real-time data from backend
      // Try multiple token storage keys for compatibility
      const token = localStorage.getItem('medlink_auth_token') || localStorage.getItem('token');
      
      if (!token) {
        console.error('[DOCTOR STATS] No token found in localStorage');
        setIsInitialLoading(false);
        return;
      }
      
      console.log('[DOCTOR STATS] Fetching with token:', token.substring(0, 20) + '...');
      
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/dashboard/stats`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('[DOCTOR STATS] Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[DOCTOR STATS] Error response:', errorText);
        throw new Error('Failed to fetch dashboard stats');
      }

      const result = await response.json();
      console.log('[DOCTOR STATS] Result:', result);
      
      if (result.success) {
        setStats({
          totalPatients: result.data.stats.totalPatients || 0,
          ehrRecordsUploaded: result.data.stats.totalEHRRecords || 0,
          zkProofsVerified: result.data.stats.totalZKProofs || 0,
          organMatchesSuggested: result.data.stats.totalMatches || 0,
          recentActivity: result.data.recentActivity.map((activity: any) => ({
            id: activity.timestamp,
            type: activity.type,
            description: activity.description,
            timestamp: new Date(activity.timestamp)
          }))
        });
      }
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setIsInitialLoading(false);
    }
  };

  const handleViewPatientEHR = (patientAddress: string) => {
    navigateTab('ehr-viewer', patientAddress);
  };

  const handleSaveSettings = () => {
    // Save to localStorage
    localStorage.setItem('doctorName', doctorName);
    localStorage.setItem('doctorHospital', hospital);
    localStorage.setItem('doctorSpecialization', specialization);
    localStorage.setItem('doctorEmailNotifications', emailNotifications.toString());
    localStorage.setItem('doctorAutoRefresh', autoRefresh.toString());

    // Show success message
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const getActivityIcon = (type: Activity['type']) => {
    switch (type) {
      case 'ehr_upload':
        return <Upload className="w-5 h-5 text-blue-600" />;
      case 'consent_granted':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'zkp_verified':
        return <Shield className="w-5 h-5 text-purple-600" />;
      case 'match_suggested':
        return <Activity className="w-5 h-5 text-orange-600" />;
    }
  };

  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  if (isInitialLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Activity className="w-8 h-8 text-blue-600" />
              Doctor Dashboard
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Welcome, {doctorName || user?.name || 'Dr. Rajesh Kumar'} • {address?.slice(0, 6)}...{address?.slice(-4)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-gray-700">{hospital || 'Apollo Hospitals'}</p>
              <p className="text-xs text-gray-500">{specialization}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200 px-6">
        <div className="flex gap-6">
          <button
            onClick={() => navigateTab('overview')}
            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'overview'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            <Activity className="w-4 h-4 inline mr-2" />
            Overview
          </button>
          <button
            onClick={() => navigateTab('search')}
            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'search'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            <Search className="w-4 h-4 inline mr-2" />
            Search Patients
          </button>
          <button
            onClick={() => navigateTab('ehr-upload')}
            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'ehr-upload'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            <Upload className="w-4 h-4 inline mr-2" />
            Upload EHR
          </button>
          <button
            onClick={() => navigateTab('zkp-verify')}
            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'zkp-verify'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            <Shield className="w-4 h-4 inline mr-2" />
            Verify ZK Proofs
          </button>
          <button
            onClick={() => navigateTab('donors')}
            className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'donors'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            <Users className="w-4 h-4 inline mr-2" />
            View Donors
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="px-6 py-8">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Total Patients */}
              <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Patients</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stats.totalPatients}</p>
                    <p className="text-xs text-gray-500 mt-1">With consent granted</p>
                  </div>
                  <Users className="w-12 h-12 text-blue-500 opacity-20" />
                </div>
              </div>

              {/* EHR Records */}
              <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">EHR Records Uploaded</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stats.ehrRecordsUploaded}</p>
                    <p className="text-xs text-gray-500 mt-1">Total uploads</p>
                  </div>
                  <FileText className="w-12 h-12 text-green-500 opacity-20" />
                </div>
              </div>

              {/* ZK Proofs */}
              <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-purple-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">ZK Proofs Verified</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stats.zkProofsVerified}</p>
                    <p className="text-xs text-gray-500 mt-1">Eligibility proofs</p>
                  </div>
                  <Shield className="w-12 h-12 text-purple-500 opacity-20" />
                </div>
              </div>

              {/* Organ Matches */}
              <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-orange-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Organ Matches</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stats.organMatchesSuggested}</p>
                    <p className="text-xs text-gray-500 mt-1">Suggested matches</p>
                  </div>
                  <Activity className="w-12 h-12 text-orange-500 opacity-20" />
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-gray-600" />
                Recent Activity
              </h2>
              <div className="space-y-3">
                {stats.recentActivity.length > 0 ? (
                  stats.recentActivity.map((activity) => (
                    <div key={activity.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className="mt-0.5">{getActivityIcon(activity.type)}</div>
                      <div className="flex-1">
                        <p className="text-sm text-gray-900">{activity.description}</p>
                        <p className="text-xs text-gray-500 mt-1">{formatTimeAgo(activity.timestamp)}</p>
                      </div>
                      {activity.patientId && (
                        <button
                          onClick={() => handleViewPatientEHR(activity.patientId!)}
                          className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                        >
                          View
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Activity className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>No recent activity</p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Quick Actions</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  onClick={() => navigateTab('search')}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors text-left"
                >
                  <Search className="w-6 h-6 text-blue-600 mb-2" />
                  <p className="font-medium text-gray-900">Search Patients</p>
                  <p className="text-sm text-gray-500">Find patients by address or name</p>
                </button>
                <button
                  onClick={() => navigateTab('ehr-upload')}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors text-left"
                >
                  <Upload className="w-6 h-6 text-green-600 mb-2" />
                  <p className="font-medium text-gray-900">Upload EHR</p>
                  <p className="text-sm text-gray-500">Add medical records for patient</p>
                </button>
                <button
                  onClick={() => navigateTab('zkp-verify')}
                  className="p-4 border-2 border-gray-200 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition-colors text-left"
                >
                  <Shield className="w-6 h-6 text-purple-600 mb-2" />
                  <p className="font-medium text-gray-900">Verify ZK Proof</p>
                  <p className="text-sm text-gray-500">Verify patient eligibility proofs</p>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'search' && (
          <DoctorPatientSearch onViewEHR={handleViewPatientEHR} />
        )}

        {activeTab === 'ehr-viewer' && selectedPatient && (
          <DoctorEHRViewer patientAddress={selectedPatient} onBack={() => navigateTab('search')} />
        )}

        {activeTab === 'ehr-viewer' && !selectedPatient && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-6 h-6 text-gray-400 mt-0.5" />
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Select a patient to view EHR</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Use search below to pick a patient, then their uploaded records will appear here.
                  </p>
                </div>
              </div>
            </div>

            <DoctorPatientSearch onViewEHR={handleViewPatientEHR} />
          </div>
        )}

        {activeTab === 'ehr-upload' && (
          <DoctorEHRUpload
            onSuccess={(patientAddress) => {
              navigateTab('ehr-viewer', patientAddress);
            }}
          />
        )}

        {activeTab === 'zkp-verify' && (
          <DoctorZKPVerifier />
        )}

        {activeTab === 'donors' && (
          <DoctorDonorsList />
        )}

        {activeTab === 'allocation-history' && (
          <DoctorAllocationHistory />
        )}

        {activeTab === 'patient-notes' && (
          <DoctorPatientNotes />
        )}

        {activeTab === 'fhir-viewer' && (
          <DoctorFHIRViewer />
        )}

        {activeTab === 'notifications' && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Notifications</h2>
            <div className="space-y-4">
              <div className="border-l-4 border-blue-500 bg-blue-50 p-4 rounded">
                <p className="font-semibold text-gray-900">Patient consent granted</p>
                <p className="text-sm text-gray-600 mt-1">Patient 0x742d... granted you access to their medical records</p>
                <p className="text-xs text-gray-500 mt-2">2 hours ago</p>
              </div>
              <div className="border-l-4 border-green-500 bg-green-50 p-4 rounded">
                <p className="font-semibold text-gray-900">ZK Proof verified</p>
                <p className="text-sm text-gray-600 mt-1">Successfully verified eligibility proof for kidney transplant</p>
                <p className="text-xs text-gray-500 mt-2">5 hours ago</p>
              </div>
              <div className="border-l-4 border-purple-500 bg-purple-50 p-4 rounded">
                <p className="font-semibold text-gray-900">New organ match suggested</p>
                <p className="text-sm text-gray-600 mt-1">Potential donor match found for your patient</p>
                <p className="text-xs text-gray-500 mt-2">1 day ago</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-6">Doctor Settings</h2>
            
            {settingsSaved && (
              <div className="mb-4 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center gap-2">
                <CheckCircle className="w-5 h-5" />
                <span>Settings saved successfully!</span>
              </div>
            )}
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Doctor Name</label>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Hospital/Clinic</label>
                <input
                  type="text"
                  value={hospital}
                  onChange={(e) => setHospital(e.target.value)}
                  placeholder="Enter hospital or clinic name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Specialization</label>
                <select 
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option>Transplant Surgery</option>
                  <option>Cardiology</option>
                  <option>Nephrology</option>
                  <option>Hepatology</option>
                  <option>Pulmonology</option>
                  <option>Gastroenterology</option>
                  <option>General Surgery</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Wallet Address</label>
                <input
                  type="text"
                  value={address || 'Not connected'}
                  disabled
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600"
                />
              </div>
              <div>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-2 focus:ring-blue-500" 
                  />
                  <span className="text-sm text-gray-700">Receive email notifications for new ZK proofs</span>
                </label>
              </div>
              <div>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={autoRefresh}
                    onChange={(e) => setAutoRefresh(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-2 focus:ring-blue-500" 
                  />
                  <span className="text-sm text-gray-700">Auto-refresh dashboard every 30 seconds</span>
                </label>
              </div>
              <button 
                onClick={handleSaveSettings}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Save Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorOverviewPage;
