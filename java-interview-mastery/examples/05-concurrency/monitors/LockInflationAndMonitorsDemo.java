package com.interview.mastery.concurrency;

import java.util.LinkedList;
import java.util.Queue;

/**
 * Demonstrates synchronized monitor mechanics, condition waiting idioms (while vs if),
 * spurious wakeup protection, and producer-consumer queue coordination.
 */
public class LockInflationAndMonitorsDemo {

    static class BoundedBuffer<T> {
        private final Queue<T> queue = new LinkedList<>();
        private final int capacity;

        BoundedBuffer(int capacity) {
            this.capacity = capacity;
        }

        // Must be called while holding monitor lock
        public synchronized void put(T item) throws InterruptedException {
            // CRITICAL: Always use while loop, NEVER 'if', to guard against spurious wakeups
            while (queue.size() == capacity) {
                wait(); // Releases monitor and enters Wait-Set
            }
            queue.add(item);
            notifyAll(); // Wakes up all waiting consumers and producers
        }

        public synchronized T take() throws InterruptedException {
            while (queue.isEmpty()) {
                wait();
            }
            T item = queue.poll();
            notifyAll();
            return item;
        }

        public synchronized int size() {
            return queue.size();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Producer-Consumer Monitor Coordination ===");
        BoundedBuffer<Integer> buffer = new BoundedBuffer<>(2);

        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) {
                    buffer.put(i);
                    System.out.println("[Producer] Put item: " + i + " (Buffer size: " + buffer.size() + ")");
                    Thread.sleep(20);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "ProducerThread");

        Thread consumer = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) {
                    int val = buffer.take();
                    System.out.println("[Consumer] Took item: " + val + " (Buffer size: " + buffer.size() + ")");
                    Thread.sleep(40);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "ConsumerThread");

        producer.start();
        consumer.start();

        producer.join();
        consumer.join();

        System.out.println("\n=== 2. Lock Contention & Heavyweight Inflation ===");
        Object lock = new Object();
        // Demonstrate synchronized reentrancy counter
        synchronized (lock) {
            System.out.println("Held monitor level 1");
            synchronized (lock) {
                System.out.println("Held monitor level 2 (Reentrancy verified)");
                synchronized (lock) {
                    System.out.println("Held monitor level 3 (Reentrancy verified)");
                }
            }
        }
        System.out.println("All monitor frames successfully popped.");
    }
}
