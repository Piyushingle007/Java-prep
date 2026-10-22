# 21. Object Class Contract, Copying, and Immutability

## 1. Title and Metadata
- **Topic**: java.lang.Object Contracts, Equivalence Relations, Hash Distribution, Copying, and Immutability
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 80–95 minutes
- **Java Versions Covered**: Java 8, 11, 17, 21 (LTS), and 25

---

## 2. Why Interviewers Ask This

`java.lang.Object` sits at the root of the entire Java class hierarchy. Every single class you ever write inherits its methods.

Senior interviewers (8+ years experience) evaluate:
- **The Equivalence Relation Contract**: Can you state and defend all 5 mathematical properties of `equals()` (Reflexive, Symmetric, Transitive, Consistent, Non-null)?
- **The Inheritance vs Equivalence Impossibility Proof**: Why Joshua Bloch proved that *there is no way to extend an instantiable class and add a value component while preserving the equals contract*.
- **The `hashCode()` Violation Disaster**: Exactly what happens inside a `HashMap` when `equals()` is overridden but `hashCode()` is forgotten.
- **Copy Constructors vs `clone()`**: Why the `Cloneable` interface is considered a broken design and why copy constructors or static factory methods are universally preferred.
- **The 5 Rules of Immutable Objects**: How to guarantee deep immutability and thread safety under the Java Memory Model.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md) (Identity hash code in Mark Word).
  - [14-oop-pillars-and-class-relationships.md](14-oop-pillars-and-class-relationships.md) (Encapsulation and defensive copying).
- **Related Topics**:
  - [19-records-sealed-classes-and-pattern-matching.md](19-records-sealed-classes-and-pattern-matching.md) (Compiler-generated equals and hashCode).
  - [30-hashmap-internals.md](../03-collections/30-hashmap-internals.md) (Bucket indexing and hash collision resolution).
  - [43-java-memory-model-volatile-and-happens-before.md](../05-concurrency/43-java-memory-model-volatile-and-happens-before.md) (Final field freeze semantics).

---

## 4. Key Terms in Simple Words

- **Equivalence Relation**: A mathematical relation that partitions elements into disjoint equivalence classes (must be reflexive, symmetric, and transitive).
- **Identity Equality (`==`)**: Compares whether two object references point to the exact same physical memory address on the heap.
- **Logical Equality (`equals`)**: Compares whether two distinct objects hold equivalent data values.
- **Hash Code**: An integer value calculated from an object's contents used to distribute objects across hash table buckets.
- **Identity Hash Code**: The original hash code derived by the JVM (stored in the Mark Word), accessible via `System.identityHashCode(obj)`.
- **Shallow Copy**: Creating a new object whose fields copy the primitive values and reference pointers of the original without duplicating referenced objects.
- **Deep Copy**: Creating a new object and recursively cloning every mutable object referenced within it.
- **TOCTOU (Time-Of-Check to Time-Of-Use)**: A race condition where mutable state is altered by another thread between input validation and internal assignment; mitigated by copying first and validating the copy.
- **Final Field Freeze (JLS §17.5)**: A Java Memory Model barrier executed at constructor completion ensuring all writes to `final` fields are committed to memory before the reference becomes visible to other threads.
- **Unmodifiable View vs. Immutable Copy**: An unmodifiable wrapper (`Collections.unmodifiableList`) reflects subsequent mutations of its underlying backing collection, whereas an immutable copy (`List.copyOf`) is completely detached and immune to external changes.
- **Value-Based Class (JEP 390)**: An immutable class (such as `Optional` or `LocalDate`) where identity is non-essential, synchronization is forbidden, and instances are compared purely by value.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Imagine government identity cards:
- **Identity (`==`)**: You holding your physical biometric passport. There is only one you in the universe. If two people point at you, they are looking at the exact same physical human.
- **Logical Equality (`equals`)**: Two photocopies of the exact same passport. They are distinct pieces of paper, but the text, passport number, and photograph printed on them match completely.
- **The Hash Code**: The filing cabinet drawer label in the passport office.
  - If two passports have the same passport number (`equals == true`), they **must** be assigned to the exact same filing cabinet drawer (`same hashCode`).
  - If they are assigned to different drawers, an officer opening Drawer B will never find the passport that was filed in Drawer A (HashMap lookup failure).

```
       EQUALS & HASHCODE MATHEMATICAL CONTRACT
       
       If a.equals(b) == true
       THEN a.hashCode() MUST EQUAL b.hashCode()!

       Bucket 14 (Hash 414493378)          Bucket 82 (Hash 1984697014)
       +-----------------------+           +-----------------------+
       | Key1 ("ALICE") -> Data|           | (Empty Bucket)        |
       +-----------------------+           +-----------------------+
                                                      ^
                                                      |
                                           Looking for Key2 ("ALICE")
                                           searches Bucket 82!
                                           RESULT: null (Lost in Heap!)
```

