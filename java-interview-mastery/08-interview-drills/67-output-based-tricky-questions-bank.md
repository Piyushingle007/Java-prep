# 67: Output-Based Tricky Questions Bank & JVM Puzzles

## 1. Title and Metadata Block
- **Topic**: Tricky Output Questions, JVM Bytecode Edge Cases, and Language Puzzles
- **Module**: `08-interview-drills`
- **Difficulty**: Advanced / Staff
- **Estimated Study Time**: 90 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 17]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
Interviewers use "predict the output" puzzles not as party tricks, but to test your mastery of the **Java Language Specification (JLS)** and JVM execution rules:
1. **Compilation Rules**: Do you know how the compiler resolves ambiguous method overloads (widening beats boxing; boxing beats varargs)?
2. **Memory Invariants**: Do you understand identity comparison (`==`) versus semantic equality (`equals()`), flyweight caching (`IntegerCache`), and string interning?
3. **Execution Hierarchy**: Do you know the exact sequence in which static blocks, instance initializers, and constructors execute when an inheritance hierarchy is loaded?
4. **Bytecode Semantics**: Do you know how `finally` blocks manipulate the JVM operand stack and why a `return` in `finally` swallows exceptions?

---

## 3. Core JVM Rules Governing Tricky Output

### Rule 1: Overload Resolution Priority (JLS §15.12.2)
When resolving method calls, the Java compiler executes three distinct phases in order:
1. **Phase 1: Subtyping and Widening without Boxing/Varargs**:
   - `byte -> short -> int -> long -> float -> double`.
   - Widening primitive wins over boxing! `test(int)` matches `test(long)` before `test(Integer)`.
2. **Phase 2: Method Invocations using Autoboxing/Unboxing**:
   - Boxing wins over varargs! `test(int)` matches `test(Integer)` before `test(int...)`.
3. **Phase 3: Variable-Arity (Varargs) Invocations**:
   - Varargs is only chosen if Phases 1 and 2 find no applicable methods.

### Rule 2: Polymorphic Fields Do Not Exist (Field Hiding)
In Java, **only methods are polymorphic**. Fields are resolved at **compile time based on the reference type**, not the runtime object type!
If `Child extends Parent` defines `public int x = 20` and `Parent` defines `public int x = 10`, then:
```java
Parent p = new Child();
System.out.println(p.x); // Prints 10! Field hiding, NOT overriding.
```

### Rule 3: Static Initialization Hierarchy
When `new Child()` is instantiated for the first time:
1. Superclass `static` initializers and static fields (top-to-bottom).
2. Subclass `static` initializers and static fields (top-to-bottom).
3. Superclass instance initializers (`{}`) and field initializers.
4. Superclass constructor (`super()`).
5. Subclass instance initializers (`{}`) and field initializers.
6. Subclass constructor.

### Rule 4: Binary Numeric Promotion (JLS §5.6.2)
Whenever binary operators (`+`, `-`, `*`, `/`, `%`, `&`, `|`, `^`) or comparisons (`==`, `<`, `>`) evaluate operands of primitive types smaller than `int`:
- If either operand is `double`, the other promotes to `double`.
- Otherwise, if either operand is `float`, the other promotes to `float`.
- Otherwise, if either operand is `long`, the other promotes to `long`.
- **Otherwise, both operands are promoted to `int`!**
- *Impact*: `byte + byte` yields an `int`. `byte b = 10 + 20;` compiles because `30` is a compile-time constant narrowing in range; but `byte c = a + b;` fails to compile with `possible lossy conversion from int to byte`!

### Rule 5: Primitive Return Staging vs Finally Mutation (JLS §14.20.2)
When a `try` block executes `return x;`:
1. The expression `x` is evaluated and its primitive value is staged into a temporary local variable slot or pushed onto the operand stack (`istore_2`).
2. The `finally` block executes. If `finally` assigns `x = 20;`, it mutates local variable slot 1, but does **not** touch the staged return value in slot 2.
3. After `finally` completes, the JVM reloads the staged value (`iload_2`) and executes `ireturn`, returning 10!
4. However, if the returned object is a **mutable reference**, and `finally` calls `obj.setName("mutated")`, the caller *does* observe the mutation because both references point to the identical heap address!

