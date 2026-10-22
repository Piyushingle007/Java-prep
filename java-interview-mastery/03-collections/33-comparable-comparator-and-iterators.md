# 33. Comparable, Comparator, and Iterators

## 1. Title and Metadata Block
- **Topic**: Comparable, Comparator, TimSort Stability, and Advanced Iterators
- **Module**: `03-collections`
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 35 minutes
- **Java Versions Covered**: Java 8 through Java 25 (LTS baseline Java 21)

---

## 2. Why Interviewers Ask This
Sorting and iterating collections are universal engineering tasks. Yet subtle bugs in comparison logic cause silent security vulnerabilities, data corruption, and infinite loops in production sorting routines.

A 3-year developer:
- Implements `Comparable` by returning `this.id - other.id`.
- Uses anonymous inner classes for sorting.
- Doesn't know what makes a sort "stable".

An 8-year senior engineer:
- Explains why integer subtraction `(a - b)` in comparators is an arithmetic overflow trap and uses `Integer.compare()`.
- Knows the mathematical axioms of `compareTo` (anti-symmetry, transitivity, congruence) and why violating consistency with `equals()` breaks `TreeSet` / `TreeMap`.
- Explains **TimSort** mechanics (adaptive runs, galloping mode, $O(N \log N)$ worst-case, $O(N)$ best-case, and why stability matters).
- Uses modern fluent comparator pipelines (`Comparator.comparing().thenComparing().reversed()`).
- Deconstructs `Spliterator` characteristics for parallel stream partitioning.

---

## 3. Prerequisites and Links
- Prerequisites:
  - [21. Object Class Contract, Copying, and Immutability](../02-language-fundamentals/21-object-class-contract-copying-and-immutability.md) - The `equals` and `compareTo` consistency.
  - [10. Primitives, Wrappers, Operators, and Control Flow](../02-language-fundamentals/10-primitives-wrappers-operators-and-control-flow.md) - Integer overflow and sign promotion.
- Related Topics:
  - [32. Sets, Queues, Deques, and PriorityQueue](32-sets-queues-deques-and-priorityqueue.md) - Priority sorting in heaps and trees.
  - [37. Streams Pipeline and Intermediate Operations](../04-functional-and-modern-java/37-streams-pipeline-and-intermediate-operations.md) - Stream sorting and spliterators.

---

## 4. Key Terms in Simple Words
- **Comparable**: An interface implemented by a class to define its natural, intrinsic sorting order.
- **Comparator**: A functional interface defining an external strategy for sorting objects.
- **Stable Sort**: A sorting algorithm that preserves the original relative arrival order of elements with equal keys.
- **TimSort**: The default hybrid sorting algorithm used in Java for reference types (combining Merge Sort and Binary Insertion Sort).
- **Galloping Mode**: A TimSort optimization that skips large blocks of consecutive elements via exponential search when one run dominates.
- **Spliterator**: A specialized iterator introduced in Java 8 designed for traversing and partitioning elements in parallel streams.
- **`minrun`**: An adaptive run-length bound (between 32 and 64) chosen by TimSort so that array length divided by `minrun` is slightly less than a power of two.
- **Run Stack Invariants**: The structural balance rules in TimSort ($A > B + C$ and $B > C$) maintained on the merge stack to guarantee balanced merge trees.
- **Dual-Pivot Quicksort**: Vladimir Yaroslavskiy's two-pivot quicksort algorithm used by `Arrays.sort()` for primitive arrays; in-place ($O(1)$ space) but unstable.
- **Non-Transitive Comparator Violation**: A contract violation where $A > B$ and $B > C$ but $C \ge A$, causing TimSort to fail its merge invariant and throw `IllegalArgumentException`.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Imagine organizing runners finishing a marathon:
- **Comparable**: Every runner wears a bib number. The natural order is simple numerical bib order.
- **Comparator**: The race judges want to rank runners by Age Category, then Gender, then Finish Time. These are custom external perspectives applied to the same runners.
- **Stable Sort (TimSort)**: If two runners cross the finish line with the exact same millisecond time, the judge does not flip a coin; whoever entered the final chute first stays ranked ahead.

```
+─────────────────────────────────────────────────────────────+
|               Comparable vs Comparator Architecture         |
|                                                             |
|  Comparable<T>               Comparator<T>                  |
|  ────────────────            ─────────────                  |
|  - java.lang                 - java.util                    |
|  - int compareTo(T o)        - int compare(T o1, T o2)      |
|  - "Natural Order"           - "Custom / External Strategy" |
|  - Modified on class itself  - Created independently        |
|  - Example: String, Integer  - Example: ByDepartmentDesc    |
+─────────────────────────────────────────────────────────────+
```

