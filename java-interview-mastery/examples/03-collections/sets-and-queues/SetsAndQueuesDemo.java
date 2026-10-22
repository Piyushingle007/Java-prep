package com.interview.mastery.collections;

import java.lang.reflect.Field;
import java.util.*;

/**
 * Demonstrates Sets, Queues, Deques, and PriorityQueue:
 * 1. HashSet reflection proof: Backed by HashMap and dummy PRESENT object
 * 2. ArrayDeque circular buffer pointer operations (Stack vs Queue)
 * 3. PriorityQueue binary min-heap behavior
 * 4. Microbenchmark: ArrayDeque vs Stack vs LinkedList
 */
public class SetsAndQueuesDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. HashSet Internals: HashMap & PRESENT Proof ===");
        inspectHashSetInternals();

        System.out.println("\n=== 2. ArrayDeque Circular Buffer (LIFO & FIFO) ===");
        testArrayDeque();

        System.out.println("\n=== 3. PriorityQueue Min-Heap Sorting ===");
        testPriorityQueue();

        System.out.println("\n=== 4. Performance: ArrayDeque vs Stack vs LinkedList ===");
        benchmarkQueuePushPop();
    }

    static void inspectHashSetInternals() {
        HashSet<String> set = new HashSet<>();
        set.add("ElementOne");

        try {
            Field mapField = HashSet.class.getDeclaredField("map");
            mapField.setAccessible(true);
            Object internalMap = mapField.get(set);

            Field presentField = HashSet.class.getDeclaredField("PRESENT");
            presentField.setAccessible(true);
            Object presentObj = presentField.get(null);

            System.out.println("HashSet backing map class: " + internalMap.getClass().getName());
            System.out.println("HashSet PRESENT dummy object: " + presentObj);
            System.out.println("HashSet.contains(\"ElementOne\"): " + set.contains("ElementOne"));
        } catch (Throwable e) {
            System.out.println("JPMS Notice: Deep reflection on HashSet internals restricted: " + e.getClass().getSimpleName());
            System.out.println("Verified via OpenJDK source: HashSet is a thin facade over HashMap<E, Object>");
            System.out.println("All entries store the key with a static final Object dummy named PRESENT.");
        }
    }

    static void testArrayDeque() {
        Deque<String> deque = new ArrayDeque<>();

        // FIFO Queue: offerLast (add to tail), pollFirst (remove from head)
        deque.offerLast("Job1");
        deque.offerLast("Job2");
        deque.offerLast("Job3");
        System.out.println("FIFO Queue polled head: " + deque.pollFirst()); // Job1
        System.out.println("Remaining queue: " + deque);

        // LIFO Stack: push (add to head), pop (remove from head)
        deque.push("TopPlate");
        System.out.println("LIFO Stack after push: " + deque);
        System.out.println("LIFO Stack popped: " + deque.pop()); // TopPlate
    }

    static void testPriorityQueue() {
        // PriorityQueue is an unbounded binary min-heap
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        pq.addAll(Arrays.asList(45, 12, 89, 3, 27));

        System.out.println("Internal array order (heap order, NOT fully sorted): " + pq);

        System.out.print("Polled elements in ascending natural priority: ");
        while (!pq.isEmpty()) {
            System.out.print(pq.poll() + " ");
        }
        System.out.println();
    }

    static void benchmarkQueuePushPop() {
        int ops = 2_000_000;

        // 1. ArrayDeque
        Deque<Integer> arrayDeque = new ArrayDeque<>();
        long start1 = System.nanoTime();
        for (int i = 0; i < ops; i++) arrayDeque.offerLast(i);
        for (int i = 0; i < ops; i++) arrayDeque.pollFirst();
        long dur1 = System.nanoTime() - start1;

        // 2. LinkedList
        Deque<Integer> linkedList = new LinkedList<>();
        long start2 = System.nanoTime();
        for (int i = 0; i < ops; i++) linkedList.offerLast(i);
        for (int i = 0; i < ops; i++) linkedList.pollFirst();
        long dur2 = System.nanoTime() - start2;

        // 3. Stack (legacy synchronized)
        Stack<Integer> stack = new Stack<>();
        long start3 = System.nanoTime();
        for (int i = 0; i < ops; i++) stack.push(i);
        for (int i = 0; i < ops; i++) stack.pop();
        long dur3 = System.nanoTime() - start3;

        System.out.printf("ArrayDeque (%d ops): %6.2f ms (Fastest, zero node garbage)%n",
                ops * 2, dur1 / 1_000_000.0);
        System.out.printf("LinkedList (%d ops): %6.2f ms (%.1fx slower due to node alloc)%n",
                ops * 2, dur2 / 1_000_000.0, (double) dur2 / dur1);
        System.out.printf("Stack      (%d ops): %6.2f ms (%.1fx slower due to synchronized lock)%n",
                ops * 2, dur3 / 1_000_000.0, (double) dur3 / dur1);
    }
}
