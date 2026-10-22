# 14. OOP Pillars and Class Relationships

## 1. Title and Metadata
- **Topic**: Object-Oriented Programming (OOP) Pillars, Class Relationships, and Composition over Inheritance
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 80–95 minutes
- **Java Versions Covered**: Java 8, 11, 17 (LTS), 21 (LTS), and 25

---

## 2. Why Interviewers Ask This

Every candidate lists "Encapsulation, Abstraction, Inheritance, Polymorphism" on their resume. Junior engineers think encapsulation means generating getters and setters.

Senior interviewers (8+ years experience) dig far deeper:
- **True Encapsulation**: Do you defend against state leakage using deep defensive copies?
- **Inheritance Traps**: Can you explain Joshua Bloch's classic Item 18 bug where inheriting from `HashSet` doubles element counts due to internal method self-use?
- **Behavioral Subtyping (Liskov Substitution Principle)**: Why does a `Square` extending a `Rectangle` compile cleanly but violate the fundamental laws of object-oriented design?
- **JVM Polymorphism Internals**: How HotSpot implements virtual method dispatch using virtual method tables (`vtable`) and interface method tables (`itable`).
- **Cohesion vs Coupling**: How to apply the Law of Demeter to prevent fragile, spaghetti dependency chains in production systems.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md) (Bytecode dispatch: `invokevirtual` vs `invokeinterface`).
  - [13-classes-objects-constructors-and-initialization-order.md](13-classes-objects-constructors-and-initialization-order.md) (Object initialization and constructor chaining).
- **Related Topics**:
  - [15-method-semantics-overloading-overriding-and-hiding.md](15-method-semantics-overloading-overriding-and-hiding.md) (Overriding and method tables).
  - [16-interfaces-and-abstract-classes.md](16-interfaces-and-abstract-classes.md) (Interface contracts and default methods).
  - [61-design-patterns-and-thread-safety.md](../07-engineering-practices/61-design-patterns-and-thread-safety.md) (Decorator and Strategy patterns).

---

## 4. Key Terms in Simple Words

- **Encapsulation**: Bundling data with the methods that operate on it and restricting direct outside access to internal state.
- **Abstraction**: Hiding internal implementation complexity behind clear, simple interfaces.
- **Inheritance**: A mechanism where a child class acquires fields and methods from a parent class (`IS-A` relationship).
- **Polymorphism**: The ability of different classes to respond to the same method call in their own specific way.
- **Defensive Copying**: Creating a duplicate copy of a mutable object before saving it or returning it, preventing outside tampering.
- **Composition**: Combining simple objects together to create complex functionality (`HAS-A` relationship).
- **Liskov Substitution Principle (LSP)**: Objects of a superclass must be replaceable with objects of a subclass without breaking program correctness.
- **Law of Demeter**: A module should only talk to its immediate friends, not to strangers (avoids `a.getB().getC().getD().doSomething()`).
- **Fragile Base Class Problem**: An architectural hazard where modifying the internal implementation of a parent class inadvertently breaks derived subclasses due to hidden method self-use.
- **Monomorphic Inlining**: A JIT compiler optimization where a virtual call site with a single observed receiver type is replaced with a direct jump or inlined machine code, eliminating method call overhead to zero nanoseconds.
- **Fields are Not Polymorphic (Field Hiding)**: In Java, field access is bound statically at compile time based on the declared reference type, whereas virtual method calls dispatch dynamically at runtime based on the actual heap object.
- **Most Specific Method Rule**: The overload resolution algorithm (JLS §15.12.2.5) where the compiler chooses the most specialized subtype matching the supplied arguments.
- **Decorator / Forwarding Wrapper Pattern**: A composition-based idiom where a wrapper implements an interface and delegates calls to a wrapped target object, enabling safe behavioral extension without inheritance risks.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Think of a **Car**:
- **Encapsulation**: The engine, pistons, and fuel injectors are sealed under the hood. You cannot manually push the piston with your hand; you interact only via pedals and buttons. If a passenger could reach in and grab the fuel line directly, the car could explode (mutable state leakage).
- **Abstraction**: The steering wheel and gas pedal abstract away whether the engine is electric, hybrid, or gas-powered. You press the pedal; the car accelerates.
- **Inheritance vs Composition**:
  - *Inheritance* is saying: "A Tesla is a Vehicle."
  - *Composition* is saying: "A Tesla has an ElectricMotor, has a BatteryPack, and has FourWheels."
  - If you inherit a Car from an Airplane just to reuse the steering wheel code, you inherit broken baggage you do not need (`fly()`, `land()`). Composition lets you plug in only what you need.

