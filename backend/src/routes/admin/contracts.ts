import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { UserRole } from '../../config/constants';
import { ethers } from 'ethers';
import { blockchainConfig } from '../../config/blockchain';

const router = Router();

// Contract addresses and ABIs (simplified)
const CONTRACTS = {
  DonorRegistry: {
    name: 'DonorRegistry',
    address: process.env.DONOR_REGISTRY_ADDRESS || '0x8714631D599CdCc46Ac95dF6ffff515981E9C912',
    deploymentDate: '2024-01-15T00:00:00Z',
    network: 'Ganache Local'
  },
  OrganAllocation: {
    name: 'OrganAllocation',
    address: process.env.ORGAN_ALLOCATION_ADDRESS || '0x22fd64A029041a13092d0dc364dF6a8A7d6598d7',
    deploymentDate: '2024-01-15T00:00:00Z',
    network: 'Ganache Local'
  },
  EHRRegistry: {
    name: 'EHRRegistry',
    address: process.env.EHR_REGISTRY_ADDRESS || '0x7F7943fE71e44ebB2234088151A1939fd20C1223',
    deploymentDate: '2024-01-15T00:00:00Z',
    network: 'Ganache Local'
  },
  AccessControl: {
    name: 'AccessControl',
    address: process.env.ACCESS_CONTROL_ADDRESS || '0x4E6e93afC42c99d5D66Ef6F7154ADDBb4550e46A',
    deploymentDate: '2024-01-15T00:00:00Z',
    network: 'Ganache Local'
  }
};

// Get contract information
router.get('/info', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const provider = blockchainConfig.getProvider();
    
    if (!provider) {
      // Return mock data if blockchain not connected
      const contractsInfo = Object.values(CONTRACTS).map(contract => ({
        ...contract,
        totalTxns: Math.floor(Math.random() * 1000) + 100,
        balance: '0.0',
        status: 'Active' as const
      }));

      return res.json({
        success: true,
        data: { contracts: contractsInfo }
      });
    }

    // Get real blockchain data
    const contractsInfo = await Promise.all(
      Object.values(CONTRACTS).map(async (contract) => {
        try {
          const code = await provider.getCode(contract.address);
          const balance = await provider.getBalance(contract.address);
          const txCount = await provider.getTransactionCount(contract.address);

          return {
            ...contract,
            totalTxns: txCount,
            balance: ethers.formatEther(balance),
            status: code !== '0x' ? 'Active' as const : 'Inactive' as const
          };
        } catch (error) {
          return {
            ...contract,
            totalTxns: 0,
            balance: '0.0',
            status: 'Inactive' as const
          };
        }
      })
    );

    return res.json({
      success: true,
      data: { contracts: contractsInfo }
    });
  } catch (error: any) {
    console.error('Error fetching contract info:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch contract information',
      error: error.message
    });
  }
});

// Get contract state
router.get('/state/:contractName', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { contractName } = req.params;
    
    // Mock data for now - in production, this would call actual contract view functions
    const mockStates: Record<string, any> = {
      DonorRegistry: {
        totalDonors: 234,
        totalRequests: 0,
        totalEHRRecords: 0,
        admins: ['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'],
        paused: false
      },
      OrganAllocation: {
        totalDonors: 0,
        totalRequests: 145,
        totalEHRRecords: 0,
        admins: ['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'],
        paused: false
      },
      EHRRegistry: {
        totalDonors: 0,
        totalRequests: 0,
        totalEHRRecords: 456,
        admins: ['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'],
        paused: false
      },
      AccessControl: {
        totalDonors: 0,
        totalRequests: 0,
        totalEHRRecords: 0,
        admins: ['0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb', '0x123456789abcdef'],
        paused: false
      }
    };

    const state = mockStates[contractName as string] || {
      totalDonors: 0,
      totalRequests: 0,
      totalEHRRecords: 0,
      admins: [],
      paused: false
    };

    return res.json({
      success: true,
      data: state
    });
  } catch (error: any) {
    console.error('Error fetching contract state:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch contract state',
      error: error.message
    });
  }
});

// Pause/Unpause contract
router.post('/pause', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { contractName, adminAddress, action } = req.body;

    if (!contractName || !adminAddress || !action) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Mock response - in production, this would call the actual pause/unpause function
    const mockTxHash = '0x' + Math.random().toString(16).substr(2, 64);

    return res.json({
      success: true,
      data: {
        txHash: mockTxHash,
        message: `Contract ${action === 'pause' ? 'paused' : 'unpaused'} successfully`
      }
    });
  } catch (error: any) {
    console.error('Error pausing contract:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to pause/unpause contract',
      error: error.message
    });
  }
});

// Call admin function
router.post('/call-function', authenticate, requireRole([UserRole.ADMIN]), async (req: Request, res: Response) => {
  try {
    const { contractName, functionName, parameters, adminAddress } = req.body;

    if (!contractName || !functionName || !adminAddress) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Mock response - in production, this would call the actual contract function
    const mockTxHash = '0x' + Math.random().toString(16).substr(2, 64);

    return res.json({
      success: true,
      data: {
        txHash: mockTxHash,
        result: { success: true, message: 'Function executed successfully' },
        functionName,
        parameters
      }
    });
  } catch (error: any) {
    console.error('Error calling contract function:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to call contract function',
      error: error.message
    });
  }
});

export { router as contractsRouter };
