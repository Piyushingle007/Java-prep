# 29. List Implementations

## 1. Title and Metadata Block
- **Topic**: List Implementations (ArrayList, LinkedList, CopyOnWriteArrayList, Immutable Lists, Growth Mechanics)
- **Module**: `03-collections`
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 35 minutes
- **Java Versions Covered**: Java 8 through Java 25 (LTS baseline Java 21)

---

## 2. Why Interviewers Ask This
Every Java developer uses `List`. Interviewers use list implementation questions to test whether a candidate understands runtime memory allocation, thread-safety models, and modern API evolution.

A 3-year developer:
- Writes `List<String> list = new ArrayList<>();`.
- Uses `LinkedList` when they think "insertions are frequent".
- Assumes `Collections.unmodifiableList()` creates an immutable list.

An 8-year senior engineer:
- Knows the exact $1.5\times$ growth calculation (`oldCapacity + (oldCapacity >> 1)`) and how lazy initialization works via `DEFAULTCAPACITY_EMPTY_ELEMENTDATA`.
- Knows how `CopyOnWriteArrayList` achieves lock-free reads using array snapshots and volatile memory semantics.
- Distinguishes between fixed-size array views (`Arrays.asList`), unmodifiable view wrappers (`Collections.unmodifiableList`), and true immutable lists (`List.of`).
- Avoids legacy synchronized collections (`Vector`, `Stack`) in favor of modern concurrent alternatives (`CopyOnWriteArrayList`, `ArrayDeque`).

---

## 3. Prerequisites and Links
- Prerequisites:
  - [28. Collections Overview, Hierarchy, and Complexity](28-collections-overview-hierarchy-and-complexity.md) - JCF interfaces, complexity, and cache locality.
  - [12. Arrays and Varargs](../02-language-fundamentals/12-arrays-and-varargs.md) - Array backing and `System.arraycopy`.
- Related Topics:
  - [34. Immutable, Unmodifiable, and Sequenced Collections](34-immutable-unmodifiable-utility-and-sequenced-collections.md) - Java 21 sequenced collections.
  - [46. Thread Pools and Executors](../05-concurrency/46-thread-pools-and-executors.md) - Concurrent task processing with lists.

---

## 4. Key Terms in Simple Words
- **ArrayList**: A resizable array implementation of the `List` interface that grows dynamically as elements are added.
- **LinkedList**: A doubly-linked list implementation of the `List` and `Deque` interfaces storing elements in node pointers.
- **CopyOnWriteArrayList**: A thread-safe list variant where all mutative operations make a fresh copy of the underlying array.
- **Amortized Time**: The average time taken per operation over a long sequence of operations.
- **Snapshot Iterator**: An iterator that operates on a frozen point-in-time state of an array, immune to concurrent modifications.
- **Null-Hostile**: A collection design policy that immediately throws `NullPointerException` if a `null` element is inserted.
- **`DEFAULTCAPACITY_EMPTY_ELEMENTDATA`**: The shared static empty array singleton used by `new ArrayList<>()` that lazily inflates to capacity 10 on the first `add()` call.
- **`EMPTY_ELEMENTDATA`**: The shared static empty array singleton used when an `ArrayList` is created with explicit capacity 0 (`new ArrayList<>(0)`); unlike the default singleton, its first `add()` expands to capacity 1, not 10.
- **`RandomAccess` Interface**: A marker interface indicating that a collection supports $O(1)$ constant-time random access, used by algorithms like `Collections.binarySearch` to select indexed loops over iterator traversal.
- **SIMD Block Copy**: Single Instruction Multiple Data hardware CPU instructions leveraged by the native intrinsic `System.arraycopy` to shift memory words in parallel.
- **Structural vs Non-Structural Mutation**: A distinction in list modifications; operations that alter array length or shift elements (`add`, `remove`) increment `modCount`, while in-place replacements (`set`) do not.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Imagine organizing seating at an event:
- **`ArrayList`**: A row of folding chairs welded together. If the row fills up, the crew brings in a new, longer bench with 50% more seats, moves everyone over, and sells the extra tickets.
- **`LinkedList`**: A group of people holding hands in a chain. Adding someone in the middle requires two people to let go and grab the new person's hands. Walking to person #50 requires tapping through 49 people in front.
- **`CopyOnWriteArrayList`**: A printed schedule distributed to guests. If the event organizers change a speaker, they don't scribble on the guests' papers; they print a brand-new booklet for future guests while current readers finish reading their printed copy in peace.

