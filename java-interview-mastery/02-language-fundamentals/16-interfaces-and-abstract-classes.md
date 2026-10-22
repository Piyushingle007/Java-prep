# 16. Interfaces and Abstract Classes

## 1. Title and Metadata
- **Topic**: Modern Interfaces, Default & Private Methods, Diamond Conflict Resolution, and Abstract Classes
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 75–90 minutes
- **Java Versions Covered**: Java 8 (Default & Static methods), Java 9 (Private methods), 11, 17, 21 (LTS), and 25

---

## 2. Why Interviewers Ask This

Before Java 8, the interview question was trivial: "Interfaces have no implementation; abstract classes can have state." 

With Java 8 default/static methods and Java 9 private methods, interfaces can now carry full implementation logic. Senior interviewers (8+ years experience) evaluate:
- **Diamond Conflict Resolution Rules**: Can you articulate the 3 strict rules Java uses to resolve duplicate default methods?
- **State vs Behavior**: Why interfaces still cannot replace abstract classes (instance state, non-public fields, constructor lifecycle).
- **The Skeletal Implementation Pattern**: How OpenJDK combines interfaces with abstract classes (e.g., `List<E>` and `AbstractList<E>`) to offer flexibility and fast implementation simultaneously.
- **The Constant Interface Anti-Pattern**: Why placing constants in interfaces violates encapsulation (Joshua Bloch Item 22).
- **Marker Interfaces vs Annotations**: Why `Serializable` and `Cloneable` exist as marker interfaces, and when a marker interface is superior to an annotation.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [14-oop-pillars-and-class-relationships.md](14-oop-pillars-and-class-relationships.md) (Abstraction and polymorphism).
  - [15-method-semantics-overloading-overriding-and-hiding.md](15-method-semantics-overloading-overriding-and-hiding.md) (Dynamic method dispatch and vtable/itable).
- **Related Topics**:
  - [19-records-sealed-classes-and-pattern-matching.md](19-records-sealed-classes-and-pattern-matching.md) (Sealed interfaces).
  - [36-lambdas-functional-interfaces-and-method-references.md](../04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md) (Single Abstract Method contracts).

---

## 4. Key Terms in Simple Words

- **Interface**: A formal contract specifying what methods a class must implement without holding instance state.
- **Abstract Class**: An incomplete class that can hold instance fields, constructors, and concrete state, but cannot be instantiated directly.
- **Default Method**: A method inside an interface with a concrete body, declared with the `default` keyword.
- **Static Interface Method**: A utility method defined inside an interface that belongs to the interface type, not to implementing instances.
- **Private Interface Method**: A helper method inside an interface (Java 9+) used to share code between default methods.
- **Diamond Problem**: A conflict where a class implements two interfaces that provide different default implementations for the exact same method.
- **Skeletal Implementation**: An abstract class that implements an interface and provides default code for non-primitive methods to ease implementation.
- **Class Wins Rule (JLS §9.4.1)**: Rule 1 of diamond resolution stating that a method implementation declared in a superclass or abstract class unconditionally overrides any interface default method.
- **PermittedSubclasses Attribute**: A bytecode metadata attribute (JVMS §4.7.31) in sealed classes/interfaces verified by the classloader to reject unauthorized external implementors.
- **Binary Compatibility Time-Bomb**: A runtime failure where upgrading an external interface JAR adds a default method that collides with another interface in an un-recompiled consumer class, triggering `IncompatibleClassChangeError`.
- **Exhaustive Pattern Matching**: Compiler-verified checking in `switch` expressions where all permitted variants of a sealed hierarchy are covered, allowing omission of defensive `default:` branches.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Think of building regulations and appliances:
- An **Interface** is like a standard 3-prong electrical wall socket specification (`can-do` plug-in contract). The specification mandates voltage, pin spacing, and grounding rules. The specification does not own a generator or hold fuel. Any toaster, vacuum, or laptop can plug in.
- An **Abstract Class** is like an unfinished vehicle chassis at an automotive plant (`is-a` foundation). It has a physical steel frame, engine mounts, and fuel lines (instance state). You cannot drive a bare chassis on the highway (it cannot be instantiated), but every finished sedan, SUV, or truck builds directly on top of it.
- **Default Methods** are like modern electrical sockets adding a built-in USB-C charging port. Older appliances still use the classic 3 prongs, while newer devices can use the new default feature without changing the wall wiring.

