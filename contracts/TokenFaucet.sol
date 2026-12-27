// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title TokenFaucet
/// @notice Gives out a fixed amount of one ERC-20 token per address, once every `cooldown` seconds.
/// @dev Meant for test tokens. A limit per address is easy to get around with new addresses, so do not
///      use this to guard anything of value. The owner can change the amount and cooldown and take tokens back.
contract TokenFaucet is Ownable2Step {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    uint256 public dripAmount;
    uint256 public cooldown;

    /// @dev 0 means "never dripped". The first drip is always allowed.
    mapping(address => uint256) public lastDrip;

    event Dripped(address indexed to, uint256 amount);
    event DripChanged(uint256 dripAmount, uint256 cooldown);
    event Withdrawn(address indexed to, uint256 amount);

    error TooSoon(uint256 secondsLeft);
    error FaucetEmpty(uint256 balance, uint256 needed);
    error ZeroAmount();
    error ZeroAddress();

    constructor(IERC20 token_, uint256 dripAmount_, uint256 cooldown_, address owner_) Ownable(owner_) {
        if (address(token_) == address(0)) revert ZeroAddress();
        if (dripAmount_ == 0) revert ZeroAmount();
        token = token_;
        dripAmount = dripAmount_;
        cooldown = cooldown_;
        emit DripChanged(dripAmount_, cooldown_);
    }

    /// @notice Get `dripAmount` tokens, if your cooldown has passed.
    function drip() external {
        uint256 last = lastDrip[msg.sender];
        if (last != 0 && block.timestamp < last + cooldown) revert TooSoon(last + cooldown - block.timestamp);

        uint256 amount = dripAmount;
        uint256 bal = token.balanceOf(address(this));
        if (bal < amount) revert FaucetEmpty(bal, amount);

        lastDrip[msg.sender] = block.timestamp;
        token.safeTransfer(msg.sender, amount);
        emit Dripped(msg.sender, amount);
    }

    /// @notice Seconds until `user` can drip again (0 means now).
    function secondsUntilNextDrip(address user) public view returns (uint256) {
        uint256 last = lastDrip[user];
        if (last == 0 || block.timestamp >= last + cooldown) return 0;
        return last + cooldown - block.timestamp;
    }

    /// @notice Change how much is given and how often. Applies to the next drip, even for people already waiting.
    function setDrip(uint256 dripAmount_, uint256 cooldown_) external onlyOwner {
        if (dripAmount_ == 0) revert ZeroAmount();
        dripAmount = dripAmount_;
        cooldown = cooldown_;
        emit DripChanged(dripAmount_, cooldown_);
    }

    /// @notice Take tokens out of the faucet.
    function withdraw(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        token.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }
}