```
       INHERITANCE (IS-A)                    COMPOSITION (HAS-A)
       Fragile & Tightly Coupled             Flexible & Loosely Coupled

       +-------------------+                 +-------------------+
       |     HashSet       |                 |  InstrumentedSet  |
       +-------------------+                 +-------------------+
                 ^                                     |
                 | (extends)                           | (holds delegate)
                 |                                     v
       +-------------------+                 +-------------------+
       | BrokenInstSet     |                 |   Set<E> target   |
       +-------------------+                 +-------------------+
```

### The Plain-Language Idea
Object-oriented programming is not about writing hierarchies of nouns. It is about **managing dependencies and isolating change**. 

True encapsulation means an object completely owns its state. If an object returns a reference to its private internal list, outside code can modify that list without the object's knowledge or permission, breaking all business invariants.

### The Precise Definition
1. **Encapsulation**: Strict enforcement of data invariants via access control modifiers (`private`) and defensive copying.
2. **Polymorphism**: Dynamic binding where the runtime JVM resolves method execution to the most derived type matching the receiver object.
3. **Liskov Substitution Principle (LSP)**: If $S$ is a subtype of $T$, then objects of type $T$ may be replaced with objects of type $S$ without altering any of the desirable properties of the program (correctness, task performed).

### Under-the-Hood Internals

#### 1. How the JVM Implements Polymorphism: `vtable` and `itable`
When you invoke an overridden method (`animal.makeSound()`), the JVM does not search the inheritance tree on every method call. That would be too slow.
- **`vtable` (Virtual Method Table)**:
  Each loaded class in HotSpot metaspace has a `vtable` array containing function pointers to all virtual methods.
  - Subclasses inherit the parent's `vtable` layout.
  - If a child overrides method index `3`, the child's `vtable[3]` points to the child's native code.
  - When `invokevirtual` executes, HotSpot fetches the object's Klass pointer, jumps directly to fixed offset index `3`, and branches. This is an $O(1)$ constant-time lookup.
- **`itable` (Interface Method Table)**:
  Because a class can implement multiple unrelated interfaces, interface method offsets cannot be assigned fixed identical indexes across all classes. HotSpot uses an `itable` lookup or inline cache to resolve `invokeinterface` calls.

#### 2. The Fragility of Inheritance: Bloch's Item 18
Why does inheritance break encapsulation?
Consider extending `HashSet` to count how many elements have been added:
```java
public class BrokenSet<E> extends HashSet<E> {
    private int count = 0;

    @Override
    public boolean add(E e) {
        count++;
        return super.add(e);
    }

    @Override
    public boolean addAll(Collection<? extends E> c) {
        count += c.size();
        return super.addAll(c);
    }
}
```
If you call `set.addAll(List.of("A", "B", "C"))`:
1. `BrokenSet.addAll()` runs: `count += 3` (count is now 3).
2. It calls `super.addAll()`.
3. Inside OpenJDK's `HashSet` implementation, `addAll()` is implemented as a loop calling `this.add()` for each item!
4. Because virtual dispatch routes `this.add()` back to `BrokenSet.add()`, `count++` executes 3 more times!
5. The final count is **6**, not **3**!
Inheritance exposed the subclass to the internal implementation details of the superclass. A change in the superclass's internal implementation silently breaks the subclass!

#### 3. The Composition (Decorator) Solution
Instead of extending `HashSet`, implement `Set` and wrap a private instance:
```java
public class InstrumentedSet<E> implements Set<E> {
    private final Set<E> delegate;
    private int count = 0;

    public InstrumentedSet(Set<E> delegate) { this.delegate = delegate; }
    public boolean add(E e) { count++; return delegate.add(e); }
    public boolean addAll(Collection<? extends E> c) { count += c.size(); return delegate.addAll(c); }
    // Forward all other Set methods directly to delegate...
}
```
Now, `InstrumentedSet` works with *any* `Set` implementation (`TreeSet`, `HashSet`, `ConcurrentSkipListSet`), and internal method calls within the delegate can never corrupt the count.

#### 4. Memory Layout: Inheritance vs Composition
Under HotSpot, the physical memory structures of inheritance and composition differ fundamentally:

```mermaid
flowchart TD
    subgraph Inheritance["Inheritance: Single Flat Object on Heap"]
        iHead["Object Header (12 Bytes - Mark Word + Compressed Klass Pointer)"]
        iParent["Superclass Fields: id (8B), nameRef (4B)"]
        iChild["Subclass Fields: roleRef (4B), count (4B) + 4B Padding"]
        iHead --> iParent --> iChild
    end

    subgraph Composition["Composition: Two Distinct Linked Objects"]
        wHead["Wrapper Object: Header (12B) + delegateRef (4B)"]
        tHead["Target Object: Header (12B) + id (8B) + nameRef (4B)"]
        wHead -.->|delegateRef (4B pointer)| tHead
    end
```

