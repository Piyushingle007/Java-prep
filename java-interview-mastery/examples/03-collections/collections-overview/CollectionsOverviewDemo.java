package com.interview.mastery.collections;

import java.util.*;

/**
 * Demonstrates Java Collections Framework Fundamentals:
 * 1. Fail-fast iterator mechanics and ConcurrentModificationException via modCount
 * 2. Safe removal using Iterator.remove()
 * 3. Cache locality benchmark: Contiguous ArrayList vs Pointer-chasing LinkedList
 */
public class CollectionsOverviewDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Fail-Fast Iterator & modCount Violation Trap ===");
        testFailFastBehavior();

        System.out.println("\n=== 2. Safe Iterator Removal ===");
        testSafeIteratorRemoval();

        System.out.println("\n=== 3. Cache Locality Benchmark: ArrayList vs LinkedList ===");
        benchmarkCacheLocality();
    }

    static void testFailFastBehavior() {
        List<String> items = new ArrayList<>(Arrays.asList("Alpha", "Beta", "Gamma"));

        try {
            for (String item : items) {
                if ("Beta".equals(item)) {
                    // Modifying collection directly while iterating over it modifies modCount!
                    items.add("Delta");
                }
            }
        } catch (ConcurrentModificationException e) {
            System.out.println("Caught expected ConcurrentModificationException!");
            System.out.println("Explanation: List structure was modified directly during iteration without notifying the iterator.");
        }
    }

    static void testSafeIteratorRemoval() {
        List<String> items = new ArrayList<>(Arrays.asList("Keep1", "RemoveMe", "Keep2"));
        System.out.println("Before safe removal: " + items);

        Iterator<String> it = items.iterator();
        while (it.hasNext()) {
            String val = it.next();
            if ("RemoveMe".equals(val)) {
                // Iterator.remove() updates expectedModCount = modCount, preventing exception!
                it.remove();
            }
        }
        System.out.println("After safe removal:  " + items);
    }

    static void benchmarkCacheLocality() {
        int elementCount = 5_000_000;
        List<Integer> arrayList = new ArrayList<>(elementCount);
        List<Integer> linkedList = new LinkedList<>();

        for (int i = 0; i < elementCount; i++) {
            arrayList.add(i);
        }

        // Use smaller count for LinkedList to keep demo fast (~500k)
        int linkedCount = 500_000;
        for (int i = 0; i < linkedCount; i++) {
            linkedList.add(i);
        }

        // Benchmark ArrayList sequential iteration (Contiguous array -> L1/L2 cache prefetching)
        long start1 = System.nanoTime();
        long sumArray = 0;
        for (int val : arrayList) {
            sumArray += val;
        }
        long durationArray = System.nanoTime() - start1;

        // Benchmark LinkedList sequential iteration (Node pointer chasing -> L1/L2 cache misses)
        long start2 = System.nanoTime();
        long sumLinked = 0;
        for (int val : linkedList) {
            sumLinked += val;
        }
        long durationLinked = System.nanoTime() - start2;

        double arrayNsPerElem = (double) durationArray / elementCount;
        double linkedNsPerElem = (double) durationLinked / linkedCount;

        System.out.printf("ArrayList  (%,d elements): %6.2f ms (%.2f ns per element)%n",
                elementCount, durationArray / 1_000_000.0, arrayNsPerElem);
        System.out.printf("LinkedList (%,d elements): %6.2f ms (%.2f ns per element)%n",
                linkedCount, durationLinked / 1_000_000.0, linkedNsPerElem);
        System.out.printf("Cache Locality Speedup: ArrayList is ~%.1fx faster per element traversal!%n",
                linkedNsPerElem / arrayNsPerElem);

        // Prevent dead code elimination
        if (sumArray == 0 && sumLinked == 0) System.out.println("Zero sum");
    }
}
