declare class MedLinkServer {
    private app;
    private httpServer;
    private port;
    constructor();
    private initializeMiddleware;
    private initializeRoutes;
    private initializeErrorHandling;
    private healthCheck;
    private apiInfo;
    private rootEndpoint;
    private initializeConnections;
    start(): Promise<void>;
    private setupGracefulShutdown;
}
export default MedLinkServer;
//# sourceMappingURL=server.d.ts.map