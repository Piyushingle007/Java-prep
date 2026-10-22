# 10. Primitives, Wrappers, Operators, and Control Flow

## 1. Title and Metadata
- **Topic**: Primitives, Wrapper Classes, Operators, and Modern Control Flow
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 75–90 minutes
- **Java Versions Covered**: Java 8, 11, 17 (LTS), 21 (LTS), and 25

---

## 2. Why Interviewers Ask This

Interviewers test this topic to separate surface-level programmers from engineers who understand JVM execution and binary representations. 

Junior developers assume `==` compares values and numbers never behave strangely. Senior engineers (8+ years experience) understand:
- Why wrapper equality fails outside `-128` to `127` due to caching boundaries.
- Why floating-point arithmetic fails binary checks (`0.1 + 0.2 != 0.3`).
- Why silent integer overflow causes multi-million dollar calculation errors.
- How ternary unboxing secretly triggers unexpected `NullPointerException` crashes in production.
- How modern pattern-matching and switch expressions eliminate error-prone boilerplate.

If you cannot reason about basic types and bytecode evaluation rules, an interviewer will doubt your ability to diagnose edge cases in high-throughput payment, pricing, or metric systems.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md) (Bytecode evaluation and stack frames).
  - [03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md) (Primitive values on the stack vs objects on the heap).
- **Related Topics**:
  - [11-strings-deep-dive.md](11-strings-deep-dive.md) (Object immutability and pool caches).
  - [19-records-sealed-classes-and-pattern-matching.md](19-records-sealed-classes-and-pattern-matching.md) (Pattern matching for switch).
  - [45-atomics-cas-and-lock-free-programming.md](../05-concurrency/45-atomics-cas-and-lock-free-programming.md) (Atomic primitives).

---

## 4. Key Terms in Simple Words

- **Primitive Type**: A basic data type that stores a raw value directly in memory, not as an object.
- **Wrapper Class**: An object type that wraps a single primitive value inside a heap object.
- **Autoboxing**: Automatic conversion that the Java compiler performs between primitive types and their corresponding wrapper object classes.
- **Unboxing**: Automatic conversion of a wrapper object back into its raw primitive value.
- **IntegerCache**: An internal memory cache in the `Integer` class that stores instances from `-128` to `127` to save memory.
- **IEEE 754**: The international binary standard used by computers to represent floating-point numbers.
- **Numeric Promotion**: Automatic conversion of smaller numeric types (like `byte` or `short`) to `int` or `double` during arithmetic.
- **Short-Circuit Evaluation**: Stopping the evaluation of a logical expression as soon as the outcome is determined.
- **Value-Based Class (JEP 390)**: An immutable class (including all primitive wrappers) whose identity is irrelevant; synchronizing on instances is dangerous and deprecated in Java 16+.
- **`tableswitch` vs `lookupswitch`**: Bytecode instructions for switch statements. `tableswitch` provides $O(1)$ direct array index lookup for dense keys; `lookupswitch` provides $O(\log N)$ binary search for sparse keys.
- **Strict Left-to-Right Evaluation (JLS §15.7)**: Java's strict rule that operands are evaluated from left to right before operator precedence determines operation binding.
- **Pattern Dominance**: A rule in pattern matching switch where a broader pattern (e.g. `CharSequence`) placed before a narrower pattern (e.g. `String`) causes a compile-time unreachable code error.
- **Switch Exhaustiveness**: The compiler requirement that a switch expression must handle every possible value of its selector expression, guaranteed automatically on sealed types without needing a `default` case.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Imagine packing tools into a toolbox.
- A **primitive** is like putting a bare screwdriver directly into an empty slot. It takes up minimal space. You grab it instantly. It has no label, no instruction booklet, and no wrapper.
- A **wrapper class** is like buying that same screwdriver inside a bulky cardboard gift box with barcodes and user manuals. It takes up much more space. To use the screwdriver, you must unbox it.
- The **IntegerCache** is like keeping the top 20 most popular screwdrivers unboxed on the shop counter so you do not waste a new gift box every time a customer asks for one.

```
       PRIMITIVE (On Stack)                 WRAPPER OBJECT (On Heap)
       +-------------------+               +---------------------------+
       | int value = 42    |               | Mark Word (8 bytes)       |
       +-------------------+               | Klass Word (4 bytes)      |
             (4 bytes)                     | int value = 42 (4 bytes)  |
                                           +---------------------------+
                                                      (16 bytes total)
```

### The Plain-Language Idea
Java has two category systems for data: **primitives** (fast, raw bits, stored directly where defined) and **objects** (heap-allocated entities with headers and references). 

Because collections like `List` can only hold objects, Java bridges the gap using wrapper classes (`int` becomes `Integer`). To make code concise, compiler magic (autoboxing) swaps between them automatically. But this convenience introduces hidden memory costs, cache boundaries, and null pointer risks.

