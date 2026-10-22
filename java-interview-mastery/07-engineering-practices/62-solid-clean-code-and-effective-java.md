# 62: SOLID, Clean Code, and Effective Java Essentials

## 1. Title and Metadata Block
- **Topic**: SOLID Principles, Clean Code Smells, and Indispensable Effective Java Rules
- **Module**: `07-engineering-practices`
- **Difficulty**: Advanced / Staff
- **Estimated Study Time**: 80 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 11]`, `[Java 17]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
Interviewers ask about SOLID, Clean Code, and Effective Java to separate junior coders who write working code from senior engineers who build maintainable, long-lived enterprise software.
1. **Behavioral Subtyping**: Can you accurately explain the Liskov Substitution Principle beyond the textbook slogan? Do you understand preconditions, postconditions, and class invariants?
2. **Defensive Programming**: Do you understand that immutability is broken if you fail to make defensive copies of mutable constructor arguments or getter return values (Effective Java Item 50)?
3. **Architectural Discipline**: Do you favor composition over inheritance (Item 18) to avoid brittle base-class problems? Do you respect the `equals` and `hashCode` contract (Item 11)?

**What separates a 3-year answer from an 8-year answer:**
- **3-year candidate**: Recites the SOLID acronym like a chant. Defines Liskov as "subclasses should be replaceable by parent classes" without understanding contract constraints.
- **8-year senior engineer**: Explains LSP in terms of Barbara Liskov's formal contract: preconditions cannot be strengthened in a subtype, postconditions cannot be weakened, and invariants of the supertype must be preserved. Demonstrates how `InstrumentedHashSet` breaks when inheriting from `HashSet` and proves why defensive copying is critical even when fields are declared `final`.

---

## 3. Prerequisites and Links
- [12-object-methods-and-records-internals.md](../02-language-fundamentals/12-object-methods-and-records-internals.md) — The `equals` and `hashCode` contract.
- [26-records-sealed-classes-and-pattern-matching.md](../02-language-fundamentals/26-records-sealed-classes-and-pattern-matching.md) — Shallow immutability and record compact constructors.
- [61-design-patterns-in-java.md](./61-design-patterns-in-java.md) — Design patterns and architectural composition.

---

## 4. Key Terms in Simple Words
- **Single Responsibility Principle (SRP)**: A class should have only one reason to change, meaning it should perform only one cohesive responsibility.
- **Open-Closed Principle (OCP)**: Software entities should be open for extension (new features) but closed for modification (existing code stays untouched).
- **Liskov Substitution Principle (LSP)**: Subtypes must behave in a way that does not break the expectations and contracts established by their parent types.
- **Interface Segregation Principle (ISP)**: Clients should not be forced to depend upon interfaces that have methods they do not use.
- **Dependency Inversion Principle (DIP)**: High-level modules should not depend on low-level modules; both should depend on abstractions.
- **Defensive Copying**: Making fresh clones or copies of mutable objects passed into constructors or returned by accessors to prevent external tampering.
- **Brittle Base Class**: A design flaw where changes to a superclass inadvertently break the functionality of subclasses.
- **PECS Rule (Producer Extends, Consumer Super)**: Effective Java Item 31 rule stating that if a parameterized type produces items to be read, declare it with `<? extends T>`, and if it consumes items to be written, declare it with `<? super T>`, maximizing method parameter flexibility without type-safety errors.
- **TOCTOU (Time-of-Check to Time-of-Use)**: A race-condition security flaw where parameters are validated before being defensively copied, allowing another thread to mutate the mutable object in the tiny window between the check and assignment. Defeated by copying first, then validating the copy.
- **Forwarding Pattern (Decorator Delegation)**: Composing a private delegate instance and forwarding all interface methods to it, allowing subclasses and decorators to augment behavior cleanly without coupling to internal superclass self-use methods.
- **Shallow vs Deep Immutability**: A container may be structurally immutable (shallow, e.g. `List.of()` or a Java `record`), but if the objects it holds are mutable, external actors can alter internal state. Deep immutability requires both container and elements to be transitively immutable.
- **Alien Method**: Any method whose locking semantics and execution behavior are unknown to the calling class (e.g., listener callbacks, overridable methods, injected lambdas). Calling an alien method while holding a synchronization lock invites instant deadlocks and state corruption.
- **Primitive Obsession**: A code smell where raw primitives (`int`, `String`, `double`) are used to model rich domain concepts (e.g. monetary amounts, email addresses, order IDs) instead of strongly-typed Value Objects or Records that encapsulate validation invariants.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
- **Liskov Substitution Principle**: Imagine renting a car from an airport desk. You are handed the keys to an electric vehicle (EV) instead of a gasoline sedan. If you pull into a gas station and try to insert a fuel nozzle, the car fails to substitute for the standard automobile interface unless the car interface was defined as "EnergyConsumer" rather than "GasolineRefueler".
- **Defensive Copying**: If you hand someone your house keys so they can measure your front door, you give them a duplicate key, not your master key. If you give them the master key, they can return days later and change your locks without your knowledge.

