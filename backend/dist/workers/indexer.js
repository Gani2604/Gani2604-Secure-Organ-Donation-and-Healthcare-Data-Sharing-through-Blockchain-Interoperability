"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startEventIndexer = startEventIndexer;
const blockchain_1 = require("../config/blockchain");
const logger_1 = require("../utils/logger");
const models_1 = require("../models");
const constants_1 = require("../config/constants");
const INDEX_STATE_ID = 'eventIndexer';
const POLL_INTERVAL_MS = parseInt(process.env.INDEXER_INTERVAL_MS || '5000');
const BLOCK_BATCH_SIZE = parseInt(process.env.INDEXER_BLOCK_BATCH || '100');
async function startEventIndexer() {
    try {
        const provider = blockchain_1.blockchainConfig.getProvider();
        const contracts = blockchain_1.blockchainConfig.getAllContracts();
        const contractEventMap = {
            DonorRegistry: [
                constants_1.CONTRACT_EVENTS.DONOR_REGISTERED,
                constants_1.CONTRACT_EVENTS.DONOR_VERIFIED,
                constants_1.CONTRACT_EVENTS.DONOR_ACTIVATED,
                constants_1.CONTRACT_EVENTS.DONOR_REVOKED
            ],
            OrganAllocation: [
                constants_1.CONTRACT_EVENTS.ORGAN_REQUEST_CREATED,
                constants_1.CONTRACT_EVENTS.ORGAN_MATCHED
            ],
            EHRRegistry: [
                constants_1.CONTRACT_EVENTS.EHR_UPLOADED,
                constants_1.CONTRACT_EVENTS.CONSENT_GRANTED,
                constants_1.CONTRACT_EVENTS.CONSENT_REVOKED
            ]
        };
        const latestBlock = await provider.getBlockNumber();
        let state = await models_1.IndexState.findById(INDEX_STATE_ID);
        if (!state) {
            state = new models_1.IndexState({ _id: INDEX_STATE_ID, lastProcessedBlock: latestBlock });
            await state.save();
            logger_1.logger.info(`🆕 Indexer state initialized at block ${latestBlock}`);
        }
        else {
            logger_1.logger.info(`🔁 Indexer resuming from block ${state.lastProcessedBlock}`);
        }
        let pollDelay = POLL_INTERVAL_MS;
        const MIN_DELAY = 2000;
        const MAX_DELAY = 30000;
        const backoff = () => {
            pollDelay = Math.min(Math.ceil(pollDelay * 1.5), MAX_DELAY);
        };
        const resetDelay = () => {
            pollDelay = POLL_INTERVAL_MS;
        };
        const poll = async () => {
            try {
                const currentBlock = await provider.getBlockNumber();
                let fromBlock = state.lastProcessedBlock + 1;
                let toBlock = Math.min(fromBlock + BLOCK_BATCH_SIZE - 1, currentBlock);
                const blockTimestampCache = new Map();
                if (toBlock < fromBlock) {
                    return;
                }
                let totalLogs = 0;
                for (const [name, contract] of Object.entries(contracts)) {
                    const events = contractEventMap[name];
                    if (!events || events.length === 0)
                        continue;
                    for (const evtName of events) {
                        try {
                            const filter = contract.filters?.[evtName]?.();
                            if (!filter)
                                continue;
                            const logs = await provider.getLogs({
                                address: contract.target,
                                topics: filter.topics,
                                fromBlock,
                                toBlock
                            });
                            for (const log of logs) {
                                try {
                                    const parsed = contract.interface.parseLog({
                                        topics: log.topics,
                                        data: log.data
                                    });
                                    if (!parsed || !parsed.fragment) {
                                        continue;
                                    }
                                    const args = {};
                                    parsed.fragment.inputs.forEach((inp, idx) => {
                                        const val = parsed.args?.[idx];
                                        args[inp.name || String(idx)] = typeof val === 'bigint' ? Number(val) : val;
                                    });
                                    const li = (log.logIndex ?? log.index);
                                    let eventTimestamp = blockTimestampCache.get(log.blockNumber);
                                    if (!eventTimestamp) {
                                        const block = await provider.getBlock(log.blockNumber);
                                        eventTimestamp = new Date(Number(block?.timestamp || 0) * 1000);
                                        blockTimestampCache.set(log.blockNumber, eventTimestamp);
                                    }
                                    await models_1.EventLog.updateOne({ txHash: log.transactionHash, logIndex: li }, {
                                        $setOnInsert: {
                                            contract: name,
                                            event: evtName,
                                            txHash: log.transactionHash,
                                            blockNumber: log.blockNumber,
                                            logIndex: li,
                                            timestamp: eventTimestamp,
                                            args
                                        }
                                    }, { upsert: true });
                                    totalLogs += 1;
                                }
                                catch (e) {
                                    logger_1.logger.warn(`⚠️ Failed to parse/store event ${evtName} from ${name}: ${e}`);
                                }
                            }
                        }
                        catch (e) {
                            logger_1.logger.warn(`⚠️ Log fetch failed for ${name}.${evtName}: ${e}`);
                        }
                    }
                }
                state.lastProcessedBlock = toBlock;
                await state.save();
                if (totalLogs > 0) {
                    logger_1.logger.info(`📥 Indexed ${totalLogs} events [blocks ${fromBlock}-${toBlock}]`);
                }
                resetDelay();
            }
            catch (err) {
                const anyErr = err;
                const msg = String(anyErr && anyErr.message ? anyErr.message : anyErr);
                if (msg.includes('ECONNRESET') || msg.includes('socket hang up')) {
                    logger_1.logger.warn(`⚠️ Indexer poll network error (${msg}). Backing off to ${pollDelay} ms`);
                    backoff();
                }
                else {
                    logger_1.logger.warn(`⚠️ Indexer poll error: ${msg}`);
                }
            }
            setTimeout(poll, pollDelay);
        };
        await poll();
        logger_1.logger.info('✅ Event indexer started');
    }
    catch (error) {
        logger_1.logger.warn(`⚠️ Event indexer not started: ${error}`);
    }
}
//# sourceMappingURL=indexer.js.map