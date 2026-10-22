# 34. Immutable, Unmodifiable, Utility, and Sequenced Collections

## 1. Title and Metadata Block
- **Topic**: Immutable vs Unmodifiable Collections, Utility Algorithms, and Java 21 Sequenced Collections (JEP 431)
- **Module**: `03-collections`
- **Difficulty**: Advanced
- **Estimated Study Time**: 35 minutes
- **Java Versions Covered**: Java 8 through Java 25 (LTS baseline Java 21)

---

## 2. Why Interviewers Ask This
Java 21 introduced **Sequenced Collections** (JEP 431), resolving a 25-year architectural gap in the Java Collections Framework. Furthermore, interviewers scrutinize the critical distinction between "unmodifiable views" and "true immutable collections", which is a frequent source of concurrency bugs and memory leaks.

A 3-year developer:
- Calls `Collections.unmodifiableList()` and assumes the data can never change.
- Uses `list.get(list.size() - 1)` to get the last element.
- Doesn't know what `SequencedCollection` is.

An 8-year senior engineer:
- Knows that unmodifiable wrappers are transparent views that mutate if the underlying backing collection changes.
- Explains the memory footprint advantages of compact immutable factory methods (`List.of`, `Set12`, `MapN`) over mutable collections.
- Leverages the Java 21 `SequencedCollection`, `SequencedSet`, and `SequencedMap` APIs for clean first/last and reverse-view operations.
- Understands that `collection.reversed()` returns a live, mutating reverse-order view rather than an allocated copy.

---

## 3. Prerequisites and Links
- Prerequisites:
  - [28. Collections Overview, Hierarchy, and Complexity](28-collections-overview-hierarchy-and-complexity.md) - Baseline JCF hierarchy.
  - [29. List Implementations](29-list-implementations.md) - `ArrayList` and `List.of`.
- Related Topics:
  - [31. Other Maps and ConcurrentHashMap Overview](31-other-maps-and-concurrent-map-overview.md) - `LinkedHashMap` implementing `SequencedMap`.
  - [21. Object Class Contract, Copying, and Immutability](../02-language-fundamentals/21-object-class-contract-copying-and-immutability.md) - Immutability design patterns.

---

## 4. Key Terms in Simple Words
- **Unmodifiable View**: A wrapper object that prevents mutation through its own interface, but reflects changes made to the underlying collection.
- **Immutable Collection**: A collection whose data is permanently fixed at creation time and can never change through any reference.
- **Sequenced Collection**: A collection that has a well-defined encounter order, supporting first/last access and reverse viewing (Java 21).
- **Live View**: A collection view that reflects changes to the backing collection and whose own mutations modify the backing collection in reverse.
- **Null-Hostile**: Rejecting `null` elements immediately with a `NullPointerException`.
- **`List12` / `ListN`**: Highly optimized internal OpenJDK classes used by `List.of()`; `List12` stores 1 or 2 elements directly in instance fields without an array, while `ListN` uses a flat compact array.
- **`SequencedSet` & `SequencedMap`**: Sub-interfaces introduced in Java 21 (JEP 431) that provide sequencing guarantees for sets (`LinkedHashSet`, `TreeSet`) and maps (`LinkedHashMap`, `TreeMap`).
- **Iteration Salt**: A per-JVM-invocation randomized seed mixed into `Set.of()` and `Map.of()` hashing to intentionally randomize iteration order and prevent order dependency.
- **Structural Sharing**: An architectural pattern where multiple versions of an immutable collection share common tree nodes or memory sub-segments rather than deep-copying.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Imagine viewing a locked display case at a museum:
- **Unmodifiable View (`Collections.unmodifiableList`)**: You are looking through glass. You cannot touch or move the artifacts inside. But if the museum curator opens the back door and swaps the artifact, the object you see through the glass changes!
- **True Immutable Collection (`List.of`)**: A solid stone carving. It has no back door. Nobody, not even the curator, can alter the carved figures once completed.
- **Sequenced Collection**: A train with numbered passenger cars. Whether you board from the engine (first) or the caboose (last), the cars are ordered in a clean, predictable line.

