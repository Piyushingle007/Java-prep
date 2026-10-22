package com.interview.mastery.functional;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Demonstrates Stream pipeline internals: lazy evaluation, vertical execution flow,
 * stateless vs stateful intermediate operations, primitive specialization, and stream reuse hazards.
 */
public class StreamPipelineDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Lazy Evaluation & Vertical Pipeline Flow ===");
        List<String> auditTrail = new ArrayList<>();
        List<String> names = List.of("Alice", "Bob", "Charlie", "David", "Edward");

        // Elements are processed vertically (one element through all stages), not horizontally (all through filter, then all through map)
        String match = names.stream()
                .filter(name -> {
                    auditTrail.add("filter(" + name + ")");
                    return name.length() > 4;
                })
                .map(name -> {
                    auditTrail.add("map(" + name + ")");
                    return name.toUpperCase();
                })
                .findFirst()
                .orElse("NONE");

        System.out.println("Result of findFirst: " + match);
        System.out.println("Execution trace (vertical flow with short-circuit):");
        auditTrail.forEach(step -> System.out.println("  -> " + step));

        System.out.println("\n=== 2. Stateful Intermediate Operations (Pipeline Barrier) ===");
        auditTrail.clear();
        List<String> sortedNames = names.stream()
                .filter(name -> {
                    auditTrail.add("filter(" + name + ")");
                    return name.length() >= 3;
                })
                .sorted((a, b) -> {
                    auditTrail.add("compare(" + a + ", " + b + ")");
                    return a.compareTo(b);
                })
                .map(name -> {
                    auditTrail.add("map(" + name + ")");
                    return name.toLowerCase();
                })
                .limit(2)
                .toList();

        System.out.println("Sorted & Limited Result: " + sortedNames);
        System.out.println("Total steps executed across barrier: " + auditTrail.size());

        System.out.println("\n=== 3. Autoboxing Cost: Stream<Integer> vs IntStream ===");
        int count = 5_000_000;
        
        long startBoxed = System.nanoTime();
        long sumBoxed = Stream.iterate(0, i -> i + 1)
                .limit(count)
                .mapToInt(Integer::intValue)
                .sum();
        long durationBoxed = System.nanoTime() - startBoxed;

        long startPrimitive = System.nanoTime();
        long sumPrimitive = IntStream.range(0, count).asLongStream().sum();
        long durationPrimitive = System.nanoTime() - startPrimitive;

        System.out.printf("Stream<Integer> boxed: sum=%d in %.2f ms%n", sumBoxed, durationBoxed / 1_000_000.0);
        System.out.printf("IntStream primitive:   sum=%d in %.2f ms%n", sumPrimitive, durationPrimitive / 1_000_000.0);
        System.out.printf("Speedup factor: %.1fx faster%n", (double) durationBoxed / durationPrimitive);

        System.out.println("\n=== 4. Stream Reuse Exception ===");
        Stream<String> reusableCandidate = Stream.of("Alpha", "Beta", "Gamma");
        long c = reusableCandidate.count();
        System.out.println("First terminal count: " + c);
        try {
            reusableCandidate.findFirst();
        } catch (IllegalStateException e) {
            System.out.println("Caught expected exception on re-use: " + e.getClass().getSimpleName() + " - " + e.getMessage());
        }
    }
}
