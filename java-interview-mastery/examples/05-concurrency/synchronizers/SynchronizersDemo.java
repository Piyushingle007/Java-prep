package com.interview.mastery.concurrency;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Demonstrates Concurrency Synchronizers: CountDownLatch (one-shot gate),
 * CyclicBarrier (reusable rendezvous with action), and Semaphore (permit rate-limiting).
 */
public class SynchronizersDemo {

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. CountDownLatch One-Shot Initialization Gate ===");
        int serviceCount = 3;
        CountDownLatch latch = new CountDownLatch(serviceCount);

        for (int i = 1; i <= serviceCount; i++) {
            final int id = i;
            new Thread(() -> {
                try {
                    Thread.sleep(20 * id);
                    System.out.println("Service " + id + " initialized.");
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    latch.countDown(); // Decrements count
                }
            }).start();
        }

        System.out.println("Main thread waiting for services to initialize...");
        latch.await(); // Blocks until count reaches 0
        System.out.println("All services initialized. System startup complete.");

        System.out.println("\n=== 2. CyclicBarrier Reusable Multiphase Rendezvous ===");
        int parties = 3;
        AtomicInteger phaseCounter = new AtomicInteger(1);

        // Barrier action runs when all parties arrive, executed by the last thread to arrive
        CyclicBarrier barrier = new CyclicBarrier(parties, () -> {
            System.out.println(">>> Barrier Action Executed for Phase " + phaseCounter.getAndIncrement() + " <<<");
        });

        ExecutorService executor = Executors.newFixedThreadPool(parties);
        for (int i = 1; i <= parties; i++) {
            final int workerId = i;
            executor.submit(() -> {
                try {
                    // Round 1
                    System.out.println("Worker " + workerId + " working on Step 1...");
                    Thread.sleep(15 * workerId);
                    barrier.await(); // Await barrier

                    // Round 2 (Barrier is reused!)
                    System.out.println("Worker " + workerId + " working on Step 2...");
                    Thread.sleep(10 * workerId);
                    barrier.await();
                } catch (InterruptedException | BrokenBarrierException e) {
                    Thread.currentThread().interrupt();
                }
            });
        }
        executor.shutdown();
        executor.awaitTermination(2, TimeUnit.SECONDS);

        System.out.println("\n=== 3. Semaphore Permit Rate Limiting ===");
        // Bounded pool: max 2 concurrent database connections
        Semaphore connectionPool = new Semaphore(2);

        Runnable dbTask = () -> {
            try {
                connectionPool.acquire(); // Blocks if 0 permits
                System.out.printf("[%s] Acquired DB permit. Available permits: %d%n",
                        Thread.currentThread().getName(), connectionPool.availablePermits());
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                connectionPool.release(); // Returns permit
                System.out.printf("[%s] Released DB permit. Available permits: %d%n",
                        Thread.currentThread().getName(), connectionPool.availablePermits());
            }
        };

        Thread t1 = new Thread(dbTask, "Client-1");
        Thread t2 = new Thread(dbTask, "Client-2");
        Thread t3 = new Thread(dbTask, "Client-3");

        t1.start(); t2.start(); t3.start();
        t1.join(); t2.join(); t3.join();
    }
}