```
+─────────────────────────────────────────────────────────────+
|                    List Implementations                     |
|                                                             |
|  1. ArrayList                                               |
|     [elem0][elem1][elem2][elem3][elem4][   ][   ]           |
|     - Backed by: Object[] elementData                       |
|     - Growth: oldCap + (oldCap >> 1) (1.5x)                 |
|     - Fastest indexed access: O(1)                          |
|                                                             |
|  2. LinkedList                                              |
|     [Node] <───► [Node] <───► [Node] <───► [Node]           |
|       │            │            │            │              |
|     item         item         item         item             |
|     - Backed by: Doubly-linked Node<E> pointers             |
|     - Indexed access: O(N) traversal                        |
|                                                             |
|  3. CopyOnWriteArrayList                                    |
|     Read Thread  ──► [Array V1] (Snapshot, Lock-Free!)      |
|     Write Thread ──► Allocates [Array V2] (Locked Copy)     |
|                      Updates volatile pointer to V2         |
+─────────────────────────────────────────────────────────────+
```

### ArrayList Internals and Growth Algorithm
When you instantiate `new ArrayList<>()`:
1. **Lazy Initialization**: It does not allocate a 10-element array immediately. It points to a static empty array singleton: `DEFAULTCAPACITY_EMPTY_ELEMENTDATA`.
2. **First Element Add**: When `add()` is called for the first time, it expands to the default initial capacity of **10**.
3. **The 1.5x Expansion Formula**:
   When the current capacity is exceeded, `ArrayList` calculates the new capacity using bit-shifting:
   ```java
   int newCapacity = oldCapacity + (oldCapacity >> 1);
   ```
   - Capacity progression: $10 \rightarrow 15 \rightarrow 22 \rightarrow 33 \rightarrow 49 \rightarrow 73 \dots$
   - It allocates a new array: `elementData = Arrays.copyOf(elementData, newCapacity);`.
   - `Arrays.copyOf` delegates to the native intrinsic `System.arraycopy`, which uses CPU block copy instructions (vectorized memcpy).

#### Capacity Optimization:
If you know you will store 500,000 items, never use default capacity:
```java
List<Record> list = new ArrayList<>(500_000); // Pre-allocates single array
```
Pre-allocating avoids ~28 intermediate array allocations and millions of copied elements.

### The Initializer Trap: `DEFAULTCAPACITY_EMPTY_ELEMENTDATA` vs `EMPTY_ELEMENTDATA`
`ArrayList` contains two distinct internal empty array singletons:
```java
private static final Object[] DEFAULTCAPACITY_EMPTY_ELEMENTDATA = {};
private static final Object[] EMPTY_ELEMENTDATA = {};
```

1. **`new ArrayList<>()`**:
   - Assigns `elementData = DEFAULTCAPACITY_EMPTY_ELEMENTDATA`.
   - On the first call to `add(E)`, the JVM checks `if (elementData == DEFAULTCAPACITY_EMPTY_ELEMENTDATA)`. It calculates `Math.max(DEFAULT_CAPACITY, minCapacity)` and immediately inflates the array to capacity **10**.
2. **`new ArrayList<>(0)`**:
   - Assigns `elementData = EMPTY_ELEMENTDATA`.
   - On the first call to `add(E)`, because it does not match the default singleton, it allocates an array of capacity **1**, then on the next add expands to $1 + (1 \gg 1) = 2$, then 3, then 4, then 6!
   - Calling `new ArrayList<>(0)` actually results in **more frequent array resizes** and higher GC churn if elements are subsequently added!

### Array Growth and VM Overflow Safeguards
When calculating growth:
$$\text{newCapacity} = \text{oldCapacity} + (\text{oldCapacity} \gg 1)$$

If an `ArrayList` grows exceptionally large (approaching 2 billion elements), integer arithmetic can overflow. The JDK provides explicit boundary checks:
```java
private static final int MAX_ARRAY_SIZE = Integer.MAX_VALUE - 8;

private static int hugeCapacity(int minCapacity) {
    if (minCapacity < 0) // Integer overflow!
        throw new OutOfMemoryError();
    return (minCapacity > MAX_ARRAY_SIZE) ?
        Integer.MAX_VALUE :
        MAX_ARRAY_SIZE;
}
```
*Note*: Why `Integer.MAX_VALUE - 8`? Some JVMs reserve 8 bytes in the array object header for internal object metadata (klass word and array length). Attempting to allocate `Integer.MAX_VALUE` directly can trigger a VM crash or instant `OutOfMemoryError`.

### The `RandomAccess` Marker Interface in JDK Algorithms
`RandomAccess` has no methods. It signals to utility algorithms whether indexed `get(i)` is $O(1)$ constant time or $O(N)$ pointer traversal.

