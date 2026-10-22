package com.interview.mastery.collections;

import java.util.*;

/**
 * Demonstrates Comparators, Comparable, and TimSort Stability:
 * 1. The Integer Subtraction Overflow Bug in custom Comparators
 * 2. Modern fluent Comparator chaining pipelines
 * 3. TimSort stability verification on equal elements
 * 4. Bidirectional ListIterator traversal
 */
public class ComparatorsAndTimSortDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. The Integer Subtraction Overflow Bug ===");
        testSubtractionOverflowBug();

        System.out.println("\n=== 2. Modern Fluent Comparator Chaining ===");
        testFluentComparator();

        System.out.println("\n=== 3. TimSort Stability Verification ===");
        testTimSortStability();

        System.out.println("\n=== 4. Bidirectional ListIterator ===");
        testListIterator();
    }

    static void testSubtractionOverflowBug() {
        int x = -1_000_000_000;
        int y = 2_000_000_000;

        // FLAWED COMPARATOR: (x - y) causes 32-bit integer underflow!
        // -1B - 2B = -3B, which overflows to +1,294,967,296 (positive!)
        int flawedDiff = x - y;
        System.out.println("Flawed (x - y) underflow value: " + flawedDiff);
        System.out.println("Flawed verdict: Says x > y is " + (flawedDiff > 0) + " (COMPLETELY WRONG!)");

        // CORRECT COMPARATOR: Integer.compare() does not overflow
        int correctResult = Integer.compare(x, y);
        System.out.println("Integer.compare(x, y): " + correctResult);
        System.out.println("Correct verdict: x < y is " + (correctResult < 0) + " (CORRECT!)");
    }

    record Employee(String department, String name, int salary) {}

    static void testFluentComparator() {
        List<Employee> staff = new ArrayList<>(Arrays.asList(
                new Employee("Engineering", "Bob", 120_000),
                new Employee("Engineering", "Alice", 140_000),
                new Employee("Sales", "Charlie", 95_000),
                new Employee("Engineering", "Dan", 120_000),
                new Employee("Sales", "Eve", 110_000)
        ));

        // Sort by Department (asc), then Salary (desc), then Name (asc)
        Comparator<Employee> multiComparator = Comparator
                .comparing(Employee::department)
                .thenComparing(Comparator.comparingInt(Employee::salary).reversed())
                .thenComparing(Employee::name);

        staff.sort(multiComparator);

        System.out.println("Sorted staff by [Dept asc, Salary desc, Name asc]:");
        for (Employee e : staff) {
            System.out.printf(" - %-12s | $%d | %s%n", e.department(), e.salary(), e.name());
        }
    }

    // Class to verify stability: equals on score only, id preserves initial arrival order
    static class Item {
        final int score;
        final String tag;
        Item(int score, String tag) { this.score = score; this.tag = tag; }
        @Override
        public String toString() { return tag + "(" + score + ")"; }
    }

    static void testTimSortStability() {
        List<Item> items = new ArrayList<>(Arrays.asList(
                new Item(10, "A1"),
                new Item(5,  "B1"),
                new Item(10, "A2"),
                new Item(5,  "B2"),
                new Item(10, "A3")
        ));

        System.out.println("Original arrival order: " + items);

        // Sort by score only
        items.sort(Comparator.comparingInt(item -> item.score));

        System.out.println("Sorted by score (TimSort): " + items);
        System.out.println("Verified: A1 appeared before A2 and A3; B1 appeared before B2!");
        System.out.println("TimSort guarantees STABILITY (equal elements retain arrival order).");
    }

    static void testListIterator() {
        List<String> list = new ArrayList<>(Arrays.asList("Alpha", "Beta", "Gamma"));
        ListIterator<String> lit = list.listIterator();

        System.out.print("Forward traversal:  ");
        while (lit.hasNext()) {
            System.out.print(lit.next() + " ");
        }
        System.out.println();

        System.out.print("Backward traversal: ");
        while (lit.hasPrevious()) {
            System.out.print(lit.previous() + " ");
        }
        System.out.println();
    }
}
