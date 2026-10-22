# 19. Records, Sealed Classes, and Pattern Matching

## 1. Title and Metadata
- **Topic**: Modern Java Data Modeling: Records, Sealed Hierarchies, Record Patterns, and Exhaustive Switch
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 80–95 minutes
- **Java Versions Covered**: Java 14–16 (Records JEP 395, instanceof Pattern Matching JEP 394), Java 17 (Sealed Classes JEP 409), Java 21 (Record Patterns JEP 440, Pattern Matching for switch JEP 441), and Java 25

---

## 2. Why Interviewers Ask This

Java has undergone a fundamental modernization since Java 16 and 17. The era of verbose JavaBeans with 200 lines of boilerplate getters, setters, and `equals()` methods is over.

Senior interviewers (8+ years experience) evaluate:
- **Algebraic Data Types (ADTs)**: Can you model domain logic using Product Types (Records) and Sum Types (Sealed Hierarchies)?
- **Record Internals**: Why records are not merely "data classes" or Lombok replacements, but mathematically transparent immutable data carriers.
- **Compact Constructors**: How compact constructors validate and normalize data without redundant field assignments.
- **Sealed Class Constraints**: What modifiers (`final`, `sealed`, `non-sealed`) are permitted on subclasses, and why package/module locality is strictly enforced.
- **Compiler Exhaustiveness & Guard Clauses**: How pattern matching in switch eliminates runtime `ClassCastException` and `NullPointerException` bugs while guaranteeing exhaustive coverage without a dummy `default` branch.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [10-primitives-wrappers-operators-and-control-flow.md](10-primitives-wrappers-operators-and-control-flow.md) (Switch expressions and type promotion).
  - [13-classes-objects-constructors-and-initialization-order.md](13-classes-objects-constructors-and-initialization-order.md) (Constructor chaining).
  - [14-oop-pillars-and-class-relationships.md](14-oop-pillars-and-class-relationships.md) (Liskov Substitution Principle and inheritance).
- **Related Topics**:
  - [21-object-class-contract-copying-and-immutability.md](21-object-class-contract-copying-and-immutability.md) (`equals()` and `hashCode()` contracts).
  - [61-design-patterns-and-thread-safety.md](../07-engineering-practices/61-design-patterns-and-thread-safety.md) (Domain-Driven Design value objects).

---

## 4. Key Terms in Simple Words

- **Record**: A concise, immutable class introduced in Java 16 that acts as a transparent carrier for a fixed set of data fields.
- **Canonical Constructor**: The main constructor of a record whose parameter list matches the record's declared header components exactly.
- **Compact Constructor**: A special record constructor syntax without parameter parentheses used for argument validation and normalization.
- **Sealed Class / Interface**: A class or interface that explicitly restricts which other classes or interfaces may extend or implement it.
- **Algebraic Data Type (ADT)**: A domain modeling concept combining Product Types (Records: "holds A *and* B") and Sum Types (Sealed Types: "is either A *or* B").
- **Pattern Matching**: Testing whether an object has a specific shape or type, and extracting its components into local variables in a single step.
- **Guard Clause (`when`)**: A boolean condition appended to a switch pattern case that must evaluate to true for the pattern to match.
- **Exhaustiveness**: A compiler guarantee that a switch expression covers all possible subtypes or enum constants without needing a `default` case.
- **`ACC_RECORD` & `Record` Attribute**: Bytecode flags and attributes (JVMS §4.7.30) marking record classes and preserving component types and annotations for runtime reflection.
- **`SwitchBootstraps`**: The JDK runtime bootstrap utility (`java.lang.runtime.SwitchBootstraps`) linked via `invokedynamic` to evaluate type patterns, enum targets, and selector values in modern switch expressions.
- **Pattern Dominance**: A compiler rule stating that a broader, unguarded pattern matches a superset of values and cannot appear before a narrower or guarded pattern of that same type.
- **Scalar Replacement in Deconstruction**: A HotSpot C2 JIT optimization where temporary record objects deconstructed during pattern matching are unrolled into CPU registers, bypassing heap allocation entirely.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Imagine shipping parcels through a postal system:
- A legacy **JavaBean / POJO** was like a cardboard box with unlocked flaps. Anyone could reach inside, change the contents, swap the address label (`setAddress()`), or empty it out at any transit hub.
- A **Record** is like an official tamper-proof, transparent vacuum-sealed blister pack. The contents are locked in during sealing. Everyone can inspect the contents (`id()`, `amount()`), but nobody can alter them without destroying the pack.
- A **Sealed Class Hierarchy** is like a specialized bank vault that only accepts three specific authorized courier agencies (FedEx, UPS, DHL). An unauthorized local truck (`class RogueCourier`) is physically blocked at the gate by the guard (**the compiler**).