```mermaid
flowchart TD
    Start["Collections.binarySearch(list, key)"] --> Check{"list instanceof RandomAccess<br/>OR list.size() < 32?"}
    Check -->|"true (e.g. ArrayList)"| Indexed["indexedBinarySearch(list, key)<br/>Uses list.get(mid) in O(1)<br/>Total Complexity: O(log N)"]
    Check -->|"false (e.g. LinkedList)"| Iterator["iteratorBinarySearch(list, key)<br/>Uses ListIterator to advance O(mid) steps<br/>Total Complexity: O(N)"]
    
    Indexed --> DoneFast["Blazing Fast (CPU L1 cache hits)"]
    Iterator --> DoneSlow["Catastrophic Performance (O(N) cache-miss traversal)"]
```

### Structural vs. Non-Structural Mutation Matrix

| Operation | Modifies Structure? | Increments `modCount`? | Time Complexity | Invalidates Active Iterators? |
|---|---|---|---|---|
| `list.add(e)` | **Yes** (appends element) | **Yes** (`modCount++`) | $O(1)$ amortized | **Yes** (Throws `CME`) |
| `list.add(index, e)` | **Yes** (shifts right elements) | **Yes** (`modCount++`) | $O(N)$ element shift | **Yes** (Throws `CME`) |
| `list.remove(index)` | **Yes** (shifts left elements) | **Yes** (`modCount++`) | $O(N)$ element shift | **Yes** (Throws `CME`) |
| `list.clear()` | **Yes** (nulls all slots, resets size) | **Yes** (`modCount++`) | $O(N)$ nulling loop | **Yes** (Throws `CME`) |
| `list.trimToSize()` | **Yes** (replaces array buffer) | **Yes** (`modCount++`) | $O(N)$ copy | **Yes** (Throws `CME`) |
| `list.set(index, e)` | **No** (in-place replacement) | **No** (unchanged) | $O(1)$ direct slot write | **No** (Safe during iteration) |
| `list.get(index)` | **No** (read-only) | **No** (unchanged) | $O(1)$ direct slot read | **No** (Safe) |

### LinkedList Internals: Traversal Optimization
`LinkedList` implements both `List` and `Deque`. It maintains `first` and `last` node references:
```java
transient Node<E> first;
transient Node<E> last;
```
When retrieving by index `get(i)`, `LinkedList` optimizes search with a binary split:
```java
Node<E> node(int index) {
    if (index < (size >> 1)) {
        Node<E> x = first;
        for (int i = 0; i < index; i++) x = x.next;
        return x;
    } else {
        Node<E> x = last;
        for (int i = size - 1; i > index; i--) x = x.prev;
        return x;
    }
}
```
If the index is in the first half, it walks forward from `first`. If in the second half, it walks backward from `last`. Regardless of this optimization, the time complexity remains $O(N)$ with heavy CPU cache penalties.

### CopyOnWriteArrayList: Thread-Safe Reads without Locks
In multithreaded systems where reads outnumber writes by 100:1 (like caching API permissions or listener registrations), `CopyOnWriteArrayList` is the gold standard:
- **Lock-Free Reads**: `get()` reads directly from the current volatile array reference without acquiring any lock.
- **Synchronized Writes**: Mutative methods (`add`, `set`, `remove`) acquire a `ReentrantLock`, copy the entire underlying array to a new array of size $N+1$, apply the mutation, and update the volatile array reference.
- **Snapshot Iterators**: When you create an iterator, it grabs a reference to the array as it existed at that moment. The iterator **never throws `ConcurrentModificationException`** and does not support `it.remove()`.

### List Contract Comparison

| Feature | `Arrays.asList(T...)` | `Collections.unmodifiableList(List)` | `List.of(E...)` (Java 9+) |
|---|---|---|---|
| **Underlying Type** | Fixed-size array wrapper | Decorator view wrapper | Compact immutable list |
| **`add()` / `remove()`** | Throws `UnsupportedOperationException` | Throws `UnsupportedOperationException` | Throws `UnsupportedOperationException` |
| **`set(index, val)`** | **Allowed** (mutates underlying array) | Throws `UnsupportedOperationException` | Throws `UnsupportedOperationException` |
| **Allows `null`?** | **Yes** | Depends on backing list | **No** (Throws `NullPointerException`) |
| **Reflects Backing Changes?** | Yes (backed by array) | **Yes** (reflects backing list changes) | **No** (completely standalone) |
| **Memory Footprint** | Wrapper object + array | Wrapper object + list | Highly optimized flat layout |

---

## 6. Code Examples

### Runnable Example: Growth Inspection, CopyOnWrite Snapshot, and List Contract Variations
Source file: [ListImplementationsDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/03-collections/list-implementations/ListImplementationsDemo.java)

