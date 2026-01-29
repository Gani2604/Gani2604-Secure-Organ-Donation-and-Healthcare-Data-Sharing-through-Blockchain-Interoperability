import mongoose, { Document } from 'mongoose';
export interface IIndexState extends Document {
    _id: string;
    lastProcessedBlock: number;
    updatedAt: Date;
}
export declare const IndexState: mongoose.Model<IIndexState, {}, {}, {}, mongoose.Document<unknown, {}, IIndexState, {}, {}> & IIndexState & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=IndexState.d.ts.map