```
       ALGEBRAIC DATA MODELING IN MODERN JAVA
       
       PRODUCT TYPE (Record)                 SUM TYPE (Sealed Interface)
       "An Order HAS id AND amount"          "A Payment IS CreditCard OR Cash"

       record Order(String id, double amt)   sealed interface Payment
                                                permits CreditCard, Cash {}
       +-------------------------------+     +-------------------------------+
       | Order                         |     | Payment (Sealed)              |
       | - id: "ORD-1"                 |     |   ├── CreditCard (Record)     |
       | - amt: 99.50                  |     |   └── Cash (Final Class)      |
       +-------------------------------+     +-------------------------------+
```

### The Plain-Language Idea
Historically, Java required developers to write dozens of lines of repetitive boilerplate code (getters, constructors, `equals`, `hashCode`, `toString`) to create simple data-holding objects. Libraries like Lombok solved this with bytecode hacks, but introduced IDE plugin dependencies and fragile build tools.

Java 16+ introduces **Records** as first-class citizens: one line of code defines an immutable, transparent data container. Combined with **Sealed Classes** (Java 17) and **Pattern Matching** (Java 21), Java now provides the expressive, type-safe data modeling capabilities found in modern languages like Scala, Rust, and Kotlin.

### The Precise Definition
- **Record (JLS §8.10)**: An implicitly `final` class extending `java.lang.Record`. Its representation is fixed by its component list. All instance fields are private and final. It cannot declare instance fields outside its header.
- **Sealed Class (JLS §8.1.6)**: A class declared with the `sealed` modifier accompanied by a `permits` clause specifying all allowed direct subclasses. Permitted subclasses must be in the same module (or same package if in an unnamed module) and must explicitly be declared `final`, `sealed`, or `non-sealed`.

### Under-the-Hood Internals

#### 1. What the Compiler Emits for a Record
When you declare:
```java
public record Point(int x, int y) {}
```
The Java compiler synthesizes:
1. `public final class Point extends java.lang.Record`: Cannot be subclassed.
2. `private final int x; private final int y;`: Immutable fields.
3. Component accessors: `public int x()` and `public int y()` (Notice: **no `get` prefix!**).
4. Canonical constructor: `public Point(int x, int y) { this.x = x; this.y = y; }`.
5. `equals()` and `hashCode()` based on all components using `invokedynamic` with `ObjectMethods.bootstrap`.
6. `toString()` returning `"Point[x=10, y=20]"`.
7. Reflection metadata: `Class.isRecord()` returns `true`, and `Class.getRecordComponents()` provides access to the record descriptors.

#### 2. Compact Constructors
A compact constructor allows validating and normalizing arguments *before* field assignment:
```java
public record User(String username, String email) {
    public User { // Note: No parameter list (username, email)!
        Objects.requireNonNull(username, "username cannot be null");
        username = username.trim(); // Modifies parameter before implicit assignment
        email = email.toLowerCase().trim();
        // Compiler automatically inserts: this.username = username; this.email = email;
    }
}
```

#### 3. Sealed Subtype Modifiers: `final`, `sealed`, `non-sealed`
Every direct subclass of a sealed class must choose one of three modifiers:
- `final`: Prevents any further extension down this branch (e.g. `final class Circle extends Shape`).
- `sealed`: Extends the sealed hierarchy, declaring its own restricted set of permitted sub-subclasses.
- `non-sealed`: Opens this branch of the hierarchy to open-ended extension by any outside class (reverts to standard Java inheritance).

#### 4. Pattern Matching and Exhaustive Switch
In Java 21 (JEP 440 & JEP 441), records and sealed classes integrate with switch:
```java
sealed interface Shape permits Circle, Rectangle {}
record Circle(double radius) implements Shape {}
record Rectangle(double width, double height) implements Shape {}

double computeArea(Shape s) {
    return switch (s) {
        case Circle(double r) -> Math.PI * r * r; // Record deconstruction pattern!
        case Rectangle(double w, double h) when w == h -> w * w; // Guard clause!
        case Rectangle(double w, double h) -> w * h;
        // NO DEFAULT NEEDED! The compiler verifies all permitted types are covered!
    };
}
```
If a developer adds `record Triangle(...) implements Shape` to the sealed interface later, the compiler immediately halts with an error on this switch expression: `the switch expression does not cover all possible input values`.

