package com.interview.mastery.practices;

import java.time.LocalDate;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Demonstrates SOLID principles and key Effective Java practices:
 * 1. Defensive copying for immutability (Effective Java Item 50).
 * 2. Composition over Inheritance (Item 18) using Forwarding Set.
 * 3. Liskov Substitution Principle (LSP) violation vs correct design.
 */
public class SolidAndEffectiveJavaDemo {

    // 1. Effective Java Item 50: Make defensive copies when needed
    public static final class ImmutablePeriod {
        private final Date start;
        private final Date end;

        public ImmutablePeriod(Date start, Date end) {
            // Defensive copy of constructor arguments
            this.start = new Date(start.getTime());
            this.end = new Date(end.getTime());

            if (this.start.after(this.end)) {
                throw new IllegalArgumentException("Start date must be before end date");
            }
        }

        // Defensive copy on accessors
        public Date getStart() {
            return new Date(start.getTime());
        }

        public Date getEnd() {
            return new Date(end.getTime());
        }

        @Override
        public String toString() {
            return "Period[" + start + " to " + end + "]";
        }
    }

    // 2. Effective Java Item 18: Favor composition over inheritance
    // Demonstrating the classic InstrumentedHashSet flaw and wrapper solution
    public static class InstrumentedSet<E> {
        private final Set<E> set;
        private int addCount = 0;

        public InstrumentedSet(Set<E> set) {
            this.set = Objects.requireNonNull(set);
        }

        public boolean add(E e) {
            addCount++;
            return set.add(e);
        }

        public boolean addAll(List<? extends E> c) {
            addCount += c.size();
            return set.addAll(c);
        }

        public int getAddCount() {
            return addCount;
        }

        public int size() {
            return set.size();
        }
    }

    // 3. LSP Violation illustration (Square extends Rectangle flaw)
    // Correct design: Separate hierarchy or immutable value objects
    public sealed interface Shape permits Rectangle, Circle {
        double area();
    }

    public record Rectangle(double width, double height) implements Shape {
        public Rectangle {
            if (width < 0 || height < 0) throw new IllegalArgumentException("Dimensions must be positive");
        }
        @Override
        public double area() { return width * height; }
    }

    public record Circle(double radius) implements Shape {
        public Circle {
            if (radius < 0) throw new IllegalArgumentException("Radius must be positive");
        }
        @Override
        public double area() { return Math.PI * radius * radius; }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Defensive Copying (Effective Java Item 50) ===");
        Date start = new Date();
        Date end = new Date(start.getTime() + 10_000);
        ImmutablePeriod period = new ImmutablePeriod(start, end);
        System.out.println("Initial period: " + period);

        // Attempt attack via constructor argument reference
        start.setTime(0);
        System.out.println("After mutating original start date: " + period);

        // Attempt attack via accessor reference
        period.getEnd().setTime(0);
        System.out.println("After mutating getEnd() return value: " + period);

        System.out.println("\n=== 2. Composition Over Inheritance (Item 18) ===");
        InstrumentedSet<String> trackedSet = new InstrumentedSet<>(new HashSet<>());
        trackedSet.addAll(List.of("Java", "Kotlin", "Scala"));
        System.out.println("Added 3 items. Tracked addCount: " + trackedSet.getAddCount() + ", Actual size: " + trackedSet.size());

        System.out.println("\n=== 3. Liskov Substitution with Polymorphic Shapes ===");
        List<Shape> shapes = List.of(new Rectangle(5, 4), new Circle(3));
        for (Shape s : shapes) {
            System.out.printf("Shape %s has area: %.2f%n", s.getClass().getSimpleName(), s.area());
        }
    }
}
