package com.interview.mastery.nativeinterop;

import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;
import java.nio.ByteBuffer;

/**
 * Demonstrates:
 * 1. Off-heap memory allocation via Direct ByteBuffer.
 * 2. Modern Foreign Function & Memory (FFM) API (Project Panama, Java 22+ standard).
 * 3. Safe, deterministic off-heap native memory allocation and deallocation.
 */
public final class FFMAndUnsafeDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Off-Heap Memory via Direct ByteBuffer ===");
        demonstrateDirectByteBuffer();

        System.out.println("\n=== 2. Foreign Function & Memory (FFM) API ===");
        demonstrateFFMArena();
    }

    private static void demonstrateDirectByteBuffer() {
        int capacity = 1024; // 1 KB off-heap
        ByteBuffer directBuffer = ByteBuffer.allocateDirect(capacity);

        System.out.println("Is Direct Buffer off-heap? " + directBuffer.isDirect());
        System.out.println("Capacity: " + directBuffer.capacity() + " bytes");

        // Write integer and long off-heap
        directBuffer.putInt(0, 42);
        directBuffer.putLong(4, 999_999_999L);

        // Read values back from off-heap memory
        int readInt = directBuffer.getInt(0);
        long readLong = directBuffer.getLong(4);

        System.out.printf("DirectBuffer Read: int=%d, long=%d%n", readInt, readLong);
    }

    private static void demonstrateFFMArena() {
        // Arena defines the scope and lifecycle of off-heap memory allocations.
        // Arena.ofConfined() creates a deterministic, single-threaded native arena.
        try (Arena arena = Arena.ofConfined()) {
            // Allocate native memory for an array of 5 integers (5 * 4 = 20 bytes)
            MemorySegment segment = arena.allocate(ValueLayout.JAVA_INT, 5);
            System.out.println("Allocated Native Memory Segment size: " + segment.byteSize() + " bytes");

            // Write values into native off-heap memory
            for (int i = 0; i < 5; i++) {
                segment.setAtIndex(ValueLayout.JAVA_INT, i, (i + 1) * 10);
            }

            // Read values back from native memory
            System.out.print("Native Segment Values: ");
            for (int i = 0; i < 5; i++) {
                int value = segment.getAtIndex(ValueLayout.JAVA_INT, i);
                System.out.print(value + " ");
            }
            System.out.println();
        } // Arena closes here: native memory is immediately, deterministically freed!

        System.out.println("Arena closed: Native off-heap memory deterministically deallocated.");
    }
}