#### 5. Under the Hood: Nested Record Deconstruction Flow & Escape Analysis
When you unpack a nested record pattern in Java 21:
```mermaid
flowchart TD
    Input["Incoming Object: shape"] --> CheckType{"Is shape instance of Circle?"}
    CheckType -- Yes --> ExtractCenter["Extract center: shape.center()"]
    ExtractCenter --> CheckPoint{"Is center instance of Point?"}
    CheckPoint -- Yes --> ExtractCoords["Extract x: center.x(), y: center.y()"]
    ExtractCoords --> ExtractRadius["Extract radius: shape.radius()"]
    ExtractRadius --> Guard{"Check guard: when radius > 0"}
    Guard -- True --> ExecuteCase["Bind (x, y, radius) and run case block"]
    Guard -- False --> NextCase["Evaluate next case"]
    CheckType -- No --> NextCase
    CheckPoint -- No --> NextCase
```
At the machine code level, the C2 JIT compiler applies **Escape Analysis**. Because the intermediate `Point` reference does not escape the lexical block, the JIT completely eliminates heap allocation for `Point`, mapping `x` and `y` directly to CPU registers via **Scalar Replacement**.

#### 6. Dynamic Bootstrap for Object Methods (`ObjectMethods.bootstrap`)
Traditional classes emit explicit bytecode instructions for field comparisons inside `equals()`, `hashCode()`, and `toString()`. For records, `javac` emits a single `invokedynamic` instruction targeting:
```text
java.lang.runtime.ObjectMethods.bootstrap(
    MethodHandles.Lookup lookup,
    String methodName,
    TypeDescriptor type,
    Class<?> recordClass,
    String names,
    MethodHandle... getters
)
```
1. **First Invocation**: The JVM executes the bootstrap method, which inspects the component getters and dynamically links an optimized call site using `MethodHandle` combinators.
2. **Subsequent Invocations**: Directly executes the compiled machine code, yielding zero dynamic lookup overhead.
3. **Array Component Gotcha**: `ObjectMethods.bootstrap` uses `Objects.equals()` on each component. For an array component (`byte[] data`), `Objects.equals()` compares reference identity (`==`), **not** array element contents! If array content equality is required, you must override `equals()` and `hashCode()` using `Arrays.equals()`.

#### 7. Pattern Dominance and Unreachable Pattern Compiler Rules
In pattern matching switch expressions, case ordering is strictly verified for **dominance**:
- A pattern $P$ dominates a pattern $Q$ if every value matched by $Q$ is also matched by $P$.
- The compiler issues a compile-time error if a dominated pattern appears after its dominating pattern.

```java
// COMPILE ERROR: Dominance violation!
switch (obj) {
    case CharSequence cs -> ...   // Dominates String!
    case String s -> ...          // Error: This pattern is dominated by a previous pattern!
}

// COMPILE ERROR: Guard dominance violation!
switch (obj) {
    case String s -> ...                  // Unguarded String pattern dominates guarded!
    case String s when s.length() > 5 -> ... // Error: This pattern is dominated!
}
```
**Rule**: Always order patterns from **most specific (guarded/deconstructed) to most general**.

#### 8. Architectural Comparison: Java Records vs. POJOs vs. Lombok

| Feature / Dimension | Modern Java `record` | Legacy POJO / JavaBean | Lombok `@Value` / `@Data` |
|:---|:---|:---|:---|
| **Primary Intent** | Transparent, immutable data carrier | Encapsulated mutable state + behavior | Synthesized boilerplate elimination |
| **Immutability** | Shallow immutable by specification | Typically mutable (getters/setters) | Immutable (`@Value`) or mutable (`@Data`) |
| **Accessor Naming** | `component()` (no `get` prefix) | `getComponent()` / `isComponent()` | `getComponent()` / `isComponent()` |
| **Inheritance** | Strictly `final`, extends `Record` | Open class hierarchy | Open class hierarchy |
| **Serialization Safety** | Mandatory canonical constructor call | Bypasses constructor via reflection | Bypasses constructor via reflection |
| **Pattern Matching** | Native deconstruction (`Point(int x, int y)`) | None (requires manual accessors) | None (compiler plugin dependent) |
| **Tooling Dependency** | Native JVM & JLS specification | None | Annotation processor & IDE plugin |
| **Best Used For** | DTOs, API payloads, Domain Values, Events | JPA entities, Stateful domain services | Legacy codebases migrating to Java 17+ |

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/records-and-sealed/RecordsAndSealedDemo.java`

```java
package com.interview.mastery.records;