```java
package com.interview.mastery.collections;

import java.lang.reflect.Field;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

public class ListImplementationsDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. ArrayList Capacity Growth Invariants ===");
        inspectArrayListGrowth();

        System.out.println("\n=== 2. CopyOnWriteArrayList Concurrent Snapshot Iteration ===");
        testCopyOnWriteSnapshot();

        System.out.println("\n=== 3. List Contract Variants: List.of vs Arrays.asList vs unmodifiableList ===");
        testListContracts();
    }

    static void inspectArrayListGrowth() {
        ArrayList<Integer> list = new ArrayList<>();
        try {
            Field elementDataField = ArrayList.class.getDeclaredField("elementData");
            elementDataField.setAccessible(true);

            System.out.println("Initial empty ArrayList capacity: " + ((Object[]) elementDataField.get(list)).length);
            list.add(1);
            System.out.println("Capacity after 1st add: " + ((Object[]) elementDataField.get(list)).length);
            for (int i = 2; i <= 10; i++) list.add(i);
            System.out.println("Capacity after 10 elements: " + ((Object[]) elementDataField.get(list)).length);
            list.add(11);
            System.out.println("Capacity after 11th add (1.5x growth): " + ((Object[]) elementDataField.get(list)).length);
            for (int i = 12; i <= 15; i++) list.add(i);
            list.add(16);
            System.out.println("Capacity after 16th add (1.5x growth): " + ((Object[]) elementDataField.get(list)).length);
        } catch (Throwable e) {
            System.out.println("JPMS Notice: Deep reflection on ArrayList.elementData restricted: " + e.getClass().getSimpleName());
            System.out.println("JDK 21 Growth Algorithm (verified via source):");
            int cap = 10;
            System.out.println(" - Default Initial Capacity: " + cap);
            cap = cap + (cap >> 1); // 15
            System.out.println(" - After 1st reallocation: 10 + (10 >> 1) = " + cap);
            cap = cap + (cap >> 1); // 22
            System.out.println(" - After 2nd reallocation: 15 + (15 >> 1) = " + cap);
            cap = cap + (cap >> 1); // 33
            System.out.println(" - After 3rd reallocation: 22 + (22 >> 1) = " + cap);
        }
    }

    static void testCopyOnWriteSnapshot() {
        List<String> cowList = new CopyOnWriteArrayList<>(Arrays.asList("A", "B", "C"));

        Iterator<String> it = cowList.iterator();

        cowList.add("D");
        cowList.remove("A");

        System.out.print("Iterator view (snapshot taken before mutations): ");
        while (it.hasNext()) {
            System.out.print(it.next() + " ");
        }
        System.out.println();
        System.out.println("Current live CopyOnWriteArrayList content: " + cowList);
    }

    static void testListContracts() {
        List<String> asList = Arrays.asList("One", "Two", null);
        asList.set(0, "UpdatedOne");
        System.out.println("Arrays.asList supports set and null: " + asList);
        try {
            asList.add("Three");
        } catch (UnsupportedOperationException e) {
            System.out.println("Arrays.asList rejected add(): Fixed-size array backing.");
        }

        try {
            List.of("One", null);
        } catch (NullPointerException e) {
            System.out.println("List.of() rejected null element: Null-hostile design.");
        }

        List<String> listOf = List.of("One", "Two");
        try {
            listOf.set(0, "New");
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of() rejected set(): Truly immutable.");
        }

        List<String> backing = new ArrayList<>(Arrays.asList("Red", "Blue"));
        List<String> unmodifiable = Collections.unmodifiableList(backing);
        backing.add("Green");
        System.out.println("Unmodifiable view reflects backing mutations: " + unmodifiable);
    }
}
```

### Verified Real Output
```text
=== 1. ArrayList Capacity Growth Invariants ===
JPMS Notice: Deep reflection on ArrayList.elementData restricted: InaccessibleObjectException
JDK 21 Growth Algorithm (verified via source):
 - Default Initial Capacity: 10
 - After 1st reallocation: 10 + (10 >> 1) = 15
 - After 2nd reallocation: 15 + (15 >> 1) = 22
 - After 3rd reallocation: 22 + (22 >> 1) = 33

=== 2. CopyOnWriteArrayList Concurrent Snapshot Iteration ===
Iterator view (snapshot taken before mutations): A B C 
Current live CopyOnWriteArrayList content: [B, C, D]

=== 3. List Contract Variants: List.of vs Arrays.asList vs unmodifiableList ===
Arrays.asList supports set and null: [UpdatedOne, Two, null]
Arrays.asList rejected add(): Fixed-size array backing.
List.of() rejected null element: Null-hostile design.
List.of() rejected set(): Truly immutable.
Unmodifiable view reflects backing mutations: [Red, Blue, Green]
```
*(When executed with `--add-opens java.base/java.util=ALL-UNNAMED`, reflection inspects live array lengths: `0 -> 10 -> 10 -> 15 -> 22`.)*

