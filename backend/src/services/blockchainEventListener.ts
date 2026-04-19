import { ethers } from 'ethers';
import { blockchainConfig } from '../config/blockchain';
import { logger } from '../utils/logger';
import BlockchainEvent from '../models/BlockchainEvent';

/**
 * Blockchain Event Listener Service
 * Listens to smart contract events and stores them in MongoDB
 */
export class BlockchainEventListener {
  private provider: ethers.Provider;
  private donorRegistry: ethers.Contract | null = null;
  private organAllocation: ethers.Contract | null = null;
  private isListening = false;

  constructor() {
    this.provider = blockchainConfig.getProvider();
  }

  /**
   * Initialize contracts for event listening
   */
  async initialize() {
    try {
      const fs = require('fs');
      const path = require('path');

      // Load DonorRegistry contract
      const donorRegistryAddress = process.env.DONOR_REGISTRY_ADDRESS;
      if (donorRegistryAddress) {
        const donorAbi = JSON.parse(
          fs.readFileSync(path.join(__dirname, '../../../build/contracts/DonorRegistry.json'), 'utf8')
        ).abi;
        this.donorRegistry = new ethers.Contract(donorRegistryAddress, donorAbi, this.provider);
        logger.info('✅ DonorRegistry contract initialized for event listening');
      }

      // Load OrganAllocation contract
      const organAllocationAddress = process.env.ORGAN_ALLOCATION_ADDRESS;
      if (organAllocationAddress) {
        const allocationAbi = JSON.parse(
          fs.readFileSync(path.join(__dirname, '../../../build/contracts/OrganAllocation.json'), 'utf8')
        ).abi;
        this.organAllocation = new ethers.Contract(
          organAllocationAddress,
          allocationAbi,
          this.provider
        );
        logger.info('✅ OrganAllocation contract initialized for event listening');
      }
    } catch (error) {
      logger.error('❌ Error initializing event listener:', error);
      throw error;
    }
  }

  /**
   * Start listening to all contract events
   */
  async startListening() {
    if (this.isListening) {
      logger.warn('⚠️ Event listener already running');
      return;
    }

    try {
      await this.initialize();
      this.isListening = true;

      // Listen to DonorRegistry events
      if (this.donorRegistry) {
        this.listenToDonorEvents();
      }

      // Listen to OrganAllocation events
      if (this.organAllocation) {
        this.listenToAllocationEvents();
      }

      logger.info('🎧 Blockchain event listener started successfully');
    } catch (error) {
      logger.error('❌ Error starting event listener:', error);
      throw error;
    }
  }

  /**
   * Stop listening to events
   */
  stopListening() {
    if (this.donorRegistry) {
      this.donorRegistry.removeAllListeners();
    }
    if (this.organAllocation) {
      this.organAllocation.removeAllListeners();
    }
    this.isListening = false;
    logger.info('🛑 Blockchain event listener stopped');
  }

  /**
   * Listen to DonorRegistry contract events
   */
  private listenToDonorEvents() {
    if (!this.donorRegistry) return;

    // DonorRegistered event
    this.donorRegistry.on(
      'DonorRegistered',
      async (
        donorId: bigint,
        donorAddress: string,
        name: string,
        age: bigint,
        bloodType: number,
        organs: number[],
        medicalHistoryHash: string,
        timestamp: bigint,
        event: any
      ) => {
        try {
          const bloodTypeMap = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
          const organTypeMap = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'PANCREAS'];

          const eventData = {
            event: 'DonorRegistered',
            contractAddress: await this.donorRegistry!.getAddress(),
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            initiator: donorAddress,
            timestamp: new Date(),
            data: {
              donorId: donorId.toString(),
              donorAddress,
              name,
              age: age.toString(),
              bloodType: bloodTypeMap[bloodType] || 'UNKNOWN',
              organs: organs.map((o) => organTypeMap[o] || 'UNKNOWN'),
              medicalHistoryHash,
              registeredAt: new Date(Number(timestamp) * 1000),
            },
          };

          await BlockchainEvent.create(eventData);
          logger.info(`✅ DonorRegistered event saved: ${name} (${donorAddress})`);

          // Emit to connected WebSocket clients
          if ((global as any).io) {
            (global as any).io.emit('blockchain_event', eventData);
          }
        } catch (error) {
          logger.error('❌ Error saving DonorRegistered event:', error);
        }
      }
    );

