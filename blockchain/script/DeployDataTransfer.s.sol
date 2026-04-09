// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/DataTransferAdjudicator.sol";

contract DeployDataTransfer is Script {
    function run() external {
        uint256 deployerPk = vm.envUint("SEPOLIA_PRIVATE_KEY");
        vm.startBroadcast(deployerPk);

        DataTransferAdjudicator adjudicator = new DataTransferAdjudicator();
        console.log("DataTransferAdjudicator deployed at:", address(adjudicator));

        vm.stopBroadcast();
    }
}