### The Plain-Language Idea
When you store objects in a `HashMap` or `HashSet`, Java uses `hashCode()` to immediately identify which memory bucket holds your object. Once inside the bucket, it uses `equals()` to find the exact matching element. 

If you override `equals()` to compare field values, but forget to override `hashCode()`, the JVM assigns two logically identical objects to completely random buckets based on their physical memory addresses. You put an object into the map, search for it using an identical key, and the map reports that it does not exist!

### The Precise Definition
Under JLS §4.3.2 and the `java.lang.Object` specification:
1. **Reflexive**: For any non-null reference value `x`, `x.equals(x)` must return `true`.
2. **Symmetric**: For any non-null reference values `x` and `y`, `x.equals(y)` must return `true` if and only if `y.equals(x)` returns `true`.
3. **Transitive**: For any non-null reference values `x`, `y`, and `z`, if `x.equals(y)` returns `true` and `y.equals(z)` returns `true`, then `x.equals(z)` must return `true`.
4. **Consistent**: For any non-null reference values `x` and `y`, multiple invocations of `x.equals(y)` consistently return the same result, provided no information used in equals comparisons is modified.
5. **Non-nullity**: For any non-null reference value `x`, `x.equals(null)` must return `false` (must never throw `NullPointerException`).

### Under-the-Hood Internals

#### 1. The Inheritance vs Equals Impossibility Proof (Bloch Item 10)
Suppose you have a 2D `Point(int x, int y)` and you subclass it to add a color: `ColorPoint(int x, int y, Color color)`.
- If `ColorPoint.equals()` checks `instanceof ColorPoint`, then `myPoint.equals(myColorPoint)` returns `true`, but `myColorPoint.equals(myPoint)` returns `false` (violating **Symmetry**).
- If `ColorPoint.equals()` tries to be clever and ignores color when compared against a plain `Point`, then:
  - `p1 = new ColorPoint(1, 2, RED)`
  - `p2 = new Point(1, 2)`
  - `p3 = new ColorPoint(1, 2, BLUE)`
  - `p1.equals(p2)` is `true`. `p2.equals(p3)` is `true`. But `p1.equals(p3)` is **`false`** because RED does not equal BLUE! (violating **Transitivity**).
- If you use `getClass() != o.getClass()`, you preserve symmetry and transitivity, but you violate the **Liskov Substitution Principle**: a `ColorPoint` can no longer act as a `Point` in collections.
- **The Conclusion**: *There is no way to extend an instantiable class and add a value component while preserving the equals contract.* The only correct architectural solution is **Composition over Inheritance** (have `ColorPoint` hold a private `Point` field).

#### 2. The Multiplier 31 in `hashCode()`
Why does standard Java hash code generation use `31`?
```java
int result = 1;
result = 31 * result + fieldHashCode;
```
1. **It is an odd prime**: If you multiply by an even number, shifting left introduces zeros on the right, discarding binary information.
2. **Hardware Optimization**: The modern JVM and CPU optimize `31 * x` into a bit shift and subtraction: `(x << 5) - x`. This executes in a single CPU clock cycle without an expensive hardware multiplication instruction.

#### 3. The 5 Rules of True Immutability (Bloch Item 17)
1. **Don't provide mutator methods** (no setters).
2. **Ensure methods cannot be overridden** (mark the class `final`, or use private constructors with static factories).
3. **Make all fields `final`** (enforces thread-safe freeze actions under the JMM).
4. **Make all fields `private`** (prevents direct external tampering).
5. **Ensure exclusive access to mutable components** (defensively copy mutable collections or objects on entry and exit).

#### 4. Stack Memory Mechanics: Java is 100% Pass-by-Value
In Java, arguments are strictly passed by value. When passing an object reference, the JVM copies the **heap pointer bit-pattern** into the callee stack frame's local variable table:

```mermaid
flowchart TD
    subgraph Stack["JVM Thread Stack Memory"]
        subgraph CallerFrame["Caller Stack Frame"]
            p1["Local Variable 'person': Address = 0x7FA0"]
        end
        subgraph CalleeFrame["Callee Stack Frame (Person p)"]
            p2["Parameter 'p': Address = 0x7FA0 (Bitwise Copy)"]
        end
    end

    subgraph Heap["Java Heap Memory"]
        PersonObj["Person Object at 0x7FA0<br/>name: 'Alice'<br/>age: 30"]
        NewObj["New Person Object at 0x9BC1<br/>name: 'Charlie'<br/>age: 25"]
    end

    p1 -->|Points to| PersonObj
    p2 -->|1. Mutates p.setName('Bob')| PersonObj
    p2 -.->|2. Reassignment: p = new Person('Charlie')| NewObj
```
- **Mutation (`p.setName("Bob")`)**: The callee follows address `0x7FA0` to the shared heap object. Both caller and callee observe the modified state.
- **Reassignment (`p = new Person(...)`)**: The callee overwrites its own local copy of the pointer with `0x9BC1`. The caller's variable still points to `0x7FA0` and remains completely unaffected.

