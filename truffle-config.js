const HDWalletProvider = require('@truffle/hdwallet-provider');

// Replace with your actual mnemonic and Infura project ID for testnet deployment
const mnemonic = process.env.MNEMONIC || 'your twelve word mnemonic here';
const infuraProjectId = process.env.INFURA_PROJECT_ID || 'your-infura-project-id';

module.exports = {
  /**
   * Networks define how you connect to your ethereum client and let you set the
   * defaults web3 uses to send transactions. If you don't specify one truffle
   * will spin up a development blockchain for you on port 9545 when you
   * run `develop` or `test`. You can ask a truffle command to use a specific
   * network from the command line, e.g
   *
   * $ truffle test --network <network-name>
   */
  networks: {
    // Development network (Ganache CLI)
    development: {
      host: "127.0.0.1",     // Localhost (default: none)
      port: 8545,            // Ganache CLI port
      network_id: "*",       // Any network (default: none)
      gas: 6721975,          // Gas limit used for deploys
      gasPrice: 20000000000, // 20 gwei (in wei)
      confirmations: 0,      // # of confirmations to wait between deployments
      timeoutBlocks: 200,    // # of blocks before a deployment times out
      skipDryRun: true       // Skip dry run before migrations
    },

    // Ganache GUI (Workspace with network ID 5777)
    ganache_gui: {
      host: "127.0.0.1",
      port: 7545,            // Ganache GUI default port
      network_id: 5777,      // Ganache GUI workspace network ID
      gas: 6721975,          // Gas limit used for deploys
      gasPrice: 20000000000, // 20 gwei (in wei)
      confirmations: 0,      // # of confirmations to wait between deployments
      timeoutBlocks: 200,    // # of blocks before a deployment times out
      skipDryRun: true,      // Skip dry run before migrations
      from: "0x31f29a8490C37b3AB3831a9CE8c8964482D79668"  // Admin account for deployment
    },

    // Ganache CLI (port 8545)
    ganache: {
      host: "127.0.0.1",
      port: 8545,
      network_id: "*",
      gas: 6721975,
      gasPrice: 20000000000,
      confirmations: 0,
      timeoutBlocks: 200,
      skipDryRun: true
    },

    // Sepolia Testnet
    sepolia: {
      provider: () => new HDWalletProvider({
        mnemonic: mnemonic,
        providerOrUrl: `https://sepolia.infura.io/v3/${infuraProjectId}`,
        numberOfAddresses: 10,
        shareNonce: true,
        derivationPath: "m/44'/60'/0'/0/"
      }),
      network_id: 11155111,  // Sepolia network id
      gas: 4000000,          // Gas limit
      gasPrice: 10000000000, // 10 gwei
      confirmations: 2,      // # of confirmations to wait between deployments
      timeoutBlocks: 200,    // # of blocks before a deployment times out
      skipDryRun: false,     // Skip dry run before migrations
      networkCheckTimeout: 1000000,
      timeoutBlocks: 200
    },

    // Goerli Testnet (backup)
    goerli: {
      provider: () => new HDWalletProvider({
        mnemonic: mnemonic,
        providerOrUrl: `https://goerli.infura.io/v3/${infuraProjectId}`,
        numberOfAddresses: 10,
        shareNonce: true,
        derivationPath: "m/44'/60'/0'/0/"
      }),
      network_id: 5,         // Goerli network id
      gas: 4000000,
      gasPrice: 10000000000,
      confirmations: 2,
      timeoutBlocks: 200,
      skipDryRun: false,
      networkCheckTimeout: 1000000
    }
  },

  // Set default mocha options here, use special reporters, etc.
  mocha: {
    timeout: 100000,
    reporter: 'spec',
    useColors: true,
    bail: false,
    enableTimeouts: true,
    grep: undefined,
    ignoreLeaks: false,
    forbidOnly: false
  },

  // Configure your compilers
  compilers: {
    solc: {
      version: "0.8.19",    // Fetch exact version from solc-bin
      settings: {          // See the solidity docs for advice about optimization and evmVersion
        optimizer: {
          enabled: true,
          runs: 200
        },
        evmVersion: "london", // Use London EVM version for better compatibility
        viaIR: false,
        outputSelection: {
          "*": {
            "*": ["*"]
          }
        }
      }
    }
  },

  // Truffle DB is currently disabled by default; to enable it, change enabled:
  // false to enabled: true. The default storage location can also be
  // overridden by specifying the adapter settings, as shown in the commented code below.
  //
  // NOTE: It is not possible to migrate your contracts to truffle DB and you should
  // make a backup of your artifacts to a safe location before enabling this feature.
  //
  // After you backed up your artifacts you can utilize db by running migrate as follows:
  // $ truffle migrate --reset --compile-all
  //
  // db: {
  //   enabled: false,
  //   host: "127.0.0.1",
  //   adapter: {
  //     name: "sqlite",
  //     settings: {
  //       directory: ".db"
  //     }
  //   }
  // }

  // Truffle Dashboard (optional)
  dashboard: {
    port: 24012,
    host: "localhost"
  },

  // Plugin configuration
  plugins: [
    'truffle-plugin-verify'
  ],

  // API keys for contract verification (optional)
  api_keys: {
    etherscan: process.env.ETHERSCAN_API_KEY || 'your-etherscan-api-key'
  }
};