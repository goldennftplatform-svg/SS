// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {OlympusCompanionsOnchain, CompanionRecord} from "./OlympusCompanionsOnchain.sol";

/// Direct-wallet diagnostics only. The production factory compiles the parent.
contract OlympusCompanionsDirectTest is OlympusCompanionsOnchain {
    constructor(address admin, address signer, string memory name, string memory ticker)
        OlympusCompanionsOnchain(admin, signer, name, ticker)
    {
        require(block.chainid == 11155111, "Sepolia only");
    }

    function publicMint(uint256 tokenId, bytes calldata metadata) external whenNotPaused returns (uint256) {
        address to = msg.sender;
        bytes32 orderHash = keccak256(abi.encode(to, tokenId));
        require(tokenId > 0 && tokenId <= MAX_SUPPLY, "invalid token");
        require(metadata.length > 0 && metadata.length <= 24575, "invalid metadata size");
        require(metadataRecord[tokenId] == address(0), "already minted");
        require(deliveryRecord[orderHash] == bytes32(0), "already delivered");
        deliveryRecord[orderHash] = keccak256(abi.encode(to, tokenId));
        metadataRecord[tokenId] = address(new CompanionRecord(metadata));
        _safeMint(to, tokenId);
        emit Delivered(orderHash, to, tokenId);
        return tokenId;
    }
}
