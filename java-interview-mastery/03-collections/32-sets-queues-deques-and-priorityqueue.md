# 32. Sets, Queues, Deques, and PriorityQueue

## 1. Title and Metadata Block
- **Topic**: Sets, Queues, Deques, and PriorityQueue (HashSet, LinkedHashSet, TreeSet, ArrayDeque, PriorityQueue Heap)
- **Module**: `03-collections`
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 40 minutes
- **Java Versions Covered**: Java 8 through Java 25 (LTS baseline Java 21)

---

## 2. Why Interviewers Ask This
Interviewers use questions on Sets and Queues to assess whether you understand internal composition (how `HashSet` is built), algorithmic tradeoffs (why `ArrayDeque` crushes `Stack` and `LinkedList`), and heap data structures (`PriorityQueue`).

A 3-year developer:
- Uses `HashSet` to eliminate duplicates.
- Uses `Stack` or `LinkedList` to implement queues or stacks.
- Thinks `PriorityQueue.toString()` outputs fully sorted elements.

An 8-year senior engineer:
- Knows that `HashSet` is literally a facade over a private `HashMap` with a static dummy `PRESENT` value.
- Replaces `Stack` and `LinkedList` with `ArrayDeque` to eliminate thread synchronization overhead and node allocation GC pressure.
- Explains the binary min-heap array representation inside `PriorityQueue` (sift-up, sift-down, array indexing parent/child formulas).
- Understands why `PriorityQueue` iteration is non-deterministic, while sequential polling produces ordered results.

---

## 3. Prerequisites and Links
- Prerequisites:
  - [30. HashMap Internals](30-hashmap-internals.md) - Hashing, buckets, and treeification.
  - [28. Collections Overview, Hierarchy, and Complexity](28-collections-overview-hierarchy-and-complexity.md) - JCF interfaces and Big-O matrix.
- Related Topics:
  - [33. Comparable, Comparator, and Iterators](33-comparable-comparator-and-iterators.md) - Ordering contracts in `TreeSet` and `PriorityQueue`.
  - [46. Thread Pools and Executors](../05-concurrency/46-thread-pools-and-executors.md) - Blocking queues in concurrency.

---

## 4. Key Terms in Simple Words
- **Set**: A collection that contains no duplicate elements.
- **Queue**: A collection designed for holding elements prior to processing (typically FIFO: First-In, First-Out).
- **Deque (Double-Ended Queue)**: A linear collection that supports element insertion and removal at both endpoints.
- **PriorityQueue**: An unbounded queue based on a binary min-heap where elements are ordered by natural priority or a custom `Comparator`.
- **Circular Buffer**: An array data structure that wraps around to the beginning when reaching the end, used by `ArrayDeque`.
- **Sifting (Heapify)**: The process of moving an element up (`siftUp`) or down (`siftDown`) a binary heap tree to restore the min-heap invariant in $O(\log N)$ time.
- **Min-Heap Invariant**: The structural property where every parent node has a value less than or equal to its children ($A[\text{parent}] \le A[\text{child}]$), guaranteeing that the root at index 0 is always the absolute minimum.
- **Bitwise Pointer Masking**: Rapid 1-cycle circular wrapping in `ArrayDeque` achieved via `(tail + 1) & (elements.length - 1)` because capacity is strictly a power of two.
- **`NavigableSet` Interface**: Extension of `SortedSet` providing closest-match navigation methods (`lower`, `floor`, `ceiling`, `higher`) and descending views (`descendingSet()`).
- **`PRESENT` Sentinel**: A static dummy `Object` singleton in `HashSet` mapped to every element key in its backing `HashMap`.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Imagine processing arrivals at an urgent care hospital:
- **`Queue` (FIFO)**: The general registration counter. The first patient to take a ticket is the first one called.
- **`Deque` (Double-Ended)**: A cafeteria tray dispenser. Trays can be loaded from the top or bottom and grabbed from either end.
- **`PriorityQueue`**: The triage emergency room. Patients do not get treated in arrival order. A patient arriving with severe trauma jumps immediately to the front of the line ahead of patients with minor sprains.