---

### Deep Dive: The SOLID Principles in Real Java

#### 1. Single Responsibility Principle (SRP)
- **Violation**: An `OrderService` that parses incoming JSON, validates business rules, writes SQL to the database, sends an email notification, and records Datadog metrics.
- **Refactored**: `OrderService` coordinates domain logic, delegating persistence to `OrderRepository`, notifications to `NotificationClient`, and metrics to `MetricsCollector`.

#### 2. Open-Closed Principle (OCP)
- **Mechanism**: Instead of giant `if-else` or non-exhaustive `switch` blocks that require editing existing methods whenever a new payment type arrives, define a `PaymentProcessor` interface. Adding `CryptoPaymentProcessor` introduces a new class without modifying existing, tested code.

#### 3. Liskov Substitution Principle (LSP) — The Technical Depth
Formally formulated by Barbara Liskov (1987): If $S$ is a subtype of $T$, then objects of type $T$ may be replaced with objects of type $S$ without altering any of the desirable properties of the program.

Three strict rules govern LSP:
1. **Preconditions cannot be strengthened in a subtype**: If superclass method accepts any `int`, subclass method cannot throw `IllegalArgumentException` if `int < 0`.
2. **Postconditions cannot be weakened in a subtype**: If superclass promises never to return `null`, subclass cannot return `null`.
3. **Invariants of the supertype must be preserved**: Any condition that is always true for the superclass must remain true for the subclass.
The classic violation is `class Square extends Rectangle`. In `Rectangle`, `setWidth(w)` and `setHeight(h)` are independent. In `Square`, setting width forces height to change, breaking client invariants!

#### 4. Interface Segregation Principle (ISP)
Prefer many small, role-specific interfaces over one giant "fat" interface.
In JDK: Notice how `java.io` separates `Closeable`, `Flushable`, `Readable`, and `Appendable` rather than combining them into one monolithic `Stream` interface.

#### 5. Dependency Inversion Principle (DIP)
High-level policy should not know about low-level SQL or disk IO details. Inject an abstraction (`UserRepository`) into the business service (`UserService`), with the concrete implementation (`PostgresUserRepository`) injected at runtime.

---

### Indispensable Effective Java Rules (Joshua Bloch)

| Item Number | Core Rule | Why It Matters in Production |
|---|---|---|
| **Item 1** | Consider static factory methods instead of constructors | Meaningful names (`BigInteger.probablePrime`), caching (`Integer.valueOf`), subtype return capability. |
| **Item 2** | Consider a builder when constructor parameters are numerous | Prevents telescoping constructor anti-pattern and parameter-swapping bugs. |
| **Item 11** | Always override `hashCode` when you override `equals` | Violating this breaks hash collections (`HashMap`, `HashSet`), causing lost entries and silent bugs. |
| **Item 17** | Minimize mutability | Immutable objects are inherently thread-safe, can be shared freely, and require no synchronization. |
| **Item 18** | Favor composition over inheritance | Inheritance violates encapsulation. If a superclass adds new methods in a future JDK release, subclasses can break. |
| **Item 50** | Make defensive copies when needed | Declaring a field `final Date start` does NOT make it immutable! The caller still holds the reference and can call `.setTime()`. |
| **Item 69** | Use exceptions only for exceptional conditions | Never use exceptions for normal control flow (e.g., catching `ArrayIndexOutOfBoundsException` to end a loop); it destroys JIT optimizations. |

---

### The Senior Engineer's Top 15 Effective Java Items (Updated for Modern Java 21)

Joshua Bloch's *Effective Java* remains the definitive canon of idiomatic Java. However, for senior and staff engineers, applying classic advice mechanically without knowing where modern Java (17 and 21 LTS) supersedes or refines it is a serious interview pitfall:

| Item # | Classic Joshua Bloch Rule | Modern Java 17/21 Reality | Production Architectural Impact |
|---|---|---|---|
| **Item 1** | Consider static factories over constructors | `List.of()`, `Set.of()`, `Map.ofEntries()` | Immutable, highly optimized factory implementations without allocation overhead. |
| **Item 2** | Consider a builder when constructor parameters are numerous | **Records** with compact constructors for data; builders for polymorphic configs | Records eliminate 100+ lines of builder boilerplate; immutability and destructuring are native. |
| **Item 3** | Enforce singleton with private constructor or enum | Enum singleton remains the gold standard | Inherently thread-safe, serialization-proof, and reflection-immune by JVM specification. |
| **Item 9** | Prefer try-with-resources to try-finally | Enhanced try-with-resources on effectively final resources | Eliminates suppressed exception masking; cleanly manages `AutoCloseable` lifecycles. |
| **Item 10/11** | Obey `equals` and `hashCode` contracts | Auto-generated in **Records** with zero human error | Prevents hash collision DOS and silent `HashMap.get()` lookup failures. |
| **Item 14** | Consider implementing `Comparable` cleanly | `Comparator.comparing().thenComparing()` | Eliminates naive integer subtraction overflow bugs (`x - y`) in sorting routines. |
| **Item 17** | Minimize mutability | **Java Records**, unmodifiable collections (`List.copyOf()`) | Zero thread synchronization needed; objects can be cached and shared freely across threads. |
| **Item 18** | **Favor composition over inheritance** | Unchanged: Default methods do not fix brittle base classes | Prevents double-counting bugs and encapsulation leaks via Forwarding Decorators. |
| **Item 20** | Prefer interfaces over abstract classes | Sealed interfaces (`sealed interface ... permits`) | Enables closed algebraic type hierarchies with exhaustive pattern matching in Java 21. |
| **Item 28** | Prefer lists to arrays | Generic type-safety vs array covariance | Arrays are covariant and reified; generics are invariant and erased. Mixing causes heap pollution. |
| **Item 31** | **Use bounded wildcards (PECS)** | `<? extends T>` for Producers, `<? super T>` for Consumers | Unlocks maximum API flexibility for library consumers without compromising compiler type safety. |
| **Item 34** | Use enums instead of `int` constants | Pattern matching `switch` expressions on enums | Exhaustive compiler checks ensure no unhandled enum variants at compile time. |
| **Item 50** | **Make defensive copies when needed** | `List.copyOf()` shallow vs deep copying; immutable Value Objects | Defeats external reference mutation attacks and constructor TOCTOU race conditions. |
| **Item 79** | **Avoid excessive synchronization & alien calls** | Snapshot-and-Release pattern; `CopyOnWriteArrayList` | Eliminates deadlocks caused by invoking untrusted listener callbacks under mutexes. |
| **Item 85** | **Prefer alternatives to Java Serialization** | JSON, Protobuf, or FFM direct off-heap bytes; `ObjectInputFilter` | Standard Java serialization is insecure and historically prone to RCE gadget chains. |

---

### Architectural Hazard 1: Alien Method Deadlock (Item 79)

An **Alien Method** is any callback, listener, or overridable method whose internal behavior and locking requirements are unknown to the calling class. Invoking an alien method inside a `synchronized` block is an architectural disaster waiting to happen:

```mermaid
sequenceDiagram
    autonumber
    actor Thread1 as Thread 1 (Mutator)
    participant SetLock as ObservableSet (holds lock)
    participant Alien as External Alien Listener
    actor Thread2 as Thread 2 (Worker Thread)

    Thread1->>SetLock: add(item) [Acquires SetLock]
    Note over SetLock: Mutates internal collection
    SetLock->>Alien: onElementAdded(item) [WHILE HOLDING SetLock!]
    Note over Alien: Alien method needs Set size on worker thread
    Alien->>Thread2: submit(callable: set.size())
    Thread2->>SetLock: size() [Attempts to acquire SetLock]
    Note over Thread2: BLOCKED! Thread 1 holds SetLock!
    Alien->>Thread2: future.get() [Thread 1 blocks waiting for Thread 2]
    Note over Thread1,Thread2: DEADLOCK! Thread 1 holds SetLock waiting for Thread 2; Thread 2 waits for SetLock!
```