```
+─────────────────────────────────────────────────────────────────────────────+
|               Java 21 Sequenced Collections Hierarchy (JEP 431)             |
|                                                                             |
|                               Iterable                                      |
|                                  │                                          |
|                              Collection                                     |
|                                  │                                          |
|                         SequencedCollection                                 |
|                         ├── addFirst(e) / addLast(e)                        |
|                         ├── getFirst()  / getLast()                         |
|                         ├── removeFirst() / removeLast()                    |
|                         └── reversed()                                      |
|                            /            \                                   |
|                           /              \                                  |
|                         List         SequencedSet                           |
|                      (ArrayList)          │                                 |
|                                     LinkedHashSet,                          |
|                                        TreeSet                              |
|                                                                             |
|  * Note: Map hierarchy parallels this with SequencedMap:                    |
|                         SequencedMap                                        |
|                         ├── firstEntry() / lastEntry()                      |
|                         ├── pollFirstEntry() / pollLastEntry()              |
|                         ├── putFirst(k, v) / putLast(k, v)                  |
|                         ├── sequencedKeySet() / sequencedValues()           |
|                         └── reversed()                                      |
|                                 │                                           |
|                           LinkedHashMap,                                    |
|                              TreeMap                                        |
+─────────────────────────────────────────────────────────────────────────────+
```

```mermaid
classDiagram
    direction TB
    class Iterable~E~ {
        <<interface>>
        +iterator() Iterator~E~
    }
    class Collection~E~ {
        <<interface>>
        +size() int
        +add(E) boolean
    }
    class SequencedCollection~E~ {
        <<interface>>
        +reversed() SequencedCollection~E~
        +addFirst(E) void
        +addLast(E) void
        +getFirst() E
        +getLast() E
        +removeFirst() E
        +removeLast() E
    }
    class List~E~ {
        <<interface>>
        +get(int) E
    }
    class Deque~E~ {
        <<interface>>
    }
    class SequencedSet~E~ {
        <<interface>>
        +reversed() SequencedSet~E~
    }
    class LinkedHashSet~E~
    class TreeSet~E~

    class SequencedMap~K,V~ {
        <<interface>>
        +firstEntry() Entry
        +lastEntry() Entry
        +pollFirstEntry() Entry
        +pollLastEntry() Entry
        +putFirst(K,V) V
        +putLast(K,V) V
        +reversed() SequencedMap
    }
    class LinkedHashMap~K,V~
    class TreeMap~K,V~

    Iterable~E~ <|-- Collection~E~
    Collection~E~ <|-- SequencedCollection~E~
    SequencedCollection~E~ <|-- List~E~
    SequencedCollection~E~ <|-- Deque~E~
    SequencedCollection~E~ <|-- SequencedSet~E~
    SequencedSet~E~ <|-- LinkedHashSet~E~
    SequencedSet~E~ <|-- TreeSet~E~

    SequencedMap~K,V~ <|-- LinkedHashMap~K,V~
    SequencedMap~K,V~ <|-- TreeMap~K,V~
```

### Unmodifiable vs Immutable: The Dangerous Difference
Many developers believe `Collections.unmodifiableList(list)` guarantees immutability. It does not!
```java
List<String> backing = new ArrayList<>();
backing.add("Alpha");

List<String> view = Collections.unmodifiableList(backing);
System.out.println(view); // [Alpha]

// Mutating the backing list:
backing.add("Beta");
System.out.println(view); // [Alpha, Beta] -> The unmodifiable view changed!
```
If code retains a reference to the backing list, the unmodifiable view is **not thread-safe** and **not immutable**.

### Comprehensive Immutability & View Taxonomy Matrix

