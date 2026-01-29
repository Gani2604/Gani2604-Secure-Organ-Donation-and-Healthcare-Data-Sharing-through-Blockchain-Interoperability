import { Web3 } from 'web3';
import { ethers } from 'ethers';
declare class BlockchainConfig {
    private static instance;
    private web3;
    private provider;
    private wallet;
    private contracts;
    private isInitialized;
    private constructor();
    static getInstance(): BlockchainConfig;
    initialize(): Promise<void>;
    private loadContracts;
    getWeb3(): Web3;
    getProvider(): ethers.JsonRpcProvider;
    getWallet(): ethers.Wallet;
    getContract(name: string): ethers.Contract;
    getAllContracts(): Record<string, ethers.Contract>;
    verifySignature(message: string, signature: string, expectedAddress: string): boolean;
    getGasPrice(): Promise<bigint>;
    healthCheck(): Promise<{
        status: string;
        blockNumber?: number;
        message: string;
    }>;
}
export declare const blockchainConfig: BlockchainConfig;
export {};
//# sourceMappingURL=blockchain.d.ts.map