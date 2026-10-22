package com.interview.mastery.concurrency;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Demonstrates Senior Concurrency Interview Scenarios:
 * 1. Coordinated Alternating Printing (Odd / Even threads)
 * 2. Token Bucket Rate Limiter
 */
public class RateLimiterAndCoordinatedPrintingDemo {

    // 1. Coordinated Odd-Even Printing using Lock & Condition
    static class OddEvenPrinter {
        private int current = 1;
        private final int max;
        private final Lock lock = new ReentrantLock();
        private final Condition condition = lock.newCondition();

        OddEvenPrinter(int max) { this.max = max; }

        public void printOdd() {
            while (current <= max) {
                lock.lock();
                try {
                    while (current % 2 == 0 && current <= max) {
                        condition.await();
                    }
                    if (current <= max) {
                        System.out.println("[OddThread]  " + current);
                        current++;
                        condition.signalAll();
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    lock.unlock();
                }
            }
        }

        public void printEven() {
            while (current <= max) {
                lock.lock();
                try {
                    while (current % 2 != 0 && current <= max) {
                        condition.await();
                    }
                    if (current <= max) {
                        System.out.println("[EvenThread] " + current);
                        current++;
                        condition.signalAll();
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    lock.unlock();
                }
            }
        }
    }

    // 2. Token Bucket Rate Limiter
    static class TokenBucketRateLimiter {
        private final int maxTokens;
        private final Semaphore semaphore;
        private final ScheduledExecutorService scheduler;

        public TokenBucketRateLimiter(int maxTokens, long refillPeriodMs) {
            this.maxTokens = maxTokens;
            this.semaphore = new Semaphore(maxTokens);
            this.scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
                Thread t = new Thread(r, "TokenRefiller");
                t.setDaemon(true);
                return t;
            });

            // Refill tokens periodically up to capacity
            this.scheduler.scheduleAtFixedRate(() -> {
                int toAdd = this.maxTokens - semaphore.availablePermits();
                if (toAdd > 0) {
                    semaphore.release(toAdd);
                }
            }, refillPeriodMs, refillPeriodMs, TimeUnit.MILLISECONDS);
        }

        public boolean tryAcquire() {
            return semaphore.tryAcquire();
        }

        public void shutdown() {
            scheduler.shutdown();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Coordinated Odd-Even Thread Printing ===");
        OddEvenPrinter printer = new OddEvenPrinter(6);
        Thread oddThread = new Thread(printer::printOdd, "OddPrinter");
        Thread evenThread = new Thread(printer::printEven, "EvenPrinter");

        oddThread.start();
        evenThread.start();
        oddThread.join();
        evenThread.join();

        System.out.println("\n=== 2. Token Bucket Rate Limiter Verification ===");
        // Max 2 tokens, refills every 100ms
        TokenBucketRateLimiter rateLimiter = new TokenBucketRateLimiter(2, 100);

        System.out.println("Acquire 1: " + rateLimiter.tryAcquire()); // true
        System.out.println("Acquire 2: " + rateLimiter.tryAcquire()); // true
        System.out.println("Acquire 3 (exceeds burst capacity): " + rateLimiter.tryAcquire()); // false

        System.out.println("Waiting 120ms for token refill...");
        Thread.sleep(120);
        System.out.println("Acquire 4 after refill: " + rateLimiter.tryAcquire()); // true

        rateLimiter.shutdown();
    }
}
