# Secure Organ Donation and Healthcare Datasharing through Blockchain Interoperability

>A decentralized application (DApp) for managing organ donation workflows, built with Ethereum smart contracts (Truffle), a Node.js backend, and a TypeScript/React frontend.

## Features
- Smart contracts for access control, donor registry, EHR registry, and organ allocation.
- Backend utilities and scripts for migration, role grants, and testing data generation.
- Frontend (Vite + React + TypeScript) for interacting with the blockchain and viewing events.
- ZKP-related tooling and tests included in the `zkp/` and `test/` folders.

## Repository layout
- `contracts/` — Solidity contracts (AccessControl, DonorRegistry, EHRRegistry, OrganAllocation, etc.)
- `migrations/` — Truffle migrations
- `backend/` — Node.js scripts, migration helpers, and utilities
- `frontend/` — Vite + React frontend app and blockchain integration code
- `build/contracts/` — Compiled contract artifacts (generated)
- `scripts/` and `test/` — helper scripts and tests
- `zkp/` — zero-knowledge proof implementation and helpers

## Requirements
- Node.js (v16+ recommended) and npm or pnpm
- Truffle (for migrations and tests) and a local Ethereum node (Ganache / Hardhat node / geth)

## Quick Start
1. Clone the repository locally (or if already cloned, skip this):

```bash
git clone <your-repo-url>
cd OrganDonationDApp
```

2. Install dependencies (root, backend, and frontend):

```bash
npm install
cd backend && npm install && cd ../frontend && npm install && cd ..
```

3. Start a local blockchain (Ganache recommended). If you use Ganache UI or CLI, ensure it's running and note the RPC URL (default http://127.0.0.1:7545).

4. Compile and migrate contracts using Truffle:

```bash
npx truffle compile
npx truffle migrate --network development
```

5. Run backend helper scripts (examples):

```bash
cd backend
node create-test-donors-bidirectional.js
node grant-doctor-role.js
```

6. Run the frontend (Vite):

```bash
cd frontend
npm run dev
```

Open the frontend at the local dev URL shown by Vite.

## Testing
- Run Truffle tests:

```bash
npx truffle test
```

- There are additional integration and ZKP test scripts in `test/` and `zkp/` — inspect the guides in `Guide documets/` for ZKP-specific instructions.

## Deployment notes
- The repository contains `truffle-config.js` and deployment scripts; adapt network configs before deploying to testnet or mainnet.
- Save deployed contract addresses and ABI outputs (the `frontend/deployment-info.json` is used by the frontend).

## Useful scripts and docs
- See `backend/README.md` (if present) and `Guide documets/` for detailed developer guides, deployment checklists, and ZKP integration docs.

## Contributing
- Open an issue or PR describing changes.
- Follow existing code style (TypeScript for frontend/backend utilities where used).

## License
This project is provided as-is; add a license file if you intend to publish. Suggested: MIT.

----
If you want, I can also: set up a `LICENSE` file, create a concise repository description for GitHub, or create a release checklist. Tell me which next step you'd like.
