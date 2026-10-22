# 48. Concurrent Collections and Blocking Queues

```text
Module: 05-concurrency
Difficulty: Advanced
Estimated Study Time: 55–70 minutes
Java Versions Covered: Java 8, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Concurrent Collections, Blocking Queue Architecture, Direct Handoffs, and Delay Ordering
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.concurrent.ArrayBlockingQueue`, `java.util.concurrent.LinkedBlockingQueue`, `java.util.concurrent.SynchronousQueue`, `java.util.concurrent.DelayQueue`, `java.util.concurrent.ConcurrentLinkedQueue`, `java.util.concurrent.CopyOnWriteArrayList`

---

## 2. Why Interviewers Ask This
Interviewers ask about blocking queues and concurrent collections to evaluate **low-level data structure design, synchronization topologies, and memory overhead tradeoffs**.
Junior developers use `Collections.synchronizedList()` or assume all blocking queues behave the same under the hood.
Senior engineers know the exact architectural differences:
- `ArrayBlockingQueue` uses a **single `ReentrantLock`** for both producers and consumers, meaning a producer writing an item contends directly with a consumer reading an item.
- `LinkedBlockingQueue` uses **two separate locks (`putLock` and `takeLock`)**, allowing producers and consumers to operate completely in parallel without contending for the same lock.
- `SynchronousQueue` has an effective capacity of **zero**, functioning as a direct thread-to-thread rendezvous handoff mechanism.
- `DelayQueue` enforces time-based ordering using a heap and the **Leader-Follower thread pattern** to minimize unnecessary wakeups.

Interviewers probe:
1. Single-lock (`ArrayBlockingQueue`) vs Two-lock (`LinkedBlockingQueue`) concurrency tradeoffs.
2. How `SynchronousQueue` transfers data without storing elements in memory.
3. The Leader-Follower thread pattern inside `DelayQueue`.
4. Lock-free queue algorithms (the Michael-Scott algorithm in `ConcurrentLinkedQueue`).
5. When `CopyOnWriteArrayList` is brilliant versus when its memory allocation causes full GCs.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [03-collections/32-sets-queues-deques-and-priorityqueue.md](../03-collections/32-sets-queues-deques-and-priorityqueue.md): Queue contracts and array vs linked structures.
  - [05-concurrency/44-locks-and-conditions.md](44-locks-and-conditions.md): Explicit locks and condition queues.
- **Related Guides**:
  - [05-concurrency/45-atomics-cas-and-lock-free-programming.md](45-atomics-cas-and-lock-free-programming.md): Lock-free CAS loops.
  - [05-concurrency/46-executors-and-thread-pools.md](46-executors-and-thread-pools.md): How executors use blocking queues for work buffering.

---

## 4. Key Terms in Simple Words
- **BlockingQueue**: A queue that blocks a producer trying to insert when full, and blocks a consumer trying to extract when empty.
- **Two-Lock Queue**: A concurrent queue design that uses one lock for the head (`takeLock`) and another lock for the tail (`putLock`).
- **SynchronousQueue**: A zero-capacity queue where each `put()` must wait for a corresponding `take()`, and vice versa.
- **DelayQueue**: A time-ordered unbounded blocking queue whose elements can only be taken when their designated delay has expired.
- **Leader-Follower Pattern**: A concurrency pattern where only one thread (the leader) waits with a timeout for the next timed event, while other threads wait indefinitely, avoiding mass wakeups.
- **Copy-On-Write**: A strategy where mutation operations clone the underlying array, allowing readers to traverse snapshots lock-free.
- **ForwardingNode**: A special sentinel node (`hash = -1`) placed at the head of a bucket in `ConcurrentHashMap` during resizing, redirecting readers and helper threads to the new table.
- **CounterCell Striping**: A technique using an array of cache-line padded 64-bit counters (`@Contended`) that threads update independently via hash-based thread probes to avoid CAS bus contention.
- **Weakly Consistent Iterator**: An iterator that never throws `ConcurrentModificationException`, reflects the collection state at or after iterator creation, and traverses each element at most once.
- **TransferQueue**: A sub-interface of `BlockingQueue` where producers can block until a consumer actually receives the transferred element (`transfer(e)`).
- **Skip-List**: A probabilistic multi-level linked data structure that provides $O(\log n)$ search, insert, and delete lock-free using CAS pointers.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine a warehouse package transfer station:
- **`ArrayBlockingQueue`**: A small steel lockbox with a single key. The delivery driver needs the key to put a box in; the courier needs the *same key* to take a box out. If both arrive at once, one must wait.
- **`LinkedBlockingQueue`**: A long tunnel with a door on the left (Entrance Key) and a door on the right (Exit Key). The delivery driver puts boxes in the left door without ever disturbing the courier taking boxes from the right door.
- **`SynchronousQueue`**: No storage room at all! The delivery driver stands at the curb and refuses to let go of the package until the courier touches the package with their own hands.
- **`DelayQueue`**: An oven with a timer. You place 3 pies in the oven. Even though you are hungry, the oven door stays locked until the timer for Pie 1 rings.

