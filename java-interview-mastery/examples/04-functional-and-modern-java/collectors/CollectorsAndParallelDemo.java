package com.interview.mastery.functional;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ForkJoinPool;
import java.util.stream.Collector;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Demonstrates downstream collectors (groupingBy, teeing), custom Collector.of() implementation,
 * and parallel stream hazards (commonPool saturation, non-thread-safe accumulation).
 */
public class CollectorsAndParallelDemo {

    record Employee(String name, String department, double salary) {}

    public static void main(String[] args) {
        List<Employee> employees = List.of(
                new Employee("Alice", "Engineering", 120_000),
                new Employee("Bob", "Engineering", 110_000),
                new Employee("Charlie", "Sales", 90_000),
                new Employee("Diana", "Sales", 95_000),
                new Employee("Evan", "Engineering", 130_000),
                new Employee("Fiona", "HR", 80_000)
        );

        System.out.println("=== 1. Downstream Collectors & Teeing (Java 12+) ===");
        // Multi-level grouping: Department -> Highest earning employee name
        Map<String, Optional<String>> topEarnerByDept = employees.stream()
                .collect(Collectors.groupingBy(
                        Employee::department,
                        Collectors.mapping(
                                e -> e,
                                Collectors.collectingAndThen(
                                        Collectors.maxBy(Comparator.comparingDouble(Employee::salary)),
                                        opt -> opt.map(Employee::name)
                                )
                        )
                ));
        topEarnerByDept.forEach((dept, name) -> System.out.println("  " + dept + " top earner: " + name.orElse("N/A")));

        // Java 12 teeing collector: Calculate (min, max) salary in a single pass
        record SalaryRange(double min, double max) {}
        SalaryRange range = employees.stream().collect(
                Collectors.teeing(
                        Collectors.minBy(Comparator.comparingDouble(Employee::salary)),
                        Collectors.maxBy(Comparator.comparingDouble(Employee::salary)),
                        (minOpt, maxOpt) -> new SalaryRange(
                                minOpt.map(Employee::salary).orElse(0.0),
                                maxOpt.map(Employee::salary).orElse(0.0)
                        )
                )
        );
        System.out.println("Salary range via Collectors.teeing: " + range);

        System.out.println("\n=== 2. Custom Collector: Immutable Statistics Record ===");
        record RunningStats(long count, double sum) {
            RunningStats add(double val) { return new RunningStats(count + 1, sum + val); }
            RunningStats combine(RunningStats other) {
                return new RunningStats(count + other.count, sum + other.sum);
            }
            double average() { return count == 0 ? 0 : sum / count; }
        }

        Collector<Double, RunningStats[], RunningStats> statsCollector = Collector.of(
                () -> new RunningStats[]{new RunningStats(0, 0.0)},
                (box, val) -> box[0] = box[0].add(val),
                (box1, box2) -> { box1[0] = box1[0].combine(box2[0]); return box1; },
                box -> box[0]
        );

        RunningStats engStats = employees.stream()
                .filter(e -> "Engineering".equals(e.department()))
                .map(Employee::salary)
                .collect(statsCollector);
        System.out.printf("Engineering count: %d, average: $%.2f%n", engStats.count(), engStats.average());

        System.out.println("\n=== 3. Parallel Streams: Shared ForkJoinPool & Race Conditions ===");
        System.out.println("Common pool parallelism level: " + ForkJoinPool.commonPool().getParallelism());

        // Trap 1: Non-thread-safe container in parallel stream (ArrayList data race / silent nulls / index out of bounds)
        List<Integer> unsafeAccumulator = new ArrayList<>();
        IntStream.range(0, 10_000).parallel().forEach(unsafeAccumulator::add);
        System.out.println("Expected 10,000 items in ArrayList, actual size: " + unsafeAccumulator.size()
                + " (Lost updates: " + (10_000 - unsafeAccumulator.size()) + ")");

        // Correct approach: concurrent reduction or parallel collect
        List<Integer> safeList = IntStream.range(0, 10_000).parallel().boxed().toList();
        System.out.println("Safe parallel reduction via .toList() size: " + safeList.size());
    }
}