```
       INTERFACE (Pure Contract + Stateless Defaults)
       +---------------------------------------------+
       | - No instance fields (only public static final)
       | - No constructors                           |
       | - default methods, private helpers, static  |
       +---------------------------------------------+

       ABSTRACT CLASS (Stateful Blueprint)
       +---------------------------------------------+
       | - Private, protected, package instance state|
       | - Constructors to enforce initialization    |
       | - Full lifecycle control                    |
       +---------------------------------------------+
```

### The Plain-Language Idea
Interfaces define **capabilities** (what an object *can do*, such as `Comparable`, `AutoCloseable`, `Runnable`). Multiple inheritance of interfaces is completely legal in Java because interfaces do not hold instance state.

Abstract classes define **identity** (what an object *is*, such as `HttpServlet`, `OutputStream`). Java forbids multiple inheritance of classes to avoid the stateful C++ diamond inheritance problem where an object could end up with two conflicting copies of an instance variable.

### The Precise Definition
Under JLS §9 and §8.1.5:
- An interface consists of abstract method declarations, default methods, static methods, private methods, and constant declarations. All members are implicitly `public` unless marked `private`.
- An abstract class is a class declared with the `abstract` modifier. It may declare abstract methods that subclasses must implement, but may also declare non-public fields, constructors, and concrete methods.

### Under-the-Hood Internals

#### 1. The 3 Rules of Diamond Conflict Resolution
When a class inherits conflicting default methods from multiple interfaces, the JVM uses three strict rules to resolve the call:
1. **Rule 1: Classes Win Over Interfaces**:
   A method declaration in a superclass or super-abstract class always takes precedence over any default method in an interface.
2. **Rule 2: Sub-Interfaces Win Over Super-Interfaces**:
   If an interface `B` extends `A`, and both provide a default method for `m()`, the method in the more specific interface `B` is chosen.
3. **Rule 3: Explicit Disambiguation Required**:
   If two unrelated interfaces (e.g., `LoggerA` and `LoggerB`) provide the same default method signature, the compiler throws an error: `class inherits unrelated defaults for m()`. The implementing class **must** explicitly override the method and disambiguate using:
   ```java
   @Override
   public void m() {
       LoggerA.super.m(); // Explicit delegation
   }
   ```

#### 2. Why Abstract Classes Still Matter (State vs Behavior)
Even though interfaces have default methods, they can **never completely replace abstract classes**:
- Interfaces cannot have **instance fields**. Every field in an interface is implicitly `public static final`.
- Interfaces cannot have **constructors**. They cannot enforce invariant initialization or participate in constructor chaining.
- Interfaces cannot declare **protected** or **package-private** methods. All abstract methods are public.
- Interfaces cannot override `equals()`, `hashCode()`, or `toString()` with default methods because Rule 1 ("classes win") dictates that `java.lang.Object`'s concrete implementations would always override the interface defaults!

#### 3. The Skeletal Implementation Pattern (Joshua Bloch Item 20)
In high-quality APIs (like the Java Collections Framework), best practice dictates:
1. Define a clean interface for the contract (`List<E>`).
2. Provide a skeletal abstract class that implements the interface and provides default algorithms for common operations (`AbstractList<E>`).
3. Concrete implementations can either extend the abstract class for quick implementation, or implement the interface directly if they must extend another class hierarchy.

#### 4. Sealed Hierarchies & Bytecode Classloader Verification
Before Java 17, inheritance was binary: either completely open (`public`) or completely closed (`final`). **Sealed Classes and Interfaces (JEP 409)** introduce controlled, bounded extensibility:

```mermaid
flowchart TD
    subgraph SealedHierarchy["Sealed Type System in Metaspace"]
        Root["sealed interface TransactionResult<br/>[PermittedSubclasses: Approved, Declined, Review]"]
        Card["final record Approved(String authCode) implements TransactionResult"]
        Transfer["sealed class Declined implements TransactionResult<br/>permits InsufficientFunds, ExpiredCard"]
        Cash["non-sealed class Review implements TransactionResult"]
        
        Root --> Card
        Root --> Transfer
        Root --> Cash
        
        Sub1["final class InsufficientFunds extends Declined"]
        Sub2["final class ExpiredCard extends Declined"]
        Transfer --> Sub1
        Transfer --> Sub2
    end

    Rogue["class RogueTransaction implements TransactionResult"] -.->|Classloader Rejection: IncompatibleClassChangeError| Root
```