public class RecordsAndSealedDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Modern Java Records with Compact Constructors ===");
        Order order = new Order("ORD-98712", 250.75, "alice@example.com");
        System.out.println("Order record toString: " + order);
        System.out.println("Accessing component order.orderId(): " + order.orderId());

        try {
            new Order("", -10.0, "invalid-email");
        } catch (IllegalArgumentException ex) {
            System.out.println("Compact constructor caught invalid arguments: " + ex.getMessage());
        }

        System.out.println("\n=== 2. Sealed Classes & Exhaustive Pattern Matching ===");
        PaymentMethod credit = new CreditCard("4111-2222-3333-4444", "12/28");
        PaymentMethod crypto = new CryptoWallet("0x71C...aB9", "Ethereum");
        PaymentMethod cash = new CashPayment();

        processPayment(credit, 100.0);
        processPayment(crypto, 50.0);
        processPayment(cash, 20.0);
    }

    private static void processPayment(PaymentMethod payment, double amount) {
        String result = switch (payment) {
            case CreditCard(String cardNumber, String expiry) when amount > 5000 ->
                "High-value Credit Card transaction: Requiring 2FA authorization for card ending in " 
                + cardNumber.substring(cardNumber.length() - 4);

            case CreditCard(String cardNumber, String expiry) ->
                "Processing standard Credit Card payment of $" + amount + " for card " + cardNumber;

            case CryptoWallet(String address, String network) ->
                "Broadcasting $" + amount + " transaction to " + network + " blockchain network (" + address + ")";

            case CashPayment c ->
                "Processing physical cash counter payment of $" + amount;
        };
        System.out.println("Payment Result: " + result);
    }
}

record Order(String orderId, double totalAmount, String customerEmail) {
    public Order {
        if (orderId == null || orderId.isBlank()) {
            throw new IllegalArgumentException("orderId cannot be blank");
        }
        if (totalAmount <= 0) {
            throw new IllegalArgumentException("totalAmount must be greater than 0");
        }
        orderId = orderId.trim();
        customerEmail = customerEmail.toLowerCase().trim();
    }
}

sealed interface PaymentMethod permits CreditCard, CryptoWallet, CashPayment {}

record CreditCard(String cardNumber, String expiry) implements PaymentMethod {}

record CryptoWallet(String walletAddress, String blockchain) implements PaymentMethod {}

final class CashPayment implements PaymentMethod {}
```

### Verified Real Output:
```text
=== 1. Modern Java Records with Compact Constructors ===
Order record toString: Order[orderId=ORD-98712, totalAmount=250.75, customerEmail=alice@example.com]
Accessing component order.orderId(): ORD-98712
Compact constructor caught invalid arguments: orderId cannot be blank

