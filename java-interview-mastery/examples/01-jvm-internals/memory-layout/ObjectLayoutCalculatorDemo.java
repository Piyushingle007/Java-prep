package com.interview.mastery.memory;

import java.lang.management.ManagementFactory;
import java.lang.management.MemoryMXBean;

/**
 * Demonstrates:
 * 1. 64-bit JVM Object Layout and 8-byte Alignment calculation principles.
 * 2. Memory areas introspection (Heap, Non-Heap, TLAB concepts).
 * 3. OutOfMemoryError variants:
 *    - Requested array size exceeds VM limit
 *    - Java heap space
 */
public final class ObjectLayoutCalculatorDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. JVM 64-bit Object Layout Calculations ===");
        printObjectLayoutCalculations();

        System.out.println("\n=== 2. JVM Memory Areas & Sizing ===");
        printMemoryPools();

        System.out.println("\n=== 3. OutOfMemoryError Variants Demonstration ===");
        demonstrateArraySizeLimitOOM();
    }

    /**
     * Calculates the memory layout of standard Java objects under 64-bit HotSpot
     * with Compressed OOPs (Ordinary Object Pointers) enabled (default for heaps < 32 GB).
     */
    private static void printObjectLayoutCalculations() {
        System.out.println("Header Breakdown (64-bit HotSpot with Compressed OOPs):");
        System.out.println("  - Mark Word   : 8 bytes (Lock status, GC age, identity hashcode)");
        System.out.println("  - Klass Word  : 4 bytes (Compressed pointer to Class metadata)");
        System.out.println("  - Header Total: 12 bytes");

        // Example A: Empty Object (new Object())
        int emptyObjectHeader = 12;
        int emptyObjectPadding = 4; // Padded to multiple of 8
        int emptyObjectSize = emptyObjectHeader + emptyObjectPadding;
        System.out.printf("Empty Object (new Object()): %d bytes (12 header + %d padding)%n",
                emptyObjectSize, emptyObjectPadding);

        // Example B: OrderEntity with primitive and reference fields
        // class OrderEntity { int id; long timestamp; Object ref; boolean active; }
        int header = 12;
        int intField = 4;        // int id
        int longField = 8;       // long timestamp
        int refField = 4;        // Compressed reference pointer (4 bytes)
        int boolField = 1;       // boolean active
        int fieldsTotal = intField + longField + refField + boolField; // 17 bytes
        int rawTotal = header + fieldsTotal; // 29 bytes
        int padding = (8 - (rawTotal % 8)) % 8; // 3 bytes padding
        int totalSize = rawTotal + padding; // 32 bytes

        System.out.println("\nCustom OrderEntity Layout:");
        System.out.printf("  - Header       : %d bytes%n", header);
        System.out.printf("  - Fields Total : %d bytes (long=8, int=4, ref=4, boolean=1)%n", fieldsTotal);
        System.out.printf("  - Raw Size     : %d bytes%n", rawTotal);
        System.out.printf("  - 8-byte Align : %d bytes padding%n", padding);
        System.out.printf("  - Total In-Heap: %d bytes%n", totalSize);

        // Example C: Array Object Layout
        // byte[10] array
        int arrayHeader = 12 + 4; // 12 bytes standard + 4 bytes array length = 16 bytes
        int arrayElements = 10 * 1; // 10 bytes
        int arrayRaw = arrayHeader + arrayElements; // 26 bytes
        int arrayPadding = (8 - (arrayRaw % 8)) % 8; // 6 bytes padding
        int arrayTotal = arrayRaw + arrayPadding; // 32 bytes
        System.out.println("\nArray byte[10] Layout:");
        System.out.printf("  - Array Header : %d bytes (12 standard + 4 length)%n", arrayHeader);
        System.out.printf("  - Elements     : %d bytes%n", arrayElements);
        System.out.printf("  - 8-byte Align : %d bytes padding%n", arrayPadding);
        System.out.printf("  - Total In-Heap: %d bytes%n", arrayTotal);
    }

    private static void printMemoryPools() {
        MemoryMXBean memoryBean = ManagementFactory.getMemoryMXBean();
        System.out.println("Heap Memory Usage: " + memoryBean.getHeapMemoryUsage());
        System.out.println("Non-Heap Memory Usage: " + memoryBean.getNonHeapMemoryUsage());
        System.out.println("Available Processors: " + Runtime.getRuntime().availableProcessors());
    }

    private static void demonstrateArraySizeLimitOOM() {
        try {
            // Attempting to allocate an array of Integer.MAX_VALUE elements
            // HotSpot JVM restricts max array length to Integer.MAX_VALUE - 2 (or - 8)
            // due to the 4-byte header length reservation.
            int[] giantArray = new int[Integer.MAX_VALUE - 1];
            System.out.println("Allocated array length: " + giantArray.length);
        } catch (OutOfMemoryError oom) {
            System.out.println("Caught Expected OutOfMemoryError: " + oom.getMessage());
        }
    }
}