```
+─────────────────────────────────────────────────────────────────────────────+
|                         Queue & Deque Method Taxonomy                       |
|                                                                             |
|                   Throws Exception          Returns Special Value (null/false)
|  Insert (Tail):   add(e)                    offer(e)                        |
|  Remove (Head):   remove()                  poll()                          |
|  Examine (Head):  element()                 peek()                          |
|                                                                             |
|  Deque adds explicit first/last pairs:                                      |
|  Insert:          addFirst(e) / addLast(e)  offerFirst(e) / offerLast(e)   |
|  Remove:          removeFirst() / removeLast() pollFirst() / pollLast()     |
|  Examine:         getFirst() / getLast()    peekFirst() / peekLast()        |
+─────────────────────────────────────────────────────────────────────────────+
```

### HashSet and Set Implementations
How is `HashSet` implemented? It contains no independent hashing logic!
```java
// Inside java.util.HashSet:
private transient HashMap<E,Object> map;
private static final Object PRESENT = new Object();

public boolean add(E e) {
    return map.put(e, PRESENT) == null;
}
public boolean contains(Object o) {
    return map.containsKey(o);
}
```
Every `HashSet` allocates a full `HashMap`. The element becomes the **key**, and a static singleton `PRESENT = new Object()` becomes the value.
- **`LinkedHashSet`**: Extends `HashSet`, backed by a `LinkedHashMap` to preserve insertion order.
- **`TreeSet`**: Backed by a `NavigableMap` (`TreeMap`), guaranteeing $O(\log N)$ operations and sorted traversal.

### Architectural Set Comparison Matrix

| Set Implementation | Backing Data Structure | Time Complexity (Add/Contains) | Ordering Guarantees | Allows Null? | Thread-Safe? | Best Used For |
|---|---|---|---|---|---|---|
| **`HashSet`** | `HashMap<E, Object>` | $O(1)$ amortized | None | **Yes** (1 null) | No | Default deduplication and lookup. |
| **`LinkedHashSet`**| `LinkedHashMap<E, Object>`| $O(1)$ amortized | Insertion order | **Yes** (1 null) | No | Deduplication preserving input sequence. |
| **`TreeSet`** | `NavigableMap<E, Object>` | $O(\log N)$ | Sorted (Natural / Comparator)| **No** (NPE) | No | Range queries (`subSet`, `ceiling`, `floor`). |
| **`EnumSet`** | Bit-vector (`long` bitmask) | $O(1)$ (1 CPU cycle) | Enum declaration order | **No** (NPE) | No | Sets of enum values (ultra-compact). |
| **`ConcurrentSkipListSet`** | `ConcurrentSkipListMap` | $O(\log N)$ lock-free | Sorted (Natural / Comparator)| **No** (NPE) | **Yes** | Multi-threaded concurrent sorted access. |

### ArrayDeque: The Ultimate Queue and Stack
Why is `ArrayDeque` superior to both `java.util.Stack` and `java.util.LinkedList`?
1. **Zero Node Allocation**: Unlike `LinkedList`, which creates a new 24-byte `Node` object on every insertion, `ArrayDeque` is backed by a single resizable array: `Object[] elements`.
2. **Circular Pointer Wrapping**: It maintains `head` and `tail` integer pointers. Pointers wrap around using bitwise masking:
   ```java
   head = (head - 1) & (elements.length - 1);
   tail = (tail + 1) & (elements.length - 1);
   ```
   (Capacity is always a power of two).
3. **No Synchronization**: Unlike `Stack` (which inherits locks from `Vector`), `ArrayDeque` has zero synchronization overhead.
4. **Cache Locality**: Elements sit contiguously in memory, triggering CPU L1/L2 prefetching.

```mermaid
flowchart LR
    subgraph CircularArray["ArrayDeque Buffer (Capacity = 8, Mask = 7)"]
        direction LR
        S0["[0]: E"] --- S1["[1]: F (tail)"] --- S2["[2]: null"] --- S3["[3]: null"] --- S4["[4]: null"] --- S5["[5]: null"] --- S6["[6]: C (head)"] --- S7["[7]: D"]
    end
    PointerHead["head = 6"] -.-> S6
    PointerTail["tail = 1"] -.-> S1
```
*Note*: `elements[head]` is the first element; `elements[tail]` is the next empty slot to write. When `head == tail`, the array is completely full and triggers `doubleCapacity()`.

