# 31. Other Maps and ConcurrentHashMap Overview

## 1. Title and Metadata Block
- **Topic**: Other Maps and ConcurrentHashMap Overview (LinkedHashMap, LRU Cache, IdentityHashMap, WeakHashMap, EnumMap, ConcurrentHashMap Architecture)
- **Module**: `03-collections`
- **Difficulty**: Advanced to Expert
- **Estimated Study Time**: 40 minutes
- **Java Versions Covered**: Java 8 through Java 25 (LTS baseline Java 21)

---

## 2. Why Interviewers Ask This
While junior developers reach for `HashMap` for everything, senior and staff engineers select specialized map implementations based on caching strategies, object identity, reference lifecycles, and concurrency requirements.

A 3-year developer:
- Implements an LRU cache from scratch using complex pointers.
- Uses `synchronizedMap(new HashMap<>())` when thread-safety is needed.
- Doesn't know what `WeakHashMap` or `IdentityHashMap` are used for.

An 8-year senior engineer:
- Builds an LRU cache in 5 lines of code using `LinkedHashMap` and `removeEldestEntry`.
- Explains why `IdentityHashMap` uses linear probing on a flat array and compares references with `==` (essential for serialization graphs and circular object tracking).
- Knows how `WeakHashMap` relies on `ReferenceQueue` and `WeakReference` keys, and why string literals in `WeakHashMap` cause memory leaks.
- Explains the architectural evolution of `ConcurrentHashMap` from Java 7 (Segmented Locks) to Java 8+ (CAS + synchronized bin heads + `ForwardingNode` concurrent resizing).

---

## 3. Prerequisites and Links
- Prerequisites:
  - [30. HashMap Internals](30-hashmap-internals.md) - Hashing mechanics, buckets, and treeification.
  - [04. Garbage Collection Algorithms and Fundamentals](../01-jvm-internals/04-garbage-collection-algorithms-and-fundamentals.md) - Reference types (`WeakReference`, `ReferenceQueue`).
- Related Topics:
  - [34. Immutable, Unmodifiable, and Sequenced Collections](34-immutable-unmodifiable-utility-and-sequenced-collections.md) - `SequencedMap` interface in Java 21.
  - [45. Atomic Variables and CAS](../05-concurrency/45-atomic-variables-and-hardware-cas.md) - CAS mechanics inside `ConcurrentHashMap`.

---

## 4. Key Terms in Simple Words
- **LinkedHashMap**: A HashMap with a running doubly-linked list maintaining insertion order or access order.
- **LRU Cache (Least Recently Used)**: A caching policy where the oldest unaccessed item is evicted first when full.
- **IdentityHashMap**: A Map that compares keys using reference equality (`k1 == k2`) rather than `equals()`.
- **WeakHashMap**: A Map whose keys are held via `WeakReference`; entries are automatically garbage collected when keys lose strong references.
- **EnumMap**: An extremely fast, compact Map whose keys are enum constants, backed by a simple array indexed by enum `ordinal()`.
- **ForwardingNode**: A temporary placeholder node (hash = -1) placed into a `ConcurrentHashMap` bucket while that bucket is being resized to a new table.
- **`TreeBin`**: A specialized node in `ConcurrentHashMap` that acts as the root wrapper for a Red-Black tree; it holds a lightweight read-write lock state for tree balancing.
- **`CounterCell`**: A `@jdk.internal.vm.annotation.Contended` padded 64-bit integer cell used by `ConcurrentHashMap` to stripe element count updates and eliminate false sharing.
- **`ReservationNode`**: A transient placeholder node (hash = -3) placed into an empty bin during `computeIfAbsent()` to establish bucket locks before the value calculation completes.
- **`ReferenceQueue`**: A JVM queue where the Garbage Collector enqueues cleared `WeakReference` objects so `WeakHashMap` can asynchronously expunge dead entries.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Imagine organizing different types of libraries:
- **`LinkedHashMap`**: A library where every book is in a numbered cubby, but a red thread connects the books in the order they were borrowed. When space runs out, the librarian pulls the thread to find the book that was untouched the longest.
- **`IdentityHashMap`**: A high-security vault where you must present the exact physical key. A duplicate cut key with the identical shape (`equals`) is rejected.
- **`WeakHashMap`**: A coat check room where guest coats are tied to the guest's wrist with a balloon string. When the guest leaves the party (strong reference gone), the balloon pops and the coat is cleaned out.
- **`ConcurrentHashMap`**: A multi-clerk service desk where 16 clerks serve 16 separate filing cabinets simultaneously. Only when two customers need the same single file folder does one customer wait.

