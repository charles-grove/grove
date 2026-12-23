// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {GroveProofs} from "../src/GroveProofs.sol";

interface Vm {
    function warp(uint256) external;
    function prank(address) external;
    function expectRevert(bytes4) external;
}

contract GroveProofsTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    GroveProofs g;
    address constant ANA = address(0xA11CE);
    address constant BOB = address(0xB0B);

    function setUp() public {
        g = new GroveProofs();
        vm.warp(1_800_000_000);
    }

    function pair(bytes32 a, bytes32 b) internal pure returns (bytes32) {
        return a < b ? keccak256(abi.encodePacked(a, b)) : keccak256(abi.encodePacked(b, a));
    }

    function testFuzz_sealAndProve(bytes32 a, bytes32 b, bytes32 c, bytes32 wrong) public {
        bytes32 ab = pair(a, b);
        bytes32 root = pair(ab, c);
        vm.prank(ANA);
        g.seal(root, 3);
        bytes32[] memory p = new bytes32[](2);
        p[0] = b;
        p[1] = c;
        require(g.sealedAt(ANA, root, a, p) == 1_800_000_000, "valid leaf");
        require(g.sealedAt(BOB, root, a, p) == 0, "wrong person");
        if (wrong != a && wrong != b) require(g.sealedAt(ANA, root, wrong, p) == 0, "forged leaf");
    }

    function test_otherPersonCannotBlockABatch() public {
        bytes32 root = keccak256("batch");
        vm.prank(BOB);
        g.seal(root, 1);
        vm.prank(ANA);
        g.seal(root, 1);
        (uint64 at,) = g.seals(ANA, root);
        require(at != 0, "still sealed");
    }

    function test_cannotResealOrBackdate() public {
        bytes32 root = keccak256("batch");
        vm.prank(ANA);
        g.seal(root, 1);
        vm.warp(1_900_000_000);
        vm.prank(ANA);
        vm.expectRevert(GroveProofs.AlreadySealed.selector);
        g.seal(root, 1);
    }

    function test_rejectsEmpty() public {
        vm.expectRevert(GroveProofs.EmptyBatch.selector);
        g.seal(bytes32(0), 1);
        vm.expectRevert(GroveProofs.EmptyBatch.selector);
        g.seal(keccak256("x"), 0);
    }

    function test_unsealedRootProvesNothing() public view {
        bytes32 leaf = keccak256("x");
        require(g.sealedAt(ANA, leaf, leaf, new bytes32[](0)) == 0, "never sealed");
    }
}