- When `javac` compiles a sealed interface, it writes the `PermittedSubclasses` attribute into the `.class` file (JVMS §4.7.31).
- During the **Linking (Verification)** phase, the JVM classloader checks any class claiming to implement the sealed interface. If it is not listed in `PermittedSubclasses`, the JVM throws `java.lang.IncompatibleClassChangeError`. It is impossible to bypass this restriction via custom classloaders or bytecode generators.
- Permitted subclasses must declare one of three mutually exclusive modifiers:
  1. `final`: Closes the branch entirely.
  2. `sealed`: Continues controlled inheritance with its own `permits` clause.
  3. `non-sealed`: Opens the branch to unrestricted subclassing.

#### 5. The Binary Compatibility Time-Bomb in Separate Compilation
Default methods provide source backward compatibility, but can create a runtime landmine under separate compilation:
1. **Version 1.0**: `LibraryA` exposes `interface Cache { void put(String k, Object v); }`. Your application implements both `LibraryA.Cache` and an internal `interface FastStorage { default void clear() { ... } }`. Everything compiles and runs cleanly.
2. **Version 2.0**: `LibraryA` upgrades and adds `default void clear() { ... }` to `Cache`.
3. If you drop `LibraryA-2.0.jar` into your production deployment without recompiling your application classes, your class now inherits **unrelated conflicting defaults for `clear()`**!
4. The moment the JVM attempts to invoke `clear()` on your instance, execution halts with a fatal `java.lang.IncompatibleClassChangeError`!

#### 6. Architectural Decision Matrix: Modern Java Abstractions

| Dimension | Interface (Java 8–21) | Abstract Class | Sealed Interface (Java 17+) |
|---|---|---|---|
| **Mental Model** | Capabilities / Contracts (`can-do`) | Stateful Anatomy (`is-a`) | Closed Algebraic Domain Models |
| **State Storage** | Prohibited (Constants only) | Full (`private`/`protected` fields) | Prohibited (Directly) |
| **Constructors** | None | Yes (`<init>` execution) | None |
| **Subclass Control** | Unrestricted | Unrestricted unless package-private | Explicit `permits` list |
| **Switch Exhaustiveness** | No (Requires `default:`) | No (Requires `default:`) | **Yes (No `default:` required)** |

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/interfaces-and-abstract/InterfacesAndAbstractDemo.java`

```java
package com.interview.mastery.interfaces;

public class InterfacesAndAbstractDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Interface Default Methods & Diamond Resolution ===");
        DiamondWorker worker = new DiamondWorker();
        worker.log("Application started");

        System.out.println("\n=== 2. Java 9 Private Interface Methods ===");
        PaymentProcessor processor = new SecurePaymentProcessor();
        processor.processCreditCard(150.00);
        processor.processDebitCard(50.00);

        System.out.println("\n=== 3. Abstract Class Template Method Pattern ===");
        DataPipeline pipeline = new JsonDataPipeline();
        pipeline.runPipeline();
    }
}

interface LoggerA {
    default void log(String message) {
        System.out.println("[LoggerA Default]: " + message);
    }
}

interface LoggerB {
    default void log(String message) {
        System.out.println("[LoggerB Default]: " + message);
    }
}

class DiamondWorker implements LoggerA, LoggerB {
    @Override
    public void log(String message) {
        System.out.println("DiamondWorker resolving conflict explicitly:");
        LoggerA.super.log(message);
        LoggerB.super.log(message);
    }
}

interface PaymentProcessor {
    default void processCreditCard(double amount) {
        validate(amount);
        System.out.printf("Credit card charged: $%.2f%n", amount);
        recordAudit("CREDIT_CARD", amount);
    }

    default void processDebitCard(double amount) {
        validate(amount);
        System.out.printf("Debit card charged: $%.2f%n", amount);
        recordAudit("DEBIT_CARD", amount);
    }

    private void validate(double amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Amount must be positive");
        }
    }

    private void recordAudit(String type, double amount) {
        System.out.printf(" [Audit Trail] Transaction type=%s, amt=%.2f logged securely%n", type, amount);
    }
}