```
+─────────────────────────────────────────────────────────────────────────────+
|                        Specialized Map Taxonomy                             |
|                                                                             |
|  1. LinkedHashMap                                                           |
|     Table: [Bucket 0]  [Bucket 1]  [Bucket 2]                               |
|               │           │           │                                     |
|               ▼           ▼           ▼                                     |
|             Entry ───►  Entry ───►  Entry  (Doubly-linked list for LRU)     |
|                                                                             |
|  2. IdentityHashMap                                                         |
|     Flat Array: [Key1][Val1][Key2][Val2][Key3][Val3]                        |
|     Comparison: (k1 == k2) via System.identityHashCode()                    |
|                                                                             |
|  3. WeakHashMap                                                             |
|     Entry extends WeakReference<K>                                          |
|     Automatic cleanup via internal ReferenceQueue and expungeStaleEntries() |
|                                                                             |
|  4. ConcurrentHashMap (Java 8+)                                             |
|     - Lock-Free volatile reads                                              |
|     - CAS on first element insertion in an empty bin                        |
|     - synchronized(binHead) only on bucket collisions                       |
|     - Multi-threaded resizing via ForwardingNode (hash = -1)                |
+─────────────────────────────────────────────────────────────────────────────+
```

### LinkedHashMap and Building an LRU Cache
`LinkedHashMap` extends `HashMap.Node` with `before` and `after` pointers:
```java
static class Entry<K,V> extends HashMap.Node<K,V> {
    Entry<K,V> before, after;
}
```
It supports two modes via constructor:
```java
public LinkedHashMap(int initialCapacity, float loadFactor, boolean accessOrder)
```
- `accessOrder = false` (default): Iteration order matches **insertion order**.
- `accessOrder = true`: Iteration order matches **access order**. Calling `get()` or `put()` detaches the accessed node and moves it to the tail (most recently used).

#### The 5-Line LRU Cache:
```java
Map<K, V> lruCache = new LinkedHashMap<>(16, 0.75f, true) {
    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > MAX_ENTRIES; // Evicts oldest when capacity exceeded!
    }
};
```
Whenever `put()` is called, `LinkedHashMap` checks `removeEldestEntry()`. If it returns `true`, it removes the head of the linked list ($O(1)$ eviction).

### IdentityHashMap: Identity over Equality
Standard `HashMap` uses `equals()` and `hashCode()`.
`IdentityHashMap` uses:
- **Reference Identity**: `k1 == k2`.
- **Identity Hash**: `System.identityHashCode(k1)`.
- **Internal Storage**: It does not use `Node[]` chains! It uses a single flat array: `table[i] = key; table[i+1] = value;`. Collisions are resolved using **linear probing** (stepping to the next adjacent slot).

#### Critical Enterprise Use Cases:
1. **Serialization and Object Graphs (Jackson, Kryo)**: When serializing cyclic object graphs (e.g. `Parent` points to `Child`, `Child` points back to `Parent`), the serializer must track visited instances by exact object address to prevent infinite loops.
2. **Proxy Caching & Spring Context**: Tracking which exact bean instances have already been wrapped in dynamic proxies.

### WeakHashMap: Ephemeral Metadata Caches
`WeakHashMap` stores keys as `WeakReference<K>` objects registered with a `ReferenceQueue`:
```java
private static class Entry<K,V> extends WeakReference<Object> implements Map.Entry<K,V>
```
When the garbage collector determines that a key is no longer strongly reachable anywhere in the application:
1. The GC clears the weak reference and places the `Entry` into the map's `ReferenceQueue`.
2. On subsequent calls to `get()`, `put()`, or `size()`, `WeakHashMap` calls `expungeStaleEntries()`.
3. It polls the queue and removes the corresponding value from the table, preventing memory leaks!

#### The String Literal Trap in WeakHashMap:
```java
WeakHashMap<String, Metadata> map = new WeakHashMap<>();
map.put("constantKey", new Metadata());
// "constantKey" is in the JVM String Pool (Strong reference)!
// It will NEVER be collected! WeakHashMap acts like a permanent leak!
```
Keys in a `WeakHashMap` must be transient, dynamically allocated objects, never interned strings or enum singletons.

### ConcurrentHashMap: Modern Architecture (Java 8 to 25)
In Java 7, `ConcurrentHashMap` used 16 independent `Segment` locks (extending `ReentrantLock`). This capped concurrent writers at 16.

In Java 8+, `ConcurrentHashMap` completely redesigned concurrency:
1. **Reads**: 100% lock-free using volatile reads (`tabAt`).
2. **First Element in Bucket**: Inserted using non-blocking **CAS** (`compareAndSet`). Zero lock acquisition!
3. **Collisions in Bucket**: Acquires a lightweight intrinsic lock on the **first node of that specific bucket** (`synchronized (f)`). Different buckets execute concurrently without blocking each other.
4. **Treeification**: Bins treeify into `TreeBin` when collisions reach 8.
5. **Concurrent Resizing**: When resizing, worker threads help migrate buckets. Migrated buckets are marked with a special `ForwardingNode` (hash = -1). If a thread tries to write to a forwarded bucket, it assists in resizing the remaining buckets!