=== 2. Sealed Classes & Exhaustive Pattern Matching ===
Payment Result: Processing standard Credit Card payment of $100.0 for card 4111-2222-3333-4444
Payment Result: Broadcasting $50.0 transaction to Ethereum blockchain network (0x71C...aB9)
Payment Result: Processing physical cash counter payment of $20.0
```

---

## 7. Gotchas and Traps

1. **Records with Mutable Components Are NOT Fully Immutable**:
   If a record component is a mutable object (e.g. `record User(String name, List<String> roles)`), the record reference itself cannot change, but an external caller can mutate the list contents (`user.roles().add("HACKER")`)! Always defensively copy mutable collections inside the compact constructor (`roles = List.copyOf(roles);`).
2. **Records Cannot Declare Instance Fields**:
   Declaring `private int age;` inside a record body results in a compilation error: `record components cannot declare instance fields`. All instance state must be declared in the record header.
3. **Sealed Class Subclass Location Rules**:
   If a sealed class and its permitted subclasses reside in a named JPMS module, they must be in the same module. If in an unnamed module, they must be in the exact same package!
4. **Deconstruction Pattern Only Works on Records**:
   You can write `case CreditCard(String num, String exp)` because `CreditCard` is a record. Writing `case CashPayment()` on a regular class causes a compilation error; regular classes require type patterns: `case CashPayment cp`.

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 14–15** | Records (Preview JEP 359/384) | Introduced records syntax and compact constructors for preview evaluation. |
| **Java 16** | Records Finalized (JEP 395) | Full production readiness for records; pattern matching for `instanceof` finalized. |
| **Java 17 (LTS)** | Sealed Classes Finalized (JEP 409) | Restricts class and interface inheritance to explicitly permitted subtypes. |
| **Java 21 (LTS)** | Pattern Matching for switch (JEP 441) | Enables switching on types with guard clauses (`when`) and exhaustiveness checking. |
| **Java 21 (LTS)** | Record Patterns (JEP 440) | Direct deconstruction of record components in `instanceof` and `switch`. |
| **Java 22–25** | Unnamed Variables & Patterns (JEP 456) | Allows omitting unused record components: `case Point(int x, _)`. |

---

## 9. Production Reality

- **Lombok Elimination**: In enterprise microservices, upgrading to Java 17/21 allows eliminating 80% of Lombok annotations (`@Data`, `@Value`, `@AllArgsConstructor`, `@Getter`). Native records eliminate Lombok compiler plugin conflicts, improve build times, and integrate seamlessly with modern JSON parsers (Jackson 2.12+ supports records out of the box).
- **Domain Modeling with Zero Invalid States**: Combining sealed interfaces with records ensures that invalid domain states are unrepresentable at compile time:
  ```java
  sealed interface Result<T> permits Success, Failure {}
  record Success<T>(T data) implements Result<T> {}
  record Failure<T>(String error, int code) implements Result<T> {}
  ```
  Callers are forced by the compiler to handle both `Success` and `Failure` in switch expressions, eliminating unexpected runtime crashes.

---

## 10. Trade-Offs and Decision Guide

| Requirement | Recommended Approach | Do NOT Use | Reason |
|---|---|---|---|
| **Immutable DTO / Value Object** | `record` | Traditional JavaBean / POJO | Native language support, zero boilerplate, auto-generated `equals`/`hashCode`. |
| **Restricted Hierarchy (ADTs)** | `sealed interface` + `record` | Open abstract class hierarchy | Enables compile-time exhaustiveness checking in switch expressions. |
| **Stateful Entity with Identity (JPA)** | Standard `class` | `record` | JPA / Hibernate requires no-arg constructors, proxying, and mutable identity fields. |
| **Branching Logic on Domain Types** | Pattern matching `switch` with `when` | Chained `if (x instanceof Y)` | Cleaner, faster, and compiler-enforced against missing branches. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What is a Record in Java and when was it finalized?
- **60-Second Answer**: Finalized in Java 16 (JEP 395), a record is a special kind of class designed to act as an immutable, transparent carrier for data. With a single line of code, the compiler generates a final class extending `java.lang.Record`, private final fields, component accessor methods, a canonical constructor, and implementations of `equals()`, `hashCode()`, and `toString()`.
- **Follow-up**: What is the naming convention for record accessor methods?
  - *Answer*: Record accessors do NOT use the `get` prefix. For a component `id`, the accessor is simply `id()`.

#### Q2: What is a Sealed Class and when was it finalized?
- **60-Second Answer**: Finalized in Java 17 (JEP 409), a sealed class or interface allows the developer to restrict which other classes or interfaces are permitted to extend or implement it using the `permits` keyword. It provides controlled extensibility and enables the compiler to verify exhaustive coverage in pattern matching.
- **Follow-up**: What three modifiers can a subclass of a sealed class declare?
  - *Answer*: `final`, `sealed`, or `non-sealed`.

#### Q3: What is a Compact Constructor in a record?
- **60-Second Answer**: A compact constructor is a constructor in a record that has no parameter list declared. It is used exclusively to validate and normalize arguments. Within the compact constructor body, you can modify parameter values; at the end of the constructor, the compiler automatically inserts the assignments from parameters to the record's final fields.
- **Follow-up**: Can you explicitly write `this.field = field;` inside a compact constructor?
  - *Answer*: No. Explicit field assignment inside a compact constructor causes a compilation error.

#### Q4: Can a record extend another class?
- **60-Second Answer**: No. A record cannot declare an `extends` clause because all records implicitly extend `java.lang.Record`. Because Java does not support multiple class inheritance, extending any other class is forbidden.
- **Follow-up**: Can a record implement interfaces?
  - *Answer*: Yes. A record can implement any number of interfaces.

#### Q5: What does the `non-sealed` keyword mean?
- **60-Second Answer**: The `non-sealed` modifier is applied to a subclass of a sealed class to explicitly open that branch of the hierarchy to unrestricted subclassing by any outside class, reverting back to traditional open inheritance for that branch.
- **Follow-up**: Can a record be declared `non-sealed`?
  - *Answer*: No. All records are implicitly `final` and can never be extended.

---

### Intermediate Tier (Questions 6–10)
#### Q6: What is an Algebraic Data Type (ADT) and how is it implemented in modern Java?
- **60-Second Answer**: An Algebraic Data Type is a type formed by combining other types. It consists of **Product Types** (types that hold multiple fields simultaneously: "A AND B") and **Sum Types** (types that hold one of several fixed choices: "A OR B"). In modern Java, Product Types are implemented using **Records**, and Sum Types are implemented using **Sealed Interfaces**.
- **Follow-up**: Why is this combination so powerful for domain modeling?
  - *Answer*: It allows modeling business concepts with mathematical precision, ensuring impossible domain states cannot exist and switch expressions are guaranteed exhaustive.

#### Q7: How does pattern matching for `instanceof` (Java 16) improve legacy code?
- **60-Second Answer**: Prior to Java 16, testing and using an object type required a two-step process: `if (obj instanceof String) { String s = (String) obj; ... }`. Pattern matching combines type testing and extraction into one step: `if (obj instanceof String s) { ... }`. The compiler automatically scopes the pattern variable `s` and performs the cast safely.
- **Follow-up**: What is the scope of the pattern variable `s`?
  - *Answer*: It is scoped to the true branch of the `if` statement (flow scoping), meaning it can be used inside `if (obj instanceof String s && s.length() > 5)`.

#### Q8: How does the compiler enforce exhaustiveness in `switch` expressions with sealed hierarchies?
- **60-Second Answer**: In Java 21+, when a `switch` expression evaluates an instance of a sealed class or interface, the compiler inspects the hierarchy's `permits` clause. If the switch cases cover every permitted subtype (and handle `null` if required), the compiler knows that no other subclass can ever exist at runtime. Therefore, it permits omitting the `default` branch entirely.
- **Follow-up**: What happens if a permitted subclass is added in a future release?
  - *Answer*: Any switch expression lacking a case for the new subclass fails compilation immediately, catching missing logic at compile time.

#### Q9: What are Record Patterns (JEP 440) and how do they work in Java 21?
- **60-Second Answer**: Record patterns allow deconstructing a record instance into its individual components directly within pattern matching. Instead of matching a record and calling its accessors (`case Point p -> p.x() + p.y()`), you can deconstruct it inline: `case Point(int x, int y) -> x + y`. Record patterns can also be nested recursively to deconstruct complex, nested data structures.
- **Follow-up**: Can you use record patterns with `instanceof`?
  - *Answer*: Yes: `if (obj instanceof Point(int x, int y)) { ... }`.

#### Q10: Why are records generally not suitable as JPA / Hibernate entity classes?
- **60-Second Answer**: JPA / Hibernate entities require: (1) a no-argument constructor for instantiation, (2) non-final classes and methods to allow bytecode proxy generation (for lazy loading), (3) mutable fields to support dirty checking and relationship management, and (4) identity separate from state. Records violate all these requirements: they are final, have no no-arg constructor, have immutable fields, and define equality strictly based on state.
- **Follow-up**: Where SHOULD records be used in database architectures?
  - *Answer*: For query projections, read-only DTOs, API payloads, and cache representations.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: Walk through how `ObjectMethods.bootstrap` generates `equals()` and `hashCode()` for records.
- **60-Second Answer**: Unlike traditional classes where `javac` generates bytecode instructions for `equals()` and `hashCode()`, records use `invokedynamic` with `java.lang.runtime.ObjectMethods.bootstrap`. At runtime, the bootstrap method inspects the record's component descriptors and dynamically generates optimal method handles that compare components in order. This reduces class file size and allows the JVM to apply hardware-optimized memory comparisons.
- **Follow-up**: How does record `equals()` handle array components?
  - *Answer*: It uses `Objects.equals()`, which checks reference identity (`==`) on arrays! If a record contains an array, its `equals()` does NOT do deep content equality unless overridden manually.

#### Q12: How do Guard Clauses (`when`) work in Java 21 switch expressions?
- **60-Second Answer**: A guard clause appends a boolean expression to a case pattern using the `when` keyword (e.g. `case String s when s.length() > 10 ->`). The case matches only if both the pattern matches AND the guard evaluates to true. If the guard evaluates to false, the switch statement falls through to test subsequent cases.
- **Follow-up**: Does a guarded case satisfy compiler exhaustiveness?
  - *Answer*: No. Because a guard condition is a dynamic runtime check, the compiler cannot guarantee it will evaluate to true. An unguarded fallback case or `default` is required.

#### Q13: Can a Record define a Custom Canonical Constructor?
- **60-Second Answer**: Yes. A record can declare a full canonical constructor with the exact parameter list as the header. However, if you write a custom canonical constructor, you cannot also have a compact constructor, and you must explicitly assign all fields (`this.x = x;`). It must have the same or more permissive access modifier as the record class itself.
- **Follow-up**: What is the preferred approach for validation in records?
  - *Answer*: The compact constructor is strongly preferred because it eliminates boilerplate field assignments and reduces errors.

#### Q14: How does Serialization of Records differ from standard Java classes, and why is it more secure?
- **60-Second Answer**: Standard serialization bypasses constructors, writing raw byte values directly into uninitialized heap memory, which is a major source of security vulnerabilities. Records completely redesign serialization: deserializing a record ALWAYS invokes its canonical constructor! The deserializer extracts the component values from the stream and passes them to the constructor, ensuring that all validation and normalization rules in the constructor are strictly enforced.
- **Follow-up**: Can you customize record serialization using `readObject` or `writeObject`?
  - *Answer*: No. The JVM ignores `readObject` and `writeObject` in records; only `writeReplace` is supported.

#### Q15: How do Unnamed Variables and Patterns (JEP 456 in Java 22+) simplify record deconstruction?
- **60-Second Answer**: In Java 22+, the underscore (`_`) represents an unnamed variable or pattern. When deconstructing a record where only certain components are needed, you can discard unneeded components using `_`:
  ```java
  if (obj instanceof Order(String id, _, _)) {
      System.out.println("Processing order: " + id);
  }
  ```
  This enhances readability and avoids compiler warnings about unused local variables.
- **Follow-up**: Can `_` also be used in exception catch blocks?
  - *Answer*: Yes, `catch (NumberFormatException _)` discards the unused exception object.

#### Q16: How does the JVM implement pattern matching for switch under the hood using `SwitchBootstraps`, and why does it outperform an `if-else` cascade?
- **60-Second Answer**: In Java 21+, `switch` statements and expressions over reference types compile into an `invokedynamic` call targeting `java.lang.runtime.SwitchBootstraps.typeSwitch()`. The bootstrap method inspects the pattern types and creates an optimized call site that tests the target object against a table of type tags. Once linked, HotSpot can perform constant-time type tagging and dispatch using jump tables or polymorphic inline caching rather than evaluating sequential `instanceof` tests down an $O(N)$ linear `if-else` cascade.
- **Follow-up**: How does `switch` handle `null` targets when pattern matching is enabled?
  - *Answer*: If an explicit `case null` or `case null, default` branch exists, execution transfers to that branch. If no null case is present, the switch expression throws a `NullPointerException` before evaluating any type patterns.

#### Q17: Why does the Java serialization specification completely disallow `readObject()`, `readObjectNoData()`, and `writeObject()` for records?
- **60-Second Answer**: Traditional Java serialization bypassed class constructors, enabling malicious streams to inject corrupted, invalid, or forged private states directly into heap memory—the root cause of many remote code execution (RCE) gadget chains. For records, the JVM specification strictly dictates that deserialization cannot bypass the canonical constructor. The stream is deserialized into an array of component values, and the canonical constructor is invoked directly (`Constructor.newInstance()`). Allowing `readObject` would violate the semantic transparency of records and re-open constructor-bypass vulnerabilities.
- **Follow-up**: What serialization customization IS permitted on records?
  - *Answer*: Only `writeReplace()` (to substitute the record with a proxy before serialization) and `readResolve()` (to return a canonical singleton instance).

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
record Person(String name, int age) {
    public Person {
        if (age < 0) {
            throw new IllegalArgumentException("Age cannot be negative");
        }
        this.name = name; // Bug here!
    }
}
```
Will this compile?
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error!
**Explanation:** In a compact constructor, explicit field assignment (`this.name = name;`) is strictly forbidden. The compiler automatically inserts field assignments at the end of the constructor block. You should simply write: `name = name.trim();` or do the validation check.
</details>