### 5.2 Plain-Language Idea
In a multi-threaded application, queues are the primary communication channel between Producer threads and Consumer threads.
If you use standard `LinkedList` or `ArrayList`, concurrent operations corrupt pointers. If you wrap them in `synchronized`, performance drops because all threads fight for a single monitor lock.
`java.util.concurrent` provides purpose-built concurrent queues optimized for specific memory, latency, and throughput requirements.

### 5.3 Technical Definition
`BlockingQueue<E>` defines four groups of methods for operations:

| Operation | Throws Exception | Special Value | Blocks Thread | Times Out |
| :--- | :--- | :--- | :--- | :--- |
| **Insert** | `add(e)` | `offer(e)` | `put(e)` | `offer(e, timeout, unit)` |
| **Remove** | `remove()` | `poll()` | `take()` | `poll(timeout, unit)` |
| **Examine**| `element()` | `peek()` | *N/A* | *N/A* |

### 5.4 Under-the-Hood Internals

#### `ArrayBlockingQueue` vs `LinkedBlockingQueue` Deep Architectural Comparison

```
+-----------------------------------------------------------------------------------+
|               ArrayBlockingQueue Architecture (Single Shared Lock)                |
+-----------------------------------------------------------------------------------+
|  Producers (put) ----+                                                            |
|                      |                                                            |
|                      v                                                            |
|              [ ReentrantLock ] <----+ Consumers (take)                            |
|                      |                                                            |
|                      v                                                            |
|         [Circular Object[] items]  (Contention between Producers & Consumers!)    |
+-----------------------------------------------------------------------------------+

+-----------------------------------------------------------------------------------+
|               LinkedBlockingQueue Architecture (Two Decoupled Locks)              |
+-----------------------------------------------------------------------------------+
|  Producers (put)  ---> [ putLock ]  ---> [ Tail Node ]                            |
|                                                |                                  |
|                                                v AtomicInteger count              |
|                                                |                                  |
|  Consumers (take) <--- [ takeLock ] <--- [ Head Node ]                            |
+-----------------------------------------------------------------------------------+
```

1. **`ArrayBlockingQueue`**:
   - Backed by a circular array `Object[] items`.
   - Uses a **single `ReentrantLock`** protecting both `items`, `putIndex`, `takeIndex`, and `count`.
   - **Advantage**: Zero object allocation during steady-state queuing. Memory footprint is strictly bounded.
   - **Disadvantage**: Producers and consumers contend for the exact same lock! Under high multi-core concurrency, throughput is throttled.
2. **`LinkedBlockingQueue`**:
   - Backed by linked `Node<E>` objects.
   - Uses **two separate locks**: `ReentrantLock putLock` and `ReentrantLock takeLock`.
   - Uses an `AtomicInteger count` to track size without holding both locks simultaneously.
   - **Advantage**: High throughput; producers and consumers execute in parallel without lock contention.
   - **Disadvantage**: Every `put()` allocates a `new Node<E>()` object on the heap, creating high GC churn under heavy throughput.

#### `SynchronousQueue` Rendezvous Mechanics
`SynchronousQueue` has no internal capacity.
It uses a dual-stack (in LIFO non-fair mode) or dual-queue (in FIFO fair mode) algorithm based on Scott & Scherer:
- When a thread calls `put(X)`, it registers a data node and parks via `LockSupport.park()`.
- When another thread calls `take()`, it matches with the waiting `put` node, extracts `X`, and unparks the waiting producer.
- It is the default queue for `Executors.newCachedThreadPool()`, ensuring tasks are directly handed off to idle threads or immediately spawn new threads.

#### `DelayQueue` and the Leader-Follower Pattern
`DelayQueue` wraps a `PriorityQueue` protected by a `ReentrantLock` and an `available` Condition.
If multiple consumer threads call `take()`:
1. The first consumer becomes the **Leader Thread**: it inspects the delay of the head element and sleeps with a timeout (`available.awaitNanos(delay)`).
2. All subsequent consumers become **Follower Threads**: they sleep indefinitely (`available.await()`).
3. When the leader's timeout expires, it takes the item, clears its leader status, and signals a follower to become the new leader.
This pattern prevents hundreds of consumer threads from waking up simultaneously to check the delay.

#### `ConcurrentHashMap` Evolution and Internals (Java 7 vs Java 8+)

```mermaid
flowchart TD
    subgraph Java7["Java 7: Segmented Locking (Fixed Concurrency)"]
        CHM7["ConcurrentHashMap"] --> S0["Segment 0<br/>(ReentrantLock)"]
        CHM7 --> S1["Segment 1<br/>(ReentrantLock)"]
        CHM7 --> S15["Segment 15<br/>(ReentrantLock)"]
        S0 --> H0["HashEntry Table 0"]
        S1 --> H1["HashEntry Table 1"]
        S15 --> H15["HashEntry Table 15"]
    end

    subgraph Java8["Java 8+: Flat Table + CAS & Fine-Grained Bin Locking"]
        CHM8["ConcurrentHashMap (Node<K,V>[] table)"]
        CHM8 --> B0["Bin 0: Empty<br/><b>CAS Insert (Lock-Free)</b>"]
        CHM8 --> B1["Bin 1: Occupied<br/><b>synchronized(firstNode)</b>"]
        CHM8 --> B2["Bin 2: Transferred<br/><b>ForwardingNode (hash = -1)</b>"]
        CHM8 --> B3["Bin 3: TreeBin > 8 nodes<br/><b>Red-Black Tree Lock</b>"]
        B2 -.-> NextTab["nextTable (Double Capacity)"]
    end
```