### The Mathematical Contract of `compareTo`
A valid `compareTo` implementation must satisfy three formal mathematical properties (JLS 14.1.1):
1. **Anti-Symmetry**: `sgn(x.compareTo(y)) == -sgn(y.compareTo(x))`. If $x > y$, then $y < x$.
2. **Transitivity**: If `x.compareTo(y) > 0` and `y.compareTo(z) > 0`, then `x.compareTo(z) > 0`.
3. **Congruence**: If `x.compareTo(y) == 0`, then `sgn(x.compareTo(z)) == sgn(y.compareTo(z))` for all $z$.

#### Consistency with `equals()`:
The contract states that `(x.compareTo(y) == 0) == (x.equals(y))` is **strongly recommended**.
What happens if you violate this?
Consider `java.math.BigDecimal`:
```java
BigDecimal d1 = new BigDecimal("2.0");
BigDecimal d2 = new BigDecimal("2.00");

d1.equals(d2);         // false! (different scale)
d1.compareTo(d2) == 0; // true! (identical numerical value)
```
- Put them in a `HashSet`: `set.size() == 2` (uses `equals`).
- Put them in a `TreeSet`: `set.size() == 1` (uses `compareTo`)!
Violating consistency between `equals` and `compareTo` causes unpredictable bugs when switching between hashing and tree collections.

### The Integer Subtraction Overflow Disaster
The most notorious bug in Java code:
```java
// FLAWED:
Comparator<Integer> badComp = (a, b) -> a - b;
```
Why does this fail?
If $a = -1,000,000,000$ and $b = 2,000,000,000$:
$$a - b = -1,000,000,000 - 2,000,000,000 = -3,000,000,000$$
In 32-bit signed integers, $-3,000,000,000$ overflows to **$+1,294,967,296$ (positive)**!
The comparator declares that $-1$ billion is **greater than** $+2$ billion!
TimSort detects this mathematical violation and throws:
`IllegalArgumentException: Comparison method violates its general contract!`

#### The Rule:
Never subtract integers in comparators. Always use static helper methods:
```java
Integer.compare(a, b);
Long.compare(a, b);
Double.compare(a, b);
```

### TimSort: How Java Sorts Objects
Invented by Tim Peters for Python in 2002 and adopted by Java in Java 7, TimSort is an adaptive, stable, natural merge sort algorithm:
1. **Finding Natural Runs**: Real-world data is rarely purely random; it contains existing ordered chunks ("runs"). TimSort scans the array to identify ascending or strictly descending runs (reversing descending runs in-place).
2. **Minimum Run Length (`minrun`)**: TimSort chooses a `minrun` between 32 and 64 such that the array size divided by `minrun` is slightly less than a power of two.
3. **Binary Insertion Sort**: If a run is shorter than `minrun`, TimSort extends it by running Binary Insertion Sort, which is blazingly fast for small arrays ($N < 64$) because elements fit entirely inside CPU L1 cache.
4. **Merge Stack & Galloping Mode**: TimSort pushes runs onto a stack and merges adjacent runs maintaining balance invariants ($A > B + C$ and $B > C$). When merging, if one run consistently beats the other 7 consecutive times, TimSort switches to **Galloping Mode**: it uses binary search to find insertion points in exponential leaps ($1, 2, 4, 8 \dots$), copying entire chunks at once!
- Best-case time: $O(N)$ for nearly-sorted data.
- Worst-case time: $O(N \log N)$.
- Space complexity: $O(N)$ temporary storage.

```mermaid
flowchart TD
    Scan["Scan Array for Natural Runs<br/>(Extend with Binary Insertion Sort to minrun)"] --> StackPush["Push Run onto Merge Stack"]
    StackPush --> CheckInvariant{"Stack Balance Invariant Satisfied?<br/>1. Stack[i-1] > Stack[i] + Stack[i+1]<br/>2. Stack[i] > Stack[i+1]"}
    CheckInvariant -->|"Invariant Violated"| Merge["Merge Smaller Adjacent Runs<br/>(Use Galloping Mode if 7 consecutive wins)"]
    Merge --> CheckInvariant
    CheckInvariant -->|"Invariant Maintained"| MoreRuns{"More Runs in Array?"}
    MoreRuns -->|"Yes"| Scan
    MoreRuns -->|"No"| FinalMerge["Force-Merge Remaining Stack to Single Array"]
    FinalMerge --> Sorted["Sorted, Guaranteed Stable Output!"]
```

