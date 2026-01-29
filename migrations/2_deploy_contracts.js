// DISABLED to avoid duplicate deployments that cause address mismatches.
// This migration has been intentionally turned into a no-op. Use
// 2_deploy_contracts_with_roles.js as the single source of deployments.

module.exports = async function (deployer, network, accounts) {
  console.log("⚠️  Skipping 2_deploy_contracts.js (disabled to prevent duplicate deployments)");
};