---

### Architectural Sequence: Bytecode Mechanics of `try-finally` Return Value Staging

```mermaid
sequenceDiagram
    autonumber
    participant LocalVars as Local Variable Table
    participant Stack as Operand Stack
    participant Caller as Caller Frame

    Note over LocalVars: Slot 1: x = 10
    LocalVars->>Stack: iload_1 (pushes 10 onto stack)
    Note over Stack: [10] (Return Value Staged)
    Stack->>LocalVars: istore_2 (stages 10 into temp slot 2)
    Note over LocalVars: Finally Block Starts: x = 20
    Note over LocalVars: Slot 1 (x) updated to 20; Slot 2 remains 10!
    Note over LocalVars: Finally Block Completes
    LocalVars->>Stack: iload_2 (reloads staged 10 onto stack)
    Stack-->>Caller: ireturn (returns 10!)
```

---

### Architectural Flowchart: Method Overload Resolution Phased Priority

```mermaid
flowchart TD
    Start["Call: test(42) where argument is primitive int"]
    CheckPhase1{"Matches Phase 1: Widening?<br>(long, double, etc.)"}
    MatchWidening["Binds to Widening method<br>e.g. test(long)"]
    CheckPhase2{"Matches Phase 2: Boxing?<br>(Integer, Number, Object)"}
    MatchBoxing["Binds to Boxing method<br>e.g. test(Integer) or test(Number)"]
    CheckPhase3{"Matches Phase 3: Varargs?<br>(int... or Object...)"}
    MatchVarargs["Binds to Varargs method<br>e.g. test(int...)"]
    AmbiguityError["Compile Time Error: Method call is ambiguous"]

    Start --> CheckPhase1
    CheckPhase1 -- Yes --> MatchWidening
    CheckPhase1 -- No --> CheckPhase2
    CheckPhase2 -- Yes --> MatchBoxing
    CheckPhase2 -- No --> CheckPhase3
    CheckPhase3 -- Yes --> MatchVarargs
    CheckPhase3 -- No --> AmbiguityError

    style MatchWidening fill:#ddffdd,stroke:#00aa00,stroke-width:2px;
    style MatchBoxing fill:#ddddff,stroke:#0000aa,stroke-width:2px;
    style AmbiguityError fill:#ffdddd,stroke:#ff0000,stroke-width:2px;
```

---

### Master JLS & JVM Execution Rules Matrix

| Rule Domain | Compiler / JVM Execution Behavior | Common Trap | JLS Specification Citation |
|---|---|---|---|
| **Overloading Priority** | 1. Widening $\to$ 2. Boxing $\to$ 3. Varargs | Expecting boxing before widening primitive | JLS §15.12.2 |
| **Numeric Promotion** | Types smaller than `int` (`byte`, `short`, `char`) promote to `int` in arithmetic | `byte c = a + b` compile error | JLS §5.6.2 |
| **Integer Caching** | `Integer.valueOf()` caches `[-128, 127]` | `Integer(128) == Integer(128)` is `false` | JLS §5.1.7 |
| **Field Hiding** | Fields are bound at compile time by reference type; only methods are polymorphic | Expecting child field when referenced by parent type | JLS §8.3 |
| **`finally` Masking** | `return` or exception in `finally` discards any `return` or exception from `try` | Silently swallowed exceptions | JLS §14.20.2 |
| **Primitive Return Staging** | Primitive return values are staged before `finally`; `finally` variable mutations are ignored | Expecting `finally { x = 20; }` to change return | JVMS §3.13 |

## 4. Code Examples and Verified Output

Source mirrored in [TrickyOutputPuzzlesDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/08-interview-drills/puzzles/TrickyOutputPuzzlesDemo.java).