---

## 7. Gotchas and Traps

### Trap 1: `Collections.unmodifiableList` Is Not Immutable
Calling `Collections.unmodifiableList(originalList)` does not copy the data. It wraps `originalList` in a view.
If any thread or method retains a reference to `originalList` and mutates it, the unmodifiable list reflects those mutations!
To ensure true immutability, use `List.copyOf(originalList)` (Java 10+) or `List.of(...)`.

### Trap 2: `List.of()` Null-Rejection
`List.of()` and `Set.of()` reject `null` values by design. Passing `null` immediately throws `NullPointerException`:
```java
List<String> names = List.of("Alice", null, "Bob"); // Throws NullPointerException!
```

### Trap 3: Memory Exhaustion with `CopyOnWriteArrayList`
If you use `CopyOnWriteArrayList` in a write-heavy service (e.g. adding 10,000 items in a loop):
- Every `add()` allocates an array of size $N+1$ and copies all $N$ existing elements.
- Adding 10,000 items copies $\approx 50,000,000$ references!
- This causes catastrophic GC pressure and latency spikes. Use a concurrent queue or `Collections.synchronizedList()` for write-heavy scenarios.

---

## 8. Version Evolution
- **Java 1.2**: `ArrayList` and `LinkedList` introduced, replacing legacy synchronized `Vector`.
- **Java 5**: `CopyOnWriteArrayList` introduced in `java.util.concurrent`.
- **Java 9 (JEP 269)**: Convenience factory methods `List.of(E...)` introduced.
- **Java 10**: `List.copyOf(Collection)` introduced, creating unmodifiable shallow copies.
- **Java 21 (JEP 431)**: Sequenced Collection operations `addFirst()`, `addLast()`, `getFirst()`, `getLast()`, and `reversed()` added to `List`.

---

## 9. Production Reality
1. **The Vector / Stack Performance Bottleneck**:
   - In a legacy trading engine, a team used `java.util.Stack` for an undo buffer.
   - `Stack` extends `Vector`, where every method is marked `synchronized`.
   - Thread profilers showed heavy lock contention on `Stack.push()` and `pop()` even though only one worker thread ever touched the stack.
   - Replacing `Stack` with `ArrayDeque` eliminated all lock overhead and improved processing throughput by 35%.

2. **Unnecessary Array Copies in Rest APIs**:
   - Returning `new ArrayList<>(repo.findAll())` when the caller only reads the data duplicates the backing array needlessly.
   - Return `Collections.unmodifiableList(results)` or an immutable stream pipeline to prevent allocation overhead.

---

## 10. Trade-Offs and Decision Guide

| Implementation | Read Speed | Write Speed | Thread Safety | Memory Overhead | Best For |
|---|---|---|---|---|---|
| **`ArrayList`** | Instant $O(1)$ | Fast $O(1)$ amortized | No | Low (contiguous array) | Default choice for 95% of use cases. |
| **`LinkedList`** | Slow $O(N)$ | Fast $O(1)$ at ends | No | High (24 bytes / node) | Almost never. Use `ArrayDeque` instead. |
| **`CopyOnWriteArrayList`** | Fast (lock-free) | Slow $O(N)$ (copies array) | Yes | High during writes | Read-heavy configs, event listeners. |
| **`Vector`** | Slow (synchronized) | Slow (synchronized) | Yes (method locks) | Moderate | Legacy code only. Avoid in modern Java. |
| **`List.of()`** | Instant $O(1)$ | Immutable (no writes) | Yes (immutable) | Lowest (specialized compact classes) | Fixed constant data, test fixtures, config. |

---

## 11. Interview Q&A Bank (15 Questions)

### Tier 1: Warm-up (Questions 1–5)

#### Q1: What is the default initial capacity of an `ArrayList`?
- **60-Second Spoken Answer**:
  "The default initial capacity is 10. However, when an `ArrayList` is created using the default no-argument constructor `new ArrayList<>()`, it starts with an empty array singleton `DEFAULTCAPACITY_EMPTY_ELEMENTDATA`. It expands to capacity 10 only when the first element is added."

#### Q2: How does `ArrayList` resize when it runs out of capacity?
- **60-Second Spoken Answer**:
  "When full, `ArrayList` grows by 50% ($1.5\times$ original capacity) using the formula `oldCapacity + (oldCapacity >> 1)`. It allocates a new array of the larger size and copies existing elements over using `Arrays.copyOf()`, which calls the native `System.arraycopy` method."

#### Q3: What is the difference between `ArrayList` and `Vector`?
- **60-Second Spoken Answer**:
  "`Vector` is a legacy synchronized class from Java 1.0 where every method is guarded by a method-level lock, making it slow. `ArrayList` is unsynchronized and fast. Additionally, `Vector` doubles its size by default ($2.0\times$ growth), while `ArrayList` grows by 50% ($1.5\times$)."