---

### Exercise 2:
```java
sealed interface Vehicle permits Car, Truck {}
final class Car implements Vehicle {}
class Motorcycle implements Vehicle {}
```
Will this compile?
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error!
**Explanation:** Two errors:
1. `Motorcycle` is not listed in `Vehicle`'s `permits` clause.
2. Even if listed, `Motorcycle` does not declare one of the mandatory sealed subtype modifiers (`final`, `sealed`, or `non-sealed`).
</details>

---

### Exercise 3:
```java
record Point(int x, int y) {}

public class Test {
    public static void main(String[] args) {
        Object obj = new Point(10, 20);
        if (obj instanceof Point(int a, int b)) {
            System.out.println(a + b);
        }
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
30
```
**Explanation:** This demonstrates Java 21 Record Patterns. `obj` is verified to be an instance of `Point`, deconstructed into its components `a` and `b`, and their sum (`10 + 20 = 30`) is printed.
</details>

---

### Exercise 4:
```java
public class DominancePuzzle {
    public static void process(Object obj) {
        switch (obj) {
            case String s -> System.out.println("String: " + s);
            case String s when s.length() > 5 -> System.out.println("Long string: " + s);
            default -> System.out.println("Other: " + obj);
        }
    }

    public static void main(String[] args) {
        process("HelloWorld");
    }
}
```
Will this compile? If not, why?
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error!
**Compiler Message:** `this pattern is dominated by a previous pattern`
**Explanation:**
In Java pattern matching for `switch` (JLS §14.11.1), pattern dominance is strictly checked at compile time.
1. The first pattern `case String s` is unguarded; it matches all non-null `String` instances unconditionally.
2. The second pattern `case String s when s.length() > 5` matches a subset of strings.
3. Because every string that matches the second pattern would already be swallowed by the first pattern, the second pattern is dead, unreachable code.
**Fix:** Always declare more specific, guarded (`when`), or deconstructed patterns *before* more general fallback patterns:
```java
switch (obj) {
    case String s when s.length() > 5 -> System.out.println("Long string: " + s);
    case String s -> System.out.println("String: " + s);
    default -> System.out.println("Other: " + obj);
}
```
</details>