```java
package com.interview.mastery.drills;

public class TrickyOutputPuzzlesDemo {

    static class OverloadDemo {
        static String test(long l) { return "Widening (long)"; }
        static String test(Integer i) { return "Boxing (Integer)"; }
        static String test(int... v) { return "Varargs (int...)"; }
    }

    public static int finallyTrap() {
        try {
            return 10;
        } finally {
            return 20; // Silently masks try block return and discards exceptions!
        }
    }

    static class Parent {
        static { System.out.println("  1. Parent static block"); }
        { System.out.println("  3. Parent instance init block"); }
        Parent() { System.out.println("  4. Parent constructor"); }
    }

    static class Child extends Parent {
        static { System.out.println("  2. Child static block"); }
        { System.out.println("  5. Child instance init block"); }
        Child() { System.out.println("  6. Child constructor"); }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Integer Cache and String Pool ===");
        Integer a = 127, b = 127;
        Integer c = 128, d = 128;
        System.out.println("127 == 127 (cached): " + (a == b));
        System.out.println("128 == 128 (heap new): " + (c == d));

        String s1 = "Java";
        String s2 = new String("Java");
        String s3 = s2.intern();
        System.out.println("s1 == s2: " + (s1 == s2));
        System.out.println("s1 == s3 (interned): " + (s1 == s3));

        System.out.println("\n=== 2. Overload Resolution Priority ===");
        int val = 42;
        System.out.println("test(42): " + OverloadDemo.test(val));

        System.out.println("\n=== 3. Finally Block Return Value Masking ===");
        System.out.println("finallyTrap() returned: " + finallyTrap());

        System.out.println("\n=== 4. Static vs Instance Initialization Order ===");
        new Child();
    }
}
```

### Verified Real Output
```text
=== 1. Integer Cache and String Pool ===
127 == 127 (cached): true
128 == 128 (heap new): false
s1 == s2: false
s1 == s3 (interned): true

=== 2. Overload Resolution Priority ===
test(42): Widening (long)

=== 3. Finally Block Return Value Masking ===
finallyTrap() returned: 20

=== 4. Static vs Instance Initialization Order ===
  1. Parent static block
  2. Child static block
  3. Parent instance init block
  4. Parent constructor
  5. Child instance init block
  6. Child constructor
```

---

## 5. Master Puzzle Bank (Curated with Solutions)

### Puzzle 1: Autoboxing and Equality
```java
Integer x = 1000;
Integer y = 1000;
System.out.println(x == y);
System.out.println(x.equals(y));
```
<details><summary>Solution & Explanation</summary>
Output:
`false`
`true`
`IntegerCache` defaults to `[-128, 127]`. Values outside this range are instantiated as distinct heap objects via `new Integer(1000)`. Thus, `x == y` tests reference inequality. `x.equals(y)` checks primitive value equality.
</details>

---

### Puzzle 2: Method Overloading with `null`
```java
public class OverloadNull {
    public static void test(Object o) { System.out.println("Object"); }
    public static void test(String s) { System.out.println("String"); }

    public static void main(String[] args) {
        test(null);
    }
}
```
<details><summary>Solution & Explanation</summary>
Output: `String`
JLS §15.12.2.5 specifies that when multiple overloaded methods match an argument, the compiler selects the **most specific** method. Because `String` is a subtype of `Object`, `String` is more specific. If another overload `test(Integer i)` was added, compilation would fail with `reference to test is ambiguous`.
</details>

---

### Puzzle 3: Polymorphic Field Hiding
```java
class Super {
    int val = 10;
    int getVal() { return val; }
}
class Sub extends Super {
    int val = 20;
    int getVal() { return val; }
}
public class Test {
    public static void main(String[] args) {
        Super s = new Sub();
        System.out.println(s.val + ", " + s.getVal());
    }
}
```
<details><summary>Solution & Explanation</summary>
Output: `10, 20`
Fields do not exhibit polymorphism in Java. `s.val` accesses the field of the reference type (`Super`), which is `10`. `s.getVal()` invokes the overridden instance method polymorphically on `Sub`, returning `20`.
</details>

---

