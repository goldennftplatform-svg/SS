// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {OlympusCompanionsOnchain} from "./OlympusCompanionsOnchain.sol";

/// Local-only ESIP-3 rehearsal. Creation attempts are indexed independently
/// of ERC-721 ownership; a successful EVM receipt cannot prove indexing.
contract EthscriptionsRehearsal is OlympusCompanionsOnchain {
    event ethscriptions_protocol_CreateEthscription(address indexed initialOwner, string contentURI);

    constructor(address admin, address signer, string memory name, string memory ticker)
        OlympusCompanionsOnchain(admin, signer, name, ticker)
    {
        require(block.chainid == 31337, "local rehearsal only");
    }

    function _update(address to, uint256 tokenId, address auth) internal override returns (address from) {
        from = super._update(to, tokenId, auth);
        // Emit before the ERC-721 receiver callback, and only at initial mint.
        if (from == address(0)) emit ethscriptions_protocol_CreateEthscription(to, tokenURI(tokenId));
    }
}
