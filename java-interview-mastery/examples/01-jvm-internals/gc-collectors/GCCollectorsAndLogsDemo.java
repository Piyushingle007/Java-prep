package com.interview.mastery.gc;

import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Demonstrates:
 * 1. Programmatic inspection of active Garbage Collector(s) and memory pools.
 * 2. Distinguishing between Young generation and Old generation collectors.
 * 3. Allocation pressure simulation and GC invocation metrics.
 */
public final class GCCollectorsAndLogsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Active Garbage Collector Inspection ===");
        printActiveCollectors();

        System.out.println("\n=== 2. Memory Pool Association ===");
        printMemoryPools();

        System.out.println("\n=== 3. Allocation Pressure Simulation ===");
        simulateAllocationPressure();

        System.out.println("\n=== 4. Post-Allocation Collector Metrics ===");
        printActiveCollectors();
    }

    public static void printActiveCollectors() {
        List<GarbageCollectorMXBean> gcBeans = ManagementFactory.getGarbageCollectorMXBeans();
        for (GarbageCollectorMXBean gcBean : gcBeans) {
            System.out.printf("Collector: %-25s | Collections: %4d | Total Time: %4d ms | Memory Pools: %s%n",
                    gcBean.getName(),
                    gcBean.getCollectionCount(),
                    gcBean.getCollectionTime(),
                    Arrays.toString(gcBean.getMemoryPoolNames()));
        }
    }

    public static void printMemoryPools() {
        List<MemoryPoolMXBean> poolBeans = ManagementFactory.getMemoryPoolMXBeans();
        for (MemoryPoolMXBean poolBean : poolBeans) {
            System.out.printf("Pool: %-30s | Type: %-10s | Peak Used: %5d KB%n",
                    poolBean.getName(),
                    poolBean.getType(),
                    poolBean.getPeakUsage().getUsed() / 1024);
        }
    }

    private static void simulateAllocationPressure() {
        System.out.println("Allocating short-lived objects to trigger Young GC...");
        // Allocate 50 MB of temporary byte arrays
        for (int i = 0; i < 500; i++) {
            byte[] transientData = new byte[100 * 1024]; // 100 KB
            // Consume transientData to prevent JIT dead code elimination
            if (transientData.length == 0) {
                System.out.println("Unexpected empty array");
            }
        }

        // Allocate a few long-lived objects
        List<byte[]> retainedData = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            retainedData.add(new byte[512 * 1024]); // 512 KB
        }
        System.out.println("Retained objects count: " + retainedData.size());

        // Suggest garbage collection
        System.gc();
    }
}
