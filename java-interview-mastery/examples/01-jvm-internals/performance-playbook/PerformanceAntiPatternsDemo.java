package com.interview.mastery.performance;

import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;

/**
 * Demonstrates before/after benchmarks for top JVM performance anti-patterns:
 * 1. String Concatenation in loops vs StringBuilder.
 * 2. Autoboxing in hot calculation paths vs Primitives.
 * 3. Exception-as-control-flow vs Guard conditions.
 * 4. LinkedList vs ArrayList sequential iteration.
 */
public final class PerformanceAntiPatternsDemo {

    public static void main(String[] args) {
        System.out.println("=== Top JVM Performance Anti-Patterns Benchmarks ===");

        benchmarkStringConcatenation();
        benchmarkAutoboxing();
        benchmarkExceptionControlFlow();
        benchmarkListTraversal();
    }

    private static void benchmarkStringConcatenation() {
        int iterations = 10_000;

        // Anti-pattern: String concatenation in loop creates thousands of intermediate objects
        long startBad = System.nanoTime();
        String resultBad = "";
        for (int i = 0; i < iterations; i++) {
            resultBad += "a";
        }
        long durationBad = System.nanoTime() - startBad;

        // Optimized: Pre-sized StringBuilder
        long startGood = System.nanoTime();
        StringBuilder sb = new StringBuilder(iterations);
        for (int i = 0; i < iterations; i++) {
            sb.append("a");
        }
        String resultGood = sb.toString();
        long durationGood = System.nanoTime() - startGood;

        System.out.printf("1. String Concatenation (%d iterations):%n", iterations);
        System.out.printf("   - Bad (String + )  : %9d ns (Length: %d)%n", durationBad, resultBad.length());
        System.out.printf("   - Good (StringBuilder): %9d ns (Length: %d)%n", durationGood, resultGood.length());
        System.out.printf("   - Speedup          : %.2fx faster%n%n", (double) durationBad / Math.max(durationGood, 1));
    }

    private static void benchmarkAutoboxing() {
        int iterations = 2_000_000;

        // Anti-pattern: Autoboxing Long
        long startBad = System.nanoTime();
        Long sumBad = 0L;
        for (int i = 0; i < iterations; i++) {
            sumBad += i; // Unbox, add, rebox
        }
        long durationBad = System.nanoTime() - startBad;

        // Optimized: Primitive long
        long startGood = System.nanoTime();
        long sumGood = 0L;
        for (int i = 0; i < iterations; i++) {
            sumGood += i;
        }
        long durationGood = System.nanoTime() - startGood;

        System.out.printf("2. Autoboxing vs Primitive (%d iterations):%n", iterations);
        System.out.printf("   - Bad (Long box)   : %9d ns (Sum: %d)%n", durationBad, sumBad);
        System.out.printf("   - Good (long prim) : %9d ns (Sum: %d)%n", durationGood, sumGood);
        System.out.printf("   - Speedup          : %.2fx faster%n%n", (double) durationBad / Math.max(durationGood, 1));
    }

    private static void benchmarkExceptionControlFlow() {
        int iterations = 100_000;

        // Anti-pattern: Using try-catch with fillInStackTrace() for flow validation
        long startBad = System.nanoTime();
        int badErrors = 0;
        for (int i = 0; i < iterations; i++) {
            try {
                if (i % 2 == 0) {
                    throw new IllegalArgumentException("Invalid input");
                }
            } catch (IllegalArgumentException e) {
                badErrors++;
            }
        }
        long durationBad = System.nanoTime() - startBad;

        // Optimized: Guard condition return
        long startGood = System.nanoTime();
        int goodErrors = 0;
        for (int i = 0; i < iterations; i++) {
            if (i % 2 == 0) {
                goodErrors++;
            }
        }
        long durationGood = System.nanoTime() - startGood;

        System.out.printf("3. Exception as Control Flow (%d iterations):%n", iterations);
        System.out.printf("   - Bad (try-catch)  : %9d ns (Errors: %d)%n", durationBad, badErrors);
        System.out.printf("   - Good (if guard)  : %9d ns (Errors: %d)%n", durationGood, goodErrors);
        System.out.printf("   - Speedup          : %.2fx faster%n%n", (double) durationBad / Math.max(durationGood, 1));
    }

    private static void benchmarkListTraversal() {
        int size = 100_000;
        List<Integer> arrayList = new ArrayList<>(size);
        List<Integer> linkedList = new LinkedList<>();

        for (int i = 0; i < size; i++) {
            arrayList.add(i);
            linkedList.add(i);
        }

        // Sequential traversal ArrayList (Cache-friendly contiguous array)
        long startArray = System.nanoTime();
        long sumArray = 0;
        for (int val : arrayList) {
            sumArray += val;
        }
        long durationArray = System.nanoTime() - startArray;

        // Sequential traversal LinkedList (Pointer chasing, cache misses)
        long startLinked = System.nanoTime();
        long sumLinked = 0;
        for (int val : linkedList) {
            sumLinked += val;
        }
        long durationLinked = System.nanoTime() - startLinked;

        System.out.printf("4. ArrayList vs LinkedList Iteration (%d elements):%n", size);
        System.out.printf("   - ArrayList        : %9d ns (Sum: %d)%n", durationArray, sumArray);
        System.out.printf("   - LinkedList       : %9d ns (Sum: %d)%n", durationLinked, sumLinked);
        System.out.printf("   - ArrayList Speedup: %.2fx faster%n", (double) durationLinked / Math.max(durationArray, 1));
    }
}