### The Precise Definition
The Java Language Specification (JLS §4.2) defines eight primitive types:
- **Integral types**: `byte` (8-bit signed), `short` (16-bit signed), `int` (32-bit signed), `long` (64-bit signed), and `char` (16-bit unsigned Unicode code point).
- **Floating-point types**: `float` (32-bit IEEE 754), `double` (64-bit IEEE 754).
- **Boolean type**: `boolean` (represents `true` or `false`, represented as `int` in bytecode).

All primitive integral operations wrap around on overflow (two's-complement arithmetic). No primitive operation throws an arithmetic overflow exception.

### Under-the-Hood Internals

#### 1. Autoboxing Bytecode
When you assign `Integer box = 100;`, the compiler emits:
```bytecode
invokestatic  java/lang/Integer.valueOf:(I)Ljava/lang/Integer;
```
When you unbox `int num = box;`, the compiler emits:
```bytecode
invokevirtual java/lang/Integer.intValue:()I
```
`Integer.valueOf(int)` checks the `IntegerCache`. If the value is between `-128` and `127` (or higher if `-XX:AutoBoxCacheMax=<size>` is set), it returns a cached singleton. Outside this range, it executes `new Integer(i)`, allocating a fresh object.

#### 2. IEEE 754 Floating-Point Precision
`float` and `double` use base-2 fractions. Numbers like `0.1` and `0.2` cannot be represented precisely in finite binary digits, just as `1/3` cannot be represented precisely in finite decimal digits (`0.3333...`).
- In binary: `0.1` becomes `0.00011001100110011...` (repeating).
- When adding `0.1 + 0.2`, the round-off bits accumulate into `0.30000000000000004`.
- Never use `float` or `double` for currency, accounting, or exact measurements. Always use `BigDecimal`.

#### 3. Binary Numeric Promotion (JLS §5.6.2)
Whenever binary operators (`+`, `-`, `*`, `/`, `%`, `&`, `|`, `^`) operate on numbers:
1. If either operand is `double`, the other is converted to `double`.
2. Otherwise, if either operand is `float`, the other is converted to `float`.
3. Otherwise, if either operand is `long`, the other is converted to `long`.
4. **Otherwise, both operands are promoted to `int`!**

Example:
```java
byte b1 = 10;
byte b2 = 20;
// byte b3 = b1 + b2; // COMPILE ERROR! b1 + b2 evaluates to int.
byte b3 = (byte) (b1 + b2); // Explicit cast required.
```

#### 4. The Ternary Unboxing Pitfall (JLS §15.25)
The conditional operator `? :` applies binary numeric promotion across its 2nd and 3rd operands:
```java
Integer a = null;
Double d = 2.0;
// boolean condition = true;
// Object result = condition ? a : d; 
```
Because the second operand is `Integer` and the third operand is `Double`, Java unboxes BOTH operands to `double` so they share a common numeric type. When `condition` evaluates to true, it attempts `a.intValue()` to convert it to `double`. Because `a` is `null`, it throws an immediate `NullPointerException`!

#### 5. Strictly Left-to-Right Operand Evaluation Order (JLS §15.7)
In Java, **operands are evaluated strictly from left to right**, before operator precedence determines how evaluated operands are grouped into operations:
```java
// In: int result = A() + B() * C();
// 1. Method A() is invoked first.
// 2. Method B() is invoked second.
// 3. Method C() is invoked third.
// 4. Finally, B() * C() is multiplied, and the result is added to A().
```
Operator precedence dictates the tree structure of operations (associativity and grouping), but it **never alters the execution order of operand expressions**.

#### 6. Switch Bytecode Dispatch: `tableswitch` vs `lookupswitch`
When compiling a switch on `int`, `enum`, or `String`, HotSpot chooses between two distinct bytecode instructions (JVMS §3.10):
- **`tableswitch`**: Used when case keys are **dense** (e.g. `case 1:`, `case 2:`, `case 3:`). The compiler generates an array of jump target offsets indexed directly by `key - low_bound`. Lookup complexity is strictly **$O(1)$**.
- **`lookupswitch`**: Used when case keys are **sparse** (e.g. `case 10:`, `case 5000:`, `case 999999:`). The compiler emits a sorted table of key-target pairs. At runtime, the JVM executes a binary search through the table. Lookup complexity is **$O(\log N)$**.

**String Switch Desugaring (Java 7+)**:
When switching on a `String`, the compiler generates a two-stage dispatch:
1. Stage 1: Computes the 32-bit `hashCode()` of the string and executes a `tableswitch` or `lookupswitch`. Inside each hash match bucket, it executes `.equals()` to guard against hash collisions, assigning a sequential integer (`0, 1, 2...`) to a local variable.
2. Stage 2: A compact `tableswitch` jumps to the target business logic case based on that sequential integer.

#### 7. Value-Based Classes and Synchronization Hazards (JEP 390)
All eight primitive wrapper classes are designated as **Value-Based Classes**:
- They are immutable and lack meaningful object identity.
- Synchronizing on a wrapper (`synchronized(myInteger)`) is extremely dangerous:
  1. For cached values (`-128` to `127`), unrelated threads and third-party libraries synchronize on the **exact same singleton instance**, causing mysterious application-wide thread contention and deadlocks!
  2. For values outside the cache, autoboxing produces brand new heap objects, causing different threads to synchronize on different object monitors and completely breaking mutual exclusion!
- In Java 16+, synchronizing on value-based classes triggers compiler warnings. In future releases with Project Valhalla, wrappers will transition to true value objects that lack an object header Mark Word, making synchronization throw an immediate `IllegalMonitorStateException`.

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/primitives-and-wrappers/PrimitivesAndWrappersDemo.java`

```java
package com.interview.mastery.primitives;

import java.math.BigDecimal;

public class PrimitivesAndWrappersDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. IntegerCache Boundaries ===");
        testIntegerCache();

        System.out.println("\n=== 2. Floating-Point Precision & BigDecimal ===");
        testFloatingPoint();

        System.out.println("\n=== 3. Integer Overflow vs Math.addExact ===");
        testOverflow();

        System.out.println("\n=== 4. Ternary Unboxing Traps ===");
        testTernaryUnboxing();

        System.out.println("\n=== 5. Modern Switch Expression with Yield ===");
        testSwitchExpression("PREMIUM");
        testSwitchExpression("UNKNOWN");
    }

    private static void testIntegerCache() {
        Integer a = 127;
        Integer b = 127;
        System.out.println("127 == 127 (cached): " + (a == b)); // true

        Integer c = 128;
        Integer d = 128;
        System.out.println("128 == 128 (outside cache): " + (c == d)); // false
        System.out.println("128.equals(128): " + c.equals(d)); // true
    }

    private static void testFloatingPoint() {
        double d1 = 0.1;
        double d2 = 0.2;
        double sum = d1 + d2;
        System.out.println("0.1 + 0.2 == 0.3: " + (sum == 0.3));
        System.out.printf("Exact double 0.1 + 0.2 = %.17f%n", sum);

        BigDecimal badDecimal = new BigDecimal(0.1);
        System.out.println("new BigDecimal(0.1): " + badDecimal);

        BigDecimal goodDecimal1 = BigDecimal.valueOf(0.1);
        BigDecimal goodDecimal2 = BigDecimal.valueOf(0.2);
        BigDecimal accurateSum = goodDecimal1.add(goodDecimal2);
        System.out.println("BigDecimal.valueOf(0.1) + BigDecimal.valueOf(0.2): " + accurateSum);
        System.out.println("accurateSum.compareTo(new BigDecimal(\"0.3\")) == 0: " 
                + (accurateSum.compareTo(new BigDecimal("0.3")) == 0));
    }

    private static void testOverflow() {
        int max = Integer.MAX_VALUE;
        int overflowed = max + 1;
        System.out.println("Integer.MAX_VALUE + 1 (silent wrap): " + overflowed);

        try {
            Math.addExact(max, 1);
        } catch (ArithmeticException ex) {
            System.out.println("Math.addExact caught expected overflow: " + ex.getMessage());
        }
    }

    private static void testTernaryUnboxing() {
        boolean condition = true;
        Integer boxedInt = 100;
        Double boxedDouble = 200.5;

        Number result = condition ? boxedInt : boxedDouble;
        System.out.println("Ternary result type: " + result.getClass().getSimpleName() + ", value: " + result);

        Integer nullInteger = null;
        try {
            double unboxedValue = false ? 1.0 : nullInteger;
            System.out.println("Value: " + unboxedValue);
        } catch (NullPointerException npe) {
            System.out.println("Ternary produced unexpected NPE due to unboxing: " + npe);
        }
    }

    private static void testSwitchExpression(String tier) {
        int discountPercent = switch (tier) {
            case "STANDARD" -> 5;
            case "SILVER" -> 10;
            case "GOLD", "PREMIUM" -> {
                int bonus = 5;
                yield 15 + bonus; // 20%
            }
            default -> {
                System.out.println("Unrecognized tier: " + tier + ", defaulting to 0");
                yield 0;
            }
        };
        System.out.println("Tier: " + tier + " -> Discount: " + discountPercent + "%");
    }
}
```

### Verified Real Output:
```text
=== 1. IntegerCache Boundaries ===
127 == 127 (cached): true
128 == 128 (outside cache): false
128.equals(128): true

