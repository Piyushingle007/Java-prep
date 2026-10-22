# 61: Design Patterns in Java (Classic vs Modern Idioms)

## 1. Title and Metadata Block
- **Topic**: Classical Gang of Four (GoF) Design Patterns in Modern Java Idiom
- **Module**: `07-engineering-practices`
- **Difficulty**: Advanced / Staff
- **Estimated Study Time**: 75 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 14]`, `[Java 16]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
Interviewers ask about design patterns not to check whether you memorized the 23 Gang of Four patterns from 1994, but to evaluate:
1. **Architectural Maturity**: Do you apply patterns to solve real structural tensions, or do you over-engineer simple code into "AbstractSingletonProxyFactoryBean" monstrosities?
2. **Modern Java Idiom**: Can you replace verbose boilerplate patterns (e.g., Strategy, Observer, Command, Decorator) with modern first-class language constructs like lambdas, method references, function composition, records, and sealed hierarchies?
3. **Thread Safety & Invariants**: Do you know how to build truly thread-safe Singletons, immutable Builders with fail-fast validation, and Observer patterns that avoid alien-method deadlocks?

**What separates a 3-year answer from an 8-year answer:**
- **3-year candidate**: Defines Strategy as "an interface with multiple concrete implementing classes" and writes 5 classes to do basic string formatting.
- **8-year senior engineer**: Explains that Strategy is simply passing a `Function<T, R>` or method reference. Demonstrates that Builder in modern Java can be combined with compact records or validated staged constructors, and warns about thread safety, defensive copying, and alien method deadlocks in Observer patterns.

---

## 3. Prerequisites and Links
- [36-lambdas-functional-interfaces-and-method-references.md](../04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md) — Functional interfaces replacing single-method classes.
- [26-records-sealed-classes-and-pattern-matching.md](../02-language-fundamentals/26-records-sealed-classes-and-pattern-matching.md) — Algebraic data types and immutable records.
- [43-java-memory-model-volatile-and-happens-before.md](../05-concurrency/43-java-memory-model-volatile-and-happens-before.md) — Double-checked locking and memory barriers.
- [53-concurrency-design-patterns-and-thread-safe-class-checklist.md](../05-concurrency/53-concurrency-design-patterns-and-thread-safe-class-checklist.md) — Open call patterns and thread safety audits.

---

## 4. Key Terms in Simple Words
- **Creational Pattern**: A design pattern that deals with object creation mechanisms to decouple creation from usage.
- **Structural Pattern**: A design pattern that eases design by identifying simple ways to realize relationships between entities.
- **Behavioral Pattern**: A design pattern that identifies common communication patterns between objects and realizes them.
- **Alien Method**: An unknown method from outside your class (like a listener callback) called while holding an internal lock, risking deadlocks.
- **Open Call**: Calling an external or unknown method outside any synchronized block or lock to prevent deadlocks.
- **Double-Checked Locking**: A pattern to lazily initialize a singleton with minimal locking overhead, requiring `volatile`.
- **Bill Pugh Singleton (Holder Idiom)**: A thread-safe, lock-free, lazily initialized singleton pattern that exploits JVM classloading guarantees (JLS §12.4.1) using a static inner class.
- **Lapsed Listener Problem**: A subtle memory leak in the Observer pattern where a subject retains strong references to observers that should have been garbage-collected.
- **Instruction Reordering (DCL Hazard)**: Compiler and CPU out-of-order execution ($1 \to 3 \to 2$) where an uninitialized memory reference is published before field initialization without a `volatile` barrier.
- **Algebraic Data Types (ADTs)**: Combining sealed interfaces (sum types) and records (product types) to model closed domain spaces with compile-time pattern matching exhaustiveness.
- **Defensive Copying**: Creating independent clones of mutable objects during object construction and extraction to prevent external reference tampering with immutable class invariants.
- **Flyweight Pattern**: A structural pattern that minimizes memory usage by sharing immutable state across large numbers of fine-grained objects (e.g. `Integer.valueOf()` caching -128 to 127).

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Think of design patterns like architectural blueprints for building houses. 
- A **Creational Pattern** is like a modular kitchen manufacturer: you tell them your custom specifications, and they assemble the exact modules in a factory rather than you laying individual bricks in your living room.
- A **Structural Pattern** is like a universal power adapter: it lets a two-pin European plug connect safely into an American three-prong wall outlet.
- A **Behavioral Pattern** is like an airport flight status board: when a flight is delayed, the central dispatch system pushes notifications to hundreds of screens throughout the terminal without knowing who is looking at them.

### Classical vs Modern Java Pattern Mapping