##### 1. The Java 7 Segmented Locking Limitation
In Java 7, `ConcurrentHashMap` partitioned the key space into an array of `Segment<K,V>[]` (default 16 segments). Each `Segment` extended `ReentrantLock` and managed its own independent hash table.
- **Drawbacks**: Fixed concurrency level established at initialization (`concurrencyLevel = 16`). Memory overhead was substantial because each segment maintained its own table, threshold, and lock state. Iterations and `size()` required acquiring locks across segments.

##### 2. The Java 8+ Modern Architecture
Java 8 completely eliminated `Segment` objects (retaining the class only for serialization backwards compatibility). It uses a flat array `Node<K,V>[] table`:
- **Empty Bin Insertion**: When `table[i] == null`, threads insert the new node using atomic CAS (`Unsafe.compareAndSwapObject` / `VarHandle.compareAndSet`). This operation is **100% lock-free**.
- **Occupied Bin Modification**: When `table[i] != null`, the thread synchronizes **only on the head node** of that specific bin (`synchronized (f)` where `f = tabAt(tab, i)`). Threads updating different bins run completely concurrently.
- **TreeBin Optimization**: When a bucket's length exceeds `TREEIFY_THRESHOLD` (8) and the total table capacity reaches 64, the linked list transforms into a `TreeBin` holding a balanced Red-Black Tree, reducing worst-case lookup from $O(n)$ to $O(\log n)$.

```mermaid
sequenceDiagram
    autonumber
    participant T1 as Thread 1 (Producer)
    participant B as Bucket [i] (Old Table)
    participant FN as ForwardingNode
    participant NT as nextTable (New Capacity)
    participant T2 as Thread 2 (Writer / Reader)

    Note over T1,NT: Multi-Threaded Cooperative Table Resize
    T1->>T1: Detects threshold reached; allocates nextTable (size * 2)
    T1->>B: Locks Bin [i] & moves nodes to low/high bins in nextTable
    T1->>B: Overwrites Bin [i] head with ForwardingNode (hash = -1)
    
    Note over T2,B: Thread 2 arrives at Bin [i]
    T2->>B: Reads Bin [i] head, observes ForwardingNode!
    
    alt Operation is GET (Read)
        T2->>FN: Invokes ForwardingNode.find()
        FN->>NT: Directly traverses nextTable without blocking!
    else Operation is PUT (Write)
        T2->>T1: Invokes helpTransfer(tab, f)
        Note over T2,NT: Thread 2 helps migrate adjacent stride bins!
        T2->>NT: Once migration finishes, completes PUT in nextTable
    end
```

##### 3. Cooperative Resizing via `ForwardingNode`
When the map's population exceeds its threshold, table resizing occurs cooperatively:
- The resizing thread divides the table into **strides** (minimum 16 bins).
- Once a bin's nodes are split into the low-index and high-index slots in `nextTable`, the old bin head is replaced with a **`ForwardingNode`** (`hash = -1`).
- **Lock-Free Reads**: A reader encountering a `ForwardingNode` calls its `find()` method, seamlessly searching `nextTable` without blocking.
- **Cooperative Worker Threads**: Any other thread attempting a `put()` or `remove()` that encounters a `ForwardingNode` does not wait; it invokes `helpTransfer()`, taking responsibility for migrating a stride of adjacent bins.

##### 4. Striped High-Performance Sizing (`CounterCell` & `@Contended`)
Instead of a single atomic counter (which would suffer severe cache-coherency bus contention under heavy multi-threaded writes), `ConcurrentHashMap` uses the `Striped64` algorithm:
- Threads first attempt to increment a volatile `baseCount` via CAS.
- If CAS contention occurs, the thread calculates a hash probe and increments a dedicated element in a `CounterCell[]` array.
- Each `CounterCell` is annotated with `@jdk.internal.vm.annotation.Contended` (padding 128 bytes of empty space) to ensure no two cells share the same CPU L1/L2 cache line, eliminating **false sharing**.
- `mappingCount()` computes `baseCount + sum(CounterCells)` without acquiring locks, returning a `long` to prevent 32-bit integer overflow.

#### `LinkedTransferQueue` and Lock-Free Skip-Lists

1. **`LinkedTransferQueue<E>`**:
   - Implements `TransferQueue<E>`, an extension of `BlockingQueue<E>`.
   - Combines the best properties of `SynchronousQueue` (rendezvous direct handoff) and `LinkedBlockingQueue` (unbounded linked FIFO).
   - Introduces `transfer(E e)`: The producer blocks until a consumer actually executes `take()` or `poll()` and accepts the element.
   - Introduces `tryTransfer(E e)`: Transfers immediately if a waiting consumer exists, otherwise returns `false` without queuing the item.
   - Built on a dual-queue CAS algorithm (matching data nodes with reservation nodes lock-free).

2. **`ConcurrentSkipListMap<K, V>`**:
   - A concurrent, scalable, sorted map implementing `ConcurrentNavigableMap<K, V>`.
   - Why not a concurrent Red-Black Tree (like `ConcurrentTreeMap`)? Balancing a Red-Black Tree requires rotations that can alter the root or propagate rebalancing across multiple levels of the tree, requiring broad coarse-grained locks that destroy concurrent throughput.
   - Skip-lists provide $O(\log n)$ average search, insert, and delete using multi-level linked lists updated using fine-grained atomic CAS on `Node.next` pointers.

