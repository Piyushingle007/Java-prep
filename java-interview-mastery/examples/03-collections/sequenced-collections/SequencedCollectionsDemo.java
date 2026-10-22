package com.interview.mastery.collections;

import java.util.*;

/**
 * Demonstrates Java 21 Sequenced Collections (JEP 431) & Immutable Collections:
 * 1. Unified SequencedCollection methods (getFirst, getLast, addFirst, addLast, reversed)
 * 2. SequencedMap operations on LinkedHashMap
 * 3. Bidirectional mutation through reversed() view
 * 4. Immutable Set.of() & Map.of() duplicate and null rejection
 */
public class SequencedCollectionsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Java 21 SequencedCollection API ===");
        testSequencedCollection();

        System.out.println("\n=== 2. Java 21 SequencedMap API ===");
        testSequencedMap();

        System.out.println("\n=== 3. Mutating Through reversed() View ===");
        testReversedViewMutation();

        System.out.println("\n=== 4. Immutable Collections: Duplicate & Null Invariants ===");
        testImmutableInvariants();
    }

    static void testSequencedCollection() {
        // SequencedCollection implemented by List, Deque, LinkedHashSet
        SequencedCollection<String> seqList = new ArrayList<>(Arrays.asList("Second", "Third"));

        // Unified first and last access
        seqList.addFirst("First");
        seqList.addLast("Fourth");

        System.out.println("Sequenced list: " + seqList);
        System.out.println("getFirst(): " + seqList.getFirst());
        System.out.println("getLast():  " + seqList.getLast());

        // Reverse view without copying elements!
        SequencedCollection<String> reversed = seqList.reversed();
        System.out.println("reversed() view: " + reversed);
    }

    static void testSequencedMap() {
        // LinkedHashMap implements SequencedMap in Java 21+
        SequencedMap<Integer, String> seqMap = new LinkedHashMap<>();
        seqMap.put(101, "Server A");
        seqMap.put(102, "Server B");
        seqMap.put(103, "Server C");

        System.out.println("Original SequencedMap: " + seqMap);
        System.out.println("firstEntry(): " + seqMap.firstEntry());
        System.out.println("lastEntry():  " + seqMap.lastEntry());

        // Polling ends
        Map.Entry<Integer, String> removed = seqMap.pollFirstEntry();
        System.out.println("pollFirstEntry() removed: " + removed);
        System.out.println("Remaining map: " + seqMap);

        // Reversed map view
        System.out.println("reversed() map view: " + seqMap.reversed());
    }

    static void testReversedViewMutation() {
        List<String> original = new ArrayList<>(Arrays.asList("A", "B", "C"));
        SequencedCollection<String> reversedView = original.reversed();

        System.out.println("Original before: " + original);
        System.out.println("Reversed view:   " + reversedView);

        // Adding to reversed view adds to the OPPOSITE end of the original list!
        reversedView.addFirst("NewFirstInReversed");

        System.out.println("After reversedView.addFirst('NewFirstInReversed'):");
        System.out.println("Original list: " + original);
        System.out.println("Explanation: Adding to head of reversed view appended to tail of original list!");
    }

    static void testImmutableInvariants() {
        // 1. Duplicate key rejection in Set.of()
        try {
            Set.of("A", "B", "A"); // Duplicate "A"
        } catch (IllegalArgumentException e) {
            System.out.println("Set.of() caught expected IllegalArgumentException: " + e.getMessage());
        }

        // 2. Duplicate key rejection in Map.of()
        try {
            Map.of("k1", "v1", "k1", "v2"); // Duplicate key "k1"
        } catch (IllegalArgumentException e) {
            System.out.println("Map.of() caught expected IllegalArgumentException: Duplicate key k1");
        }

        // 3. Null rejection in Map.of()
        try {
            Map.of("validKey", null);
        } catch (NullPointerException e) {
            System.out.println("Map.of() caught expected NullPointerException: Null values forbidden");
        }
    }
}