=== 2. Floating-Point Precision & BigDecimal ===
0.1 + 0.2 == 0.3: false
Exact double 0.1 + 0.2 = 0.30000000000000004
new BigDecimal(0.1): 0.1000000000000000055511151231257827021181583404541015625
BigDecimal.valueOf(0.1) + BigDecimal.valueOf(0.2): 0.3
accurateSum.compareTo(new BigDecimal("0.3")) == 0: true

=== 3. Integer Overflow vs Math.addExact ===
Integer.MAX_VALUE + 1 (silent wrap): -2147483648
Math.addExact caught expected overflow: integer overflow

=== 4. Ternary Unboxing Traps ===
Ternary result type: Double, value: 100.0
Ternary produced unexpected NPE due to unboxing: java.lang.NullPointerException: Cannot invoke "java.lang.Integer.intValue()" because "<local4>" is null

=== 5. Modern Switch Expression with Yield ===
Tier: PREMIUM -> Discount: 20%
Unrecognized tier: UNKNOWN, defaulting to 0
Tier: UNKNOWN -> Discount: 0%
```

---

## 7. Gotchas and Traps

1. **`new BigDecimal(double)` Trap**:
   Passing a raw `double` like `0.1` to the `BigDecimal(double)` constructor embeds the binary inaccuracy directly (`0.10000000000000000555...`). Always use `BigDecimal.valueOf(0.1)` or `new BigDecimal("0.1")`.

2. **Compound Assignment (`+=`) Silent Cast Trap**:
   `x += y` is not identical to `x = x + y`. Compound assignments insert an invisible cast:
   ```java
   short s = 30000;
   s += 10000; // Compiles! Silently wraps to negative: -25536.
   // s = s + 10000; // Won't compile without explicit (short) cast.
   ```

3. **Short-Circuit (`&&`, `||`) vs Bitwise (`&`, `|`)**:
   `if (obj != null & obj.isValid())` will crash with `NullPointerException` because single `&` evaluates both sides unconditionally.

4. **Floating-point `NaN` comparisons**:
   `Double.NaN == Double.NaN` is always `false`! To check if a number is NaN, use `Double.isNaN(val)`.

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 8** | `Math.addExact()`, `Math.multiplyExact()` | Throws `ArithmeticException` on integer overflow instead of silent corruption. |
| **Java 12–14** | Switch Expressions (JEP 361) | Arrow syntax (`->`), exhaustive checking, and the `yield` keyword to return values. |
| **Java 16** | Pattern Matching for `instanceof` (JEP 394) | Removes manual casting after type inspection (`if (obj instanceof String s)`). |
| **Java 21 (LTS)** | Pattern Matching for `switch` (JEP 441) | Switch over arbitrary object types and check for `null` in case statements. |
| **Java 22–25** | Unnamed Variables (`_`) (JEP 456) | Suppress unused loop indices or catch variables using an underscore. |

---

## 9. Production Reality

In high-scale banking or e-commerce systems:
- **Financial Calculations**: Never use `double` for account balances. A system adding pennies across millions of transactions with `double` accumulates noticeable balance drifts within hours.
- **Cache Hit Leakage**: Relying on `==` for object IDs works during unit tests (where IDs are `1`, `2`, `3`), but breaks in production when IDs exceed `127`.
- **Ternary NPE Crashes**: A ternary operator returning `Boolean` or `Double` evaluated inside a stream or repository call triggers mysterious `NullPointerException` errors that stack traces report on innocent lines.
- **Safe Math**: Use `Math.toIntExact(longVal)` when narrowing database sequence IDs to prevent catastrophic truncation.

---

## 10. Trade-Offs and Decision Guide

| Requirement | Recommended Approach | Do NOT Use | Reason |
|---|---|---|---|
| **Financial / Currency** | `BigDecimal` | `double`, `float` | Binary floating-point cannot represent decimal fractions exactly. |
| **High-Throughput Math** | Primitive `long` / `double` | `Long` / `Double` wrappers | Wrappers create millions of heap objects, causing GC thrashing. |
| **Arithmetic Safety** | `Math.addExact()` | Standard `+` | Catches overflow immediately rather than silently corrupting state. |
| **Multi-Branch Dispatch** | Modern `switch` expression | Chained `if-else` | Switch expressions are exhaustive and optimized by the compiler via tableswitch. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What is the difference between a primitive and a wrapper class?
- **60-Second Answer**: A primitive holds its raw bits directly in memory without any object header. It has zero object overhead and cannot be null. A wrapper class is a full heap-allocated Java object that wraps a primitive value. Wrappers can be null and are required when storing values inside Java collections like `List` or `Map`.
- **Follow-up**: How much memory does an `int` take compared to an `Integer` on a 64-bit JVM?
  - *Answer*: A primitive `int` takes 4 bytes. An `Integer` object takes 16 bytes (12-byte header with compressed oops + 4-byte int payload), plus the 4-byte reference pointing to it (20 bytes total).

#### Q2: What is the Integer Cache and what range does it cover?
- **60-Second Answer**: `IntegerCache` is a private static inner class inside `java.lang.Integer`. When autoboxing calls `Integer.valueOf(int)`, it reuses cached instances for numbers between `-128` and `127` inclusive. This saves memory because small integers are used frequently.
- **Follow-up**: Can you change the size of the Integer cache?
  - *Answer*: Yes, you can increase the upper bound using the JVM flag `-XX:AutoBoxCacheMax=<size>`. The lower bound is fixed at `-128`.

#### Q3: Why does `0.1 + 0.2` not equal `0.3` in Java?
- **60-Second Answer**: Java `float` and `double` implement the IEEE 754 standard, which represents numbers using base-2 powers. Just as the fraction 1/3 cannot be represented finitely in decimal, 0.1 cannot be represented finitely in binary. The tiny rounding errors accumulate, making `0.1 + 0.2` evaluate to `0.30000000000000004`.
- **Follow-up**: How should you store and calculate currency?
  - *Answer*: Always use `BigDecimal` with string constructors or `BigDecimal.valueOf()`, or store monetary values as integral cents in a `long`.

#### Q4: What is the difference between `==` and `equals()` when comparing wrapper classes?
- **60-Second Answer**: `==` checks reference identity, meaning whether two references point to the exact same heap memory address. `equals()` checks logical value equality. For wrappers, `==` will return `true` only if both values fall within the cached range or point to the exact same object instance.
- **Follow-up**: What happens if you do `new Integer(5) == new Integer(5)`?
  - *Answer*: It always returns `false` because `new` guarantees the allocation of distinct heap objects.

#### Q5: What does short-circuit evaluation mean?
- **60-Second Answer**: In logical expressions using `&&` or `||`, short-circuiting means the JVM stops evaluating the rest of the expression as soon as the final result is guaranteed. With `&&`, if the left operand is `false`, the right operand is never executed. With `||`, if the left operand is `true`, the right is skipped.
- **Follow-up**: What is the difference between `&` and `&&` on booleans?
  - *Answer*: `&&` short-circuits. `&` is a logical operator that forces the evaluation of both sides, which can cause unexpected side effects or `NullPointerException`.

---

### Intermediate Tier (Questions 6–10)
#### Q6: How does binary numeric promotion work in expressions?
- **60-Second Answer**: During binary operations, Java promotes smaller integer types like `byte`, `short`, and `char` to `int` before evaluating the operation. If any operand is `long`, `float`, or `double`, the other operand is widened to match the highest-precision type.
- **Follow-up**: Why does `short s1 = 1; short s2 = 2; short s3 = s1 + s2;` fail to compile?
  - *Answer*: Because `s1 + s2` promotes both operands to `int` and returns an `int`. Assigning an `int` to a `short` requires an explicit cast.

#### Q7: Why does `Integer.MAX_VALUE + 1` result in a negative number without throwing an error?
- **60-Second Answer**: Java uses two's-complement arithmetic for all integral types. An `int` is a 32-bit signed integer. The binary representation of `Integer.MAX_VALUE` is `01111111...1111`. Adding 1 flips the sign bit to `10000000...0000`, which represents `Integer.MIN_VALUE` (`-2147483648`). Java does this silently for hardware performance reasons.
- **Follow-up**: How do you detect or prevent this in critical calculations?
  - *Answer*: Use methods from `java.lang.Math` like `Math.addExact()` or `Math.multiplyExact()`, which throw an `ArithmeticException` on overflow.

#### Q8: What subtle bug can happen when using the ternary operator with mixed wrapper types?
- **60-Second Answer**: The ternary operator (`? :`) enforces type compatibility across the second and third branches using binary numeric promotion. If one branch returns an `Integer` and the other returns a `Double`, Java unboxes the `Integer` to a raw `double`. If that `Integer` reference is `null`, it throws an unexpected `NullPointerException`.
- **Follow-up**: Can you give a one-line example?
  - *Answer*: `Double d = flag ? nullInteger : 1.0;` crashes at runtime with an NPE trying to call `.intValue()`.

#### Q9: What is the difference between `new BigDecimal(0.1)` and `BigDecimal.valueOf(0.1)`?
- **60-Second Answer**: `new BigDecimal(0.1)` passes the imprecise binary `double` representation directly into the constructor, creating an object with value `0.10000000000000000555...`. `BigDecimal.valueOf(0.1)` internally converts the double to its canonical String representation first using `Double.toString(0.1)`, creating an exact decimal representation of `0.1`.
- **Follow-up**: What is the most recommended way to construct a `BigDecimal`?
  - *Answer*: Pass a string literal to the constructor: `new BigDecimal("0.1")`.

#### Q10: How do switch expressions differ from traditional switch statements?
- **60-Second Answer**: Switch expressions return a value, require full branch exhaustiveness (or a `default` case), and use arrow syntax (`->`) which does not fall through. Traditional switch statements are control-flow blocks that require manual `break` statements to prevent fallthrough bugs and do not return values directly.
- **Follow-up**: How do you return a value from a multi-line block in a switch expression?
  - *Answer*: Use the `yield` keyword.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: How does the compiler handle pattern matching for switch under the hood?
- **60-Second Answer**: Starting in Java 21, pattern matching in switch allows switching on types and guards. The compiler compiles this into synthetic helper methods and `invokedynamic` calls to `typeSwitch` bootstraps. It generates type checks and branch dispatch tables that handle null checks, subtyping, and record deconstruction efficiently without sequential `if (x instanceof Y)` checks.
- **Follow-up**: Does modern switch support null cases?
  - *Answer*: Yes, `case null ->` is explicitly supported in modern switch expressions, eliminating manual null pre-checks.

#### Q12: Walk through what happens at the bytecode level during an autoboxing operation in a tight loop.
- **60-Second Answer**: Inside a loop, autoboxing generates an `invokestatic` call to `Integer.valueOf()`. For numbers outside `-128` to `127`, this executes `new Integer()`, allocating 16 bytes on the Eden generation of the heap on every iteration. This creates massive memory churn, causes CPU cache misses, and triggers high-frequency Young Generation GC pauses.
- **Follow-up**: How would you resolve this in a latency-critical application?
  - *Answer*: Keep calculations entirely on primitive types (`long`, `double`), use primitive specialized streams (`LongStream`), or use primitive collection libraries like Eclipse Collections or Agrona.

#### Q13: Explain how `Double.compare()` handles `NaN` and `-0.0` compared to standard IEEE 754 `==`.
- **60-Second Answer**: Under standard IEEE 754 rules using `==`, `NaN == NaN` is `false`, and `-0.0 == +0.0` is `true`. However, `Double.compare()` provides total ordering for sorting: it considers `Double.NaN` equal to itself and greater than all other doubles (including positive infinity), and it considers `-0.0` strictly less than `+0.0`.
- **Follow-up**: Why was this discrepancy introduced in Java?
  - *Answer*: To allow `Double` objects to satisfy the contracts of `Comparable`, `HashMap`, and `TreeSet`, which require consistent equality and ordering.

#### Q14: What is the memory footprint and CPU cache impact of an array of primitives versus an array of wrapper objects?
- **60-Second Answer**: An array of primitives (`int[]` of size 1,000) is stored as a single contiguous block of memory (about 4 KB). The CPU hardware prefetcher loads it into L1/L2 cache lines sequentially with near-zero latency. An array of wrappers (`Integer[]`) stores 1,000 object references pointing to 1,000 scattered objects across the heap (totaling ~24 KB). Accessing elements requires pointer dereferencing, causing frequent CPU cache misses.
- **Follow-up**: What JVM project aims to address this flat memory layout for custom objects?
  - *Answer*: Project Valhalla (Value Objects and primitive classes).

#### Q15: How does the Java compiler implement string concatenation with primitives, and how did it change in Java 9?
- **60-Second Answer**: In Java 8 and earlier, concatenating primitives with strings (`"Val: " + x`) compiled into `new StringBuilder().append("Val: ").append(x).toString()`. In Java 9+, JEP 280 replaced this with an `invokedynamic` call to `StringConcatFactory.makeConcatWithConstants()`. This lets the JVM optimize concatenation strategies at runtime using method handles and direct byte buffer copying without intermediate `StringBuilder` allocations.
- **Follow-Up**: Does this mean we never need `StringBuilder` in loops?
  - *Answer*: No! In loops, `invokedynamic` still evaluates once per iteration. You must still use an explicit `StringBuilder` outside the loop to avoid O(N^2) allocations.

#### Q16: What is a Value-Based Class (JEP 390), and why is synchronizing on an Integer object dangerous in multi-threaded code?
- **60-Second Answer**:
  "A Value-Based Class is an immutable class whose identity is meaningless; instances are entirely interchangeable based on their value. All primitive wrappers (`Integer`, `Double`, etc.) are value-based. Synchronizing on an `Integer` (`synchronized(count)`) is hazardous for two reasons:
  1. If the value is within the cached range (`-128` to `127`), multiple unrelated threads across the JVM share the exact same singleton instance from `IntegerCache`, leading to accidental global lock contention and cross-component deadlocks.
  2. If the value is outside the cache, autoboxing produces new distinct objects on the heap, so threads synchronize on different monitors, completely breaking mutual exclusion.
  Java 16+ emits compile and runtime warnings, and Project Valhalla will forbid synchronizing on value objects entirely."
- **Follow-up**: What exception will be thrown in future Java versions if code synchronizes on a value-based class?
  - *Answer*: `IllegalMonitorStateException`.

#### Q17: How does HotSpot compile a switch statement at the bytecode level, and what determines whether it emits `tableswitch` versus `lookupswitch`?
- **60-Second Answer**:
  "HotSpot evaluates the numerical density of the switch case keys:
  - If the case keys are **dense** (contiguous or closely clustered, e.g. 1, 2, 3, 5), the compiler emits a **`tableswitch`** instruction. It constructs a direct array of jump targets indexed by `key - low_bound`, providing an instant **$O(1)$** jump.
  - If the case keys are **sparse** (large gaps, e.g. 10, 5000, 1000000), building a continuous table would waste excessive memory. The compiler emits a **`lookupswitch`** instruction, storing a sorted table of key-offset pairs and performing an **$O(\log N)$** binary search.
  For Strings, the compiler generates a two-stage switch: first on `hashCode()`, verified with `.equals()` inside the matching bucket, followed by a dense `tableswitch` jump."
- **Follow-up**: How does Java 21 compile pattern matching for switch with sealed hierarchies?
  - *Answer*: It emits an `invokedynamic` call using `SwitchBootstraps.typeSwitch`, providing JIT-optimized dynamic type dispatch with compile-time exhaustiveness.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
Integer i1 = 100;
Integer i2 = 100;
Integer i3 = 200;
Integer i4 = 200;

System.out.println(i1 == i2);
System.out.println(i3 == i4);
```
<details>
<summary>Solution</summary>

