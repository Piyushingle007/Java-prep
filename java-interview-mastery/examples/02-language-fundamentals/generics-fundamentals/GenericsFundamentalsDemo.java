package com.interview.mastery.generics;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Demonstrates Generics fundamentals, bounded type parameters, bytecode type
 * erasure, and heap pollution with raw types.
 */
public class GenericsFundamentalsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Generic Bounded Type Parameters ===");
        Integer maxInt = findMax(10, 25);
        Double maxDouble = findMax(45.6, 12.3);
        System.out.println("findMax(10, 25): " + maxInt);
        System.out.println("findMax(45.6, 12.3): " + maxDouble);

        System.out.println("\n=== 2. Type Erasure in Bytecode (Reflection Proof) ===");
        inspectTypeErasure();

        System.out.println("\n=== 3. Heap Pollution via Raw Types ===");
        demonstrateHeapPollution();
    }

    // Bounded generic method: T must be a Number AND implement Comparable<T>
    public static <T extends Number & Comparable<T>> T findMax(T first, T second) {
        return first.compareTo(second) >= 0 ? first : second;
    }

    private static void inspectTypeErasure() {
        Box<String> stringBox = new Box<>("Hello");
        Box<Integer> intBox = new Box<>(100);

        // At runtime, both share the exact same raw Class object!
        System.out.println("stringBox.getClass() == intBox.getClass(): " 
                + (stringBox.getClass() == intBox.getClass()));
        System.out.println("Class name: " + stringBox.getClass().getName());

        System.out.println("Method signatures in Box class (type erased to Object):");
        for (Method m : Box.class.getDeclaredMethods()) {
            System.out.println(" - " + m.getName() + " returns " + m.getReturnType().getSimpleName()
                    + " with params: " + Arrays.toString(m.getParameterTypes()));
        }
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void demonstrateHeapPollution() {
        List<String> stringList = new ArrayList<>();
        stringList.add("Valid String");

        // Raw type reference aliases the parameterized list:
        List rawList = stringList;
        // Heap pollution: inserting an Integer into a List<String>!
        rawList.add(Integer.valueOf(999));

        System.out.println("List contents after raw insertion: " + stringList);

        try {
            // Compiler inserted invisible (String) cast fails at runtime!
            String text = stringList.get(1);
            System.out.println("Retrieved: " + text);
        } catch (ClassCastException cce) {
            System.out.println("Caught expected ClassCastException: " + cce.getMessage());
            System.out.println("Explanation: Type erasure allowed invalid object into list, failing on retrieval!");
        }
    }
}

class Box<T> {
    private T value;

    public Box(T value) {
        this.value = value;
    }

    public T getValue() {
        return value;
    }

    public void setValue(T value) {
        this.value = value;
    }
}