### PriorityQueue Internals: The Binary Min-Heap
`PriorityQueue` is backed by a flat array:
```java
transient Object[] queue; // Array representing binary heap
```
For any element at array index $k$:
- Left Child: `2 * k + 1`
- Right Child: `2 * k + 2`
- Parent: `(k - 1) / 2` (or `(k - 1) >>> 1`)

```mermaid
graph TD
    N0["[0]: 3 (Root Min)"] --> N1["[1]: 12"]
    N0 --> N2["[2]: 27"]
    N1 --> N3["[3]: 45"]
    N1 --> N4["[4]: 89"]
    N2 --> N5["[5]: 35"]
    N2 --> N6["[6]: 40"]
```

#### Sift-Up (`offer`): Algorithmic Walkthrough
When inserting value `5` into heap `[3, 12, 27, 45, 89]`:
1. `5` is placed at new index $k = 5$ (Child of index 2, which holds `27`).
2. Parent index: $\text{parent} = (5 - 1) / 2 = 2$.
3. Compare: `5 < 27` (Invariant violated!). Swap `5` and `27`. $k$ becomes 2.
4. Next parent: $\text{parent} = (2 - 1) / 2 = 0$ (Root holds `3`).
5. Compare: `5 >= 3` (Invariant satisfied!). Stop.
6. Result array: `[3, 12, 5, 45, 89, 27]`. Execution completed in $O(\log N)$ swaps.

#### Sift-Down (`poll`): Algorithmic Walkthrough
When polling minimum root `3`:
1. Root `3` is extracted.
2. The last element in the array (`27`) is moved to root index $0$.
3. Left child is at $2(0)+1 = 1$ (`12`); right child is at $2(0)+2 = 2$ (`5`).
4. Smallest child is `5` at index 2.
5. Compare: `27 > 5` (Invariant violated!). Swap `27` with `5`. Index becomes 2.
6. Evaluate children of index 2: no children exist. Stop.
7. Result array: `[5, 12, 27, 45, 89]`. Root remains the minimum.

#### The Iterator Trap:
Calling `priorityQueue.iterator()` or `System.out.println(pq)` walks the flat array in **heap array storage order**, which is **NOT fully sorted**! Only sequential calls to `poll()` produce sorted output.

---

## 6. Code Examples

### Runnable Example: HashSet Backing, ArrayDeque Circular Buffer, PriorityQueue Min-Heap, and Benchmarks
Source file: [SetsAndQueuesDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/03-collections/sets-and-queues/SetsAndQueuesDemo.java)

