import express from 'express';
import { authenticate } from '../middleware/auth';
import { devAuthBypass } from '../middleware/devAuth';
import { BlockchainService } from '../utils/blockchain';

const router = express.Router();

// Use dev auth bypass in development mode
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuthBypass : authenticate;

/**
 * POST /api/match/propose
 * Propose a match between a request and a donor (off-chain scoring)
 */
router.post('/propose', authMiddleware, async (req, res) => {
  try {
    const { requestId, donorAddress } = req.body;
    if (requestId === undefined || !donorAddress) {
      return res.status(400).json({ success: false, message: 'requestId and donorAddress are required' });
    }

    // Basic mock scoring; in future combine blood type, distance, HLA, age, etc.
    const score = 80 + Math.floor(Math.random() * 20); // 80-99
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    return res.json({
      success: true,
      data: {
        requestId,
        donorAddress: donorAddress.toLowerCase(),
        compatibilityScore: score,
        rationale: 'Preliminary compatibility based on demo heuristic',
        expiresAt
      }
    });
  } catch (error: any) {
    console.error('❌ Error proposing match:', error);
    return res.status(500).json({ success: false, message: 'Failed to propose match', error: error.message });
  }
});

/**
 * POST /api/match/approve
 * Approve and execute a match on-chain (admin only in contract)
 */
router.post('/approve', authMiddleware, async (req, res) => {
  try {
    const { requestId, donorAddress, adminAddress } = req.body;
    if (requestId === undefined || !donorAddress || !adminAddress) {
      return res.status(400).json({ success: false, message: 'requestId, donorAddress and adminAddress are required' });
    }

    const result = await BlockchainService.matchOrganOnChain(Number(requestId), donorAddress, adminAddress);
    return res.json({ success: true, message: 'Match approved and submitted on-chain', data: result });
  } catch (error: any) {
    console.error('❌ Error approving match:', error);
    return res.status(500).json({ success: false, message: 'Failed to approve match', error: error.message });
  }
});

export default router;
