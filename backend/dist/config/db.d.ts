declare class DatabaseConfig {
    private static instance;
    private isConnected;
    private constructor();
    static getInstance(): DatabaseConfig;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    getConnectionStatus(): boolean;
    healthCheck(): Promise<{
        status: string;
        message: string;
    }>;
}
export declare const dbConfig: DatabaseConfig;
export {};
//# sourceMappingURL=db.d.ts.map