**Output:**
```text
true
false
```
**Explanation:** 100 is within the `IntegerCache` range (`-128` to `127`), so `i1` and `i2` point to the exact same cached object reference. 200 is outside the cache, so two distinct `Integer` objects are created on the heap. `==` checks reference identity, so it returns `false`.
</details>

---

### Exercise 2:
```java
boolean flag = true;
Integer value = null;
Double fallback = 1.0;

Number output = flag ? value : fallback;
System.out.println(output);
```
<details>
<summary>Solution</summary>

**Output:**
```text
Exception in thread "main" java.lang.NullPointerException
```
**Explanation:** When one branch of a ternary operator is `Integer` and the other is `Double`, Java applies binary numeric promotion to make both branches compatible. It unboxes `value` by calling `value.intValue()` to convert it to `double`. Because `value` is `null`, this unboxing throws an immediate `NullPointerException` even though `flag` is `true`.
</details>

---

### Exercise 3:
```java
byte b = 127;
b += 1;
System.out.println(b);
```
<details>
<summary>Solution</summary>

**Output:**
```text
-128
```
**Explanation:** The compound assignment operator `+=` automatically inserts an implicit cast: `b = (byte)(b + 1)`. In two's-complement 8-bit math, `127 + 1` wraps around to `-128`.
</details>

