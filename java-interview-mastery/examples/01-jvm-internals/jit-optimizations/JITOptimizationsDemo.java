package com.interview.mastery.jit;

/**
 * Demonstrates:
 * 1. JIT Warm-up Effect: Execution speed difference between early interpreted runs
 *    and JIT C2 compiled native execution.
 * 2. Microbenchmarking Pitfall: Dead-Code Elimination (DCE).
 * 3. Method inlining threshold effects.
 */
public final class JITOptimizationsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. JIT Warm-Up & Compilation Effect ===");
        demonstrateWarmupEffect();

        System.out.println("\n=== 2. Microbenchmark Pitfall: Dead-Code Elimination ===");
        demonstrateDeadCodeElimination();
    }

    private static void demonstrateWarmupEffect() {
        // Run cold iterations (Interpreted / C1 tier)
        long coldStart = System.nanoTime();
        long coldResult = 0;
        for (int i = 0; i < 500; i++) {
            coldResult += calculateSum(i);
        }
        long coldDuration = System.nanoTime() - coldStart;
        System.out.printf("Cold Iterations (500 runs)  : %8d ns (Result: %d)%n", coldDuration, coldResult);

        // Warm up JIT compiler with 20,000 invocations to trigger C2 Tier 4 compilation
        for (int i = 0; i < 20_000; i++) {
            calculateSum(i);
        }

        // Run warm iterations (Compiled C2 native code with inlining)
        long warmStart = System.nanoTime();
        long warmResult = 0;
        for (int i = 0; i < 500; i++) {
            warmResult += calculateSum(i);
        }
        long warmDuration = System.nanoTime() - warmStart;
        System.out.printf("Warm Iterations (500 runs)  : %8d ns (Result: %d)%n", warmDuration, warmResult);

        double speedup = (double) coldDuration / Math.max(warmDuration, 1);
        System.out.printf("JIT Optimization Speedup     : %.2fx faster%n", speedup);
    }

    private static void demonstrateDeadCodeElimination() {
        // Anti-pattern: result is never consumed or returned.
        // The JIT compiler detects this as dead code and completely eliminates the loop!
        long startDce = System.nanoTime();
        for (int i = 0; i < 1_000_000; i++) {
            int unused = i * 2; // Dead code
        }
        long durationDce = System.nanoTime() - startDce;
        System.out.printf("Eliminated Dead-Code Loop (1M iterations) : %8d ns%n", durationDce);

        // Correct pattern: consume result (Blackhole simulation)
        long startLive = System.nanoTime();
        long blackhole = 0;
        for (int i = 0; i < 1_000_000; i++) {
            blackhole += (i * 2);
        }
        long durationLive = System.nanoTime() - startLive;
        System.out.printf("Live Work Loop with Blackhole (1M iterations): %8d ns (Result: %d)%n",
                durationLive, blackhole);
    }

    /**
     * Target method for JIT inlining and C2 compilation.
     * With 10 operations, it is well below the default -XX:MaxInlineSize=35 bytes.
     */
    public static long calculateSum(int bound) {
        long sum = 0;
        for (int i = 0; i < 50; i++) {
            sum += (i * 3) ^ bound;
        }
        return sum;
    }
}