class SecurePaymentProcessor implements PaymentProcessor {}

abstract class DataPipeline {
    public final void runPipeline() {
        extract();
        transform();
        load();
    }

    protected abstract void extract();
    protected abstract void transform();

    protected void load() {
        System.out.println("Default: Loading data into persistent operational database.");
    }
}

class JsonDataPipeline extends DataPipeline {
    @Override
    protected void extract() {
        System.out.println("Extracting raw JSON records from message broker.");
    }

    @Override
    protected void transform() {
        System.out.println("Sanitizing and validating JSON schema fields.");
    }
}
```

### Verified Real Output:
```text
=== 1. Interface Default Methods & Diamond Resolution ===
DiamondWorker resolving conflict explicitly:
[LoggerA Default]: Application started
[LoggerB Default]: Application started

=== 2. Java 9 Private Interface Methods ===
Credit card charged: $150.00
 [Audit Trail] Transaction type=CREDIT_CARD, amt=150.00 logged securely
Debit card charged: $50.00
 [Audit Trail] Transaction type=DEBIT_CARD, amt=50.00 logged securely

=== 3. Abstract Class Template Method Pattern ===
Extracting raw JSON records from message broker.
Sanitizing and validating JSON schema fields.
Default: Loading data into persistent operational database.
```

---

## 7. Gotchas and Traps

1. **Attempting to Provide Default `equals()` or `hashCode()` in Interfaces**:
   Writing `default boolean equals(Object o) { ... }` in an interface causes a compile-time error. JLS §9.4.1 explicitly forbids default methods from having the same signature as any public method in `java.lang.Object`.
2. **The Constant Interface Anti-Pattern**:
   Creating an interface solely to export constants (`public interface Constants { int TIMEOUT = 5000; }`) is a severe anti-pattern. If a class implements it, the constants leak into the class's public API, confusing clients and binding the implementation permanently. Use an `enum` or a `final` class with a `private` constructor instead.
3. **Diamond Conflict with Non-Default Abstract Methods**:
   If interface `A` defines a `default void run()` and interface `B` defines `abstract void run()`, any class implementing both must implement `run()`, because the abstract method from `B` forces an explicit implementation.

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 8** | Default and Static Methods in Interfaces | Allowed non-breaking evolution of existing interfaces (e.g. adding `forEach` to `Iterable`). |
| **Java 9** | Private and Private Static Interface Methods | Enabled code sharing between default methods without exposing internal helpers to implementors. |
| **Java 17 (LTS)** | Sealed Interfaces (JEP 409) | Restricts which classes or interfaces can implement an interface. |
| **Java 21 (LTS)** | Pattern Matching with Sealed Interfaces | Allows exhaustive type-testing in `switch` expressions without a default case. |

---

## 9. Production Reality

- **Interface Evolution in Enterprise Frameworks**: Default methods were added to Java 8 specifically to enable the Streams API. Without default methods, adding `.stream()` to `java.util.Collection` would have immediately broken every single third-party Java library in the world!
- **Marker Interface Safety**: In distributed caching (e.g. Hazelcast, Redis), marker interfaces like `Serializable` are inspected at runtime by serialization engines. While annotations can provide metadata, marker interfaces provide **compile-time type safety** (e.g. `void save(Serializable obj)` accepts only serializable objects at compile time).

---

## 10. Trade-Offs and Decision Guide

| Design Requirement | Recommended Approach | Do NOT Use | Rationale |
|---|---|---|---|
| **Capability / Cross-Cutting Contract** | Interface with default methods | Abstract base class | Classes can implement multiple interfaces; they can only extend one abstract class. |
| **Stateful Lifecycle / Core Blueprint** | Abstract class | Interface | Abstract classes can enforce constructor invariants and manage private mutable state. |
| **Internal Interface Helper Logic** | `private` interface method (Java 9+) | `default` method | Keeps internal validation and logging helpers strictly encapsulated. |
| **Grouping Application Constants** | Final utility class or Enum | Constant interface | Prevents leaking constants into public API hierarchies. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What is the main difference between an interface and an abstract class in modern Java?
- **60-Second Answer**: An interface defines a behavioral contract that can be implemented by any class regardless of its position in the class hierarchy; it cannot hold instance fields or constructors. An abstract class is an incomplete class that can maintain instance state, define constructors, and manage access modifiers like `protected`. A class can implement multiple interfaces, but can extend only one abstract class.
- **Follow-up**: Can an abstract class have zero abstract methods?
  - *Answer*: Yes. Marking a class `abstract` prevents direct instantiation even if all its methods have concrete bodies.

#### Q2: Can an interface have fields, and if so, what are their implicit modifiers?
- **60-Second Answer**: Yes, an interface can declare fields, but they are implicitly `public`, `static`, and `final`. They are compile-time constants. An interface cannot have non-static or mutable instance fields.
- **Follow-up**: What are the implicit modifiers of an interface method if none are specified?
  - *Answer*: In Java 8+, standard methods are implicitly `public` and `abstract`. Default methods are implicitly `public`.

#### Q3: What is a default method in Java interfaces and why was it introduced?
- **60-Second Answer**: A default method is an interface method with a concrete body declared using the `default` keyword. Introduced in Java 8, default methods allow library developers to evolve existing interfaces (such as adding `stream()` or `forEach()` to `Collection`) without breaking backward compatibility for thousands of pre-existing classes implementing those interfaces.
- **Follow-up**: Can an implementing class override a default method?
  - *Answer*: Yes, an implementing class can override a default method to provide its own specialized implementation.

#### Q4: Why can an abstract class have constructors if it cannot be instantiated?
- **60-Second Answer**: An abstract class has constructors to initialize its own instance fields and enforce invariants. Even though an abstract class cannot be instantiated directly via `new AbstractClass()`, its constructor is executed during subclass construction via constructor chaining (`super()`).
- **Follow-up**: What is the default access modifier of an abstract class constructor?
  - *Answer*: If no access modifier is specified, it defaults to package-private, but it is typically declared `protected` to indicate it is meant for subclasses.

#### Q5: Can an interface method be marked `protected` or `package-private`?
- **60-Second Answer**: No. Interface methods can only be `public` (the default) or `private` (since Java 9). They cannot be `protected` or package-private. All capabilities exposed by an interface are public contracts.
- **Follow-up**: What was the purpose of adding `private` methods to interfaces in Java 9?
  - *Answer*: To allow code reuse and refactoring between multiple default methods without exposing helper methods to implementing classes.

---

### Intermediate Tier (Questions 6–10)
#### Q6: How does Java resolve the Diamond Problem when two interfaces provide conflicting default methods?
- **60-Second Answer**: Java resolves diamond conflicts using three strict precedence rules:
  1. **Classes win**: Superclass methods take precedence over all interface default methods.
  2. **Sub-interfaces win**: The most specific sub-interface's default method wins over parent interfaces.
  3. **Explicit resolution**: If two unrelated interfaces provide the same signature, the compiler throws an error. The implementing class must override the method and explicitly call the desired interface implementation using `InterfaceName.super.method()`.
- **Follow-up**: Does Java have a multiple inheritance problem with fields in interfaces?
  - *Answer*: No, because interface fields are static constants; they are bound to the interface namespace (`InterfaceA.CONSTANT`) and do not duplicate on heap instances.

#### Q7: Why did Java forbid default implementations for `equals()`, `hashCode()`, and `toString()` in interfaces?
- **60-Second Answer**: The JLS explicitly forbids default methods from overriding methods from `java.lang.Object`. Under Rule 1 of default method resolution ("classes always win over interfaces"), any concrete implementation in `java.lang.Object` would immediately override any default method in an interface, rendering interface implementations of `equals()` or `hashCode()` completely unreachable dead code.
- **Follow-up**: How can an interface enforce that implementing classes must override `equals()`?
  - *Answer*: By declaring `boolean equals(Object o);` as an abstract method in the interface, forcing implementors to provide an implementation.

#### Q8: What is a Marker Interface and how does it compare to an Annotation?
- **60-Second Answer**: A marker interface is an interface with zero methods (such as `Serializable`, `Cloneable`, or `RandomAccess`) used to tag a class as having a specific capability. Marker interfaces provide compile-time type safety because methods can take the marker interface as a parameter (`void save(Serializable s)`). Annotations are metadata tags that cannot be used directly as compile-time types in method signatures.
- **Follow-up**: Name a scenario where an annotation is preferred over a marker interface.
  - *Answer*: When the tag applies to elements other than classes (such as methods or fields, like `@Override` or `@Transactional`).

#### Q9: What is the Skeletal Implementation pattern (Joshua Bloch Item 20)?
- **60-Second Answer**: The skeletal implementation pattern combines the best of interfaces and abstract classes. You define a public interface defining the full contract, and companion it with an abstract class that implements the interface and provides default code for non-essential methods (like `AbstractCollection` for `Collection`). Developers who want simple classes extend the skeletal class; developers with existing class hierarchies implement the interface directly.
- **Follow-up**: What is another name for this pattern in Gang of Four (GoF) terminology?
  - *Answer*: The Template Method pattern or Adapter pattern.

#### Q10: What is the Constant Interface Anti-Pattern and why is it dangerous?
- **60-Second Answer**: The constant interface anti-pattern occurs when an interface is created purely to export static constants, and classes implement it simply to avoid typing the interface name. It is dangerous because it pollutes the class's public API, exposes implementation details, and permanently commits the class to binary compatibility with those constants even after refactoring.
- **Follow-up**: How should constants be exported instead?
  - *Answer*: In a dedicated final utility class with a private constructor, or in an `enum`.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: Walk through how `invokeinterface` differs from `invokevirtual` at the JVM level.
- **60-Second Answer**: `invokevirtual` dispatches calls using a virtual method table (`vtable`). Because classes share single-inheritance offsets, the compiler assigns a fixed slot index in the `vtable` that is identical across all subclasses ($O(1)$ constant offset lookup). `invokeinterface` cannot rely on fixed offsets because unrelated classes can implement multiple interfaces in arbitrary order. The JVM must inspect the class's interface table (`itable`) or use an Inline Cache to resolve the target address.
- **Follow-up**: Is `invokeinterface` significantly slower than `invokevirtual` in modern JVMs?
  - *Answer*: Modern HotSpot JIT compilers use Polymorphic Inline Caching (PIC) and devirtualization, making `invokeinterface` performance nearly identical to `invokevirtual` for monomorphic and bimorphic call sites.

#### Q12: How do Static Interface Methods differ from Default Methods regarding inheritance?
- **60-Second Answer**: Default methods are virtual and inherited by implementing classes; they participate in dynamic dispatch and can be overridden. Static interface methods are NOT inherited by implementing classes; they belong strictly to the interface namespace. Calling `MyClass.staticInterfaceMethod()` causes a compilation error; it must be invoked explicitly as `MyInterface.staticInterfaceMethod()`.
- **Follow-up**: Why were static interface methods introduced in Java 8?
  - *Answer*: To eliminate the need for companion utility classes (such as `Collections` for `Collection` or `Paths` for `Path`), allowing factory methods like `Comparator.naturalOrder()` to live directly on the interface.

#### Q13: Can a functional interface extend another interface with non-default abstract methods?
- **60-Second Answer**: A functional interface must have exactly one abstract method (Single Abstract Method, or SAM). If a functional interface extends an interface that already has an abstract method, the sub-interface cannot declare another abstract method, otherwise it ceases to be a functional interface and will fail `@FunctionalInterface` compilation. However, it can extend interfaces that declare default or static methods.
- **Follow-up**: What if the sub-interface declares an abstract method that matches a public method from `java.lang.Object`?
  - *Answer*: Methods overriding `java.lang.Object` (like `boolean equals(Object)`) do NOT count toward the Single Abstract Method count.

#### Q14: How do Sealed Interfaces (Java 17+) enhance interface security in enterprise libraries?
- **60-Second Answer**: Sealed interfaces allow library authors to explicitly control which classes can implement their interface using the `permits` clause. In security-sensitive code, this prevents untrusted external code from creating unauthorized implementations that could bypass security checks or introduce state corruption. Additionally, it enables exhaustive pattern matching in `switch` expressions without boilerplate `default` fallback branches.
- **Follow-up**: What requirement is placed on classes permitted by a sealed interface?
  - *Answer*: They must reside in the same package (or module) and must be explicitly declared as `final`, `sealed`, or `non-sealed`.

#### Q15: Explain how the Template Method pattern in an abstract class enforces security invariants in production systems.
- **60-Second Answer**: The Template Method pattern defines an algorithm's skeleton in a base method marked `final` (e.g. `public final void processOrder()`). The `final` method executes security checks, audit logging, and transaction boundaries, while delegating specific customization steps to `protected abstract` hook methods. Because the template method is `final`, malicious or careless subclasses cannot bypass authentication or auditing steps.
- **Follow-up**: Can this pattern be implemented using modern interfaces?
  - *Answer*: Not fully. Interfaces can provide a `default` template method, but interface methods cannot be marked `final`, meaning an implementing class could override and bypass the security workflow.

#### Q16: What is the "Binary Compatibility Time-Bomb" with interface default methods, and how can it trigger `IncompatibleClassChangeError` at runtime?
- **60-Second Answer**: Default methods provide binary backward compatibility when adding new methods to existing interfaces. However, under **separate compilation**, if a class implements `InterfaceA` and `InterfaceB`, and `InterfaceA`'s vendor releases a v2.0 JAR adding a default method with the exact same signature that already existed in `InterfaceB`, a binary time-bomb is armed. If the application deploys the new JAR without recompiling the consumer class, the JVM's itable resolution discovers an unresolvable diamond conflict at runtime, throwing `java.lang.IncompatibleClassChangeError` on invocation!
- **Follow-up**: How do modern CI/CD pipelines defend against this?
  - *Answer*: By enforcing clean full builds from source (`mvn clean compile` or `./gradlew build --no-daemon`) with strict dependency resolution, ensuring diamond collisions are caught as compile-time errors rather than production crashes.

#### Q17: How do Sealed Interfaces (Java 17+) and Pattern Matching (Java 21+) eliminate defensive `default:` branches, and what architectural benefit does this provide?
- **60-Second Answer**: When switching over a sealed hierarchy, the compiler inspects the `PermittedSubclasses` attribute in the class metadata. Because the universe of possible subtypes is strictly bounded, `javac` mathematically proves whether all permitted types have been handled. If all variants are covered, the switch is **exhaustive**, and omitting the `default:` branch is valid. Architecturally, if an engineer adds a new subtype 6 months later, every switch statement in the application immediately fails compilation, turning potential runtime bugs into instant compile-time alerts.
- **Follow-up**: What happens at runtime if an un-recompiled client passes an unexpected subtype?
  - *Answer*: The JVM throws `java.lang.MatchException` at runtime to prevent silent corrupted state.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
interface A {
    default void show() { System.out.println("A"); }
}
interface B extends A {
    default void show() { System.out.println("B"); }
}
class C implements A, B {}

public class Test {
    public static void main(String[] args) {
        new C().show();
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
B
```
**Explanation:** Rule 2 of default method resolution applies: "Sub-interfaces win over super-interfaces". Because interface `B` extends `A`, `B.show()` is strictly more specific than `A.show()`.
</details>