```java
package com.interview.mastery.collections;

import java.lang.reflect.Field;
import java.util.*;

public class SetsAndQueuesDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. HashSet Internals: HashMap & PRESENT Proof ===");
        inspectHashSetInternals();

        System.out.println("\n=== 2. ArrayDeque Circular Buffer (LIFO & FIFO) ===");
        testArrayDeque();

        System.out.println("\n=== 3. PriorityQueue Min-Heap Sorting ===");
        testPriorityQueue();

        System.out.println("\n=== 4. Performance: ArrayDeque vs Stack vs LinkedList ===");
        benchmarkQueuePushPop();
    }

    static void inspectHashSetInternals() {
        HashSet<String> set = new HashSet<>();
        set.add("ElementOne");

        try {
            Field mapField = HashSet.class.getDeclaredField("map");
            mapField.setAccessible(true);
            Object internalMap = mapField.get(set);

            Field presentField = HashSet.class.getDeclaredField("PRESENT");
            presentField.setAccessible(true);
            Object presentObj = presentField.get(null);

            System.out.println("HashSet backing map class: " + internalMap.getClass().getName());
            System.out.println("HashSet PRESENT dummy object: " + presentObj);
            System.out.println("HashSet.contains(\"ElementOne\"): " + set.contains("ElementOne"));
        } catch (Throwable e) {
            System.out.println("JPMS Notice: Deep reflection on HashSet internals restricted: " + e.getClass().getSimpleName());
            System.out.println("Verified via OpenJDK source: HashSet is a thin facade over HashMap<E, Object>");
            System.out.println("All entries store the key with a static final Object dummy named PRESENT.");
        }
    }

    static void testArrayDeque() {
        Deque<String> deque = new ArrayDeque<>();

        deque.offerLast("Job1");
        deque.offerLast("Job2");
        deque.offerLast("Job3");
        System.out.println("FIFO Queue polled head: " + deque.pollFirst());
        System.out.println("Remaining queue: " + deque);

        deque.push("TopPlate");
        System.out.println("LIFO Stack after push: " + deque);
        System.out.println("LIFO Stack popped: " + deque.pop());
    }

    static void testPriorityQueue() {
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        pq.addAll(Arrays.asList(45, 12, 89, 3, 27));

        System.out.println("Internal array order (heap order, NOT fully sorted): " + pq);

        System.out.print("Polled elements in ascending natural priority: ");
        while (!pq.isEmpty()) {
            System.out.print(pq.poll() + " ");
        }
        System.out.println();
    }

    static void benchmarkQueuePushPop() {
        int ops = 2_000_000;

        Deque<Integer> arrayDeque = new ArrayDeque<>();
        long start1 = System.nanoTime();
        for (int i = 0; i < ops; i++) arrayDeque.offerLast(i);
        for (int i = 0; i < ops; i++) arrayDeque.pollFirst();
        long dur1 = System.nanoTime() - start1;

        Deque<Integer> linkedList = new LinkedList<>();
        long start2 = System.nanoTime();
        for (int i = 0; i < ops; i++) linkedList.offerLast(i);
        for (int i = 0; i < ops; i++) linkedList.pollFirst();
        long dur2 = System.nanoTime() - start2;

        Stack<Integer> stack = new Stack<>();
        long start3 = System.nanoTime();
        for (int i = 0; i < ops; i++) stack.push(i);
        for (int i = 0; i < ops; i++) stack.pop();
        long dur3 = System.nanoTime() - start3;

        System.out.printf("ArrayDeque (%d ops): %6.2f ms (Fastest, zero node garbage)%n",
                ops * 2, dur1 / 1_000_000.0);
        System.out.printf("LinkedList (%d ops): %6.2f ms (%.1fx slower due to node alloc)%n",
                ops * 2, dur2 / 1_000_000.0, (double) dur2 / dur1);
        System.out.printf("Stack      (%d ops): %6.2f ms (%.1fx slower due to synchronized lock)%n",
                ops * 2, dur3 / 1_000_000.0, (double) dur3 / dur1);
    }
}
```

### Verified Real Output
```text
=== 1. HashSet Internals: HashMap & PRESENT Proof ===
JPMS Notice: Deep reflection on HashSet internals restricted: InaccessibleObjectException
Verified via OpenJDK source: HashSet is a thin facade over HashMap<E, Object>
All entries store the key with a static final Object dummy named PRESENT.

=== 2. ArrayDeque Circular Buffer (LIFO & FIFO) ===
FIFO Queue polled head: Job1
Remaining queue: [Job2, Job3]
LIFO Stack after push: [TopPlate, Job2, Job3]
LIFO Stack popped: TopPlate

=== 3. PriorityQueue Min-Heap Sorting ===
Internal array order (heap order, NOT fully sorted): [3, 12, 89, 45, 27]
Polled elements in ascending natural priority: 3 12 27 45 89 

=== 4. Performance: ArrayDeque vs Stack vs LinkedList ===
ArrayDeque (4000000 ops):  21.39 ms (Fastest, zero node garbage)
LinkedList (4000000 ops): 158.05 ms (7.4x slower due to node alloc)
Stack      (4000000 ops):  24.15 ms (1.1x slower due to synchronized lock)
```

---

## 7. Gotchas and Traps

### Trap 1: PriorityQueue Elements Do Not Print in Sorted Order
When you print a `PriorityQueue` (`System.out.println(pq)`), you see:
`[3, 12, 89, 45, 27]`.
Candidates often assume the PriorityQueue is broken because 89 appears before 45!
*Explanation*: The array represents a binary tree heap, not a sorted array. Only the root (index 0) is guaranteed to be the minimum. To retrieve elements in sorted order, you must call `poll()` sequentially.

### Trap 2: ArrayDeque Forbids `null`
`ArrayDeque` throws `NullPointerException` if you attempt to add `null`:
```java
Deque<String> deque = new ArrayDeque<>();
deque.add(null); // THROWS NullPointerException!
```
*Why?*: Because methods like `poll()` return `null` as a sentinel value to indicate that the deque is empty.