| Mechanism | Underlying Implementation | Mutate Via Own Ref? | Reflects Backing Changes? | Null-Tolerant? | Thread-Safe? | Memory Cost |
|---|---|---|---|---|---|---|
| **`Arrays.asList()`** | `Arrays$ArrayList` (Fixed array view) | **Partial** (`set()` works, `add()` throws) | **Yes** (Mutating array updates list) | **Yes** | No | Wrapper object around existing array |
| **`Collections.unmodifiableList()`** | `UnmodifiableList` decorator view | **No** (Throws `UOE`) | **Yes** (Directly reflects backing list) | **Yes** | **No** (Races if backing list mutates) | Wrapper object around existing list |
| **`List.of()` / `Set.of()`** | `ImmutableCollections$List12 / ListN` | **No** (Throws `UOE`) | **No** (Completely detached & standalone)| **No** (Throws `NPE`) | **Yes** (Guaranteed deeply thread-safe) | Ultra-compact (fields or exact-sized array) |
| **`List.copyOf()`** | `ImmutableCollections` copy or identity | **No** (Throws `UOE`) | **No** (Independent defensive copy) | **No** (Throws `NPE`) | **Yes** (Guaranteed thread-safe) | Zero if source is already immutable |
| **`collection.reversed()`** | `ReverseOrderListView` (Java 21) | **Yes** (if source mutable) | **Yes** (Bidirectional live view) | Depends on source | Depends on source | Lightweight view wrapper, zero element copying |

### Deep Dive: Memory Layout of Compact Factory Collections
Standard mutable collections carry significant memory overhead (object header + array pointer + `modCount` + capacity padding).
Java 9 introduced private internal implementations (`java.util.ImmutableCollections`):

1. **`List0` / `Set0` / `Map0`**: Singletons (`EMPTY_LIST`, `EMPTY_SET`, `EMPTY_MAP`). Zero heap allocation!
2. **`List12<E>` (Size 1 or 2)**:
   ```java
   final class List12<E> extends AbstractImmutableList<E> {
       private final E e0;
       private final E e1; // null if size == 1
   }
   ```
   - Stores elements directly in **instance fields**!
   - Zero backing array allocation.
   - Total memory: 12-byte header + 2 reference fields (8 bytes) + 4 bytes padding = **24 bytes total**! Compare this to `new ArrayList<>()` which allocates an `ArrayList` object (24 bytes) plus a backing array (16 bytes header + 40 bytes default slots = 56 bytes).
3. **`Set12<E>` (Size 1 or 2)**:
   - Stores 1 or 2 elements in instance fields.
   - Lookups do NOT allocate a hash table! `contains(o)` simply executes `o.equals(e0) || o.equals(e1)`.
   - Incurs zero bucket overhead, zero `Node` objects, and zero GC card table barriers.
4. **`ListN<E>` / `SetN<E>` (Size $\ge 3$)**:
   - Backed by an array sized **exactly** to $N$ with zero empty padding slots.
   - Discards `modCount` and capacity expansion logic entirely.

### Java 21 Sequenced Collections (JEP 431)
Before Java 21, getting the first and last elements across different collections was completely fragmented:
- `List`: `list.get(0)` and `list.get(list.size() - 1)`
- `Deque`: `deque.getFirst()` and `deque.getLast()`
- `SortedSet`: `set.first()` and `set.last()`
- `LinkedHashSet`: Impossible to get the last element without iterating the entire set!

JEP 431 introduced a unified interface hierarchy:
```java
interface SequencedCollection<E> extends Collection<E> {
    SequencedCollection<E> reversed();
    void addFirst(E e);
    void addLast(E e);
    E getFirst();
    E getLast();
    E removeFirst();
    E removeLast();
}
```

#### The `reversed()` View Magic:
Calling `list.reversed()` does **not** create a copy of the elements! It returns a lightweight reverse-order **view**.
If you mutate the view, it mutates the underlying list in reverse!
```java
List<String> list = new ArrayList<>(List.of("A", "B", "C"));
SequencedCollection<String> rev = list.reversed();
rev.addFirst("Z"); // Adds to the FIRST position of the reversed view!
System.out.println(list); // [A, B, C, Z] -> Appended to the TAIL of the original list!
```

---

## 6. Code Examples

### Runnable Example: Sequenced Collections, Reversed View Mutation, and Immutable Invariants
Source file: [SequencedCollectionsDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/03-collections/sequenced-collections/SequencedCollectionsDemo.java)

