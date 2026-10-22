package com.interview.mastery.concurrency;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Demonstrates Project Loom: Virtual Threads vs Platform Threads,
 * scaling to 10,000 concurrent threads, carrier thread inspection,
 * and carrier pinning mechanics (synchronized vs ReentrantLock).
 */
public class VirtualThreadsDemo {

    public static void main(String[] args) throws InterruptedException, ExecutionException {
        System.out.println("=== 1. Virtual Thread Creation & Carrier Thread Inspection ===");
        Thread vThread = Thread.ofVirtual().name("UserTask-1").start(() -> {
            // Virtual thread string representation shows virtual name AND carrier thread name
            System.out.println("Running inside: " + Thread.currentThread());
            System.out.println("Is virtual?     " + Thread.currentThread().isVirtual());
        });
        vThread.join();

        System.out.println("\n=== 2. High-Concurrency Scale Test (10,000 Virtual Threads) ===");
        int taskCount = 10_000;
        AtomicInteger completedTasks = new AtomicInteger(0);
        long start = System.nanoTime();

        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < taskCount; i++) {
                executor.submit(() -> {
                    try {
                        // Simulating non-blocking I/O sleep (unmounts cleanly from carrier)
                        Thread.sleep(10);
                        completedTasks.incrementAndGet();
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                });
            }
        } // Auto-close awaits all submitted virtual tasks!

        long durationMs = (System.nanoTime() - start) / 1_000_000;
        System.out.printf("Successfully executed %d virtual threads in %d ms!%n",
                completedTasks.get(), durationMs);

        System.out.println("\n=== 3. Carrier Pinning: synchronized vs ReentrantLock ===");
        // When a virtual thread blocks on ReentrantLock, it unmounts from its carrier thread!
        ReentrantLock safeLock = new ReentrantLock();
        safeLock.lock();

        Thread unpinCandidate = Thread.ofVirtual().name("LoomUnpinned").start(() -> {
            try {
                // Non-blocking tryLock with timeout unmounts virtual thread cleanly
                boolean acquired = safeLock.tryLock(20, TimeUnit.MILLISECONDS);
                System.out.println("Virtual thread with ReentrantLock unmounts safely! Acquired? " + acquired);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        unpinCandidate.join();
        safeLock.unlock();
    }
}