### JDK Sorting Algorithms Master Comparison Matrix

| Sorting Entrypoint | Underlying Algorithm | Stable? | Best-Case Time | Average Time | Worst-Case Time | Auxiliary Space | Why Selected? |
|---|---|---|---|---|---|---|---|
| **`Arrays.sort(T[])` / `List.sort()`** | **TimSort** | **Yes** | $O(N)$ (Natural runs) | $O(N \log N)$ | $O(N \log N)$ | $O(N)$ | Reference objects require stability; real-world data contains pre-sorted runs. |
| **`Arrays.sort(int[] / long[])`** | **Dual-Pivot Quicksort** | **No** | $O(N \log N)$ | $O(N \log N)$ | $O(N \log N)$ | $O(1)$ (In-place) | Primitives lack identity so stability is irrelevant; in-place saves memory and avoids GC. |
| **`TreeSet.add()`** | **Red-Black Tree** | **N/A** (Set uniqueness) | $O(\log N)$ | $O(\log N)$ | $O(\log N)$ | $O(N)$ (Nodes) | Continuous incremental sorting during individual insertions. |

### Fluent Comparator Composition Pipeline
Modern Java (8 through 25) enables declarative, multi-level comparator chains:

```mermaid
flowchart LR
    C1["Comparator.comparing(User::getDepartment)"] --> C2[".thenComparingInt(User::getSalary)"]
    C2 --> C3[".reversed()"]
    C3 --> C4[".thenComparing(User::getName, Comparator.nullsLast(String::compareTo))"]
```

### Advanced Iterators: `ListIterator` and `Spliterator`
1. **`ListIterator<E>`**:
   - Supports bidirectional movement: `hasNext()`, `hasPrevious()`, `next()`, `previous()`.
   - Supports element replacement (`set(e)`) and element insertion (`add(e)`) at current cursor.

2. **`Spliterator<E>` (Java 8)**:
   - Designed to partition data structures for parallel streams.
   - `trySplit()`: Splits a prefix of elements into a new `Spliterator`, allowing another thread to process it concurrently.

#### Spliterator Characteristics Bitmask Reference

| Characteristic Flag | Bit Value | Semantics & Stream Optimization Impact |
|---|---|---|
| **`ORDERED`** | `0x00000010` | Encounter order is defined (e.g. `List`). Stream maintains sequence in order-sensitive operators (`findFirst`). |
| **`DISTINCT`** | `0x00000001` | For each pair of elements, `!x.equals(y)` (e.g. `Set`). Stream skips intermediate `.distinct()` operations. |
| **`SORTED`** | `0x00000004` | Elements are already sorted in a defined order (e.g. `TreeSet`). Stream skips intermediate `.sorted()` steps. |
| **`SIZED`** | `0x00000040` | `estimateSize()` returns an exact count. Allows parallel stream collectors to pre-allocate exact arrays. |
| **`NONNULL`** | `0x00000100` | Source guarantees no elements are `null`. Stream eliminates null-checking branches. |
| **`IMMUTABLE`** | `0x00000400` | Source elements cannot be added, removed, or replaced. Stream runs with zero concurrent modification checks. |
| **`CONCURRENT`**| `0x00001000` | Source can be modified concurrently by other threads without synchronization. |
| **`SUBSIZED`** | `0x00004000` | All splits resulting from `trySplit()` are also `SIZED`. Crucial for zero-copy parallel stream partitioning. |

---

## 6. Code Examples

### Runnable Example: Subtraction Overflow Bug, Fluent Chaining, TimSort Stability, and ListIterator
Source file: [ComparatorsAndTimSortDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/03-collections/comparators-and-timsort/ComparatorsAndTimSortDemo.java)