```
+--------------------+----------------------------+-------------------------------------+
| Pattern Name       | Classical GoF Approach     | Modern Java Idiom                   |
+--------------------+----------------------------+-------------------------------------+
| Strategy           | Interface + Concrete Cls   | Method Reference / Function<T, R>   |
| Observer           | Subject + Observer List    | Consumer<T> or Flow.Publisher (RS)  |
| Command            | Command Interface + Class  | Runnable / Callable / Consumer      |
| Template Method    | Abstract Class + hook mtd  | Concrete class accepting lambdas    |
| Decorator          | Wrapper class hierarchy    | Function.andThen() / compose()      |
| Factory Method     | Creator hierarchy          | Static factory / Map of Suppliers   |
| Visitor            | Double-dispatch visitor    | Pattern matching on sealed types    |
| Singleton          | Double-checked locking     | Enum or Initialization-on-demand    |
| Builder            | Mutable builder class      | Records with `withX()` or validated |
+--------------------+----------------------------+-------------------------------------+
```

### Deep Dive: Core Patterns in Modern Java

#### 1. Modern Singleton: Three Approaches Compared
1. **Enum Singleton (Joshua Bloch's Preferred)**:
   - Guaranteed exactly one instance per JVM.
   - Provides free serialization handling (JVM enforces that enums cannot be duplicated via serialization).
   - Immune to reflection attacks (Constructor `newInstance` throws `IllegalArgumentException` for enums).
2. **Initialization-on-Demand Holder Idiom (Bill Pugh)**:
   - Lazy initialization without synchronization overhead.
   - Leverages JVM classloading guarantee (JLS §12.4.1): the static inner class is not loaded until referenced.
3. **Double-Checked Locking (DCL)**:
   - Requires `volatile` field. Without `volatile`, instruction reordering can publish a half-initialized object reference (Memory layout hazard: `allocate -> assign reference -> run constructor`).

#### 2. The Modern Observer and Alien Methods
In multi-threaded systems, an Observer pattern can easily deadlock if implemented naively:
```java
// HAZARDOUS IMPLEMENTATION:
public synchronized void publish(Event e) {
    for (Listener l : listeners) {
        l.onEvent(e); // DANGER: Calling alien method while holding this monitor!
    }
}
```
If `l.onEvent(e)` acquires another lock or calls back into this object from another thread, the application freezes in a classic ABBA deadlock.
#### Double-Checked Locking Instruction Reordering Architecture
```mermaid
sequenceDiagram
    autonumber
    actor ThreadA as Thread A (Inside Lock)
    participant Mem as Main Memory (Heap)
    actor ThreadB as Thread B (Outside Lock)

    Note over ThreadA: Executes synchronized block
    ThreadA->>Mem: 1. Allocate heap memory for Singleton (0x7FA0)
    Note over ThreadA,Mem: CPU/JIT Reordering! Step 3 executed BEFORE Step 2!
    ThreadA->>Mem: 3. Publish address: instance = 0x7FA0
    Note over Mem: instance is now NON-NULL, but UNINITIALIZED!
    ThreadB->>Mem: if (instance == null) -> Evaluates FALSE!
    ThreadB->>Mem: Reads instance.configData
    Note over ThreadB: Reads default 0 or null! Application crash or silent data corruption!
    ThreadA->>Mem: 2. Invoke constructor <init>() to initialize fields
    Note over Mem: With 'volatile', JSR-133 StoreStore barrier forces 2 to complete before 3!
```

#### Alien Method Deadlock vs Open Call Pattern in Observer
```mermaid
flowchart TD
    subgraph DeadlockHazard["Naive Observer (Alien Method Under Lock)"]
        direction TB
        T1["Thread 1 (Publisher)"] -->|Acquires Lock| SubLock["Subject Monitor Lock"]
        SubLock --> AlienCall["Calls listener.onEvent() under lock!"]
        AlienCall --> ExtLock["Attempts to acquire External Resource Lock"]
        
        T2["Thread 2 (Worker)"] -->|Holds Lock| ExtLock
        ExtLock --> CallReg["Attempts to call subject.register()"]
        CallReg -->|Blocked on Subject Lock!| SubLock
        
        ExtLock -.->|DEADLOCK! ABBA Lock Inversion| SubLock
    end

    subgraph OpenCallFix["Open Call Pattern (Deadlock Immune)"]
        direction TB
        P1["Thread 1 (Publisher)"] -->|Acquires Lock briefly| S1["Subject Monitor Lock"]
        S1 --> Snap["Take immutable snapshot: List.copyOf(listeners)"]
        Snap -->|Releases Lock immediately!| S2["Subject Monitor Released"]
        S2 --> Dispatch["Iterate over snapshot outside any lock:\nsnapshot.forEach(l -> l.accept(e))"]
        Dispatch --> Free["Listeners can acquire any external lock freely without deadlock!"]
    end

    classDef danger fill:#fee2e2,stroke:#ef4444,stroke-width:2px;
    classDef safe fill:#dcfce7,stroke:#22c55e,stroke-width:2px;
    class DeadlockHazard danger;
    class OpenCallFix,Free safe;
```

#### Master GoF 23 Patterns in Modern Java (Creational, Structural, Behavioral)

| Category | GoF Pattern | Classic Gang of Four (1994) | Modern Java Idiom (Java 8–25) | JDK In-The-Wild Example |
| :--- | :--- | :--- | :--- | :--- |
| **Creational** | **Singleton** | Private ctor + synchronized static getter | `enum` or Bill Pugh static holder | `Runtime.getRuntime()`, `Desktop.getDesktop()` |
| **Creational** | **Factory Method** | Abstract creator with subclass hook | Static factory methods / `Supplier<T>` Map | `List.of()`, `Optional.of()`, `Calendar.getInstance()` |
| **Creational** | **Abstract Factory** | Hierarchy of abstract product factories | Dependency injection / Functional supplier suites | `DocumentBuilderFactory.newInstance()` |
| **Creational** | **Builder** | Static inner builder with mutable setters | Records with validated compact constructors | `HttpRequest.newBuilder()`, `ProcessBuilder` |
| **Creational** | **Prototype** | Cloneable interface with `Object.clone()` | Copy constructors / Record `with` patterns | `Object.clone()`, `Arrays.copyOf()` |
| **Structural** | **Adapter** | Class/Object wrapper implementing target | Method reference / Function adapting inputs | `Arrays.asList()`, `InputStreamReader` |
| **Structural** | **Bridge** | Decouple abstraction from implementation | Service Provider Interfaces (SPI) / Modules | JDBC `DriverManager` bridging to native drivers |
| **Structural** | **Composite** | Uniform tree node interface for branch/leaf | Sealed interfaces with `record Branch` / `record Leaf` | `javax.swing.JComponent`, DOM tree nodes |
| **Structural** | **Decorator** | Recursive subclass wrapping target interface | `Function.andThen()` / `compose()` chains | `BufferedInputStream(new FileInputStream(...))` |
| **Structural** | **Facade** | Unified high-level class over subsystem | Clean utility class or modular package facade | `java.nio.file.Files`, `java.net.http.HttpClient` |
| **Structural** | **Flyweight** | Factory caching fine-grained shared objects | Static caching pools / Value Objects (Valhalla) | `Integer.valueOf(-128..127)`, `String.intern()` |
| **Structural** | **Proxy** | Interface implementation delegating to target | `java.lang.reflect.Proxy` / ByteBuddy bytecode | Spring `@Transactional` proxy, RMI stubs |
| **Behavioral** | **Strategy** | Interface with multiple concrete classes | Single-method lambdas / `Comparator` / `Function` | `Collections.sort(list, (a, b) -> ...)` |
| **Behavioral** | **Observer** | Subject with `addObserver()` / `notify()` | `Consumer<T>` callbacks / Flow Reactive Streams | `Flow.Publisher`, `PropertyChangeListener` |
| **Behavioral** | **Command** | Command interface with `execute()` | `Runnable`, `Callable<V>`, `Consumer<T>` | `ExecutorService.submit(Callable)` |
| **Behavioral** | **Template Method**| Abstract class skeleton with hook methods | Concrete class accepting parameter lambdas | `AbstractList.get()`, Spring `JdbcTemplate` |
| **Behavioral** | **Iterator** | Iterator interface with `hasNext()`/`next()` | `java.util.Iterator`, Enhanced `for-each`, Streams | `Collection.iterator()`, `Spliterator` |
| **Behavioral** | **State** | Class hierarchy representing object states | Sealed hierarchy + pattern-matching switch | `Thread.State`, TCP connection state machine |
| **Behavioral** | **Visitor** | Double-dispatch `accept(Visitor)` methods | Pattern matching for `switch` on sealed types | Modern compiler AST traversals, ASM visitors |
| **Behavioral** | **Chain of Resp.**| Linked handlers with successor pointer | `filter` pipelines / Function composition chains | `javax.servlet.Filter.doFilter()`, Netty pipeline |
| **Behavioral** | **Mediator** | Central router decoupling peer components | EventBus, Message brokers, Actor mailboxes | `java.util.concurrent.Executor`, GUI controllers |
| **Behavioral** | **Memento** | Opaque snapshot class restoring state | Immutable records / Serialized byte snapshots | `java.io.Serializable`, Undo/Redo buffers |
| **Behavioral** | **Interpreter** | Composite syntax tree evaluating grammars | Records + recursive pattern matching functions | `java.util.regex.Pattern`, Spring SpEL |

---

## 6. Code Examples and Verified Output

Source mirrored in [ModernDesignPatternsDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/07-engineering-practices/patterns/ModernDesignPatternsDemo.java).

```java
package com.interview.mastery.practices;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;

public class ModernDesignPatternsDemo {

    // 1. Immutable Builder Pattern with Invariant Validation
    static class DatabaseConfig {
        private final String host;
        private final int port;
        private final String database;
        private final int poolSize;

        private DatabaseConfig(Builder b) {
            this.host = Objects.requireNonNull(b.host, "Host cannot be null");
            if (b.port <= 0 || b.port > 65535) throw new IllegalArgumentException("Invalid port: " + b.port);
            this.port = b.port;
            this.database = Objects.requireNonNull(b.database, "Database name cannot be null");
            this.poolSize = b.poolSize > 0 ? b.poolSize : 10;
        }

        public static class Builder {
            private String host;
            private int port = 5432;
            private String database;
            private int poolSize = 10;

            public Builder host(String host) { this.host = host; return this; }
            public Builder port(int port) { this.port = port; return this; }
            public Builder database(String db) { this.database = db; return this; }
            public Builder poolSize(int size) { this.poolSize = size; return this; }
            public DatabaseConfig build() { return new DatabaseConfig(this); }
        }

        @Override
        public String toString() {
            return String.format("DatabaseConfig[%s:%d/%s, pool=%d]", host, port, database, poolSize);
        }
    }

    // 2. Modern Observer Pattern using Functional Listeners with Open Calls
    static class EventBus<T> {
        private final List<Consumer<T>> listeners = new ArrayList<>();

        public synchronized void register(Consumer<T> listener) {
            listeners.add(listener);
        }

        public void publish(T event) {
            List<Consumer<T>> snapshot;
            synchronized (this) {
                snapshot = List.copyOf(listeners); // Open Call snapshot to avoid alien method deadlocks!
            }
            snapshot.forEach(listener -> listener.accept(event));
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Modern Immutable Builder with Validation ===");
        DatabaseConfig config = new DatabaseConfig.Builder()
                .host("db.production.internal")
                .port(5432)
                .database("orders_db")
                .poolSize(20)
                .build();
        System.out.println("Constructed config: " + config);

        System.out.println("\n=== 2. Functional Observer Pattern with Open Calls ===");
        EventBus<String> bus = new EventBus<>();
        bus.register(event -> System.out.println("  [AuditListener] Logged: " + event));
        bus.register(event -> System.out.println("  [MetricsListener] Increment counter for: " + event));
        bus.publish("User-Login-Event");

        System.out.println("\n=== 3. Functional Decorator via Function.andThen ===");
        Function<String, String> baseSanitizer = String::trim;
        Function<String, String> upperCaseDecorator = baseSanitizer.andThen(String::toUpperCase);
        Function<String, String> htmlEscapeDecorator = upperCaseDecorator.andThen(s -> s.replace("<", "&lt;"));

        String raw = "   <script>alert('xss')</script>   ";
        System.out.println("Decorated output: " + htmlEscapeDecorator.apply(raw));
    }
}
```

### Verified Real Output
```text
=== 1. Modern Immutable Builder with Validation ===
Constructed config: DatabaseConfig[db.production.internal:5432/orders_db, pool=20]

=== 2. Functional Observer Pattern with Open Calls ===
  [AuditListener] Logged: User-Login-Event
  [MetricsListener] Increment counter for: User-Login-Event

=== 3. Functional Decorator via Function.andThen ===
Decorated output: &lt;SCRIPT>ALERT('XSS')&lt;/SCRIPT>
```

---

## 7. Gotchas and Traps
1. **Double-Checked Locking without `volatile`**:
   - The classic trap. The JVM compiler or CPU reorders bytecode instructions:
     `memory = allocate(); instance = memory; ctor(instance);`
     Another thread checks `instance != null` (which evaluates to `true`), reads `instance`, and accesses uninitialized fields!
2. **Alien Method Calls under Lock in Observer**:
   - Calling `listener.onEvent()` while holding a `synchronized` lock invites instant deadlocks when listeners interact with other resources or call back into the subject.
3. **Telescoping Constructor Anti-Pattern**:
   - Adding overloaded constructors with 4+ parameters leads to parameter swapping bugs (e.g., passing `timeoutSeconds` into `maxRetries` when both are `int`). Use a Builder.
4. **Decorator Stream Nesting Explosion**:
   - Nesting 10 layers of object wrappers creates memory fragmentation and deep stack traces during exceptions. Modern Java functions compose cleanly with `andThen`.

---

## 8. Version Evolution
- **Java 8**: Lambda expressions and method references replaced Strategy, Command, and simple Visitor/Observer boilerplate.
- **Java 9**: `Flow` API standardized the Reactive Streams Observer pattern.
- **Java 14/16**: Records eliminated boilerplate for immutable Value Objects and DTOs.
- **Java 17/21**: Sealed classes (`sealed`, `permits`) combined with pattern matching (`switch`) replaced the complex double-dispatch Visitor pattern with exhaustiveness checking.

---

## 9. Production Reality
- **Over-Engineering**: Junior teams often introduce Factory + AbstractFactory + Strategy for a single business rule that never changes. Every pattern adds an indirection layer. Senior engineers only introduce a pattern when the cost of maintenance without it exceeds the cognitive overhead of the pattern.
- **Builder Invariant Timing**: Always validate invariants inside the target object's constructor, NOT only in the builder's setter. If someone bypasses the builder or if multiple builder threads manipulate state, only constructor validation guarantees data integrity.

---

## 10. Trade-offs and Decision Guide
- **Enum vs Holder Singleton**: Use Enum if you want simplicity and guaranteed serialization safety. Use Holder Idiom if you require lazy loading or need to extend a superclass.
- **Strategy vs Template Method**: Prefer Strategy (via functional interfaces) over Template Method. Strategy favors composition over inheritance and avoids rigid base-class coupling.
- **Visitor Pattern vs Pattern Matching**: In Java 21+, do NOT write classical Visitor interfaces with `visit(ElementA a)`. Use sealed interfaces and pattern-matching `switch` expressions. The compiler checks exhaustiveness at compile time without polluting domain models.

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up (Questions 1–4)
1. **What is the difference between a Factory Method and an Abstract Factory?**
   - *Spoken Answer (60s)*: "A Factory Method uses inheritance or a single method to create one family of objects, letting subclasses decide which class to instantiate. An Abstract Factory is an interface that creates families of related or dependent objects without specifying their concrete classes."
   - *Follow-up*: How does modern Java simplify factories? *Answer*: Using static factory methods with `Map<Key, Supplier<Product>>` registries or lambdas.

2. **Why is an Enum the safest way to implement a Singleton?**
   - *Spoken Answer (60s)*: "An Enum singleton is guaranteed by the JVM specification to have only one instance per JVM. The JVM handles serialization natively without risk of duplicate deserialized instances, and reflection cannot instantiate enum constructors."

3. **What is the Builder pattern and when should you use it?**
   - *Spoken Answer (60s)*: "Builder separates the construction of a complex object from its representation. You should use it when a class has more than 4 constructor parameters, especially when many parameters are optional or of the same primitive type."

4. **How do Java 8 lambdas change the Strategy pattern?**
   - *Spoken Answer (60s)*: "In classic Java, you had to define an interface and create 5 separate classes implementing it. In modern Java, the Strategy pattern is just passing a functional interface like `Function<T, R>` or a method reference directly."

### Intermediate (Questions 5–10)
5. **Explain why `volatile` is mandatory in Double-Checked Locking.**
   - *Spoken Answer (60s)*: "Object instantiation is not atomic. It involves memory allocation, constructor execution, and reference assignment. Without `volatile`, the CPU can reorder the assignment before the constructor finishes. Another thread seeing `instance != null` will read a partially initialized object. `volatile` enforces acquire-release memory barriers."

6. **What is the Initialization-on-Demand Holder Idiom and how does it work?**
   - *Spoken Answer (60s)*: "It relies on JLS §12.4.1 class initialization rules. A static inner class holding the singleton instance is not initialized when the outer class is loaded. It is initialized only when `getInstance()` accesses the inner class, providing thread-safe lazy loading without synchronization overhead."

7. **What is an 'Alien Method' and why is it dangerous in the Observer pattern?**
   - *Spoken Answer (60s)*: "An alien method is a method whose behavior is unknown to you, such as an observer callback. If you invoke an alien method while holding a lock on your subject, and the alien method tries to acquire another lock or calls back into the subject from another thread, you get an immediate deadlock."

8. **How do you make an Observer pattern thread-safe?**
   - *Spoken Answer (60s)*: "Use the Open Call pattern. Synchronize only the registration and unregistration of listeners. When publishing an event, take a snapshot of the listener collection (or use `CopyOnWriteArrayList`), exit the synchronized block, and iterate over the snapshot."

9. **How does the Template Method pattern differ from Strategy?**
   - *Spoken Answer (60s)*: "Template Method relies on class inheritance: a base class defines the algorithm skeleton and subclasses override hook methods. Strategy relies on object composition: the algorithm is encapsulated in separate objects passed into the context."

10. **Can you serialize a Singleton without breaking its uniqueness?**
    - *Spoken Answer (60s)*: "Yes, by implementing `readResolve()`. When deserializing, the JVM replaces the deserialized object with the existing singleton instance returned by `readResolve()`."

### Senior/Staff (Questions 11–15)
11. **How do Java 21 Sealed Classes and Pattern Matching make the Visitor Pattern obsolete?**
    - *Spoken Answer (60s)*: "Classic Visitor required adding `accept(Visitor v)` to every domain entity, violating the Open-Closed Principle whenever new operations were added. In Java 21, sealed hierarchies define a closed set of types, and a pattern-matching `switch` provides exhaustive compile-time checking across cases without modifying the entity classes."

12. **How do you design a thread-safe, immutable Builder?**
    - *Spoken Answer (60s)*: "Make the builder create an immutable target class where all fields are `final`. Copy mutable parameters defensively inside the target class's constructor, not in the builder. Validate all invariants inside the constructor so invalid states can never be instantiated."

13. **What is the Service Locator pattern and why is it considered an anti-pattern today?**
    - *Spoken Answer (60s)*: "Service Locator acts as a central registry to resolve dependencies on demand. It is considered an anti-pattern because it hides class dependencies instead of exposing them via constructor injection, making unit testing difficult and violating the Dependency Inversion Principle."

14. **How would you implement the Chain of Responsibility pattern functionally?**
    - *Spoken Answer (60s)*: "By chaining `UnaryOperator<T>` or `Function<T, Optional<R>>` instances using `andThen()` or reducing a `List<Function>` with a fold operation."

15. **What design pattern is violated if an interface has 50 methods for unrelated features?**
    - *Spoken Answer (60s)*: "The Interface Segregation Principle (ISP) from SOLID, and the Facade or Adapter pattern was likely misapplied. Interfaces should be narrow and client-specific."

16. **How does the Flyweight Pattern work in the JDK, and how does `Integer.valueOf()` illustrate it?**
    - *Spoken Answer (60s)*: "The Flyweight pattern minimizes memory footprint by sharing fine-grained immutable state across multiple references rather than instantiating duplicate objects. In the JDK, `Integer.valueOf(int)` maintains an internal static cache array (`IntegerCache`) for values between -128 and 127. When calling `Integer.valueOf(42)` repeatedly, the JVM returns the identical cached object reference (`==` evaluates to `true`), saving millions of heap allocations in high-throughput applications."
    - *Follow-up*: Contrast with `new Integer(42)` which forced a new heap object allocation every time (deprecated in Java 9, for removal).

17. **How do you prevent reflection and serialization attacks from breaking a Singleton, and why is `Enum` the only foolproof defense?**
    - *Spoken Answer (60s)*: "A classic private constructor can be compromised via reflection (`setAccessible(true)`), which must be defended by throwing an exception inside the constructor if an instance already exists. Serialization bypasses constructors entirely and creates duplicate instances via raw byte deserialization, requiring a `readResolve()` method to substitute the existing instance. An `Enum` singleton is immune to both: `Constructor.newInstance()` explicitly checks the `ENUM` modifier and throws `IllegalArgumentException`, while Java's serialization protocol guarantees that enum constants are looked up by name rather than instantiated."
    - *Follow-up*: Why not use Enum for everything? *Answer*: Enums cannot extend an abstract or concrete superclass (they implicitly extend `java.lang.Enum`).

---

## 12. Spot the Bug / Predict the Output

### Snippet 1
```java
public class BrokenSingleton {
    private static BrokenSingleton instance;
    private BrokenSingleton() {}

    public static BrokenSingleton getInstance() {
        if (instance == null) {
            synchronized (BrokenSingleton.class) {
                if (instance == null) {
                    instance = new BrokenSingleton();
                }
            }
        }
        return instance;
    }
}
```
**Question**: What is the subtle concurrency bug in this snippet?
<details><summary>Solution</summary>
The field `instance` is not declared `volatile`. Due to instruction reordering, a calling thread outside the synchronized block can read a non-null reference before the constructor completes execution, causing undefined behavior or crashes.
</details>

---

### Snippet 2
```java
public class Subject {
    private final List<Consumer<String>> listeners = new ArrayList<>();

    public synchronized void addListener(Consumer<String> l) { listeners.add(l); }

    public synchronized void notify(String msg) {
        for (Consumer<String> l : listeners) {
            l.accept(msg);
        }
    }
}
```
**Question**: What is the architectural flaw in `notify`?
<details><summary>Solution</summary>
It calls an alien method (`l.accept(msg)`) while holding the `synchronized` monitor on `Subject`. If any listener acquires another lock or invokes another thread that calls `addListener`, a deadlock or `ConcurrentModificationException` occurs.
</details>

---

### Snippet 3: The Lapsed Listener Memory Leak
```java
public class MetricPublisher {
    private static final MetricPublisher INSTANCE = new MetricPublisher();
    private final List<Consumer<Long>> listeners = new ArrayList<>();

    public static MetricPublisher getInstance() { return INSTANCE; }
    public synchronized void subscribe(Consumer<Long> l) { listeners.add(l); }
    public synchronized void publish(long val) { listeners.forEach(l -> l.accept(val)); }
}

public class UserSession {
    private final byte[] heavySessionData = new byte[10 * 1024 * 1024]; // 10 MB

    public void init() {
        // Registers instance method reference into static singleton publisher:
        MetricPublisher.getInstance().subscribe(this::recordLatency);
    }

    private void recordLatency(long latency) {
        // process latency metrics
    }
}
```
**Question**: After 500 `UserSession` objects finish their user workflows and are dereferenced, what disaster occurs in the JVM heap?
<details><summary>Solution</summary>
<strong>Catastrophic Memory Leak leading to <code>OutOfMemoryError: Java heap space</code>!</strong>
<br>
This is the classic <strong>Lapsed Listener Problem</strong>. Even though the application discards all references to the <code>UserSession</code> instances, the static singleton <code>MetricPublisher</code> holds a strong reference to each registered method reference (<code>this::recordLatency</code>), which holds an implicit reference to its enclosing <code>UserSession</code> instance! None of the 500 sessions (5 GB of memory) can be garbage collected.
<br><br>
<strong>Production Defense</strong>:
<ol>
  <li>Provide an explicit <code>unsubscribe(Consumer&lt;Long&gt; l)</code> or an <code>AutoCloseable</code> subscription token.</li>
  <li>Use weak references (e.g. <code>Collections.newSetFromMap(new WeakHashMap&lt;&gt;())</code>) so listener registrations do not prevent GC of the subscribing object.</li>
</ol>
</details>

---

### Snippet 4: Builder Pattern Shallow Immutability Leak
```java
public final class UserProfile {
    private final String username;
    private final List<String> permissions;

    private UserProfile(Builder b) {
        this.username = b.username;
        this.permissions = b.permissions; // Direct reference assignment!
    }

    public List<String> getPermissions() { return permissions; }

    public static class Builder {
        private String username;
        private List<String> permissions = new ArrayList<>();

        public Builder username(String u) { this.username = u; return this; }
        public Builder addPermission(String p) { this.permissions.add(p); return this; }
        public Builder permissions(List<String> p) { this.permissions = p; return this; }
        public UserProfile build() { return new UserProfile(this); }
    }
}
```
**Question**: How can an external caller tamper with the permissions of an established `UserProfile` after it has been built?
<details><summary>Solution</summary>
<strong>Shallow Immutability Breach via Shared Mutable Reference!</strong>
<br>
The builder constructor directly assigns <code>this.permissions = b.permissions</code> without performing a <strong>defensive copy</strong>. If a caller passes an external <code>ArrayList</code> or retains the builder reference:
<pre><code class="language-java">List&lt;String&gt; perms = new ArrayList&lt;&gt;(List.of("READ"));
UserProfile user = new UserProfile.Builder().username("guest").permissions(perms).build();

// Malicious escalation after build:
perms.add("ADMIN_SUPERUSER"); // Mutates internal state of user profile!
</code></pre>
Furthermore, <code>getPermissions()</code> returns the mutable list directly.
<br><br>
<strong>Correction</strong>: Always create an unmodifiable defensive copy in the constructor:
<pre><code class="language-java">this.permissions = List.copyOf(b.permissions); // Creates immutable snapshot
</code></pre>
</details>

---

### Snippet 5: Serialization Singleton Duplication
```java
public class AppRegistry implements Serializable {
    private static final long serialVersionUID = 1L;
    private static final AppRegistry INSTANCE = new AppRegistry();
    private String config = "DEFAULT";

    private AppRegistry() {}

    public static AppRegistry getInstance() { return INSTANCE; }
}
```
**Question**: What happens if `AppRegistry.getInstance()` is serialized to disk and then deserialized twice?
<details><summary>Solution</summary>
<strong>The Singleton Invariant is completely destroyed! Multiple instances exist on the heap!</strong>
<br>
When <code>ObjectInputStream.readObject()</code> executes, the JVM bypasses the private constructor and allocates a brand-new object instance on the heap using native reflection. Comparing <code>AppRegistry.getInstance() == deserializedInstance</code> evaluates to <strong><code>false</code></strong>!
<br><br>
<strong>Correction</strong>: Implement the <code>readResolve()</code> hook to substitute the deserialized instance with the singleton constant:
<pre><code class="language-java">@Serial
private Object readResolve() {
    return INSTANCE;
}
</code></pre>
Or better yet, define the singleton as an <code>enum AppRegistry { INSTANCE; ... }</code>.
</details>

---

## 13. Common Wrong Answers
- *Wrong*: "Double-Checked Locking works without `volatile` in Java 8+."
  - *Correction*: False. The revised JMM in JSR-133 (Java 5+) made `volatile` work correctly with DCL, but `volatile` is strictly required. Without `volatile`, reordering still happens.
- *Wrong*: "Strategy pattern always requires creating concrete classes."
  - *Correction*: False. In modern Java, any `@FunctionalInterface` can be passed as a lambda or method reference, eliminating boilerplate classes.

---

## 14. Revision Box
- Replace boilerplate GoF patterns with modern Java: Strategy -> lambdas, Command -> `Runnable`/`Callable`, Decorator -> `Function.andThen()`, Visitor -> Sealed classes + Pattern Matching.
- Double-checked locking requires `volatile` to prevent instruction reordering.
- The safest singleton is an `enum`; the best lazy singleton is the Bill Pugh Initialization-on-Demand holder.
- Never call alien methods while holding a lock in Observer patterns; use Open Calls with snapshot copies.
- Validate builder invariants in the immutable object's constructor, not the builder itself.

### 10-Item Rapid Recall Checklist
1. **Modern GoF Replacements**: Replace verbose Strategy classes with lambdas/`Function`, Command with `Runnable`/`Callable`, Decorator with `Function.andThen()`, and Visitor with sealed hierarchies + pattern matching `switch`.
2. **Double-Checked Locking Memory Barrier**: `volatile` is strictly mandatory; JSR-133 StoreStore barriers prevent the CPU/JIT compiler from publishing an uninitialized memory pointer ($1 \to 3 \to 2$) before constructor execution completes.
3. **Bill Pugh Lazy Initialization**: Uses JVM classloading synchronization (JLS §12.4.1) via a private static holder class to guarantee thread safety and lazy loading with zero runtime locking overhead.
4. **Enum Singleton Superiority**: Joshua Bloch's gold standard; provides JVM-level uniqueness guarantees, free serialization safety without `readResolve()`, and built-in reflection immunity (`Constructor.newInstance` rejects enums).
5. **Alien Method Deadlock Defense**: Never invoke external listener callbacks while holding a monitor lock; apply the Open Call pattern by snapshotting listeners (`List.copyOf()`) and dispatching events outside the lock.
6. **Lapsed Listener Memory Leak**: Long-lived event publishers hold strong references to short-lived observer objects; mitigate via explicit unsubscription tokens or `WeakHashMap` weak references.
7. **Builder Defensive Copying**: Multi-field validation and defensive copying (`List.copyOf()`) must occur inside the target immutable class's private constructor, never solely in builder setters.
8. **Flyweight Object Caching**: Minimizes heap allocation by sharing immutable instances; illustrated by `Integer.valueOf()` caching values between -128 and 127.
9. **Visitor Elimination via Sealed Types**: Sealed interfaces + record pattern matching offer compile-time exhaustiveness checking without violating Open-Closed Principle or adding `accept()` double-dispatch methods.
10. **Serialization Singleton Protection**: If a non-enum singleton implements `Serializable`, you must declare a `readResolve()` method returning the singleton constant to prevent multiple instances on the heap.

---

## 15. Sources
- GoF: *Design Patterns: Elements of Reusable Object-Oriented Software* (Gamma et al.)
- *Effective Java* 3rd Ed. (Joshua Bloch) — Items 1, 2, 3, 20, 50, 79.
- JLS §12.4.1 — Initialization of Classes and Interfaces.
- JLS §17.4 — Java Memory Model.
