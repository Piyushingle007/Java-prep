package com.interview.mastery.concurrency;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.*;

/**
 * Demonstrates ReentrantLock, explicit Condition queues (eliminating thunderous herd),
 * StampedLock optimistic reads, and AQS state mechanics.
 */
public class LocksAndAqsDemo {

    // 1. Dual-Condition Bounded Queue using ReentrantLock
    static class ConditionQueue<T> {
        private final Object[] items;
        private int putIndex, takeIndex, count;
        private final Lock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition();
        private final Condition notEmpty = lock.newCondition();

        public ConditionQueue(int capacity) {
            this.items = new Object[capacity];
        }

        public void put(T x) throws InterruptedException {
            lock.lock();
            try {
                while (count == items.length) {
                    notFull.await(); // Sleeps specifically on notFull queue
                }
                items[putIndex] = x;
                if (++putIndex == items.length) putIndex = 0;
                count++;
                notEmpty.signal(); // Wakes ONLY one waiting consumer, avoiding thunderous herd!
            } finally {
                lock.unlock();
            }
        }

        @SuppressWarnings("unchecked")
        public T take() throws InterruptedException {
            lock.lock();
            try {
                while (count == 0) {
                    notEmpty.await();
                }
                T x = (T) items[takeIndex];
                if (++takeIndex == items.length) takeIndex = 0;
                count--;
                notFull.signal(); // Wakes ONLY one waiting producer!
                return x;
            } finally {
                lock.unlock();
            }
        }
    }

    // 2. StampedLock Optimistic Reading
    static class OptimisticPoint {
        private double x, y;
        private final StampedLock sl = new StampedLock();

        public void move(double deltaX, double deltaY) {
            long stamp = sl.writeLock(); // Exclusive write lock
            try {
                x += deltaX;
                y += deltaY;
            } finally {
                sl.unlockWrite(stamp);
            }
        }

        public double distanceFromOrigin() {
            // Optimistic read does NOT acquire any lock or mutate synchronization state!
            long stamp = sl.tryOptimisticRead();
            double curX = x;
            double curY = y;
            if (!sl.validate(stamp)) { // If writer modified coordinates concurrently, stamp is invalid
                stamp = sl.readLock(); // Fallback to pessimistic shared read lock
                try {
                    curX = x;
                    curY = y;
                } finally {
                    sl.unlockRead(stamp);
                }
            }
            return Math.sqrt(curX * curX + curY * curY);
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. ReentrantLock tryLock with Timeout ===");
        Lock lock = new ReentrantLock();
        lock.lock();
        Thread contender = new Thread(() -> {
            try {
                boolean acquired = lock.tryLock(50, TimeUnit.MILLISECONDS);
                System.out.println("Contender acquired lock within 50ms? " + acquired);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        contender.start();
        contender.join();
        lock.unlock();

        System.out.println("\n=== 2. Dual-Condition Signal Verification ===");
        ConditionQueue<String> queue = new ConditionQueue<>(2);
        queue.put("Message-1");
        queue.put("Message-2");
        System.out.println("Successfully put 2 items into condition queue.");
        System.out.println("Took: " + queue.take());
        System.out.println("Took: " + queue.take());

        System.out.println("\n=== 3. StampedLock Optimistic Read Verification ===");
        OptimisticPoint point = new OptimisticPoint();
        point.move(3.0, 4.0);
        double dist = point.distanceFromOrigin();
        System.out.println("Distance calculated via optimistic read: " + dist);
    }
}
