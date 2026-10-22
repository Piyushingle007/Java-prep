# 45. Atomics, CAS, and Lock-Free Programming

```text
Module: 05-concurrency
Difficulty: Expert
Estimated Study Time: 60–75 minutes
Java Versions Covered: Java 8, Java 9, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Hardware CAS, Atomic Classes, ABA Mitigation, LongAdder Striping, and Lock-Free Data Structures
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.concurrent.atomic.AtomicLong`, `java.util.concurrent.atomic.AtomicReference`, `java.util.concurrent.atomic.AtomicStampedReference`, `java.util.concurrent.atomic.LongAdder`, `jdk.internal.vm.annotation.Contended`

---

## 2. Why Interviewers Ask This
Interviewers ask about atomics and lock-free programming to test whether a candidate understands **hardware-level CPU concurrency and non-blocking algorithms**.
Junior developers use `AtomicInteger` like a magic counter and assume it is completely cost-free.
Senior engineers know that under high multi-core contention, `AtomicLong.incrementAndGet()` triggers severe **cache-line bouncing**, forcing all CPU cores to invalidate their L1 caches and saturate the CPU interconnect bus. Senior engineers know how **`LongAdder` solves this through cell-striping and cache-line padding (`@Contended`)**, outperforming `AtomicLong` by 8x to 15x. They can also explain the **ABA problem**, implement a lock-free **Treiber Stack**, and discuss the trade-offs between lock-free spin loops and OS mutexes.

Interviewers probe:
1. The hardware execution of Compare-And-Swap (CAS) instructions (`CMPXCHG` on x86).
2. The ABA problem and why versioned stamps (`AtomicStampedReference`) are required to prevent corrupted state transitions.
3. Why `AtomicLong` collapses under high thread contention and how `LongAdder` distributes updates across a striped `Cell[]` array.
4. CPU Cache-Line False Sharing and how JVM memory padding protects striped cells.
5. Implementing a working, lock-free LIFO stack using CAS retry loops.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [05-concurrency/43-java-memory-model-volatile-and-happens-before.md](43-java-memory-model-volatile-and-happens-before.md): Memory barriers and volatile semantics.
  - [01-jvm-internals/03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md): Object layout and field alignment.
- **Related Guides**:
  - [05-concurrency/44-locks-and-conditions.md](44-locks-and-conditions.md): How AQS uses CAS to manage its wait queue.
  - [05-concurrency/48-concurrent-collections-and-blocking-queues.md](48-concurrent-collections-and-blocking-queues.md): Lock-free queues (`ConcurrentLinkedQueue` via Michael-Scott algorithm).

---

## 4. Key Terms in Simple Words
- **CAS (Compare-And-Swap)**: A hardware-level atomic CPU instruction that compares the current memory content with an expected value and, if equal, updates it to a new value.
- **Lock-Free**: A property of concurrent algorithms where at least one thread is guaranteed to make progress in a finite number of steps, even if other threads fail or suspend.
- **Wait-Free**: A stronger concurrency guarantee where *every* thread is guaranteed to make progress in a bounded number of execution steps regardless of other threads' contention.
- **ABA Problem**: An anomaly where a memory location changes from A to B and back to A, causing a CAS to succeed even though the state changed in the interim.
- **AtomicStampedReference**: A class that pairs an object reference with an integer version stamp to detect ABA modifications.
- **Cache-Line Bouncing**: A hardware bottleneck where multiple CPU cores repeatedly invalidate each other's L1/L2 caches while competing to modify the same 64-byte memory block.
- **Cell Striping**: A strategy used by `LongAdder` that splits a single counter into an array of isolated counters to distribute thread contention.
- **False Sharing**: When two independent variables reside in the same 64-byte CPU cache line, causing unnecessary cache invalidations across cores.
- **AtomicReferenceFieldUpdater**: A reflection-based utility that enables atomic CAS operations directly on a volatile field, eliminating the 16-byte object wrapper allocation overhead per node.
- **Striped64**: The abstract base class in `java.util.concurrent.atomic` that manages dynamic cell array allocation, hash-based thread distribution, and table spin-locking for `LongAdder` and `LongAccumulator`.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine a collaborative auction bidding sheet.
- **Pessimistic Locking (`synchronized`)**: A bidder walks up to the clipboard, locks the clipboard in a safe, writes their bid, unlocks the safe, and walks away. Only one person can write, and everyone else stands in line doing nothing.
- **Optimistic Concurrency (CAS)**: The bidder looks at the sheet and sees "Current Bid: \$100". They prepare their note: "If it is still \$100, change it to \$110". When they reach the desk, they check: is it still \$100? If yes, they change it to \$110. If someone else changed it to \$105 first, the bidder retreats, reads \$105, and tries again.
- **The ABA Problem**: You leave your briefcase labeled "Tag 1" at the airport. A thief steals your briefcase, takes the contents, and leaves an identical duplicate briefcase with "Tag 1". You return, see "Tag 1", assume nothing ever changed, and walk away with an empty briefcase. A version stamp (`Tag 1, version 2`) catches the thief.