---

### Exercise 2:
```java
interface Left {
    default void run() { System.out.println("Left"); }
}
interface Right {
    default void run() { System.out.println("Right"); }
}
class Runner implements Left, Right {}
```
Will this code compile?
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error!
**Explanation:** Both `Left` and `Right` provide conflicting default implementations for `run()`. The compiler cannot decide between them and halts with: `class Runner inherits unrelated defaults for run() from types Left and Right`. `Runner` must explicitly override `run()` to disambiguate.
</details>

---

### Exercise 3:
```java
abstract class Parent {
    public Parent() {
        System.out.println("Parent Constructor");
    }
}
class Child extends Parent {
    public Child() {
        System.out.println("Child Constructor");
    }
}
public class App {
    public static void main(String[] args) {
        new Child();
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
Parent Constructor
Child Constructor
```
**Explanation:** Abstract classes possess constructors that are invoked via constructor chaining (`super()`) whenever a concrete subclass is instantiated.
</details>

---

### Exercise 4:
```java
public class ClassWinsPuzzle {
    interface Greeter {
        default void greet() { System.out.println("Interface Greeter"); }
    }

    public static abstract class SuperGreeter {
        public void greet() { System.out.println("SuperGreeter Class"); }
    }

    public static class CustomGreeter extends SuperGreeter implements Greeter {}

    public static void main(String[] args) {
        Greeter g = new CustomGreeter();
        g.greet();
    }
}
```
What is printed when `main` runs?
<details>
<summary>Solution</summary>

