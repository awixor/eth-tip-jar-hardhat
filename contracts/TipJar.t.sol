// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./TipJar.sol";

contract TipJarTest {
    TipJar tipJar;

    function setUp() public {
        tipJar = new TipJar();
    }

    function test_InitialTotalTipsIsZero() public view {
        if (tipJar.totalTips() != 0) revert("Should be zero");
    }

    function test_AcceptsTips() public {
        tipJar.tip{value: 1 ether}("First tip!");
        if (tipJar.totalTips() != 1 ether) revert("Tip failed");
    }
}
