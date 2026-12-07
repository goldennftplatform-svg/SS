// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// ERC-721 with immutable per-token image and metadata stored on Ethereum.
/// The attestor authorizes the paid delivery; anyone may relay the transaction.
contract OlympusCompanionsOnchain is ERC721, EIP712, Ownable2Step, Pausable {
    uint256 public constant MAX_SUPPLY = 2222;
    bytes32 private constant MINT_TYPE = keccak256(
        "Mint(string orderId,address recipient,uint256 tokenId,uint256 nonce,bytes32 imageHash,bytes32 attributesHash)"
    );
    address public attestor;
    mapping(bytes32 => bytes32) public deliveryRecord;
    mapping(uint256 => bool) public usedNonce;
    mapping(uint256 => string) private tokenImage;
    mapping(uint256 => string) private tokenAttributes;
    event Delivered(bytes32 indexed orderHash, address indexed recipient, uint256 indexed tokenId);
    event AttestorUpdated(address indexed previousAttestor, address indexed newAttestor);

    constructor(address admin, address signer, string memory collectionName, string memory ticker)
        ERC721(collectionName, ticker) EIP712("Olympus Companions", "1") Ownable(admin)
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
        string calldata image,
        string calldata attributes,
        bytes calldata signature
    ) external whenNotPaused {
        bytes32 orderHash = keccak256(bytes(orderId));
        require(tokenId > 0 && tokenId <= MAX_SUPPLY, "invalid token");
        require(deliveryRecord[orderHash] == bytes32(0) && !usedNonce[nonce], "already used");
        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(
            MINT_TYPE, orderHash, recipient, tokenId, nonce,
            keccak256(bytes(image)), keccak256(bytes(attributes))
        )));
        require(ECDSA.recover(digest, signature) == attestor, "invalid authorization");
        require(bytes(image).length != 0 && bytes(attributes).length != 0, "missing metadata");
        deliveryRecord[orderHash] = keccak256(abi.encode(recipient, tokenId));
        usedNonce[nonce] = true;
        tokenImage[tokenId] = image;
        tokenAttributes[tokenId] = attributes;
        _safeMint(recipient, tokenId);
        emit Delivered(orderHash, recipient, tokenId);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        string memory json = string.concat(
            '{"name":"Olympus Companion #', Strings.toString(tokenId),
            '","description":"An Olympus Companion from the SCUPH SAFARI universe.",',
            '"image":"', tokenImage[tokenId], '","attributes":', tokenAttributes[tokenId], '}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }

    function imageInfo(uint256 tokenId) external view returns (uint256 bytesStored) {
        _requireOwned(tokenId);
        return bytes(tokenImage[tokenId]).length;
    }

    function renounceOwnership() public override onlyOwner {
        revert("renunciation disabled");
    }
}