#### The Architectural Solution: Snapshot-and-Release (Open Calls)
Never make alien calls while holding a lock. Take an immutable snapshot of the listener collection under the lock, release the lock immediately, and notify listeners outside the synchronized block:

```java
// Open Call Pattern (Safe):
List<ElementListener<E>> snapshot;
synchronized (this) {
    snapshot = List.copyOf(listeners); // Fast snapshot
}
for (ElementListener<E> listener : snapshot) {
    listener.onElementAdded(this, element); // Safe alien call outside lock!
}
```

---

### Architectural Hazard 2: Composition vs Inheritance Trap (Item 18)

Subclassing concrete library classes (e.g., extending `HashSet`) violates encapsulation because subclasses are coupled to internal "self-use" implementation details:

```mermaid
flowchart TD
    subgraph InheritanceTrap["The Inheritance Double-Counting Trap"]
        ClientCall["Client calls: subclass.addAll(List of 3 items)"] --> SubAddAll["Subclass.addAll() increments count by 3"]
        SubAddAll --> SuperAddAll["Calls super.addAll()"]
        SuperAddAll --> HashSetInternal["HashSet.addAll() internally calls add() for each item"]
        HashSetInternal --> SubAdd["Polymorphic Dispatch: Subclass.add() runs 3 times!"]
        SubAdd --> DoubleCount["addCount incremented by 3 MORE! Total = 6 (BUG!)"]
    end

    subgraph CompositionFix["The Forwarding (Decorator) Solution"]
        CompCall["Client calls: instrumentedSet.addAll(List of 3 items)"] --> CompAddAll["InstrumentedSet.addAll() increments count by 3"]
        CompAddAll --> DelegateAddAll["Calls delegate.addAll(collection) directly"]
        DelegateAddAll --> HashSetRaw["HashSet processes internally without re-entering wrapper"]
        HashSetRaw --> CorrectCount["addCount remains exactly 3 (CORRECT!)"]
    end

    InheritanceTrap -.->|Refactored with Decorator| CompositionFix

    style DoubleCount fill:#ffdddd,stroke:#ff0000,stroke-width:2px;
    style CorrectCount fill:#ddffdd,stroke:#00aa00,stroke-width:2px;
```

---

### Deep Dive: The PECS Rule (Item 31)

Why does `saveAll(List<Customer>)` fail to accept `List<EnterpriseCustomer>`?
In Java, generic types are **invariant**: `List<EnterpriseCustomer>` is **not** a subtype of `List<Customer>`, because allowing it would permit someone to insert a `RetailCustomer` into a list intended only for `EnterpriseCustomer`!

To design robust, flexible APIs:
- **Producer-`extends`**: If your method **reads** data out of a collection (the collection produces values for your logic), declare it as `Collection<? extends T>`. This allows callers to pass a collection of $T$ or any subtype of $T$.
- **Consumer-`super`**: If your method **writes** data into a collection (the collection consumes values from your logic), declare it as `Collection<? super T>`. This allows callers to pass a collection of $T$ or any supertype of $T$.

```java
// Reads from src (Producer: extends), writes to dest (Consumer: super)
public static <T> void copy(List<? super T> dest, List<? extends T> src) {
    for (T t : src) {
        dest.add(t); // Safe: dest accepts T or supertypes of T
    }
}
```

---

### Modern Java Paradigm Shifts

| Classic Effective Java (2nd/3rd Ed) | Modern Java 17/21 LTS Paradigm | Why the Industry Shifted |
|---|---|---|
| **Item 2: Builder Pattern for 4+ fields** | **Java Records with Compact Constructors** | Records give built-in immutability, canonical equality, hashcode, and toString in 1 line. |
| **Item 50: Defensive copy with `.clone()`** | **`List.copyOf()` or immutable Records** | `.clone()` is broken on non-final classes; modern factory methods guarantee deep safety. |
| **Item 80: Thread pools for concurrent tasks** | **Virtual Threads (`Executors.newVirtualThreadPerTaskExecutor()`)** | Virtual threads are lightweight user-mode threads ($~1\text{ KB}$); pooling them is an anti-pattern. |
| **Item 85: Java Object Serialization** | **JSON / Protocol Buffers / Jackson** | Native Java serialization is fundamentally unsecurable and prone to gadget-chain RCE exploits. |