#### 5. The TOCTOU Attack Window & Defensive Copy Ordering
When an immutable class takes a mutable object (e.g. `java.util.Date` or an array), a naive implementation checks validity before copying:
```mermaid
sequenceDiagram
    autonumber
    participant Attacker as Malicious / Concurrent Thread
    participant Constructor as Immutable Constructor
    participant HeapState as Mutable Date Object

    Constructor->>HeapState: 1. Validate: check if start <= end (Passes!)
    Attacker->>HeapState: 2. TOCTOU RACE: Mutates start date to year 2099!
    Constructor->>HeapState: 3. Copy: clones now-corrupted start date!
    Note over Constructor: Immutable object created in CORRUPTED invalid state!
```
> [!IMPORTANT] The Golden Defensive Rule: Copy First, Validate Second!
> Always create the defensive copy *first*, and perform validation checks on your own private, unshared copy:
> ```java
> public Period(Date start, Date end) {
>     this.start = new Date(start.getTime()); // 1. Copy first!
>     this.end = new Date(end.getTime());
>     if (this.start.after(this.end)) {       // 2. Validate our own copy!
>         throw new IllegalArgumentException("Start after end");
>     }
> }
> ```
> This eliminates the Time-Of-Check to Time-Of-Use race condition because no external thread holds a reference to your freshly copied date!

#### 6. Final Field Freeze & JMM Memory Barriers (JLS §17.5)
Under the Java Memory Model, without `final`, modern out-of-order CPU architectures are permitted to reorder memory writes. A reading thread on another CPU core could see a non-null object reference before the constructor's field writes are flushed from CPU cache lines, observing uninitialized values (`0` or `null`).
The JMM guarantees **Final Field Freeze**:
```mermaid
sequenceDiagram
    autonumber
    participant Core1 as CPU Core 1 (Constructor)
    participant Barrier as StoreStore Memory Barrier
    participant Core2 as CPU Core 2 (Reader Thread)

    Core1->>Core1: Writes values to final fields (x = 10, y = 20)
    Core1->>Barrier: Constructor exit: Emits StoreStore / Release barrier
    Note over Barrier: All final field writes are globally ordered before reference publication
    Core1->>Core2: Publishes object reference pointer
    Core2->>Core2: Reads object reference -> Guaranteed to observe x=10, y=20!
```

#### 7. Copying Strategies Comparison

| Copying Approach | Mechanism | Safety / Constructor Guarantee | Handles `final` Fields? | Production Recommendation |
|:---|:---|:---|:---|:---|
| **`Object.clone()`** | Native JVM memory copy (`memmove`) | **Bypasses all constructors** | **No** (Cannot reassign final fields) | **Avoid completely** (Broken legacy interface) |
| **Copy Constructor** | Standard Java constructor (`User(User o)`) | Fully validates & normalizes | **Yes** (Standard final initialization) | **Highly Recommended** |
| **Static Factory** | `User.copyOf(User o)` | Validates; can return cached instances | **Yes** | **Highly Recommended** |
| **`List.copyOf(c)`** | Defensively copies elements to unmodifiable list | Guarantees deep detachment | **Yes** | **Best for Collections** |
| **Serialization Cloning** | Stream out to byte array, stream back in | Extreme performance penalty (30x–100x slower) | Yes | **Anti-pattern** (Security & latency hazard) |

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/object-contracts/ObjectContractsDemo.java`

```java
package com.interview.mastery.contracts;

import java.awt.Color;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;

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

        System.out.println("p.equals(cp): " + p.equals(cp)); // true
        System.out.println("cp.equals(p): " + cp.equals(p)); // false!
        System.out.println("Symmetry Violated! p.equals(cp) != cp.equals(p)");
    }

    private static void testTransitivityViolation() {
        TransitiveColorPoint p1 = new TransitiveColorPoint(1, 2, Color.RED);
        Point p2 = new Point(1, 2);
        TransitiveColorPoint p3 = new TransitiveColorPoint(1, 2, Color.BLUE);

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

        String retrieved = map.get(key2);
        System.out.println("map.get(key2) with identical logical key: " + retrieved);
        System.out.println("Verdict: Violating hashCode() contract breaks HashMap lookups completely!");
    }
}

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

