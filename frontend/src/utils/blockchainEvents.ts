import { ethers } from 'ethers';

/**
 * Blockchain Event Utilities for Frontend
 * Helps fetch and decode blockchain events from smart contracts
 */

// Blood Type Mapping
export const BloodTypeMap: Record<number, string> = {
  0: 'A+',
  1: 'A-',
  2: 'B+',
  3: 'B-',
  4: 'O+',
  5: 'O-',
  6: 'AB+',
  7: 'AB-',
};

// Organ Type Mapping
export const OrganTypeMap: Record<number, string> = {
  0: 'HEART',
  1: 'LIVER',
  2: 'KIDNEY',
  3: 'LUNGS',
  4: 'PANCREAS',
};

// Urgency Mapping
export const UrgencyMap: Record<number, string> = {
  0: 'LOW',
  1: 'MEDIUM',
  2: 'HIGH',
  3: 'CRITICAL',
};

// Donor Status Mapping
export const DonorStatusMap: Record<number, string> = {
  0: 'PENDING',
  1: 'VERIFIED',
  2: 'ACTIVE',
  3: 'REVOKED',
};

// Allocation Status Mapping
export const AllocationStatusMap: Record<number, string> = {
  0: 'PENDING',
  1: 'MATCHED',
  2: 'APPROVED',
  3: 'COMPLETED',
  4: 'CANCELLED',
};

/**
 * Decoded Event Interface
 */
export interface DecodedEvent {
  event: string;
  transactionHash: string;
  blockNumber: number;
  timestamp: Date;
  initiator: string;
  data: any;
}

/**
 * Fetch DonorRegistry events from blockchain
 */
export async function fetchDonorEvents(
  contract: ethers.Contract,
  fromBlock: number = 0,
  toBlock: number | string = 'latest'
): Promise<DecodedEvent[]> {
  const events: DecodedEvent[] = [];

  try {
    // Fetch DonorRegistered events
    const donorFilter = contract.filters.DonorRegistered();
    const donorEvents = await contract.queryFilter(donorFilter, fromBlock, toBlock);

    for (const event of donorEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'DonorRegistered',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: args.donorAddress,
        data: {
          donorId: args.donorId.toString(),
          donorAddress: args.donorAddress,
          name: args.name,
          age: args.age.toString(),
          bloodType: BloodTypeMap[args.bloodType] || 'UNKNOWN',
          organs: args.organs.map((o: number) => OrganTypeMap[o] || 'UNKNOWN'),
          medicalHistoryHash: args.medicalHistoryHash,
          registeredAt: new Date(Number(args.timestamp) * 1000),
        },
      });
    }

    // Fetch DonorVerified events
    const verifiedFilter = contract.filters.DonorVerified();
    const verifiedEvents = await contract.queryFilter(verifiedFilter, fromBlock, toBlock);

    for (const event of verifiedEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'DonorVerified',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: args.verifiedBy,
        data: {
          donorId: args.donorId.toString(),
          verifiedBy: args.verifiedBy,
          verifiedAt: new Date(Number(args.timestamp) * 1000),
        },
      });
    }

    // Fetch DonorStatusUpdated events
    const statusFilter = contract.filters.DonorStatusUpdated();
    const statusEvents = await contract.queryFilter(statusFilter, fromBlock, toBlock);

    for (const event of statusEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'DonorStatusUpdated',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: event.address,
        data: {
          donorId: args.donorId.toString(),
          oldStatus: DonorStatusMap[args.oldStatus] || 'UNKNOWN',
          newStatus: DonorStatusMap[args.newStatus] || 'UNKNOWN',
        },
      });
    }
  } catch (error) {
    console.error('Error fetching donor events:', error);
    throw error;
  }

  // Sort by block number (newest first)
  return events.sort((a, b) => b.blockNumber - a.blockNumber);
}

/**
 * Fetch OrganAllocation events from blockchain
 */