```mermaid
flowchart TD
    Start["map.put(key, value)"] --> NullCheck{"key == null || value == null?"}
    NullCheck -->|"Yes"| NPE["Throw NullPointerException (Zero Ambiguity)"]
    NullCheck -->|"No"| Loop["Enter Infinite For Loop (CAS Retry)"]
    
    Loop --> CheckTable{"table uninitialized?"}
    CheckTable -->|"Yes"| Init["initTable() via CAS on sizeCtl"]
    CheckTable -->|"No"| CalcBin{"tabAt(binIndex) == null?"}
    
    CalcBin -->|"Yes (Empty Bin)"| CAS["casTabAt(binIndex, null, newNode)<br/>(Lock-Free Insertion)"]
    CAS -->|"CAS Succeeded"| Count["addCount(1L) via CounterCells"]
    CAS -->|"CAS Failed (Race)"| Loop
    
    CalcBin -->|"No"| Forward{"binHead.hash == MOVED (-1)?"}
    Forward -->|"Yes"| Help["helpTransfer()<br/>(Assist Multi-Threaded Resizing)"]
    Help --> Loop
    
    Forward -->|"No (Normal Bin)"| Sync["synchronized (binHead)"]
    Sync --> CheckNode{"binHead is TreeBin or Node?"}
    CheckNode -->|"TreeBin"| PutTree["putTreeVal() with ReadWriteLock balancing"]
    CheckNode -->|"Node"| PutList["Linear scan and append at tail"]
    PutTree --> TreeCheck{"Bin size >= 8?"}
    PutList --> TreeCheck
    TreeCheck -->|"Yes"| Treeify["treeifyBin() (if cap >= 64)"]
    TreeCheck -->|"No"| Count
    Treeify --> Count
```

### Java 21 `SequencedMap` on `LinkedHashMap` (JEP 431)
Java 21 upgraded `LinkedHashMap` to implement `java.util.SequencedMap`, providing a clean, standard API for bidirectional map operations without manual iterator manipulation:

| Method | Behavior | Complexity |
|---|---|---|
| `map.firstEntry()` | Returns lowest-key or eldest-accessed entry | $O(1)$ |
| `map.lastEntry()` | Returns highest-key or newest-accessed entry | $O(1)$ |
| `map.pollFirstEntry()` | Removes and returns the eldest entry (simplifies manual LRU eviction) | $O(1)$ |
| `map.pollLastEntry()` | Removes and returns the newest entry | $O(1)$ |
| `map.putFirst(K, V)` | Inserts or relocates entry to the head of the map | $O(1)$ |
| `map.putLast(K, V)` | Inserts or relocates entry to the tail of the map | $O(1)$ |
| `map.reversed()` | Returns a live reverse-ordered view of the map | $O(1)$ zero-copy |

### Comprehensive Map Implementation Master Comparison Matrix

| Feature | `HashMap` | `LinkedHashMap` | `TreeMap` | `IdentityHashMap` | `WeakHashMap` | `EnumMap` | `ConcurrentHashMap` |
|---|---|---|---|---|---|---|---|
| **Key Comparison** | `equals()` | `equals()` | `compareTo()` / `Comparator` | `==` (Identity) | `equals()` | `==` (Ordinal) | `equals()` |
| **Hash Strategy** | `h ^ (h >>> 16)` | `h ^ (h >>> 16)` | None (Tree comparison) | `System.identityHashCode` | `h ^ (h >>> 16)` | Direct `ordinal()` | `(h ^ (h >>> 16)) & 0x7fffffff` |
| **Backing Structure** | Node array + TreeNodes | Node array + Doubly linked list | Red-Black Tree (`Entry`) | Flat `Object[]` array | Node array (`WeakReference`) | Single dense `Object[]` | Node array + TreeBins |
| **Collision Resolution**| Chaining + Red-Black Tree | Chaining + Red-Black Tree | Binary Search Tree | Open addressing (Linear probing) | Chaining | Zero collisions possible | Chaining + TreeBin |
| **Ordering** | None | Insertion or Access Order | Sorted Natural/Comparator | Non-deterministic | None | Enum Declaration Order | None |
| **Thread Safety** | Unsafe | Unsafe | Unsafe | Unsafe | Unsafe | Unsafe | **Thread-Safe (Lock-Free reads + Bin locks)** |
| **Null Keys / Values** | 1 Null Key, Any Null Val | 1 Null Key, Any Null Val | No Null Keys (NPE), Any Null Val | Allowed | 1 Null Key, Any Null Val | No Null Keys (NPE), Any Null Val | **NO NULL KEYS OR VALUES (Throws NPE)** |