class TransitiveColorPoint extends Point {
    private final Color color;

    public TransitiveColorPoint(int x, int y, Color color) {
        super(x, y);
        this.color = color;
    }

    @Override
    public boolean equals(Object o) {
        if (!(o instanceof Point)) return false;
        if (!(o instanceof TransitiveColorPoint)) return o.equals(this);
        return super.equals(o) && ((TransitiveColorPoint) o).color.equals(color);
    }
}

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
}
```

### Verified Real Output:
```text
=== 1. Point vs ColorPoint: The Symmetry Violation ===
p.equals(cp): true
cp.equals(p): false
Symmetry Violated! p.equals(cp) != cp.equals(p)

=== 2. Point vs ColorPoint: The Transitivity Violation ===
p1.equals(p2): true
p2.equals(p3): true
p1.equals(p3): false
Transitivity Violated! If a=b and b=c, then a must equal c!

=== 3. The hashCode() Contract: HashMap Lookup Failure ===
key1.equals(key2): true
key1.hashCode(): 414493378
key2.hashCode(): 1984697014
map.get(key2) with identical logical key: null
Verdict: Violating hashCode() contract breaks HashMap lookups completely!
```

---

## 7. Gotchas and Traps

1. **Overloading `equals()` instead of Overriding it**:
   Writing `public boolean equals(MyClass other)` declares an **overload**, not an override of `equals(Object)`. Standard collections accept `Object`; at runtime, `HashMap` invokes `equals(Object)`, completely ignoring your custom method! Always use `@Override`.
2. **Mutating Keys inside a HashMap**:
   If an object is used as a key in a `HashMap` and a field contributing to `hashCode()` is mutated, its hash code changes. The entry remains in the old bucket; future lookups with the mutated key will search the new bucket and return `null`, causing silent data loss. **HashMap keys must be immutable**.
3. **Relying on `URL.equals()`**:
   `java.net.URL.equals()` executes a **blocking DNS network lookup** to check if two IP addresses match! Calling `equals()` on URLs in a collection can freeze threads for seconds and fail if the internet connection is down. Use `java.net.URI` instead.

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 7** | `java.util.Objects.equals()` and `hash()` | Standardized null-safe comparison and multi-field hash code generation. |
| **Java 16** | Records (JEP 395) | Automates compiler-generation of mathematically sound `equals` and `hashCode`. |
| **Java 21 (LTS)** | Record Patterns | Deconstructs record components cleanly without manual getters during equality checks. |
| **Java 23+ (Valhalla)** | Value Objects & Identity-less Classes | Value objects define `==` purely on state, eliminating reference identity completely. |

---

## 9. Production Reality

- **Memory Leaks via Inconsistent HashCodes**: When entities in Hibernate are used in `HashSet`s before they receive a generated database ID, their ID is `null`. After calling `session.save()`, the ID is populated, mutating their `hashCode()`. The entity is trapped inside the `HashSet` forever, leaking memory and failing `.remove()`.
- **DDoS via Hash Code Collisions**: Crafting thousands of distinct HTTP parameter keys that produce identical hash codes degrades `HashMap` bucket chains. Java 8 mitigated this by converting large bucket chains into Red-Black trees ($O(\log N)$).

---

## 10. Trade-Offs and Decision Guide

| Design Requirement | Recommended Approach | Do NOT Use | Reason |
|---|---|---|---|
| **Value Object / DTO** | Modern `record` | Manual `equals`/`hashCode` class | Eliminates human error, guarantees symmetry, transitivity, and immutability. |
| **Object Duplication** | Copy Constructor / Copy Factory | `Object.clone()` / `Cloneable` | Bypasses constructor lifecycle, produces broken final fields, and lacks generic typing. |
| **Null-Safe Equality** | `Objects.equals(a, b)` | `a.equals(b)` | Avoids explicit null checks; gracefully handles cases where `a` is null. |
| **Extended Value Types** | Composition (HAS-A) | Concrete Class Inheritance | Prevents the mathematical impossibility of preserving equals symmetry and transitivity. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What is the contract between `equals()` and `hashCode()` in Java?
- **60-Second Answer**: The contract dictates that if two objects are equal according to `equals(Object)`, they **must** produce the exact same integer result from `hashCode()`. If two objects produce different hash codes, they must not be equal. However, if two objects produce the same hash code (a hash collision), they are not necessarily equal.
- **Follow-up**: What happens if you override `equals()` but fail to override `hashCode()`?
  - *Answer*: Hash-based collections (`HashMap`, `HashSet`) will break. Equal objects will compute different hash codes, land in different buckets, and fail to be retrieved.

#### Q2: What are the five requirements of the `equals()` method contract?
- **60-Second Answer**:
  1. **Reflexive**: `x.equals(x)` must be true.
  2. **Symmetric**: `x.equals(y)` must equal `y.equals(x)`.
  3. **Transitive**: If `x.equals(y)` and `y.equals(z)`, then `x.equals(z)`.
  4. **Consistent**: Multiple calls return the same result if no comparison fields changed.
  5. **Non-nullity**: `x.equals(null)` must return false and never throw `NullPointerException`.
- **Follow-up**: Does `x.equals(null)` require a try-catch block?
  - *Answer*: No. Standard practice begins with `if (o == null) return false;` or uses `instanceof` (which automatically returns `false` if the operand is `null`).

#### Q3: What does the default implementation of `equals()` in `java.lang.Object` do?
- **60-Second Answer**: The default implementation in `java.lang.Object` compares reference identity (`this == obj`). It returns `true` only if both references point to the exact same physical memory address on the heap.
- **Follow-up**: What does the default `hashCode()` in `java.lang.Object` do?
  - *Answer*: It returns the identity hash code, typically derived from the memory address of the object by the JVM and cached in the object's Mark Word.

#### Q4: Why is `Cloneable` considered a broken interface in Java?
- **60-Second Answer**: `Cloneable` is a marker interface that surprisingly does not declare the `clone()` method. Calling `super.clone()` creates an object without invoking any constructor, bypasses normal initialization, performs a shallow copy of fields, cannot safely assign `final` fields, and throws `CloneNotSupportedException`.
- **Follow-up**: What is the modern, recommended alternative to `clone()`?
  - *Answer*: Use copy constructors (`public Point(Point other)`) or static copy factory methods (`public static Point copyOf(Point other)`).

#### Q5: What is the difference between a shallow copy and a deep copy?
- **60-Second Answer**: A shallow copy duplicates the top-level object, but copies all field references directly, meaning both copies point to the exact same mutable child objects on the heap. A deep copy duplicates the top-level object and recursively creates duplicate copies of every mutable object referenced within it, ensuring full independence.
- **Follow-up**: Does a shallow copy of an immutable object matter?
  - *Answer*: No. If all fields are immutable (`String`, primitives), a shallow copy is effectively as safe as a deep copy.

---

### Intermediate Tier (Questions 6–10)
#### Q6: Explain Joshua Bloch’s proof regarding Point and ColorPoint.
- **60-Second Answer**: Bloch proved that it is mathematically impossible to extend an instantiable class and add a new value component while preserving the `equals()` contract. If `ColorPoint` includes color in equality, symmetry is broken when compared with `Point`. If it ignores color when compared with `Point`, transitivity is broken when comparing red and blue color points via an intermediate plain point.
- **Follow-up**: What is the only architectural solution to this problem?
  - *Answer*: Favor composition over inheritance. Make `ColorPoint` hold a private `Point` instance and provide a `asPoint()` view method.

#### Q7: Why is `getClass()` checking in `equals()` considered controversial compared to `instanceof`?
- **60-Second Answer**: Using `if (o == null || getClass() != o.getClass()) return false;` guarantees symmetry and transitivity because objects of different classes are never equal. However, it completely violates the Liskov Substitution Principle (LSP): a subclass that adds only behavior (or a Hibernate proxy entity) cannot be equal to its base class, even if all data fields are identical.
- **Follow-up**: When should `instanceof` be used in `equals()`?
  - *Answer*: When the class hierarchy follows strict behavioral subtyping and subclasses do not add any new value state (e.g. `java.util.List` implementations).

#### Q8: Why is the multiplier 31 commonly used in hash code calculation?
- **60-Second Answer**: Thirty-one is chosen because: (1) it is an odd prime, preventing information loss from zero-shifting in even multipliers, and (2) the JIT compiler and hardware optimize `31 * x` into a bit shift and subtraction: `(x << 5) - x`. This replaces an expensive multiplication instruction with a single CPU clock cycle shift operation.
- **Follow-up**: What does `Objects.hash(Object... values)` do under the hood?
  - *Answer*: It packs the arguments into an array and loops through them using the 31-multiplier algorithm, allocating a temporary array on every call.

#### Q9: What happens if a mutable object used as a key in a `HashMap` is mutated?
- **60-Second Answer**: If a field contributing to `hashCode()` is modified, the key's hash code changes. However, the entry remains stored in the original bucket where it was placed during `put()`. When you later call `get()` or `remove()` using the mutated key, the map calculates the new hash code, searches a different bucket, and fails to find the entry. The entry becomes a ghost leak inside the map.
- **Follow-up**: How do you recover the value in such a situation?
  - *Answer*: You cannot look it up directly; you would have to iterate over `map.entrySet()` sequentially.

#### Q10: Why does `java.net.URL.equals()` represent a dangerous anti-pattern?
- **60-Second Answer**: `URL.equals()` attempts to resolve the hostnames of both URLs to IP addresses via a blocking network DNS query. If the network is slow or unreachable, comparing two URLs blocks the calling thread for seconds. Furthermore, if a domain maps to dynamic IP addresses, two URLs might be equal at 10:00 AM and unequal at 10:05 AM, violating consistency.
- **Follow-up**: What class should be used instead of `URL` in collections?
  - *Answer*: Always use `java.net.URI`, which performs strictly lexical string comparisons without network access.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: How does the Java Memory Model guarantee thread-safe initialization of Immutable Objects?
- **60-Second Answer**: Under JLS §17.5, when an object is constructed with all fields marked `final`, the JVM executes a "freeze action" on those fields at the end of the constructor. The JVM inserts a memory barrier preventing stores to `final` fields from being reordered after the publication of the object reference. Any thread that observes the object reference is guaranteed to see fully initialized fields without synchronization.
- **Follow-up**: What breaks this JMM guarantee?
  - *Answer*: If the `this` reference escapes during construction (e.g. registering a listener inside the constructor).

#### Q12: Walk through the standard 4-step recipe for writing an optimal, high-performance `equals()` method.
- **60-Second Answer**:
  1. Check reference identity: `if (this == o) return true;` (Fastest exit).
  2. Check null and type: `if (!(o instanceof MyType)) return false;` (Handles null gracefully).
  3. Cast the argument: `MyType that = (MyType) o;`.
  4. Compare significant fields: Compare primitives with `==`, floats/doubles with `Float.compare()`/`Double.compare()`, and object references with `Objects.equals()`.
- **Follow-up**: In what order should fields be compared?
  - *Answer*: Compare fields that are most likely to differ first, or fields that are computationally cheapest, to maximize early-exit performance.

#### Q13: How can a class defend itself against finalizer attacks when constructor validation fails?
- **60-Second Answer**: If an attacker calls a constructor that throws an exception, the half-constructed object still exists in memory. If the class has a `finalize()` method, the JVM schedules it, allowing `finalize()` to assign `this` to a static reference, resurrecting the malicious object. To defend against this: (1) declare the class `final`, or (2) declare a `final` parameterless `finalize()` method in the class, or (3) use Java 18+ where finalization is disabled/deprecated (JEP 421).
- **Follow-up**: Why does declaring the class `final` prevent this?
  - *Answer*: An attacker cannot subclass a final class to override its finalizer.

#### Q14: Explain the difference between `System.identityHashCode()` and an overridden `hashCode()`.
- **60-Second Answer**: `System.identityHashCode(obj)` returns the default hash code generated by the JVM as if the class had not overridden `hashCode()`. It is typically based on the object's internal memory address and cached in the Mark Word header. An overridden `hashCode()` executes custom Java logic based on field values.
- **Follow-up**: Can `System.identityHashCode()` ever return the same value for two distinct objects?
  - *Answer*: Yes. The return value is a 32-bit integer, and by the Pigeonhole Principle, collisions can and do occur across millions of objects.

#### Q15: How does Project Valhalla (Value Objects) redefine the concept of equality in future Java runtimes?
- **60-Second Answer**: Value Objects in Project Valhalla have no object identity (no Mark Word header, no physical memory address). Because they have no identity, the `==` operator is redefined to perform **field-by-field value equality** rather than reference pointer comparison. For value objects, `==` and `equals()` become semantically equivalent, eliminating identity-based hash codes and enabling flat, inlined heap memory representation.
- **Follow-up**: What modifier keyword introduces value objects in modern early-access builds?
  - *Answer*: The `value` class modifier (`value class Point { int x; int y; }`).

#### Q16: What is a Time-Of-Check to Time-Of-Use (TOCTOU) race condition in defensive copying, and why must you copy before validating?
- **60-Second Answer**: If a constructor validates incoming mutable arguments before making defensive copies (`if (start.after(end)) ... this.start = new Date(start.getTime());`), a concurrent thread or a malicious attacker can mutate `start` in the microsecond between the check and the copy. The object is then instantiated in an illegal, corrupted state. To eliminate this vulnerability, you must **copy first, and validate the copy second** (`this.start = new Date(start.getTime()); if (this.start.after(this.end)) ...`). Because your internal copy has not escaped to any other thread, no external race condition can alter it between check and use.
- **Follow-up**: Why should you never use `clone()` to defensively copy parameters passed by untrusted callers?
  - *Answer*: Because `start` could be an instance of a malicious untrusted subclass of `Date` whose `clone()` method returns a shared or compromised reference rather than a clean new object. Always use constructors or static factories for defensive parameter copies.

#### Q17: Why is Java's legacy `Cloneable` interface universally considered broken, and how does it violate core OOP invariants?
- **60-Second Answer**: Joshua Bloch famously identified four catastrophic flaws in `Cloneable`: (1) It is an empty marker interface with no `clone()` method (the method is declared `protected` on `Object`), (2) `super.clone()` creates an object using raw native memory copying (`memmove`) completely bypassing all constructor validation, (3) It performs shallow copying by default, requiring complex and fragile manual recursion for nested structures, and (4) It cannot be used with `final` fields because `clone()` cannot reassign `final` references. In modern Java, copy constructors, static factory methods (`copyOf`), or records must always be preferred.
- **Follow-up**: Does `List.copyOf()` or `Set.copyOf()` perform a deep copy of elements?
  - *Answer*: No. `List.copyOf()` creates an unmodifiable list containing references to the original elements (shallow collection copy). The elements themselves must be immutable to ensure deep immutability.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
class User {
    private String name;
    public User(String name) { this.name = name; }
    public boolean equals(User other) {
        return other != null && this.name.equals(other.name);
    }
}
public class Test {
    public static void main(String[] args) {
        Object u1 = new User("Bob");
        Object u2 = new User("Bob");
        System.out.println(u1.equals(u2));
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
false
```
**Explanation:** `User` overloaded `equals(User)` instead of overriding `equals(Object)`. When `u1.equals(u2)` is called, the reference type is `Object`. Dynamic dispatch invokes `Object.equals(Object)`, which checks identity (`==`), returning `false`!
</details>

