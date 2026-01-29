import { BloodType, OrganType, UrgencyLevel } from '../config/constants';
export declare class BlockchainService {
    private static retry;
    static registerDonorOnChain(donorData: {
        name: string;
        age: number;
        bloodType: BloodType;
        organs: OrganType[];
        medicalHistoryHash: string;
    }, patientPrivateKey?: string): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static verifyDonorOnChain(donorAddress: string, adminAddress: string): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static activateDonorOnChain(donorAddress: string, adminAddress: string): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static createOrganRequestOnChain(requestData: {
        organType: OrganType;
        urgency: UrgencyLevel;
        bloodType: BloodType;
        medicalNotes: string;
        patientPrivateKey?: string;
    }): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static matchOrganOnChain(requestId: number, donorAddress: string, adminAddress: string): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static anchorEHRHashOnChain(opts: {
        patientAddress: string;
        dataHash: string;
        recordType: string;
        uploaderPrivateKey?: string;
    }): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static grantEHRConsentOnChain(opts: {
        doctorAddress: string;
        purpose: string;
        patientPrivateKey?: string;
    }): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static revokeEHRConsentOnChain(opts: {
        doctorAddress: string;
        patientPrivateKey?: string;
    }): Promise<{
        txHash: string;
        gasUsed: string;
    }>;
    static getDonorInfoFromChain(donorAddress: string): Promise<any>;
    static getOrganRequestFromChain(requestId: number): Promise<any>;
    static setupEventListeners(): Promise<void>;
    static getNetworkInfo(): Promise<{
        gasPrice: string;
        blockNumber: number;
        chainId: number;
    }>;
    static verifyTransaction(txHash: string): Promise<{
        success: boolean;
        gasUsed?: string;
        blockNumber?: number;
    }>;
    static getTransactionDetails(txHash: string): Promise<{
        txHash: string;
        from?: string;
        to?: string;
        status?: number;
        blockNumber?: number;
        gasUsed?: string;
        contractName?: string;
        functionName?: string;
        functionArgs?: Record<string, any>;
        decodedEvents?: Array<{
            contract: string;
            event: string;
            args: Record<string, any>;
        }>;
    }>;
}
//# sourceMappingURL=blockchain.d.ts.map