#### Atomic Mutation Methods:
Never use the anti-pattern `if (!map.containsKey(k)) map.put(k, v);` in concurrent code. Use atomic methods:
- `map.putIfAbsent(k, v)`: Atomically inserts if absent.
- `map.computeIfAbsent(k, key -> buildExpensive(key))`: Computes value atomically once.
- `map.merge(k, 1, Integer::sum)`: Atomic thread-safe counter.

---

## 6. Code Examples

### Runnable Example: LinkedHashMap LRU Eviction, IdentityHashMap, WeakHashMap GC, and ConcurrentHashMap Merge
Source file: [OtherMapsDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/03-collections/other-maps/OtherMapsDemo.java)

```java
package com.interview.mastery.collections;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class OtherMapsDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. LinkedHashMap LRU Cache Eviction ===");
        testLRUCache();

        System.out.println("\n=== 2. IdentityHashMap vs Standard HashMap ===");
        testIdentityHashMap();

        System.out.println("\n=== 3. WeakHashMap Garbage Collection Clean-up ===");
        testWeakHashMap();

        System.out.println("\n=== 4. ConcurrentHashMap Atomic Compute & Merge ===");
        testConcurrentHashMap();
    }

    static void testLRUCache() {
        Map<String, String> lruCache = new LinkedHashMap<>(4, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, String> eldest) {
                return size() > 3;
            }
        };

        lruCache.put("k1", "Page1");
        lruCache.put("k2", "Page2");
        lruCache.put("k3", "Page3");
        System.out.println("Initial 3 entries: " + lruCache.keySet());

        lruCache.get("k1");
        System.out.println("After accessing k1 (k1 moved to most-recent): " + lruCache.keySet());

        lruCache.put("k4", "Page4");
        System.out.println("After inserting k4 (k2 was evicted): " + lruCache.keySet());
    }

    static void testIdentityHashMap() {
        Map<String, String> standardMap = new HashMap<>();
        Map<String, String> identityMap = new IdentityHashMap<>();

        String key1 = new String("dupKey");
        String key2 = new String("dupKey");

        System.out.println("key1.equals(key2): " + key1.equals(key2));
        System.out.println("key1 == key2:      " + (key1 == key2));

        standardMap.put(key1, "Val1");
        standardMap.put(key2, "Val2");

        identityMap.put(key1, "Val1");
        identityMap.put(key2, "Val2");

        System.out.println("HashMap size:         " + standardMap.size() + " -> " + standardMap);
        System.out.println("IdentityHashMap size: " + identityMap.size() + " -> " + identityMap);
    }

    static void testWeakHashMap() throws InterruptedException {
        Map<Object, String> weakMap = new WeakHashMap<>();

        Object strongKey1 = new Object();
        Object transientKey2 = new Object();

        weakMap.put(strongKey1, "Retained Value");
        weakMap.put(transientKey2, "Transient Value");

        System.out.println("WeakHashMap size before GC: " + weakMap.size());

        transientKey2 = null;

        System.gc();
        Thread.sleep(100);

        System.out.println("WeakHashMap size after GC (transient key collected): " + weakMap.size());
        System.out.println("Remaining keys: " + weakMap.keySet());
    }

    static void testConcurrentHashMap() {
        Map<String, Integer> wordCounts = new ConcurrentHashMap<>();

        String[] words = {"apple", "banana", "apple", "cherry", "apple", "banana"};
        for (String w : words) {
            wordCounts.merge(w, 1, Integer::sum);
        }
        System.out.println("Word counts via atomic merge: " + wordCounts);

        wordCounts.computeIfAbsent("date", k -> 100);
        System.out.println("After computeIfAbsent('date'): " + wordCounts);
    }
}
```

### Verified Real Output
```text
=== 1. LinkedHashMap LRU Cache Eviction ===
Initial 3 entries: [k1, k2, k3]
After accessing k1 (k1 moved to most-recent): [k2, k3, k1]
After inserting k4 (k2 was evicted): [k3, k1, k4]

=== 2. IdentityHashMap vs Standard HashMap ===
key1.equals(key2): true
key1 == key2:      false
HashMap size:         1 -> {dupKey=Val2}
IdentityHashMap size: 2 -> {dupKey=Val2, dupKey=Val1}

=== 3. WeakHashMap Garbage Collection Clean-up ===
WeakHashMap size before GC: 2
WeakHashMap size after GC (transient key collected): 1
Remaining keys: [java.lang.Object@73d16e93]

=== 4. ConcurrentHashMap Atomic Compute & Merge ===
Word counts via atomic merge: {banana=2, apple=3, cherry=1}
After computeIfAbsent('date'): {banana=2, date=100, apple=3, cherry=1}
```

---

## 7. Gotchas and Traps

