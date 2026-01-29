import express from 'express';
import { authenticate } from '../middleware/auth';
import { devAuthBypass } from '../middleware/devAuth';
import { BlockchainService } from '../utils/blockchain';

const router = express.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuthBypass : authenticate;

// Helper to convert BigInt to string for JSON serialization
const stringifyBigInt = (obj: any): any => {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (Array.isArray(obj)) return obj.map(stringifyBigInt);
  if (typeof obj === 'object') {
    const result: any = {};
    for (const key in obj) {
      result[key] = stringifyBigInt(obj[key]);
    }
    return result;
  }
  return obj;
};

/**
 * GET /api/tx/:hash
 * Proxy to fetch transaction receipt/status for UI linking
 */
router.get('/:hash', authMiddleware, async (req, res) => {
  try {
    const { hash } = req.params as { hash: string };
    if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
      return res.status(400).json({ success: false, message: 'Invalid tx hash' });
    }
    const receipt = await BlockchainService.verifyTransaction(hash);
    return res.json({ success: true, data: stringifyBigInt(receipt) });
  } catch (error: any) {
    console.error('❌ Error fetching tx receipt:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch transaction', error: error.message });
  }
});

/**
 * GET /api/tx/:hash/details
 * Enriched tx details: contract name, function, args, decoded events
 */
router.get('/:hash/details', authMiddleware, async (req, res) => {
  try {
    const { hash } = req.params as { hash: string };
    if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
      return res.status(400).json({ success: false, message: 'Invalid tx hash' });
    }
    const details = await BlockchainService.getTransactionDetails(hash);
    return res.json({ success: true, data: stringifyBigInt(details) });
  } catch (error: any) {
    console.error('❌ Error decoding tx:', error);
    return res.status(500).json({ success: false, message: 'Failed to decode transaction', error: error.message });
  }
});

export default router;