---

### Exercise 2:
```java
Set<Point> points = new HashSet<>();
Point p = new Point(1, 2);
points.add(p);
System.out.println(points.contains(new Point(1, 2)));
```
Assuming `Point` implements `equals()` comparing `x` and `y`, but does NOT override `hashCode()`, what is printed?
<details>
<summary>Solution</summary>

**Output:**
```text
false
```
**Explanation:** Because `hashCode()` is not overridden, `new Point(1, 2)` inherits Object's identity hash code, which is different from `p`'s hash code. `HashSet` searches the wrong bucket and returns `false`.
</details>

---

### Exercise 3:
```java
Double d1 = Double.valueOf(Double.NaN);
Double d2 = Double.valueOf(Double.NaN);

System.out.println(Double.NaN == Double.NaN);
System.out.println(d1.equals(d2));
```
<details>
<summary>Solution</summary>

**Output:**
```text
false
true
```
**Explanation:** Under primitive IEEE 754 rules, `NaN == NaN` is always `false`. However, `Double.equals()` explicitly treats `NaN` as equal to itself to satisfy the reflexive requirement of the `equals()` contract.
</details>

---

### Exercise 4:
```java
public class PassByValueQuiz {
    static class Node {
        int value;
        Node(int value) { this.value = value; }
    }

    public static void modify(Node n1, Node n2) {
        n1.value = 999;          // Field mutation
        n2 = new Node(888);      // Parameter reference reassignment
    }

    public static void main(String[] args) {
        Node a = new Node(10);
        Node b = new Node(20);
        modify(a, b);
        System.out.println("a.value = " + a.value + ", b.value = " + b.value);
    }
}
```
Predict the exact output and explain why `b.value` did not change.
<details>
<summary>Solution</summary>