### Trap 1: `ConcurrentHashMap` Rejects `null` Keys and `null` Values
Unlike standard `HashMap`, calling `map.put(null, "val")` or `map.put("key", null)` on a `ConcurrentHashMap` immediately throws `NullPointerException`!
*Why?*: In concurrent maps, if `map.get(k)` returns `null`, you cannot distinguish between "key is not present" and "key is present with value null" without calling `containsKey()`. In a multithreaded environment, the key could be added or removed between the two calls, causing ambiguous race conditions.

### Trap 2: LinkedHashMap LRU Is NOT Thread-Safe
`LinkedHashMap` in access-order mode mutates its internal linked list pointers on every single `get()` operation!
If two threads call `get()` concurrently on a `LinkedHashMap`, they corrupt the `before`/`after` pointers without throwing an exception, leading to infinite loops or lost entries.
**Fix**: Wrap with `Collections.synchronizedMap(new LinkedHashMap<>(...))` or use Caffeine/Guava Cache for concurrent LRU.

### Trap 3: Values Holding References to Keys in `WeakHashMap`
If the **value** object in a `WeakHashMap` holds a strong reference back to the **key** object:
```java
Key key = new Key();
Value val = new Value(key); // Circular reference!
weakMap.put(key, val);
```
The strong reference from `val` keeps `key` alive forever! The key is never collected, and `WeakHashMap` will never expunge the entry.

---

## 8. Version Evolution
- **Java 1.4**: `LinkedHashMap` and `IdentityHashMap` introduced.
- **Java 5**: `ConcurrentHashMap` (segmented locks) and `EnumMap` introduced in JSR 166.
- **Java 8**: `ConcurrentHashMap` rewritten to use CAS + synchronized bin heads + TreeBins, adding `computeIfAbsent()` and `merge()`.
- **Java 21 (JEP 431)**: `LinkedHashMap` implements `SequencedMap`, providing `firstEntry()`, `lastEntry()`, `pollFirstEntry()`, and `pollLastEntry()`.

---

## 9. Production Reality
1. **The Distributed Lock Cache Memory Leak**:
   - A team used `WeakHashMap<String, Lock>` to cache per-user distributed locks.
   - User IDs were generated from database strings. Because strings were frequently interned or retained by JSON parsers, the weak references never triggered.
   - The cache held 20 million lock entries, exhausting Old Generation heap.
   - Fix: Wrap custom keys in distinct un-interned objects or use a bounded Caffeine cache with explicit time-to-idle expiration.

2. **EnumMap for Configuration and State Machines**:
   - In a high-frequency trading matching engine, routing orders by `OrderStatus` using `HashMap<OrderStatus, Handler>` had noticeable hash computation and object wrapper overhead.
   - Switching to `EnumMap<OrderStatus, Handler>` converted map lookups into a direct, single array index read (`table[status.ordinal()]`), boosting dispatch speed by 4x.

---

## 10. Trade-Offs and Decision Guide

| Map Type | Key Equality | Thread Safe | Eviction Support | Memory Layout | Best Use Case |
|---|---|---|---|---|---|
| **`LinkedHashMap`** | `equals()` | No | Yes (`removeEldestEntry`) | Hash table + Doubly-linked list | In-memory LRU cache, audit logs. |
| **`IdentityHashMap`** | `==` | No | No | Flat array, linear probing | Object graph serialization, deep clone engines. |
| **`WeakHashMap`** | `equals()` | No | Yes (GC-driven) | Hash table with `WeakReference` keys | Ephemeral metadata associated with existing objects. |
| **`EnumMap`** | `ordinal()` | No | No | Single compact array | Any map where keys are enum constants. |
| **`ConcurrentHashMap`** | `equals()` | Yes | No | Array + CAS + synchronized bin nodes | Highly concurrent multi-threaded applications. |

---

## 11. Interview Q&A Bank (15 Questions)

### Tier 1: Warm-up (Questions 1–5)

#### Q1: How does `LinkedHashMap` maintain order?
- **60-Second Spoken Answer**:
  "`LinkedHashMap` extends `HashMap` and enhances its nodes with two extra pointers: `before` and `after`. These pointers form a doubly-linked list running through all entries. By default, it preserves the **insertion order** of keys. If constructed with `accessOrder = true`, it orders entries by **last accessed** order."

#### Q2: How do you build an LRU Cache using `LinkedHashMap`?
- **60-Second Spoken Answer**:
  "You instantiate `LinkedHashMap` with `accessOrder = true` and override the protected method `removeEldestEntry(Map.Entry eldest)`. In that method, return `true` whenever `size() > MAX_CAPACITY`. When a new entry is added, `LinkedHashMap` automatically evicts the oldest unaccessed entry at the head of the linked list."

#### Q3: What is the difference between `IdentityHashMap` and `HashMap`?
- **60-Second Spoken Answer**:
  "`HashMap` compares keys using `equals()` and computes indices using `hashCode()`. `IdentityHashMap` compares keys using reference equality (`k1 == k2`) and uses `System.identityHashCode()`. It also uses a flat array with linear probing rather than bucket node chains."