    // DonorVerified event
    this.donorRegistry.on(
      'DonorVerified',
      async (donorId: bigint, verifiedBy: string, timestamp: bigint, event: any) => {
        try {
          const eventData = {
            event: 'DonorVerified',
            contractAddress: await this.donorRegistry!.getAddress(),
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            initiator: verifiedBy,
            timestamp: new Date(),
            data: {
              donorId: donorId.toString(),
              verifiedBy,
              verifiedAt: new Date(Number(timestamp) * 1000),
            },
          };

          await BlockchainEvent.create(eventData);
          logger.info(`✅ DonorVerified event saved: Donor #${donorId}`);

          if ((global as any).io) {
            (global as any).io.emit('blockchain_event', eventData);
          }
        } catch (error) {
          logger.error('❌ Error saving DonorVerified event:', error);
        }
      }
    );

    // DonorStatusUpdated event
    this.donorRegistry.on(
      'DonorStatusUpdated',
      async (donorId: bigint, oldStatus: number, newStatus: number, event: any) => {
        try {
          const statusMap = ['PENDING', 'VERIFIED', 'ACTIVE', 'REVOKED'];
          const eventData = {
            event: 'DonorStatusUpdated',
            contractAddress: await this.donorRegistry!.getAddress(),
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            initiator: event.log.address,
            timestamp: new Date(),
            data: {
              donorId: donorId.toString(),
              oldStatus: statusMap[oldStatus] || 'UNKNOWN',
              newStatus: statusMap[newStatus] || 'UNKNOWN',
            },
          };

          await BlockchainEvent.create(eventData);
          logger.info(`✅ DonorStatusUpdated event saved: Donor #${donorId}`);

          if ((global as any).io) {
            (global as any).io.emit('blockchain_event', eventData);
          }
        } catch (error) {
          logger.error('❌ Error saving DonorStatusUpdated event:', error);
        }
      }
    );