**Output:**
```text
a.value = 999, b.value = 20
```
**Explanation:**
Java is strictly pass-by-value. In method calls:
1. `n1` receives a copy of reference `a`. Mutating `n1.value = 999` dereferences the pointer and modifies the object in heap memory. The caller's `a` observes the mutation (`999`).
2. `n2` receives a copy of reference `b`. Reassigning `n2 = new Node(888)` merely overwrites the local parameter slot on `modify()`'s stack frame with a new heap address. The caller's local variable `b` still points to the original object on the heap (`20`).
</details>

---

### Exercise 5:
```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class UnmodifiableViewTrapQuiz {
    public static void main(String[] args) {
        List<String> mutableList = new ArrayList<>();
        mutableList.add("USD");
        mutableList.add("EUR");

        List<String> view = Collections.unmodifiableList(mutableList);
        List<String> snapshot = List.copyOf(mutableList);

        mutableList.add("GBP");

        System.out.println("View size: " + view.size());
        System.out.println("Snapshot size: " + snapshot.size());
    }
}
```
Predict the output and explain the defensive isolation difference.
<details>
<summary>Solution</summary>

**Output:**
```text
View size: 3
Snapshot size: 2
```
**Explanation:**
1. `Collections.unmodifiableList(list)` produces a live **unmodifiable view wrapper**. It blocks modification methods invoked on the wrapper itself (`view.add()`), but it delegates reads directly to the backing `mutableList`. When `mutableList` is modified, the changes leak immediately through the view (`view.size() == 3`).
2. `List.copyOf(list)` (introduced in Java 10) creates an independent, deeply detached **immutable copy**. Modifying the original `mutableList` has zero effect on `snapshot` (`snapshot.size() == 2`). Always use `List.copyOf()` for true defensive copying!
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"If two objects have the same hash code, they must be equal according to `equals()`."*
  - **Correction**: Completely wrong. By the Pigeonhole Principle, $2^{32}$ possible integer hash codes cannot uniquely map to infinite distinct objects. Hash collisions are expected and resolved via bucket chains.