#### Q4: Why does `ConcurrentHashMap` forbid `null` keys and values?
- **60-Second Spoken Answer**:
  "To eliminate ambiguity in concurrent environments. In a single-threaded map, if `get(k)` returns `null`, you can call `containsKey(k)` to check if the key was present. In a multithreaded map, another thread could insert or delete the key between the two calls, causing race conditions."

#### Q5: What makes `EnumMap` faster than `HashMap`?
- **60-Second Spoken Answer**:
  "`EnumMap` keys are known enum constants. Internally, `EnumMap` is backed by a simple Java array whose indices correspond to the enum's `ordinal()`. Lookups involve zero hash code computation, zero collision chaining, and execute as a direct array index read: `table[key.ordinal()]`."

---

### Tier 2: Intermediate (Questions 6–10)

#### Q6: How does `WeakHashMap` automatically clean up entries?
- **60-Second Spoken Answer**:
  "`WeakHashMap` keys are wrapped in `WeakReference` objects attached to an internal `ReferenceQueue`. When the JVM garbage collector discovers that a key has no strong references remaining in memory, it clears the weak reference and places it in the queue. On subsequent calls to map operations (such as `get` or `put`), `WeakHashMap` polls the queue and removes the corresponding entry from the table."

#### Q7: Why is `LinkedHashMap` in access-order mode unsafe for concurrent reads?
- **60-Second Spoken Answer**:
  "In access-order mode, calling `get()` is not a read-only operation; it mutates the map by detaching the accessed entry from the doubly-linked list and reattaching it at the tail. If two threads invoke `get()` concurrently, they concurrently mutate the `before` and `after` pointers, resulting in circular pointer corruption or lost nodes."

#### Q8: How did the concurrency mechanism of `ConcurrentHashMap` change from Java 7 to Java 8?
- **60-Second Spoken Answer**:
  "Java 7 partitioned the map into a fixed array of 16 `Segment` locks (extending `ReentrantLock`), which limited concurrent writers to 16. Java 8 removed segments entirely. It uses lock-free volatile reads, CAS for inserting into empty buckets, and locks only the first node of a specific bucket (`synchronized (node)`) when collisions occur, supporting thousands of concurrent writers."

#### Q9: What is a `ForwardingNode` in `ConcurrentHashMap`?
- **60-Second Spoken Answer**:
  "A `ForwardingNode` is a marker node with a special hash value of -1 placed into the head of a bucket during table resizing. It contains a pointer to the new, expanded table. When reader threads encounter a `ForwardingNode`, they seamlessly redirect their search to the new table, while writer threads assist in migrating remaining buckets."

#### Q10: What is the difference between `putIfAbsent()` and `computeIfAbsent()` in `ConcurrentHashMap`?
- **60-Second Spoken Answer**:
  "`putIfAbsent(k, v)` evaluates the value expression eagerly regardless of whether the key is present. `computeIfAbsent(k, mappingFunction)` evaluates the mapping function lazily only if the key is genuinely absent. Furthermore, `computeIfAbsent` executes the mapping function atomically under the bucket lock, guaranteeing it is executed at most once."

---

### Tier 3: Senior/Staff (Questions 11–15)

#### Q11: Why is `WeakHashMap` unsuitable for caching values that reference their own keys?
- **60-Second Spoken Answer**:
  "If the value stored in a `WeakHashMap` retains a strong reference directly or indirectly back to the key, that reference creates a strong reachability path from the value to the key. Because the map holds strong references to its values, the key is never weakly reachable, preventing the GC from reclaiming it and rendering `WeakHashMap` ineffective as a self-cleaning cache."

#### Q12: How does `ConcurrentHashMap` handle the `size()` calculation without locking the entire table?
- **60-Second Spoken Answer**:
  "`ConcurrentHashMap` uses a mechanism derived from `LongAdder`. It maintains a `baseCount` field and an array of `CounterCell` objects. When threads update the map, they attempt to increment `baseCount` via CAS. If contention occurs, they update separate counter cells. When `size()` is called, it sums `baseCount` and all cells without acquiring locks, yielding an eventually consistent snapshot."

#### Q13: What happens if `computeIfAbsent()` inside a `ConcurrentHashMap` attempts to update the same map recursively?
- **60-Second Spoken Answer**:
  "Because `computeIfAbsent()` holds the lock on that specific bucket bin during computation, attempting to perform a mutative operation on the same bucket from inside the mapping function causes an immediate deadlock or throws an `IllegalStateException`. Recursive map mutations inside compute callbacks are strictly forbidden."

#### Q14: How does `IdentityHashMap` resolve hash collisions without linked lists?
- **60-Second Spoken Answer**:
  "`IdentityHashMap` uses open addressing with linear probing. Its backing table stores keys and values in alternating adjacent elements: `[k0, v0, k1, v1, ...]`. When a collision occurs, it simply increments the index by 2 to check the next adjacent key slot until an empty slot is found."

