"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.devAuthBypass = void 0;
const devAuthBypass = (req, res, next) => {
    if (process.env.NODE_ENV === 'development') {
        console.log('⚠️ DEV MODE: Bypassing authentication for', req.path);
        next();
        return;
    }
    res.status(401).json({
        success: false,
        message: 'Authentication required'
    });
};
exports.devAuthBypass = devAuthBypass;
//# sourceMappingURL=devAuth.js.map