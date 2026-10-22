package com.interview.mastery.concurrency;

import java.util.concurrent.ForkJoinPool;
import java.util.concurrent.RecursiveTask;

/**
 * Demonstrates Fork/Join framework, RecursiveTask divide-and-conquer parallel reduction,
 * work-stealing mechanics, and threshold tuning.
 */
public class ForkJoinDemo {

    // Threshold below which computation is sequential
    private static final int THRESHOLD = 100_000;

    static class ParallelSumTask extends RecursiveTask<Long> {
        private final long[] array;
        private final int start;
        private final int end;

        ParallelSumTask(long[] array, int start, int end) {
            this.array = array;
            this.start = start;
            this.end = end;
        }

        @Override
        protected Long compute() {
            int length = end - start;
            if (length <= THRESHOLD) {
                // Base case: compute sequentially
                long sum = 0;
                for (int i = start; i < end; i++) {
                    sum += array[i];
                }
                return sum;
            } else {
                // Recursive step: split in halves
                int mid = start + length / 2;
                ParallelSumTask leftTask = new ParallelSumTask(array, start, mid);
                ParallelSumTask rightTask = new ParallelSumTask(array, mid, end);

                // Fork left task asynchronously (pushes to current worker's deque)
                leftTask.fork();
                // Compute right task directly on the current thread (avoids extra scheduling overhead!)
                long rightResult = rightTask.compute();
                // Join left task (work-stealing happens if another worker stole leftTask)
                long leftResult = leftTask.join();

                return leftResult + rightResult;
            }
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. ForkJoinPool Parallel Reduction Benchmark ===");
        int size = 10_000_000;
        long[] data = new long[size];
        for (int i = 0; i < size; i++) {
            data[i] = i + 1;
        }

        ForkJoinPool fjPool = new ForkJoinPool(Runtime.getRuntime().availableProcessors());
        System.out.println("ForkJoinPool parallelism level: " + fjPool.getParallelism());

        // Warm-up run
        ParallelSumTask warmup = new ParallelSumTask(data, 0, size);
        fjPool.invoke(warmup);

        // Timed run
        long start = System.nanoTime();
        ParallelSumTask task = new ParallelSumTask(data, 0, size);
        long totalSum = fjPool.invoke(task);
        long duration = System.nanoTime() - start;

        // Mathematical formula check: n * (n + 1) / 2
        long expected = ((long) size * (size + 1)) / 2;
        System.out.printf("Computed sum: %d (Expected: %d)%n", totalSum, expected);
        System.out.printf("Time taken for 10M elements: %.2f ms%n", duration / 1_000_000.0);
        System.out.println("Sum matched expected formula? " + (totalSum == expected));

        fjPool.shutdown();
    }
}