- **Inheritance Layout**: The JVM flattens all superclass and subclass fields into a **single, contiguous memory chunk** on the Java heap. This saves one object header (12–16 bytes) and eliminates one reference indirection, but locks the relationship permanently at compile time.
- **Composition Layout**: Consists of two independent heap objects connected by an object reference. Although it incurs slight memory overhead for the second object header, it enables complete encapsulation, runtime polymorphism swapping, and mock testing.

#### 5. JIT Inlining of Forwarding Methods: Zero-Cost Composition
A frequent misconception is that composition introduces runtime performance penalties because every call must "hop" through a delegate forwarding method (`delegate.add(e)`).
- **Monomorphic Call Sites**: In 95%+ of production applications, a composed wrapper delegates to a single concrete class (e.g., `delegate` is always an instance of `HashSet`).
- **C2 Inlining**: The HotSpot C2 compiler tracks receiver profiling. Upon detecting a monomorphic call site, it inlines the forwarding method and the delegate method directly into the caller's machine code.
- **Result**: The pointer indirection and method call overhead are completely stripped away at runtime. The performance cost is strictly **zero nanoseconds**.
- **Escape Analysis**: If the wrapper object is created locally within a method and does not escape, HotSpot's escape analysis applies **scalar replacement**, breaking the wrapper into CPU registers or stack variables without allocating heap memory at all.

#### 6. When is Inheritance Actually Appropriate?
Inheritance should never be discarded entirely; it is appropriate under three strict conditions:
1. **Within the Same Package/Module**: Where the same engineering team controls and maintains both the parent and child classes, allowing coordinated updates.
2. **The Template Method Pattern**: Where an abstract superclass defines an invariant algorithm skeleton (`final` methods) and delegates specific configurable steps to `protected abstract` hook methods.
3. **Explicitly Documented for Extension**: Classes designed per Joshua Bloch's Item 19: "Design and document for inheritance, or else prohibit it." If a class is not documented for extension, mark it `final`.

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/oop-pillars/OOPPillarsDemo.java`

```java
package com.interview.mastery.oop;

import java.util.*;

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

        rawPermissions.add("ADMIN");
        try {
            profile.getPermissions().add("SUPER_USER");
        } catch (UnsupportedOperationException uoe) {
            System.out.println("Caught expected UnsupportedOperationException on unmodifiable list: " + uoe);
        }
        rawTimestamp.setTime(0);

        System.out.println("Profile permissions after external tampering attempts: " + profile.getPermissions());
        System.out.println("Profile timestamp intact: " + profile.getCreatedDate());
    }

    private static void testCompositionOverInheritance() {
        BrokenInstrumentedHashSet<String> badSet = new BrokenInstrumentedHashSet<>();
        badSet.addAll(Arrays.asList("One", "Two", "Three"));
        System.out.println("Inheritance-based addCount (expected 3, got buggy double-count): " + badSet.getAddCount());

        InstrumentedSet<String> goodSet = new InstrumentedSet<>(new HashSet<>());
        goodSet.addAll(Arrays.asList("One", "Two", "Three"));
        System.out.println("Composition-based addCount (correct count): " + goodSet.getAddCount());
    }

    private static void testLSPViolation() {
        Rectangle rect = new Rectangle();
        rect.setWidth(5);
        rect.setHeight(10);
        System.out.println("Rectangle area (5 * 10 = 50): " + rect.computeArea());

        Rectangle squareAsRect = new Square();
        squareAsRect.setWidth(5);
        squareAsRect.setHeight(10);
        System.out.println("Square-as-Rectangle area (expected 50 for 5x10, but got 10x10 = 100): " 
                + squareAsRect.computeArea());
        System.out.println("LSP Verdict: Square is NOT a true behavioral substitute for Rectangle!");
    }
}

final class UserProfile {
    private final String username;
    private final List<String> permissions;
    private final Date createdDate;

    public UserProfile(String username, List<String> permissions, Date createdDate) {
        this.username = username;
        this.permissions = new ArrayList<>(permissions);
        this.createdDate = new Date(createdDate.getTime());
    }

    public String getUsername() { return username; }
    public List<String> getPermissions() { return Collections.unmodifiableList(permissions); }
    public Date getCreatedDate() { return new Date(createdDate.getTime()); }
}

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
        return super.addAll(c);
    }

    public int getAddCount() { return addCount; }
}

class InstrumentedSet<E> implements Set<E> {
    private final Set<E> delegate;
    private int addCount = 0;