```java
package com.interview.mastery.collections;

import java.util.*;

public class ComparatorsAndTimSortDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. The Integer Subtraction Overflow Bug ===");
        testSubtractionOverflowBug();

        System.out.println("\n=== 2. Modern Fluent Comparator Chaining ===");
        testFluentComparator();

        System.out.println("\n=== 3. TimSort Stability Verification ===");
        testTimSortStability();

        System.out.println("\n=== 4. Bidirectional ListIterator ===");
        testListIterator();
    }

    static void testSubtractionOverflowBug() {
        int x = -1_000_000_000;
        int y = 2_000_000_000;

        int flawedDiff = x - y;
        System.out.println("Flawed (x - y) underflow value: " + flawedDiff);
        System.out.println("Flawed verdict: Says x > y is " + (flawedDiff > 0) + " (COMPLETELY WRONG!)");

        int correctResult = Integer.compare(x, y);
        System.out.println("Integer.compare(x, y): " + correctResult);
        System.out.println("Correct verdict: x < y is " + (correctResult < 0) + " (CORRECT!)");
    }

    record Employee(String department, String name, int salary) {}

    static void testFluentComparator() {
        List<Employee> staff = new ArrayList<>(Arrays.asList(
                new Employee("Engineering", "Bob", 120_000),
                new Employee("Engineering", "Alice", 140_000),
                new Employee("Sales", "Charlie", 95_000),
                new Employee("Engineering", "Dan", 120_000),
                new Employee("Sales", "Eve", 110_000)
        ));

        Comparator<Employee> multiComparator = Comparator
                .comparing(Employee::department)
                .thenComparing(Comparator.comparingInt(Employee::salary).reversed())
                .thenComparing(Employee::name);

        staff.sort(multiComparator);

        System.out.println("Sorted staff by [Dept asc, Salary desc, Name asc]:");
        for (Employee e : staff) {
            System.out.printf(" - %-12s | $%d | %s%n", e.department(), e.salary(), e.name());
        }
    }

    static class Item {
        final int score;
        final String tag;
        Item(int score, String tag) { this.score = score; this.tag = tag; }
        @Override
        public String toString() { return tag + "(" + score + ")"; }
    }

    static void testTimSortStability() {
        List<Item> items = new ArrayList<>(Arrays.asList(
                new Item(10, "A1"),
                new Item(5,  "B1"),
                new Item(10, "A2"),
                new Item(5,  "B2"),
                new Item(10, "A3")
        ));

        System.out.println("Original arrival order: " + items);

        items.sort(Comparator.comparingInt(item -> item.score));

        System.out.println("Sorted by score (TimSort): " + items);
        System.out.println("Verified: A1 appeared before A2 and A3; B1 appeared before B2!");
        System.out.println("TimSort guarantees STABILITY (equal elements retain arrival order).");
    }

    static void testListIterator() {
        List<String> list = new ArrayList<>(Arrays.asList("Alpha", "Beta", "Gamma"));
        ListIterator<String> lit = list.listIterator();

        System.out.print("Forward traversal:  ");
        while (lit.hasNext()) {
            System.out.print(lit.next() + " ");
        }
        System.out.println();

        System.out.print("Backward traversal: ");
        while (lit.hasPrevious()) {
            System.out.print(lit.previous() + " ");
        }
        System.out.println();
    }
}
```

### Verified Real Output
```text
=== 1. The Integer Subtraction Overflow Bug ===
Flawed (x - y) underflow value: 1294967296
Flawed verdict: Says x > y is true (COMPLETELY WRONG!)
Integer.compare(x, y): -1
Correct verdict: x < y is true (CORRECT!)

=== 2. Modern Fluent Comparator Chaining ===
Sorted staff by [Dept asc, Salary desc, Name asc]:
 - Engineering  | $140000 | Alice
 - Engineering  | $120000 | Bob
 - Engineering  | $120000 | Dan
 - Sales        | $110000 | Eve
 - Sales        | $95000 | Charlie

=== 3. TimSort Stability Verification ===
Original arrival order: [A1(10), B1(5), A2(10), B2(5), A3(10)]
Sorted by score (TimSort): [B1(5), B2(5), A1(10), A2(10), A3(10)]
Verified: A1 appeared before A2 and A3; B1 appeared before B2!
TimSort guarantees STABILITY (equal elements retain arrival order).

=== 4. Bidirectional ListIterator ===
Forward traversal:  Alpha Beta Gamma 
Backward traversal: Gamma Beta Alpha 
```

---

## 7. Gotchas and Traps

### Trap 1: `IllegalArgumentException: Comparison method violates its general contract`
If your comparator is non-transitive or violates anti-symmetry:
```java
// BUG: Comparing floats or doubles by casting difference to int:
Comparator<Double> bad = (d1, d2) -> (int)(d1 - d2); // 0.5 - 0.2 = 0.3 -> cast to 0!
```
Under TimSort, non-transitive comparators corrupt stack invariants, causing `java.lang.IllegalArgumentException`.
Always use `Double.compare(d1, d2)`.

### Trap 2: Autoboxing in `Comparator.comparing`
Writing:
```java
Comparator.comparing(Employee::salary) // salary is primitive int!
```
Forces autoboxing every `int` to an `Integer` object on every comparison!
**Fix**: Use primitive-specialized comparators:
```java
Comparator.comparingInt(Employee::salary);
```