#### Master Concurrency Collections & Queues Comparison Matrix

| Collection / Queue | Thread-Safety Mechanism | Iteration Consistency | Bounded? | Time Complexity | Primary Production Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`ConcurrentHashMap`** | CAS on empty bins + `synchronized` on bin heads + Striped counters | Weakly Consistent | Unbounded | $O(1)$ amortized | High-throughput shared key-value cache |
| **`ConcurrentSkipListMap`** | Lock-free CAS on skip-list forward pointers | Weakly Consistent | Unbounded | $O(\log n)$ | Sorted concurrent map, range queries, multi-core order books |
| **`CopyOnWriteArrayList`** | ReentrantLock on write, creates new array copy | Snapshot (never throws `CME`) | Unbounded | Read $O(1)$, Write $O(n)$ | Event listener lists, read 99.9% / write 0.1% |
| **`ArrayBlockingQueue`** | Single `ReentrantLock` for both put and take + Condition | Weakly Consistent | Strictly Bounded | $O(1)$ | Zero-allocation low-latency messaging |
| **`LinkedBlockingQueue`** | Two decoupled `ReentrantLock`s (`putLock`, `takeLock`) | Weakly Consistent | Optionally Bounded | $O(1)$ | High-throughput producer-consumer pipelines |
| **`SynchronousQueue`** | Lock-free Dual Stack (LIFO) or Dual Queue (FIFO) CAS | Empty iterator | Zero Capacity | $O(1)$ | Direct thread rendezvous; `CachedThreadPool` worker handoffs |
| **`LinkedTransferQueue`** | Lock-free Dual Queue with CAS data/reservation nodes | Weakly Consistent | Unbounded | $O(1)$ | Message-passing frameworks needing delivery confirmation |
| **`DelayQueue`** | Single `ReentrantLock` + `PriorityQueue` + Leader-Follower | Weakly Consistent | Unbounded | Put $O(\log n)$, Take $O(\log n)$ | Task retry scheduling, token-bucket rate limiters, session TTL |
| **`ConcurrentLinkedQueue`** | Lock-free Michael-Scott CAS queue | Weakly Consistent | Unbounded | $O(1)$ amortized | High-frequency non-blocking FIFO buffering |

---

## 6. Code Examples

### Standalone Verified Example: SynchronousQueue Handoff and DelayQueue Expiration
Source: `examples/05-concurrency/queues/BlockingQueuesDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.concurrent.*;

public class BlockingQueuesDemo {

    static class DelayedTask implements Delayed {
        private final String name;
        private final long triggerTimeEpochMs;

        public DelayedTask(String name, long delayMs) {
            this.name = name;
            this.triggerTimeEpochMs = System.currentTimeMillis() + delayMs;
        }

        @Override
        public long getDelay(TimeUnit unit) {
            long diff = triggerTimeEpochMs - System.currentTimeMillis();
            return unit.convert(diff, TimeUnit.MILLISECONDS);
        }

        @Override
        public int compareTo(Delayed other) {
            return Long.compare(this.triggerTimeEpochMs, ((DelayedTask) other).triggerTimeEpochMs);
        }

        @Override
        public String toString() {
            return name + "(ready in " + Math.max(0, triggerTimeEpochMs - System.currentTimeMillis()) + "ms)";
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. SynchronousQueue Direct Thread-to-Thread Handoff ===");
        BlockingQueue<String> syncQueue = new SynchronousQueue<>();

        Thread consumer = new Thread(() -> {
            try {
                System.out.println("[Sync Consumer] Waiting to take handoff...");
                String item = syncQueue.take();
                System.out.println("[Sync Consumer] Successfully received handoff: " + item);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        consumer.start();

        Thread.sleep(50);
        System.out.println("[Sync Producer] Handing off item to waiting thread...");
        syncQueue.put("Payload-Direct-Rendezvous");
        consumer.join();

        System.out.println("\n=== 2. DelayQueue Expiration Verification ===");
        BlockingQueue<DelayedTask> delayQueue = new DelayQueue<>();

        delayQueue.put(new DelayedTask("Task-300ms", 300));
        delayQueue.put(new DelayedTask("Task-100ms", 100));
        delayQueue.put(new DelayedTask("Task-200ms", 200));

        System.out.println("Inserted 3 delayed tasks. Consuming in expiration order:");
        long start = System.currentTimeMillis();
        for (int i = 0; i < 3; i++) {
            DelayedTask task = delayQueue.take();
            long elapsed = System.currentTimeMillis() - start;
            System.out.printf("  Took %s after %d ms%n", task.name, elapsed);
        }
    }
}
```

### Verified Real Output
```text
=== 1. SynchronousQueue Direct Thread-to-Thread Handoff ===
[Sync Consumer] Waiting to take handoff...
[Sync Producer] Handing off item to waiting thread...
[Sync Consumer] Successfully received handoff: Payload-Direct-Rendezvous

=== 2. DelayQueue Expiration Verification ===
Inserted 3 delayed tasks. Consuming in expiration order:
  Took Task-100ms after 105 ms
  Took Task-200ms after 206 ms
  Took Task-300ms after 303 ms
```