    public InstrumentedSet(Set<E> delegate) { this.delegate = Objects.requireNonNull(delegate); }
    @Override public boolean add(E e) { addCount++; return delegate.add(e); }
    @Override public boolean addAll(Collection<? extends E> c) { addCount += c.size(); return delegate.addAll(c); }
    public int getAddCount() { return addCount; }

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
        this.height = width;
    }

    @Override
    public void setHeight(int height) {
        this.width = height;
        this.height = height;
    }
}
```

### Verified Real Output:
```text
=== 1. Encapsulation & Defensive Copying ===
Initial profile permissions: [READ, WRITE]
Caught expected UnsupportedOperationException on unmodifiable list: java.lang.UnsupportedOperationException
Profile permissions after external tampering attempts: [READ, WRITE]
Profile timestamp intact: Tue Oct 20 01:27:25 IST 2026

=== 2. Composition Over Inheritance (Bloch Item 18) ===
Inheritance-based addCount (expected 3, got buggy double-count): 6
Composition-based addCount (correct count): 3

=== 3. Liskov Substitution Principle (LSP) Violation ===
Rectangle area (5 * 10 = 50): 50
Square-as-Rectangle area (expected 50 for 5x10, but got 10x10 = 100): 100
LSP Verdict: Square is NOT a true behavioral substitute for Rectangle!
```

---

## 7. Gotchas and Traps

1. **Returning Direct References to Mutable Collections**:
   If `getUsers()` returns `this.users`, any external caller can do `getUsers().clear()`, wiping out internal state and breaking encapsulation completely.
2. **Defensive Copying Only in the Getter**:
   If you defend only the getter (`return new ArrayList<>(list)`), but store the constructor argument directly (`this.list = list`), the caller who created the original list can still modify it from the outside! You must defensively copy on **both entry and exit**.
3. **The "Square extends Rectangle" Fallacy**:
   Mathematically, a square is a rectangle. But in object-oriented programming, a rectangle allows independently modifying width and height without changing the other. A square violates this postcondition, breaking the Liskov Substitution Principle.

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 8** | Default and Static Methods in Interfaces | Allows interface evolution without breaking existing implementations. |
| **Java 14–16** | Records (JEP 395) | Transparent data carriers with compiler-generated immutable state and component accessors. |
| **Java 17 (LTS)** | Sealed Classes & Interfaces (JEP 409) | Restricts which classes can extend or implement a type, preventing unauthorized inheritance. |
| **Java 21 (LTS)** | Record Patterns (JEP 440) | Allows deconstructing record components cleanly in pattern-matching switch statements. |

---

## 9. Production Reality

- **Security Bypass via Leaked State**: In enterprise payment gateways, exposing mutable internal customer credit limits allows multi-threaded race conditions where attackers drain accounts before checks complete.
- **Deep Inheritance Chains in Legacy Code**: Deep class hierarchies (`AbstractServiceBase` $\rightarrow$ `BaseEntityService` $\rightarrow$ `CommonBusinessService` $\rightarrow$ `UserService`) are fragile. A change to a helper method in `AbstractServiceBase` often causes cascading regression bugs across dozens of downstream services. Modern architectures mandate flat hierarchies using composition and dependency injection.

---

## 10. Trade-Offs and Decision Guide

| Design Need | Recommended Approach | Do NOT Use | Reason |
|---|---|---|---|
| **Code Reuse & Extension** | Composition (HAS-A) | Concrete Class Inheritance | Prevents fragile base-class problems and preserves encapsulation. |
| **Type Substitution** | Interface Implementation | Extending Concrete Superclass | Allows swapping implementations (mocks, testing, alternate algorithms) freely. |
| **Protecting Mutable State** | `Collections.unmodifiableList()` or `List.copyOf()` | Returning direct reference | Guarantees external callers cannot corrupt internal invariants. |
| **Exhaustive Domain Modeling** | `sealed` interfaces with `record`s | Open class hierarchies | Guarantees compiler exhaustiveness checking in `switch` expressions. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What are the four core pillars of Object-Oriented Programming?
- **60-Second Answer**: The four pillars are Encapsulation (bundling data with behavior and hiding internal state), Abstraction (hiding implementation complexity behind simple interfaces), Inheritance (enabling code reuse and type hierarchies where a child acquires properties from a parent), and Polymorphism (allowing different objects to respond to the same method call with distinct implementations).
- **Follow-up**: Which of the four pillars is most frequently abused in production systems?
  - *Answer*: Inheritance, when developers use it purely for code reuse rather than true behavioral subtyping.

#### Q2: What is the difference between compile-time and runtime polymorphism in Java?
- **60-Second Answer**: Compile-time polymorphism is achieved through **method overloading** (methods with the same name but different parameter signatures). The compiler resolves which method to invoke at compile time based on static reference types. Runtime polymorphism is achieved through **method overriding** (subclasses providing a specific implementation of a superclass method). The JVM resolves the method dynamically at runtime based on the actual object instance on the heap using `invokevirtual`.
- **Follow-up**: What bytecode instructions represent each?
  - *Answer*: Overloading resolves to `invokestatic` or `invokevirtual` with fixed signatures; overriding uses `invokevirtual` or `invokeinterface` with dynamic method table dispatch.

#### Q3: What is the difference between an `IS-A` and a `HAS-A` relationship?
- **60-Second Answer**: An `IS-A` relationship represents inheritance (`class Dog extends Animal`), meaning the child class is a specialized type of the parent class and can be used anywhere the parent is expected. A `HAS-A` relationship represents composition or aggregation (`class Car { private Engine engine; }`), where an object contains or references another object to leverage its functionality.
- **Follow-up**: Why is `HAS-A` generally preferred over `IS-A`?
  - *Answer*: `HAS-A` allows changing components dynamically at runtime and prevents exposing superclass internals to the outside world.

#### Q4: Why is generating getters and setters for all fields not true encapsulation?
- **60-Second Answer**: Encapsulation is about protecting business invariants and hiding state. If a class exposes getters and setters for every private field, it is practically equivalent to making all fields public. External callers can alter state arbitrarily, bypassing validation rules, state transitions, and thread-safety guarantees.
- **Follow-up**: How should an encapsulated class be designed instead?
  - *Answer*: Keep fields private, provide meaningful business methods that enforce invariants (e.g., `account.withdraw(amount)` instead of `account.setBalance(newBalance)`), and defensively copy mutable references.

#### Q5: What is defensive copying?
- **60-Second Answer**: Defensive copying is the practice of creating a duplicate copy of a mutable object whenever it is received into a class (via constructors or setters) or returned out of a class (via getters). This prevents external callers from holding a direct reference to internal state and modifying it without the class's knowledge.
- **Follow-up**: Is a defensive copy necessary for immutable objects like `String` or `LocalDate`?
  - *Answer*: No. Immutable objects cannot be altered, so sharing references is 100% safe.

---

### Intermediate Tier (Questions 6–10)
#### Q6: Explain Joshua Bloch’s famous `HashSet` example demonstrating why composition is preferred over inheritance.
- **60-Second Answer**: If you extend `HashSet` to count added elements by overriding `add()` and `addAll()`, calling `addAll(collection)` causes a double-counting bug. `addAll()` increments the counter and calls `super.addAll()`. Internally, OpenJDK's `HashSet.addAll()` loops and invokes `this.add()`. Because virtual dispatch calls the subclass's `add()`, the counter is incremented twice for each element. Composition eliminates this bug because the wrapper has full control over when to delegate.
- **Follow-up**: What design pattern fixes this problem cleanly?
  - *Answer*: The Decorator (or Forwarding Wrapper) pattern, where the wrapper implements `Set<E>` and holds an internal `Set<E>` delegate.

#### Q7: What is the Liskov Substitution Principle (LSP) and how does the Square/Rectangle problem violate it?
- **60-Second Answer**: The Liskov Substitution Principle states that any subclass must be substitutable for its superclass without altering program correctness. A `Square` extending a `Rectangle` violates LSP because a `Rectangle` contract assumes width and height can vary independently. In a `Square`, setting the width also forces the height to change. Any code assuming independent dimensions breaks when passed a `Square`.
- **Follow-up**: How should Square and Rectangle be designed instead?
  - *Answer*: Both should implement a common interface `Shape` with a `computeArea()` method, with no inheritance relationship between them.

#### Q8: How does HotSpot execute dynamic method dispatch using `vtable`?
- **60-Second Answer**: Each loaded class has a Virtual Method Table (`vtable`) in JVM memory containing pointers to its virtual methods. A subclass inherits the parent's `vtable` structure. If the subclass overrides a method, the pointer at that specific slot index is updated to point to the subclass's code. At runtime, the JVM inspects the object's `Klass` pointer, looks up the method at the pre-determined offset in the `vtable`, and jumps directly to the native code in $O(1)$ time.
- **Follow-up**: How does an interface call (`invokeinterface`) differ from `invokevirtual`?
  - *Answer*: Because different classes implement interfaces in different orders, interface methods cannot share fixed slot offsets across all classes. HotSpot uses an `itable` lookup and inline caches to resolve the call.

#### Q9: What is the Law of Demeter and why is it important in enterprise codebases?
- **60-Second Answer**: The Law of Demeter (or Principle of Least Knowledge) states that a method should only call methods on: (1) its own class, (2) objects passed as arguments, (3) objects it instantiates, or (4) its direct component fields. It strictly forbids method chaining across unrelated objects (e.g. `order.getCustomer().getAddress().getZipCode()`). Violating it tightly couples the caller to the internal structure of multiple intermediate classes, making any refactoring painful.
- **Follow-up**: How would you refactor `order.getCustomer().getAddress().getZipCode()`?
  - *Answer*: Ask the `Order` directly: `order.getShippingZipCode()`.

#### Q10: What is the difference between Aggregation and Composition?
- **60-Second Answer**: Both represent `HAS-A` relationships, but differ in lifecycle ownership. In **Composition**, the child cannot exist independently of the parent; when the parent is destroyed, the child is also destroyed (e.g., a `House` and its `Rooms`). In **Aggregation**, the child can exist independently of the parent (e.g., a `Department` and its `Professors`; if the department closes, the professors still exist).
- **Follow-up**: How is composition implemented in Java code?
  - *Answer*: The parent creates and manages the lifecycle of the child object internally, typically in its constructor.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: How do Sealed Classes (Java 17+) revolutionize inheritance and domain modeling?
- **60-Second Answer**: Traditionally, Java inheritance was open-ended: any class could be extended by any developer unless marked `final`. Sealed classes (`sealed class Shape permits Circle, Square`) allow the author to explicitly declare which classes can extend or implement it. This provides controlled extensibility and enables compiler-enforced pattern-matching exhaustiveness in `switch` statements without requiring a catch-all `default` branch.
- **Follow-up**: What constraints apply to permitted subclasses of a sealed class?
  - *Answer*: They must reside in the same package (or module), directly extend the sealed class, and be marked `final`, `sealed`, or `non-sealed`.

#### Q12: Walk through how Monomorphic, Bimorphic, and Megamorphic call sites impact polymorphic performance in the JIT compiler.
- **60-Second Answer**: When the JIT compiler optimizes an `invokevirtual` call site:
  - If it observes only 1 receiver type (**Monomorphic**), it devirtualizes the call into a direct jump or inlines the method body directly, achieving peak hardware speed.
  - If it observes 2 receiver types (**Bimorphic**), it generates a fast conditional check (`if (type == A) ... else if (type == B) ...`).
  - If it observes 3 or more types (**Megamorphic**), JIT inlining fails. It falls back to an expensive table lookup (`vtable`/`itable`), suffering CPU branch mispredictions and preventing downstream loop optimizations.
- **Follow-up**: How should performance-critical code avoid megamorphic dispatch?
  - *Answer*: Avoid passing multiple different subclass implementations through the exact same hot loop.

#### Q13: Why is the `clone()` method in `java.lang.Object` considered deeply flawed by the Java design community?
- **60-Second Answer**: `Object.clone()` is considered broken because: (1) `Cloneable` is a marker interface that surprisingly does not declare `clone()`, (2) calling `super.clone()` bypasses constructors and performs an extra-linguistic shallow copy of raw fields, (3) it cannot safely initialize `final` fields because field assignment happens outside a constructor, and (4) subclasses must handle `CloneNotSupportedException`.
- **Follow-up**: What is the recommended alternative to `clone()`?
  - *Answer*: Use copy constructors (`public Point(Point other)`) or static copy factory methods (`Point.copyOf(other)`).

#### Q14: Explain the difference between Covariant Returns and Contravariant Parameters in Java method overriding.
- **60-Second Answer**: Java supports **covariant return types** (since Java 5): an overriding subclass method can declare a return type that is a subtype of the return type declared in the superclass (e.g. `Super.get(): Object` $\rightarrow$ `Sub.get(): String`). However, Java does NOT support contravariant parameter types; an overriding method must match the exact parameter types of the superclass method, otherwise it is treated as an overload rather than an override.
- **Follow-up**: How does the JVM implement covariant return types under the hood?
  - *Answer*: The compiler generates a synthetic "bridge method" with the original superclass return type in bytecode that delegates to the specialized method.

#### Q15: How can class inheritance lead to security vulnerabilities in serialization and deserialization?
- **60-Second Answer**: When a class extends a non-serializable superclass, the subclass must ensure the superclass has an accessible no-argument constructor. During deserialization, the JVM invokes the superclass's no-argument constructor without running the subclass's constructor. An attacker can craft malicious byte streams that exploit this asymmetric initialization to bypass validation checks, initialize half-constructed objects, or execute gadget chains.
- **Follow-up**: How can you prevent unauthorized serialization of sensitive domain classes?
  - *Answer*: Do not implement `Serializable`, or throw `NotSerializableException` inside custom `writeObject()` methods.

#### Q16: In a code review, an engineer submits `public class AuditLog extends HashMap<String, Event>`. What architectural critique do you provide and how do you refactor it?
- **60-Second Answer**: Extending `HashMap` breaks encapsulation and the principle of least privilege. It exposes all 30+ public map mutation methods (`clear()`, `remove()`, `put()`), allowing any consumer to wipe the entire audit trail (`auditLog.clear()`). It also tightly couples your domain model to a specific data structure, preventing future migration to a thread-safe `ConcurrentHashMap` or an off-heap ring buffer.
- **Follow-up**: How should this be refactored?
  - *Answer*: Use composition:
    ```java
    public final class AuditLog {
        private final Map<String, Event> storage = new ConcurrentHashMap<>();
        
        public void record(Event event) {
            Objects.requireNonNull(event, "Event cannot be null");
            storage.put(event.id(), event);
        }
        
        public Optional<Event> findById(String id) {
            return Optional.ofNullable(storage.get(id));
        }
        
        public List<Event> listAll() {
            return List.copyOf(storage.values()); // Unmodifiable defensive snapshot
        }
    }
    ```

#### Q17: How does the HotSpot JIT compiler optimize forwarding calls in composition wrappers, and under what conditions does this optimization fail?
- **60-Second Answer**: The HotSpot C2 compiler optimizes forwarding calls through **Monomorphic Inlining**. When HotSpot profiles a call site and discovers that the delegate reference points to a single concrete class in 99%+ of executions, it eliminates the virtual dispatch entirely and inlines the delegate's method body directly into the caller's machine code. The composition "hop" drops to **0 nanoseconds**. In addition, if the wrapper does not escape its declaring method, HotSpot's escape analysis performs **Scalar Replacement**, breaking the wrapper into CPU registers or stack slots without allocating any heap memory.
- **Follow-up**: When does this optimization fail?
  - *Answer*: If three or more different implementations of the delegate are passed through the exact same call site (a **Megamorphic Call Site**), the JIT compiler cannot inline. It falls back to full `vtable` or `itable` stub dispatch, incurring CPU cache misses and branch mispredictions.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
class Super {
    public void print(Object o) {
        System.out.println("Super Object");
    }
}

class Sub extends Super {
    public void print(String s) {
        System.out.println("Sub String");
    }
}

public class Test {
    public static void main(String[] args) {
        Super s = new Sub();
        s.print("Hello");
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
Super Object
```
**Explanation:** `Sub.print(String)` is an **overload**, NOT an override! `Super` only declares `print(Object)`. At compile time, the compiler looks at reference type `Super`, which only has `print(Object)`. At runtime, `Sub` has not overridden `print(Object)`, so `Super.print(Object)` executes.
</details>

