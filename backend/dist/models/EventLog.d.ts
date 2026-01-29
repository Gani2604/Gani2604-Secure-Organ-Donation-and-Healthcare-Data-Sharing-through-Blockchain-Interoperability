import mongoose, { Document } from 'mongoose';
export interface IEventLog extends Document {
    contract: string;
    event: string;
    txHash: string;
    blockNumber: number;
    logIndex: number;
    args: Record<string, any>;
    timestamp?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export declare const EventLog: mongoose.Model<IEventLog, {}, {}, {}, mongoose.Document<unknown, {}, IEventLog, {}, {}> & IEventLog & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=EventLog.d.ts.map