// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// Immutable, non-executable data: STOP followed by the complete UTF-8 JSON.
/// One small code deposit per token avoids a new storage slot per 32 bytes.
contract CompanionRecord {
    constructor(bytes memory metadata) {
        bytes memory data = bytes.concat(hex"00", metadata);
        assembly ("memory-safe") { return(add(data, 32), mload(data)) }
    }
}

/// Production candidate v2. The attestor signs the complete public record,
/// including the animated GIF, attributes and Field Log. No URI setter.
contract OlympusCompanionsOnchain is ERC721, EIP712, Ownable2Step, Pausable {
    uint256 public constant MAX_SUPPLY = 2222;
    bytes32 private constant MINT_TYPE = keccak256(
        "Mint(string orderId,address recipient,uint256 tokenId,uint256 nonce,bytes32 metadataHash)"
    );
    address public attestor;
    mapping(bytes32 => bytes32) public deliveryRecord;
    mapping(uint256 => bool) public usedNonce;
    mapping(uint256 => address) public metadataRecord;
    event Delivered(bytes32 indexed orderHash, address indexed recipient, uint256 indexed tokenId);
    event AttestorUpdated(address indexed previousAttestor, address indexed newAttestor);

    constructor(address admin, address signer, string memory collectionName, string memory ticker)
        ERC721(collectionName, ticker) EIP712("Olympus Companions", "2") Ownable(admin)
    {
        require(signer != address(0), "missing signer");
        attestor = signer;
    }

    function setAttestor(address signer) external onlyOwner {
        require(signer != address(0), "missing signer");
        emit AttestorUpdated(attestor, signer);
        attestor = signer;
    }

    function pauseMint() external onlyOwner { _pause(); }
    function resumeMint() external onlyOwner { _unpause(); }

    function deliver(
        string calldata orderId,
        address recipient,
        uint256 tokenId,
        uint256 nonce,
        bytes calldata metadata,
        bytes calldata signature
    ) external whenNotPaused {
        bytes32 orderHash = keccak256(bytes(orderId));
        require(tokenId > 0 && tokenId <= MAX_SUPPLY, "invalid token");
        require(metadata.length > 0 && metadata.length <= 24575, "invalid metadata size");
        require(metadataRecord[tokenId] == address(0), "already minted");
        require(deliveryRecord[orderHash] == bytes32(0) && !usedNonce[nonce], "already used");
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
            MINT_TYPE, orderHash, recipient, tokenId, nonce,
            keccak256(metadata)
        )));
        require(ECDSA.recover(digest, signature) == attestor, "invalid authorization");
        deliveryRecord[orderHash] = keccak256(abi.encode(recipient, tokenId));
        usedNonce[nonce] = true;
        metadataRecord[tokenId] = address(new CompanionRecord(metadata));
        _safeMint(recipient, tokenId);
        emit Delivered(orderHash, recipient, tokenId);
    }

    /// Testnet convenience: connected wallet mints directly on-chain (no server/attestor).
    /// Caller supplies the public companion record bytes. Testnet-only use.
    function publicMint(uint256 tokenId, bytes calldata metadata)
        external
        whenNotPaused
        returns (uint256)
    {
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

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        address record = metadataRecord[tokenId];
        bytes memory json = new bytes(record.code.length - 1);
        assembly ("memory-safe") { extcodecopy(record, add(json, 32), 1, mload(json)) }
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    function contractURI() external pure returns (string memory) {
        bytes memory icon = bytes('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges"><path fill="#241735" d="M0 0h32v32H0z"/><path fill="#ffca42" d="M4 12h5v6H4zm6-6h5v7h-5zm7 0h5v7h-5zm6 6h5v6h-5zm-10 4h6v2h3v3h2v5h-5v-1h-6v1H8v-5h2v-3h3z"/></svg>');
        bytes memory collection = abi.encodePacked(
            '{"name":"Olympus Companions","description":"2,222 animated companions from SCUPH SAFARI. Art and public Field Logs live on Ethereum.",',
            '"image":"data:image/svg+xml;base64,', Base64.encode(icon),
            '","external_link":"https://goldennftplatform-svg.github.io/SS/"}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(collection));
    }

    function renounceOwnership() public override onlyOwner {
        revert("renunciation disabled");
    }
}
