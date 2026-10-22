package com.interview.mastery.practices;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Demonstrates Microbenchmarking Pitfalls and Production Logging Mechanics:
 * 1. Dead Code Elimination (DCE) vs Blackhole consumption.
 * 2. Constant folding simulation.
 * 3. Mapped Diagnostic Context (MDC) thread-local correlation pattern.
 */
public class JmhAndTestingPatternsDemo {

    // Simulating JMH Blackhole to prevent JIT Dead Code Elimination
    public static class Blackhole {
        public volatile int blackhole;

        public void consume(int value) {
            this.blackhole = value;
        }

        public void consume(Object obj) {
            if (obj != null) {
                this.blackhole = obj.hashCode();
            }
        }
    }

    // Flawed benchmark method prone to Dead Code Elimination
    public static void flawedBenchmark(int iterations) {
        long start = System.nanoTime();
        for (int i = 0; i < iterations; i++) {
            int result = compute(i); // JIT compiler detects 'result' is never read and eliminates loop!
        }
        long duration = System.nanoTime() - start;
        System.out.printf("Flawed benchmark (DCE prone): %,d ns total (%.2f ns/op)%n",
                duration, (double) duration / iterations);
    }

    // Correct benchmark method using Blackhole to ensure computation occurs
    public static void blackholeBenchmark(int iterations, Blackhole bh) {
        long start = System.nanoTime();
        for (int i = 0; i < iterations; i++) {
            int result = compute(i);
            bh.consume(result); // Result is consumed by volatile field write
        }
        long duration = System.nanoTime() - start;
        System.out.printf("Blackhole benchmark (Accurate): %,d ns total (%.2f ns/op)%n",
                duration, (double) duration / iterations);
    }

    private static int compute(int x) {
        return (x * 31) ^ (x >> 3);
    }

    // Simulating Mapped Diagnostic Context (MDC) for request tracing
    public static class SimpleMDC {
        private static final ThreadLocal<Map<String, String>> context =
                ThreadLocal.withInitial(ConcurrentHashMap::new);

        public static void put(String key, String val) {
            context.get().put(key, val);
        }

        public static String get(String key) {
            return context.get().get(key);
        }

        public static void clear() {
            context.get().clear();
            context.remove();
        }

        public static void log(String level, String message) {
            String traceId = get("traceId");
            String userId = get("userId");
            System.out.printf("[%s] [traceId=%s, userId=%s] %s%n",
                    level, traceId != null ? traceId : "N/A", userId != null ? userId : "N/A", message);
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. JMH Microbenchmarking Traps (DCE Demonstration) ===");
        int iterations = 10_000_000;
        Blackhole bh = new Blackhole();

        // Warmup JIT C2 compiler
        for (int i = 0; i < 50_000; i++) {
            bh.consume(compute(i));
        }

        flawedBenchmark(iterations);
        blackholeBenchmark(iterations, bh);

        System.out.println("\n=== 2. Mapped Diagnostic Context (MDC) Correlation Pattern ===");
        SimpleMDC.put("traceId", "req-tx-98741");
        SimpleMDC.put("userId", "usr-4091");

        SimpleMDC.log("INFO", "Authenticating incoming REST payload");
        SimpleMDC.log("INFO", "Processing order checkout for 3 items");
        SimpleMDC.clear();

        SimpleMDC.log("INFO", "Worker thread executing background maintenance");
    }
}