#### Q15: How would you design a thread-safe, high-concurrency LRU cache with sub-microsecond latency?
- **60-Second Spoken Answer**:
  "I would not use `Collections.synchronizedMap(new LinkedHashMap())` because its global lock serializes all reads. Instead, I would model the design after **Caffeine Cache**: use a `ConcurrentHashMap` for lock-free $O(1)$ reads, combined with lock-free ring buffers (like a striped Discard-On-Contention buffer) to record access events asynchronously. A dedicated background thread drains access events to maintain eviction order via Window TinyLFU, achieving near-perfect hit ratios with zero read contention."

#### Q16: How does `ConcurrentHashMap` coordinate cooperative resizing across multiple threads using `transfer()` and `sizeCtl`?
- **60-Second Spoken Answer**:
  "In `ConcurrentHashMap`, resizing is cooperative and non-blocking for readers. When a thread triggers expansion, it sets `sizeCtl` to a negative bitwise stamp: `(resizeStamp(n) << 16) + 2`. The table bins are partitioned into chunks called 'strides' (minimum 16 bins per thread). A worker thread claims a stride, locks each bin head, migrates nodes into `loHead` and `hiHead` lists, and overwrites the old bin head with a `ForwardingNode` pointing to `nextTable`. Any other thread attempting a write or encountering a `ForwardingNode` calls `helpTransfer()`, increments `sizeCtl` via CAS, and claims an uncopied stride. Readers encountering a `ForwardingNode` simply forward their read to `nextTable` with zero blocking."

#### Q17: What is the architectural difference between `TreeMap` and `LinkedHashMap`, and why does `TreeMap` require consistent `compareTo()` and `equals()`?
- **60-Second Spoken Answer**:
  "`LinkedHashMap` is a hash table ($O(1)$) augmented with a doubly-linked list maintaining insertion order or LRU access order. `TreeMap` is a Red-Black tree ($O(\log N)$) maintaining keys in strictly sorted order. The critical difference is equality: `HashMap` and `LinkedHashMap` test key uniqueness using `equals()`. `TreeMap` completely ignores `equals()` and determines key uniqueness strictly using `comparator.compare(k1, k2) == 0` (or `k1.compareTo(k2) == 0`). If `compareTo()` returns 0 for two objects where `equals()` is false (such as `new BigDecimal("2.0")` and `new BigDecimal("2.00")`), `TreeMap` considers them identical keys and overwrites the value, directly violating the standard `Map` contract."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Why does this ConcurrentHashMap code throw an exception?
```java
Map<String, String> map = new ConcurrentHashMap<>();
map.computeIfAbsent("key1", k -> {
    map.put("key2", "val2");
    return "val1";
});
```
#### Solution
- **Result**: Potential dead-lock or `IllegalStateException`.
- **Explanation**: Modifying the same `ConcurrentHashMap` inside a `computeIfAbsent()` callback risks deadlock if the second key maps to the same bucket lock or triggers a table resize.

---

### Exercise 2: Why doesn't WeakHashMap clean up these keys?
```java
WeakHashMap<String, String> map = new WeakHashMap<>();
map.put("session_token_123", "UserAlice");
System.gc();
System.out.println("Size: " + map.size());
```
#### Solution
- **Output**: `Size: 1`
- **Explanation**: String literals like `"session_token_123"` reside in the JVM String Constant Pool. The String Pool retains a strong reference to the literal for the entire lifetime of the JVM. Because the key is never eligible for garbage collection, `WeakHashMap` never cleans it up.
- **Fix**: Use dynamically allocated keys: `map.put(new String("session_token_123"), "UserAlice");`.

---

### Exercise 3: Predict the output
```java
Map<String, String> map = new IdentityHashMap<>();
String a = "test";
String b = "test";
map.put(a, "First");
map.put(b, "Second");
System.out.println(map.size());
```
#### Solution
- **Output**: `1`
- **Explanation**: String literals are interned by the compiler. Both `a` and `b` point to the exact same memory address in the String Pool (`a == b` is `true`). Therefore, `IdentityHashMap` treats them as the identical key and overwrites the value.

---

### Exercise 4: Predict the Output - `IdentityHashMap` with Autoboxed Integers
```java
Map<Integer, String> map = new IdentityHashMap<>();
map.put(100, "One Hundred A");
map.put(100, "One Hundred B");
map.put(1000, "One Thousand A");
map.put(1000, "One Thousand B");

System.out.println("Map size: " + map.size());
```
#### Solution
- **Output**:
  ```text
  Map size: 3
  ```
