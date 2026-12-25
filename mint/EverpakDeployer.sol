// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {OlympusCompanionsOnchain} from "./OlympusCompanionsOnchain.sol";

/// Vanity deployer: contract name on-chain is "Everpak Deployer" (EverpakDeployer).
/// Deploys OlympusCompanionsOnchain so the deployment transaction is attributable to EverpakDeployer.
contract EverpakDeployer {
    event Deployed(address indexed collection, address indexed admin, address indexed attestor, string name, string ticker);

    function deploy(address admin, address attestor, string calldata name, string calldata ticker) external returns (address collection) {
        OlympusCompanionsOnchain nft = new OlympusCompanionsOnchain(admin, attestor, name, ticker);
        collection = address(nft);
        emit Deployed(collection, admin, attestor, name, ticker);
    }
}
