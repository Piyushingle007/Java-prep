package com.interview.mastery.contracts;

import java.awt.Color;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;

/**
 * Demonstrates the equals() and hashCode() mathematical contracts, reproduces
 * Joshua Bloch's classic Point/ColorPoint symmetry and transitivity violations,
 * and demonstrates HashMap failure when hashCode is omitted.
 */
public class ObjectContractsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Point vs ColorPoint: The Symmetry Violation ===");
        testSymmetryViolation();

        System.out.println("\n=== 2. Point vs ColorPoint: The Transitivity Violation ===");
        testTransitivityViolation();

        System.out.println("\n=== 3. The hashCode() Contract: HashMap Lookup Failure ===");
        testHashCodeFailure();
    }

    private static void testSymmetryViolation() {
        Point p = new Point(1, 2);
        BadColorPoint cp = new BadColorPoint(1, 2, Color.RED);

        // p.equals(cp) compares only x and y -> true!
        // cp.equals(p) checks if other is BadColorPoint -> false!
        System.out.println("p.equals(cp): " + p.equals(cp)); // true
        System.out.println("cp.equals(p): " + cp.equals(p)); // false!
        System.out.println("Symmetry Violated! p.equals(cp) != cp.equals(p)");
    }

    private static void testTransitivityViolation() {
        TransitiveColorPoint p1 = new TransitiveColorPoint(1, 2, Color.RED);
        Point p2 = new Point(1, 2);
        TransitiveColorPoint p3 = new TransitiveColorPoint(1, 2, Color.BLUE);

        // p1.equals(p2) ignores color -> true
        // p2.equals(p3) ignores color -> true
        // But p1.equals(p3) compares color (RED vs BLUE) -> false!
        System.out.println("p1.equals(p2): " + p1.equals(p2)); // true
        System.out.println("p2.equals(p3): " + p2.equals(p3)); // true
        System.out.println("p1.equals(p3): " + p1.equals(p3)); // false!
        System.out.println("Transitivity Violated! If a=b and b=c, then a must equal c!");
    }

    private static void testHashCodeFailure() {
        Map<BrokenKey, String> map = new HashMap<>();
        BrokenKey key1 = new BrokenKey("ALICE");
        map.put(key1, "SECRET_ACCOUNT_DATA");

        BrokenKey key2 = new BrokenKey("ALICE");
        System.out.println("key1.equals(key2): " + key1.equals(key2)); // true!
        System.out.println("key1.hashCode(): " + key1.hashCode());
        System.out.println("key2.hashCode(): " + key2.hashCode());

        // HashMap lookup fails because hashCodes differ, placing them in different buckets!
        String retrieved = map.get(key2);
        System.out.println("map.get(key2) with identical logical key: " + retrieved);
        System.out.println("Verdict: Violating hashCode() contract breaks HashMap lookups completely!");
    }
}

// Base Point
class Point {
    private final int x;
    private final int y;

    public Point(int x, int y) {
        this.x = x;
        this.y = y;
    }

    @Override
    public boolean equals(Object o) {
        if (!(o instanceof Point)) return false;
        Point p = (Point) o;
        return p.x == x && p.y == y;
    }

    @Override
    public int hashCode() {
        return Objects.hash(x, y);
    }
}

// Bad Subclass 1: Violates Symmetry
class BadColorPoint extends Point {
    private final Color color;

    public BadColorPoint(int x, int y, Color color) {
        super(x, y);
        this.color = color;
    }

    @Override
    public boolean equals(Object o) {
        if (!(o instanceof BadColorPoint)) return false;
        return super.equals(o) && ((BadColorPoint) o).color.equals(color);
    }
}

// Bad Subclass 2: Attempts symmetry, but violates Transitivity!
class TransitiveColorPoint extends Point {
    private final Color color;

    public TransitiveColorPoint(int x, int y, Color color) {
        super(x, y);
        this.color = color;
    }

    @Override
    public boolean equals(Object o) {
        if (!(o instanceof Point)) return false;
        // If not a ColorPoint, do blind point comparison
        if (!(o instanceof TransitiveColorPoint)) return o.equals(this);
        return super.equals(o) && ((TransitiveColorPoint) o).color.equals(color);
    }
}

// Broken Key: Implements equals() but fails to override hashCode()!
class BrokenKey {
    private final String id;

    public BrokenKey(String id) {
        this.id = id;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        BrokenKey brokenKey = (BrokenKey) o;
        return Objects.equals(id, brokenKey.id);
    }

    // hashCode() is intentionally NOT overridden, inheriting Object's identity hashCode!
}
