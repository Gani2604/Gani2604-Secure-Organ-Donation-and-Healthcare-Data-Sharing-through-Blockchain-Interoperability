/**
 * EXAMPLE: Updated Blockchain Events Component for Admin Dashboard
 * Location: frontend/src/components/admin/AdminComponents.tsx
 * 
 * This replaces the existing BlockchainEventsCard component
 */

import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { toast } from 'react-hot-toast';
import { 
  fetchAllBlockchainEvents, 
  getEventBadgeColor, 
  truncateTxHash,
  DecodedEvent 
} from '@/utils/blockchainEvents';

// Import contract ABIs (you'll need to export these from your deployment)
import DonorRegistryABI from '@/contracts/DonorRegistry.json';
import OrganAllocationABI from '@/contracts/OrganAllocation.json';

export function EnhancedBlockchainEventsCard() {
  const [events, setEvents] = useState<DecodedEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    fetchEvents();
    
    // WebSocket for real-time updates (if implemented)
    const socket = (window as any).socket;
    if (socket) {
      socket.on('blockchain_event', (eventData: any) => {
        setEvents(prev => [eventData, ...prev]);
        toast.success(`New blockchain event: ${eventData.event}`);
      });

      return () => {
        socket.off('blockchain_event');
      };
    }
  }, []);

  const fetchEvents = async () => {
    try {
      setIsLoading(true);
      
      // Check if MetaMask is available
      if (!window.ethereum) {
        toast.error('MetaMask not detected. Please install MetaMask.');
        return;
      }

      // Get provider
      const provider = new ethers.BrowserProvider(window.ethereum);
      
      // Get contract addresses from environment
      const donorRegistryAddress = import.meta.env.VITE_DONOR_REGISTRY_ADDRESS;
      const organAllocationAddress = import.meta.env.VITE_ORGAN_ALLOCATION_ADDRESS;

      if (!donorRegistryAddress || !organAllocationAddress) {
        toast.error('Contract addresses not configured');
        console.error('Missing contract addresses in environment variables');
        return;
      }

      // Create contract instances
      const donorContract = new ethers.Contract(
        donorRegistryAddress,
        DonorRegistryABI.abi,
        provider
      );
      
      const allocationContract = new ethers.Contract(
        organAllocationAddress,
        OrganAllocationABI.abi,
        provider
      );

      // Get current block number
      const currentBlock = await provider.getBlockNumber();
      const fromBlock = Math.max(0, currentBlock - 5000); // Last 5000 blocks

      // Fetch all events
      const fetchedEvents = await fetchAllBlockchainEvents(
        donorContract,
        allocationContract,
        fromBlock,
        'latest'
      );

      setEvents(fetchedEvents);
      toast.success(`Loaded ${fetchedEvents.length} blockchain events`);
    } catch (error: any) {
      console.error('❌ Error fetching blockchain events:', error);
      toast.error('Failed to fetch events from blockchain');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredEvents = events.filter(event => {
    // Filter by event type
    if (eventTypeFilter !== 'all' && event.event !== eventTypeFilter) {
      return false;
    }

    // Filter by date range
    if (fromDate) {
      const fromDateTime = new Date(fromDate).getTime();
      if (event.timestamp.getTime() < fromDateTime) {
        return false;
      }
    }

    if (toDate) {
      const toDateTime = new Date(toDate).getTime();
      if (event.timestamp.getTime() > toDateTime) {
        return false;
      }
    }

    return true;
  });

  const renderEventDetails = (event: DecodedEvent) => {
    switch (event.event) {
      case 'DonorRegistered':
        return (
          <div className="text-xs space-y-1">
            <div><strong>Name:</strong> {event.data.name}</div>
            <div><strong>Age:</strong> {event.data.age}</div>
            <div><strong>Blood Type:</strong> {event.data.bloodType}</div>
            <div><strong>Organs:</strong> {event.data.organs.join(', ')}</div>
          </div>
        );

      case 'DonorVerified':
        return (
          <div className="text-xs">
            <div><strong>Donor ID:</strong> {event.data.donorId}</div>
            <div><strong>Verified By:</strong> {event.data.verifiedBy.slice(0, 10)}...</div>
          </div>
        );

      case 'RequestCreated':
        return (
          <div className="text-xs">
            <div><strong>Request ID:</strong> {event.data.requestId}</div>
            <div><strong>Organ:</strong> {event.data.organType}</div>
            <div><strong>Urgency:</strong> {event.data.urgency}</div>
          </div>
        );

      case 'OrganMatched':
        return (
          <div className="text-xs">
            <div><strong>Request ID:</strong> {event.data.requestId}</div>
            <div><strong>Donor ID:</strong> {event.data.donorId}</div>
            <div><strong>Score:</strong> {event.data.compatibilityScore}</div>
          </div>
        );

      case 'AllocationApproved':
        return (
          <div className="text-xs">
            <div><strong>Request ID:</strong> {event.data.requestId}</div>
            <div><strong>Approved By:</strong> {event.data.approvedBy.slice(0, 10)}...</div>
          </div>
        );

      default:
        return <div className="text-xs">Event data available</div>;
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-xl text-[#0B1E3D]">
          🔔 Blockchain Events ({filteredEvents.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <Label>Event Type</Label>
            <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Events</SelectItem>
                <SelectItem value="DonorRegistered">Donor Registered</SelectItem>
                <SelectItem value="DonorVerified">Donor Verified</SelectItem>
                <SelectItem value="RequestCreated">Request Created</SelectItem>
                <SelectItem value="OrganMatched">Organ Matched</SelectItem>
                <SelectItem value="AllocationApproved">Allocation Approved</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 min-w-[150px]">
            <Label>From Date</Label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="flex-1 min-w-[150px]">
            <Label>To Date</Label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="flex items-end">
            <Button onClick={fetchEvents} disabled={isLoading}>
              {isLoading ? '⏳ Loading...' : '🔄 Refresh'}
            </Button>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-2 text-sm text-gray-600">Loading events from blockchain...</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No blockchain events found
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>Transaction</TableHead>
                  <TableHead>Block</TableHead>
                  <TableHead>Initiator</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEvents.map((event, index) => (
                  <TableRow key={`${event.transactionHash}-${index}`}>
                    <TableCell>
                      <Badge className={getEventBadgeColor(event.event)}>
                        {event.event}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <a
                        href={`https://etherscan.io/tx/${event.transactionHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {truncateTxHash(event.transactionHash)}
                      </a>
                    </TableCell>
                    <TableCell>{event.blockNumber}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {event.initiator.slice(0, 8)}...{event.initiator.slice(-6)}
                    </TableCell>
                    <TableCell>
                      {renderEventDetails(event)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {event.timestamp.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}


/**
 * EXAMPLE: Patient Activity History Component
 * Shows user's own blockchain transactions
 */

export function PatientActivityHistory({ userAddress }: { userAddress: string }) {
  const [activities, setActivities] = useState<DecodedEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (userAddress) {
      fetchUserActivities();
    }
  }, [userAddress]);

  const fetchUserActivities = async () => {
    try {
      setIsLoading(true);
      
      const provider = new ethers.BrowserProvider(window.ethereum);
      const donorRegistryAddress = import.meta.env.VITE_DONOR_REGISTRY_ADDRESS;
      const organAllocationAddress = import.meta.env.VITE_ORGAN_ALLOCATION_ADDRESS;

      const donorContract = new ethers.Contract(
        donorRegistryAddress,
        DonorRegistryABI.abi,
        provider
      );
      
      const allocationContract = new ethers.Contract(
        organAllocationAddress,
        OrganAllocationABI.abi,
        provider
      );

      const currentBlock = await provider.getBlockNumber();
      const fromBlock = Math.max(0, currentBlock - 10000);

      const allEvents = await fetchAllBlockchainEvents(
        donorContract,
        allocationContract,
        fromBlock,
        'latest'
      );

      // Filter events related to this user
      const userEvents = allEvents.filter(
        event => event.initiator.toLowerCase() === userAddress.toLowerCase()
      );

      setActivities(userEvents);
    } catch (error) {
      console.error('Error fetching user activities:', error);
      toast.error('Failed to fetch activity history');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg text-[#1E3A8A]">
          📜 Your Activity History
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-4">Loading...</div>
        ) : activities.length === 0 ? (
          <div className="text-center py-4 text-gray-500">
            No activities yet. Register as a donor or request an organ to get started.
          </div>
        ) : (
          <div className="space-y-3">
            {activities.map((activity, index) => (
              <div
                key={index}
                className="border-l-4 border-blue-500 pl-4 py-2 bg-gray-50 rounded"
              >
                <div className="flex items-center justify-between">
                  <Badge className={getEventBadgeColor(activity.event)}>
                    {activity.event}
                  </Badge>
                  <span className="text-xs text-gray-500">
                    {activity.timestamp.toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 text-sm">
                  {activity.event === 'DonorRegistered' && (
                    <p>✅ Registered as organ donor: {activity.data.organs.join(', ')}</p>
                  )}
                  {activity.event === 'RequestCreated' && (
                    <p>📋 Created organ request for {activity.data.organType}</p>
                  )}
                </div>
                <div className="mt-1 text-xs font-mono text-gray-400">
                  Tx: {truncateTxHash(activity.transactionHash)}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