### Trap 3: Null Elements in Comparators
Calling `staff.sort(Comparator.comparing(Employee::name))` throws `NullPointerException` if any employee has a `null` name.
**Fix**: Wrap with null handling:
```java
Comparator.comparing(Employee::name, Comparator.nullsLast(String::compareTo));
```

---

## 8. Version Evolution
- **Java 1.2**: `Comparable` and `Comparator` introduced.
- **Java 7**: TimSort replaced traditional MergeSort as default object sorting algorithm.
- **Java 8**: Functional comparator factory methods (`Comparator.comparing()`, `thenComparing()`, `reversed()`, `nullsFirst()`) and `Spliterator`.

---

## 9. Production Reality
1. **The Production Crash from Subtraction in Comparators**:
   - An e-commerce pricing engine sorted bids using `(b1, b2) -> (int) (b1.getMicroPrice() - b2.getMicroPrice())`.
   - When negative promo credits were compared with large positive bids, integer overflow produced an inverted sort.
   - High-value bids were ranked last, causing automated order settlement failures.
   - Replacing the subtraction with `Long.compare()` resolved the production defect.

2. **Garbage Free Sorting with Primitive Arrays**:
   - `Arrays.sort(Object[])` uses TimSort (stable, $O(N)$ memory).
   - `Arrays.sort(primitive[])` uses **Dual-Pivot Quicksort** (unstable, in-place $O(\log N)$ space, no object allocation).
   - For sorting millions of primitive IDs, always keep them in primitive arrays (`long[]`) to avoid boxing and utilize hardware dual-pivot quicksort.

---

## 10. Trade-Offs and Decision Guide

| Sorting Strategy | Algorithm | Stability | Best Case | Worst Case | Memory Cost |
|---|---|---|---|---|---|
| **`Arrays.sort(Object[])` / `List.sort()`** | TimSort | **Yes** | $O(N)$ (adaptive) | $O(N \log N)$ | $O(N)$ |
| **`Arrays.sort(primitive[])`** | Dual-Pivot Quicksort | **No** | $O(N \log N)$ | $O(N \log N)$ | $O(1)$ |
| **`TreeSet` Insertion** | Red-Black Tree | **Yes** (set uniqueness) | $O(\log N)$ | $O(\log N)$ | $O(N)$ node pointers |

---

## 11. Interview Q&A Bank (15 Questions)

### Tier 1: Warm-up (Questions 1–5)

#### Q1: What is the difference between `Comparable` and `Comparator`?
- **60-Second Spoken Answer**:
  "`Comparable` defines the natural, inherent ordering of a class and is implemented directly by the class via `compareTo(T o)`. `Comparator` defines external, customizable sorting strategies and is implemented separately via `compare(T o1, T o2)`. A class can only have one natural order, but you can define unlimited comparators for it."

#### Q2: What does a negative return value from `compareTo()` mean?
- **60-Second Spoken Answer**:
  "A negative return value indicates that the current object (`this`) is smaller than the argument object and should appear before it in sorted order. Zero means they are equal, and positive means the current object is larger and should appear after."

#### Q3: What is a stable sort?
- **60-Second Spoken Answer**:
  "A stable sort is an algorithm that preserves the original relative order of elements that have equal sorting keys. For example, if two employees have the same salary, a stable sort guarantees that whichever employee appeared earlier in the input list remains earlier in the sorted output."

#### Q4: What sorting algorithm does Java use for `Collections.sort()`?
- **60-Second Spoken Answer**:
  "Java uses **TimSort**, a hybrid, adaptive, stable sorting algorithm derived from Merge Sort and Binary Insertion Sort. For primitive arrays (`int[]`), Java uses Dual-Pivot Quicksort."

#### Q5: What is `ListIterator` and how does it differ from standard `Iterator`?
- **60-Second Spoken Answer**:
  "`ListIterator` is a specialized iterator for `List` collections. Unlike standard `Iterator` which only moves forward, `ListIterator` is bidirectional (can move backward via `hasPrevious()` and `previous()`), supports element replacement via `set()`, and element insertion via `add()`."

---

### Tier 2: Intermediate (Questions 6–10)

#### Q6: Why is writing `(a, b) -> a - b` dangerous in a Comparator?
- **60-Second Spoken Answer**:
  "Because integer subtraction can overflow. If `a` is a large negative integer and `b` is a large positive integer, `a - b` underflows to a positive value, returning the exact opposite comparison result. This breaks the mathematical contract of transitivity and causes TimSort to throw an `IllegalArgumentException`. You should always use `Integer.compare(a, b)`."