---

### Exercise 4: The `a = a++` Evaluation Trap

```java
public class IncrementPuzzle {
    public static void main(String[] args) {
        int a = 0;
        for (int i = 0; i < 100; i++) {
            a = a++;
        }
        System.out.println("Final a: " + a);
    }
}
```

#### What does this program print, and why?
<details>
<summary><b>Solution</b></summary>

**Output**:
```text
Final a: 0
```

**Explanation**:
Per JLS §15.7 and §15.14.2, operand evaluation precedes assignment:
1. The right-hand side expression `a++` is evaluated first. Because `a++` is a postfix increment, the value of the sub-expression is the **original value of `a`** (`0`).
2. The postfix operator increments variable `a` in memory to `1`.
3. The assignment operator `=` assigns the evaluated sub-expression result (`0`) back into variable `a`, overwriting `1` with `0`.
4. This happens on every single iteration of the loop! After 100 iterations, `a` remains `0`.
- **Rule**: Never assign the result of a postfix increment back into the same variable (`a = a++`). Write `a++;` on its own statement line.
</details>

---

### Exercise 5: Short-Circuiting vs Non-Short-Circuiting Side Effects

Predict the output of the following evaluation snippet:

```java
public class ShortCircuitPuzzle {
    public static void main(String[] args) {
        int a = 0;
        int b = 0;
        boolean result1 = (++a > 0) || (++b > 0);
        System.out.println("a=" + a + ", b=" + b + ", res1=" + result1);

        boolean result2 = (++a > 5) & (++b > 0);
        System.out.println("a=" + a + ", b=" + b + ", res2=" + result2);
    }
}
```