### Puzzle 4: Exception Swallowing via `finally`
```java
public static int test() {
    try {
        throw new RuntimeException("Error!");
    } finally {
        return 42;
    }
}
```
<details><summary>Solution & Explanation</summary>
Output: `42` (No exception thrown!)
A `return` statement in a `finally` block executes before the exception can be propagated up the stack. It empties the operand stack and returns `42`, completely swallowing and discarding the `RuntimeException`. This is a severe anti-pattern in production code.
</details>

---

### Puzzle 5: Floating Point NaN Comparison
```java
double d1 = Double.NaN;
double d2 = Double.NaN;
System.out.println(d1 == d2);
System.out.println(Double.valueOf(d1).equals(Double.valueOf(d2)));
```
<details><summary>Solution & Explanation</summary>
Output:
`false`
`true`
IEEE 754 floating-point specification mandates that `NaN != NaN` is always `true` for primitive `==`. However, `Double.equals()` is designed to obey the general contract of `Object.equals()` so `Double` can be used as a key in `HashMap`, and treats `NaN` as equal to itself.
</details>

---

### Puzzle 6: String Concat and Evaluation Order
```java
System.out.println(10 + 20 + "Java" + 30 + 40);
```
<details><summary>Solution & Explanation</summary>
Output: `30Java3040`
Java evaluates operators from left to right. `10 + 20` executes integer addition -> `30`. `30 + "Java"` becomes string concatenation -> `"30Java"`. From that point on, remaining additions are string concatenations: `"30Java" + 30 -> "30Java30"`, then `+ 40 -> "30Java3040"`.
</details>

---

### Puzzle 7: Modifying `final` Reference
```java
final List<String> list = new ArrayList<>();
list.add("A");
list.add("B");
System.out.println(list.size());
```
<details><summary>Solution & Explanation</summary>
Output: `2`
`final` prevents reassignment of the variable reference (`list = new ArrayList<>()` would fail compilation). It does not make the underlying object immutable.
</details>

---

### Puzzle 8: Primitive Mutation in Finally Block
```java
public class FinallyPrimitivePuzzle {
    public static int compute() {
        int x = 10;
        try {
            return x;
        } finally {
            x = 20;
        }
    }

    public static void main(String[] args) {
        System.out.println("Result: " + compute());
    }
}
```
<details><summary>Solution & Explanation</summary>
**Output**: `Result: 10`
**Explanation**: In Java, primitive values are copied by value to the operand stack when evaluated by `return`. At bytecode level, `x` (10) is loaded (`iload_1`) and staged in a temporary local variable slot (`istore_2`). The `finally` block executes `x = 20`, modifying slot 1, but does not alter slot 2. The JVM then executes `iload_2` and `ireturn`, returning the original value 10.
</details>

---

### Puzzle 9: Binary Numeric Promotion with Compound Assignment
```java
public class NumericPromotionPuzzle {
    public static void main(String[] args) {
        byte a = 10;
        byte b = 20;

        // byte c = a + b; // COMPILE ERROR: a + b promotes to int!
        b += 10; // Valid! Compound assignment has implicit cast: b = (byte)(b + 10)

        System.out.println("b: " + b);
    }
}
```
<details><summary>Solution & Explanation</summary>
**Output**: `b: 30`
**Explanation**: JLS §5.6.2 dictates that binary operators promote operands smaller than `int` (`byte`, `short`, `char`) to `int` before arithmetic. Therefore, `a + b` evaluates to an `int`. Assigning it to `byte c` fails compilation without an explicit cast. However, JLS §15.26.2 specifies that compound assignment expressions `E1 op= E2` implicitly insert an explicit cast: `E1 = (T)((E1) op (E2))`.
</details>

---

### Puzzle 10: Stream Laziness & Terminal Operations
```java
public class StreamLazinessPuzzle {
    public static void main(String[] args) {
        List<String> names = List.of("Alice", "Bob", "Charlie");

        names.stream().filter(name -> {
            System.out.println("Filtered: " + name);
            return name.startsWith("A");
        });

        System.out.println("Pipeline created.");
    }
}
```
<details><summary>Solution & Explanation</summary>
**Output**: `Pipeline created.`
**Explanation**: In the Java Streams API, intermediate operations (`filter()`, `map()`) are completely lazy and do not execute until a **terminal operation** (`toList()`, `collect()`, `forEach()`, `count()`) is invoked on the stream. Because no terminal operation was attached, `"Filtered: Alice"` is never printed!
</details>