---

## 6. Code Examples and Verified Output

Source mirrored in [SolidAndEffectiveJavaDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/07-engineering-practices/clean/SolidAndEffectiveJavaDemo.java).

```java
package com.interview.mastery.practices;

import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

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

        public int getAddCount() { return addCount; }
        public int size() { return set.size(); }
    }

    // 3. LSP Violation illustration resolved via Sealed Interfaces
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
```

### Verified Real Output
```text
=== 1. Defensive Copying (Effective Java Item 50) ===
Initial period: Period[Tue Oct 20 02:37:15 IST 2026 to Tue Oct 20 02:37:25 IST 2026]
After mutating original start date: Period[Tue Oct 20 02:37:15 IST 2026 to Tue Oct 20 02:37:25 IST 2026]
After mutating getEnd() return value: Period[Tue Oct 20 02:37:15 IST 2026 to Tue Oct 20 02:37:25 IST 2026]

=== 2. Composition Over Inheritance (Item 18) ===
Added 3 items. Tracked addCount: 3, Actual size: 3

=== 3. Liskov Substitution with Polymorphic Shapes ===
Shape Rectangle has area: 20.00
Shape Circle has area: 28.27
```

---

## 7. Gotchas and Traps
1. **The Fallacy of `final` for Immutability**:
   - Marking a field `private final List<String> list;` does NOT make it immutable! Anyone with a reference can call `list.add(...)`. You must wrap it in `Collections.unmodifiableList(...)` or `List.copyOf(...)`.
2. **Defensive Copying Timing Trap**:
   - Defensive copies must be made **before** validating parameters in a constructor! If you validate first and copy second, another thread can alter the arguments in the microsecond window between validation and copying (a Time-of-Check to Time-of-Use / TOCTOU vulnerability).
3. **The `InstrumentedHashSet` Double-Counting Bug**:
   - If you subclass `HashSet` and override both `add()` and `addAll()`, calling `addAll(List.of("A", "B"))` increments your counter twice because internal `HashSet.addAll()` calls `this.add()`. Composition eliminates this risk.

---

## 8. Version Evolution
- **Java 8**: Interface default and static methods enabled evolving interfaces without breaking implementing classes.
- **Java 9**: `List.of()`, `Set.of()`, `Map.of()` provided true immutable, memory-efficient collections.
- **Java 14/16**: Records introduced shallowly immutable data carriers with concise syntax.
- **Java 17/21**: Sealed classes (`sealed`, `permits`) provided compile-time checked domain boundaries, enforcing LSP across closed class hierarchies.

---

## 9. Production Reality
- **Primitive Obsession Code Smell**: Using `String` for phone numbers, email addresses, order IDs, and currency codes. This invites data corruption. Wrap domain concepts in strongly-typed value objects or records (e.g., `OrderId(String id)`).
- **Feature Envy Smell**: When a method in class A spends all its time reading fields and calling getters on class B to compute a value. Move that method directly onto class B where the data lives (Information Expert pattern).

---

## 10. Trade-offs and Decision Guide
- **Composition vs Inheritance**: Use inheritance ONLY when a true "is-a" relationship exists AND the subclass and superclass are in the same package maintained by the same team. Across package or library boundaries, always favor composition (wrappers/forwarding).
- **Checked vs Unchecked Exceptions**: Use checked exceptions for recoverable conditions where the caller can take corrective action. Use unchecked exceptions (`RuntimeException`) for programming bugs and unrecoverable errors (Item 70).

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up (Questions 1–4)
1. **What is the Single Responsibility Principle and how do you know when it is violated?**
   - *Spoken Answer (60s)*: "SRP states that a class should have one, and only one, reason to change. You know it is violated when a change to database schema, a change to business calculation rules, or a change to API response formats all require editing the exact same class."

2. **Why does inheriting from `HashSet` to count added elements fail?**
   - *Spoken Answer (60s)*: "Because `HashSet.addAll()` internally iterates and calls its own `add()` method. If your subclass overrides both `add()` and `addAll()`, calling `addAll()` with 3 elements increments your counter by 3 in your method, and then 3 more times when the superclass calls `add()`, resulting in a count of 6."

3. **What is the difference between shallow immutability and deep immutability?**
   - *Spoken Answer (60s)*: "Shallow immutability means the object's direct fields cannot be reassigned (e.g., a record or `final` fields). Deep immutability means the entire transitive object graph reachable from the object is also immutable and cannot be mutated."