### 5.2 Plain-Language Idea
Standard variables cannot be safely updated by multiple threads without locks:
```java
// Not thread-safe!
count++;
```
Atomic classes provide lock-free thread safety using CPU hardware instructions:
```java
AtomicInteger count = new AtomicInteger(0);
count.incrementAndGet(); // Thread-safe, lock-free!
```
Under the hood, `incrementAndGet()` does not acquire an OS lock. It loops: it reads the current value, calculates `value + 1`, and tells the CPU: *"Set memory to `value + 1` ONLY IF memory currently still holds `value`"*. If another thread beat it to the write, the CAS fails, and the loop retries.

### 5.3 Technical Definition
CAS is an atomic machine instruction.
On x86 architectures, the JVM emits `lock cmpxchg`.
On ARM architectures, it uses a load-linked/store-conditional pair (`ldrex`/`strex`) or modern ARMv8.1 atomic CAS instructions (`cas`).
The CPU guarantees that reading, comparing, and writing occur atomically at the hardware cache line level via the MESI cache coherency protocol.

```mermaid
flowchart TD
    Start["Thread initiates CAS(V, expected, update)"] --> Check{"Does Memory location V == expected?"}
    Check -- "Yes" --> Store["Atomic Store: V = update\n(Emits LOCK CMPXCHG on x86)\nReturns true"]
    Check -- "No" --> Fail["Memory unchanged\nReturns false\n(Thread retries or backs off)"]
```

`AtomicInteger` and `AtomicReference` leverage `jdk.internal.misc.Unsafe` (or `VarHandle` in Java 9+) to execute native CAS calls.

### 5.4 Under-the-Hood Internals

#### The ABA Problem in Lock-Free Stacks
Consider a lock-free stack with nodes: `Top -> A -> B -> C`.

```mermaid
sequenceDiagram
    autonumber
    participant T1 as Thread 1 (Pop Worker)
    participant Stack as Lock-Free Stack (A -> B -> C)
    participant T2 as Thread 2 (Intervening Worker)

    T1->>Stack: Reads top = A, observes next = B
    Note over T1: Thread 1 suspended by OS scheduler
    T2->>Stack: Pops A (Stack: B -> C)
    T2->>Stack: Pops B (B is recycled / returned to pool)
    T2->>Stack: Pushes recycled node A back! (Stack: A -> C)
    Note over T1: Thread 1 wakes up after delay
    T1->>Stack: CAS(expected A, newTop B)
    Note over Stack: CAS SUCCEEDS! Current top is A.
    Note over Stack: CATASTROPHE: Stack top is set to B (recycled memory)!<br/>Node C is orphaned, memory corrupted!
```

**The Solution**: `AtomicStampedReference`.
Instead of checking only reference equality, it checks `(reference == expectedRef && stamp == expectedStamp)`. In our verified experiment, Thread 2's ABA modification incremented the stamp from `1` to `3`. When Thread 1 attempted CAS expecting stamp `1`, the CAS failed, preventing corruption.

```
+-----------------------------------------------------------------------------------+
|                            The ABA Problem Lifecycle                              |
+-----------------------------------------------------------------------------------+
| Initial State:             Head -> [A] -> [B] -> [C]                              |
| Thread 1 plans:            CAS(Head, expect: A, update: B)                        |
|                                                                                   |
| Thread 2 intervenes:       Pops A, Pops B. Stack is Head -> [C]                   |
|                            Pushes A back! Stack is Head -> [A] -> [C]             |
|                                                                                   |
| Thread 1 wakes up:         Checks Head == A? YES! Sets Head = B!                  |
| Catastrophe:               Head points to popped/stale node B! Stack is broken!   |
|                                                                                   |
| Mitigation with Stamp:     Thread 1 expects (A, stamp=1). Current is (A, stamp=3).|
|                            CAS FAILS! State corruption prevented.                 |
+-----------------------------------------------------------------------------------+
```

