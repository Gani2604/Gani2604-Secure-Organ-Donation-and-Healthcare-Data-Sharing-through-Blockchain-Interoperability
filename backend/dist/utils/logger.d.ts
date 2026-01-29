import winston from 'winston';
export declare const logger: winston.Logger;
export declare const morganFormat: string;
export declare const logContext: {
    blockchain: (message: string, txHash?: string, gasUsed?: string) => void;
    auth: (message: string, walletAddress?: string, success?: boolean) => void;
    api: (method: string, endpoint: string, statusCode: number, responseTime: number, userAddress?: string) => void;
    security: (event: string, severity: "low" | "medium" | "high" | "critical", details?: any) => void;
    database: (operation: string, collection: string, success: boolean, details?: any) => void;
    performance: (metric: string, value: number, unit: string) => void;
};
//# sourceMappingURL=logger.d.ts.map