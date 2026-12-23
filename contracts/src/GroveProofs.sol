// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title GroveProofs
/// @notice Records when a person sealed a batch of accepted AI work. Only a Merkle root goes on chain,
///         never the work itself. No owner, no funds, no upgrades.
contract GroveProofs {
    struct Seal {
        uint64 at;
        uint32 count;
    }

    /// @dev Keyed by sender as well as root, so nobody can take credit for, or block, someone else's batch.
    mapping(address by => mapping(bytes32 root => Seal)) public seals;

    event Sealed(address indexed by, bytes32 indexed root, uint32 count);

    error EmptyBatch();
    error AlreadySealed();

    function seal(bytes32 root, uint32 count) external {
        if (root == bytes32(0) || count == 0) revert EmptyBatch();
        if (seals[msg.sender][root].at != 0) revert AlreadySealed();
        seals[msg.sender][root] = Seal(uint64(block.timestamp), count);
        emit Sealed(msg.sender, root, count);
    }

    /// @notice Checks that `leaf` belongs to a batch sealed by `by`. Returns the time of sealing, or 0 if it does not.
    function sealedAt(address by, bytes32 root, bytes32 leaf, bytes32[] calldata proof) external view returns (uint64) {
        bytes32 h = leaf;
        for (uint256 i; i < proof.length; ++i) {
            bytes32 p = proof[i];
            h = h < p ? keccak256(abi.encodePacked(h, p)) : keccak256(abi.encodePacked(p, h));
        }
        return h == root ? seals[by][root].at : 0;
    }
}