4. **What is the Open-Closed Principle?**
   - *Spoken Answer (60s)*: "Software components should be open for extension but closed for modification. You achieve this by programming to abstractions and interfaces so new features can be introduced by adding new classes without altering existing, tested code."

### Intermediate (Questions 5–10)
5. **Explain the Liskov Substitution Principle and give a common violation.**
   - *Spoken Answer (60s)*: "LSP requires that subtypes must be substitutable for their supertypes without altering the correctness of the program. A classic violation is making `Square` inherit from `Rectangle`. In a rectangle, width and height can be varied independently. Forcing a square to vary both violates the expectations of code written against the rectangle interface."

6. **What is defensive copying and why is it needed even with `final` fields?**
   - *Spoken Answer (60s)*: "Declaring a reference field `final` only prevents the reference from pointing to another object; it does not protect the internal state of the referenced object. If the object is mutable, such as `java.util.Date` or `ArrayList`, callers holding the original reference can mutate it directly. Defensive copying creates an independent copy during construction and retrieval."

7. **Why must defensive copying happen before parameter validation in a constructor?**
   - *Spoken Answer (60s)*: "To prevent Time-of-Check to Time-of-Use (TOCTOU) race condition attacks. If another thread mutates the parameter after validation but before the copy is made, an invalid object state can be stored in the instance."

8. **What is the Interface Segregation Principle and how does the JDK demonstrate it?**
   - *Spoken Answer (60s)*: "ISP states that no client should be forced to depend on methods it does not use. The JDK demonstrates this by providing fine-grained interfaces like `Closeable`, `AutoCloseable`, `Flushable`, and `Readable` instead of one monolithic `Stream` interface."

9. **What is the Dependency Inversion Principle and how does it differ from Dependency Injection?**
   - *Spoken Answer (60s)*: "Dependency Inversion is an architectural principle stating high-level modules should depend on abstractions, not concrete details. Dependency Injection is a design pattern and mechanism used to fulfill DIP by passing concrete dependencies into a class at runtime."

10. **Why should you avoid using exceptions for flow control?**
    - *Spoken Answer (60s)*: "Exceptions are expensive because creating a `Throwable` requires capturing the full thread call stack. Furthermore, modern JVM JIT compilers optimize for the happy path and cannot optimize code paths driven by frequent exception catching."

### Senior/Staff (Questions 11–15)
11. **How does Effective Java Item 18 (Favor composition over inheritance) impact API evolution?**
    - *Spoken Answer (60s)*: "Inheritance exposes internal implementation details to subclasses. If the superclass author adds a new method in a later release with the same name or semantics that conflict with a subclass method, compilation or runtime errors occur. Composition with forwarding interfaces decouples your class from the superclass's implementation evolution."

12. **What are the three formal contract rules of Liskov Substitution regarding method contracts?**
    - *Spoken Answer (60s)*: "1. Contravariance of arguments (or equal preconditions; preconditions cannot be strengthened). 2. Covariance of return types (postconditions cannot be weakened). 3. Invariant preservation: all class invariants of the supertype must be preserved by the subtype."

13. **What is the 'Feature Envy' code smell and how do you refactor it?**
    - *Spoken Answer (60s)*: "Feature Envy occurs when a method in one class makes extensive calls to getters of another class to perform a calculation. It indicates the behavior is in the wrong place. You refactor it using Move Method, relocating the logic directly into the class that owns the data."

14. **How do Java Records interact with defensive copying?**
    - *Spoken Answer (60s)*: "Record components are `final`, but records do not automatically defensively copy mutable components like `List` or `Date`. You must define a compact constructor in the record to defensively copy mutable arguments (`this.items = List.copyOf(items)`), and override accessors if necessary."

15. **Why should you prefer static factory methods over public constructors?**
    - *Spoken Answer (60s)*: "1. They have names, making code self-documenting. 2. They are not required to create a new object each time they are invoked (allowing caching and flyweight patterns). 3. They can return any subtype of their return type. 4. The class of the returned object can vary from invocation to invocation based on input parameters."