---

### Exercise 5:
```java
public class RecordArrayContractQuiz {
    public record TokenPayload(String sub, byte[] signature) {}

    public static void main(String[] args) {
        byte[] sig1 = new byte[]{ 0x1, 0x2, 0x3 };
        byte[] sig2 = new byte[]{ 0x1, 0x2, 0x3 };

        TokenPayload t1 = new TokenPayload("user-1", sig1);
        TokenPayload t2 = new TokenPayload("user-1", sig2);

        System.out.println("t1.equals(t2): " + t1.equals(t2));

        sig1[0] = 0x7F;
        System.out.println("sig1 modified: " + (t1.signature()[0] == 0x7F));
    }
}
```
Predict the exact output and diagnose the two architectural traps.
<details>
<summary>Solution</summary>

**Output:**
```text
t1.equals(t2): false
sig1 modified: true
```
**Explanation:**
This exposes two critical record gotchas:
1. **Array Reference Equality in `ObjectMethods.bootstrap`**: When a record has an array component, the compiler-generated `equals()` uses `Objects.equals()`, which evaluates `sig1 == sig2` (reference equality), NOT `Arrays.equals()`. Because `sig1` and `sig2` are distinct heap arrays, `t1.equals(t2)` prints `false` despite identical content! *(Fix: override `equals` and `hashCode` with `Arrays.equals` and `Arrays.hashCode`)*.
2. **Shallow Immutability Leak**: The record header `byte[] signature` makes the reference `final`, but the byte array itself remains mutable. Mutating `sig1[0]` mutates the internal payload of `t1`! *(Fix: use a compact constructor with `Arrays.copyOf(signature, signature.length)` and clone the array in the accessor)*.
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"Records are just a shortcut for Lombok's `@Data`."*
  - **Correction**: Completely wrong. `@Data` generates a mutable class with setters. Records are fundamentally **immutable**, mathematically transparent data carriers whose component accessors do not use the `get` prefix and whose serialization semantics are enforced by the JVM.
