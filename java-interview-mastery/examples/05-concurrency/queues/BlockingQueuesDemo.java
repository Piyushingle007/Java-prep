package com.interview.mastery.concurrency;

import java.util.concurrent.*;

/**
 * Demonstrates Concurrent & Blocking Queues: ArrayBlockingQueue vs LinkedBlockingQueue lock architecture,
 * SynchronousQueue direct handoff, and DelayQueue expiration ordering.
 */
public class BlockingQueuesDemo {

    // Delayed item for DelayQueue
    static class DelayedTask implements Delayed {
        private final String name;
        private final long triggerTimeEpochMs;

        public DelayedTask(String name, long delayMs) {
            this.name = name;
            this.triggerTimeEpochMs = System.currentTimeMillis() + delayMs;
        }

        @Override
        public long getDelay(TimeUnit unit) {
            long diff = triggerTimeEpochMs - System.currentTimeMillis();
            return unit.convert(diff, TimeUnit.MILLISECONDS);
        }

        @Override
        public int compareTo(Delayed other) {
            return Long.compare(this.triggerTimeEpochMs, ((DelayedTask) other).triggerTimeEpochMs);
        }

        @Override
        public String toString() {
            return name + "(ready in " + Math.max(0, triggerTimeEpochMs - System.currentTimeMillis()) + "ms)";
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. SynchronousQueue Direct Thread-to-Thread Handoff ===");
        // SynchronousQueue has capacity of 0; put() blocks until another thread calls take()
        BlockingQueue<String> syncQueue = new SynchronousQueue<>();

        Thread consumer = new Thread(() -> {
            try {
                System.out.println("[Sync Consumer] Waiting to take handoff...");
                String item = syncQueue.take(); // Blocks until producer arrives
                System.out.println("[Sync Consumer] Successfully received handoff: " + item);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        consumer.start();

        Thread.sleep(50);
        System.out.println("[Sync Producer] Handing off item to waiting thread...");
        syncQueue.put("Payload-Direct-Rendezvous");
        consumer.join();

        System.out.println("\n=== 2. DelayQueue Expiration Verification ===");
        BlockingQueue<DelayedTask> delayQueue = new DelayQueue<>();

        // Insert items out of order: Task 3 (300ms), Task 1 (100ms), Task 2 (200ms)
        delayQueue.put(new DelayedTask("Task-300ms", 300));
        delayQueue.put(new DelayedTask("Task-100ms", 100));
        delayQueue.put(new DelayedTask("Task-200ms", 200));

        System.out.println("Inserted 3 delayed tasks. Consuming in expiration order:");
        long start = System.currentTimeMillis();
        for (int i = 0; i < 3; i++) {
            DelayedTask task = delayQueue.take(); // Blocks until the head item's delay has expired
            long elapsed = System.currentTimeMillis() - start;
            System.out.printf("  Took %s after %d ms%n", task.name, elapsed);
        }
    }
}
