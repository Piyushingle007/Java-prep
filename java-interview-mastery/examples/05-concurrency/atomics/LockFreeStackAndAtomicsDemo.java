package com.interview.mastery.concurrency;

import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.AtomicStampedReference;
import java.util.concurrent.atomic.LongAdder;

/**
 * Demonstrates lock-free algorithms: Treiber Stack using CAS, ABA problem mitigation
 * using AtomicStampedReference, and LongAdder cell-striping performance vs AtomicLong.
 */
public class LockFreeStackAndAtomicsDemo {

    // 1. Lock-Free Treiber Stack using AtomicReference
    static class TreiberStack<E> {
        private static class Node<E> {
            final E item;
            Node<E> next;
            Node(E item) { this.item = item; }
        }

        private final AtomicReference<Node<E>> head = new AtomicReference<>(null);

        public void push(E item) {
            Node<E> newHead = new Node<>(item);
            Node<E> oldHead;
            do {
                oldHead = head.get();
                newHead.next = oldHead;
            } while (!head.compareAndSet(oldHead, newHead)); // CAS loop
        }

        public E pop() {
            Node<E> oldHead;
            Node<E> newHead;
            do {
                oldHead = head.get();
                if (oldHead == null) return null;
                newHead = oldHead.next;
            } while (!head.compareAndSet(oldHead, newHead));
            return oldHead.item;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Lock-Free Treiber Stack Verification ===");
        TreiberStack<String> stack = new TreiberStack<>();
        stack.push("Frame-1");
        stack.push("Frame-2");
        stack.push("Frame-3");
        System.out.println("Popped from lock-free stack: " + stack.pop());
        System.out.println("Popped from lock-free stack: " + stack.pop());

        System.out.println("\n=== 2. The ABA Problem & AtomicStampedReference ===");
        String initialRef = "A";
        int initialStamp = 1;
        AtomicStampedReference<String> stampedRef = new AtomicStampedReference<>(initialRef, initialStamp);

        // Thread 1 reads state: reference="A", stamp=1
        int observedStamp = stampedRef.getStamp();
        String observedRef = stampedRef.getReference();
        System.out.println("Thread 1 reads: ref=" + observedRef + ", stamp=" + observedStamp);

        // Thread 2 performs ABA transition: A -> B -> A
        stampedRef.compareAndSet("A", "B", 1, 2);
        stampedRef.compareAndSet("B", "A", 2, 3);
        System.out.println("Thread 2 completed ABA transition. Current ref=" + stampedRef.getReference() + ", stamp=" + stampedRef.getStamp());

        // Thread 1 attempts CAS expecting stamp 1:
        boolean success = stampedRef.compareAndSet(observedRef, "C", observedStamp, observedStamp + 1);
        System.out.println("Thread 1 CAS success with stamp matching? " + success
                + " (ABA detected and prevented!)");

        System.out.println("\n=== 3. High Contention Benchmark: AtomicLong vs LongAdder ===");
        int threads = 8;
        int operations = 2_000_000;

        // Benchmark AtomicLong (single shared cache-line CAS loop)
        AtomicLong atomicLong = new AtomicLong();
        long startAtomic = System.nanoTime();
        Thread[] atomicThreads = new Thread[threads];
        for (int i = 0; i < threads; i++) {
            atomicThreads[i] = new Thread(() -> {
                for (int j = 0; j < operations; j++) {
                    atomicLong.incrementAndGet();
                }
            });
            atomicThreads[i].start();
        }
        for (Thread t : atomicThreads) t.join();
        long durationAtomic = System.nanoTime() - startAtomic;

        // Benchmark LongAdder (cell-striped array under contention)
        LongAdder longAdder = new LongAdder();
        long startAdder = System.nanoTime();
        Thread[] adderThreads = new Thread[threads];
        for (int i = 0; i < threads; i++) {
            adderThreads[i] = new Thread(() -> {
                for (int j = 0; j < operations; j++) {
                    longAdder.increment();
                }
            });
            adderThreads[i].start();
        }
        for (Thread t : adderThreads) t.join();
        long durationAdder = System.nanoTime() - startAdder;

        System.out.printf("AtomicLong: total=%d in %.2f ms%n", atomicLong.get(), durationAtomic / 1_000_000.0);
        System.out.printf("LongAdder:  total=%d in %.2f ms%n", longAdder.sum(), durationAdder / 1_000_000.0);
        System.out.printf("LongAdder speedup under contention: %.1fx faster%n", (double) durationAtomic / durationAdder);
    }
}
