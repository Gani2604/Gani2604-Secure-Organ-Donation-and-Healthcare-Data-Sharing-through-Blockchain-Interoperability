import { Web3 } from 'web3';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

/**
 * Blockchain Configuration and Contract Setup
 * Handles Web3/Ethers initialization and smart contract interactions
 */
class BlockchainConfig {
  private static instance: BlockchainConfig;
  private web3!: Web3;
  private provider!: ethers.JsonRpcProvider;
  private wallet: ethers.Wallet | null = null;
  private contracts: Record<string, ethers.Contract> = {};
  private isInitialized: boolean = false;

  private constructor() {
    try {
      // Initialize Web3
      const providerUrl = process.env.WEB3_PROVIDER_URL || 'http://localhost:7545';
      this.web3 = new Web3(new Web3.providers.HttpProvider(providerUrl));
      
      // Initialize Ethers (v6 syntax)
      this.provider = new ethers.JsonRpcProvider(providerUrl);
      
      // Setup wallet
      const privateKey = process.env.PRIVATE_KEY;
      if (privateKey) {
        this.wallet = new ethers.Wallet(privateKey, this.provider);
      } else {
        logger.warn('⚠️ PRIVATE_KEY not set - blockchain transactions will be disabled');
      }
    } catch (error) {
      logger.error('❌ Failed to initialize blockchain config:', error);
    }
  }

  public static getInstance(): BlockchainConfig {
    if (!BlockchainConfig.instance) {
      BlockchainConfig.instance = new BlockchainConfig();
    }
    return BlockchainConfig.instance;
  }

  /**
   * Initialize blockchain connection and load contracts
   */
  public async initialize(): Promise<void> {
    try {
      // Test connection (with timeout)
      const blockNumberPromise = this.provider.getBlockNumber();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Connection timeout')), 5000)
      );
      
      const blockNumber = await Promise.race([blockNumberPromise, timeoutPromise]) as number;
      logger.info(`🔗 Connected to blockchain at block ${blockNumber}`);

      // Load smart contract ABIs and addresses
      await this.loadContracts();
      
      this.isInitialized = true;
      logger.info('✅ Blockchain configuration initialized successfully');
    } catch (error) {
      logger.warn('⚠️ Blockchain not available - running in offline mode');
      logger.warn('💡 Start Ganache at http://localhost:7545 to enable blockchain features');
      // Don't throw - allow server to start without blockchain
    }
  }

  /**
   * Load smart contract ABIs from the build folder or backend contracts folder
   */
  private async loadContracts(): Promise<void> {
    try {
      // Try backend/src/contracts first, fallback to build/contracts
      const backendContractsPath = path.join(__dirname, '../contracts');
      const buildContractsPath = path.join(__dirname, '../../../build/contracts');
      const contractsPath = fs.existsSync(backendContractsPath) ? backendContractsPath : buildContractsPath;
      
      // Contract addresses from environment
      const addresses = {
        AccessControl: process.env.ACCESS_CONTROL_ADDRESS,
        DonorRegistry: process.env.DONOR_REGISTRY_ADDRESS,
        OrganAllocation: process.env.ORGAN_ALLOCATION_ADDRESS,
        EHRRegistry: process.env.EHR_REGISTRY_ADDRESS,
      };

      // Load each contract
      for (const [name, address] of Object.entries(addresses)) {
        if (!address) {
          logger.warn(`⚠️ ${name} contract address not found in environment`);
          continue;
        }

        try {
          // Determine the correct ABI filename
          let abiFilename;
          if (name === 'AccessControl') {
            abiFilename = 'MedLinkAccessControl.json';
          } else {
            abiFilename = `${name}.json`; // DonorRegistry.json, OrganAllocation.json, EHRRegistry.json
          }
          
          const abiPath = path.join(contractsPath, abiFilename);
          
          if (fs.existsSync(abiPath)) {
            const artifact = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
            this.contracts[name] = new ethers.Contract(address, artifact.abi, this.wallet);
            logger.info(`✅ Loaded ${name} contract at ${address}`);
          } else {
            logger.warn(`⚠️ ABI file not found for ${name} contract at ${abiPath}`);
          }
        } catch (error) {
          logger.error(`❌ Failed to load ${name} contract:`, error);
        }
      }
    } catch (error) {
      logger.error('❌ Error loading contracts:', error);
      throw error;
    }
  }

  /**
   * Get Web3 instance
   */
  public getWeb3(): Web3 {
    return this.web3;
  }

  /**
   * Get Ethers provider
   */
  public getProvider(): ethers.JsonRpcProvider {
    return this.provider;
  }

  /**
   * Get Ethers wallet
   */
  public getWallet(): ethers.Wallet {
    if (!this.wallet) {
      throw new Error('Wallet not initialized - PRIVATE_KEY not set');
    }
    return this.wallet;
  }

  /**
   * Get contract instance by name
   */
  public getContract(name: string): ethers.Contract {
    if (!this.isInitialized) {
      throw new Error('Blockchain config not initialized');
    }
    
    const contract = this.contracts[name];
    if (!contract) {
      throw new Error(`Contract ${name} not found`);
    }
    
    return contract;
  }

  /**
   * Get all contract instances
   */
  public getAllContracts(): Record<string, ethers.Contract> {
    if (!this.isInitialized) {
      throw new Error('Blockchain config not initialized');
    }
    return this.contracts;
  }

  /**
   * Verify wallet signature (ethers v6)
   */
  public verifySignature(message: string, signature: string, expectedAddress: string): boolean {
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature);
      return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase();
    } catch (error) {
      logger.error('Error verifying signature:', error);
      return false;
    }
  }

  /**
   * Get current gas price (ethers v6)
   */
  public async getGasPrice(): Promise<bigint> {
    try {
      const feeData = await this.provider.getFeeData();
      return feeData.gasPrice || BigInt('20000000000');
    } catch (error) {
      logger.error('Error getting gas price:', error);
      return BigInt('20000000000'); // Default fallback
    }
  }

  /**
   * Health check for blockchain connection
   */
  public async healthCheck(): Promise<{ status: string; blockNumber?: number; message: string }> {
    try {
      const blockNumber = await this.provider.getBlockNumber();
      return {
        status: 'healthy',
        blockNumber,
        message: `Connected to blockchain at block ${blockNumber}`
      };
    } catch (error) {
      return {
        status: 'error',
        message: `Blockchain connection failed: ${error}`
      };
    }
  }
}

export const blockchainConfig = BlockchainConfig.getInstance();