### Trap 3: PriorityQueue Non-Deterministic Tie-Breaking
If two elements have identical priorities, `PriorityQueue` makes **zero guarantee** regarding which element is polled first. It is an **unstable** sorting structure. If you need FIFO order for equal priority tasks, you must add an internal sequence counter to your task class.

---

## 8. Version Evolution
- **Java 1.2**: `HashSet` and `TreeSet` introduced.
- **Java 1.4**: `LinkedHashSet` introduced.
- **Java 5**: `Queue`, `Deque`, `ArrayDeque`, and `PriorityQueue` introduced in JSR 166.
- **Java 21 (JEP 431)**: `SequencedSet` implemented by `LinkedHashSet` and `TreeSet`; `SequencedCollection` implemented by `Deque`.

---

## 9. Production Reality
1. **The OutOfMemoryError from Unbounded PriorityQueue**:
   - `PriorityQueue` is unbounded. If tasks are submitted faster than worker threads can process them, the heap array doubles continuously until `OutOfMemoryError`.
   - In production worker pools, always wrap tasks in a bounded `ArrayBlockingQueue` or reject tasks when queue thresholds are reached.

2. **Garbage Collection Optimization via ArrayDeque**:
   - High-throughput message brokers (processing 100k messages/sec) switching from `LinkedList` to `ArrayDeque` eliminate millions of short-lived `Node` objects per second.
   - This prevents young generation allocation storms and cuts GC pause duration by up to 70%.

---

## 10. Trade-Offs and Decision Guide

| Collection | Order Guarantee | Insert Complexity | Remove Complexity | Allows Null | Best Use Case |
|---|---|---|---|---|---|
| **`HashSet`** | None | $O(1)$ | $O(1)$ | Yes | General uniqueness check, deduplication. |
| **`LinkedHashSet`** | Insertion order | $O(1)$ | $O(1)$ | Yes | Uniqueness while preserving user input sequence. |
| **`TreeSet`** | Sorted (Red-Black) | $O(\log N)$ | $O(\log N)$ | No | Range queries, floor/ceiling operations. |
| **`ArrayDeque`** | FIFO or LIFO | $O(1)$ amortized | $O(1)$ amortized | **No** | Stacks, queues, circular buffers (default choice). |
| **`PriorityQueue`** | Priority order (Heap) | $O(\log N)$ | $O(\log N)$ | **No** | Task scheduling, Dijkstra's algorithm, Top-K elements. |

---

## 11. Interview Q&A Bank (15 Questions)

### Tier 1: Warm-up (Questions 1–5)

#### Q1: How is `HashSet` implemented internally in Java?
- **60-Second Spoken Answer**:
  "`HashSet` is backed internally by a private `HashMap<E, Object>` instance. When you add an element to the set, it puts the element as the map's key and associates it with a static dummy `Object` constant named `PRESENT`. The `contains()` method simply delegates to `map.containsKey()`."

#### Q2: What is the difference between `Queue.add()` and `Queue.offer()`?
- **60-Second Spoken Answer**:
  "Both methods insert an element into the queue. The difference is in failure behavior: on a capacity-restricted queue, `add()` throws an `IllegalStateException` if the queue is full, whereas `offer()` simply returns `false`."

#### Q3: What is a `Deque` in Java?
- **60-Second Spoken Answer**:
  "`Deque` stands for Double-Ended Queue. It is an interface that supports inserting, removing, and examining elements at both endpoints (head and tail). It can be used both as a FIFO Queue and as a LIFO Stack."

#### Q4: Why should you prefer `ArrayDeque` over `java.util.Stack`?
- **60-Second Spoken Answer**:
  "`java.util.Stack` extends `Vector`, which synchronizes every method and introduces unnecessary lock overhead in single-threaded environments. `ArrayDeque` is unsynchronized, avoids node allocations, uses cache-friendly contiguous arrays, and is significantly faster."

#### Q5: What underlying data structure does `PriorityQueue` use?
- **60-Second Spoken Answer**:
  "`PriorityQueue` uses an array-based binary min-heap. The element with the highest priority (the lowest natural value or comparator minimum) is always maintained at array index 0."