**Output:**
```text
SuperGreeter Class
```
**Explanation:** 
According to JLS §9.4.1 (Rule 1: Class Wins), any method implementation inherited from a superclass (concrete or abstract) unconditionally takes precedence over any interface default method. Because `SuperGreeter` provides a concrete `greet()` implementation, it overrides `Greeter.greet()`, printing `"SuperGreeter Class"`.
</details>

---

### Exercise 5:
```java
public class StaticInterfaceScopePuzzle {
    interface Converter {
        static void print() { System.out.println("Interface Static"); }
    }

    public static class MyConverter implements Converter {
        public static void print() { System.out.println("Class Static"); }
    }

    public static void main(String[] args) {
        MyConverter.print();
        Converter.print();
    }
}
```
What is printed when `main` runs?
<details>
<summary>Solution</summary>

**Output:**
```text
Class Static
Interface Static
```
**Explanation:** 
Static interface methods are **never inherited** by implementing classes or sub-interfaces. `MyConverter.print()` invokes the static method declared in `MyConverter`. `Converter.print()` invokes the static method on `Converter`. Calling `c.print()` on an object reference of type `Converter` causes a compile error.
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"Interfaces and abstract classes are now identical because interfaces can have default methods."*
  - **Correction**: Completely false. Interfaces cannot have instance state (fields), cannot have constructors, cannot have protected methods, and cannot enforce lifecycle invariants. Abstract classes remain necessary for stateful blueprints.