```java
package com.interview.mastery.collections;

import java.util.*;

public class SequencedCollectionsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Java 21 SequencedCollection API ===");
        testSequencedCollection();

        System.out.println("\n=== 2. Java 21 SequencedMap API ===");
        testSequencedMap();

        System.out.println("\n=== 3. Mutating Through reversed() View ===");
        testReversedViewMutation();

        System.out.println("\n=== 4. Immutable Collections: Duplicate & Null Invariants ===");
        testImmutableInvariants();
    }

    static void testSequencedCollection() {
        SequencedCollection<String> seqList = new ArrayList<>(Arrays.asList("Second", "Third"));

        seqList.addFirst("First");
        seqList.addLast("Fourth");

        System.out.println("Sequenced list: " + seqList);
        System.out.println("getFirst(): " + seqList.getFirst());
        System.out.println("getLast():  " + seqList.getLast());

        SequencedCollection<String> reversed = seqList.reversed();
        System.out.println("reversed() view: " + reversed);
    }

    static void testSequencedMap() {
        SequencedMap<Integer, String> seqMap = new LinkedHashMap<>();
        seqMap.put(101, "Server A");
        seqMap.put(102, "Server B");
        seqMap.put(103, "Server C");

        System.out.println("Original SequencedMap: " + seqMap);
        System.out.println("firstEntry(): " + seqMap.firstEntry());
        System.out.println("lastEntry():  " + seqMap.lastEntry());

        Map.Entry<Integer, String> removed = seqMap.pollFirstEntry();
        System.out.println("pollFirstEntry() removed: " + removed);
        System.out.println("Remaining map: " + seqMap);

        System.out.println("reversed() map view: " + seqMap.reversed());
    }

    static void testReversedViewMutation() {
        List<String> original = new ArrayList<>(Arrays.asList("A", "B", "C"));
        SequencedCollection<String> reversedView = original.reversed();

        System.out.println("Original before: " + original);
        System.out.println("Reversed view:   " + reversedView);

        reversedView.addFirst("NewFirstInReversed");

        System.out.println("After reversedView.addFirst('NewFirstInReversed'):");
        System.out.println("Original list: " + original);
        System.out.println("Explanation: Adding to head of reversed view appended to tail of original list!");
    }

    static void testImmutableInvariants() {
        try {
            Set.of("A", "B", "A");
        } catch (IllegalArgumentException e) {
            System.out.println("Set.of() caught expected IllegalArgumentException: " + e.getMessage());
        }

        try {
            Map.of("k1", "v1", "k1", "v2");
        } catch (IllegalArgumentException e) {
            System.out.println("Map.of() caught expected IllegalArgumentException: Duplicate key k1");
        }

        try {
            Map.of("validKey", null);
        } catch (NullPointerException e) {
            System.out.println("Map.of() caught expected NullPointerException: Null values forbidden");
        }
    }
}
```

### Verified Real Output
```text
=== 1. Java 21 SequencedCollection API ===
Sequenced list: [First, Second, Third, Fourth]
getFirst(): First
getLast():  Fourth
reversed() view: [Fourth, Third, Second, First]

=== 2. Java 21 SequencedMap API ===
Original SequencedMap: {101=Server A, 102=Server B, 103=Server C}
firstEntry(): 101=Server A
lastEntry():  103=Server C
pollFirstEntry() removed: 101=Server A
Remaining map: {102=Server B, 103=Server C}
reversed() map view: {103=Server C, 102=Server B}

=== 3. Mutating Through reversed() View ===
Original before: [A, B, C]
Reversed view:   [C, B, A]
After reversedView.addFirst('NewFirstInReversed'):
Original list: [A, B, C, NewFirstInReversed]
Explanation: Adding to head of reversed view appended to tail of original list!

=== 4. Immutable Collections: Duplicate & Null Invariants ===
Set.of() caught expected IllegalArgumentException: duplicate element: A
Map.of() caught expected IllegalArgumentException: Duplicate key k1
Map.of() caught expected NullPointerException: Null values forbidden
```

---

## 7. Gotchas and Traps

### Trap 1: `Set.of()` Randomizes Iteration Order
Unlike `List.of()`, `Set.of()` and `Map.of()` intentionally randomize their iteration order across different JVM runs using a per-process salt:
Never write code that assumes `Set.of("A", "B")` will iterate in the order elements were passed. If you need preserved order, use `LinkedHashSet` or Java 21 `SequencedSet`.