- **Candidate Claim**: *"Using `instanceof` in `equals()` is always superior to `getClass()`."*
  - **Correction**: Not if subclasses add value components. As proved by Joshua Bloch, `instanceof` across subclasses with new fields violates symmetry or transitivity. `getClass()` strictly preserves equivalence relations at the cost of LSP polymorphism.
- **Candidate Claim**: *"Marking all fields `final` makes an object deeply immutable."*
  - **Correction**: False. A final field pointing to a mutable object (like `final List<String> list`) only prevents reassigning the list reference; external code can still mutate the contents of the list.

---

## 14. Revision Box

1. `equals()` must be Reflexive, Symmetric, Transitive, Consistent, and Non-null.
2. If `a.equals(b)` is true, `a.hashCode() == b.hashCode()` MUST be true.
3. Breaking the `hashCode()` contract silently breaks `HashMap`, `HashSet`, and `ConcurrentHashMap`.
4. There is no way to extend an instantiable class and add a value field while preserving the equals contract; use composition.
5. The multiplier 31 is an odd prime optimized by the JIT into `(x << 5) - x`.
6. `Cloneable` is a broken interface; prefer copy constructors or static copy factory methods.
7. Immutability requires private final fields, no mutator methods, class closure (`final`), and deep defensive copying.
8. Modern Java Records automate compiler generation of mathematically sound `equals` and `hashCode`.