- **Candidate Claim**: *"Static methods in interfaces are inherited by implementing classes."*
  - **Correction**: No. Static interface methods belong strictly to the interface type. They are not inherited and cannot be called through the implementing class name.
- **Candidate Claim**: *"You can write default implementations for `equals()` and `hashCode()` in an interface."*
  - **Correction**: The compiler explicitly forbids this. Any method matching a public method in `java.lang.Object` cannot be declared as a default method in an interface.

---

## 14. Revision Box

1. Interfaces define behavioral contracts (`can-do`); abstract classes define stateful blueprints (`is-a`).
2. Diamond conflict resolution: (1) Classes win, (2) Sub-interfaces win, (3) Explicit resolution required via `Interface.super.method()`.
3. Java 8 added `default` and `static` methods to interfaces; Java 9 added `private` helper methods.
4. Interfaces cannot have instance fields, constructors, or protected members.
5. Abstract classes have constructors to initialize superclass state and enforce invariants.
6. The Skeletal Implementation pattern (Bloch Item 20) couples interfaces with abstract classes for optimal API design.
7. Avoid the Constant Interface Anti-Pattern; use enums or final utility classes instead.
8. Functional interfaces require exactly one abstract method (SAM), ignoring methods matching `java.lang.Object`.

### 10-Item Rapid Recall Checklist
1. [ ] Interfaces define capabilities/contracts (`can-do`); abstract classes define stateful identity (`is-a`).
2. [ ] Interfaces cannot have instance fields, constructors, or package/protected methods; abstract classes can have all three.
3. [ ] Default methods (Java 8) enable backward-compatible library evolution without breaking implementing classes.
4. [ ] Private interface methods (Java 9) deduplicate helper logic between default/static methods without leaking to consumers.
5. [ ] Diamond conflict resolution: (1) Class Wins, (2) Sub-interface Wins, (3) Explicit disambiguation required.
6. [ ] Interfaces are forbidden from declaring default methods that override `Object.equals()`, `hashCode()`, or `toString()`.
7. [ ] Static interface methods are NOT inherited by implementing classes; they must be qualified with the interface name.
8. [ ] Binary Compatibility Time-Bomb: Adding a default method to a library interface can trigger runtime `IncompatibleClassChangeError` if consumers aren't recompiled.
9. [ ] Sealed Interfaces (Java 17+) restrict implementors via `PermittedSubclasses` metadata, verified by the classloader during linking.
10. [ ] Pattern matching over sealed hierarchies enables exhaustive `switch` expressions without defensive `default:` branches.

---

## 15. Sources
- **JLS Chapter 9 (§9.4)**: Interface Method Declarations (Default, Static, and Private Methods).
- **Joshua Bloch**: *Effective Java (3rd Edition)*, Item 20 ("Prefer interfaces to abstract classes") and Item 22 ("Use interfaces only to define types").
- **Brian Goetz**: *Default Methods in Java 8* (Oracle Technical Report).