---

### Exercise 2:
```java
public class Period {
    private final Date start;
    private final Date end;

    public Period(Date start, Date end) {
        this.start = new Date(start.getTime());
        this.end = new Date(end.getTime());
    }

    public Date getStart() { return start; }
    public Date getEnd() { return end; }
}
```
Is this class fully encapsulated and immutable?
<details>
<summary>Solution</summary>

**Verdict:** NO! It has a subtle security flaw.
**Explanation:** While the constructor defensively copies incoming parameters, the getters return direct references to mutable `Date` objects! An external caller can execute:
```java
Period p = new Period(new Date(), new Date());
p.getStart().setTime(0); // Tampering with internal state!
```
To fix this, the getters must also return defensive copies: `return new Date(start.getTime());` (or better yet, use Java 8 `java.time.Instant` which is inherently immutable).
</details>

---

### Exercise 3:
```java
class A {
    void show() { System.out.println("A"); }
}
class B extends A {
    void show() { System.out.println("B"); }
}
public class Runner {
    public static void main(String[] args) {
        A obj = new B();
        obj.show();
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
B
```
**Explanation:** This is standard runtime polymorphism. Even though the reference is of type `A`, the underlying heap object is of type `B`. Dynamic dispatch via `invokevirtual` invokes `B.show()`.
</details>