#### Why `AtomicLong` Collapses Under High Contention
When 16 threads concurrently execute `atomicLong.incrementAndGet()`:
1. Every thread attempts to update the **exact same 8-byte memory address**.
2. Only one thread's CAS succeeds.
3. The other 15 threads fail, spin in their `do-while` loops, and retry.
4. Every write broadcasts a cache invalidation signal across the CPU interconnect bus.
5. All 16 CPU cores invalidate their L1 cache lines simultaneously, creating massive bus contention.
Throughput plummets as cores spend 90% of their time waiting for cache line ownership.

#### `LongAdder` and Striped 64-Byte Cells
Java 8 introduced `LongAdder` (designed by Doug Lea):
1. It maintains a `base` counter and a dynamically allocated array of `Cell` objects: `Cell[] cells`.
2. Each thread hashes its thread ID to a specific `Cell` in the array: `hash(Thread.currentThread()) % cells.length`.
3. If contention occurs, threads update different cells in parallel without competing for the same memory address!
4. The total sum is computed only when requested via `longAdder.sum()`, which sums `base + sum(cells)`.

```mermaid
flowchart TD
    subgraph LongAdderArchitecture["LongAdder Distributed Cell Layout"]
        T1["Thread 1"] -->|"CAS base"| Base["base = 10"]
        T2["Thread 2"] -->|"Hashes to Cell 0"| C0["Cell[0] = 5\n(@Contended Cache Line: 64B)"]
        T3["Thread 3"] -->|"Hashes to Cell 1"| C1["Cell[1] = 8\n(@Contended Cache Line: 64B)"]
        T4["Thread 4"] -->|"Hashes to Cell 2"| C2["Cell[2] = 2\n(@Contended Cache Line: 64B)"]
    end
    Sum["sum() = 10 + 5 + 8 + 2 = 25\n(Eventual Consistency Snapshot)"]
    Base -.-> Sum
    C0 -.-> Sum
    C1 -.-> Sum
    C2 -.-> Sum
```

#### False Sharing Prevention (`@Contended`)
If multiple `Cell` objects resided in the same 64-byte hardware cache line, modifying `Cell[0]` on Core 1 would invalidate `Cell[1]` on Core 2!
To prevent this **False Sharing**, HotSpot annotates `Cell` with `@jdk.internal.vm.annotation.Contended`.
The JVM automatically pads 128 bytes of empty space around each `Cell` object, ensuring every cell resides in its own isolated CPU cache line!

#### Synchronization and Scalability Matrix

| Primitive | Operation Latency | Scaling Under 64 Cores | Consistency Model | Memory Footprint |
| :--- | :--- | :--- | :--- | :--- |
| **`AtomicLong`** | ~14 ns | Collapses (~1,850 ns/op) | Strictly linearizable snapshot | 8 bytes (compact) |
| **`LongAdder`** | ~15 ns | Scales linearly (~25 ns/op)| Eventual consistency on `sum()` | Base + ~8 KB striped cells |
| **`LongAccumulator`** | ~15 ns | Scales linearly (~25 ns/op)| Eventual associative reduction | Base + ~8 KB striped cells |
| **`AtomicStampedReference`**| ~25 ns | Moderate contention | Exact pointer + 32-bit version | Object wrapper + Stamp |
| **`AtomicReferenceFieldUpdater`**| ~15 ns | Moderate contention | Exact pointer CAS | Zero wrapper object allocation |

## 6. Code Examples

