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
const stringifyBigInt = (obj) => {
    if (obj === null || obj === undefined)
        return obj;
    if (typeof obj === 'bigint')
        return obj.toString();
    if (Array.isArray(obj))
        return obj.map(stringifyBigInt);
    if (typeof obj === 'object') {
        const result = {};
        for (const key in obj) {
            result[key] = stringifyBigInt(obj[key]);
        }
        return result;
    }
    return obj;
};
router.get('/:hash', authMiddleware, async (req, res) => {
    try {
        const { hash } = req.params;
        if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
            return res.status(400).json({ success: false, message: 'Invalid tx hash' });
        }
        const receipt = await blockchain_1.BlockchainService.verifyTransaction(hash);
        return res.json({ success: true, data: stringifyBigInt(receipt) });
    }
    catch (error) {
        console.error('❌ Error fetching tx receipt:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch transaction', error: error.message });
    }
});
router.get('/:hash/details', authMiddleware, async (req, res) => {
    try {
        const { hash } = req.params;
        if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
            return res.status(400).json({ success: false, message: 'Invalid tx hash' });
        }
        const details = await blockchain_1.BlockchainService.getTransactionDetails(hash);
        return res.json({ success: true, data: stringifyBigInt(details) });
    }
    catch (error) {
        console.error('❌ Error decoding tx:', error);
        return res.status(500).json({ success: false, message: 'Failed to decode transaction', error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=tx.js.map