---

## 7. Gotchas and Traps

### Trap 1: `CopyOnWriteArrayList` in Write-Heavy Systems
`CopyOnWriteArrayList` creates a brand new copy of the entire underlying array on every single `add()`, `set()`, or `remove()`.
If an application uses it for a cache with 100,000 items and performs 5,000 writes per second, it allocates 500 million object reference array copies per second, triggering catastrophic young and old generation GC pauses. Use `CopyOnWriteArrayList` strictly for read-dominant cases like event listener lists (99.9% reads, rare writes).

### Trap 2: Unbounded `LinkedBlockingQueue` Default Constructor
Calling `new LinkedBlockingQueue<>()` without an integer capacity argument defaults the capacity to `Integer.MAX_VALUE` ($2.14$ billion elements). In a producer-consumer setup where consumers lag, memory grows without bound until the JVM crashes with `OutOfMemoryError`. Always supply an explicit capacity: `new LinkedBlockingQueue<>(5000)`.

### Trap 3: `SynchronousQueue` Rejection When No Consumer Is Waiting
`syncQueue.offer(x)` returns `false` immediately if there is no thread currently waiting in `take()` at that exact millisecond. If you use it with a `ThreadPoolExecutor` and all worker threads are busy, newly offered tasks are rejected instantly unless the pool expands.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 5**: JSR-166 introduced `BlockingQueue`, `ArrayBlockingQueue`, `LinkedBlockingQueue`, `SynchronousQueue`, `DelayQueue`, `ConcurrentLinkedQueue`.
- **Java 7**: Added `LinkedTransferQueue`, unifying `SynchronousQueue` and `LinkedBlockingQueue` semantics.
- **Java 17 (LTS)**: Internal cleanups in `ConcurrentLinkedQueue` node unlinking to prevent memory leaks from long-lived iterators.
- **Java 21 (LTS)**: Virtual threads unpark cleanly from blocking queues via `LockSupport.park()`, eliminating thread starvation on blocking queues.

---

## 9. Production Reality
1. **Low-Latency Order Books**:
   In high-frequency trading and low-latency systems, `LinkedBlockingQueue` is rejected because `new Node()` allocations cause garbage collection pauses. Engineers use bounded `ArrayBlockingQueue` or lock-free circular ring buffers (like LMAX Disruptor) to achieve zero-allocation message passing.
2. **Scheduled Task Schedulers via `DelayQueue`**:
   Production task schedulers, retry handlers, and token bucket rate limiters frequently use `DelayQueue` because it avoids polling loops. Threads sleep until the exact millisecond the earliest task is ready to execute, achieving 0% CPU consumption during idle periods.

---

## 10. Trade-Offs and Decision Guide

| Queue Implementation | Bounded? | Lock Strategy | Allocation Cost | Best Used For |
| :--- | :--- | :--- | :--- | :--- |
| **`ArrayBlockingQueue`** | Strictly Bounded | Single Lock (`items`) | Zero allocations | Predictable memory; zero-allocation pipelines |
| **`LinkedBlockingQueue`** | Optional Bounded | Dual Locks (`putLock`/`takeLock`)| 1 Node per item | High producer-consumer concurrency |
| **`SynchronousQueue`** | 0 Capacity | Lock-Free CAS Dual Queue | Zero storage | Direct handoffs; dynamic worker thread scaling |
| **`DelayQueue`** | Unbounded | Single Lock + PriorityQueue | Minimal heap churn | Scheduled retries, cache TTL expiration |
| **`ConcurrentLinkedQueue`**| Unbounded | Completely Lock-Free (CAS) | 1 Node per item | Non-blocking high-throughput FIFO |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is a `BlockingQueue` in Java?**
   - *60-Second Spoken Answer*: "A `BlockingQueue` is a thread-safe queue in `java.util.concurrent` that supports operations that wait for the queue to become non-empty when retrieving an element via `take()`, and wait for space to become available when inserting an element via `put()`. It is the foundational primitive for producer-consumer architectures."

2. **What is the difference between `add()`, `offer()`, and `put()` on a BlockingQueue?**
   - *60-Second Spoken Answer*: "`add()` inserts an element and throws `IllegalStateException` if the queue is full. `offer()` inserts an element and returns `false` if the queue is full, without blocking. `put()` inserts an element and blocks the calling thread indefinitely until space becomes available."

3. **What is `SynchronousQueue`?**
   - *60-Second Spoken Answer*: "`SynchronousQueue` is a blocking queue where each insert operation must wait for a corresponding take operation by another thread, and vice versa. It has no internal capacity. It does not store elements; it acts as a direct handoff rendezvous point between two threads."

### Intermediate Questions
4. **Compare the lock architecture of `ArrayBlockingQueue` and `LinkedBlockingQueue`.**
   - *60-Second Spoken Answer*: "`ArrayBlockingQueue` uses a single `ReentrantLock` for both put and take operations, meaning producers and consumers contend for the same lock. It has zero object allocation during runtime. `LinkedBlockingQueue` uses two separate locks—`putLock` and `takeLock`—allowing producers and consumers to operate concurrently without contention, but it incurs heap allocation for each linked node."
   - *Deep Dive*: Explain why `LinkedBlockingQueue` uses an `AtomicInteger` to decouple the size check.