### Standalone Verified Example: Treiber Stack, ABA Mitigation, and LongAdder Benchmark
Source: `examples/05-concurrency/atomics/LockFreeStackAndAtomicsDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.AtomicStampedReference;
import java.util.concurrent.atomic.LongAdder;

public class LockFreeStackAndAtomicsDemo {

    // 1. Lock-Free Treiber Stack using AtomicReference
    static class TreiberStack<E> {
        private static class Node<E> {
            final E item;
            Node<E> next;
            Node(E item) { this.item = item; }
        }

        private final AtomicReference<Node<E>> head = new AtomicReference<>(null);

        public void push(E item) {
            Node<E> newHead = new Node<>(item);
            Node<E> oldHead;
            do {
                oldHead = head.get();
                newHead.next = oldHead;
            } while (!head.compareAndSet(oldHead, newHead)); // CAS loop
        }

        public E pop() {
            Node<E> oldHead;
            Node<E> newHead;
            do {
                oldHead = head.get();
                if (oldHead == null) return null;
                newHead = oldHead.next;
            } while (!head.compareAndSet(oldHead, newHead));
            return oldHead.item;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Lock-Free Treiber Stack Verification ===");
        TreiberStack<String> stack = new TreiberStack<>();
        stack.push("Frame-1");
        stack.push("Frame-2");
        stack.push("Frame-3");
        System.out.println("Popped from lock-free stack: " + stack.pop());
        System.out.println("Popped from lock-free stack: " + stack.pop());

        System.out.println("\n=== 2. The ABA Problem & AtomicStampedReference ===");
        String initialRef = "A";
        int initialStamp = 1;
        AtomicStampedReference<String> stampedRef = new AtomicStampedReference<>(initialRef, initialStamp);

        int observedStamp = stampedRef.getStamp();
        String observedRef = stampedRef.getReference();
        System.out.println("Thread 1 reads: ref=" + observedRef + ", stamp=" + observedStamp);

        stampedRef.compareAndSet("A", "B", 1, 2);
        stampedRef.compareAndSet("B", "A", 2, 3);
        System.out.println("Thread 2 completed ABA transition. Current ref=" + stampedRef.getReference() + ", stamp=" + stampedRef.getStamp());

        boolean success = stampedRef.compareAndSet(observedRef, "C", observedStamp, observedStamp + 1);
        System.out.println("Thread 1 CAS success with stamp matching? " + success
                + " (ABA detected and prevented!)");

        System.out.println("\n=== 3. High Contention Benchmark: AtomicLong vs LongAdder ===");
        int threads = 8;
        int operations = 2_000_000;

        AtomicLong atomicLong = new AtomicLong();
        long startAtomic = System.nanoTime();
        Thread[] atomicThreads = new Thread[threads];
        for (int i = 0; i < threads; i++) {
            atomicThreads[i] = new Thread(() -> {
                for (int j = 0; j < operations; j++) {
                    atomicLong.incrementAndGet();
                }
            });
            atomicThreads[i].start();
        }
        for (Thread t : atomicThreads) t.join();
        long durationAtomic = System.nanoTime() - startAtomic;

        LongAdder longAdder = new LongAdder();
        long startAdder = System.nanoTime();
        Thread[] adderThreads = new Thread[threads];
        for (int i = 0; i < threads; i++) {
            adderThreads[i] = new Thread(() -> {
                for (int j = 0; j < operations; j++) {
                    longAdder.increment();
                }
            });
            adderThreads[i].start();
        }
        for (Thread t : adderThreads) t.join();
        long durationAdder = System.nanoTime() - startAdder;

        System.out.printf("AtomicLong: total=%d in %.2f ms%n", atomicLong.get(), durationAtomic / 1_000_000.0);
        System.out.printf("LongAdder:  total=%d in %.2f ms%n", longAdder.sum(), durationAdder / 1_000_000.0);
        System.out.printf("LongAdder speedup under contention: %.1fx faster%n", (double) durationAtomic / durationAdder);
    }
}
```

### Verified Real Output
```text
=== 1. Lock-Free Treiber Stack Verification ===
Popped from lock-free stack: Frame-3
Popped from lock-free stack: Frame-2

=== 2. The ABA Problem & AtomicStampedReference ===
Thread 1 reads: ref=A, stamp=1
Thread 2 completed ABA transition. Current ref=A, stamp=3
Thread 1 CAS success with stamp matching? false (ABA detected and prevented!)

=== 3. High Contention Benchmark: AtomicLong vs LongAdder ===
AtomicLong: total=16000000 in 242.03 ms
LongAdder:  total=16000000 in 28.11 ms
LongAdder speedup under contention: 8.6x faster
```

---

## 7. Gotchas and Traps

### Trap 1: CAS Spin Loops Under Contention Burning 100% CPU
Lock-free does not mean wait-free or free of CPU cost.
If 50 threads compete in a tight `while (!ref.compareAndSet(old, next))` loop, the 49 losing threads burn 100% of available CPU cores executing spin retries.
In modern Java (9+), if a CAS spin loop retries more than a few times, insert `Thread.onSpinWait()`. This emits the x86 `PAUSE` instruction, which lowers CPU core power consumption and frees pipeline execution resources.

### Trap 2: `LongAdder.sum()` Is Not an Atomic Snapshot
`LongAdder` achieves high write performance because writes do not coordinate.
However, `longAdder.sum()` simply loops over the cells:
```java
long sum = base;
for (Cell c : cells) if (c != null) sum += c.value;
```
If other threads are actively modifying cells while `sum()` is executing, the returned sum is **not an atomic snapshot**. `LongAdder` is ideal for metrics, request counts, and statistics where eventual consistency is acceptable, but unsuitable for exact sequence generators or bank account balances. Use `AtomicLong` when an exact atomic read is mandatory.