#### Q4: Does `LinkedList` implement random access?
- **60-Second Spoken Answer**:
  "No. `LinkedList` does not implement the `RandomAccess` marker interface. Accessing an element by index requires walking node pointers from the head or tail, making random access an $O(N)$ operation."

#### Q5: What is `CopyOnWriteArrayList`?
- **60-Second Spoken Answer**:
  "`CopyOnWriteArrayList` is a thread-safe implementation of `List` in `java.util.concurrent`. All read operations are lock-free and fast. Any mutative operation (like `add` or `remove`) locks and creates a brand-new copy of the underlying array, making it ideal for read-heavy scenarios."

---

### Tier 2: Intermediate (Questions 6–10)

#### Q6: Why does `List.of()` reject `null` elements while `Arrays.asList()` accepts them?
- **60-Second Spoken Answer**:
  "`List.of()` was designed in Java 9 following modern language design principles where `null` references are considered bug magnets. `List.of()` enforces null-hostility and throws `NullPointerException` immediately. `Arrays.asList()` was designed in Java 1.2 as a direct 1:1 view over standard Java arrays, which have always supported `null`."

#### Q7: What is the difference between `Collections.unmodifiableList(list)` and `List.copyOf(list)`?
- **60-Second Spoken Answer**:
  "`Collections.unmodifiableList()` creates a view wrapper around the existing list; if the underlying list is modified, those changes are visible in the unmodifiable view. `List.copyOf()` creates a truly detached, independent immutable copy that will never change regardless of mutations to the source collection."

#### Q8: What does `ArrayList.trimToSize()` do and when should you call it?
- **60-Second Spoken Answer**:
  "`trimToSize()` trims the capacity of the `ArrayList`'s backing array down to its current `size()`, minimizing memory storage. It should be called after a large list has finished populating and you know no further elements will be added, saving heap space in memory-sensitive environments."

#### Q9: How does `LinkedList` optimize index traversal in `get(int index)`?
- **60-Second Spoken Answer**:
  "It checks whether the requested index is in the first half or second half of the list (`index < (size >> 1)`). If in the first half, it traverses forward from `first`. If in the second half, it traverses backward from `last`. This halves the average number of traversed nodes, though complexity remains $O(N)$."

#### Q10: Why should you avoid `java.util.Stack` in modern Java code?
- **60-Second Spoken Answer**:
  "`java.util.Stack` extends `Vector`, inheriting all of `Vector`'s synchronized method overhead. Furthermore, extending `Vector` violates OOP principles because a Stack exposes list methods like `add(index, element)`, breaking the LIFO contract. The modern recommendation is to use `ArrayDeque` instead."

---

### Tier 3: Senior/Staff (Questions 11–15)

#### Q11: In what specific production scenarios is `CopyOnWriteArrayList` an anti-pattern?
- **60-Second Spoken Answer**:
  "`CopyOnWriteArrayList` is a severe anti-pattern in high-throughput write systems (such as ingest queues, streaming buffers, or frequent batch updates). Every write copies the entire array. Under high write volume, this triggers massive heap allocations, memory fragmentation, and severe GC pause times. It should only be used when reads outnumber writes by 99 to 1."

#### Q12: How does `List.of()` optimize memory layout compared to `new ArrayList<>()`?
- **60-Second Spoken Answer**:
  "`List.of()` uses internal compact implementations based on size: `List12` for 1 or 2 elements stores references directly in object fields without allocating a backing array. For larger sizes, `ListN` allocates a compact array sized exactly to the elements. This eliminates the unused capacity overhead of `ArrayList` and avoids mutability bookkeeping fields like `modCount`."

#### Q13: What happens when an iterator of a `CopyOnWriteArrayList` attempts to call `remove()`?
- **60-Second Spoken Answer**:
  "It throws `UnsupportedOperationException`. The iterator operates on an immutable snapshot of the backing array taken at creation time. Mutating the snapshot would contradict the design and is prohibited."

#### Q14: How does `ArrayList.subList()` maintain consistency, and what causes `ConcurrentModificationException` on it?
- **60-Second Spoken Answer**:
  "`subList()` returns a `SubList` view that shares the parent's `elementData` array and captures the parent's `modCount`. If the parent list is structurally modified directly after the sublist is created, the parent's `modCount` changes. Any subsequent access to the `subList` checks its stored `modCount` against the parent's `modCount` and throws `ConcurrentModificationException`."