---

### Exercise 4:
```java
public class OopFieldHidingPuzzle {
    public static class Super {
        public String name = "SuperName";
        public String getName() { return name; }
    }

    public static class Sub extends Super {
        public String name = "SubName"; // Hides superclass field!
        @Override
        public String getName() { return name; }
    }

    public static void main(String[] args) {
        Super ref = new Sub();
        System.out.println("Field: " + ref.name);
        System.out.println("Method: " + ref.getName());
    }
}
```
What is printed when `main` executes?
<details>
<summary>Solution</summary>

**Output:**
```text
Field: SuperName
Method: SubName
```
**Explanation:** 
1. In Java, **fields are NOT polymorphic**. Field access (`ref.name`) is resolved at compile time based strictly on the declared reference type (`Super`). The JVM emits `getfield` targeting `Super.name`, printing `"SuperName"`.
2. Methods **ARE polymorphic**. Calling `ref.getName()` invokes `invokevirtual`, which looks up the method in `Sub`'s `vtable` at runtime, executing `Sub.getName()` and returning `"SubName"`. Never hide fields with the same name in subclasses!
</details>

---

### Exercise 5:
```java
public class OverloadNullResolution {
    public static class Dispatcher {
        public void route(Object o) { System.out.println("Object"); }
        public void route(CharSequence cs) { System.out.println("CharSequence"); }
        public void route(String s) { System.out.println("String"); }
    }

    public static void main(String[] args) {
        Dispatcher d = new Dispatcher();
        d.route(null);
    }
}
```
What is printed when `main` executes?
<details>
<summary>Solution</summary>

