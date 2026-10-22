package com.interview.mastery.arrays;

import java.util.Arrays;

/**
 * Demonstrates Java array covariance flaws, multi-dimensional jagged arrays,
 * arraycopy intrinsics, varargs allocation overhead, and overload resolution.
 */
public class ArraysAndVarargsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Array Covariance & ArrayStoreException ===");
        testArrayCovariance();

        System.out.println("\n=== 2. Multi-Dimensional Jagged (Ragged) Arrays ===");
        testJaggedArrays();

        System.out.println("\n=== 3. Array Copying Mechanisms ===");
        testArrayCopying();

        System.out.println("\n=== 4. Varargs Allocation Cost & Overloading Ambiguity ===");
        testVarargs();
    }

    private static void testArrayCovariance() {
        // Java arrays are covariant: String[] IS-A Object[]
        String[] stringArray = new String[2];
        Object[] objectArray = stringArray; // Compiles cleanly

        objectArray[0] = "Valid String";
        System.out.println("objectArray[0]: " + objectArray[0]);

        try {
            // JVM performs run-time store check against the real array type (String[])
            objectArray[1] = Integer.valueOf(42); 
        } catch (ArrayStoreException ase) {
            System.out.println("Caught expected ArrayStoreException: " + ase.getMessage());
            System.out.println("Explanation: Java arrays preserve runtime element type check on every write!");
        }
    }

    private static void testJaggedArrays() {
        // Java does not have flat multi-dimensional matrices in memory;
        // it has an array of references to other independent arrays (jagged arrays).
        int[][] jagged = new int[3][];
        jagged[0] = new int[]{1};
        jagged[1] = new int[]{2, 3};
        jagged[2] = new int[]{4, 5, 6, 7};

        System.out.println("Jagged array row lengths: " + jagged[0].length + ", " + jagged[1].length + ", " + jagged[2].length);
        System.out.println("Deep toString: " + Arrays.deepToString(jagged));
    }

    private static void testArrayCopying() {
        int size = 5_000_000;
        int[] source = new int[size];
        Arrays.fill(source, 99);

        // System.arraycopy (JVM intrinsic, direct memmove in C++)
        int[] dest1 = new int[size];
        long start = System.nanoTime();
        System.arraycopy(source, 0, dest1, 0, size);
        long timeSystem = System.nanoTime() - start;

        // Arrays.copyOf (Allocates + calls System.arraycopy)
        start = System.nanoTime();
        int[] dest2 = Arrays.copyOf(source, size);
        long timeCopyOf = System.nanoTime() - start;

        // Manual loop copy
        int[] dest3 = new int[size];
        start = System.nanoTime();
        for (int i = 0; i < size; i++) {
            dest3[i] = source[i];
        }
        long timeLoop = System.nanoTime() - start;

        System.out.printf("System.arraycopy: %6.2f ms%n", timeSystem / 1_000_000.0);
        System.out.printf("Arrays.copyOf:    %6.2f ms%n", timeCopyOf / 1_000_000.0);
        System.out.printf("Manual for-loop:  %6.2f ms%n", timeLoop / 1_000_000.0);
    }

    private static void testVarargs() {
        // Under the hood, varargs translates to creating a new array:
        invokeVarargs("A", "B", "C");

        // Safe call: exactly matches specific overload
        printMessage("Single string parameter");
        
        // Dispatched to varargs overload
        printMessage("First", "Second", "Third");
    }

    private static void invokeVarargs(String... items) {
        System.out.println("Varargs received class: " + items.getClass().getName() + ", count: " + items.length);
    }

    private static void printMessage(String msg) {
        System.out.println("Exact single-argument method called: " + msg);
    }

    private static void printMessage(String msg1, String... others) {
        System.out.println("Varargs overload called: head=" + msg1 + ", othersCount=" + others.length);
    }
}
