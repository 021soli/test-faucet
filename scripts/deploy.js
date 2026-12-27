const hre = require('hardhat');

// Edit these three if you like.
const TOKEN_NAME = 'Test Token';
const TOKEN_SYMBOL = 'TEST';
const SUPPLY = '1000000';          // whole tokens, minted to you
const DRIP = '100';                // whole tokens per request
const COOLDOWN_SECONDS = 24 * 3600;
const FUND_WITH = '500000';        // whole tokens you send into the faucet

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const { parseUnits } = hre.ethers;
  console.log(`Deploying on ${hre.network.name} from ${deployer.address}`);

  const token = await (await hre.ethers.getContractFactory('FaucetToken'))
    .deploy(TOKEN_NAME, TOKEN_SYMBOL, parseUnits(SUPPLY, 18), deployer.address);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();

  const faucet = await (await hre.ethers.getContractFactory('TokenFaucet'))
    .deploy(tokenAddress, parseUnits(DRIP, 18), COOLDOWN_SECONDS, deployer.address);
  await faucet.waitForDeployment();
  const faucetAddress = await faucet.getAddress();

  await (await token.transfer(faucetAddress, parseUnits(FUND_WITH, 18))).wait();

  console.log('FaucetToken :', tokenAddress);
  console.log('TokenFaucet :', faucetAddress);
  console.log('\n1. Paste the TokenFaucet address into FAUCET_ADDRESS in frontend/index.html');
  console.log('2. Verify on BaseScan:');
  console.log(`   npx hardhat verify --network ${hre.network.name} ${tokenAddress} "${TOKEN_NAME}" "${TOKEN_SYMBOL}" ${parseUnits(SUPPLY, 18)} ${deployer.address}`);
  console.log(`   npx hardhat verify --network ${hre.network.name} ${faucetAddress} ${tokenAddress} ${parseUnits(DRIP, 18)} ${COOLDOWN_SECONDS} ${deployer.address}`);
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
