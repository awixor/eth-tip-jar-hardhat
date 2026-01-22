// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract TipJar {
    address public immutable owner;
    uint256 public totalTips;

    event NewTip(address indexed from, uint256 amount, string message);

    constructor() {
        owner = msg.sender;
    }

    function tip(string memory _message) public payable {
        require(msg.value > 0, "You cannot tip 0 ETH");

        totalTips += msg.value;
        emit NewTip(msg.sender, msg.value, _message);
    }

    function withdraw() public {
        require(msg.sender == owner, "Only the owner can withdraw");

        uint256 balance = address(this).balance;
        (bool success, ) = owner.call{value: balance}("");
        require(success, "Withdrawal failed");
    }
}