### Trap 3: Memory Leaks in Lock-Free Queues
In lock-free linked nodes (like our Treiber Stack or `ConcurrentLinkedQueue`), when a node is popped, failing to null out its `item` and `next` pointers can keep large object graphs reachable if a lagging thread holds a reference to the popped node. Always clear references on unlinked nodes.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: `LongAdder`, `LongAccumulator`, `DoubleAdder`, and `DoubleAccumulator` introduced (JSR-166).
- **Java 9**: `Thread.onSpinWait()` added to optimize CPU spin loops. `VarHandle` introduced as a type-safe, module-friendly alternative to `sun.misc.Unsafe` for CAS operations.
- **Java 17 (LTS)**: `@Contended` memory padding fully respected across modular architectures.
- **Java 21 (LTS)**: Atomics remain the fundamental building blocks for Virtual Thread scheduler queues inside Loom.

---

## 9. Production Reality
1. **Metrics Collection Bottleneck**:
   In a production API gateway processing 200,000 requests per second across 64 CPU cores, tracking request counts with `AtomicLong.incrementAndGet()` caused 40% CPU time to be wasted purely on memory bus synchronization. Switching the metrics counter to `LongAdder` restored overall throughput instantly. Our verified benchmark proved an **8.6x speedup** on an 8-core CPU; on a 64-core server, the speedup often exceeds 30x.
2. **Detecting Cache Contention via Linux `perf`**:
   Use `perf c2c record` (Cache-to-Cache) on Linux production servers to detect false sharing and atomic cache line bouncing. It highlights memory addresses where multiple cores are fighting for L1 exclusive ownership.

---

## 10. Trade-Offs and Decision Guide

| Criterion | `AtomicLong` | `LongAdder` | `synchronized` / `ReentrantLock` |
| :--- | :--- | :--- | :--- |
| **Write Contention** | Collapses under >8 threads | Near linear scaling with CPU cores | Threads suspend/sleep |
| **Read Consistency** | Strictly atomic, immediate | Eventual / non-atomic sum snapshot | Strictly atomic inside lock |
| **Memory Footprint** | 8 bytes | Dynamic array of 128-byte padded cells | Object header + lock state |
| **Use Case** | Unique ID generators, sequence numbers | High-throughput metrics, request counters | Complex multi-variable invariants |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is Compare-And-Swap (CAS)?**
   - *60-Second Spoken Answer*: "CAS is an atomic CPU instruction that takes three operands: a memory location, an expected old value, and a new value. The CPU updates the memory location to the new value if and only if the current value matches the expected old value. It returns true if successful, allowing lock-free optimistic concurrency."

2. **Why are atomic classes called 'lock-free'?**
   - *60-Second Spoken Answer*: "Because they do not suspend or block threads using operating system mutexes or thread queues. Instead, if an atomic update conflicts with another thread, the losing thread simply retries its CAS operation in a user-space loop. At least one thread is always guaranteed to make progress on every clock cycle."

3. **What is the difference between `AtomicLong` and `LongAdder`?**
   - *60-Second Spoken Answer*: "`AtomicLong` updates a single shared memory location using a CAS loop, which suffers severe contention and cache invalidation under high thread counts. `LongAdder` distributes updates across an internal array of striped `Cell` objects based on thread hash. Each thread updates its own cell, virtually eliminating contention."

### Intermediate Questions
4. **Explain the ABA problem and how `AtomicStampedReference` prevents it.**
   - *60-Second Spoken Answer*: "The ABA problem occurs when a thread reads value A, gets preempted, and another thread changes the value to B and back to A. When the first thread resumes, CAS checks if the value is still A, sees that it is, and erroneously assumes nothing changed. In data structures like lock-free stacks, this leads to structural memory corruption. `AtomicStampedReference` solves this by tracking an integer version stamp alongside the reference: even if the reference is A again, the stamp has changed, causing the CAS to fail."
   - *Deep Dive*: Reference the verified output showing `AtomicStampedReference` detecting the ABA transition from stamp 1 to 3.

5. **What is CPU cache-line false sharing, and how does Java prevent it in `LongAdder`?**
   - *60-Second Spoken Answer*: "False sharing occurs when independent variables accessed by different CPU cores sit on the same 64-byte hardware cache line. When Core 1 updates its variable, the CPU hardware invalidates the entire cache line on Core 2, causing unnecessary memory re-fetches. `LongAdder` prevents this by annotating its internal `Cell` class with `@Contended`, which instructs the JVM to pad 128 bytes of empty space around each cell so they never share a cache line."