5. **How does `DelayQueue` work and what interface must its elements implement?**
   - *60-Second Spoken Answer*: "`DelayQueue` is an unbounded blocking queue where elements can only be pulled when their delay has expired. Elements must implement `java.util.concurrent.Delayed`, which extends `Comparable<Delayed>` and defines `getDelay(TimeUnit)`. Internally, it is backed by a `PriorityQueue` ordered by expiration time, and consumers block until the head element's delay reaches zero."
   - *Deep Dive*: Reference the verified demo output showing items consumed in exact delay order (100ms -> 200ms -> 300ms).

6. **How does `CopyOnWriteArrayList` achieve thread safety without locking reads?**
   - *60-Second Spoken Answer*: "Reads access the underlying volatile array reference directly without acquiring any lock. When a write operation (`add`, `set`, `remove`) occurs, the mutating thread acquires a lock, makes a complete copy of the array, applies the modification to the copy, and points the volatile array reference to the new array. Readers never see partial updates and never experience `ConcurrentModificationException`."

### Senior/Staff Questions
7. **Explain the Leader-Follower pattern inside `DelayQueue`.**
   - *60-Second Spoken Answer*: "To prevent multiple consumer threads from waking up repeatedly to inspect the delay of the head element, `DelayQueue` designates the first waiting consumer as the 'Leader'. The Leader thread sleeps with a timed wait equal to the head element's remaining delay. All other consumers become 'Followers' and wait indefinitely without a timeout. When the Leader wakes and claims the item, it signals a Follower to become the new Leader."

8. **How does `ConcurrentLinkedQueue` implement lock-free FIFO queuing?**
   - *60-Second Spoken Answer*: "`ConcurrentLinkedQueue` uses the Michael-Scott non-blocking queue algorithm. Nodes are linked using `AtomicReference` or `VarHandle` pointers. An insertion uses a CAS loop to update the `next` pointer of the current tail node, followed by a second CAS to swing the tail pointer forward. Because updates occur in two atomic steps, lagging threads help advance the tail pointer if they encounter a pending update."

9. **Why is `ArrayBlockingQueue` preferred over `LinkedBlockingQueue` in ultra-low-latency financial systems?**
   - *60-Second Spoken Answer*: "Because `ArrayBlockingQueue` allocates its underlying array once during initialization and never allocates objects during task submission or extraction. `LinkedBlockingQueue` allocates a `Node` object on every single `put()`. In systems handling millions of events per second, those node allocations create massive young-generation GC churn, causing latency spikes and GC pauses that are intolerable in low-latency systems."

10. **How does `ConcurrentHashMap` in Java 8+ eliminate segmented locking while preserving high concurrency?**
    - *60-Second Spoken Answer*: "Java 8 eliminated the `Segment[]` array in favor of a flat `Node<K,V>[] table`. When inserting into an empty bin (`table[i] == null`), it uses a completely lock-free CAS. When inserting into an occupied bin, it synchronizes strictly on the first node of that bin (`synchronized(firstNode)`). This reduces memory overhead, removes the fixed concurrency limit, and allows up to $N$ concurrent writers where $N$ is the number of active bins."
    - *Deep Dive*: Explain how bins upgrade to balanced Red-Black `TreeBin` structures when bucket length exceeds 8 and total capacity reaches 64.

11. **What is a `ForwardingNode` in `ConcurrentHashMap` and how does cooperative multi-threaded resizing work?**
    - *60-Second Spoken Answer*: "A `ForwardingNode` is a sentinel node with a hash of `-1` placed at the head of an old bucket once all its nodes have been migrated to the new double-sized `nextTable`. If a reader encounters a `ForwardingNode`, its `find()` method seamlessly searches `nextTable` without blocking. If a mutating thread encounters a `ForwardingNode`, instead of waiting, it actively joins the migration effort by calling `helpTransfer()`, helping migrate a stride of adjacent bins."

12. **How does `ConcurrentHashMap` count its elements without a global lock (`mappingCount()` vs `size()`)?**
    - *60-Second Spoken Answer*: "`ConcurrentHashMap` uses the `Striped64` algorithm. Threads attempt a CAS update on a volatile `baseCount`. Under high contention, threads fall back to updating a dedicated slot in a `CounterCell[]` array, where each cell is padded with `@Contended` to prevent false sharing. `mappingCount()` sums `baseCount` and all `CounterCell` values without locking, returning a 64-bit `long` to avoid the 32-bit signed integer overflow of `size()`."

13. **What does "weakly consistent iterator" mean across concurrent collections?**
    - *60-Second Spoken Answer*: "Iterators in `ConcurrentHashMap`, `ConcurrentLinkedQueue`, and `BlockingQueue` are weakly consistent: they never throw `ConcurrentModificationException`, they reflect the state of the collection at or after the iterator was constructed, they can tolerate concurrent updates, and they guarantee each element present throughout iteration is returned exactly once without repeating."

