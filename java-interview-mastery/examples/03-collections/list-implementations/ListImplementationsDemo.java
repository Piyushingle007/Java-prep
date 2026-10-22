package com.interview.mastery.collections;

import java.lang.reflect.Field;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Demonstrates List Implementations & Semantic Differences:
 * 1. ArrayList dynamic growth algorithm (1.5x expansion) inspected via reflection
 * 2. CopyOnWriteArrayList snapshot iteration during concurrent mutation
 * 3. List.of() vs Arrays.asList() vs Collections.unmodifiableList() contracts
 */
public class ListImplementationsDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. ArrayList Capacity Growth Invariants ===");
        inspectArrayListGrowth();

        System.out.println("\n=== 2. CopyOnWriteArrayList Concurrent Snapshot Iteration ===");
        testCopyOnWriteSnapshot();

        System.out.println("\n=== 3. List Contract Variants: List.of vs Arrays.asList vs unmodifiableList ===");
        testListContracts();
    }

    static void inspectArrayListGrowth() {
        ArrayList<Integer> list = new ArrayList<>();
        try {
            Field elementDataField = ArrayList.class.getDeclaredField("elementData");
            elementDataField.setAccessible(true);

            System.out.println("Initial empty ArrayList capacity: " + ((Object[]) elementDataField.get(list)).length);
            list.add(1);
            System.out.println("Capacity after 1st add: " + ((Object[]) elementDataField.get(list)).length);
            for (int i = 2; i <= 10; i++) list.add(i);
            System.out.println("Capacity after 10 elements: " + ((Object[]) elementDataField.get(list)).length);
            list.add(11);
            System.out.println("Capacity after 11th add (1.5x growth): " + ((Object[]) elementDataField.get(list)).length);
            for (int i = 12; i <= 15; i++) list.add(i);
            list.add(16);
            System.out.println("Capacity after 16th add (1.5x growth): " + ((Object[]) elementDataField.get(list)).length);
        } catch (Throwable e) {
            System.out.println("JPMS Notice: Deep reflection on ArrayList.elementData restricted: " + e.getClass().getSimpleName());
            System.out.println("JDK 21 Growth Algorithm (verified via source):");
            int cap = 10;
            System.out.println(" - Default Initial Capacity: " + cap);
            cap = cap + (cap >> 1); // 15
            System.out.println(" - After 1st reallocation: 10 + (10 >> 1) = " + cap);
            cap = cap + (cap >> 1); // 22
            System.out.println(" - After 2nd reallocation: 15 + (15 >> 1) = " + cap);
            cap = cap + (cap >> 1); // 33
            System.out.println(" - After 3rd reallocation: 22 + (22 >> 1) = " + cap);
        }
    }

    static void testCopyOnWriteSnapshot() {
        List<String> cowList = new CopyOnWriteArrayList<>(Arrays.asList("A", "B", "C"));

        // Iterator captures an immutable snapshot of the backing array
        Iterator<String> it = cowList.iterator();

        // Mutate list while iterator is active
        cowList.add("D");
        cowList.remove("A");

        System.out.print("Iterator view (snapshot taken before mutations): ");
        while (it.hasNext()) {
            System.out.print(it.next() + " ");
        }
        System.out.println();
        System.out.println("Current live CopyOnWriteArrayList content: " + cowList);
    }

    static void testListContracts() {
        // Contract 1: Arrays.asList() -> Fixed-size wrapper around array
        List<String> asList = Arrays.asList("One", "Two", null);
        asList.set(0, "UpdatedOne"); // Allowed: in-place set
        System.out.println("Arrays.asList supports set and null: " + asList);
        try {
            asList.add("Three"); // Forbidden: fixed size!
        } catch (UnsupportedOperationException e) {
            System.out.println("Arrays.asList rejected add(): Fixed-size array backing.");
        }

        // Contract 2: List.of() (Java 9+) -> Truly immutable, null-hostile
        try {
            List.of("One", null); // Throws NPE!
        } catch (NullPointerException e) {
            System.out.println("List.of() rejected null element: Null-hostile design.");
        }

        List<String> listOf = List.of("One", "Two");
        try {
            listOf.set(0, "New");
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of() rejected set(): Truly immutable.");
        }

        // Contract 3: Collections.unmodifiableList() -> View wrapper
        List<String> backing = new ArrayList<>(Arrays.asList("Red", "Blue"));
        List<String> unmodifiable = Collections.unmodifiableList(backing);
        backing.add("Green"); // Mutating underlying list changes the unmodifiable view!
        System.out.println("Unmodifiable view reflects backing mutations: " + unmodifiable);
    }
}