6. **How does a lock-free Treiber Stack work?**
   - *60-Second Spoken Answer*: "A Treiber stack uses an `AtomicReference` pointing to the top node. To push, a new node is created pointing to the current head, and a CAS loop attempts to swing the head pointer to the new node. If another thread pushes or pops in the interim, the CAS fails and retries. Popping follows the same logic, reading the current head and CAS-ing it to `head.next`."

### Senior/Staff Questions
7. **When should you NOT use `LongAdder` in place of `AtomicLong`?**
   - *60-Second Spoken Answer*: "Never use `LongAdder` when an exact, atomic read is required immediately after an update—such as generating monotonically increasing unique order IDs or enforcing a strict quota limit like `if (counter.incrementAndGet() > MAX)`. `LongAdder.sum()` sums across multiple cells without locking, meaning concurrent writes produce a non-atomic approximation rather than an exact snapshot."

8. **What CPU instruction does Java emit for `Thread.onSpinWait()` and why does it matter?**
   - *60-Second Spoken Answer*: "`Thread.onSpinWait()` emits the x86 `PAUSE` instruction (or `YIELD` on ARM). Inside a tight CAS retry loop, `PAUSE` introduces a tiny hardware delay that prevents pipeline memory order violations, lowers CPU core temperatures, and yields execution pipeline resources to hyper-threaded cores sharing the same physical CPU execution unit."

9. **Compare lock-free algorithms with lock-based synchronization under extreme contention.**
   - *60-Second Spoken Answer*: "Under moderate contention, lock-free algorithms have superior throughput because they eliminate OS context-switching overhead. However, under extreme contention (e.g. hundreds of threads fighting for one variable), lock-free algorithms can degenerate: all cores spin at 100% CPU executing failing CAS loops. In such pathological scenarios, an adaptive lock or backoff strategy (like exponential backoff or parking via AQS) is superior because it suspends losing threads, conserving CPU cycles."

10. **What is the architectural difference between Lock-Free and Wait-Free algorithms?**
    - *60-Second Spoken Answer*: "Lock-free guarantees system-wide progress: at least one thread is guaranteed to complete its operation in a finite number of steps, but individual threads may starve due to continuous CAS failures. Wait-free is a much stronger guarantee: *every single thread* is guaranteed to complete its operation in a bounded number of execution steps regardless of contention, eliminating starvation completely. Wait-free algorithms are vastly more complex to design and typically require multi-word helper queues."

11. **How does `AtomicReferenceFieldUpdater` save memory in massive graph/node structures?**
    - *60-Second Spoken Answer*: "`AtomicReferenceFieldUpdater` uses reflection to perform CAS directly on an existing `volatile` field of a class without wrapping the field in an `AtomicReference` object. In high-density data structures—such as an in-memory graph with 50,000,000 nodes—wrapping each node's link in an `AtomicReference` object introduces 16 bytes of object header overhead per node ($\sim 800\text{ MB}$ of wasted heap memory). A single `static final AtomicReferenceFieldUpdater` manages CAS across all 50 million nodes with zero per-node object allocation."

12. **How does `Striped64` dynamically resize its `Cell[]` array and what triggers a cell table resize?**
    - *60-Second Spoken Answer*: "`Striped64` manages `LongAdder`'s internal storage. When a thread encounters CAS contention on its assigned cell, it tries another cell. If contention persists across multiple cells and the current cell array size is less than the number of available CPU cores (NCPU), the thread attempts to acquire an internal spin-lock (`cellsBusy`). Upon acquiring the lock, `Striped64` doubles the cell array size (power of two expansion) and rehashes threads across the enlarged table, dynamically adapting to hardware concurrency levels."

13. **What is the difference between `compareAndSet()` and `weakCompareAndSet()` in `AtomicInteger`?**
    - *60-Second Spoken Answer*: "`compareAndSet()` guarantees full happens-before two-way memory barriers (volatile read and volatile write semantics) and only returns `false` if the memory value did not match the expected value. `weakCompareAndSet()` is permitted to fail spuriously (returning `false` even if the values match) on weakly-ordered hardware like ARM/LL-SC, and may not provide full memory ordering guarantees relative to surrounding non-atomic variables. It is designed to be used inside tight retry loops where spurious failures are harmless."

14. **What is the difference between `LongAdder` and `LongAccumulator`?**
    - *60-Second Spoken Answer*: "`LongAdder` is a specialized case of `LongAccumulator`. While `LongAdder` is hard-coded to perform arithmetic addition ($x + y$), `LongAccumulator` allows passing any side-effect-free, associative binary operator (such as `Long::max`, `Long::min`, or multiplication) along with an identity element. It utilizes the same striped cell architecture, providing linear scaling for custom reductions under extreme contention."