14. **How does `LinkedTransferQueue` differ from `SynchronousQueue` and `LinkedBlockingQueue`?**
    - *60-Second Spoken Answer*: "`LinkedTransferQueue` unifies both concepts. Unlike `SynchronousQueue` (which has zero capacity and requires an immediate rendezvous), `LinkedTransferQueue` can act as an unbounded FIFO queue using standard `put()`, or provide rendezvous semantics using `transfer(e)`. With `transfer(e)`, the producer blocks until a consumer actually receives the element, eliminating intermediate buffering while allowing normal queuing when needed."

15. **Why is `ConcurrentSkipListMap` chosen over a hypothetical "ConcurrentTreeMap" with fine-grained locking?**
    - *60-Second Spoken Answer*: "Balancing a Red-Black tree requires rotations that alter parent, child, and root pointers across multiple levels of the hierarchy. Synchronizing these multi-node structural rebalances in a concurrent environment requires coarse-grained locks that severely bottleneck multi-core throughput. Skip-lists provide $O(\log n)$ ordered operations using multi-level singly-linked lists, where pointer updates are localized and can be performed completely lock-free using CAS."

16. **How do atomic compound operations (`computeIfAbsent`, `compute`, `merge`) in `ConcurrentHashMap` avoid check-then-act race conditions?**
    - *60-Second Spoken Answer*: "A standard check-then-act sequence like `if (!map.containsKey(k)) map.put(k, compute(k))` allows a race condition where multiple threads compute the value simultaneously. `computeIfAbsent()` synchronizes on the specific bucket head for that key and executes the lambda while holding the bucket monitor. This guarantees that the computation executes exactly once and the result is published safely without thread interference."

17. **What is the false-sharing risk in concurrent collection counter implementations and how does `@jdk.internal.vm.annotation.Contended` mitigate it?**
    - *60-Second Spoken Answer*: "Modern CPU architectures load memory into L1/L2 caches in 64-byte or 128-byte cache lines. If adjacent counter array elements reside on the same cache line, writes from Core 1 invalidate the entire cache line on Core 2, forcing costly bus coherency cycles even though the threads are modifying different variables. `@Contended` forces the JVM to pad the object with 128 bytes of empty space, ensuring each counter cell occupies its own isolated cache line."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: SynchronousQueue Deadlock
```java
BlockingQueue<String> queue = new SynchronousQueue<>();
queue.put("Item");
System.out.println("Item added!");
```
**Question**: What happens when this runs on the main thread?
<details><summary>Solution</summary>
The main thread deadlocks and hangs forever on line 2! <code>SynchronousQueue</code> has capacity 0. <code>put()</code> blocks until another thread calls <code>take()</code>. Because no other thread exists to consume the item, the thread waits indefinitely.
</details>

### Exercise 2: Modifying List During Iteration
```java
List<String> list = new CopyOnWriteArrayList<>(List.of("A", "B", "C"));
for (String s : list) {
    if ("B".equals(s)) {
        list.add("D");
    }
}
System.out.println("Size: " + list.size());
```
**Question**: Does this throw `ConcurrentModificationException`?
<details><summary>Solution</summary>
No! <code>CopyOnWriteArrayList</code>'s iterator operates on a snapshot of the array taken at the moment iteration started. Adding "D" modifies a new underlying array; the iterator continues traversing the original snapshot safely. The final size is <code>4</code>.
</details>

### Exercise 3: Non-Atomic Check-Then-Act Race on ConcurrentHashMap
```java
ConcurrentMap<String, UserProfile> userCache = new ConcurrentHashMap<>();

public UserProfile getOrCreateUser(String userId) {
    if (!userCache.containsKey(userId)) {
        UserProfile profile = fetchUserProfileFromDatabase(userId);
        userCache.put(userId, profile);
        return profile;
    }
    return userCache.get(userId);
}
```
**Question**: What critical bug occurs when two threads concurrently call `getOrCreateUser("user123")` for a missing user?
<details><summary>Solution</summary>
Classic <b>check-then-act race condition</b>! Even though <code>containsKey()</code> and <code>put()</code> are individually thread-safe, the sequence between them is not atomic. Both threads check, observe false, query the database redundantly, and the second thread's <code>put()</code> overwrites the first thread's profile.
<br/><b>Fix</b>: Use the atomic compound method:
<pre><code>return userCache.computeIfAbsent(userId, this::fetchUserProfileFromDatabase);</code></pre>
</details>

### Exercise 4: Recursive computeIfAbsent Lock Contention & Deadlock
```java
ConcurrentHashMap<String, Integer> map = new ConcurrentHashMap<>();

map.computeIfAbsent("KeyA", keyA -> {
    return map.computeIfAbsent("KeyB", keyB -> 42);
});
```
**Question**: What happens at runtime when this snippet executes?
<details><summary>Solution</summary>
In Java 8, if <code>KeyA</code> and <code>KeyB</code> hash to the same bucket slot, this code <b>deadlocks</b>! The thread acquires the monitor for the bucket for KeyA, and then tries to re-acquire or modify the same bucket for KeyB while holding the monitor.
<br/>In Java 9+, the OpenJDK implementation detects recursive updates to the same map during a <code>computeIfAbsent</code> operation and throws <code>java.lang.IllegalStateException: Recursive update</code>. Never mutate the same <code>ConcurrentHashMap</code> from within its computation lambdas.
</details>

