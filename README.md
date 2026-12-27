# Testnet Faucet

A token faucet for Base Sepolia: a small contract that gives out a test ERC-20 token, once per address per cooldown, plus a test token, tests, a deploy script, CI and a one-file web page.

Use it to give testers tokens for your own dApp or game without sending them by hand.

## What is inside

- `FaucetToken.sol`: a plain ERC-20 for testing. The whole supply is minted once to the deployer.
- `TokenFaucet.sol`: `drip()` sends `dripAmount` of the token to the caller if their cooldown has passed. The owner (two-step ownership) can change the amount and cooldown and take tokens back. It works with any ERC-20, so you can point it at a token you already have.
- `frontend/index.html`: connect a wallet, see your balance, the amount per request and what is left, press the button, and add the token to your wallet.

## Quick start

```bash
npm install
npm test
```

Deploy to Base Sepolia (a throwaway wallet with a little test ETH):

```bash
cp .env.example .env     # add PRIVATE_KEY
npm run deploy:sepolia
```

The script deploys the token and the faucet, and sends 500,000 tokens into the faucet. Names, amounts and the cooldown are constants at the top of `scripts/deploy.js`. Paste the printed `TokenFaucet` address into `FAUCET_ADDRESS` in `frontend/index.html` and open the page. Never commit `.env`; it is in `.gitignore`.

To refill, send more of the token to the faucet address. To change the rules, call `setDrip(amount, cooldown)` from the owner wallet.

## Notes and limits

- **For testnets only.** The limit is per address and anyone can make new addresses, so it cannot stop a determined person from draining the faucet. Keep the amount small, and do not use it to protect anything of value.
- **It gives out ERC-20 tokens, not ETH.** Gas for the claim itself still has to come from somewhere, so users need a little Sepolia ETH (from a public ETH faucet) to press the button.
- **Changing the rules affects everyone.** A new cooldown applies to people who are already waiting.
- **Fee-on-transfer or rebasing tokens** are not supported.
- **Not audited.** 13 tests cover the cooldown, empty faucet, owner functions, zero values and two-step ownership. Review it before relying on it.
- The page was checked in a browser against a local Hardhat node with a mock wallet (first claim, claim too soon, claim after the cooldown, empty faucet, add token to wallet), not with a real wallet on Base Sepolia. There is no automated UI test in the repo.
- Optional: set `BUILDER_CODE` in the page to add a Base Builder Code (ERC-8021) to the transactions.

## License

MIT
