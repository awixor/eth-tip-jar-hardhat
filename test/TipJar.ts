import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";

describe("TipJar", async function () {
  const { viem } = await network.connect();
  const publicClient = await viem.getPublicClient();

  it("Should initialize with the deployer as owner", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const [owner] = await viem.getWalletClients();
    const contractOwner = (await tipJar.read.owner()) as `0x${string}`;

    assert.equal(
      contractOwner.toLowerCase(),
      owner.account.address.toLowerCase(),
      "Deployer should be the owner",
    );
  });

  it("Should accept tips and emit NewTip event", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const [tipper] = await viem.getWalletClients();
    const tipAmount = 1n * 10n ** 18n; // 1 ETH
    const message = "Great work!";
    const deploymentBlockNumber = await publicClient.getBlockNumber();

    await tipJar.write.tip([message], {
      value: tipAmount,
      account: tipper.account,
    });

    const events = await publicClient.getContractEvents({
      address: tipJar.address,
      abi: tipJar.abi,
      eventName: "NewTip",
      fromBlock: deploymentBlockNumber,
      strict: true,
    });

    assert.equal(events.length, 1, "Should emit exactly one NewTip event");
    const args = events[0].args as any;
    assert.equal(
      args.from.toLowerCase(),
      tipper.account.address.toLowerCase(),
      "Tipper address should match event from address",
    );
    assert.equal(args.amount, tipAmount);
    assert.equal(args.message, message);
  });

  it("Should accumulate totalTips correctly", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const [tipper1, tipper2] = await viem.getWalletClients();

    const tip1 = 1n * 10n ** 18n; // 1 ETH
    const tip2 = 2n * 10n ** 18n; // 2 ETH

    await tipJar.write.tip(["Tip 1"], {
      value: tip1,
      account: tipper1.account,
    });

    await tipJar.write.tip(["Tip 2"], {
      value: tip2,
      account: tipper2.account,
    });

    const totalTips = await tipJar.read.totalTips();

    assert.equal(
      totalTips,
      tip1 + tip2,
      "Total tips should match sum of all tips",
    );
  });

  it("Should reject tips with 0 ETH", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const [tipper] = await viem.getWalletClients();

    try {
      await tipJar.write.tip(["Invalid tip"], {
        value: 0n,
        account: tipper.account,
      });
      assert.fail("Should have reverted with 'You cannot tip 0 ETH'");
    } catch (error: unknown) {
      assert(
        error instanceof Error &&
          error.message.includes("You cannot tip 0 ETH"),
        "Should revert with correct error message",
      );
    }
  });

  it("Only owner can withdraw funds", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const [owner, nonOwner] = await viem.getWalletClients();
    const tipAmount = 1n * 10n ** 18n;

    await tipJar.write.tip(["Test tip"], {
      value: tipAmount,
      account: owner.account,
    });

    try {
      await tipJar.write.withdraw({
        account: nonOwner.account,
      } as any);
      assert.fail("Should have reverted");
    } catch (error: unknown) {
      assert(
        error instanceof Error &&
          error.message.includes("Only the owner can withdraw"),
        "Should revert with correct error message",
      );
    }
  });

  it("Owner can withdraw all accumulated tips", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const [owner, tipper] = await viem.getWalletClients();
    const tipAmount = 1n * 10n ** 18n;

    const initialBalance = await publicClient.getBalance({
      address: owner.account.address,
    });

    await tipJar.write.tip(["Test tip"], {
      value: tipAmount,
      account: tipper.account,
    });

    const contractBalance = await publicClient.getBalance({
      address: tipJar.address,
    });
    assert.equal(
      contractBalance,
      tipAmount,
      "Contract should hold the tipped amount",
    );

    const withdrawTx = await tipJar.write.withdraw();
    const receipt = await publicClient.getTransactionReceipt({
      hash: withdrawTx,
    });

    const finalContractBalance = await publicClient.getBalance({
      address: tipJar.address,
    });
    assert.equal(
      finalContractBalance,
      0n,
      "Contract should be empty after withdrawal",
    );

    const finalBalance = await publicClient.getBalance({
      address: owner.account.address,
    });
    assert(
      finalBalance > initialBalance,
      "Owner balance should increase after withdrawal",
    );
  });

  it("Should handle multiple tips from different addresses", async function () {
    const tipJar = await viem.deployContract("TipJar");
    const wallets = await viem.getWalletClients();
    const tips: bigint[] = [];

    for (let i = 0; i < 3; i++) {
      const tipAmount = (BigInt(i) + 1n) * 10n ** 17n; // 0.1, 0.2, 0.3 ETH
      tips.push(tipAmount);

      await tipJar.write.tip([`Tip ${i + 1}`], {
        value: tipAmount,
        account: wallets[i].account,
      });
    }

    const totalTips = await tipJar.read.totalTips();
    const expectedTotal = tips.reduce((acc, tip) => acc + tip, 0n);
    assert.equal(
      totalTips,
      expectedTotal,
      "Total tips should match sum of all individual tips",
    );
  });
});
