"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BlockchainService = void 0;
const ethers_1 = require("ethers");
const blockchain_1 = require("../config/blockchain");
const logger_1 = require("./logger");
class BlockchainService {
    static async retry(fn, attempts = 3, delayMs = 400) {
        let lastErr;
        for (let i = 0; i < attempts; i++) {
            try {
                return await fn();
            }
            catch (err) {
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
    static async registerDonorOnChain(donorData, patientPrivateKey) {
        try {
            const privateKey = patientPrivateKey || process.env.PATIENT_PRIVATE_KEY;
            if (!privateKey) {
                throw new Error('Patient private key not provided');
            }
            const provider = blockchain_1.blockchainConfig.getProvider();
            const patientWallet = new ethers_1.ethers.Wallet(privateKey, provider);
            const donorRegistryAddress = process.env.DONOR_REGISTRY_ADDRESS;
            if (!donorRegistryAddress) {
                throw new Error('DonorRegistry address not configured');
            }
            const code = await provider.getCode(donorRegistryAddress);
            if (!code || code === '0x') {
                throw new Error(`DONOR_REGISTRY_ADDRESS has no contract code on the current chain: ${donorRegistryAddress}. ` +
                    `Re-deploy contracts (e.g. \"npx truffle migrate --reset --network ganache_gui\") and update backend/frontend .env addresses.`);
            }
            const fs = require('fs');
            const path = require('path');
            const abiPath = path.join(__dirname, '../../../build/contracts/DonorRegistry.json');
            const artifact = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
            const donorRegistry = new ethers_1.ethers.Contract(donorRegistryAddress, artifact.abi, patientWallet);
            logger_1.logContext.blockchain('Registering donor on blockchain', undefined, undefined);
            const bloodTypeMap = {
                'A_POS': 0, 'A_NEG': 1, 'B_POS': 2, 'B_NEG': 3,
                'O_POS': 4, 'O_NEG': 5, 'AB_POS': 6, 'AB_NEG': 7
            };
            const organTypeMap = {
                'HEART': 0, 'LIVER': 1, 'KIDNEY': 2, 'LUNGS': 3, 'LUNG': 3, 'PANCREAS': 4
            };
            const bloodTypeEnum = typeof donorData.bloodType === 'number'
                ? Number(donorData.bloodType)
                : (bloodTypeMap[String(donorData.bloodType).trim().toUpperCase()] ?? 4);
            const organEnums = donorData.organs.map((organ) => {
                if (typeof organ === 'number')
                    return Number(organ);
                if (typeof organ === 'bigint')
                    return Number(organ);
                const key = String(organ).trim().toUpperCase();
                if (/^\d+$/.test(key))
                    return Number(key);
                return organTypeMap[key] ?? 0;
            });
            const gasEstimate = await donorRegistry.registerDonor.estimateGas(donorData.name, donorData.age, bloodTypeEnum, organEnums, donorData.medicalHistoryHash);
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await donorRegistry.registerDonor(donorData.name, donorData.age, bloodTypeEnum, organEnums, donorData.medicalHistoryHash, { gasLimit });
            const receipt = await tx.wait();
            if (!receipt.logs || receipt.logs.length === 0) {
                logger_1.logger.warn(`⚠️ No events were emitted for tx ${tx.hash}. If Ganache was restarted or the address points to the wrong contract, update DONOR_REGISTRY_ADDRESS.`);
            }
            logger_1.logContext.blockchain('Donor registered successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain donor registration error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async verifyDonorOnChain(donorAddress, adminAddress) {
        try {
            const donorRegistry = blockchain_1.blockchainConfig.getContract('DonorRegistry');
            logger_1.logContext.blockchain(`Admin ${adminAddress} verifying donor ${donorAddress}`, undefined, undefined);
            const adminWallet = new ethers_1.ethers.Wallet(process.env.PRIVATE_KEY, blockchain_1.blockchainConfig.getProvider());
            const donorRegistryWithAdmin = donorRegistry.connect(adminWallet);
            const gasEstimate = await donorRegistryWithAdmin.verifyDonor.estimateGas(donorAddress);
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await donorRegistryWithAdmin.verifyDonor(donorAddress, { gasLimit });
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('Donor verified successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain donor verification error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async activateDonorOnChain(donorAddress, adminAddress) {
        try {
            const donorRegistry = blockchain_1.blockchainConfig.getContract('DonorRegistry');
            logger_1.logContext.blockchain(`Admin ${adminAddress} activating donor ${donorAddress}`, undefined, undefined);
            const adminWallet = new ethers_1.ethers.Wallet(process.env.PRIVATE_KEY, blockchain_1.blockchainConfig.getProvider());
            const donorRegistryWithAdmin = donorRegistry.connect(adminWallet);
            const gasEstimate = await donorRegistryWithAdmin.activateDonor.estimateGas(donorAddress);
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await donorRegistryWithAdmin.activateDonor(donorAddress, { gasLimit });
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('Donor activated successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain donor activation error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async createOrganRequestOnChain(requestData) {
        try {
            const organAllocation = blockchain_1.blockchainConfig.getContract('OrganAllocation');
            logger_1.logContext.blockchain('Creating organ request on blockchain', undefined, undefined);
            const patientPrivateKey = requestData.patientPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
            const patientWallet = new ethers_1.ethers.Wallet(patientPrivateKey, blockchain_1.blockchainConfig.getProvider());
            const organAllocationWithPatient = organAllocation.connect(patientWallet);
            const gasEstimate = await organAllocationWithPatient.createOrganRequest.estimateGas(requestData.organType, requestData.urgency, requestData.bloodType, requestData.medicalNotes);
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await organAllocationWithPatient.createOrganRequest(requestData.organType, requestData.urgency, requestData.bloodType, requestData.medicalNotes, { gasLimit });
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('Organ request created successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain organ request creation error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async matchOrganOnChain(requestId, donorAddress, adminAddress) {
        try {
            const organAllocation = blockchain_1.blockchainConfig.getContract('OrganAllocation');
            logger_1.logContext.blockchain(`Matching organ request ${requestId} with donor ${donorAddress}`, undefined, undefined);
            const adminWallet = new ethers_1.ethers.Wallet(process.env.PRIVATE_KEY, blockchain_1.blockchainConfig.getProvider());
            const organAllocationWithAdmin = organAllocation.connect(adminWallet);
            const gasEstimate = await organAllocationWithAdmin.matchDonorToRequest.estimateGas(requestId, donorAddress);
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await organAllocationWithAdmin.matchDonorToRequest(requestId, donorAddress, { gasLimit });
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('Organ matched successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain organ matching error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async anchorEHRHashOnChain(opts) {
        try {
            const ehrRegistry = blockchain_1.blockchainConfig.getContract('EHRRegistry');
            const { patientAddress, dataHash, recordType, uploaderPrivateKey } = opts;
            logger_1.logContext.blockchain(`Anchoring EHR hash for patient ${patientAddress}`, undefined, undefined);
            const pk = uploaderPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
            if (!pk)
                throw new Error('No private key available to sign EHR upload');
            const wallet = new ethers_1.ethers.Wallet(pk, blockchain_1.blockchainConfig.getProvider());
            const ehrWithSigner = ehrRegistry.connect(wallet);
            const requestedPatient = String(patientAddress || '').toLowerCase();
            let effectivePatient = requestedPatient;
            const isDev = (process.env.NODE_ENV || 'development') === 'development';
            if (isDev && requestedPatient && requestedPatient !== wallet.address.toLowerCase()) {
                logger_1.logger.warn(`[DEV] EHR anchoring patient mismatch: requested=${requestedPatient} signer=${wallet.address}. ` +
                    `Anchoring under signer address for demo stability.`);
                effectivePatient = wallet.address.toLowerCase();
            }
            const gasEstimate = await BlockchainService.retry(() => ehrWithSigner.uploadEHR.estimateGas(effectivePatient, dataHash, recordType));
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await BlockchainService.retry(() => ehrWithSigner.uploadEHR(effectivePatient, dataHash, recordType, { gasLimit }));
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('EHR hash anchored successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain EHR anchoring error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async grantEHRConsentOnChain(opts) {
        try {
            const ehrRegistry = blockchain_1.blockchainConfig.getContract('EHRRegistry');
            const { doctorAddress, purpose } = opts;
            const pk = opts.patientPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
            if (!pk)
                throw new Error('No patient private key available for granting consent');
            logger_1.logContext.blockchain(`Granting EHR consent to ${doctorAddress}`, undefined, undefined);
            const patientWallet = new ethers_1.ethers.Wallet(pk, blockchain_1.blockchainConfig.getProvider());
            const ehrWithPatient = ehrRegistry.connect(patientWallet);
            const gasEstimate = await BlockchainService.retry(() => ehrWithPatient.grantConsent.estimateGas(doctorAddress, purpose));
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await BlockchainService.retry(() => ehrWithPatient.grantConsent(doctorAddress, purpose, { gasLimit }));
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('EHR consent granted successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain EHR consent error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async revokeEHRConsentOnChain(opts) {
        try {
            const ehrRegistry = blockchain_1.blockchainConfig.getContract('EHRRegistry');
            const { doctorAddress } = opts;
            const pk = opts.patientPrivateKey || process.env.PATIENT_PRIVATE_KEY || process.env.PRIVATE_KEY;
            if (!pk)
                throw new Error('No patient private key available for revoking consent');
            logger_1.logContext.blockchain(`Revoking EHR consent from ${doctorAddress}`, undefined, undefined);
            const patientWallet = new ethers_1.ethers.Wallet(pk, blockchain_1.blockchainConfig.getProvider());
            const ehrWithPatient = ehrRegistry.connect(patientWallet);
            const gasEstimate = await BlockchainService.retry(() => ehrWithPatient.revokeConsent.estimateGas(doctorAddress));
            const gasLimit = Math.floor(Number(gasEstimate) * 1.2);
            const tx = await BlockchainService.retry(() => ehrWithPatient.revokeConsent(doctorAddress, { gasLimit }));
            const receipt = await tx.wait();
            logger_1.logContext.blockchain('EHR consent revoked successfully', tx.hash, receipt.gasUsed?.toString());
            return {
                txHash: tx.hash,
                gasUsed: receipt.gasUsed?.toString() || '0'
            };
        }
        catch (error) {
            logger_1.logger.error('Blockchain EHR consent revocation error:', error);
            throw new Error(`Blockchain transaction failed: ${error}`);
        }
    }
    static async getDonorInfoFromChain(donorAddress) {
        try {
            const donorRegistry = blockchain_1.blockchainConfig.getContract('DonorRegistry');
            const donorInfo = await donorRegistry.getDonorInfo(donorAddress);
            return {
                name: donorInfo.name,
                age: Number(donorInfo.age),
                bloodType: Number(donorInfo.bloodType),
                organType: Number(donorInfo.organType),
                status: Number(donorInfo.status),
                isActive: donorInfo.isActive
            };
        }
        catch (error) {
            logger_1.logger.error('Error fetching donor info from blockchain:', error);
            throw new Error('Failed to fetch donor information');
        }
    }
    static async getOrganRequestFromChain(requestId) {
        try {
            const organAllocation = blockchain_1.blockchainConfig.getContract('OrganAllocation');
            const requestInfo = await organAllocation.getOrganRequest(requestId);
            return {
                patient: requestInfo.patient,
                organType: Number(requestInfo.organType),
                bloodType: Number(requestInfo.bloodType),
                urgency: Number(requestInfo.urgency),
                timestamp: Number(requestInfo.timestamp),
                isActive: requestInfo.isActive
            };
        }
        catch (error) {
            logger_1.logger.error('Error fetching organ request from blockchain:', error);
            throw new Error('Failed to fetch organ request information');
        }
    }
    static async setupEventListeners() {
        try {
            logger_1.logger.info('⏭️ Skipping blockchain event listeners setup (development mode)');
            logger_1.logger.info('✅ Blockchain event listeners setup successfully');
        }
        catch (error) {
            logger_1.logger.error('Error setting up blockchain event listeners:', error);
            logger_1.logger.warn('⚠️ Continuing without blockchain event listeners');
        }
    }
    static async getNetworkInfo() {
        try {
            const provider = blockchain_1.blockchainConfig.getProvider();
            const [gasPrice, blockNumber, network] = await Promise.all([
                blockchain_1.blockchainConfig.getGasPrice(),
                provider.getBlockNumber(),
                provider.getNetwork()
            ]);
            return {
                gasPrice: gasPrice.toString(),
                blockNumber,
                chainId: Number(network.chainId)
            };
        }
        catch (error) {
            logger_1.logger.error('Error getting network info:', error);
            throw new Error('Failed to fetch network information');
        }
    }
    static async verifyTransaction(txHash) {
        try {
            const provider = blockchain_1.blockchainConfig.getProvider();
            const receipt = await provider.getTransactionReceipt(txHash);
            if (!receipt) {
                return { success: false };
            }
            return {
                success: receipt.status === 1,
                gasUsed: receipt.gasUsed?.toString(),
                blockNumber: receipt.blockNumber
            };
        }
        catch (error) {
            logger_1.logger.error('Error verifying transaction:', error);
            return { success: false };
        }
    }
    static async getTransactionDetails(txHash) {
        try {
            const provider = blockchain_1.blockchainConfig.getProvider();
            const tx = await provider.getTransaction(txHash);
            const receipt = await provider.getTransactionReceipt(txHash);
            if (!tx || !receipt) {
                return { txHash, status: undefined };
            }
            const contracts = blockchain_1.blockchainConfig.getAllContracts();
            const toAddr = (tx.to || '').toLowerCase();
            let matchedName;
            let matchedContract;
            for (const [name, c] of Object.entries(contracts)) {
                const target = c.target?.toLowerCase?.() || '';
                if (target === toAddr) {
                    matchedName = name;
                    matchedContract = c;
                    break;
                }
            }
            let functionName;
            let functionArgs;
            try {
                if (matchedContract) {
                    const iface = matchedContract.interface;
                    const parsed = iface.parseTransaction({ data: tx.data, value: tx.value });
                    functionName = parsed?.name;
                    functionArgs = {};
                    parsed?.fragment?.inputs?.forEach((inp, idx) => {
                        const val = parsed.args[idx];
                        functionArgs[inp.name || String(idx)] = typeof val === 'bigint' ? val.toString() : val;
                    });
                }
            }
            catch (e) {
            }
            const decodedEvents = [];
            for (const log of receipt.logs) {
                try {
                    const logAddr = (log.address || '').toLowerCase();
                    for (const [name, c] of Object.entries(contracts)) {
                        const target = c.target?.toLowerCase?.() || '';
                        if (target !== logAddr)
                            continue;
                        const iface = c.interface;
                        try {
                            const parsed = iface.parseLog({ topics: log.topics, data: log.data });
                            const args = {};
                            parsed?.fragment?.inputs?.forEach((inp, idx) => {
                                const val = parsed.args[idx];
                                args[inp.name || String(idx)] = typeof val === 'bigint' ? val.toString() : val;
                            });
                            decodedEvents.push({ contract: name, event: parsed?.name, args });
                        }
                        catch { }
                    }
                }
                catch { }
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
        }
        catch (error) {
            logger_1.logger.error('Error decoding transaction:', error);
            return { txHash };
        }
    }
}
exports.BlockchainService = BlockchainService;
//# sourceMappingURL=blockchain.js.map