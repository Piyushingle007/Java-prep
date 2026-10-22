package com.interview.mastery.concurrency;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;

/**
 * Demonstrates Concurrency Design Patterns: Producer-Consumer with Poison Pill shutdown,
 * and Thread Confinement pattern.
 */
public class ProducerConsumerPatternDemo {

    // Sentinel object acting as the Poison Pill to signal shutdown
    private static final String POISON_PILL = new String("POISON_PILL");

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Producer-Consumer with Poison Pill Graceful Shutdown ===");
        BlockingQueue<String> channel = new ArrayBlockingQueue<>(5);

        // Consumer thread confined to processing items sequentially
        Thread consumer = new Thread(() -> {
            try {
                int processed = 0;
                while (true) {
                    String message = channel.take();
                    // Poison pill check
                    if (message == POISON_PILL) {
                        System.out.println("[Consumer] Encountered Poison Pill! Shutting down gracefully...");
                        break;
                    }
                    processed++;
                    System.out.println("[Consumer] Processed: " + message);
                }
                System.out.println("[Consumer] Total messages processed: " + processed);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "EventConsumer");

        consumer.start();

        // Producer submits messages
        for (int i = 1; i <= 3; i++) {
            channel.put("Event-Message-" + i);
        }

        // Producer signals end-of-stream via Poison Pill
        channel.put(POISON_PILL);
        consumer.join();

        System.out.println("\n=== 2. Thread Confinement Verification ===");
        // Thread Confinement: State is modified strictly by the confined single thread
        System.out.println("Consumer terminated cleanly. Channel remaining capacity: " + channel.remainingCapacity());
    }
}