---

## 6. Senior Interview Q&A Bank

1. **Why does `byte c = a + b;` fail compilation when `a` and `b` are `byte`s, but `byte b = 10 + 20;` succeeds?**
   - *Spoken Answer (60s)*: "JLS §5.6.2 defines Binary Numeric Promotion: whenever arithmetic operators execute on types smaller than `int`, both operands are promoted to `int`. Thus `a + b` produces an `int` variable, requiring an explicit cast to narrow back to `byte`. However, `10 + 20` is a compile-time constant expression. Under JLS §5.2, the compiler evaluates constant expressions at compile time and allows implicit narrowing conversion to `byte` as long as the evaluated constant (30) fits within the `[-128, 127]` byte range."

2. **Why does a `return` statement in a `finally` block suppress exceptions thrown in `try`, and how does JVMS handle abrupt completion?**
   - *Spoken Answer (60s)*: "Under JVMS §3.13, execution of a `finally` block occurs regardless of whether the `try` block completes normally or abruptly due to an unhandled exception. When an exception is thrown in `try`, the JVM catches the pending `Throwable` and stages it in the method frame. If the `finally` block subsequently executes a `return` instruction (`areturn`/`ireturn`), it clears the operand stack and terminates the frame normally. The pending exception reference is permanently discarded without ever being caught or propagated."

---

## 7. Revision Box

### Core Principles Summary
- Overloading priority: Widening primitive beats Autoboxing; Autoboxing beats Varargs.
- Specificity rule: `test(null)` chooses the most specific subtype (`String` over `Object`).
- Fields do NOT override: Field access is determined at compile time by the reference type.
- `finally` block `return` silently swallows all exceptions thrown in `try`.
- Primitive `Double.NaN == Double.NaN` is `false`; `Double.valueOf(NaN).equals(...)` is `true`.
- Integer flyweight cache covers `[-128, 127]`.
- Static blocks execute once upon class loading; instance blocks execute on every `new` call before the constructor.

### 10-Item Rapid Recall Checklist

1. [ ] **Overload Resolution Order**: 1. Primitive Widening $\to$ 2. Autoboxing/Unboxing $\to$ 3. Varargs. Widening beats boxing!
2. [ ] **No Double Conversion**: The compiler will widen then subtype, or box then subtype, but NEVER widen a primitive and then box it (`int` will not convert to `Long`).
3. [ ] **Most Specific Wins**: `test(null)` binds to `String` over `Object` because `String` is a subtype of `Object`.
4. [ ] **Field Hiding**: In `Parent p = new Child()`, `p.field` resolves to the `Parent` field at compile time; fields are never polymorphic.
5. [ ] **Numeric Promotion**: In arithmetic, `byte`, `short`, and `char` are promoted to `int`. `byte c = a + b` fails compilation without `(byte)` cast.
6. [ ] **Compound Assignment Cast**: `b += 1` implicitly inserts `(byte)(b + 1)`, bypassing the compilation error of `b = b + 1`.
7. [ ] **Return Staging**: In `try { return x; } finally { x = 20; }`, the primitive value of `x` is staged before `finally`; mutations in `finally` are ignored.
8. [ ] **Finally Return Suppression**: A `return` inside `finally` clears the pending exception register, silently swallowing runtime exceptions.
9. [ ] **Integer Cache Boundary**: `Integer.valueOf()` caches `[-128, 127]`. `==` is `true` within range, but `false` outside without `equals()`.
10. [ ] **Stream Laziness**: Intermediate stream operations (`filter`, `map`) never execute without an attached terminal operation.

---

## 8. Sources
- JLS §15.12 — Method Invocation Expressions.
- JLS §8.3 — Field Declarations and Field Hiding.
- JLS §5.6.2 — Binary Numeric Promotion.
- JLS §14.20.2 — Execution of try-finally.
- Joshua Bloch: *Java Puzzlers: Traps, Pitfalls, and Corner Cases*.