#### What does this program print?
<details>
<summary><b>Solution</b></summary>

**Output**:
```text
a=1, b=0, res1=true
a=2, b=1, res2=false
```

**Explanation**:
1. In `(++a > 0) || (++b > 0)`:
   - `++a` increments `a` from `0` to `1`. `1 > 0` is `true`.
   - Because `||` is a **short-circuit** operator, since the left-hand operand is `true`, the entire expression evaluates to `true` without evaluating the right operand. `++b` is skipped; `b` remains `0`.
2. In `(++a > 5) & (++b > 0)`:
   - `++a` increments `a` from `1` to `2`. `2 > 5` is `false`.
   - Because `&` is a **bitwise/logical non-short-circuit** operator, both operands are unconditionally evaluated.
   - `++b` is evaluated, incrementing `b` from `0` to `1` (`1 > 0` is `true`).
   - `false & true` evaluates to `false`.
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"Autoboxing has no performance penalty because the JVM optimizes it away with JIT."*
  - **Correction**: Escape analysis can eliminate wrapper allocations only if the object does not escape the current method frame. When wrappers are passed into collections, maps, or generic boundaries, escape analysis cannot eliminate them, causing heap allocations and GC pressure.
- **Candidate Claim**: *"Using `BigDecimal(double)` is safe as long as the double has few decimal digits."*
  - **Correction**: Completely wrong. `0.1` cannot be represented in binary floating-point. `new BigDecimal(0.1)` immediately creates `0.1000000000000000055511151231257827021181583404541015625`. You must use `BigDecimal.valueOf(double)` or `new BigDecimal(String)`.