**Output:**
```text
String
```
**Explanation:** 
When passing `null`, all three overloaded methods match. According to JLS §15.12.2.5, the compiler chooses the **most specific method** in the type hierarchy. `String` implements `CharSequence`, and `CharSequence` extends `Object`. Because `String` is the most specialized (derived) type among all candidates, `route(String)` is statically chosen at compile time without ambiguity.
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"Making all fields private with public getters and setters guarantees complete encapsulation."*
  - **Correction**: No. If getters return mutable objects (like `List`, `Date`, or custom entities), external code can mutate the state from the outside. Encapsulation requires defensive copying and protecting business invariants.
- **Candidate Claim**: *"Inheritance is primarily meant for code reuse."*
  - **Correction**: False. Inheritance is meant for **subtyping and polymorphism** (`IS-A`). Using inheritance purely to share utility code violates encapsulation, couples classes, and introduces fragile base-class bugs. Use composition for code reuse.
- **Candidate Claim**: *"A Square IS-A Rectangle in real life, so `Square extends Rectangle` is good OOP."*
  - **Correction**: In software design, behavior matters, not real-world taxonomy. A `Rectangle` has the behavioral property that changing width does not alter height. A `Square` violates this behavior, breaking the Liskov Substitution Principle (LSP).

---

## 14. Revision Box