- **Candidate Claim**: *"Declaring a record with a List component makes the entire object deeply immutable."*
  - **Correction**: False. A record makes its reference fields `final`, but the underlying objects they point to can still be mutable. You must defensively copy mutable collections in the compact constructor.
- **Candidate Claim**: *"A sealed class can permit classes from any package in the project."*
  - **Correction**: No. Permitted subclasses must reside in the exact same named module, or in the exact same package if running on the classpath.

---

## 14. Revision Box

1. Records (Java 16) are immutable transparent data carriers extending `java.lang.Record`.
2. Record accessors do NOT use `get` (`order.id()`, not `order.getId()`).
3. Compact constructors validate and normalize without repeating parameters or manual `this.x = x` assignments.
4. Records cannot extend classes, cannot declare instance fields outside their header, and are implicitly `final`.
5. Sealed classes (Java 17) restrict inheritance to permitted subtypes (`final`, `sealed`, or `non-sealed`).
6. Algebraic Data Types (ADTs) combine Product Types (Records) and Sum Types (Sealed Interfaces).
7. Pattern matching for `switch` (Java 21) supports record deconstruction and guard clauses (`when`).
8. Exhaustive switches on sealed types do not require a `default` case.

### 10-Item Rapid Recall Checklist
1. **Mathematical Definition**: Records are product types (transparent carriers of data); sealed types are sum types (closed unions of variants). Together they form Algebraic Data Types (ADTs).
2. **Compiler Generation**: Emits `private final` fields, component accessors (`x()`, not `getX()`), canonical constructor, `equals()`, `hashCode()`, and `toString()`.
3. **Compact Constructor**: Has no parameter list (`public Point { ... }`). Performs input validation and parameter reassignment *before* implicit field assignment.
4. **Serialization Armor**: Record deserialization is mandated by the JVM to call the canonical constructor, closing the constructor-bypass security loophole.
5. **Shallow Immutability**: Record component references are immutable (`final`), but referenced objects (e.g. `List`, arrays) remain mutable unless defensively copied with `List.copyOf` or `Arrays.copyOf`.
6. **Array Component Equality**: `ObjectMethods.bootstrap` uses `Objects.equals()`, evaluating reference identity (`==`) for array components. Custom `equals()` with `Arrays.equals()` is mandatory if array content equality is desired.
7. **Sealed Class Constraints**: Every direct subclass must explicitly declare `final`, `sealed`, or `non-sealed` and reside in the same module/package.
8. **Pattern Matching Deconstruction**: Java 21 allows deconstructing nested records directly: `case Circle(Point(int x, int y), double r)`.
9. **Pattern Dominance**: Unconditional or broader type patterns dominate and must never precede narrower or guarded (`when`) patterns.
10. **Escape Analysis & Scalar Replacement**: JIT compiler unrolls intermediate records deconstructed in pattern matching into CPU registers, resulting in zero heap allocation overhead.

---

## 15. Sources
- **JEP 395**: Records (Java 16).
- **JEP 409**: Sealed Classes (Java 17).
- **JEP 440**: Record Patterns (Java 21).
- **JEP 441**: Pattern Matching for switch (Java 21).
- **JLS Chapter 8 (§8.10)**: Record Classes.
