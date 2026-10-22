package com.interview.mastery.concurrency;

import java.util.concurrent.*;

/**
 * Demonstrates Java thread lifecycle states, interrupt handling protocol,
 * ThreadLocal memory leak in thread pools, and cleanup via try-finally.
 */
public class ThreadLifecycleAndLocalDemo {

    // ThreadLocal variable simulating user context
    private static final ThreadLocal<String> userContext = new ThreadLocal<>();

    public static void main(String[] args) throws InterruptedException, ExecutionException {
        System.out.println("=== 1. Thread Lifecycle State Transitions ===");
        Object lock = new Object();
        Thread worker = new Thread(() -> {
            try {
                // TIMED_WAITING
                Thread.sleep(100);
                synchronized (lock) {
                    // WAITING
                    lock.wait();
                }
            } catch (InterruptedException e) {
                System.out.println("Worker thread received interruption!");
            }
        }, "WorkerThread");

        System.out.println("State before start: " + worker.getState()); // NEW
        worker.start();
        System.out.println("State after start:  " + worker.getState()); // RUNNABLE

        Thread.sleep(50);
        System.out.println("State during sleep: " + worker.getState()); // TIMED_WAITING

        Thread.sleep(100);
        System.out.println("State during wait:  " + worker.getState()); // WAITING

        synchronized (lock) {
            lock.notify();
        }
        worker.join();
        System.out.println("State after death:  " + worker.getState()); // TERMINATED

        System.out.println("\n=== 2. Cooperative Interruption Protocol ===");
        Thread computeTask = new Thread(() -> {
            long count = 0;
            // Proper cooperative checking using Thread.currentThread().isInterrupted()
            while (!Thread.currentThread().isInterrupted()) {
                count++;
            }
            System.out.println("Compute task gracefully acknowledged interruption after " + count + " iterations.");
        });
        computeTask.start();
        Thread.sleep(20);
        computeTask.interrupt();
        computeTask.join();

        System.out.println("\n=== 3. ThreadLocal in Pooled Threads (Memory Leak & Context Bleed) ===");
        // Single thread pool simulating web worker thread reuse
        ExecutorService pool = Executors.newFixedThreadPool(1);

        // Task 1: Sets context for User-A but forgets to remove()!
        pool.submit(() -> {
            userContext.set("User-A-Authentication-Token");
            System.out.println("Task 1 executed by " + Thread.currentThread().getName() + " -> Set: " + userContext.get());
        }).get();

        // Task 2: Executed on the SAME pooled thread without setting context
        pool.submit(() -> {
            String leakedContext = userContext.get();
            System.out.println("Task 2 executed by " + Thread.currentThread().getName() + " -> LEAKED CONTEXT FOUND: " + leakedContext);
        }).get();

        // Task 3: Best Practice with try-finally cleanup
        pool.submit(() -> {
            try {
                userContext.set("User-C-Authentication-Token");
                System.out.println("Task 3 running with clean context: " + userContext.get());
            } finally {
                userContext.remove(); // CRITICAL: Always remove in finally!
                System.out.println("Task 3 cleaned up context successfully.");
            }
        }).get();

        // Task 4: Verify context is now null
        pool.submit(() -> {
            System.out.println("Task 4 sees clean context: " + userContext.get());
        }).get();

        pool.shutdown();
    }
}