1. Encapsulation hides state and protects invariants; always defensively copy mutable inputs and outputs.
2. Abstraction hides complexity behind interfaces.
3. Polymorphism executes overridden methods via dynamic dispatch using `vtable` (classes) and `itable` (interfaces).
4. Prefer Composition (`HAS-A`) over Inheritance (`IS-A`) to avoid the fragile base-class problem (Bloch Item 18).
5. Liskov Substitution Principle (LSP): Subclasses must be substitutable for superclasses without breaking expectations.
6. The Law of Demeter: Talk only to immediate friends, avoid long method chains (`a.getB().getC().doX()`).
7. Never use `Object.clone()`; use copy constructors or static copy factory methods.
8. Use Sealed Classes (Java 17+) to create controlled, secure class hierarchies with exhaustive pattern matching.

### 10-Item Rapid Recall Checklist
1. [ ] Four pillars: Abstraction (contracts), Encapsulation (invariants), Inheritance (subtypes), Polymorphism (runtime dispatch).
2. [ ] Encapsulation requires defending invariants; getters/setters without checks make an anemic data bag.
3. [ ] Defensive copying must be applied on *both* entry (constructors/setters) and exit (getters) for mutable objects.
4. [ ] Bloch Item 18: Inheriting from `HashSet` doubles counts because superclass `addAll()` secretly self-calls `add()`.
5. [ ] Favor Composition over Inheritance (`HAS-A` over `IS-A`) to eliminate the Fragile Base Class problem.
6. [ ] HotSpot C2 inlines monomorphic forwarding calls, reducing composition overhead to strictly 0 nanoseconds.
7. [ ] Fields are NOT polymorphic; field access binds statically by reference type at compile time.
8. [ ] Liskov Substitution Principle (LSP): A mutable `Square` cannot extend `Rectangle` because it violates the independent dimension contract.
9. [ ] Overload resolution binds `null` to the most specific child type in the hierarchy (JLS §15.12.2.5).
10. [ ] Sealed Classes (Java 17+) allow locking class hierarchies, enabling compiler-checked exhaustive pattern matching.

---

## 15. Sources
- **JLS Chapter 8 (§8.4.8)**: Inheritance, Overriding, and Hiding.
- **Joshua Bloch**: *Effective Java (3rd Edition)*, Item 18 ("Favor composition over inheritance") and Item 50 ("Make defensive copies when needed").
- **Barbara Liskov & Jeannette Wing**: *A Behavioral Notion of Subtyping* (ACM TOPLAS, 1994).
- **Robert C. Martin**: *Clean Architecture: A Craftsman's Guide to Software Structure and Design*.