### Exercise 5: Memory Leak via DelayQueue Unbounded Retention
```java
public class DelayedMessageDispatcher {
    private final DelayQueue<DelayedEvent> queue = new DelayQueue<>();

    public void publishEvent(DelayedEvent event) {
        queue.put(event); // Adds event with 24-hour expiration
    }

    public void startWorker() {
        // Runs in a background thread
        while (true) {
            DelayedEvent event = queue.poll(); // Non-blocking poll!
            if (event != null) {
                process(event);
            }
        }
    }
}
```
**Question**: Why will this service consume 100% CPU and eventually crash with `OutOfMemoryError` under high traffic?
<details><summary>Solution</summary>
Two fatal flaws:
<ol>
  <li><b>Spin-wait 100% CPU burning</b>: The worker uses <code>queue.poll()</code> instead of <code>queue.take()</code>. When no events are expired, <code>poll()</code> immediately returns <code>null</code>, causing an unconstrained while-loop spin burning 100% CPU on that core.</li>
  <li><b>Memory Leak</b>: <code>DelayQueue</code> is unbounded. If events are published faster than they expire (e.g. 24h delay), they accumulate in the backing <code>PriorityQueue</code> indefinitely without being drained, eventually causing an <code>OutOfMemoryError</code>.</li>
</ol>
<b>Fix</b>: Replace <code>queue.poll()</code> with <code>queue.take()</code> (blocking wait), and enforce a maximum queue capacity or proactive rejection policy before calling <code>put()</code>.
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"SynchronousQueue stores one item at a time."*
  **Correction**: `SynchronousQueue` has a capacity of **zero**. It cannot hold an item; it only allows a transfer when both producer and consumer meet at the rendezvous.
- **Wrong**: *"ConcurrentLinkedQueue blocks when it is empty."*
  **Correction**: `ConcurrentLinkedQueue` is a **non-blocking** lock-free queue. Calling `poll()` when empty returns `null` immediately; it never blocks. Use `BlockingQueue` if blocking is required.

---

## 14. Revision Box
- `ArrayBlockingQueue`: Bounded circular array, single lock, zero runtime allocations.
- `LinkedBlockingQueue`: Dual locks (`putLock` and `takeLock`), decoupled producer/consumer, dynamic node allocations.
- Always specify capacity for `LinkedBlockingQueue` to prevent OutOfMemoryError.
- `SynchronousQueue`: 0 capacity, direct thread-to-thread handoff.
- `DelayQueue`: Time-based priority queue using the Leader-Follower thread pattern.
- `CopyOnWriteArrayList`: Lock-free reads, expensive array clones on writes (read-heavy only).
- `ConcurrentLinkedQueue`: Lock-free FIFO queue using the Michael-Scott CAS algorithm.

### 10-Item Rapid Recall Checklist
1. **`ArrayBlockingQueue` Lock Structure**: Single `ReentrantLock` controls both `put` and `take`; zero steady-state allocation, but producers and consumers contend directly.
2. **`LinkedBlockingQueue` Lock Structure**: Two decoupled locks (`putLock` and `takeLock`) allow parallel producers and consumers; uses `AtomicInteger count`; allocates a `Node` per item.
3. **`LinkedBlockingQueue` Default Capacity Trap**: Calling `new LinkedBlockingQueue<>()` without an argument creates an unbounded queue of size $2^{31}-1$; always set an explicit capacity in production.
4. **`SynchronousQueue` Semantics**: Zero capacity; every `put()` must rendezvous with an active `take()`; default queue in `newCachedThreadPool`.
5. **`DelayQueue` Ordering**: Unbounded heap backed by `PriorityQueue`; elements implement `Delayed` (`getDelay(TimeUnit)` and `compareTo()`); blocks until delay $\le 0$.
6. **Leader-Follower Thread Optimization**: Inside `DelayQueue`, only the designated Leader thread performs a timed wait (`awaitNanos`); all Follower threads wait indefinitely (`await`), eliminating mass wakeups.
7. **`ConcurrentHashMap` Modern Architecture**: Eliminated Java 7 Segmented Locking; uses lock-free CAS on empty bins and `synchronized` on the head node for occupied bins; converts to `TreeBin` when bucket length > 8.
8. **Cooperative Resizing (`ForwardingNode`)**: Buckets migrated to the new double-sized table are headed with a `ForwardingNode` (`hash = -1`); readers query `nextTable` lock-free, and writers call `helpTransfer()` to accelerate migration.
9. **Lock-Free Striped Sizing**: `mappingCount()` sums a volatile `baseCount` plus striped `CounterCell[]` array with `@Contended` 128-byte padding to prevent false sharing and return a 64-bit `long`.
10. **`ConcurrentSkipListMap` vs Red-Black Trees**: Avoids complex, wide-locking tree rotations during concurrent balance updates by using multi-level singly linked skip-lists with lock-free CAS pointer updates.

---

## 15. Sources
- OpenJDK Source Code: `java.util.concurrent.ArrayBlockingQueue` & `LinkedBlockingQueue`
- Maged M. Michael & Michael L. Scott: *Simple, Fast, and Practical Non-Blocking and Blocking Concurrent Queue Algorithms*
- Doug Lea: *Java Concurrency in Practice*, Chapter 5: Building Blocks
- Oracle Java Documentation: `java.util.concurrent.BlockingQueue`