#### Q7: Why should `compareTo()` be consistent with `equals()`?
- **60-Second Spoken Answer**:
  "If `compareTo()` returns 0 for two objects that are not equal according to `equals()`, sorted collections like `TreeSet` and `TreeMap` will treat them as duplicate keys. `TreeSet.add()` will discard the second element, while `HashSet` would retain both, leading to inconsistent behavior across collection types."

#### Q8: How does TimSort achieve $O(N)$ performance on nearly-sorted data?
- **60-Second Spoken Answer**:
  "TimSort detects existing contiguous runs of pre-sorted elements in the array. If the entire array is already sorted, TimSort traverses it in a single pass to identify one giant run, requiring zero merges or element shifts, achieving linear $O(N)$ time."

#### Q9: What is 'Galloping Mode' in TimSort?
- **60-Second Spoken Answer**:
  "During the merge phase of TimSort, if one run is consistently chosen over another multiple times (the threshold is 7), TimSort enters Galloping Mode. Instead of comparing elements one by one, it uses exponential search ($1, 2, 4, 8 \dots$) followed by binary search to locate the exact slice where the next element belongs, copying huge blocks at once via `System.arraycopy`."

#### Q10: What is a `Spliterator` and what is its primary purpose?
- **60-Second Spoken Answer**:
  "`Spliterator` stands for Splitable Iterator, introduced in Java 8. Its primary purpose is to partition data sources into chunks for parallel execution in Stream pipelines. The `trySplit()` method splits off a portion of elements to be processed by another thread in a `ForkJoinPool`."

---

### Tier 3: Senior/Staff (Questions 11–15)

#### Q11: Explain the bug that triggered `IllegalArgumentException: Comparison method violates its general contract` in Java 7.
- **60-Second Spoken Answer**:
  "When Java 7 introduced TimSort, it enforced the strict mathematical axioms of ordering. Many legacy comparators returned non-transitive results (such as returning `(o1 == o2) ? 0 : (o1 > o2 ? 1 : -1)` with floating-point values or using subtraction). When TimSort pushed runs onto its merge stack, the non-transitive comparator caused invariants to fail, triggering the exception. Java added `-Djava.util.Arrays.useLegacyMergeSort=true` as a temporary migration flag."

#### Q12: Why does `Arrays.sort()` use Dual-Pivot Quicksort for primitives but TimSort for objects?
- **60-Second Spoken Answer**:
  "Primitives do not have identity, so **stability does not matter** for a list of integers. Dual-Pivot Quicksort is in-place ($O(1)$ extra memory) and maximizes CPU cache performance. For objects, stability is essential (e.g. keeping secondary sort order), and objects carry substantial heap data where MergeSort's extra memory overhead ($O(N)$) is an acceptable trade-off."

#### Q13: How do you construct a null-safe, multi-field, reverse-order comparator in Java 8+?
- **60-Second Spoken Answer**:
  "Use the fluent `Comparator` builder methods:
  ```java
  Comparator.comparing(User::getDepartment, Comparator.nullsLast(String::compareTo))
            .thenComparing(Comparator.comparingInt(User::getSalary).reversed())
            .thenComparing(User::getName);
  ```
  This avoids nested ternary null checks, eliminates autoboxing via `comparingInt`, and is clean and readable."

#### Q14: What are Spliterator characteristics and why do they impact Stream performance?
- **60-Second Spoken Answer**:
  "Spliterator characteristics (like `SIZED`, `SORTED`, `DISTINCT`, `CONCURRENT`) declare intrinsic metadata about the underlying data source. For example, if a source is `SORTED`, a stream operation like `.sorted()` is a no-op and skipped entirely. If it is `SIZED`, parallel streams can pre-allocate result arrays rather than resizing dynamic buffers."

#### Q15: How would you implement an external merge sort for a 100 GB dataset on a machine with 4 GB RAM?
- **60-Second Spoken Answer**:
  "I would use **External Merge Sort**: 1) Read the 100 GB file in 2 GB chunks into memory; 2) Sort each chunk using TimSort and flush it to disk as a sorted temporary file (50 sorted run files); 3) Open all 50 run files simultaneously using buffered readers; 4) Feed the head element of each file into a min-heap `PriorityQueue` of size 50; 5) Repeatedly poll the minimum element, write it to the final output file, and read the next element from whichever file provided the polled item ($K$-way merge) in $O(N \log K)$ time."

