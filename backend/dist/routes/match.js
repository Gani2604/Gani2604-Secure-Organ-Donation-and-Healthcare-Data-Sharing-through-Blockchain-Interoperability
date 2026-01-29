"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const devAuth_1 = require("../middleware/devAuth");
const blockchain_1 = require("../utils/blockchain");
const router = express_1.default.Router();
const authMiddleware = process.env.NODE_ENV === 'development' ? devAuth_1.devAuthBypass : auth_1.authenticate;
router.post('/propose', authMiddleware, async (req, res) => {
    try {
        const { requestId, donorAddress } = req.body;
        if (requestId === undefined || !donorAddress) {
            return res.status(400).json({ success: false, message: 'requestId and donorAddress are required' });
        }
        const score = 80 + Math.floor(Math.random() * 20);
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
    }
    catch (error) {
        console.error('❌ Error proposing match:', error);
        return res.status(500).json({ success: false, message: 'Failed to propose match', error: error.message });
    }
});
router.post('/approve', authMiddleware, async (req, res) => {
    try {
        const { requestId, donorAddress, adminAddress } = req.body;
        if (requestId === undefined || !donorAddress || !adminAddress) {
            return res.status(400).json({ success: false, message: 'requestId, donorAddress and adminAddress are required' });
        }
        const result = await blockchain_1.BlockchainService.matchOrganOnChain(Number(requestId), donorAddress, adminAddress);
        return res.json({ success: true, message: 'Match approved and submitted on-chain', data: result });
    }
    catch (error) {
        console.error('❌ Error approving match:', error);
        return res.status(500).json({ success: false, message: 'Failed to approve match', error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=match.js.map