### Trap 2: Empty Collections Overhead
Calling `new ArrayList<>()` or `new HashMap<>()` repeatedly to return empty results wastes heap memory.
Always return static immutable singletons:
```java
Collections.emptyList();
Collections.emptySet();
Collections.emptyMap();
List.of();
```

### Trap 3: `UnsupportedOperationException` on Sequenced Views
If the underlying collection is unmodifiable:
```java
List<String> list = List.of("A", "B");
list.reversed().addFirst("Z"); // THROWS UnsupportedOperationException!
```
The reversed view inherits the mutability restrictions of the backing collection.

---

## 8. Version Evolution
- **Java 1.2**: `Collections.unmodifiable*` wrappers introduced.
- **Java 9 (JEP 269)**: `List.of()`, `Set.of()`, `Map.of()` true immutable collections.
- **Java 10**: `List.copyOf()`, `Set.copyOf()`, `Map.copyOf()` copy factory methods.
- **Java 21 (JEP 431)**: **Sequenced Collections** introduced (`SequencedCollection`, `SequencedSet`, `SequencedMap`).

---

## 9. Production Reality
1. **Security Vulnerability via Leaked Backing Collections**:
   - An authorization service returned `Collections.unmodifiableSet(userRoles)` from a user session bean.
   - Another thread held the original mutable `HashSet` reference and injected `"ADMIN"` into the set after authorization checks completed.
   - The unmodifiable set reflected the new role, granting unauthenticated admin privileges.
   - Fix: Always return truly detached immutable collections: `Set.copyOf(userRoles)`.

2. **Garbage Reduction via Compact Collections**:
   - In a microservice managing 10 million entity models where each entity had an empty or 1-element tag list:
   - Using `new ArrayList<>()` consumed 240 MB of heap for bookkeeping headers.
   - Switching to `List.of()` and `Collections.emptyList()` cut heap consumption for tags to near zero.

---

## 10. Trade-Offs and Decision Guide

| Collection Method | True Immutability | Null Allowed | Duplicate Keys | Backing Mutation Reflection | Best Used For |
|---|---|---|---|---|---|
| **`Collections.unmodifiableList()`** | No (View only) | Yes | N/A | **Yes** | Read-only view where caller trusts provider. |
| **`List.of()`** | **Yes** | **No** | N/A | No | Small constant lists, DTO properties. |
| **`List.copyOf()`** | **Yes** | **No** | N/A | No | Defensive copy of untrusted external lists. |
| **`SequencedCollection`** | Depends on source | Depends | N/A | Yes | Operating on first/last elements or reverse views. |

---

## 11. Interview Q&A Bank (15 Questions)

### Tier 1: Warm-up (Questions 1–5)

#### Q1: What is the difference between an unmodifiable collection and an immutable collection?
- **60-Second Spoken Answer**:
  "An unmodifiable collection is a wrapper that prevents modifications through that specific reference. However, if the underlying collection is modified through another reference, those changes are reflected in the unmodifiable view. A truly immutable collection (like `List.of()`) contains data that can never be modified through any reference."

#### Q2: What are Sequenced Collections in Java 21?
- **60-Second Spoken Answer**:
  "Sequenced Collections, introduced in Java 21 via JEP 431, represent collections with a defined encounter order. It introduces `SequencedCollection`, `SequencedSet`, and `SequencedMap` with unified methods for accessing first and last elements (`getFirst()`, `getLast()`) and obtaining a reversed view (`reversed()`)."

#### Q3: How do you get the last element of a `List` in Java 21?
- **60-Second Spoken Answer**:
  "In Java 21, you simply call `list.getLast()`. Prior to Java 21, you had to write `list.get(list.size() - 1)`."

#### Q4: What happens if you pass `null` to `List.of()` or `Set.of()`?
- **60-Second Spoken Answer**:
  "It immediately throws a `NullPointerException`. The modern Java factory methods are strictly null-hostile to prevent subtle bugs."

#### Q5: What happens if you pass duplicate elements to `Set.of()`?
- **60-Second Spoken Answer**:
  "It throws an `IllegalArgumentException` at construction time. This fail-fast design alerts developers to duplicate initialization values that would otherwise be silently swallowed by a `HashSet`."

---

### Tier 2: Intermediate (Questions 6–10)