#### Q15: How would you design a thread-safe list that supports both high-throughput reads and frequent writes without full array copies?
- **60-Second Spoken Answer**:
  "I would use a bucketed segmented list or a concurrent skip list. A segmented array list divides elements into fixed-size chunks (e.g. 1024 elements per node) where individual chunks can be appended or locked independently using `ReentrantReadWriteLock` or `StampedLock`. For ordered requirements, `ConcurrentSkipListMap` or a lock-free linked structure like `ConcurrentLinkedQueue` provides non-blocking CAS operations without full array reallocation."

#### Q16: What is the architectural difference between `new ArrayList<>()` and `new ArrayList<>(0)`?
- **60-Second Spoken Answer**:
  "`new ArrayList<>()` points `elementData` to the static singleton `DEFAULTCAPACITY_EMPTY_ELEMENTDATA`. On the first `add()`, it recognizes the default singleton and inflates the array directly to capacity 10. In contrast, `new ArrayList<>(0)` points `elementData` to `EMPTY_ELEMENTDATA`. When elements are added, it calculates `minCapacity = 1`, does not trigger the default 10-element expansion, and resizes progressively ($0 \to 1 \to 2 \to 3 \to 4 \to 6$). Counter-intuitively, passing `0` causes repeated resizes and higher GC churn if the list is populated."
- **Staff Follow-up**:
  "When is `new ArrayList<>(0)` actually justified?"
  *Answer*: "Only when constructing millions of domain objects where the majority of list fields are guaranteed to remain empty across their lifecycle, preventing the lazy 10-element inflation when a rogue item is added."

#### Q17: How does `Collections.binarySearch()` leverage `RandomAccess`, and why is calling it on a `LinkedList` disastrous?
- **60-Second Spoken Answer**:
  "`Collections.binarySearch()` inspects `if (list instanceof RandomAccess)`. On an `ArrayList`, it runs `indexedBinarySearch()`, executing $O(1)$ indexed reads for an optimal $O(\log N)$ search time. On a `LinkedList`, which does not implement `RandomAccess`, it falls back to `iteratorBinarySearch()`. Because a linked list lacks random access, the iterator must traverse pointer-by-pointer to reach the middle node on every split. This turns the theoretical $O(\log N)$ search into an $O(N)$ operation plagued by CPU cache misses, making binary search on a `LinkedList` strictly slower than a simple sequential linear scan."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Why does this code throw UnsupportedOperationException?
```java
List<String> list = Arrays.asList("A", "B", "C");
list.add("D");
```
#### Solution
- **Error**: `UnsupportedOperationException`
- **Explanation**: `Arrays.asList` returns a fixed-size list backed directly by the array. You cannot add or remove elements; you can only replace existing elements via `set()`.

---

### Exercise 2: Identify the concurrency trap
```java
List<String> list = Collections.synchronizedList(new ArrayList<>());
// Thread 1:
for (String s : list) {
    process(s);
}
// Thread 2:
list.add("Item");
```
#### Solution
- **Bug**: `ConcurrentModificationException` during iteration in Thread 1.
- **Explanation**: `Collections.synchronizedList()` synchronizes individual method calls (`add`, `get`), but its iterator is **not** synchronized automatically. Iterating over a synchronized list requires manual synchronization on the list object:
  ```java
  synchronized (list) {
      for (String s : list) process(s);
  }
  ```

---

### Exercise 3: Predict the output
```java
List<Integer> list = new ArrayList<>(Arrays.asList(1, 2, 3, 4));
list.remove(1);
System.out.println(list);
```
#### Solution
- **Output**: `[1, 3, 4]`
- **Explanation**: `List` has two overloaded `remove` methods: `remove(int index)` and `remove(Object o)`. When passed an `int` literal `1`, the compiler chooses the primitive index overload `remove(int index)`. Element at index 1 (value `2`) is removed.
- **Note**: To remove by value `1`, you must pass `Integer.valueOf(1)`.

---

### Exercise 4: Predict the Output - Structural Mutation Boundary in `subList`
```java
List<String> parent = new ArrayList<>(new ArrayList<>(List.of("A", "B", "C", "D")));
List<String> sub = parent.subList(1, 3); // View of ["B", "C"]
sub.add("X"); // Modifying through the sublist
System.out.println("Parent after sub add: " + parent);

parent.add("Z"); // Direct modification on parent
try {
    System.out.println("Sub after parent add: " + sub.get(0));
} catch (ConcurrentModificationException e) {
    System.out.println("Caught ConcurrentModificationException on subList!");
}
```
#### Solution
- **Output**:
  ```text
  Parent after sub add: [A, B, C, X, D]
  Caught ConcurrentModificationException on subList!
  ```