- **Explanation**:
  1. `IdentityHashMap` compares keys using reference equality (`k1 == k2`).
  2. The integer `100` falls within the default `IntegerCache` range ($-128$ to $127$). Autoboxing `Integer.valueOf(100)` returns the identical cached object reference (`key1 == key2` is `true`). The second `put(100, ...)` replaces the first.
  3. The integer `1000` is outside the cache range. Each autoboxing operation allocates a **new separate `Integer` object** on the heap (`key3 == key4` is `false`).
  4. `IdentityHashMap` treats the two `1000` instances as distinct keys, creating two separate entries! Total size = $1 + 2 = 3$.

---

### Exercise 5: Predict the Behavior - `LinkedHashMap` in Access-Order During Iteration
```java
Map<String, Integer> map = new LinkedHashMap<>(16, 0.75f, true); // accessOrder = true
map.put("Alpha", 1);
map.put("Beta", 2);

try {
    for (String key : map.keySet()) {
        map.get(key); // Reading inside enhanced for-loop
    }
} catch (ConcurrentModificationException e) {
    System.out.println("Caught ConcurrentModificationException during get()!");
}
```
#### Solution
- **Output**:
  ```text
  Caught ConcurrentModificationException during get()!
  ```
- **Explanation**:
  1. In standard maps, `get()` is a non-mutating read operation.
  2. In `LinkedHashMap` configured with `accessOrder = true`, calling `get()` detaches the accessed entry from the doubly-linked list and reattaches it at the tail (most recently used).
  3. This is an explicit **structural modification** that increments `modCount++`!
  4. On the very next loop iteration, the iterator detects `modCount != expectedModCount` and immediately throws `ConcurrentModificationException`.
  5. Never call `get()` or `put()` on an access-ordered `LinkedHashMap` while iterating over its views.

---

## 13. Common Wrong Answers

- **Wrong**: *"ConcurrentHashMap uses Segment locks in Java 21."*
  - **Correction**: Segment locks were removed in Java 8. Modern `ConcurrentHashMap` uses CAS for empty buckets and standard `synchronized` locks on individual bucket head nodes.
- **Wrong**: *"LinkedHashMap is an LRU cache by default."*
  - **Correction**: By default, `LinkedHashMap` maintains **insertion order**, not access order. To become an LRU cache, it must be constructed with `accessOrder = true` and override `removeEldestEntry()`.
- **Wrong**: *"WeakHashMap cleans up entries as soon as the value has no references."*
  - **Correction**: `WeakHashMap` is sensitive ONLY to the reachability of its **keys**, not its values.

---

## 14. Revision Box

### 10-Item Rapid Recall Checklist
1. **LinkedHashMap Ordering Modes**: Default is insertion-order (`accessOrder = false`); access-order (`accessOrder = true`) moves touched entries to the tail on `get()` and `put()`.
2. **5-Line LRU Cache**: Subclass `LinkedHashMap(cap, lf, true)` and override `removeEldestEntry()` to return `size() > MAX_CAPACITY`.
3. **IdentityHashMap Contract**: Compares keys strictly by reference identity (`k1 == k2`) and `System.identityHashCode()`; backed by a flat `Object[]` array using linear probing.
4. **IdentityHashMap Use Cases**: Cyclic object graph serialization (Jackson, Kryo) and dynamic proxy tracking where duplicate distinct instances must not collide.
5. **WeakHashMap Mechanics**: Keys wrapped in `WeakReference` with an internal `ReferenceQueue`. Stale entries are polled and expunged during subsequent map operations.
6. **WeakHashMap Traps**: String literals and enum singletons are held strongly by the JVM, preventing garbage collection and turning `WeakHashMap` into a permanent leak. Values holding references to keys also prevent collection.
7. **EnumMap Superiority**: Backed by a dense flat array indexed directly by enum `ordinal()`; zero hash code computation, zero collision chains, and minimal memory footprint.
8. **ConcurrentHashMap Java 8 Architecture**: Segment locks removed; reads are lock-free (`tabAt`); empty bin inserts use CAS; collisions lock only the bin head node (`synchronized (f)`).
9. **Cooperative Resizing**: Multi-threaded resizing partitions the table into strides; migrated bins receive a `ForwardingNode` (hash = -1); helper threads assist resizing via `helpTransfer()`.
10. **Strict Null Hostility**: `ConcurrentHashMap` forbids both `null` keys and `null` values to eliminate race conditions between `get() == null` and `containsKey()`.

---

## 15. Sources
- [OpenJDK Source: java.util.LinkedHashMap](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/LinkedHashMap.java)
- [OpenJDK Source: java.util.concurrent.ConcurrentHashMap](https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/concurrent/ConcurrentHashMap.java)
- [JEP 431: Sequenced Collections (Java 21)](https://openjdk.org/jeps/431)
- Effective Java (3rd Edition), Joshua Bloch: Item 7 (Eliminate obsolete object references), Item 37 (Use EnumMap instead of ordinal indexing).

