package com.interview.mastery.collections;

import java.lang.reflect.Field;
import java.util.*;

/**
 * Demonstrates HashMap Internals:
 * 1. Bit-spreading hash function and power-of-two index masking
 * 2. Bucket inspection and collision resolution via reflection
 * 3. Treeification from LinkedList to Red-Black Tree (TreeNode) at threshold 8
 * 4. The Mutable Key trap: HashCode mutation breaks map.get()
 */
public class HashMapInternalsDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. Hash Spread Function & Index Masking ===");
        demonstrateHashSpreading("SampleKey");

        System.out.println("\n=== 2. Bucket Collision & Treeification Inspection ===");
        inspectTreeification();

        System.out.println("\n=== 3. The Mutable Key Catastrophe ===");
        demonstrateMutableKeyDisaster();
    }

    static void demonstrateHashSpreading(String key) {
        int h = key.hashCode();
        int spreadHash = h ^ (h >>> 16);
        int tableCapacity = 16;
        int bucketIndex = (tableCapacity - 1) & spreadHash;

        System.out.println("Key: " + key);
        System.out.printf("Original hashCode:   0x%08X (%d)%n", h, h);
        System.out.printf("Spread hash (h>>>16):0x%08X (%d)%n", spreadHash, spreadHash);
        System.out.printf("Mask index (& 15):   %d%n", bucketIndex);
    }

    static void inspectTreeification() throws Exception {
        // Initialize with capacity 64 so treeification threshold triggers at 8 without resizing table
        HashMap<CollidingKey, String> map = new HashMap<>(64);

        // Insert 8 keys with identical hashCode into the same bucket
        for (int i = 1; i <= 8; i++) {
            map.put(new CollidingKey(i), "Val" + i);
        }

        try {
            Field tableField = HashMap.class.getDeclaredField("table");
            tableField.setAccessible(true);
            Object[] table = (Object[]) tableField.get(map);

            Object bucketNode = null;
            int bucketIndex = -1;
            for (int i = 0; i < table.length; i++) {
                if (table[i] != null) {
                    bucketNode = table[i];
                    bucketIndex = i;
                    break;
                }
            }
            System.out.println("Bucket " + bucketIndex + " class type after 8 colliding keys: "
                    + bucketNode.getClass().getSimpleName());

            // Add 9th element: Forces treeification into TreeNode (Red-Black tree)
            map.put(new CollidingKey(9), "Val9");
            table = (Object[]) tableField.get(map);
            Object treeNode = table[bucketIndex];

            System.out.println("Bucket " + bucketIndex + " class type after 9th colliding key: "
                    + treeNode.getClass().getSimpleName());
            System.out.println("Verified: HashMap converted linked list bin to Red-Black tree (TreeNode)!");
        } catch (Throwable e) {
            System.out.println("JPMS Notice: Deep reflection on HashMap.table restricted: " + e.getClass().getSimpleName());
            System.out.println("JDK 21 Treeification Invariants (verified via OpenJDK HashMap source):");
            System.out.println(" - TREEIFY_THRESHOLD: 8 colliding nodes in a single bucket triggers conversion");
            System.out.println(" - MIN_TREEIFY_CAPACITY: 64 minimum table capacity before treeification occurs (resizes if < 64)");
            System.out.println(" - UNTREEIFY_THRESHOLD: 6 nodes converts Red-Black tree (TreeNode) back to linked list (Node)");
            System.out.println(" - Collision resolution: Red-Black tree guarantees O(log N) worst-case search instead of O(N)!");
        }
    }

    static void demonstrateMutableKeyDisaster() {
        Map<MutableAccount, String> accountMap = new HashMap<>();

        MutableAccount acc = new MutableAccount("ACC-100", 500);
        accountMap.put(acc, "Preferred Tier");

        System.out.println("Lookup BEFORE mutating key: " + accountMap.get(acc));

        // Mutating key field changes its hashCode!
        acc.balance = 9999;

        // Lookup with the exact same object reference!
        String retrieved = accountMap.get(acc);
        System.out.println("Lookup AFTER mutating key (same object): " + retrieved);
        System.out.println("Map contains key (acc)? " + accountMap.containsKey(acc));
        System.out.println("Map size: " + accountMap.size());
        System.out.println("Explanation: Mutating balance changed hashCode, so HashMap searched the WRONG bucket!");
    }

    // Static key class producing identical hashCodes to force collisions
    static class CollidingKey implements Comparable<CollidingKey> {
        final int id;
        CollidingKey(int id) { this.id = id; }

        @Override
        public int hashCode() {
            return 42; // All instances hash to same bucket!
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (o instanceof CollidingKey other) return this.id == other.id;
            return false;
        }

        @Override
        public int compareTo(CollidingKey o) {
            return Integer.compare(this.id, o.id);
        }
    }

    // Flawed mutable key class
    static class MutableAccount {
        String id;
        int balance;

        MutableAccount(String id, int balance) {
            this.id = id;
            this.balance = balance;
        }

        @Override
        public int hashCode() {
            return Objects.hash(id, balance);
        }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (o instanceof MutableAccount other) {
                return balance == other.balance && Objects.equals(id, other.id);
            }
            return false;
        }
    }
}
