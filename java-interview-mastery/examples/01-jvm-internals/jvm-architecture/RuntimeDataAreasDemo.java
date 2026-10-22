package com.interview.mastery.jvm;

import java.lang.management.ManagementFactory;
import java.lang.management.MemoryMXBean;
import java.lang.management.MemoryUsage;
import java.lang.management.RuntimeMXBean;
import java.util.List;

/**
 * Demonstrates programmatic inspection of JVM runtime data areas,
 * memory configurations, and execution properties.
 */
public final class RuntimeDataAreasDemo {

    public static void main(String[] args) {
        System.out.println("=== JVM Runtime Inspection ===");

        // 1. JVM Specification and Implementation details
        RuntimeMXBean runtimeBean = ManagementFactory.getRuntimeMXBean();
        System.out.println("JVM Name: " + runtimeBean.getVmName());
        System.out.println("JVM Vendor: " + runtimeBean.getVmVendor());
        System.out.println("JVM Version: " + runtimeBean.getVmVersion());

        // 2. Heap and Non-Heap Memory Areas
        MemoryMXBean memoryBean = ManagementFactory.getMemoryMXBean();
        MemoryUsage heapUsage = memoryBean.getHeapMemoryUsage();
        MemoryUsage nonHeapUsage = memoryBean.getNonHeapMemoryUsage();

        System.out.printf("Heap Init: %d MB, Max: %d MB, Used: %d MB%n",
                toMb(heapUsage.getInit()),
                toMb(heapUsage.getMax()),
                toMb(heapUsage.getUsed()));

        System.out.printf("Non-Heap (Metaspace/CodeCache) Init: %d MB, Max: %d MB, Used: %d MB%n",
                toMb(nonHeapUsage.getInit()),
                toMb(nonHeapUsage.getMax()),
                toMb(nonHeapUsage.getUsed()));

        // 3. Execution Engine: Available Processors for JIT and GC workers
        int availableProcessors = Runtime.getRuntime().availableProcessors();
        System.out.println("Available Hardware Processors: " + availableProcessors);

        // 4. Input Arguments passed to this JVM instance
        List<String> jvmArguments = runtimeBean.getInputArguments();
        System.out.println("JVM Input Arguments: " + jvmArguments);

        // 5. Bytecode Execution Sample Calculation
        int computedResult = computeStackFrameExample(10, 20);
        System.out.println("Stack Frame Execution Result: " + computedResult);
    }

    /**
     * A simple method to illustrate operand stack and local variable operations
     * in bytecode (iload, iadd, ireturn).
     */
    public static int computeStackFrameExample(int first, int second) {
        int sum = first + second;
        int multiplier = 2;
        return sum * multiplier;
    }

    private static long toMb(long bytes) {
        if (bytes < 0) {
            return -1; // -1 indicates undefined or unbounded (e.g. Max Metaspace)
        }
        return bytes / (1024 * 1024);
    }
}