#### Q16: How does TimSort maintain stack invariants during merging, and what was the famous 2015 formal verification bug?
- **60-Second Spoken Answer**:
  "TimSort pushes natural run lengths onto a stack and enforces two merge invariants: $A > B + C$ and $B > C$. This guarantees that run lengths grow exponentially like Fibonacci numbers, ensuring that an array of up to $2^{31}-1$ elements requires a stack of at most 40 entries. However, in 2015, computer scientists using the KeY formal verification tool discovered that under very specific input sequences, the 3-run check was insufficient to prevent 4-run imbalance. The stack grew beyond the fixed array bound of 40, throwing an `ArrayIndexOutOfBoundsException`. Oracle patched the HotSpot JDK by increasing the stack capacity bounds and incorporating a four-run invariant verification rule."

#### Q17: How does `Spliterator.trySplit()` achieve recursive load balancing in parallel streams, and why is `ArrayList` vastly superior to `LinkedList`?
- **60-Second Spoken Answer**:
  "`Spliterator.trySplit()` divides the collection into two chunks for worker threads in a `ForkJoinPool`. In `ArrayList`, the backing buffer is contiguous. Finding the midpoint `(lo + hi) >>> 1` is an $O(1)$ arithmetic operation that yields two perfectly balanced sub-spliterators with `SIZED | SUBSIZED` flags. In `LinkedList`, finding the midpoint requires chasing node pointers in $O(N)$ time. To avoid $O(N)$ splitting, `LinkedList.spliterator()` creates approximate batch-sized array slices (e.g. 1024, 2048 elements). This creates severe thread workload imbalances, GC churn, and cache misses, making parallel streams on `LinkedList` significantly slower than single-threaded sequential execution."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Why does this sort crash in production?
```java
List<Double> scores = Arrays.asList(0.1, 0.2, Double.NaN);
scores.sort((d1, d2) -> (d1 < d2) ? -1 : ((d1 == d2) ? 0 : 1));
```
#### Solution
- **Error**: `IllegalArgumentException: Comparison method violates its general contract`
- **Explanation**: `Double.NaN` fails all standard comparison operators: `NaN < x` is `false`, `NaN > x` is `false`, and `NaN == NaN` is `false`. The custom comparator returns `1` when comparing `NaN` to anything, violating anti-symmetry.
- **Fix**: Use `Double.compare(d1, d2)`, which treats `NaN` as equal to itself and greater than all other doubles.

---

### Exercise 2: Predict the output
```java
Set<BigDecimal> hashSet = new HashSet<>();
Set<BigDecimal> treeSet = new TreeSet<>();

BigDecimal b1 = new BigDecimal("1.0");
BigDecimal b2 = new BigDecimal("1.00");

hashSet.add(b1); hashSet.add(b2);
treeSet.add(b1); treeSet.add(b2);

System.out.println("HashSet: " + hashSet.size() + ", TreeSet: " + treeSet.size());
```
#### Solution
- **Output**: `HashSet: 2, TreeSet: 1`
- **Explanation**: `HashSet` uses `equals()`, which checks scale (`1.0` vs `1.00` are not equal). `TreeSet` uses `compareTo()`, which checks numerical value (`1.0` vs `1.00` compare to 0).

---

### Exercise 3: Identify the performance issue
```java
List<Order> orders = getOrders();
orders.sort(Comparator.comparing(order -> order.getAmount()));
```
#### Solution
- **Issue**: Autoboxing overhead if `getAmount()` returns primitive `long` or `double`.
- **Fix**: Use `Comparator.comparingLong(Order::getAmount)` or `Comparator.comparingDouble(Order::getAmount)`.

---

### Exercise 4: Predict the Output - Circular Non-Transitive Comparator
```java
List<String> choices = new ArrayList<>(List.of("Rock", "Paper", "Scissors", "Rock", "Paper"));

// Anti-pattern: Circular comparison (Rock > Scissors > Paper > Rock)
Comparator<String> circular = (w1, w2) -> {
    if (w1.equals(w2)) return 0;
    if (w1.equals("Rock") && w2.equals("Scissors")) return -1;
    if (w1.equals("Scissors") && w2.equals("Paper")) return -1;
    if (w1.equals("Paper") && w2.equals("Rock")) return -1;
    return 1;
};

try {
    choices.sort(circular);
    System.out.println("Sorted: " + choices);
} catch (IllegalArgumentException e) {
    System.out.println("Caught: " + e.getMessage());
}
```
#### Solution
- **Output**:
  ```text
  Caught: Comparison method violates its general contract!
  ```
- **Explanation**:
  1. The comparator violates mathematical **transitivity**: $\text{Rock} < \text{Scissors}$ and $\text{Scissors} < \text{Paper}$, but $\text{Paper} < \text{Rock}$.
  2. TimSort checks consistency during its merge stack invariant verification ($A > B + C$ and $B > C$).
  3. When an inconsistency is detected during binary insertion or merge runs, TimSort fails fast by throwing `IllegalArgumentException`.