16. **How does the PECS rule resolve API rigidity in generic collection methods, and why does `saveAll(List<Customer>)` fail for `List<EnterpriseCustomer>`?**
    - *Spoken Answer (60s)*: "In Java, generic types are invariant: `List<EnterpriseCustomer>` does not inherit from `List<Customer>`, because if it did, callers could insert a `RetailCustomer` into an enterprise list, violating heap type safety. However, if `saveAll` only reads from the list, it is acting as a Producer. Following PECS (Producer Extends, Consumer Super), the parameter should be typed as `Collection<? extends Customer>`. This allows callers to safely pass `List<EnterpriseCustomer>`, `Set<VipCustomer>`, or any collection containing subtypes of `Customer`, maximizing API flexibility while maintaining strict compiler safety."

17. **What is the Alien Method hazard inside synchronized blocks (Item 79), and how does the Snapshot-and-Release pattern eliminate deadlocks?**
    - *Spoken Answer (60s)*: "An alien method is any method whose behavior is unknown to the caller—such as an overridable method, an external listener callback, or an injected lambda. Invoking an alien method while holding a synchronization lock risks catastrophic deadlocks: if the alien method spawns a background thread or calls another subsystem that attempts to re-acquire the lock held by the outer thread, both threads block each other indefinitely. The architectural solution is the Snapshot-and-Release pattern (Open Calls): under the lock, make a fast snapshot of the listener collection (e.g., using `List.copyOf()`), release the synchronization lock immediately, and then invoke the alien callbacks outside the lock."

---

## 12. Spot the Bug / Predict the Output

### Snippet 1
```java
public record UserProfile(String username, List<String> roles) {
    public UserProfile {
        Objects.requireNonNull(username);
        Objects.requireNonNull(roles);
    }
}
```
**Question**: What is the subtle immutability flaw in this record?
<details><summary>Solution</summary>
The record does not defensively copy the mutable `List<String> roles`. The caller can pass a mutable `ArrayList` and subsequently call `.add("ADMIN")`, compromising the immutability of the record. The compact constructor should store `List.copyOf(roles)`.
</details>

---

### Snippet 2
```java
public class PasswordValidator {
    public boolean isValid(String password) {
        try {
            validateOrThrow(password);
            return true;
        } catch (ValidationException e) {
            return false;
        }
    }
}
```
**Question**: What clean code / performance guideline is violated here?
<details><summary>Solution</summary>
Effective Java Item 69: Use exceptions only for exceptional conditions. Using exceptions for routine validation flow control causes massive performance degradation under high load due to stack trace generation (`fillInStackTrace()`).
</details>

---

### Snippet 3
```java
public class BrokenInstrumentedSet<E> extends HashSet<E> {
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

    public static void main(String[] args) {
        BrokenInstrumentedSet<String> set = new BrokenInstrumentedSet<>();
        set.addAll(List.of("A", "B", "C"));
        System.out.println(set.addCount);
    }
}
```
**Question**: What is the printed output, and what architectural rule is violated?
<details><summary>Solution</summary>
**Output**: `6`
**Explanation**: `HashSet.addAll()` delegates internally to `add()` for each item. The subclass `addAll()` increments `addCount` by 3, and then `HashSet.addAll()` invokes `add()` three times, which dispatches polymorphically to the subclass `add()`, incrementing `addCount` by 3 more. This classic bug illustrates Effective Java Item 18 (Favor composition over inheritance). The correct solution is a Forwarding (Decorator) Set wrapping a private `Set` delegate.
</details>

---

### Snippet 4
```java
public class ComparatorTrap {
    public static void main(String[] args) {
        int a = 1_000_000_000;
        int b = -2_000_000_000;

        int naiveDiff = a - b;
        int safeComp = Integer.compare(a, b);

        System.out.println(naiveDiff < 0);
        System.out.println(safeComp < 0);
    }
}
```
**Question**: What is printed, and why does naive subtraction break the `Comparable`/`Comparator` contract?
<details><summary>Solution</summary>
**Output**:
```text
true
false
```
**Explanation**: `1_000_000_000 - (-2_000_000_000) = 3_000_000_000`. In signed 32-bit two's complement integer arithmetic, $3 \times 10^9$ overflows `Integer.MAX_VALUE` ($2^{31}-1 = 2,147,483,647$) and wraps around to `-1,294,967,296`, making `naiveDiff < 0` evaluate to `true` (falsely claiming $a < b$). Effective Java Item 14 mandates using `Integer.compare(a, b)` or `Comparator.comparingInt()`, which avoids subtraction arithmetic.
</details>

