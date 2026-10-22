package com.interview.mastery.oop;

import java.util.*;

/**
 * Demonstrates Object-Oriented Programming (OOP) pillars, defensive copying
 * for encapsulation, the composition over inheritance principle, and Liskov
 * Substitution Principle (LSP) verification.
 */
public class OOPPillarsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Encapsulation & Defensive Copying ===");
        testEncapsulation();

        System.out.println("\n=== 2. Composition Over Inheritance (Bloch Item 18) ===");
        testCompositionOverInheritance();

        System.out.println("\n=== 3. Liskov Substitution Principle (LSP) Violation ===");
        testLSPViolation();
    }

    private static void testEncapsulation() {
        List<String> rawPermissions = new ArrayList<>(Arrays.asList("READ", "WRITE"));
        Date rawTimestamp = new Date();

        UserProfile profile = new UserProfile("Alice", rawPermissions, rawTimestamp);
        System.out.println("Initial profile permissions: " + profile.getPermissions());

        // Malicious or accidental modification outside the class:
        rawPermissions.add("ADMIN"); // Modifying original list
        try {
            profile.getPermissions().add("SUPER_USER"); // Trying to modify returned list
        } catch (UnsupportedOperationException uoe) {
            System.out.println("Caught expected UnsupportedOperationException on unmodifiable list: " + uoe);
        }
        rawTimestamp.setTime(0); // Mutating date externally

        System.out.println("Profile permissions after external tampering attempts: " + profile.getPermissions());
        System.out.println("Profile timestamp intact: " + profile.getCreatedDate());
    }

    private static void testCompositionOverInheritance() {
        // Anti-pattern: Inheriting from HashSet causes double-counting because
        // HashSet.addAll() internally calls add() for each element!
        BrokenInstrumentedHashSet<String> badSet = new BrokenInstrumentedHashSet<>();
        badSet.addAll(Arrays.asList("One", "Two", "Three"));
        System.out.println("Inheritance-based addCount (expected 3, got buggy double-count): " + badSet.getAddCount());

        // Correct pattern: Composition with forwarding wrapper (Decorator pattern)
        InstrumentedSet<String> goodSet = new InstrumentedSet<>(new HashSet<>());
        goodSet.addAll(Arrays.asList("One", "Two", "Three"));
        System.out.println("Composition-based addCount (correct count): " + goodSet.getAddCount());
    }

    private static void testLSPViolation() {
        Rectangle rect = new Rectangle();
        rect.setWidth(5);
        rect.setHeight(10);
        System.out.println("Rectangle area (5 * 10 = 50): " + rect.computeArea());

        // Subtyping Square under Rectangle breaks callers expecting independent dimensions!
        Rectangle squareAsRect = new Square();
        squareAsRect.setWidth(5);
        squareAsRect.setHeight(10); // Overwrites width to 10 as well!
        System.out.println("Square-as-Rectangle area (expected 50 for 5x10, but got 10x10 = 100): " 
                + squareAsRect.computeArea());
        System.out.println("LSP Verdict: Square is NOT a true behavioral substitute for Rectangle!");
    }
}

// 1. Encapsulation: Defensive Copying
final class UserProfile {
    private final String username;
    private final List<String> permissions;
    private final Date createdDate;

    public UserProfile(String username, List<String> permissions, Date createdDate) {
        this.username = username;
        // Defensive copy on incoming parameters
        this.permissions = new ArrayList<>(permissions);
        this.createdDate = new Date(createdDate.getTime());
    }

    public String getUsername() {
        return username;
    }

    public List<String> getPermissions() {
        // Return unmodifiable view or deep copy
        return Collections.unmodifiableList(permissions);
    }

    public Date getCreatedDate() {
        // Defensive copy on outgoing mutable objects
        return new Date(createdDate.getTime());
    }
}

// 2. Anti-pattern: Extending concrete HashSet
class BrokenInstrumentedHashSet<E> extends HashSet<E> {
    private int addCount = 0;

    @Override
    public boolean add(E e) {
        addCount++;
        return super.add(e);
    }

    @Override
    public boolean addAll(Collection<? extends E> c) {
        addCount += c.size();
        return super.addAll(c); // Internally calls add() -> double counting!
    }

    public int getAddCount() {
        return addCount;
    }
}

// Correct pattern: Composition with Forwarding Wrapper
class InstrumentedSet<E> implements Set<E> {
    private final Set<E> delegate;
    private int addCount = 0;

    public InstrumentedSet(Set<E> delegate) {
        this.delegate = Objects.requireNonNull(delegate);
    }

    @Override
    public boolean add(E e) {
        addCount++;
        return delegate.add(e);
    }

    @Override
    public boolean addAll(Collection<? extends E> c) {
        addCount += c.size();
        return delegate.addAll(c);
    }

    public int getAddCount() {
        return addCount;
    }

    // Forwarding methods
    @Override public int size() { return delegate.size(); }
    @Override public boolean isEmpty() { return delegate.isEmpty(); }
    @Override public boolean contains(Object o) { return delegate.contains(o); }
    @Override public Iterator<E> iterator() { return delegate.iterator(); }
    @Override public Object[] toArray() { return delegate.toArray(); }
    @Override public <T> T[] toArray(T[] a) { return delegate.toArray(a); }
    @Override public boolean remove(Object o) { return delegate.remove(o); }
    @Override public boolean containsAll(Collection<?> c) { return delegate.containsAll(c); }
    @Override public boolean retainAll(Collection<?> c) { return delegate.retainAll(c); }
    @Override public boolean removeAll(Collection<?> c) { return delegate.removeAll(c); }
    @Override public void clear() { delegate.clear(); }
}

// 3. LSP Violation Example
class Rectangle {
    protected int width;
    protected int height;

    public void setWidth(int width) { this.width = width; }
    public void setHeight(int height) { this.height = height; }
    public int getWidth() { return width; }
    public int getHeight() { return height; }
    public int computeArea() { return width * height; }
}

class Square extends Rectangle {
    @Override
    public void setWidth(int width) {
        this.width = width;
        this.height = width; // Enforce square invariant, breaking Rectangle assumption!
    }

    @Override
    public void setHeight(int height) {
        this.width = height;
        this.height = height; // Enforce square invariant
    }
}