    logger.info('🎧 Listening to DonorRegistry events');
  }

  /**
   * Listen to OrganAllocation contract events
   */
  private listenToAllocationEvents() {
    if (!this.organAllocation) return;

    // RequestCreated event
    this.organAllocation.on(
      'RequestCreated',
      async (
        requestId: bigint,
        patientAddress: string,
        organType: number,
        urgency: number,
        event: any
      ) => {
        try {
          const organTypeMap = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'PANCREAS'];
          const urgencyMap = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

          const eventData = {
            event: 'RequestCreated',
            contractAddress: await this.organAllocation!.getAddress(),
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            initiator: patientAddress,
            timestamp: new Date(),
            data: {
              requestId: requestId.toString(),
              patientAddress,
              organType: organTypeMap[organType] || 'UNKNOWN',
              urgency: urgencyMap[urgency] || 'UNKNOWN',
            },
          };

          await BlockchainEvent.create(eventData);
          logger.info(`✅ RequestCreated event saved: Request #${requestId}`);

          if ((global as any).io) {
            (global as any).io.emit('blockchain_event', eventData);
          }
        } catch (error) {
          logger.error('❌ Error saving RequestCreated event:', error);
        }
      }
    );

    // OrganMatched event
    this.organAllocation.on(
      'OrganMatched',
      async (requestId: bigint, donorId: bigint, compatibilityScore: bigint, event: any) => {
        try {
          const eventData = {
            event: 'OrganMatched',
            contractAddress: await this.organAllocation!.getAddress(),
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            initiator: event.log.address,
            timestamp: new Date(),
            data: {
              requestId: requestId.toString(),
              donorId: donorId.toString(),
              compatibilityScore: compatibilityScore.toString(),
            },
          };

          await BlockchainEvent.create(eventData);
          logger.info(`✅ OrganMatched event saved: Request #${requestId} matched with Donor #${donorId}`);

          if ((global as any).io) {
            (global as any).io.emit('blockchain_event', eventData);
          }
        } catch (error) {
          logger.error('❌ Error saving OrganMatched event:', error);
        }
      }
    );

    // AllocationApproved event
    this.organAllocation.on(
      'AllocationApproved',
      async (requestId: bigint, approvedBy: string, timestamp: bigint, event: any) => {
        try {
          const eventData = {
            event: 'AllocationApproved',
            contractAddress: await this.organAllocation!.getAddress(),
            transactionHash: event.log.transactionHash,
            blockNumber: event.log.blockNumber,
            initiator: approvedBy,
            timestamp: new Date(),
            data: {
              requestId: requestId.toString(),
              approvedBy,
              approvedAt: new Date(Number(timestamp) * 1000),
            },
          };

          await BlockchainEvent.create(eventData);
          logger.info(`✅ AllocationApproved event saved: Request #${requestId}`);

          if ((global as any).io) {
            (global as any).io.emit('blockchain_event', eventData);
          }
        } catch (error) {
          logger.error('❌ Error saving AllocationApproved event:', error);
        }
      }
    );

    logger.info('🎧 Listening to OrganAllocation events');
  }

  /**
   * Fetch historical events from blockchain
   * Use this for initial sync or catching up on missed events
   */
  async syncHistoricalEvents(fromBlock: number = 0, toBlock: number | string = 'latest') {
    try {
      logger.info(`🔄 Syncing historical events from block ${fromBlock} to ${toBlock}...`);

      // Sync DonorRegistry events
      if (this.donorRegistry) {
        const donorFilter = this.donorRegistry?.filters?.DonorRegistered?.() || null;
    if (!donorFilter) return;
        const donorEvents = await this.donorRegistry.queryFilter(donorFilter, fromBlock, toBlock);
        
        logger.info(`📥 Found ${donorEvents.length} DonorRegistered events`);

        for (const event of donorEvents) {
          if (!('args' in event)) return;
      const args = event.args as any;
          const bloodTypeMap = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
          const organTypeMap = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'PANCREAS'];

          const eventData = {
            event: 'DonorRegistered',
            contractAddress: await this.donorRegistry.getAddress(),
            transactionHash: event.transactionHash,
            blockNumber: event.blockNumber,
            initiator: args.donorAddress,
            timestamp: new Date(),
            data: {
              donorId: args.donorId.toString(),
              donorAddress: args.donorAddress,
              name: args.name,
              age: args.age.toString(),
              bloodType: bloodTypeMap[args.bloodType] || 'UNKNOWN',
              organs: args.organs.map((o: number) => organTypeMap[o] || 'UNKNOWN'),
              medicalHistoryHash: args.medicalHistoryHash,
            },
          };

          // Check if event already exists
          const exists = await BlockchainEvent.findOne({ transactionHash: event.transactionHash });
          if (!exists) {
            await BlockchainEvent.create(eventData);
          }
        }
      }

      // Sync OrganAllocation events
      if (this.organAllocation) {
        const requestFilter = this.organAllocation?.filters?.RequestCreated?.() || null;
    if (!requestFilter) return;
        const requestEvents = await this.organAllocation.queryFilter(requestFilter, fromBlock, toBlock);
        
        logger.info(`📥 Found ${requestEvents.length} RequestCreated events`);

        for (const event of requestEvents) {
          if (!('args' in event)) return;
      const args = event.args as any;
          const organTypeMap = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'PANCREAS'];
          const urgencyMap = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

          const eventData = {
            event: 'RequestCreated',
            contractAddress: await this.organAllocation.getAddress(),
            transactionHash: event.transactionHash,
            blockNumber: event.blockNumber,
            initiator: args.patientAddress,
            timestamp: new Date(),
            data: {
              requestId: args.requestId.toString(),
              patientAddress: args.patientAddress,
              organType: organTypeMap[args.organType] || 'UNKNOWN',
              urgency: urgencyMap[args.urgency] || 'UNKNOWN',
            },
          };

          const exists = await BlockchainEvent.findOne({ transactionHash: event.transactionHash });
          if (!exists) {
            await BlockchainEvent.create(eventData);
          }
        }
      }

      logger.info('✅ Historical events synced successfully');
    } catch (error) {
      logger.error('❌ Error syncing historical events:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const blockchainEventListener = new BlockchainEventListener();
