"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.blockchainConfig = void 0;
const web3_1 = require("web3");
const ethers_1 = require("ethers");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const logger_1 = require("../utils/logger");
class BlockchainConfig {
    constructor() {
        this.wallet = null;
        this.contracts = {};
        this.isInitialized = false;
        try {
            const providerUrl = process.env.WEB3_PROVIDER_URL || 'http://localhost:7545';
            this.web3 = new web3_1.Web3(new web3_1.Web3.providers.HttpProvider(providerUrl));
            this.provider = new ethers_1.ethers.JsonRpcProvider(providerUrl);
            const privateKey = process.env.PRIVATE_KEY;
            if (privateKey) {
                this.wallet = new ethers_1.ethers.Wallet(privateKey, this.provider);
            }
            else {
                logger_1.logger.warn('⚠️ PRIVATE_KEY not set - blockchain transactions will be disabled');
            }
        }
        catch (error) {
            logger_1.logger.error('❌ Failed to initialize blockchain config:', error);
        }
    }
    static getInstance() {
        if (!BlockchainConfig.instance) {
            BlockchainConfig.instance = new BlockchainConfig();
        }
        return BlockchainConfig.instance;
    }
    async initialize() {
        try {
            const blockNumberPromise = this.provider.getBlockNumber();
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Connection timeout')), 5000));
            const blockNumber = await Promise.race([blockNumberPromise, timeoutPromise]);
            logger_1.logger.info(`🔗 Connected to blockchain at block ${blockNumber}`);
            await this.loadContracts();
            this.isInitialized = true;
            logger_1.logger.info('✅ Blockchain configuration initialized successfully');
        }
        catch (error) {
            logger_1.logger.warn('⚠️ Blockchain not available - running in offline mode');
            logger_1.logger.warn('💡 Start Ganache at http://localhost:7545 to enable blockchain features');
        }
    }
    async loadContracts() {
        try {
            const backendContractsPath = path_1.default.join(__dirname, '../contracts');
            const buildContractsPath = path_1.default.join(__dirname, '../../../build/contracts');
            const contractsPath = fs_1.default.existsSync(backendContractsPath) ? backendContractsPath : buildContractsPath;
            const addresses = {
                AccessControl: process.env.ACCESS_CONTROL_ADDRESS,
                DonorRegistry: process.env.DONOR_REGISTRY_ADDRESS,
                OrganAllocation: process.env.ORGAN_ALLOCATION_ADDRESS,
                EHRRegistry: process.env.EHR_REGISTRY_ADDRESS,
            };
            for (const [name, address] of Object.entries(addresses)) {
                if (!address) {
                    logger_1.logger.warn(`⚠️ ${name} contract address not found in environment`);
                    continue;
                }
                try {
                    let abiFilename;
                    if (name === 'AccessControl') {
                        abiFilename = 'MedLinkAccessControl.json';
                    }
                    else {
                        abiFilename = `${name}.json`;
                    }
                    const abiPath = path_1.default.join(contractsPath, abiFilename);
                    if (fs_1.default.existsSync(abiPath)) {
                        const artifact = JSON.parse(fs_1.default.readFileSync(abiPath, 'utf8'));
                        this.contracts[name] = new ethers_1.ethers.Contract(address, artifact.abi, this.wallet);
                        logger_1.logger.info(`✅ Loaded ${name} contract at ${address}`);
                    }
                    else {
                        logger_1.logger.warn(`⚠️ ABI file not found for ${name} contract at ${abiPath}`);
                    }
                }
                catch (error) {
                    logger_1.logger.error(`❌ Failed to load ${name} contract:`, error);
                }
            }
        }
        catch (error) {
            logger_1.logger.error('❌ Error loading contracts:', error);
            throw error;
        }
    }
    getWeb3() {
        return this.web3;
    }
    getProvider() {
        return this.provider;
    }
    getWallet() {
        if (!this.wallet) {
            throw new Error('Wallet not initialized - PRIVATE_KEY not set');
        }
        return this.wallet;
    }
    getContract(name) {
        if (!this.isInitialized) {
            throw new Error('Blockchain config not initialized');
        }
        const contract = this.contracts[name];
        if (!contract) {
            throw new Error(`Contract ${name} not found`);
        }
        return contract;
    }
    getAllContracts() {
        if (!this.isInitialized) {
            throw new Error('Blockchain config not initialized');
        }
        return this.contracts;
    }
    verifySignature(message, signature, expectedAddress) {
        try {
            const recoveredAddress = ethers_1.ethers.verifyMessage(message, signature);
            return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase();
        }
        catch (error) {
            logger_1.logger.error('Error verifying signature:', error);
            return false;
        }
    }
    async getGasPrice() {
        try {
            const feeData = await this.provider.getFeeData();
            return feeData.gasPrice || BigInt('20000000000');
        }
        catch (error) {
            logger_1.logger.error('Error getting gas price:', error);
            return BigInt('20000000000');
        }
    }
    async healthCheck() {
        try {
            const blockNumber = await this.provider.getBlockNumber();
            return {
                status: 'healthy',
                blockNumber,
                message: `Connected to blockchain at block ${blockNumber}`
            };
        }
        catch (error) {
            return {
                status: 'error',
                message: `Blockchain connection failed: ${error}`
            };
        }
    }
}
exports.blockchainConfig = BlockchainConfig.getInstance();
//# sourceMappingURL=blockchain.js.map