package com.interview.mastery.concurrency;

import java.util.concurrent.atomic.AtomicInteger;

/**
 * Demonstrates Java Memory Model (JMM) visibility, volatile happens-before rules,
 * piggybacking safe publication, and why volatile does NOT guarantee atomicity for count++.
 */
public class VolatileAndVisibilityDemo {

    // Test 1: Volatile vs Non-Volatile Flag Visibility
    static class VisibilityTask {
        private volatile boolean stopRequested = false;

        public void requestStop() {
            stopRequested = true;
        }

        public void runLoop() {
            long iterations = 0;
            // Without volatile, JIT compiler may hoist check to: if (!stopRequested) while(true) iterations++;
            while (!stopRequested) {
                iterations++;
            }
            System.out.println("Loop terminated gracefully after " + iterations + " iterations via volatile write.");
        }
    }

    // Test 2: Piggybacking on Happens-Before
    static class PiggybackPublication {
        private int regularData = 0;
        private volatile boolean ready = false;

        public void writer() {
            regularData = 42; // Action 1: plain write
            ready = true;     // Action 2: volatile write (StoreStore barrier prevents reordering 1 and 2)
        }

        public int reader() {
            if (ready) {      // Action 3: volatile read (LoadLoad / LoadStore barrier)
                return regularData; // Action 4: guaranteed to see 42 due to transitive happens-before!
            }
            return -1;
        }
    }

    // Test 3: Volatile is NOT Atomic for Compound Operations
    static class NonAtomicCounter {
        private volatile int count = 0;

        public void increment() {
            count++; // Bytecode: getfield, iadd, putfield (RMW - Read-Modify-Write is NOT atomic)
        }

        public int getCount() {
            return count;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Volatile Visibility Verification ===");
        VisibilityTask task = new VisibilityTask();
        Thread worker = new Thread(task::runLoop, "VisibilityWorker");
        worker.start();

        Thread.sleep(20);
        task.requestStop();
        worker.join(2000);
        System.out.println("Worker thread finished. Alive? " + worker.isAlive());

        System.out.println("\n=== 2. Safe Publication Piggybacking ===");
        PiggybackPublication publication = new PiggybackPublication();
        Thread t1 = new Thread(publication::writer);
        t1.start();
        t1.join();
        System.out.println("Reader observed published regularData: " + publication.reader());

        System.out.println("\n=== 3. Volatile Non-Atomicity Trap (count++) ===");
        NonAtomicCounter counter = new NonAtomicCounter();
        int threads = 10;
        int incrementsPerThread = 5_000;
        Thread[] threadPool = new Thread[threads];

        for (int i = 0; i < threads; i++) {
            threadPool[i] = new Thread(() -> {
                for (int j = 0; j < incrementsPerThread; j++) {
                    counter.increment();
                }
            });
            threadPool[i].start();
        }

        for (Thread t : threadPool) {
            t.join();
        }

        System.out.println("Expected count: " + (threads * incrementsPerThread));
        System.out.println("Actual count:   " + counter.getCount()
                + " (Lost updates: " + ((threads * incrementsPerThread) - counter.getCount()) + ")");
    }
}