15. **How does the ARM Load-Linked / Store-Conditional (LL/SC) pair prevent ABA in hardware compared to x86 `CMPXCHG`?**
    - *60-Second Spoken Answer*: "On x86, `CMPXCHG` checks only whether the current value equals the expected value; if the memory location changed from $A \to B \to A$, the instruction cannot tell that an intermediate write occurred. On ARM and RISC-V, `LDREX` (Load-Linked) loads the value and registers a hardware monitor on that memory address. If *any write* occurs to that memory block—even if the value is rewritten back to the original $A$—the hardware monitor is cleared. When `STREX` (Store-Conditional) executes, it detects that the memory address was touched and fails, natively mitigating physical ABA at the hardware level."

16. **How do `DoubleAdder` and `DoubleAccumulator` handle floating-point CAS without precision loss?**
    - *60-Second Spoken Answer*: "Hardware CAS instructions operate exclusively on raw integers and bits, not IEEE 754 floating-point numbers. `DoubleAdder` and `DoubleAccumulator` store their state as raw `long` bits. When performing updates, they read the raw bits via `Double.doubleToRawLongBits()`, convert the bits to a double, execute the arithmetic addition, convert the result back to raw long bits, and perform a standard 64-bit integer CAS on the underlying memory."

17. **What are the risks of using atomic variables inside non-atomic compound logic?**
    - *60-Second Spoken Answer*: "A single atomic variable guarantees atomicity only for operations on that single variable. When multiple atomic variables are manipulated together (e.g. `acc1.decrementAndGet(); acc2.incrementAndGet();`), the compound operation across both variables is completely non-atomic. Other threads can observe intermediate states where money has left account 1 but not yet arrived in account 2. To coordinate multiple variables atomically, you must use locks, STM (Software Transactional Memory), or encapsulate state in an immutable record swapped via a single `AtomicReference`."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Compound Check-Then-Act on Atomic
```java
AtomicInteger stock = new AtomicInteger(1);
public boolean purchase() {
    if (stock.get() > 0) { // Thread 1 & 2 pass simultaneously!
        stock.decrementAndGet();
        return true;
    }
    return false;
}
```
**Question**: Is `purchase()` thread-safe?
<details><summary>Solution</summary>
No! This is a classic <strong>check-then-act race condition</strong>. If two threads call <code>stock.get()</code> at the same time when stock is 1, both see <code>stock > 0</code>, and both decrement, leaving stock at -1 (overselling). The fix is an atomic update: <code>return stock.getAndUpdate(s -> s > 0 ? s - 1 : s) > 0;</code> or <code>stock.updateAndGet(...)</code>.
</details>

### Exercise 2: Comparing Double-Stamped References
```java
AtomicStampedReference<String> asr = new AtomicStampedReference<>("V1", 10);
boolean success = asr.compareAndSet("V1", "V2", 10, 11);
System.out.println(success + ", stamp=" + asr.getStamp());
```
**Question**: What does this print?
<details><summary>Solution</summary>
Output: <code>true, stamp=11</code>. Both the reference "V1" and the stamp 10 matched, so the reference transitioned to "V2" and the stamp incremented to 11.
</details>

### Exercise 3: Non-Atomic Multi-Variable Transfer
```java
class Wallet {
    private final AtomicInteger balanceA = new AtomicInteger(100);
    private final AtomicInteger balanceB = new AtomicInteger(100);

    public void transfer(int amount) {
        balanceA.addAndGet(-amount);
        // Interleaving window!
        balanceB.addAndGet(amount);
    }

    public int getTotalBalance() {
        return balanceA.get() + balanceB.get();
    }
}
```
**Question**: Can `getTotalBalance()` ever return a number other than `200`?
<details><summary>Solution</summary>
Yes! If Thread 1 executes <code>transfer(50)</code> and is suspended right after <code>balanceA.addAndGet(-50)</code>, a reader thread calling <code>getTotalBalance()</code> will read <code>balanceA = 50</code> and <code>balanceB = 100</code>, returning <code>150</code>! Atomic variables do NOT compose into atomic multi-variable transactions. Fix by using a lock or combining both balances into an immutable object updated via a single <code>AtomicReference</code>.
</details>

