// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// RH deployment template. The trusted payment attestor is off chain.
contract OlympusCompanions is ERC721, EIP712, Ownable2Step, Pausable {
    uint256 public constant MAX_SUPPLY = 2222;
    bytes32 private constant MINT_TYPE = keccak256(
        "Mint(string orderId,address recipient,uint256 tokenId,uint256 nonce)"
    );
    address public attestor;
    string private metadataRoot;
    mapping(bytes32 => bytes32) public deliveryRecord;
    mapping(uint256 => bool) public usedNonce;
    event Delivered(bytes32 indexed orderHash, address indexed recipient, uint256 indexed tokenId);
    event AttestorUpdated(address indexed previousAttestor, address indexed newAttestor);

    constructor(address admin, address signer, string memory root, string memory collectionName, string memory ticker)
        ERC721(collectionName, ticker) EIP712("Olympus Companions", "1") Ownable(admin)
    {
        require(signer != address(0) && bytes(root).length != 0, "missing config");
        attestor = signer;
        metadataRoot = root;
    }

    function setAttestor(address signer) external onlyOwner {
        require(signer != address(0), "missing signer");
        emit AttestorUpdated(attestor, signer);
        attestor = signer;
    }

    // Ownership is intentionally held by a multisig in production. Preventing
    // renunciation avoids an accidental permanent loss of the pause/config
    // controls that protect the collection.
    function renounceOwnership() public override onlyOwner {
        revert("renunciation disabled");
    }

    function pauseMint() external onlyOwner { _pause(); }
    function resumeMint() external onlyOwner { _unpause(); }

    function deliver(string calldata orderId, address recipient, uint256 tokenId,
        uint256 nonce, bytes calldata signature) external whenNotPaused {
        bytes32 orderHash = keccak256(bytes(orderId));
        require(tokenId > 0 && tokenId <= MAX_SUPPLY, "invalid token");
        require(deliveryRecord[orderHash] == bytes32(0) && !usedNonce[nonce], "already used");
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
            MINT_TYPE, orderHash, recipient, tokenId, nonce
        )));
        require(ECDSA.recover(digest, signature) == attestor, "invalid authorization");
        deliveryRecord[orderHash] = keccak256(abi.encode(recipient, tokenId));
        usedNonce[nonce] = true;
        _safeMint(recipient, tokenId);
        emit Delivered(orderHash, recipient, tokenId);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return string.concat(metadataRoot, Strings.toString(tokenId), ".json");
    }
}

contract OlympusCompanionsTestnet is OlympusCompanions {
    constructor(address signer, string memory root)
        OlympusCompanions(msg.sender, signer, root, "Olympus Companions (Testnet)", "OLYTEST")
    {
        require(block.chainid == 11155111 || block.chainid == 31337, "testnet only");
    }
}
