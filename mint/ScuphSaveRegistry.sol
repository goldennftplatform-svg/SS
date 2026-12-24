// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// Sepolia player-data anchor. Free play stays client-side; a player signs a
/// save fingerprint (and optional backup pointer) with no funds moved, and the
/// house wallet relays the transaction so players never need ETH to be tracked.
contract ScuphSaveRegistry is EIP712, Ownable, Pausable {
    bytes32 private constant ANCHOR_TYPE =
        keccak256("Anchor(address player,bytes32 saveHash,string pointer,uint256 nonce)");

    struct Anchor {
        bytes32 saveHash;
        string pointer;
        uint64 seq;
        uint64 updatedAt;
    }

    mapping(address => Anchor) public anchors;
    mapping(address => uint256) public nonces;

    event Saved(
        address indexed player,
        bytes32 saveHash,
        string pointer,
        uint256 nonce,
        uint64 seq,
        uint64 updatedAt
    );

    /// Full compressed campaign bytes in the event log: the save can be
    /// recovered from Sepolia alone, with no pointer or hosted backup.
    event SavedBytes(
        address indexed player,
        bytes32 saveHash,
        bytes blob,
        uint256 nonce,
        uint64 seq,
        uint64 updatedAt
    );

    constructor(address initialOwner)
        EIP712("SCUPH SAFARI Save Registry", "1")
        Ownable(initialOwner)
    {}

    function anchor(
        address player,
        bytes32 saveHash,
        string calldata pointer,
        uint256 nonce,
        bytes calldata signature
    ) external whenNotPaused {
        require(nonce == nonces[player] + 1, "bad nonce");
        require(bytes(pointer).length <= 160, "pointer too long");
        bytes32 structHash = keccak256(
            abi.encode(ANCHOR_TYPE, player, saveHash, keccak256(bytes(pointer)), nonce)
        );
        require(ECDSA.recover(_hashTypedDataV4(structHash), signature) == player, "not player");

        nonces[player] = nonce;
        Anchor storage a = anchors[player];
        a.saveHash = saveHash;
        a.pointer = pointer;
        a.seq++;
        a.updatedAt = uint64(block.timestamp);
        emit Saved(player, saveHash, pointer, nonce, a.seq, a.updatedAt);
    }

    function anchorBytes(
        address player,
        bytes calldata blob,
        uint256 nonce,
        bytes calldata signature
    ) external whenNotPaused {
        require(blob.length > 0 && blob.length <= 8192, "blob size");
        require(nonce == nonces[player] + 1, "bad nonce");
        // sha256 is native in both Solidity and browser WebCrypto, so the
        // client can compute the exact signed hash without any crypto library.
        bytes32 saveHash = sha256(blob);
        bytes32 structHash = keccak256(
            abi.encode(ANCHOR_TYPE, player, saveHash, keccak256(""), nonce)
        );
        require(ECDSA.recover(_hashTypedDataV4(structHash), signature) == player, "not player");

        nonces[player] = nonce;
        Anchor storage a = anchors[player];
        a.saveHash = saveHash;
        a.pointer = "";
        a.seq++;
        a.updatedAt = uint64(block.timestamp);
        emit SavedBytes(player, saveHash, blob, nonce, a.seq, a.updatedAt);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