### Exercise 4: Memory Leak on Lock-Free Node Dequeue
```java
class LockFreeQueue<E> {
    static class Node<E> {
        E item;
        AtomicReference<Node<E>> next;
        Node(E item) { this.item = item; this.next = new AtomicReference<>(null); }
    }
    private final AtomicReference<Node<E>> head;

    public E dequeue() {
        Node<E> oldHead;
        Node<E> newHead;
        do {
            oldHead = head.get();
            newHead = oldHead.next.get();
            if (newHead == null) return null;
        } while (!head.compareAndSet(oldHead, newHead));
        return newHead.item; // BUG: oldHead is not unlinked from item!
    }
}
```
**Question**: What is the subtle memory hazard in this dequeue implementation?
<details><summary>Solution</summary>
<strong>Loitering / Memory Leak!</strong> When <code>head</code> is advanced to <code>newHead</code>, <code>newHead.item</code> is returned, but the old node's references (and <code>newHead.item</code>) remain referenced in heap memory if other threads retain references to <code>oldHead</code>. In high-throughput queues, failing to null out <code>item</code> on dequeued nodes prevents garbage collection of payloads, causing massive memory bloat. Always null out item references: <code>newHead.item = null;</code>.
</details>

### Exercise 5: Using LongAdder for Monotonic Sequence Generation
```java
class OrderService {
    private final LongAdder orderIdGenerator = new LongAdder();

    public long generateOrderId() {
        orderIdGenerator.increment();
        return orderIdGenerator.sum(); // BUG!
    }
}
```
**Question**: Is `generateOrderId()` guaranteed to produce strictly unique order IDs?
<details><summary>Solution</summary>
No! <code>increment()</code> and <code>sum()</code> are two independent operations. If Thread 1 and Thread 2 both increment concurrently, both can call <code>sum()</code> simultaneously and receive the <strong>exact same order ID</strong>, causing fatal primary key collisions! For unique monotonic sequence generation, you must use <code>AtomicLong.incrementAndGet()</code>.
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"Atomic classes use operating system mutexes under the hood."*
  **Correction**: Atomic classes are strictly lock-free. They use hardware atomic instructions (`CMPXCHG`) executed in user-space without involving OS kernel context switches.
- **Wrong**: *"LongAdder is always better than AtomicLong."*
  **Correction**: `LongAdder` has a higher memory footprint and cannot provide an atomic snapshot or compare-and-swap operations. It is only better for write-heavy counters and statistical accumulators.

---

## 14. Revision Box

### Core Takeaways
- CAS compares memory with expected value and updates atomically via CPU hardware (`CMPXCHG`).
- Atomic classes provide lock-free progress using CAS retry loops.
- Avoid check-then-act bugs on atomics; use `updateAndGet()` or `accumulateAndGet()`.
- The ABA problem is solved using `AtomicStampedReference` with version stamps.
- `AtomicLong` suffers from cache-line bouncing under high contention.
- `LongAdder` solves contention by striping updates across padded `@Contended` `Cell` objects (8x+ speedup).
- `LongAdder.sum()` is an eventual/non-atomic sum, not an exact snapshot.
- Use `Thread.onSpinWait()` in tight CAS loops to emit the CPU `PAUSE` instruction.

### 10-Item Rapid Recall Checklist
1. [ ] What are the 3 arguments to hardware CAS ($V$, $E$, $N$), and what does x86 emit for it (`LOCK CMPXCHG`)?
2. [ ] How does Lock-Free differ mathematically from Wait-Free in theoretical progress guarantees?
3. [ ] What is the ABA problem in lock-free pointer structures, and how does `AtomicStampedReference` prevent it?
4. [ ] Why does `AtomicLong` collapse under high concurrency (MESI cache line bouncing across CPU cores)?
5. [ ] How does `LongAdder`'s striped `Cell[]` array scale write throughput linearly with CPU core counts?
6. [ ] Why is `Cell` annotated with `@jdk.internal.vm.annotation.Contended`, and how much byte padding does HotSpot insert?
7. [ ] Why is `LongAdder.sum()` an eventual consistency approximation rather than an atomic linearizable snapshot?
8. [ ] How does `AtomicReferenceFieldUpdater` eliminate 16-byte wrapper object overhead in massive node graphs?
9. [ ] What hardware instruction is emitted by `Thread.onSpinWait()` on x86 (`PAUSE`) and what are its benefits?
10. [ ] Why can multiple atomic variables never be combined into a multi-variable atomic transaction without locking?

---

## 15. Sources
- OpenJDK Source Code: `java.util.concurrent.atomic.LongAdder` & `Striped64`
- Maurice Herlihy & Nir Shavit: *The Art of Multiprocessor Programming*, Chapter 10: Non-blocking Synchronization
- Doug Lea: *A Java Fork/Join and Concurrent Utilities Overview*
- Intel 64 and IA-32 Architectures Software Developer’s Manual: *Instruction Set Reference (CMPXCHG)*
