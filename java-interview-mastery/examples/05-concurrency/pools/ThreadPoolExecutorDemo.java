package com.interview.mastery.concurrency;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Demonstrates ThreadPoolExecutor worker lifecycle, queue saturation,
 * custom ThreadFactory naming, CallerRunsPolicy backpressure, and clean 2-phase shutdown.
 */
public class ThreadPoolExecutorDemo {

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. ThreadPoolExecutor Sizing & Saturation Lifecycle ===");
        // Custom thread factory with descriptive names
        AtomicInteger threadId = new AtomicInteger(1);
        ThreadFactory customFactory = r -> {
            Thread t = new Thread(r, "AppWorker-" + threadId.getAndIncrement());
            t.setDaemon(false);
            return t;
        };

        // Core=2, Max=4, Queue=2 (Bounded ArrayBlockingQueue)
        // Saturation order:
        // 1. Up to corePoolSize (2) -> creates new worker threads
        // 2. Beyond core -> enqueues in workQueue (capacity 2)
        // 3. Queue full -> expands up to maximumPoolSize (creates 2 more workers: 4 total)
        // 4. Queue full & max reached -> triggers RejectedExecutionHandler
        ThreadPoolExecutor executor = new ThreadPoolExecutor(
                2,                               // corePoolSize
                4,                               // maximumPoolSize
                10, TimeUnit.SECONDS,            // keepAliveTime
                new ArrayBlockingQueue<>(2),     // bounded workQueue
                customFactory,
                new ThreadPoolExecutor.CallerRunsPolicy() // Backpressure: caller thread executes overflow!
        );

        // Submit 6 tasks
        for (int i = 1; i <= 6; i++) {
            final int taskId = i;
            executor.execute(() -> {
                System.out.printf("Task %d executed by %s (Active: %d, Pool: %d, Queue: %d)%n",
                        taskId, Thread.currentThread().getName(),
                        executor.getActiveCount(), executor.getPoolSize(), executor.getQueue().size());
                try {
                    Thread.sleep(50);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            });
        }

        System.out.println("\n=== 2. Two-Phase Graceful Shutdown Protocol ===");
        // Step 1: Reject new tasks, allow queued tasks to finish
        executor.shutdown();
        System.out.println("Initiated shutdown(). Accepting new tasks? " + !executor.isShutdown());

        // Step 2: Wait up to 5 seconds for existing tasks to terminate
        if (!executor.awaitTermination(2, TimeUnit.SECONDS)) {
            System.out.println("Pool did not terminate in time! Calling shutdownNow()...");
            executor.shutdownNow(); // Cancels active workers via thread.interrupt()
        } else {
            System.out.println("Pool terminated gracefully within timeout.");
        }
        System.out.println("Executor terminated? " + executor.isTerminated());
    }
}