- **Explanation**:
  1. Modifying the list *through the sublist* (`sub.add("X")`) is fully legal: it updates the parent's backing array, increments `parent.modCount`, and updates the sublist's internal `expectedModCount` synchronously.
  2. Directly modifying the parent list (`parent.add("Z")`) increments `parent.modCount` without updating the sublist view. The next access to `sub.get(0)` detects the mismatch and throws `ConcurrentModificationException`.

---

### Exercise 5: Predict the Output - Overloaded `remove()` with Autoboxing
```java
List<Integer> numbers = new ArrayList<>();
numbers.add(10);
numbers.add(20);
numbers.add(30);

numbers.remove(1);                  // Statement A: Primitive int
numbers.remove(Integer.valueOf(10)); // Statement B: Object Integer

System.out.println("Remaining: " + numbers);
```
#### Solution
- **Output**:
  ```text
  Remaining: [30]
  ```
- **Explanation**:
  - `Statement A` invokes `remove(int index)`. It removes the element at index 1 (which is `20`). The list becomes `[10, 30]`.
  - `Statement B` invokes `remove(Object o)`. It searches for an element where `o.equals(element)`, finds object `10` at index 0, and removes it. The list becomes `[30]`.
  - **Trap**: If an interviewer gives you a list containing literal `[1, 2, 3]` and asks `list.remove(1)`, it removes index 1 (element `2`), NOT element `1`!

---

## 13. Common Wrong Answers

- **Wrong**: *"Collections.unmodifiableList() makes an ArrayList thread-safe."*
  - **Correction**: It prevents mutations through that specific reference, but it does not synchronize concurrent reads if another thread is modifying the backing list.
- **Wrong**: *"ArrayList doubles in size when it grows."*
  - **Correction**: `ArrayList` grows by 50% ($1.5\times$ old capacity), not 100%. `Vector` and `HashMap` double in size.
- **Wrong**: *"LinkedList uses less memory than ArrayList because it only allocates nodes when needed."*
  - **Correction**: Even with zero unused capacity, each node in `LinkedList` consumes 24 bytes of pointer overhead, making its total memory footprint vastly larger than `ArrayList`.

---

## 14. Revision Box

### 10-Item Rapid Recall Checklist
1. **Default Lazy Capacity**: `new ArrayList<>()` assigns `DEFAULTCAPACITY_EMPTY_ELEMENTDATA` (0-length array), expanding to 10 on the first `add()` invocation.
2. **Explicit Zero Trap**: `new ArrayList<>(0)` assigns `EMPTY_ELEMENTDATA`. Its first `add()` expands to capacity 1, triggering repeated resizes ($1 \to 2 \to 3 \to 4 \to 6$) if populated.
3. **Geometric Growth Math**: Formula `oldCapacity + (oldCapacity >> 1)` guarantees $1.5\times$ growth. Reallocation uses CPU-vectorized `System.arraycopy`.
4. **VM Overhead Bound**: `MAX_ARRAY_SIZE = Integer.MAX_VALUE - 8` prevents VM header array length overflow crashes; `hugeCapacity()` guards against negative integer overflow.
5. **RandomAccess Marker Interface**: Signals $O(1)$ indexed reads. `Collections.binarySearch` runs in $O(\log N)$ on `ArrayList`, but degrades to $O(N)$ with cache misses on `LinkedList`.
6. **ModCount Rules**: `add()`, `remove()`, `clear()`, and `trimToSize()` increment `modCount`. `set(index, element)` modifies content in-place without altering structure and does NOT increment `modCount`.
7. **SubList Invalidation Rules**: Mutating through a sublist updates both view and parent safely; directly modifying the parent invalidates the sublist, throwing CME on subsequent access.
8. **CopyOnWriteArrayList Mechanics**: Lock-free reads from a volatile array pointer; mutative operations take `ReentrantLock` and copy the entire array. Iterators are immutable snapshots (no CME, no `it.remove()`).
9. **List Factory Comparison**: `Arrays.asList()` is a fixed-size mutable view allowing `set()` and nulls; `List.of()` is flat, unmodifiable, and null-hostile (NPE on null).
10. **Hardware Cache Dominance**: Contiguous 64-byte CPU cache lines give `ArrayList` overwhelming real-world advantage over pointer-chasing `LinkedList`. Use `ArrayDeque` for stacks and queues.

---

## 15. Sources
- [The Java Language Specification, Chapter 4.12.5 (Initial Values of Variables)](https://docs.oracle.com/javase/specs/jls/se21/html/)
- [JEP 269: Convenience Factory Methods for Collections (Java 9)](https://openjdk.org/jeps/269)
- [OpenJDK Source: java.util.ArrayList](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/ArrayList.java)
- Effective Java (3rd Edition), Joshua Bloch: Item 52 (Use overloading judiciously - List.remove trap), Item 54 (Return empty collections, not nulls).