### 10-Item Rapid Recall Checklist
1. **The 5-Point `equals()` Contract**: Reflexive (`x.equals(x)`), Symmetric (`x.equals(y) == y.equals(x)`), Transitive (`x.equals(y) && y.equals(z) => x.equals(z)`), Consistent, and Non-null (`x.equals(null) == false`).
2. **The `hashCode()` Axiom**: Equal objects MUST produce identical hash codes. Unequal objects may collide, but well-distributed hashes minimize bucket chains.
3. **Bloch's Impossibility Theorem**: You cannot extend an instantiable class and add a value component while preserving the `equals` contract. Favor composition over inheritance.
4. **Multiplier 31 Mechanics**: An odd prime chosen because modern JIT compilers convert `31 * x` into a single-cycle shift and subtraction: `(x << 5) - x`.
5. **Java is 100% Pass-by-Value**: For object arguments, Java passes a bitwise copy of the reference address. Mutating object fields alters the shared heap object; reassigning the parameter variable affects only the local stack frame.
6. **`Cloneable` Design Failure**: Bypasses constructor execution via native `memmove`, defaults to shallow copying, and cannot reassign `final` fields. Use copy constructors or static factories instead.
7. **The TOCTOU Rule**: Always copy incoming mutable parameters *first*, and validate the private copy *second* to prevent concurrent modification between check and use.
8. **Unmodifiable View vs. Immutable Copy**: `Collections.unmodifiableList(c)` reflects changes made to the underlying list; `List.copyOf(c)` creates a completely detached, deeply isolated immutable copy.
9. **Final Field Freeze (JLS §17.5)**: The JMM inserts a memory barrier at constructor completion ensuring all writes to `final` fields are flushed before the object reference becomes visible across CPU cores.
10. **Value-Based Classes (JEP 390)**: Types like `Optional` and `LocalDate` have no identity; synchronizing on them is forbidden, and future Project Valhalla runtimes will treat `==` and `equals()` identically.

---

## 15. Sources
- **JLS Chapter 4 (§4.3.2)**: The Class Object.
- **Joshua Bloch**: *Effective Java (3rd Edition)*, Items 10, 11, 12, 13, 17 (The gold standard for Object methods and immutability).
- **Oracle Java SE Documentation**: `java.lang.Object`, `java.util.Objects`.