#### Q6: Does `SequencedCollection.reversed()` create a copy of the elements?
- **60-Second Spoken Answer**:
  "No. `reversed()` returns a live reverse-ordered view of the original collection. It does not allocate a new array or duplicate elements. Any mutations made to the reversed view (if mutable) are reflected in the original collection at the opposite position."

#### Q7: How does `Set.of()` achieve lower memory overhead than `HashSet`?
- **60-Second Spoken Answer**:
  "`HashSet` requires allocating an underlying `HashMap`, an internal table array, and `Node` objects for every element. `Set.of()` uses compact specialized implementations like `Set12` for 1 or 2 elements that store values directly in fields without arrays, and `SetN` for larger sets that uses a flat, compact hash array with zero node pointers."

#### Q8: What does `Collections.disjoint(c1, c2)` do?
- **60-Second Spoken Answer**:
  "`Collections.disjoint()` returns `true` if the two specified collections have no elements in common. It optimizes the check by iterating over the smaller collection and calling `contains()` on the larger collection."

#### Q9: Why does `Set.of()` randomize iteration order across JVM invocations?
- **60-Second Spoken Answer**:
  "It uses a per-execution salt to randomize hashing order. This prevents developers from writing code that unintentionally relies on a particular iteration order, and it protects against hash-flooding denial-of-service attacks."

#### Q10: What is the difference between `Collections.singletonList(x)` and `List.of(x)`?
- **60-Second Spoken Answer**:
  "`Collections.singletonList(x)` allows `x` to be `null` and has been available since Java 1.3. `List.of(x)` was introduced in Java 9, strictly forbids `null`, and returns an instance of the modern compact `List12` internal class."

---

### Tier 3: Senior/Staff (Questions 11–15)

#### Q11: How did JEP 431 solve the problem of accessing the last element in a `LinkedHashSet`?
- **60-Second Spoken Answer**:
  "Before Java 21, `LinkedHashSet` preserved insertion order, but finding the last element required an $O(N)$ iteration through the entire set using an iterator. In Java 21, `LinkedHashSet` implements `SequencedSet`, which exposes `getLast()` in $O(1)$ time by inspecting the tail pointer of its underlying `LinkedHashMap`."

#### Q12: How does `List.copyOf(Collection)` optimize when passed an already immutable list?
- **60-Second Spoken Answer**:
  "If the collection passed to `List.copyOf()` is already an instance of an internal unmodifiable list created by `List.of()` or `List.copyOf()`, it simply returns the same instance directly without copying any data. If passed a mutable collection like `ArrayList`, it creates a fresh immutable copy."

#### Q13: What happens when you invoke `putFirst()` on a `SequencedMap` if the key already exists?
- **60-Second Spoken Answer**:
  "If the key already exists in the `SequencedMap` (such as a `LinkedHashMap`), `putFirst(k, v)` updates the value associated with the key AND moves the key-value entry to the first position of the map. This makes implementing MRU or LRU policies trivial."

#### Q14: How does `Collections.binarySearch()` behave if passed an unsorted list?
- **60-Second Spoken Answer**:
  "Its behavior is completely undefined. The binary search algorithm assumes the input list is sorted in ascending order according to the comparator. If the list is unsorted, it may return a negative index even if the element is present, or return a wrong index."

#### Q15: How would you architect an immutable high-performance state snapshot for a distributed actor system?
- **60-Second Spoken Answer**:
  "I would use Java records containing immutable collections (`List.copyOf`, `Map.copyOf`) or persistent data structures (such as Clojure-style HAMT - Hash Array Mapped Tries). Persistent data structures allow creating modified state versions in $O(\log N)$ time through structural sharing without full object graph copying, guaranteeing thread-safety with minimal GC overhead."

#### Q16: How do `List.of()` and `Set.of()` achieve zero-array or zero-hash-table overhead for small sizes ($N \le 2$)?
- **60-Second Spoken Answer**:
  "For collections with 1 or 2 elements, `List.of()` returns an instance of `ImmutableCollections.List12<E>`, which stores elements directly in two instance fields (`e0` and `e1`) rather than allocating a backing array. This consumes only 24 bytes of heap under Compressed Oops, compared to ~80 bytes for an empty `ArrayList`. Similarly, `Set.of()` returns `Set12<E>`, which stores elements in instance fields without allocating a hash table, bucket arrays, or collision nodes. Lookups evaluate as a direct short-circuit equality check (`o.equals(e0) || o.equals(e1)`), completely avoiding hashing computation."