---

### Snippet 5
```java
public class DefensiveCopyViewTrap {
    public static void main(String[] args) {
        List<String> original = new ArrayList<>();
        original.add("ALPHA");

        List<String> unmodifiableView = Collections.unmodifiableList(original);
        List<String> trueDefensiveCopy = List.copyOf(original);

        original.add("BETA");

        System.out.println(unmodifiableView.size() + " vs " + trueDefensiveCopy.size());
    }
}
```
**Question**: What is printed, and what is the key distinction between an unmodifiable view and a defensive copy?
<details><summary>Solution</summary>
**Output**: `2 vs 1`
**Explanation**: `Collections.unmodifiableList()` is merely an unmodifiable **wrapper/view** around the original list; it does not clone the backing structure. Any subsequent mutation to `original` is immediately visible through `unmodifiableView`! In contrast, `List.copyOf()` (Java 10+) performs a true shallow defensive copy, completely isolating `trueDefensiveCopy` from subsequent mutations of `original`.
</details>

---

## 13. Common Wrong Answers
- *Wrong*: "Declaring a class `final` and its fields `final` guarantees it is immutable."
  - *Correction*: False. If any of those fields point to a mutable object (like a `Date`, array, or `List`), external code can modify the internal state unless defensive copies are made.
- *Wrong*: "Liskov Substitution just means you can pass a child class wherever a parent is expected without a compiler error."
  - *Correction*: False. That is simple Java polymorphism. LSP is about **behavioral compatibility**: the child must fulfill the semantic contract, invariant guarantees, and expectations of the parent.

---

## 14. Revision Box

### Core Principles Summary
- SOLID: SRP (one reason to change), OCP (open for extension, closed for modification), LSP (behavioral subtyping), ISP (focused interfaces), DIP (depend on abstractions).
- LSP rules: Preconditions cannot be strengthened; postconditions cannot be weakened; invariants must be preserved.
- Favor composition over inheritance (Item 18) to avoid brittle base classes and double-counting bugs.
- Always make defensive copies of mutable objects in constructors and accessors (Item 50).
- Validate constructor parameters only AFTER making defensive copies to prevent TOCTOU race condition attacks.
- Never use exceptions for normal control flow (Item 69).

### 10-Item Rapid Recall Checklist

1. [ ] **SRP**: Every class should have one reason to change; separate persistence, business logic, and presentation.
2. [ ] **OCP**: Design interfaces and polymorphic strategies so new behaviors are added by writing new classes, not modifying existing methods.
3. [ ] **LSP Rules**: Preconditions cannot be strengthened; postconditions cannot be weakened; class invariants must be preserved by subtypes.
4. [ ] **ISP**: Favor role-specific, focused interfaces (`Closeable`, `Readable`) over monolithic, fat interfaces.
5. [ ] **DIP**: High-level policies must depend on abstractions (interfaces), never directly on low-level database or network implementations.
6. [ ] **Item 18 (Composition > Inheritance)**: Subclassing concrete classes breaks encapsulation due to internal self-use calls (e.g. `HashSet.addAll` calling `add()`); use Forwarding Decorators.
7. [ ] **Item 31 (PECS)**: Use `<? extends T>` when reading from a parameter (Producer) and `<? super T>` when writing to a parameter (Consumer).
8. [ ] **Item 50 (TOCTOU Defense)**: In constructors of immutable objects, defensively copy mutable arguments *before* validating parameters to prevent concurrent mutation exploits.
9. [ ] **Item 79 (Open Calls)**: Never call alien methods (listeners, callbacks, overridables) inside `synchronized` blocks; use Snapshot-and-Release to prevent deadlocks.
10. [ ] **Modern Java 21 Reality**: Use Records with compact constructors instead of verbose Builders for data carriers; use `List.copyOf()` for defensive copies; avoid Java native serialization in favor of JSON/Protobuf.

---

## 15. Sources
- *Effective Java* 3rd Ed. (Joshua Bloch) — Items 1, 2, 11, 14, 17, 18, 20, 28, 31, 34, 50, 69, 70, 79, 85.
- Barbara Liskov & Jeannette Wing (1994): *A Behavioral Notion of Subtyping*.
- Robert C. Martin: *Clean Code* and *Agile Software Development: Principles, Patterns, and Practices*.
