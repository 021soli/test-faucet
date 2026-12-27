const { expect } = require('chai');
const { ethers } = require('hardhat');
const { time } = require('@nomicfoundation/hardhat-network-helpers');

const DRIP = ethers.parseUnits('100', 18);
const COOLDOWN = 24 * 3600;

describe('TokenFaucet', () => {
  let token, faucet, owner, alice, bob;

  beforeEach(async () => {
    [owner, alice, bob] = await ethers.getSigners();
    token = await (await ethers.getContractFactory('FaucetToken')).deploy('Test Token', 'TEST', ethers.parseUnits('1000000', 18), owner.address);
    faucet = await (await ethers.getContractFactory('TokenFaucet')).deploy(await token.getAddress(), DRIP, COOLDOWN, owner.address);
    await token.transfer(await faucet.getAddress(), ethers.parseUnits('1000', 18));
  });

  it('is set up with the values it was given', async () => {
    expect(await faucet.token()).to.equal(await token.getAddress());
    expect(await faucet.dripAmount()).to.equal(DRIP);
    expect(await faucet.cooldown()).to.equal(BigInt(COOLDOWN));
    expect(await faucet.owner()).to.equal(owner.address);
  });

  it('gives tokens on the first call and emits an event', async () => {
    await expect(faucet.connect(alice).drip()).to.emit(faucet, 'Dripped').withArgs(alice.address, DRIP);
    expect(await token.balanceOf(alice.address)).to.equal(DRIP);
    expect(await faucet.secondsUntilNextDrip(alice.address)).to.be.greaterThan(0n);
  });

  it('a second call inside the cooldown reverts with the time left', async () => {
    await faucet.connect(alice).drip();
    await expect(faucet.connect(alice).drip()).to.be.revertedWithCustomError(faucet, 'TooSoon');
    await time.increase(COOLDOWN - 100);
    await expect(faucet.connect(alice).drip()).to.be.revertedWithCustomError(faucet, 'TooSoon');
  });

  it('works again once the cooldown has passed', async () => {
    await faucet.connect(alice).drip();
    await time.increase(COOLDOWN);
    expect(await faucet.secondsUntilNextDrip(alice.address)).to.equal(0n);
    await faucet.connect(alice).drip();
    expect(await token.balanceOf(alice.address)).to.equal(DRIP * 2n);
  });

  it('cooldown is per address', async () => {
    await faucet.connect(alice).drip();
    await faucet.connect(bob).drip();
    expect(await token.balanceOf(bob.address)).to.equal(DRIP);
    expect(await faucet.secondsUntilNextDrip(owner.address)).to.equal(0n);
  });

  it('reverts with FaucetEmpty when it cannot pay, and a refill fixes it', async () => {
    await faucet.withdraw(owner.address, await token.balanceOf(await faucet.getAddress()));
    await expect(faucet.connect(alice).drip()).to.be.revertedWithCustomError(faucet, 'FaucetEmpty').withArgs(0n, DRIP);
    await token.transfer(await faucet.getAddress(), DRIP);
    await faucet.connect(alice).drip();
    expect(await token.balanceOf(alice.address)).to.equal(DRIP);
  });

  it('a failed drip does not start the cooldown', async () => {
    await faucet.withdraw(owner.address, await token.balanceOf(await faucet.getAddress()));
    await expect(faucet.connect(alice).drip()).to.be.reverted;
    expect(await faucet.lastDrip(alice.address)).to.equal(0n);
  });

  it('the owner can change the amount and cooldown, others cannot', async () => {
    await expect(faucet.connect(alice).setDrip(1n, 1n)).to.be.revertedWithCustomError(faucet, 'OwnableUnauthorizedAccount');
    await expect(faucet.setDrip(5n, 60n)).to.emit(faucet, 'DripChanged').withArgs(5n, 60n);
    await faucet.connect(alice).drip();
    expect(await token.balanceOf(alice.address)).to.equal(5n);
    await expect(faucet.setDrip(0n, 60n)).to.be.revertedWithCustomError(faucet, 'ZeroAmount');
  });

  it('a cooldown of 0 allows dripping every time', async () => {
    await faucet.setDrip(DRIP, 0n);
    await faucet.connect(alice).drip();
    await faucet.connect(alice).drip();
    expect(await token.balanceOf(alice.address)).to.equal(DRIP * 2n);
  });

  it('only the owner can withdraw, and not to the zero address', async () => {
    await expect(faucet.connect(alice).withdraw(alice.address, 1n)).to.be.revertedWithCustomError(faucet, 'OwnableUnauthorizedAccount');
    await expect(faucet.withdraw(ethers.ZeroAddress, 1n)).to.be.revertedWithCustomError(faucet, 'ZeroAddress');
    await expect(faucet.withdraw(bob.address, 10n)).to.emit(faucet, 'Withdrawn').withArgs(bob.address, 10n);
    expect(await token.balanceOf(bob.address)).to.equal(10n);
  });

  it('constructor rejects a zero token and a zero amount', async () => {
    const F = await ethers.getContractFactory('TokenFaucet');
    await expect(F.deploy(ethers.ZeroAddress, DRIP, 1, owner.address)).to.be.revertedWithCustomError(F, 'ZeroAddress');
    await expect(F.deploy(await token.getAddress(), 0, 1, owner.address)).to.be.revertedWithCustomError(F, 'ZeroAmount');
  });

  it('ownership moves in two steps', async () => {
    await faucet.transferOwnership(alice.address);
    expect(await faucet.owner()).to.equal(owner.address);
    await faucet.connect(alice).acceptOwnership();
    expect(await faucet.owner()).to.equal(alice.address);
  });

  it('does not accept ETH', async () => {
    await expect(owner.sendTransaction({ to: await faucet.getAddress(), value: 1n })).to.be.reverted;
  });
});