#### Q17: What happens when an existing element in a `SequencedSet` (like `LinkedHashSet`) is re-added via `addFirst()` or `addLast()`?
- **60-Second Spoken Answer**:
  "In a standard `Set`, calling `add(e)` on an existing element is a no-op and returns `false` without changing the element's position. However, in Java 21 `SequencedSet`, invoking `addFirst(e)` or `addLast(e)` on an already-present element explicitly **relocates** that element to the requested encounter position. Its existing node in the doubly-linked list is unlinked and spliced to the head or tail. This eliminates the boilerplate of calling `remove(e)` followed by `add(e)` when managing prioritized sets or manual LRU queues."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Why does this code throw an exception?
```java
List<String> list = List.of("A", "B", "C");
list.reversed().addLast("D");
```
#### Solution
- **Error**: `UnsupportedOperationException`
- **Explanation**: `List.of()` produces an immutable list. Its `reversed()` view is also immutable. Calling any mutative method on the reversed view throws `UnsupportedOperationException`.

---

### Exercise 2: Predict the output
```java
List<String> list = new ArrayList<>(Arrays.asList("A", "B", "C"));
SequencedCollection<String> rev = list.reversed();
rev.removeFirst();
System.out.println(list);
```
#### Solution
- **Output**: `[A, B]`
- **Explanation**: The first element of the reversed view corresponds to the **last** element of the original list ("C"). Removing the first element of `rev` removes "C" from `list`.

---

### Exercise 3: Identify the bug
```java
Map<String, String> map = Map.of(
    "key1", "val1",
    "key2", "val2",
    "key1", "val3"
);
```
#### Solution
- **Error**: `IllegalArgumentException: duplicate key: key1`
- **Explanation**: `Map.of()` rejects duplicate keys at construction time.

---

### Exercise 4: Spot the Hidden Race Condition in Unmodifiable Wrappers
```java
List<String> sharedData = new ArrayList<>(List.of("alpha", "beta", "gamma"));
List<String> unmodifiableView = Collections.unmodifiableList(sharedData);

// Thread 1: Reader
Runnable reader = () -> {
    for (String item : unmodifiableView) {
        // Simulating slow processing
        try { Thread.sleep(10); } catch (InterruptedException ignored) {}
    }
};

// Thread 2: Writer
Runnable writer = () -> {
    try { Thread.sleep(5); } catch (InterruptedException ignored) {}
    sharedData.add("delta"); // Mutating underlying list
};

new Thread(reader).start();
new Thread(writer).start();
```

#### Solution
- **Runtime Error**: `ConcurrentModificationException` thrown by Thread 1 during iteration.
- **Root Cause & Mechanism**: `Collections.unmodifiableList()` merely delegates `iterator()` calls directly to `sharedData.iterator()`. The underlying iterator inspects the backing `ArrayList.modCount` on every call to `next()`. When Thread 2 invokes `sharedData.add("delta")`, it increments `modCount`. When Thread 1 calls `next()`, `expectedModCount != modCount`, triggering immediate fail-fast termination.
- **Architectural Fix**: Wrappers do not provide snapshot isolation or thread safety. Use `List.copyOf(sharedData)` (which creates an independent immutable array) or `CopyOnWriteArrayList` if concurrent reads and writes must coexist without locks.

---

### Exercise 5: Predict the Encounter Order after `SequencedMap.putFirst()`
```java
LinkedHashMap<String, Integer> map = new LinkedHashMap<>();
map.put("A", 1);
map.put("B", 2);
map.put("C", 3);

// In Java 21+: Updating existing key "B" via putFirst
map.putFirst("B", 200);

System.out.println("Keys: " + map.keySet());
System.out.println("First Entry: " + map.firstEntry());
```

#### Solution
- **Exact Output**:
  ```text
  Keys: [B, A, C]
  First Entry: B=200
  ```
