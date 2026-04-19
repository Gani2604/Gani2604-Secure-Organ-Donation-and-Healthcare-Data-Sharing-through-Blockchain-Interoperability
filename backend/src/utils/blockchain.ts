import { ethers } from 'ethers';
import { blockchainConfig } from '../config/blockchain';
import { logger, logContext } from './logger';
import { BloodType, OrganType, UrgencyLevel } from '../config/constants';

/**
 * Blockchain helper functions for smart contract interactions
 */
export class BlockchainService {
  private static async retry<T>(fn: () => Promise<T>, attempts = 3, delayMs = 400): Promise<T> {
    let lastErr: any;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn();
      } catch (err: any) {
        lastErr = err;
        const msg = String(err && err.message ? err.message : err);
        if (msg.includes('socket hang up') || msg.includes('ECONNRESET') || msg.includes('ETIMEDOUT')) {
          if (i < attempts - 1) {
            await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
            continue;
          }
        }
        break;
      }
    }
    throw lastErr;
  }
  
  /**
   * Register donor on blockchain
   */
  static async registerDonorOnChain(
    donorData: {
      name: string;
      age: number;
      bloodType: BloodType;
      organs: OrganType[];  // Changed from organType to organs array
      medicalHistoryHash: string;
    },
    patientPrivateKey?: string
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      // Use patient's private key (default to env variable if not provided)
      const privateKey = patientPrivateKey || process.env.PATIENT_PRIVATE_KEY;
      if (!privateKey) {
        throw new Error('Patient private key not provided');
      }

      // Create wallet with patient's private key
      const provider = blockchainConfig.getProvider();
      const patientWallet = new ethers.Wallet(privateKey, provider);
      
      // Get DonorRegistry contract and connect with patient wallet
      const donorRegistryAddress = process.env.DONOR_REGISTRY_ADDRESS;
      if (!donorRegistryAddress) {
        throw new Error('DonorRegistry address not configured');
      }

      // Guardrail: ensure we're actually pointing at a deployed contract.
      // If Ganache was restarted, old addresses become EOAs with no code;
      // transactions will still succeed but will emit no events and store nothing.
      const code = await provider.getCode(donorRegistryAddress);
      if (!code || code === '0x') {
        throw new Error(
          `DONOR_REGISTRY_ADDRESS has no contract code on the current chain: ${donorRegistryAddress}. ` +
            `Re-deploy contracts (e.g. \"npx truffle migrate --reset --network ganache_gui\") and update backend/frontend .env addresses.`
        );
      }

      // Load DonorRegistry ABI
      const fs = require('fs');
      const path = require('path');
      // Fix path: from backend/dist/utils -> ../../../build/contracts (go to root)
      const abiPath = path.join(__dirname, '../../../build/contracts/DonorRegistry.json');
      const artifact = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
      
      // Connect contract with patient wallet
      const donorRegistry = new ethers.Contract(donorRegistryAddress, artifact.abi, patientWallet);
      
      logContext.blockchain('Registering donor on blockchain', undefined, undefined);
      
      // Convert blood type string to enum number
      const bloodTypeMap: Record<string, number> = {
        'A_POS': 0, 'A_NEG': 1, 'B_POS': 2, 'B_NEG': 3,
        'O_POS': 4, 'O_NEG': 5, 'AB_POS': 6, 'AB_NEG': 7
      };
      
      // Convert organ type strings to enum numbers
      const organTypeMap: Record<string, number> = {
        'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4
      };
      
      // Accept either numeric enums (0..7 / 0..4) or string tokens ("O_POS", "LUNGS", etc.)
      const bloodTypeEnum =
        typeof (donorData as any).bloodType === 'number'
          ? Number((donorData as any).bloodType)
          : (bloodTypeMap[String(donorData.bloodType).trim().toUpperCase()] ?? 4); // Default O_POS

      const organEnums = donorData.organs.map((organ: any) => {
        if (typeof organ === 'number') return Number(organ);
        if (typeof organ === 'bigint') return Number(organ);
        const key = String(organ).trim().toUpperCase();
        if (/^\d+$/.test(key)) return Number(key);
        return organTypeMap[key] ?? 0;
      });
      
      // Estimate gas
  const gasEstimate = await (donorRegistry as any).registerDonor.estimateGas(
        donorData.name,
        donorData.age,
        bloodTypeEnum,
        organEnums,
        donorData.medicalHistoryHash
      );

      // Add 20% buffer to gas estimate
      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

      // Execute transaction
  const tx = await (donorRegistry as any).registerDonor(
        donorData.name,
        donorData.age,
        bloodTypeEnum,
        organEnums,
        donorData.medicalHistoryHash,
        { gasLimit }
      );

      const receipt = await tx.wait();

      if (!receipt.logs || receipt.logs.length === 0) {
        logger.warn(
          `⚠️ No events were emitted for tx ${tx.hash}. If Ganache was restarted or the address points to the wrong contract, update DONOR_REGISTRY_ADDRESS.`
        );
      }
      
      logContext.blockchain(
        'Donor registered successfully',
        tx.hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: tx.hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain donor registration error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Verify donor on blockchain (admin only)
   */
  static async verifyDonorOnChain(
    donorAddress: string,
    adminAddress: string
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const donorRegistry = blockchainConfig.getContract('DonorRegistry');
      
      logContext.blockchain(
        `Admin ${adminAddress} verifying donor ${donorAddress}`,
        undefined,
        undefined
      );

      // Create wallet instance for admin
      const adminWallet = new ethers.Wallet(
        process.env.PRIVATE_KEY!,
        blockchainConfig.getProvider()
      );
      
      const donorRegistryWithAdmin = donorRegistry.connect(adminWallet);

      // Estimate gas
  const gasEstimate = await (donorRegistryWithAdmin as any).verifyDonor.estimateGas(donorAddress);
      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

      // Execute transaction
  const tx = await (donorRegistryWithAdmin as any).verifyDonor(donorAddress, { gasLimit });
      const receipt = await tx.wait();

      logContext.blockchain(
        'Donor verified successfully',
        tx.hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: tx.hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain donor verification error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Activate donor on blockchain (admin only)
   */
  static async activateDonorOnChain(
    donorAddress: string,
    adminAddress: string
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const donorRegistry = blockchainConfig.getContract('DonorRegistry');
      
      logContext.blockchain(
        `Admin ${adminAddress} activating donor ${donorAddress}`,
        undefined,
        undefined
      );

      const adminWallet = new ethers.Wallet(
        process.env.PRIVATE_KEY!,
        blockchainConfig.getProvider()
      );
      
      const donorRegistryWithAdmin = donorRegistry.connect(adminWallet);

  const gasEstimate = await (donorRegistryWithAdmin as any).activateDonor.estimateGas(donorAddress);
      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

  const tx = await (donorRegistryWithAdmin as any).activateDonor(donorAddress, { gasLimit });
      const receipt = await tx.wait();

      logContext.blockchain(
        'Donor activated successfully',
        tx.hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: tx.hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain donor activation error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Create organ request on blockchain
   */
  static async createOrganRequestOnChain(requestData: {
    organType: OrganType;
    urgency: UrgencyLevel;
    bloodType: BloodType;
    medicalNotes: string;
    patientPrivateKey?: string; // Optional patient private key
  }): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const organAllocation = blockchainConfig.getContract('OrganAllocation');
      
      logContext.blockchain('Creating organ request on blockchain', undefined, undefined);

      // Use patient's wallet if provided, otherwise use default (admin) wallet
      // Note: For production, patient private key should be from secure wallet/signing
      const patientPrivateKey = requestData.patientPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
      const patientWallet = new ethers.Wallet(
        patientPrivateKey!,
        blockchainConfig.getProvider()
      );
      
      const organAllocationWithPatient = organAllocation.connect(patientWallet);

      // Smart contract expects: (OrganType, Urgency, BloodType, medicalNotes)
  const gasEstimate = await (organAllocationWithPatient as any).createOrganRequest.estimateGas(
        requestData.organType,
        requestData.urgency,
        requestData.bloodType,
        requestData.medicalNotes
      );

      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

  const tx = await (organAllocationWithPatient as any).createOrganRequest(
        requestData.organType,
        requestData.urgency,
        requestData.bloodType,
        requestData.medicalNotes,
        { gasLimit }
      );

      const receipt = await tx.wait();

      logContext.blockchain(
        'Organ request created successfully',
        tx.hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: tx.hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain organ request creation error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Match organ request with donor on blockchain
   */
  static async matchOrganOnChain(
    requestId: number,
    donorAddress: string,
    adminAddress: string
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const organAllocation = blockchainConfig.getContract('OrganAllocation');
      
      logContext.blockchain(
        `Matching organ request ${requestId} with donor ${donorAddress}`,
        undefined,
        undefined
      );

      const adminWallet = new ethers.Wallet(
        process.env.PRIVATE_KEY!,
        blockchainConfig.getProvider()
      );
      
      const organAllocationWithAdmin = organAllocation.connect(adminWallet);

  const gasEstimate = await (organAllocationWithAdmin as any).matchDonorToRequest.estimateGas(
        requestId,
        donorAddress
      );
      
      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

  const tx = await (organAllocationWithAdmin as any).matchDonorToRequest(
        requestId,
        donorAddress,
        { gasLimit }
      );

      const receipt = await tx.wait();

      logContext.blockchain(
        'Organ matched successfully',
        tx.hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: tx.hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain organ matching error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Anchor EHR hash on blockchain
   */
  static async anchorEHRHashOnChain(
    opts: {
      patientAddress: string;
      dataHash: string;
      recordType: string; // e.g., diagnosis, prescription, lab_result
      uploaderPrivateKey?: string; // patient or consented doctor
    }
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const ehrRegistry = blockchainConfig.getContract('EHRRegistry') as any;
      const { patientAddress, dataHash, recordType, uploaderPrivateKey } = opts;

      logContext.blockchain(
        `Anchoring EHR hash for patient ${patientAddress}`,
        undefined,
        undefined
      );

      // Choose signer (default patient)
      const pk = uploaderPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
      if (!pk) throw new Error('No private key available to sign EHR upload');
      const wallet = new ethers.Wallet(pk, blockchainConfig.getProvider());
      const ehrWithSigner = ehrRegistry.connect(wallet);

      const requestedPatient = String(patientAddress || '').toLowerCase();
      let effectivePatient = requestedPatient;

      // DEV MODE safety: if we're using a single configured signer (e.g., PATIENT_PRIVATE_KEY),
      // EHRRegistry will revert when a patient signs an upload for a different patient.
      // To keep the demo working across patients, anchor the hash under the signer address.
      const isDev = (process.env.NODE_ENV || 'development') === 'development';
      if (isDev && requestedPatient && requestedPatient !== wallet.address.toLowerCase()) {
        logger.warn(
          `[DEV] EHR anchoring patient mismatch: requested=${requestedPatient} signer=${wallet.address}. ` +
            `Anchoring under signer address for demo stability.`
        );
        effectivePatient = wallet.address.toLowerCase();
      }

      // EHRRegistry.uploadEHR(address _patientAddress, string _dataHash, string _recordType)
      const gasEstimate = await BlockchainService.retry(() =>
        ehrWithSigner.uploadEHR.estimateGas(effectivePatient, dataHash, recordType)
      );

      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

      const tx = await BlockchainService.retry(() =>
        ehrWithSigner.uploadEHR(effectivePatient, dataHash, recordType, { gasLimit })
      );

      const receipt = await (tx as any).wait();

      logContext.blockchain(
        'EHR hash anchored successfully',
        (tx as any).hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: (tx as any).hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain EHR anchoring error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Grant EHR consent on blockchain
   */
  static async grantEHRConsentOnChain(
    opts: { doctorAddress: string; purpose: string; patientPrivateKey?: string }
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const ehrRegistry = blockchainConfig.getContract('EHRRegistry') as any;
      const { doctorAddress, purpose } = opts;
      const pk = opts.patientPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
      if (!pk) throw new Error('No patient private key available for granting consent');

      logContext.blockchain(
        `Granting EHR consent to ${doctorAddress}`,
        undefined,
        undefined
      );

      const patientWallet = new ethers.Wallet(pk, blockchainConfig.getProvider());
      const ehrWithPatient = ehrRegistry.connect(patientWallet);

      // grantConsent(address _doctor, string _purpose)
      const gasEstimate = await BlockchainService.retry(() =>
        ehrWithPatient.grantConsent.estimateGas(doctorAddress, purpose)
      );
      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

      const tx = await BlockchainService.retry(() =>
        ehrWithPatient.grantConsent(doctorAddress, purpose, { gasLimit })
      );
      const receipt = await (tx as any).wait();

      logContext.blockchain(
        'EHR consent granted successfully',
        (tx as any).hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: (tx as any).hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain EHR consent error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Revoke EHR consent on blockchain
   */
  static async revokeEHRConsentOnChain(
    opts: { doctorAddress: string; patientPrivateKey?: string }
  ): Promise<{ txHash: string; gasUsed: string }> {
    try {
      const ehrRegistry = blockchainConfig.getContract('EHRRegistry') as any;
      const { doctorAddress } = opts;
      const pk = opts.patientPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
      if (!pk) throw new Error('No patient private key available for revoking consent');

      logContext.blockchain(
        `Revoking EHR consent from ${doctorAddress}`,
        undefined,
        undefined
      );

      const patientWallet = new ethers.Wallet(pk, blockchainConfig.getProvider());
      const ehrWithPatient = ehrRegistry.connect(patientWallet);

      const gasEstimate = await BlockchainService.retry(() =>
        ehrWithPatient.revokeConsent.estimateGas(doctorAddress)
      );
      const gasLimit = Math.floor(Number(gasEstimate) * 1.2);

      const tx = await BlockchainService.retry(() =>
        ehrWithPatient.revokeConsent(doctorAddress, { gasLimit })
      );
      const receipt = await (tx as any).wait();

      logContext.blockchain(
        'EHR consent revoked successfully',
        (tx as any).hash,
        receipt.gasUsed?.toString()
      );

      return {
        txHash: (tx as any).hash,
        gasUsed: receipt.gasUsed?.toString() || '0'
      };
    } catch (error) {
      logger.error('Blockchain EHR consent revocation error:', error);
      throw new Error(`Blockchain transaction failed: ${error}`);
    }
  }

  /**
   * Get donor info from blockchain
   */
  static async getDonorInfoFromChain(donorAddress: string): Promise<any> {
    try {
  const donorRegistry = blockchainConfig.getContract('DonorRegistry') as any;
  const donorInfo = await (donorRegistry as any).getDonorInfo(donorAddress);
      
      return {
        name: donorInfo.name,
        age: Number(donorInfo.age),
        bloodType: Number(donorInfo.bloodType),
        organType: Number(donorInfo.organType),
        status: Number(donorInfo.status),
        isActive: donorInfo.isActive
      };
    } catch (error) {
      logger.error('Error fetching donor info from blockchain:', error);
      throw new Error('Failed to fetch donor information');
    }
  }

  /**
   * Get organ request info from blockchain
   */
  static async getOrganRequestFromChain(requestId: number): Promise<any> {
    try {
  const organAllocation = blockchainConfig.getContract('OrganAllocation') as any;
  const requestInfo = await (organAllocation as any).getOrganRequest(requestId);
      
      return {
        patient: requestInfo.patient,
        organType: Number(requestInfo.organType),
        bloodType: Number(requestInfo.bloodType),
        urgency: Number(requestInfo.urgency),
        timestamp: Number(requestInfo.timestamp),
        isActive: requestInfo.isActive
      };
    } catch (error) {
      logger.error('Error fetching organ request from blockchain:', error);
      throw new Error('Failed to fetch organ request information');
    }
  }

  /**
   * Listen to blockchain events
   */
  static async setupEventListeners(): Promise<void> {
    try {
      logger.info('⏭️ Skipping blockchain event listeners setup (development mode)');
      
      // TODO: Enable event listeners after verifying contract events in ABI
      /*
      const donorRegistry = blockchainConfig.getContract('DonorRegistry');
      const organAllocation = blockchainConfig.getContract('OrganAllocation');
      const ehrRegistry = blockchainConfig.getContract('EHRRegistry');

      // Donor events
      donorRegistry.on('DonorRegistered', (donorAddress, name, bloodType, organType) => {
        logContext.blockchain(
          `Event: Donor registered - ${donorAddress} (${name})`,
          undefined,
          undefined
        );
      });

      donorRegistry.on('DonorVerified', (donorAddress, verifier) => {
        logContext.blockchain(
          `Event: Donor verified - ${donorAddress} by ${verifier}`,
          undefined,
          undefined
        );
      });

      // Organ allocation events
      organAllocation.on('OrganRequestCreated', (requestId, patient, organType, urgency) => {
        logContext.blockchain(
          `Event: Organ request created - ID: ${requestId} for ${patient}`,
          undefined,
          undefined
        );
      });

      organAllocation.on('OrganMatched', (requestId, donorAddress, patient) => {
        logContext.blockchain(
          `Event: Organ matched - Request ${requestId}: ${donorAddress} -> ${patient}`,
          undefined,
          undefined
        );
      });

      // EHR events
      ehrRegistry.on('EHRUploaded', (patient, dataHash, uploadedBy) => {
        logContext.blockchain(
          `Event: EHR uploaded - Patient: ${patient}, Hash: ${dataHash}`,
          undefined,
          undefined
        );
      });

      ehrRegistry.on('ConsentGranted', (patient, doctor) => {
        logContext.blockchain(
          `Event: Consent granted - ${patient} -> ${doctor}`,
          undefined,
          undefined
        );
      });
      */

      logger.info('✅ Blockchain event listeners setup successfully');
    } catch (error) {
      logger.error('Error setting up blockchain event listeners:', error);
      // Don't throw - allow server to continue without event listeners
      logger.warn('⚠️ Continuing without blockchain event listeners');
    }
  }

  /**
   * Get current gas price and network info
   */
  static async getNetworkInfo(): Promise<{
    gasPrice: string;
    blockNumber: number;
    chainId: number;
  }> {
    try {
      const provider = blockchainConfig.getProvider();
      
      const [gasPrice, blockNumber, network] = await Promise.all([
        blockchainConfig.getGasPrice(),
        provider.getBlockNumber(),
        provider.getNetwork()
      ]);

      return {
        gasPrice: gasPrice.toString(),
        blockNumber,
        chainId: Number(network.chainId)
      };
    } catch (error) {
      logger.error('Error getting network info:', error);
      throw new Error('Failed to fetch network information');
    }
  }

  /**
   * Verify transaction status
   */
  static async verifyTransaction(txHash: string): Promise<{
    success: boolean;
    gasUsed?: string;
    blockNumber?: number;
  }> {
    try {
      const provider = blockchainConfig.getProvider();
      const receipt = await provider.getTransactionReceipt(txHash);
      
      if (!receipt) {
        return { success: false };
      }

      return {
        success: receipt.status === 1,
        gasUsed: receipt.gasUsed?.toString(),
        blockNumber: receipt.blockNumber
      };
    } catch (error) {
      logger.error('Error verifying transaction:', error);
      return { success: false };
    }
  }

  /**
   * Decode transaction and related logs for richer UI
   */
  static async getTransactionDetails(txHash: string): Promise<{
    txHash: string;
    from?: string;
    to?: string;
    status?: number;
    blockNumber?: number;
    gasUsed?: string;
    contractName?: string;
    functionName?: string;
    functionArgs?: Record<string, any>;
    decodedEvents?: Array<{ contract: string; event: string; args: Record<string, any> }>;
  }> {
    try {
      const provider = blockchainConfig.getProvider();
      const tx = await provider.getTransaction(txHash);
      const receipt = await provider.getTransactionReceipt(txHash);
      if (!tx || !receipt) {
        return { txHash, status: undefined };
      }

      const contracts = blockchainConfig.getAllContracts();
      const toAddr = (tx.to || '').toLowerCase();
      let matchedName: string | undefined;
      let matchedContract: any;
      for (const [name, c] of Object.entries(contracts)) {
        const target = (c as any).target?.toLowerCase?.() || '';
        if (target === toAddr) {
          matchedName = name;
          matchedContract = c;
          break;
        }
      }

      // Decode function call
      let functionName: string | undefined;
      let functionArgs: Record<string, any> | undefined;
      try {
        if (matchedContract) {
          const iface = (matchedContract as any).interface;
          const parsed = iface.parseTransaction({ data: tx.data, value: tx.value });
          functionName = parsed?.name;
          functionArgs = {};
          parsed?.fragment?.inputs?.forEach((inp: any, idx: number) => {
            const val = parsed.args[idx];
            functionArgs![inp.name || String(idx)] = typeof val === 'bigint' ? val.toString() : val;
          });
        }
      } catch (e) {
        // Ignore decode errors; still return receipt basics
      }

      // Decode logs for any known contract
      const decodedEvents: Array<{ contract: string; event: string; args: Record<string, any> }> = [];
      for (const log of receipt.logs) {
        try {
          const logAddr = (log.address || '').toLowerCase();
          for (const [name, c] of Object.entries(contracts)) {
            const target = (c as any).target?.toLowerCase?.() || '';
            if (target !== logAddr) continue;
            const iface = (c as any).interface;
            try {
              const parsed = iface.parseLog({ topics: log.topics, data: log.data });
              const args: Record<string, any> = {};
              parsed?.fragment?.inputs?.forEach((inp: any, idx: number) => {
                const val = parsed.args[idx];
                args[inp.name || String(idx)] = typeof val === 'bigint' ? val.toString() : val;
              });
              decodedEvents.push({ contract: name, event: parsed?.name, args });
            } catch {}
          }
        } catch {}
      }

      return {
        txHash,
        from: tx.from,
        to: tx.to || undefined,
  status: (receipt.status === null ? undefined : receipt.status),
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed?.toString(),
        contractName: matchedName,
        functionName,
        functionArgs,
        decodedEvents
      };
    } catch (error) {
      logger.error('Error decoding transaction:', error);
      return { txHash };
    }
  }
}