export async function fetchAllocationEvents(
  contract: ethers.Contract,
  fromBlock: number = 0,
  toBlock: number | string = 'latest'
): Promise<DecodedEvent[]> {
  const events: DecodedEvent[] = [];

  try {
    // Fetch RequestCreated events
    const requestFilter = contract.filters.RequestCreated();
    const requestEvents = await contract.queryFilter(requestFilter, fromBlock, toBlock);

    for (const event of requestEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'RequestCreated',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: args.patientAddress,
        data: {
          requestId: args.requestId.toString(),
          patientAddress: args.patientAddress,
          organType: OrganTypeMap[args.organType] || 'UNKNOWN',
          urgency: UrgencyMap[args.urgency] || 'UNKNOWN',
        },
      });
    }

    // Fetch OrganMatched events
    const matchedFilter = contract.filters.OrganMatched();
    const matchedEvents = await contract.queryFilter(matchedFilter, fromBlock, toBlock);

    for (const event of matchedEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'OrganMatched',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: event.address,
        data: {
          requestId: args.requestId.toString(),
          donorId: args.donorId.toString(),
          compatibilityScore: args.compatibilityScore.toString(),
        },
      });
    }

    // Fetch AllocationApproved events
    const approvedFilter = contract.filters.AllocationApproved();
    const approvedEvents = await contract.queryFilter(approvedFilter, fromBlock, toBlock);

    for (const event of approvedEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'AllocationApproved',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: args.approvedBy,
        data: {
          requestId: args.requestId.toString(),
          approvedBy: args.approvedBy,
          approvedAt: new Date(Number(args.timestamp) * 1000),
        },
      });
    }

    // Fetch AllocationCompleted events
    const completedFilter = contract.filters.AllocationCompleted();
    const completedEvents = await contract.queryFilter(completedFilter, fromBlock, toBlock);

    for (const event of completedEvents) {
      const args = event.args as any;
      const block = await event.getBlock();

      events.push({
        event: 'AllocationCompleted',
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        timestamp: new Date(block.timestamp * 1000),
        initiator: event.address,
        data: {
          requestId: args.requestId.toString(),
          donorId: args.donorId.toString(),
          completedAt: new Date(Number(args.timestamp) * 1000),
        },
      });
    }
  } catch (error) {
    console.error('Error fetching allocation events:', error);
    throw error;
  }

  return events.sort((a, b) => b.blockNumber - a.blockNumber);
}

/**
 * Fetch all blockchain events (combined)
 */
export async function fetchAllBlockchainEvents(
  donorContract: ethers.Contract,
  allocationContract: ethers.Contract,
  fromBlock: number = 0,
  toBlock: number | string = 'latest'
): Promise<DecodedEvent[]> {
  try {
    const [donorEvents, allocationEvents] = await Promise.all([
      fetchDonorEvents(donorContract, fromBlock, toBlock),
      fetchAllocationEvents(allocationContract, fromBlock, toBlock),
    ]);

    const allEvents = [...donorEvents, ...allocationEvents];
    return allEvents.sort((a, b) => b.blockNumber - a.blockNumber);
  } catch (error) {
    console.error('Error fetching all blockchain events:', error);
    throw error;
  }
}

/**
 * Get event badge color based on event type
 */
export function getEventBadgeColor(eventType: string): string {
  if (eventType.includes('Registered') || eventType.includes('Created')) {
    return 'bg-blue-100 text-blue-800';
  }
  if (eventType.includes('Approved') || eventType.includes('Verified') || eventType.includes('Completed')) {
    return 'bg-green-100 text-green-800';
  }
  if (eventType.includes('Rejected') || eventType.includes('Revoked') || eventType.includes('Cancelled')) {
    return 'bg-red-100 text-red-800';
  }
  if (eventType.includes('Updated') || eventType.includes('Matched')) {
    return 'bg-yellow-100 text-yellow-800';
  }
  return 'bg-gray-100 text-gray-800';
}

/**
 * Format wallet address for display
 */
export function truncateAddress(address: string, startChars: number = 8, endChars: number = 6): string {
  if (!address) return '';
  if (address.length <= startChars + endChars) return address;
  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`;
}

/**
 * Format transaction hash for display
 */
export function truncateTxHash(hash: string): string {
  return truncateAddress(hash, 10, 8);
}
