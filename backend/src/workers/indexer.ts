import { blockchainConfig } from '../config/blockchain';
import { logger } from '../utils/logger';
import { EventLog, IndexState } from '../models';
import { CONTRACT_EVENTS } from '../config/constants';

type ContractMap = Record<string, ReturnType<typeof blockchainConfig.getContract>>;

const INDEX_STATE_ID = 'eventIndexer';
const POLL_INTERVAL_MS = parseInt(process.env.INDEXER_INTERVAL_MS || '5000');
const BLOCK_BATCH_SIZE = parseInt(process.env.INDEXER_BLOCK_BATCH || '100');

export async function startEventIndexer(): Promise<void> {
  try {
    const provider = blockchainConfig.getProvider();
    const contracts: ContractMap = blockchainConfig.getAllContracts() as any;

    const contractEventMap: Record<string, string[]> = {
      DonorRegistry: [
        CONTRACT_EVENTS.DONOR_REGISTERED,
        CONTRACT_EVENTS.DONOR_VERIFIED,
        CONTRACT_EVENTS.DONOR_ACTIVATED,
        CONTRACT_EVENTS.DONOR_REVOKED
      ],
      OrganAllocation: [
        CONTRACT_EVENTS.ORGAN_REQUEST_CREATED,
        CONTRACT_EVENTS.ORGAN_MATCHED
      ],
      EHRRegistry: [
        CONTRACT_EVENTS.EHR_UPLOADED,
        CONTRACT_EVENTS.CONSENT_GRANTED,
        CONTRACT_EVENTS.CONSENT_REVOKED
      ]
    };

    // initialize index state
    const latestBlock = await provider.getBlockNumber();
    let state = await IndexState.findById(INDEX_STATE_ID);
    if (!state) {
      // start from latest block so we only index new events
      state = new IndexState({ _id: INDEX_STATE_ID, lastProcessedBlock: latestBlock });
      await state.save();
      logger.info(`🆕 Indexer state initialized at block ${latestBlock}`);
    } else {
      logger.info(`🔁 Indexer resuming from block ${state.lastProcessedBlock}`);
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
        let fromBlock = state!.lastProcessedBlock + 1;
        let toBlock = Math.min(fromBlock + BLOCK_BATCH_SIZE - 1, currentBlock);
        const blockTimestampCache = new Map<number, Date>();

        if (toBlock < fromBlock) {
          return; // nothing to do
        }

        let totalLogs = 0;

        for (const [name, contract] of Object.entries(contracts)) {
          const events = contractEventMap[name];
          if (!events || events.length === 0) continue;

          for (const evtName of events) {
            try {
              const filter = (contract as any).filters?.[evtName]?.();
              if (!filter) continue;

              const logs = await provider.getLogs({
                address: (contract as any).target,
                topics: filter.topics,
                fromBlock,
                toBlock
              });

              for (const log of logs) {
                try {
                  const parsed = (contract as any).interface.parseLog({
                    topics: log.topics,
                    data: log.data
                  });

                  // In some environments/contracts, ethers may return an object without a fragment.
                  // This indicates the ABI couldn't confidently describe the log; skip quietly.
                  if (!parsed || !(parsed as any).fragment) {
                    continue;
                  }
                  const args: Record<string, any> = {};
                  (parsed as any).fragment.inputs.forEach((inp: any, idx: number) => {
                    const val = (parsed as any).args?.[idx];
                    args[inp.name || String(idx)] = typeof val === 'bigint' ? Number(val) : val;
                  });
                  const li = ((log as any).logIndex ?? (log as any).index) as number;

                  // Resolve canonical event timestamp from block time for reliable date filtering.
                  let eventTimestamp = blockTimestampCache.get(log.blockNumber);
                  if (!eventTimestamp) {
                    const block = await provider.getBlock(log.blockNumber);
                    eventTimestamp = new Date(Number(block?.timestamp || 0) * 1000);
                    blockTimestampCache.set(log.blockNumber, eventTimestamp);
                  }

                  await EventLog.updateOne(
                    { txHash: log.transactionHash, logIndex: li },
                    {
                      $setOnInsert: {
                        contract: name,
                        event: evtName,
                        txHash: log.transactionHash,
                        blockNumber: log.blockNumber,
                        logIndex: li,
                        timestamp: eventTimestamp,
                        args
                      }
                    },
                    { upsert: true }
                  );

                  totalLogs += 1;
                } catch (e) {
                  logger.warn(`⚠️ Failed to parse/store event ${evtName} from ${name}: ${e}`);
                }
              }
            } catch (e) {
              logger.warn(`⚠️ Log fetch failed for ${name}.${evtName}: ${e}`);
            }
          }
        }

        // update state
        state!.lastProcessedBlock = toBlock;
        await state!.save();
        if (totalLogs > 0) {
          logger.info(`📥 Indexed ${totalLogs} events [blocks ${fromBlock}-${toBlock}]`);
        }
        // success -> reset delay
        resetDelay();
      } catch (err) {
            const anyErr = err as any;
            const msg = String(anyErr && anyErr.message ? anyErr.message : anyErr);
        if (msg.includes('ECONNRESET') || msg.includes('socket hang up')) {
          logger.warn(`⚠️ Indexer poll network error (${msg}). Backing off to ${pollDelay} ms`);
          backoff();
        } else {
          logger.warn(`⚠️ Indexer poll error: ${msg}`);
        }
      }
      // schedule next run with dynamic delay
      setTimeout(poll, pollDelay);
    };

    // initial run; next runs are scheduled within poll()
    await poll();
    logger.info('✅ Event indexer started');
  } catch (error) {
    logger.warn(`⚠️ Event indexer not started: ${error}`);
  }
}