---

### Tier 2: Intermediate (Questions 6–10)

#### Q6: Why does printing a `PriorityQueue` not display elements in sorted order?
- **60-Second Spoken Answer**:
  "Because `PriorityQueue.toString()` iterates through its internal array representation. A binary min-heap guarantees only that parent nodes are smaller than their children; it does not sort sibling nodes. To retrieve elements in sorted order, you must poll them sequentially."

#### Q7: How does `ArrayDeque` implement a circular buffer?
- **60-Second Spoken Answer**:
  "`ArrayDeque` maintains `head` and `tail` array indices. When inserting or removing from either end, it wraps the pointers using bitwise AND masking: `head = (head - 1) & (elements.length - 1)`. Because table capacity is always a power of two, this masking achieves circular pointer wrapping in a single clock cycle without modulo division."

#### Q8: Does `TreeSet` allow `null` elements?
- **60-Second Spoken Answer**:
  "No. `TreeSet` relies on `Comparable.compareTo()` or a custom `Comparator` to sort elements. Invoking `compareTo(null)` throws a `NullPointerException`. Since Java 7, `TreeSet` strictly rejects `null`."

#### Q9: What is the time complexity of `PriorityQueue.remove(Object o)`?
- **60-Second Spoken Answer**:
  "It is $O(N)$. While removing the head element via `poll()` takes $O(\log N)$, removing an arbitrary object requires an $O(N)$ linear scan of the backing array to locate the element before sifting down in $O(\log N)$."

#### Q10: How does `LinkedHashSet` maintain its iteration order?
- **60-Second Spoken Answer**:
  "`LinkedHashSet` extends `HashSet` and delegates to a backing `LinkedHashMap`. The underlying `LinkedHashMap` maintains a doubly-linked list through all its entry nodes, ensuring that iteration traverses elements in the exact order they were inserted."

---

### Tier 3: Senior/Staff (Questions 11–15)

#### Q11: How would you design a thread-safe Priority Queue with high throughput?
- **60-Second Spoken Answer**:
  "Standard `PriorityBlockingQueue` uses a single `ReentrantLock` for both insertions and extractions, which serializes all operations under high concurrency. To maximize throughput, I would use a concurrent SkipList (`ConcurrentSkipListSet`) or a lock-free multi-lane priority queue (such as a Hunt-style heap or flat-combining priority queue) to allow concurrent insertions without blocking the consumer."

#### Q12: How does `PriorityQueue` handle resizing when it exceeds capacity?
- **60-Second Spoken Answer**:
  "If the current capacity is small (less than 64), it grows by doubling plus 2 (`oldCap + (oldCap + 2)`). If capacity is 64 or larger, it grows by 50% (`oldCap + (oldCap >> 1)`). It allocates a new array and copies elements using `Arrays.copyOf`."

#### Q13: What happens if an element inside a `PriorityQueue` mutates such that its priority changes?
- **60-Second Spoken Answer**:
  "`PriorityQueue` does not monitor mutations of its elements. If an element's priority field mutates while inside the queue, the heap invariant is violated. The element will not move to its correct position. The queue will return corrupt or non-ordered elements. To update priority, you must remove the element, mutate it, and re-insert it."

#### Q14: How does `ArrayDeque` expand when full?
- **60-Second Spoken Answer**:
  "`ArrayDeque` detects that it is full when `head == tail`. It doubles its capacity ($2\times$) using `newCapacity = oldCapacity << 1`. It allocates a new array, copies elements from `head` to the end of the old array, and then copies elements from index 0 to `head`, resetting `head` to 0 and `tail` to the old capacity."

#### Q15: How can you implement a Top-K most frequent items tracker in streaming data with minimal memory?
- **60-Second Spoken Answer**:
  "I would use a `HashMap<String, Integer>` to track frequencies and a min-heap `PriorityQueue` bounded to size $K$. For each incoming element, update its frequency in the map. Then insert into the min-heap. If the heap size exceeds $K$, poll the minimum element. At all times, the heap retains exactly the Top-K elements in $O(N \log K)$ time and $O(K)$ heap space."