- **Candidate Claim**: *"Switch statements are just syntactic sugar for chained `if-else` blocks."*
  - **Correction**: Traditional integer/enum switches compile to `tableswitch` (O(1) direct offset lookup) or `lookupswitch` (O(log N) binary search). Modern switches on types compile into `invokedynamic` call sites. They are much more efficient than chained `if-else` blocks.

---

## 14. Revision Box

1. Java has 8 primitives: `byte`, `short`, `int`, `long`, `float`, `double`, `char`, `boolean`.
2. `IntegerCache` caches values from `-128` to `127`. Never compare wrapper classes with `==`; always use `.equals()`.
3. Floating-point types (`float`, `double`) use IEEE 754 binary fractions; never use them for currency. Use `BigDecimal`.
4. Always construct `BigDecimal` using `BigDecimal.valueOf(val)` or `new BigDecimal("string")`, never `new BigDecimal(double)`.
5. Java integer overflow wraps around silently in two's complement. Use `Math.addExact()` to catch overflows.
6. The ternary operator unboxes operands when mixing types, easily triggering unexpected `NullPointerException` errors.
7. Compound assignments (`+=`, `-=`) insert hidden casts, hiding overflow and truncation bugs.
8. Modern switch expressions (`->`) are exhaustive, prevent accidental fallthrough, and return values using `yield`.