- **Deep Explanation**:
  In standard map semantics prior to Java 21, invoking `map.put("B", 200)` on an insertion-ordered `LinkedHashMap` updates the value in place **without changing its position** in the encounter order (output would remain `[A, B, C]`).
  However, in Java 21 JEP 431, `SequencedMap.putFirst(K, V)` explicitly specifies encounter-order semantics: if the key already exists, its value is updated to `200` AND its doubly-linked list node is **unlinked and re-inserted at the head of the sequence**. Thus, `"B"` moves ahead of `"A"`, making the final key encounter order `[B, A, C]`.

---

## 13. Common Wrong Answers

- **Wrong**: *"Collections.unmodifiableList() makes a list immutable."*
  - **Correction**: It creates an unmodifiable view. If the underlying list is mutated, the unmodifiable view reflects those changes.
- **Wrong**: *"list.reversed() creates a copy of the list."*
  - **Correction**: `reversed()` returns a live view that shares the underlying list.
- **Wrong**: *"Set.of() maintains insertion order."*
  - **Correction**: `Set.of()` randomizes iteration order across JVM runs. Use `LinkedHashSet` if insertion order is needed.

---

## 14. Revision Box
- `Collections.unmodifiable*` creates a view that still reflects changes to the backing collection.
- `List.of()`, `Set.of()`, `Map.of()` create true immutable collections that are null-hostile and duplicate-hostile.
- `SequencedCollection` (Java 21, JEP 431) provides unified `addFirst`, `addLast`, `getFirst`, `getLast`, and `reversed()`.
- `collection.reversed()` returns a live view; mutating it mutates the original collection in reverse.
- `LinkedHashMap` and `TreeMap` implement `SequencedMap`.
- Always return static singletons (`Collections.emptyList()`, `List.of()`) instead of allocating empty collections.

### 10-Item Rapid Recall Checklist
1. **Unmodifiable View vs Immutable**: `Collections.unmodifiableList(c)` wraps a reference (`E[]` still mutable via original handle); `List.of()` / `List.copyOf()` create detached, immutable instances with zero possibility of mutation.
2. **Null-Hostility**: Modern factory methods (`List.of`, `Set.of`, `Map.of`, `Map.entry`) throw `NullPointerException` immediately if passed `null`.
3. **Duplicate-Hostility**: `Set.of("A", "A")` and `Map.of("k", 1, "k", 2)` throw `IllegalArgumentException` at construction time.
4. **Memory Optimization (`List12`/`Set12`)**: For $N=0$, returns cached static singletons (`List0`/`Set0`); for $N=1,2$, stores elements directly in fields (`e0`, `e1`) without allocating backing arrays or hash tables (~24 bytes vs ~80+ bytes).
5. **Iteration Order Randomization**: `Set.of()` and `Map.of()` salt hashing seeds on every JVM startup to prevent code from relying on arbitrary bucket ordering and prevent HashDoS.
6. **JEP 431 Core Hierarchy**: `SequencedCollection<E>` extends `Collection<E>`; `SequencedSet<E>` extends `SequencedCollection<E>`, `Set<E>`; `SequencedMap<K, V>` extends `Map<K, V>`.
7. **Unified End Access**: Uniform `getFirst()`, `getLast()`, `addFirst(e)`, `addLast(e)`, `removeFirst()`, `removeLast()` across `List`, `Deque`, `LinkedHashSet`, and `SortedSet`.
8. **Encounter Order Reversal**: `c.reversed()` returns an $O(1)$ live, bi-directional reverse view without copying underlying elements.
9. **Sequenced Relocation**: Calling `addFirst(e)` on `LinkedHashSet` or `putFirst(k, v)` on `LinkedHashMap` when the element/key already exists repositions it to the head of encounter order.
10. **Defensive Copying Standard**: Never return internal collection state via `Collections.unmodifiableList()`; always return `List.copyOf()` or a new collection copy to prevent backing mutation escape.

---

## 15. Sources
- [JEP 431: Sequenced Collections (Java 21)](https://openjdk.org/jeps/431)
- [JEP 269: Convenience Factory Methods for Collections (Java 9)](https://openjdk.org/jeps/269)
- Effective Java (3rd Edition), Joshua Bloch: Item 17 (Minimize mutability), Item 50 (Make defensive copies when needed).