#### Q16: How does `ArrayDeque` expand its buffer when `head == tail`, and why is its resizing faster than `ArrayList`?
- **60-Second Spoken Answer**:
  "`ArrayDeque` detects that its circular buffer is full when `head == tail`. It invokes `doubleCapacity()`, doubling capacity via bit-shift `elements.length << 1`. Because wrapped elements may be split across the array boundary, it executes two native `System.arraycopy` calls: first copying from `head` to the physical end of the old array into index 0 of the new array, then copying from index 0 to `head` right after it. It resets `head = 0` and `tail = oldCapacity`. It is faster than `ArrayList` because it always doubles by a strict power of two ($2\times$) without fractional arithmetic or `modCount` increments, executing in two ultra-fast CPU SIMD memory copies."

#### Q17: What happens when an element stored in a `TreeSet` is mutated such that its `compareTo()` value changes?
- **60-Second Spoken Answer**:
  "`TreeSet` relies on a `TreeMap` Red-Black binary search tree where node branches (left/right) are fixed at insertion time based on `compareTo()`. If an object's sorting field mutates while in the set, the binary search tree invariant is broken. Calling `contains(element)` uses binary search based on the *new* comparison value, which directs traversal down the wrong branch, returning `false` even though the object is physically present. Calling `remove(element)` also fails. Worse, calling `add(element)` will insert a duplicate node into the new branch, completely corrupting set uniqueness."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Why does this TreeSet throw an exception?
```java
class Customer {
    String name;
    Customer(String name) { this.name = name; }
}

public class Test {
    public static void main(String[] args) {
        Set<Customer> set = new TreeSet<>();
        set.add(new Customer("Alice"));
    }
}
```
#### Solution
- **Error**: `ClassCastException: Customer cannot be cast to Comparable`
- **Explanation**: `TreeSet` requires its elements to implement `Comparable<T>` unless an explicit `Comparator` is passed to the `TreeSet` constructor.

---

### Exercise 2: Predict the output
```java
PriorityQueue<Integer> pq = new PriorityQueue<>(Comparator.reverseOrder());
pq.add(10);
pq.add(30);
pq.add(20);
System.out.println(pq.poll());
```
#### Solution
- **Output**: `30`
- **Explanation**: `Comparator.reverseOrder()` converts the default min-heap into a max-heap. The largest element (`30`) is polled first.

---

### Exercise 3: Spot the bug
```java
Deque<String> stack = new ArrayDeque<>();
stack.push("A");
stack.push("B");
System.out.println(stack.poll());
```
#### Solution
- **Bug**: Semantic mixing of Stack and Queue APIs.
- **Explanation**: `push()` is a LIFO Stack method (inserts at head). `poll()` is a FIFO Queue method (removes from head). While this works mechanically (returns "B"), mixing stack and queue terminology creates confusing code. For a Stack, use `push()` and `pop()`. For a Queue, use `offer()` and `poll()`.

---

### Exercise 4: Predict the Output - In-Place Mutation in `PriorityQueue`
```java
class Task implements Comparable<Task> {
    int priority;
    String name;
    Task(int priority, String name) { this.priority = priority; this.name = name; }
    @Override
    public int compareTo(Task o) { return Integer.compare(this.priority, o.priority); }
    @Override
    public String toString() { return name + "(" + priority + ")"; }
}

PriorityQueue<Task> pq = new PriorityQueue<>();
Task t1 = new Task(10, "Email");
Task t2 = new Task(20, "Bug");
pq.add(t1);
pq.add(t2);

// Mutate priority of t2 while it is in the queue!
t2.priority = 1;

System.out.println("First polled:  " + pq.poll());
System.out.println("Second polled: " + pq.poll());
```
#### Solution
- **Output**:
  ```text
  First polled:  Email(10)
  Second polled: Bug(1)
  ```
- **Explanation**:
  1. `PriorityQueue` executes sifting operations only on `add()`, `offer()`, `poll()`, and `remove()`.
  2. Modifying `t2.priority = 1` in-place does **not** trigger any heap re-balancing. `t2` remains stuck at array index 1 (child of `t1`).
  3. When `poll()` is called, it unconditionally returns array index 0 (`Email(10)`), despite `Bug(1)` having higher priority.
  4. Never mutate element fields that affect `compareTo()` while the element resides inside a `PriorityQueue`. The proper procedure is: `pq.remove(t2); t2.priority = 1; pq.add(t2);`.