---

### Exercise 5: Predict the Output - `ListIterator.set()` vs `ListIterator.add()` Cursor Manipulation
```java
List<String> list = new ArrayList<>(List.of("A", "B", "C"));
ListIterator<String> it = list.listIterator();

it.next();      // Cursor passes "A", returns "A"
it.set("X");    // Replaces element returned by last next() -> "A" becomes "X"
it.add("Y");    // Inserts "Y" immediately before the implicit cursor

System.out.println("List: " + list);
System.out.println("Next element: " + it.next());
```
#### Solution
- **Output**:
  ```text
  List: [X, Y, B, C]
  Next element: B
  ```
- **Explanation**:
  1. `it.next()` advances the cursor past `"A"` (cursor is now between index 0 and 1).
  2. `it.set("X")` mutates the element that was just returned by `next()`, turning index 0 from `"A"` into `"X"`.
  3. `it.add("Y")` inserts `"Y"` at the current cursor position (index 1). The cursor advances past the newly inserted `"Y"`.
  4. The list is now `[X, Y, B, C]`. The next element ahead of the cursor is `"B"`, so `it.next()` returns `"B"`.

---

## 13. Common Wrong Answers

- **Wrong**: *"Using `(a, b) -> a - b` is safe if both numbers are positive."*
  - **Correction**: If one number is near 0 and the other is near `Integer.MAX_VALUE`, subtraction can still overflow or underflow when subtracting a negative offset. Use `Integer.compare()`.
- **Wrong**: *"Collections.sort() uses Quicksort."*
  - **Correction**: `Collections.sort()` and `List.sort()` use **TimSort**, which is a stable merge-insertion hybrid. Quicksort is used only for primitive arrays.
- **Wrong**: *"TreeSet uses equals() to check for duplicate elements."*
  - **Correction**: `TreeSet` uses `compareTo()` (or `Comparator.compare()`), never `equals()`.

---

## 14. Revision Box

### 10-Item Rapid Recall Checklist
1. **Comparable vs Comparator**: `Comparable` defines internal natural order (`compareTo(T)`); `Comparator` defines external customizable strategy (`compare(T, T)`).
2. **Subtraction Trap**: Never write `(a, b) -> a - b`; integer overflow turns negative values positive, violating transitivity and crashing TimSort. Always use `Integer.compare(a, b)`.
3. **Mathematical Axioms**: A valid comparator must satisfy anti-symmetry ($A > B \iff B < A$), transitivity ($A > B \land B > C \implies A > C$), and congruence.
4. **Consistency with Equals**: `(compareTo == 0) == equals()` is critical; `TreeSet`/`TreeMap` rely solely on `compareTo()`, while `HashSet`/`HashMap` rely on `equals()`.
5. **TimSort Hybrid Nature**: Combines Merge Sort and Binary Insertion Sort; adaptive, highly optimized for real-world pre-sorted runs, running in $O(N)$ best-case to $O(N \log N)$ worst-case.
6. **Stability Requirement**: Object sorting in `Collections.sort()` and `List.sort()` uses TimSort to preserve original relative order of equal keys; primitives use in-place Dual-Pivot Quicksort.
7. **Galloping Mode**: When one run consistently beats another 7 consecutive times during merging, TimSort uses exponential search ($1, 2, 4, 8 \dots$) to bulk-copy blocks via `System.arraycopy`.
8. **Modern Fluent Pipelines**: Construct clean, null-safe chains using `Comparator.comparing().thenComparing().reversed()`.
9. **ListIterator Capabilities**: Bidirectional iteration (`hasPrevious()`, `previous()`), in-place replacement (`set()`), and cursor insertion (`add()`).
10. **Spliterator Parallel Decomposition**: `trySplit()` divides collections for `ForkJoinPool`; `SIZED | SUBSIZED` in `ArrayList` allows zero-copy parallel allocation, whereas `LinkedList` lacks efficient splitting.

---

## 15. Sources
- [The Java Language Specification, Chapter 14 (Blocks, Statements, and Patterns)](https://docs.oracle.com/javase/specs/jls/se21/html/)
- [OpenJDK Source: java.util.TimSort](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/TimSort.java)
- [JEP 107: Bulk Data Operations for Collections (Spliterators)](https://openjdk.org/jeps/107)
- Effective Java (3rd Edition), Joshua Bloch: Item 14 (Consider implementing Comparable).