### Rapid-Fire 10-Item Recall Checklist
1. **8 Primitive Types**: `byte` (8b), `short` (16b), `char` (16b unsigned), `int` (32b), `long` (64b), `float` (32b), `double` (64b), `boolean` (4b standalone, 1b array).
2. **Flyweight IntegerCache**: Caches `-128` to `127` via `Integer.valueOf()`; upper bound tunable with `-XX:AutoBoxCacheMax`.
3. **Strict Left-to-Right Evaluation**: Operands are evaluated strictly left-to-right before operator precedence binds expressions.
4. **Binary Numeric Promotion**: Any binary arithmetic on `byte`, `short`, or `char` unconditionally promotes both operands to 32-bit `int`.
5. **Compound Assignment Cast**: `s += 1` desugars to `s = (short)(s + 1)`, silently masking numeric overflow without compile errors.
6. **Ternary Unboxing Trap**: Mixed primitive and wrapper branches unbox the wrapper to a common numeric type, throwing runtime NPE if null.
7. **Switch Bytecode Dispatch**: HotSpot generates `tableswitch` ($O(1)$ jump array) for dense keys and `lookupswitch` ($O(\log N)$ binary search) for sparse keys.
8. **BigDecimal Construction**: Always use `BigDecimal.valueOf(double)` or `new BigDecimal(String)`; never pass raw `double` to `new BigDecimal()`.
9. **Pattern Dominance**: Placing a supertype pattern before a subtype pattern causes a compile-time unreachable code error.
10. **Value-Based Synchronization**: Never synchronize on wrapper objects; Java 16+ warns and Project Valhalla will forbid it with `IllegalMonitorStateException`.

---

## 15. Sources
- **JLS Chapter 4**: Types, Values, and Variables (Oracle Java SE Specification).
- **JLS Chapter 5**: Conversions and Contexts (Numeric Promotion & Autoboxing).
- **JLS Chapter 15**: Expressions (Ternary Operator Semantics §15.25).
- **JEP 361**: Switch Expressions (JDK 14).
- **JEP 441**: Pattern Matching for switch (JDK 21).
- **Joshua Bloch**: *Effective Java (3rd Edition)*, Item 61 ("Prefer primitive types to boxed primitives").