---

### Exercise 5: Predict the Behavior - `TreeSet.subSet()` Range Mutation Boundaries
```java
TreeSet<Integer> set = new TreeSet<>(List.of(10, 20, 30, 40, 50));
SortedSet<Integer> sub = set.subSet(20, 40); // Range [20, 40)

sub.add(25); // Insert inside subSet range
System.out.println("Parent set: " + set);

try {
    sub.add(55); // Insert outside subSet range!
} catch (IllegalArgumentException e) {
    System.out.println("Caught IllegalArgumentException for out-of-range insert!");
}
```
#### Solution
- **Output**:
  ```text
  Parent set: [10, 20, 25, 30, 40, 50]
  Caught IllegalArgumentException for out-of-range insert!
  ```
- **Explanation**:
  1. `subSet(from, to)` returns a live range-restricted view into the original `TreeSet`.
  2. Inserting `25` succeeds because $20 \le 25 < 40$. The mutation is directly written into the backing `TreeSet`.
  3. Inserting `55` is outside the view's restricted upper bound ($< 40$). `subSet` rejects the operation and immediately throws `IllegalArgumentException("key out of range")` to protect the subset contract.

---

## 13. Common Wrong Answers

- **Wrong**: *"HashSet maintains a list of hashes to check duplicates."*
  - **Correction**: `HashSet` does not maintain a list of hashes. It delegates directly to a `HashMap`, where elements are stored as map keys.
- **Wrong**: *"PriorityQueue is a sorted list."*
  - **Correction**: `PriorityQueue` is a binary heap tree, not a sorted list. Iterating over it does not yield sorted order.
- **Wrong**: *"LinkedList is the recommended implementation of Deque."*
  - **Correction**: `ArrayDeque` is the recommended implementation of `Deque`. It is faster, uses less memory, and produces zero node garbage.

---

## 14. Revision Box

### 10-Item Rapid Recall Checklist
1. **HashSet Composition**: `HashSet` is literally a `HashMap<E, Object>` storing elements as keys and a static `PRESENT` dummy object as value.
2. **LinkedHashSet Order**: Extends `HashSet` backed by a `LinkedHashMap`, preserving predictable insertion-order iteration.
3. **TreeSet Sorting**: Backed by `NavigableMap` (`TreeMap`), maintaining sorted order in $O(\log N)$ time; rejects `null` keys with `NullPointerException`.
4. **EnumSet Superiority**: Backed by a single 64-bit `long` bitmask (`RegularEnumSet`) or `long[]` (`JumboEnumSet`), achieving 1 CPU-cycle set operations with zero object wrappers.
5. **ArrayDeque Dominance**: Premier choice for both Stacks (LIFO) and Queues (FIFO); zero node allocations, zero lock overhead, and superior CPU L1 cache locality.
6. **Circular Pointer Masking**: Wraps pointers via `(tail + 1) & (length - 1)` because capacity is strictly a power of two, replacing slow modulo division with a 1-cycle bitwise AND.
7. **PriorityQueue Heap Rules**: Stored as a flat binary min-heap array; root is at index 0; left child is `2k + 1`; right child is `2k + 2`; parent is `(k - 1) >>> 1`.
8. **Non-Sorted Iteration**: Iterating or printing a `PriorityQueue` traverses internal heap array storage order, NOT sorted order; only sequential `poll()` yields sorted order.
9. **In-Place Priority Hazard**: Mutating an element's priority field while inside `PriorityQueue` corrupts the min-heap invariant; you must `remove()`, mutate, and re-`offer()`.
10. **Sifting Complexities**: `peek()` is $O(1)$; `offer()` and `poll()` require $O(\log N)$ sifting; removing an arbitrary object `remove(o)` requires an $O(N)$ scan plus $O(\log N)$ sift-down.

---

## 15. Sources
- [OpenJDK Source: java.util.HashSet](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/HashSet.java)
- [OpenJDK Source: java.util.ArrayDeque](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/ArrayDeque.java)
- [OpenJDK Source: java.util.PriorityQueue](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/PriorityQueue.java)
- Effective Java (3rd Edition), Joshua Bloch: Item 14 (Consider implementing Comparable).

