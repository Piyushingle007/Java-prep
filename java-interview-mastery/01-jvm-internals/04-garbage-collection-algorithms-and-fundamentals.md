# 04. Garbage Collection Algorithms and Fundamentals

---

## 1. Metadata Block

- **Topic**: Garbage Collection Fundamentals, Reachability, Generational Hypothesis, GC Algorithms, Card Tables, and Reference Types
- **Module**: 01 — JVM Internals
- **Difficulty**: Advanced
- **Estimated Study Time**: 50 minutes
- **Java Versions Covered**: [Java 8], [Java 9], [Java 11], [Java 17], [Java 18], [Java 21], [Java 25]

---

## 2. Why Interviewers Ask This

Garbage collection (GC) is the core engine of the Java runtime. An experienced engineer must explain more than "Java manages memory automatically." Senior interviewers look for deep operational knowledge:

- How does the JVM determine whether an object is truly dead (GC roots and reachability analysis)?
- Why are heaps split into generations (Weak Generational Hypothesis)?
- How do Card Tables and Write Barriers avoid scanning the entire multi-gigabyte Old generation during a Young GC?
- How do Safepoints work, and what causes long Stop-The-World (STW) pauses?
- When should you use Weak, Soft, or Phantom references, and why was `finalize()` permanently deprecated?

---

## 3. Prerequisites and Links

- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](01-jvm-architecture-and-runtime.md) — Runtime data areas and thread stacks.
  - [03-jvm-memory-areas-and-object-layout.md](03-jvm-memory-areas-and-object-layout.md) — Object headers, Mark Word age bits, and heap layout.
- **Related Guides**:
  - [05-gc-collectors-and-tuning.md](05-gc-collectors-and-tuning.md) — Production collectors (G1, ZGC, Shenandoah) and GC log tuning.
  - [07-jvm-tools-monitoring-and-troubleshooting.md](07-jvm-tools-monitoring-and-troubleshooting.md) — Diagnosing GC pauses with `jstat` and JFR.

---

## 4. Key Terms in Simple Words

- **GC Root**: An anchor object that is definitely alive (e.g., active thread stack variables, static fields).
- **Reachability**: The ability to reach an object by traversing reference links starting from a GC Root.
- **Weak Generational Hypothesis**: The empirical observation that most created objects die very quickly.
- **Stop-The-World (STW)**: A pause where all application threads are suspended so the GC can inspect or move objects safely.
- **Safepoint**: A designated location in bytecode where a thread can safely pause its execution.
- **Card Table**: A memory array of 512-byte blocks used to track when Old generation objects point to Young generation objects.
- **Write Barrier**: A small interceptor code snippet inserted by the JIT compiler whenever a reference field is modified.
- **SoftReference**: A reference cleared by the GC only when heap memory is dangerously low.
- **WeakReference**: A reference cleared immediately during the next GC cycle if no strong references exist.
- **PhantomReference**: A reference used with a `ReferenceQueue` to perform post-mortem cleanup after an object is finalized.
- **Cleaner**: The modern, thread-safe Java 9 replacement for the deprecated `finalize()` method.

### Quick Terms Glossary

| Term | Simple Meaning |
|:---|:---|
| **GC Root** | An unmovable anchor object (stack frame, static variable, JNI handle) where reachability tracing begins. |
| **Weak Generational Hypothesis** | The proven fact that > 95% of Java objects die within milliseconds of allocation in Eden. |
| **Stop-The-World (STW)** | Freezing all application execution threads so the GC can relocate objects without memory races. |
| **Safepoint** | Pre-compiled check points in bytecode where threads safely park when requested by the JVM. |
| **Card Table / Write Barrier** | A dirty-card byte array updated whenever an Old Gen object stores a pointer to a Young Gen object. |
| **SoftReference** | Memory-sensitive cache reference cleared only when heap runs dangerously close to OOM. |
| **WeakReference** | Metadata reference that never prevents GC; collected on the very next GC cycle. |
| **PhantomReference** | Post-mortem cleanup token whose `get()` always returns `null`; enqueued after native memory release. |
| **`Cleaner`** | Java 9+ background phantom reference mechanism replacing flawed, unpredictable `finalize()`. |
| **Dynamic Tenuring** | Auto-lowering tenuring age below 15 when Survivor space reaches 50% capacity (`TargetSurvivorRatio`). |

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy

Think of managing a busy restaurant kitchen:
1. **The Prep Stations (Young Generation / Eden)**: Chefs chop onions and peel garlic. Peelings and scraps are discarded within seconds (**Weak Generational Hypothesis**).
2. **The Dishwasher (Young GC / Copying)**: Every few minutes, a dishwasher sweeps the station. Useful ingredients are kept; scraps are thrown away immediately. Surviving items are moved to clean trays (**Survivor Spaces**).
3. **The Cold Storage (Old / Tenured Generation)**: Large stock pots that simmer for hours are moved into cold storage. They are inspected rarely because they do not change often.
4. **The Post-It Note on the Fridge (Card Table & Write Barrier)**: If a chef takes stock from cold storage and adds it to an active prep bowl, they slap a yellow sticky note on the fridge door (**Write Barrier marks Card as Dirty**). The dishwasher only checks sticky notes instead of searching the entire walk-in freezer!
5. **The Red Emergency Whistle (Safepoints & STW)**: When the head chef needs to deep-clean the kitchen floor, they blow a whistle. All cooks finish their current knife stroke and freeze (**Safepoint**). Nobody moves until the floor is swept (**Stop-The-World pause**).

```
+-----------------------------------------------------------------------------------+
|                           OBJECT REACHABILITY GRAPH                               |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  [GC ROOT 1: Thread Stack Var]      [GC ROOT 2: Static Class Field]               |
|            │                                      │                               |
|            ▼                                      ▼                               |
|       [Object A]                             [Object C]                           |
|            │                                      │                               |
|            ▼                                      ▼                               |
|       [Object B]                             [Object D]                           |
|                                                                                   |
|  -------------------------------------------------------------------------------  |
|  UNREACHABLE OBJECTS (Garbage Collected):                                         |
|                                                                                   |
|       [Object E] <───────> [Object F]  (Island of Isolation: Unreachable)         |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

---

### The Plain-Language Idea

Java does not use **reference counting** (like Python or Swift). In reference counting, if Object A points to Object B and Object B points to Object A, their count is never zero. They create an "island of isolation" and leak memory forever.

Instead, Java uses **Tracing Garbage Collection (Root Reachability)**. The GC starts at known live roots (such as running threads and static variables) and follows every reference link. If an object cannot be reached by following arrows from a root, it is dead. It does not matter if dead objects point to each other; if the root cannot reach them, they are swept away.

---

### The Precise Definition

The HotSpot Garbage Collector is a tracing, generational collector:
- **Reachability Graph**: An object is eligible for reclamation when it becomes **unreachable** through any chain of strong references originating from a **GC Root**.
- **Generational Collection**: Memory is partitioned into **Young Generation** (Eden, Survivor From, Survivor To) and **Old Generation** (Tenured).
- **Core Algorithms**:
  1. **Mark-Copy**: Used in the Young generation. Fast, compaction-free, compacts surviving objects into a contiguous survivor space.
  2. **Mark-Sweep-Compact**: Used in the Old generation. Marks live objects, sweeps dead ones, and compacts remaining objects to eliminate memory fragmentation.

---

### Under-The-Hood Internals

#### 1. What Qualifies as a GC Root?
A GC Root is any reference originating outside the heap that can reach heap objects:
1. **Thread Stack Frames**: Local variables and operand stack references in currently executing methods.
2. **Static Variables**: References held in `static` fields of loaded classes in Metaspace.
3. **JNI Handles**: Global and local native C/C++ references created by native methods.
4. **JVM Internal Anchors**: The `System` dictionary, JVM system classes, and active `Thread` instances.

#### 2. The Weak Generational Hypothesis & Dynamic Tenuring
Decades of empirical performance data prove two fundamental rules:
1. *Rule 1*: The vast majority of created objects die shortly after allocation (often $> 95\%$ die before their first collection).
2. *Rule 2*: Old objects rarely hold references pointing to young objects.

Because of this, the JVM splits heap memory into:
- **Young Generation (Eden + Two Survivor Spaces `From` and `To`)**: Optimized for high-speed allocation (TLAB) and frequent, fast copying collections (Minor GC).
- **Old (Tenured) Generation**: Holds long-lived objects. Collected less frequently (Major / Full GC).

**Survivor Space Ping-Pong Mechanics**:
1. New objects are born in **Eden**.
2. When Eden fills, a **Minor GC** triggers. Live objects are evacuated to the active Survivor space (`To`), and their age counter increments to 1. Eden is wiped clean.
3. On the next Minor GC, surviving objects from Eden and the previous Survivor space (`From`) are copied into the alternate Survivor space (`To`). The roles of `From` and `To` swap.
4. **Dynamic Tenuring Threshold Calculation**: The JVM does not blindly wait for objects to reach `-XX:MaxTenuringThreshold` (max 15). If the cumulative bytes of survivor objects from age 1 to $N$ exceed `-XX:TargetSurvivorRatio` (default 50% of the Survivor space), the tenuring threshold is **dynamically lowered to $N$**. All objects with age $\ge N$ are immediately promoted to Tenured Old Gen to avoid overflowing the Survivor spaces!

#### 3. The 3 Core GC Algorithms

| Algorithm | How It Works | Advantages | Disadvantages | Where Used |
|---|---|---|---|---|
| **Mark-Sweep** | 1. Mark live objects.<br>2. Sweep away dead objects. | Fast collection time. | Leaves holes in memory (**Fragmentation**). Allocation becomes slow ($O(N)$ free-list search). | Early collectors (CMS). |
| **Mark-Sweep-Compact** | 1. Mark live objects.<br>2. Sweep dead objects.<br>3. Slide live objects to one end of memory. | Zero memory fragmentation. Fast bump-the-pointer allocations. | High STW pause times due to pointer relocation overhead. | Old Generation (Parallel Old, G1 Full GC). |
| **Mark-Copy** | 1. Split memory into two halves.<br>2. Copy live objects to the second half.<br>3. Wipe the first half completely. | Zero fragmentation. Extremely fast when most objects are dead. | Halves usable memory buffer space. | Young Generation (Eden to Survivor spaces). |

#### 4. Card Tables, Remembered Sets, and Write Barriers
How does a Minor GC collect the Young generation without scanning all 20 GB of the Old generation to see if any old object points to a young object?
- **Card Table**: The JVM partitions the Old generation into 512-byte blocks called "Cards". An internal byte array (`byte[] cardTable`) tracks these cards. Each byte in the card table represents one 512-byte memory card.
- **Write Barrier**: Whenever an application thread executes an assignment that stores a reference into an object field (`oldObj.child = youngObj;`), the JIT compiler injects a post-write barrier:
  ```assembly
  ; JIT injected post-write barrier
  mov [card_table_base + (oldObj >> 9)], 0x0  ; Mark card as 'DIRTY'
  ```
- **During Minor GC**: The GC scans **only dirty cards** in the Card Table instead of scanning the entire Old generation, reducing root scanning times from seconds to single-digit milliseconds.

#### 5. Safepoints and Stop-The-World (STW) Mechanics
To move an object or inspect thread stacks, the JVM must ensure that object pointers are not changing mid-stride.
- **Safepoints**: The JIT compiler places safepoint polling instructions at method entries, method exits, and loop backedges.
- **Triggering STW**: The JVM protects a dedicated global safepoint page. When a safepoint is requested, any thread reading this polling page generates a page fault, suspends itself, and waits.
- **Time To Safepoint (TTSP)**: The delay between when the JVM requests a safepoint and when the last application thread actually pauses. Long counted loops can delay reaching a safepoint, causing latency spikes.

#### 6. Reference Types Hierarchy
Java provides four levels of reachability in `java.lang.ref`:

```
Strong Reference > Soft Reference > Weak Reference > Phantom Reference
```

1. **Strong Reference**: `Object obj = new Object();`
   - Never collected as long as reachable from a GC root. If memory runs out, throws `OutOfMemoryError`.
2. **Soft Reference**: `SoftReference<T>`
   - Cleared only when the JVM is under memory pressure before throwing OOM.
   - **HotSpot Life Expectancy Formula**:
     $$\text{Life Expectancy (ms)} = \text{Free Heap Space (MB)} \times \text{SoftRefLRUPolicyMSPerMB}$$
     By default, `SoftRefLRUPolicyMSPerMB = 1000` (1 second per free MB of heap).
     - If the JVM has 2,000 MB free heap, unreferenced soft objects survive for $2000 \times 1000\text{ ms} = 2,000\text{ seconds}$ (~33 minutes).
     - When free heap drops to 5 MB under heavy load, lifetime collapses to 5 seconds. When free heap hits 0, all soft references are cleared instantly.
   - *Best used for*: Memory-sensitive caches that can be safely discarded under sudden memory pressure.
3. **Weak Reference**: `WeakReference<T>`
   - Cleared in the very next GC cycle if no strong references exist, regardless of memory abundance.
   - *Best used for*: Canonical mapping caches (`WeakHashMap`), thread-local registries.
4. **Phantom Reference**: `PhantomReference<T>`
   - `get()` always returns `null`. Enqueued in a `ReferenceQueue` **after** the object has been finalized and physically collected.
   - *Best used for*: Safe off-heap memory deallocation and native resource tracking.

#### 7. Why `finalize()` Was Deprecated (JEP 421) and How `Cleaner` Replaced It
`finalize()` had catastrophic architectural flaws:
- **Object Resurrection**: An object inside `finalize()` could assign `this` to a static field, resurrecting itself from the dead!
- **Unbounded Delays**: Finalizers ran on a single-threaded background daemon with lower priority, causing queues to back up and trigger OOM.
- **Performance Collapse**: Objects with finalizers double their GC lifecycle time (they require at least two GC cycles to be collected).
- **The Modern Replacement**: **`java.lang.ref.Cleaner`** (introduced in Java 9, JEP 421 deprecated finalization). A `Cleaner` uses phantom references and runs cleanup tasks on a dedicated daemon thread without exposing the `this` reference of the dying object.

---

## 6. Code Examples

### Example: Reference Types and `java.lang.ref.Cleaner` Lifecycle

File: `examples/01-jvm-internals/gc-fundamentals/ReferenceTypesAndCleanerDemo.java`

```java
package com.interview.mastery.gc;

import java.lang.ref.Cleaner;
import java.lang.ref.PhantomReference;
import java.lang.ref.ReferenceQueue;
import java.lang.ref.SoftReference;
import java.lang.ref.WeakReference;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Demonstrates:
 * 1. Java Reference Types: Strong, Soft, Weak, Phantom.
 * 2. ReferenceQueue integration with PhantomReference.
 * 3. Modern resource cleanup using java.lang.ref.Cleaner (the replacement for finalize).
 */
public final class ReferenceTypesAndCleanerDemo {

    private static final Cleaner CLEANER = Cleaner.create();

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. WeakReference Behavior ===");
        demonstrateWeakReference();

        System.out.println("\n=== 2. SoftReference Behavior ===");
        demonstrateSoftReference();

        System.out.println("\n=== 3. PhantomReference & ReferenceQueue ===");
        demonstratePhantomReference();

        System.out.println("\n=== 4. Modern java.lang.ref.Cleaner Demonstration ===");
        demonstrateCleaner();
    }

    private static void demonstrateWeakReference() {
        Object payload = new Object();
        WeakReference<Object> weakRef = new WeakReference<>(payload);

        System.out.println("Before nulling strong reference: " + weakRef.get());
        payload = null; // Clear strong reference

        System.gc(); // Request GC cycle
        System.out.println("After System.gc(): " + weakRef.get() + " (null indicates reclaimed)");
    }

    private static void demonstrateSoftReference() {
        Object payload = new Object();
        SoftReference<Object> softRef = new SoftReference<>(payload);

        System.out.println("Before nulling strong reference: " + softRef.get());
        payload = null;

        System.gc();
        // Soft references survive GC as long as heap memory is abundant
        System.out.println("After System.gc() with abundant memory: " + softRef.get() +
                " (still alive because heap is not exhausted)");
    }

    private static void demonstratePhantomReference() throws InterruptedException {
        ReferenceQueue<Object> queue = new ReferenceQueue<>();
        Object payload = new Object();
        PhantomReference<Object> phantomRef = new PhantomReference<>(payload, queue);

        // phantomRef.get() ALWAYS returns null by design to prevent resurrection
        System.out.println("phantomRef.get() direct read: " + phantomRef.get());

        payload = null; // Release strong ref
        System.gc();

        // Wait briefly for GC to enqueue reference
        Thread.sleep(100);

        var enqueuedRef = queue.poll();
        System.out.println("Enqueued in ReferenceQueue after GC: " + (enqueuedRef != null));
    }

    private static void demonstrateCleaner() throws InterruptedException {
        CountDownLatch cleanedLatch = new CountDownLatch(1);

        // Scope the resource in a helper method so it becomes unreachable
        createAndDropResource(cleanedLatch);

        // Trigger GC to run the cleaning action
        System.gc();

        boolean cleaned = cleanedLatch.await(2, TimeUnit.SECONDS);
        System.out.println("Resource cleaned by Cleaner daemon: " + cleaned);
    }

    private static void createAndDropResource(CountDownLatch latch) {
        OrderResource resource = new OrderResource("Order-1001", latch);
        System.out.println("Created: " + resource);
        // resource falls out of scope here
    }

    /**
     * Managed resource implementing AutoCloseable with Cleaner.
     */
    static class OrderResource implements AutoCloseable {
        private final String orderId;
        private final Cleaner.Cleanable cleanable;

        public OrderResource(String orderId, CountDownLatch latch) {
            this.orderId = orderId;
            // The CleaningAction MUST NOT hold a reference to the outer OrderResource instance!
            // Doing so creates a circular reference and prevents GC.
            this.cleanable = CLEANER.register(this, new CleaningAction(orderId, latch));
        }

        @Override
        public void close() {
            cleanable.clean();
        }

        @Override
        public String toString() {
            return "OrderResource[" + orderId + "]";
        }

        /**
         * Static inner class: holds NO reference to the outer instance.
         */
        static class CleaningAction implements Runnable {
            private final String id;
            private final CountDownLatch latch;

            public CleaningAction(String id, CountDownLatch latch) {
                this.id = id;
                this.latch = latch;
            }

            @Override
            public void run() {
                System.out.println("CleaningAction: Releasing native resources for " + id);
                latch.countDown();
            }
        }
    }
}
```

#### Actual Verified Output:
```text
=== 1. WeakReference Behavior ===
Before nulling strong reference: java.lang.Object@251a69d7
After System.gc(): null (null indicates reclaimed)

=== 2. SoftReference Behavior ===
Before nulling strong reference: java.lang.Object@6b95977
After System.gc() with abundant memory: java.lang.Object@6b95977 (still alive because heap is not exhausted)

=== 3. PhantomReference & ReferenceQueue ===
phantomRef.get() direct read: null
Enqueued in ReferenceQueue after GC: true

=== 4. Modern java.lang.ref.Cleaner Demonstration ===
Created: OrderResource[Order-1001]
CleaningAction: Releasing native resources for Order-1001
Resource cleaned by Cleaner daemon: true
```

#### Line-by-Line Explanation:
- In Part 1, after `payload = null`, calling `System.gc()` immediately reclaims the object held by `WeakReference`. Calling `.get()` returns `null`.
- In Part 2, `SoftReference` survives `System.gc()` because the JVM has plenty of free heap space available.
- In Part 3, `phantomRef.get()` returns `null` immediately. This is by design: you cannot read an object through a phantom reference, preventing object resurrection. Once the payload is collected, the reference is enqueued into `queue`.
- In Part 4, `OrderResource` registers a `CleaningAction` with `java.lang.ref.Cleaner`. When the object goes out of scope and is collected, the cleaner daemon thread executes `CleaningAction.run()`.

---

## 7. Gotchas and Traps

1. **The Circular Reference Trap in `Cleaner`**:
   - *Trap*: If your `CleaningAction` is a non-static inner class or a lambda capturing fields of the enclosing object, it implicitly captures a hidden strong reference to the outer resource (`this`).
   - *Result*: The resource can **never** become unreachable! GC will never collect it, and the cleaner will never execute, causing a permanent native resource leak.
   - *Rule*: Cleaning actions must always be `static` classes or top-level classes holding only primitive handles or IDs.

2. **`WeakHashMap` Values Holding Strong Keys Trap**:
   - In `WeakHashMap<K, V>`, only the **Keys** are stored in weak references. The **Values** are stored as strong references!
   - If a value object directly or indirectly references its own key, the key can never become weakly reachable. The entry will leak in the map forever.

3. **`System.gc()` Is Only a Suggestion**:
   - Calling `System.gc()` does not guarantee an immediate collection. If `-XX:+DisableExplicitGC` is set in production JVM flags, `System.gc()` calls are completely ignored.

4. **Soft References in High-Throughput Caches**:
   - While `SoftReference` sounds great for caching, in production under high load, the JVM will clear all soft references abruptly right before OOM. This causes sudden cache stampedes where all requests hit the database simultaneously, knocking the system offline.

---

## 8. Version Evolution (Java 8 to 25)

- **[Java 8]**: Finalizers were still standard practice; PermGen was removed; CMS was actively used.
- **[Java 9]**:
  - `java.lang.ref.Cleaner` introduced as the official API for post-mortem resource cleanup.
  - `finalize()` was officially deprecated.
- **[Java 10]**:
  - JEP 312 introduced **Thread-Local Handshakes**, allowing the JVM to execute callbacks on individual threads without stopping the entire world.
- **[Java 18]**:
  - JEP 421: Deprecated `finalization` for complete removal in a future release. Emits a warning when finalizers are active.
- **[Java 21 to 25]**:
  - Generational ZGC and compact object headers further reduce GC pause times and metadata footprints.
  - Flags like `--finalization=disabled` enabled by default in modern distributions to eliminate finalizer thread overhead.

---

## 9. Production Reality

### Real-World Failure Modes
1. **Long "Time To Safepoint" (TTSP) Latency Spikes**:
   - An application thread enters a large counted integer loop (`for (int i = 0; i < 1_000_000_000; i++)`).
   - The JIT compiler optimizes away safepoint polling checks inside counted loops.
   - When GC requests a safepoint, it must wait for this single thread to finish all 1 billion iterations before the STW pause can begin!
   - *Diagnosis*: Check GC logs for `safepoint: [threads: total initially_running ...] [time: sync=2300ms total=2350ms]`. A high `sync` time means threads took seconds to reach a safepoint.
   - *Fix*: Enable `-XX:+UseCountedLoopSafepoints`.

2. **The Finalizer Thread Stalled Outage**:
   - If any third-party library uses `finalize()` and performs a slow database query or network call inside it, the JVM's single `Finalizer` daemon thread blocks.
   - Millions of unreachable objects waiting in the finalizer queue pile up in the heap, causing an inevitable `OutOfMemoryError: Java heap space`.

---

## 10. Trade-Offs and Decision Guide

### Choosing a Reference Type for In-Memory Data

| Type | When Cleared by GC | Primary Use Case | Risk / Drawback |
|---|---|---|---|
| **Strong** | Never (while reachable from root) | Domain models, active business state | Leaks memory if references are not cleared. |
| **Soft** | When heap memory is near exhaustion | Second-level caches, memory buffers | Unpredictable clearing; can trigger database stampedes. |
| **Weak** | On next GC cycle (if no strong ref) | Canonical maps (`WeakHashMap`), listener lists | Cannot guarantee cached data persists across requests. |
| **Phantom** | After object is finalized/collected | Off-heap native memory tracking, cleanups | Cannot read object (`get()` always returns null). |

---

## 11. Interview Q&A Bank

### Warm-Up (4 Questions)

#### Q1: What is a GC Root in Java? Give three concrete examples.
- **60-Second Spoken Answer**:
  "A GC Root is an anchor object that is considered fundamentally alive by the JVM runtime and serves as the starting point for tracing reachability across the heap. Any object that can be reached by traversing references from a GC Root is protected from garbage collection. Three concrete examples are: first, local variables and method parameters stored on active thread stacks; second, static fields of loaded classes residing in Metaspace; and third, native JNI global and local references holding pointers to Java objects."
- **Follow-Up**: Are objects held by daemon threads considered GC Roots?
  - *Answer*: Yes. As long as a daemon thread is alive, its local stack frame references act as GC Roots.

#### Q2: What is the Weak Generational Hypothesis?
- **60-Second Spoken Answer**:
  "The Weak Generational Hypothesis is an empirical observation in computer science that applies to nearly all object-oriented programs: the vast majority of created objects die very shortly after allocation (often over 95% die during their first garbage collection cycle). Furthermore, long-lived objects in older generations rarely create reference links pointing back to newly created objects in younger generations. This insight justified partitioning the Java heap into Young and Old generations, optimizing allocation and collection algorithms separately for each."
- **Follow-Up**: How does the JVM take advantage of this hypothesis during collections?
  - *Answer*: It uses a fast copying algorithm in the Young generation (collecting dead objects quickly) and uses compacting algorithms in the Old generation less frequently.

#### Q3: Why does Java use Tracing Garbage Collection instead of Reference Counting?
- **60-Second Spoken Answer**:
  "Java uses Tracing Garbage Collection because reference counting cannot solve the **Island of Isolation** (circular reference) problem. In reference counting, if Object A points to Object B, and Object B points to Object A, their reference counts will both be at least 1, even if the rest of the application completely drops all references to them. In a reference-counting system, they would leak forever. Tracing GC starts from GC Roots: if the circular cluster cannot be reached from any root, the entire group is reclaimed in a single pass."
- **Follow-Up**: What is the performance overhead of reference counting that Java avoids?
  - *Answer*: Reference counting requires updating a counter on every pointer assignment, causing massive memory bus synchronization contention in multi-threaded programs.

#### Q4: What is the difference between Minor GC, Major GC, and Full GC?
- **60-Second Spoken Answer**:
  "A **Minor GC** collects only the Young generation (Eden and Survivor spaces). It is fast and frequent because most young objects are dead. A **Major GC** specifically collects the Old generation. A **Full GC** cleans the entire heap—both Young and Old generations, as well as Metaspace and CodeCache. Full GCs usually compact memory and involve multi-threaded Stop-The-World pauses, making them the most expensive operations in the JVM."
- **Follow-Up**: What typically triggers a Full GC?
  - *Answer*: Old generation allocation failure (promotion failure), Metaspace reaching its capacity, or explicit `System.gc()` calls.

---

### Intermediate (6 Questions)

#### Q5: What is a Card Table, and what problem does it solve in generational garbage collection?
- **60-Second Spoken Answer**:
  "A Card Table solves the cross-generational reference problem. During a Minor GC, the collector must find all live objects in the Young generation. If an Old generation object points to a Young generation object, that Young object must not be collected. Without a Card Table, the JVM would have to scan the entire multi-gigabyte Old generation on every Minor GC, causing unacceptable pause times. The Card Table divides the Old generation into 512-byte blocks called cards. Whenever an application thread writes a reference pointing from an Old object to a Young object, a JIT **Write Barrier** marks that card as **dirty**. During Minor GC, the collector scans only the dirty cards, completing root scanning in milliseconds."
- **Deep Dive Answer**:
  The Card Table is implemented in native memory as a flat byte array where each byte corresponds to 512 bytes of heap space: `card_index = address >> 9`. A value of `0` indicates a dirty card, and a non-zero value indicates a clean card. After the Minor GC scans the dirty cards, it resets the bytes back to clean.
- **Follow-Up**: What is the difference between a Card Table and a Remembered Set (RSet) in G1 GC?
  - *Answer*: G1 uses a Card Table base, but organizes it into Remembered Sets per region: an RSet tracks which external regions contain references pointing into the local region ('who points to me').

#### Q6: Explain the difference between `SoftReference` and `WeakReference`. When would you choose one over the other?
- **60-Second Spoken Answer**:
  "A `WeakReference` is collected eagerly: as soon as its referent loses all strong references, the GC reclaims it in the very next collection cycle, regardless of how much free memory the JVM has. A `SoftReference` is collected lazily: the JVM will keep softly referenced objects alive through multiple GC cycles as long as memory is sufficient, reclaiming them only when heap memory is dangerously low before throwing an OutOfMemoryError. I choose `WeakReference` for metadata associations like `WeakHashMap` or thread-local tracking where objects should not be kept alive. I choose `SoftReference` for memory-sensitive in-memory caches."
- **Follow-Up**: Why are SoftReferences often discouraged for production caches?
  - *Answer*: Because they can lead to unpredictable latency: under memory pressure, the GC abruptly purges thousands of soft references simultaneously, causing cache stampedes.

#### Q7: What is the purpose of `PhantomReference` and why does its `get()` method always return `null`?
- **60-Second Spoken Answer**:
  "A `PhantomReference` is used to schedule post-mortem cleanup actions after an object has been physically finalized and reclaimed by the garbage collector. Unlike Soft and Weak references, `PhantomReference.get()` **always returns `null`**. This is by design: if `get()` returned the actual object, the developer could store the reference in a strong variable, **resurrecting** an object that the GC had already marked as dead! Phantom references are always paired with a `ReferenceQueue`. When the object is collected, the phantom reference is enqueued, notifying the application that it is safe to release native memory or file descriptors."
- **Follow-Up**: How does `java.lang.ref.Cleaner` use phantom references?
  - *Answer*: `Cleaner.Cleanable` implementations extend `PhantomReference` internally and execute their registered cleaning action when the phantom reference is dequeued.

#### Q8: Why was the `finalize()` method deprecated in Java 9 and marked for removal in Java 18?
- **60-Second Spoken Answer**:
  "`finalize()` was deprecated because it introduces severe architectural flaws: First, an object can resurrect itself inside `finalize()` by assigning `this` to a reachable field, corrupting the GC's state. Second, finalizers run on a single low-priority daemon thread with no ordering or timeliness guarantees; if a finalizer blocks, the queue builds up and causes an OutOfMemoryError. Third, objects with finalizers cannot be collected in one pass: they survive their initial collection, get placed on a finalization queue, run their finalizer, and only get collected in a subsequent GC cycle, severely hurting throughput."
- **Follow-Up**: How does `AutoCloseable` with try-with-resources compare with `Cleaner`?
  - *Answer*: `AutoCloseable` provides deterministic, immediate cleanup when a code block exits. `Cleaner` is merely a safety net for when a developer forgets to call `close()`.

#### Q9: What is a Safepoint, and how does the JVM bring all mutator threads to a halt?
- **60-Second Spoken Answer**:
  "A Safepoint is a designated point in program execution where the execution state of all threads is completely stable and known, allowing the JVM to safely inspect registers, walk thread stacks, and move objects. The JIT compiler inserts safepoint checks at method returns and loop backedges. When the JVM needs to stop the world, it modifies the memory permissions of a global safepoint polling page to make it inaccessible. As application threads attempt to read this polling page during their normal execution, the operating system raises a page fault (SIGSEGV) or signal. The JVM traps this signal and puts the thread to sleep until the GC phase finishes."
- **Follow-Up**: What is Thread-Local Handshakes (Java 10)?
  - *Answer*: JEP 312 allows the JVM to execute a callback on a single target thread at a safepoint without stopping all other threads in the JVM.

#### Q10: What is the difference between the Mark-Sweep and Mark-Copy algorithms?
- **60-Second Spoken Answer**:
  "Mark-Sweep marks live objects and sweeps away dead ones in place, leaving empty holes in memory. This causes memory fragmentation, requiring free-lists for subsequent allocations. Mark-Copy divides memory into two spaces: it traverses live objects, copies them contiguously to the second space, and wipes the first space clean in one operation. Mark-Copy produces zero fragmentation and allows fast bump-the-pointer allocations. However, Mark-Copy requires keeping a reserve memory buffer (like Survivor spaces), whereas Mark-Sweep operates within a single memory area."
- **Follow-Up**: Why is Mark-Copy ideal for the Young generation?
  - *Answer*: Because under the Weak Generational Hypothesis, 95%+ of young objects are dead. Mark-Copy only visits and moves the tiny fraction of surviving objects, making collection extremely fast.

---

### Senior / Staff / Architect (5 Questions)

#### Q11: Explain what "Time To Safepoint" (TTSP) is, how long counted loops cause latency spikes, and how to fix it.
- **60-Second Spoken Answer**:
  "Time To Safepoint (TTSP) is the elapsed time between when the JVM requests a global safepoint and when the last active application thread actually halts. While the JVM is waiting for that last thread, all other threads that already reached the safepoint are frozen. If a thread is running an uncounted or long counted loop (e.g. `for (int i=0; i < Integer.MAX_VALUE; i++)`), historically the C2 JIT compiler stripped out the safepoint poll to maximize loop execution speed. As a result, that thread refuses to pause until the entire loop finishes, causing multi-second application freezes that look like GC pauses in APM tools. We fix this by enabling `-XX:+UseCountedLoopSafepoints` or restructuring batch computations into smaller chunked iterations."
- **Deep Dive Answer**:
  In modern Java (Java 10+), Safepoint Mechanism was overhauled with Thread-Local Handshakes. Furthermore, Java 14+ improved loop strip mining by default, splitting counted loops into an outer loop with safepoints and an inner unrolled loop without safepoints to retain 99% of JIT speed while guaranteeing sub-millisecond TTSP.
- **Follow-Up**: How can you log safepoints in production?
  - *Answer*: Use `-Xlog:safepoint=debug:file=safepoint.log:time,uptime,pid:filecount=5,filesize=50M`.

#### Q12: Walk me through designing an In-Memory Cache using `WeakHashMap`. What are its failure modes?
- **60-Second Spoken Answer**:
  "A `WeakHashMap` uses `WeakReference` for its keys. When an entry's key is no longer strongly reachable anywhere in the application, the GC reclaims the key and enqueues the weak reference into an internal `ReferenceQueue`. On subsequent map operations (like `get()` or `put()`), the map polls this queue and removes the corresponding dead entry. The primary failure mode is **Value-to-Key Strong Reference Retention**: `WeakHashMap` wraps only the *key* in a weak reference; the *value* is held by a standard strong reference. If the value object holds a reference back to the key (directly or through an object graph), the key can never become weakly reachable, and the cache leaks memory indefinitely. Another failure mode is using literal Strings or Integer objects as keys: because they are cached in constant pools, they never become unreachable."
- **Follow-Up**: What is the correct alternative for production caching?
  - *Answer*: Use dedicated caching libraries like Caffeine, which use bounded size, W-TinyLFU eviction, and explicit time-to-live policies rather than relying on GC reference types.

#### Q13: How does the JVM handle Concurrent Marking and the "Floating Garbage" problem?
- **60-Second Spoken Answer**:
  "Concurrent marking allows the GC to trace live objects in the background while mutator application threads continue executing. Because mutator threads modify object graphs concurrently, two problems arise: First, an application thread might hide a live object behind an already-scanned object (**SATB / Write Barrier** solves this by recording overwritten references). Second, an object that was marked as live at the beginning of the GC cycle may lose all its references while marking is running. This newly dead object cannot be reclaimed in the current cycle because it was already marked; it is called **Floating Garbage**. Floating garbage is completely harmless: it is simply reclaimed during the next GC cycle. However, the sizing of the heap must include enough headroom to accommodate floating garbage without triggering an allocation stall."
- **Follow-Up**: What algorithm does G1 use to prevent missing live objects during concurrent mark?
  - *Answer*: Snapshot-At-The-Beginning (SATB), which captures any pointer being overwritten using a pre-write barrier.

#### Q14: Explain the difference between Young Generation Survivor swapping (`From` vs `To`). Why are two survivor spaces needed?
- **60-Second Spoken Answer**:
  "The Young generation is divided into Eden and two Survivor spaces: `From` (Survivor 0) and `To` (Survivor 1). During a Minor GC, surviving objects from Eden and the active `From` space are copied into the empty `To` space, compacting them contiguously. The `From` space and Eden are then completely cleared in a single operation. Finally, the roles of `From` and `To` are swapped: the space that just received objects becomes the active `From` space, and the empty space becomes the `To` space for the next cycle. Two spaces are strictly required because the Mark-Copy algorithm cannot copy objects in place within the same memory region without risk of overwriting unread data; it requires an entirely clean target destination to guarantee zero fragmentation."
- **Follow-Up**: When does an object graduate from Survivor to the Old generation?
  - *Answer*: When its tenuring age (incremented on each Survivor swap) exceeds `-XX:MaxTenuringThreshold`, or when the cumulative size of objects in Survivor exceeds the Target Survivor Ratio (premature promotion).

#### Q15: How does the HotSpot Garbage Collector prevent object resurrection during cleanup?
- **60-Second Spoken Answer**:
  "Under the legacy `finalize()` mechanism, object resurrection was possible because the JVM passed the live `this` pointer into the user's `finalize()` method. If the user assigned `this` to a static field, the object became strongly reachable again. The modern `java.lang.ref.Cleaner` API prevents resurrection by architectural design: the `CleaningAction` registered with the `Cleaner` is executed strictly through a **`PhantomReference`**. Because `PhantomReference.get()` unconditionally returns `null`, the cleaning action has zero access to the underlying object instance. The cleaning action only holds primitive handles (like a raw file descriptor integer or memory address) inside an isolated static class, making object resurrection mathematically impossible."
- **Follow-Up**: What happens if an exception is thrown inside a `Cleaner` runnable?
  - *Answer*: The exception is caught and ignored by the cleaner daemon thread, ensuring other registered cleanable actions continue to execute.

#### Q16: Explain the exact HotSpot SoftReference lifetime formula and how `-XX:SoftRefLRUPolicyMSPerMB` affects in-memory caching under memory pressure.
- **60-Second Spoken Answer**:
  "In HotSpot, softly referenced objects are not kept forever; they have a calculated time-to-live based on free memory:
  $$\text{Life Expectancy (ms)} = \text{Free Heap Space (MB)} \times \text{SoftRefLRUPolicyMSPerMB}$$
  The default value of `SoftRefLRUPolicyMSPerMB` is 1000 (meaning 1,000 ms, or 1 second, per free megabyte of heap).
  If an application has 2,048 MB of free heap, an unreferenced soft object will survive up to $\sim 2,048\text{ seconds}$ (~34 minutes) since its last access before being eligible for collection. However, if heap usage spikes and free memory shrinks to 10 MB, its lifetime plummets to 10 seconds. When free memory drops to 0 MB before an impending OOM, all SoftReferences are wiped out regardless of age. If your caching strategy experiences unexpected evictions during transient memory spikes, tuning `-XX:SoftRefLRUPolicyMSPerMB=2500` can keep cached objects alive longer, but increases risk of OOM."
- **Follow-Up**: How does the JVM know when a SoftReference was last accessed?
  - *Answer*: HotSpot maintains an internal timestamp counter inside the JVM runtime and updates a clock tick whenever a reference is accessed.

#### Q17: What is Dynamic Tenuring Age calculation in HotSpot's Young Generation, and how does `TargetSurvivorRatio` prevent Survivor Space overflow?
- **60-Second Spoken Answer**:
  "HotSpot does not blindly wait for objects to reach the configured `-XX:MaxTenuringThreshold` (default up to 15) before promoting them to the Old generation.
  Instead, during every Minor GC, HotSpot calculates the **Dynamic Tenuring Threshold**:
  1. It analyzes the Survivor space and calculates the cumulative memory consumed by objects of age 1, age 2, ..., age $N$.
  2. If the cumulative size of objects up to age $N$ exceeds the `-XX:TargetSurvivorRatio` (which defaults to **50%** of the Survivor space), the tenuring threshold is **dynamically reset to $N$**.
  3. Consequently, all objects with age $\ge N$ are immediately promoted to Tenured Old Gen during that collection, even if they have only survived 2 or 3 GC cycles.
  This mechanism prevents survivor spaces from overflowing into catastrophic full-heap copy stalls."
- **Follow-Up**: What happens if both Survivor spaces are 100% full during a Minor GC?
  - *Answer*: A **Premature Promotion Failure** occurs: surviving young objects cannot fit into the `To` survivor space and are immediately dumped directly into the Old generation, accelerating Old Gen fragmentation and triggering premature Major/Full GCs.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: The Island of Isolation

```java
public class IslandOfIsolationTest {
    static class Node {
        Node neighbor;
    }

    public static void main(String[] args) {
        Node a = new Node();
        Node b = new Node();

        a.neighbor = b;
        b.neighbor = a;

        a = null;
        b = null;

        System.gc();
        System.out.println("Execution completed successfully.");
    }
}
```

#### Are objects `a` and `b` garbage collected? Why or why not?
<details>
<summary><b>Solution</b></summary>

**Answer**: Yes, both objects are completely garbage collected.

**Explanation**:
Even though object `a` points to `b`, and object `b` points to `a` (a circular reference), after `a = null` and `b = null`, neither object can be reached from any GC Root (the thread stack holds no references to either). Because Java uses **Root Reachability Tracing** rather than reference counting, the entire disconnected circular "island" is recognized as unreachable and reclaimed.
</details>

---

### Exercise 2: The Leaky Cleaner

```java
public class LeakyResource implements AutoCloseable {
    private static final Cleaner CLEANER = Cleaner.create();
    private final byte[] nativeMemoryBuffer = new byte[1024 * 1024 * 10]; // 10 MB

    public LeakyResource() {
        CLEANER.register(this, () -> {
            System.out.println("Cleaning buffer of size: " + nativeMemoryBuffer.length);
        });
    }

    @Override
    public void close() {}
}
```

#### Why will the cleaner lambda NEVER execute, causing a memory leak?
<details>
<summary><b>Solution</b></summary>

**The Bug**: The lambda expression captures an implicit strong reference to `this`!

**Explanation**:
Notice the lambda: `() -> System.out.println("Cleaning buffer of size: " + nativeMemoryBuffer.length);`.
Referencing the instance field `nativeMemoryBuffer` inside the lambda causes the compiler to generate a lambda closure that captures a strong reference to the outer `LeakyResource` instance (`this`).
Because the `Cleaner` holds onto the registered `Runnable`, and the `Runnable` holds onto `this`, the `LeakyResource` instance **never becomes unreachable**! It will never be garbage collected, and the cleaning action will never run.

**The Fix**: Extract the state needed for cleanup into a `static` class or pass only primitive data (e.g., `int bufferLength`) to the cleaning action.
</details>

---

### Exercise 3: WeakHashMap Key Identity Trap

```java
import java.util.Map;
import java.util.WeakHashMap;

public class WeakHashMapTrap {
    public static void main(String[] args) {
        Map<Integer, String> cache = new WeakHashMap<>();

        Integer key1 = 100;                 // Cached in IntegerCache
        Integer key2 = new Integer(1000);   // New heap object

        cache.put(key1, "Cached-100");
        cache.put(key2, "Cached-1000");

        key1 = null;
        key2 = null;

        System.gc();

        System.out.println("Cache size: " + cache.size());
    }
}
```

#### What is the cache size printed after GC?
<details>
<summary><b>Solution</b></summary>

**Output**: `Cache size: 1`

**Explanation**:
1. `key2` was created with `new Integer(1000)`. When `key2 = null` was executed, the only reference to that object was the weak reference inside `WeakHashMap`. `System.gc()` collected it, purging entry 1000.
2. `key1 = 100` was assigned via autoboxing. Under Java language rules, integers from `-128` to `127` are cached in `Integer.IntegerCache`. The `IntegerCache` array holds a permanent **strong reference** to the `Integer(100)` object in Metaspace/Heap.
3. Therefore, `key1` is **never weakly reachable**! It will live in the `WeakHashMap` forever, resulting in a cache size of 1.
</details>

---

### Exercise 4: WeakHashMap Value-to-Key Retention Leak

```java
public class WeakHashMapValueLeakPuzzle {
    static class Key {
        String id;
        Key(String id) { this.id = id; }
    }

    static class Value {
        Key backReference;
        Value(Key backReference) { this.backReference = backReference; }
    }

    public static void main(String[] args) {
        Map<Key, Value> map = new WeakHashMap<>();
        Key k = new Key("SECRET_KEY");
        map.put(k, new Value(k));

        k = null; // Drop strong key reference
        System.gc();

        System.out.println("Map size: " + map.size());
    }
}
```

#### What is the map size printed after GC?
<details>
<summary><b>Solution</b></summary>

**Output**: `Map size: 1`

**Explanation**:
1. `WeakHashMap` wraps only the **keys** in `WeakReference`. The values inside the map's hash table entries are held by **standard strong references**!
2. Here, the `Value` instance holds a direct strong reference `backReference` back to the `Key` instance.
3. As long as the `Value` is in the map, a strong reference chain exists: `Map` $\to$ `Entry` $\to$ `Value` $\to$ `Key`.
4. Because the `Key` is strongly reachable through its own value, it is **never weakly reachable**! The GC cannot collect the key, and the entry will permanently leak in memory.
</details>

---

### Exercise 5: String Literal Protection against WeakReference GC

```java
public class WeakRefLiteralPuzzle {
    public static void main(String[] args) {
        WeakReference<String> ref1 = new WeakReference<>("hello_literal");
        WeakReference<String> ref2 = new WeakReference<>(new String("hello_heap"));

        System.gc();

        System.out.println("Ref 1: " + ref1.get());
        System.out.println("Ref 2: " + ref2.get());
    }
}
```

#### What is the exact output after `System.gc()`?
<details>
<summary><b>Solution</b></summary>

**Output**:
```text
Ref 1: hello_literal
Ref 2: null
```

**Explanation**:
1. `"hello_literal"` is a String literal. It is stored in the JVM **String Constant Pool**, which maintains a strong GC root reference to the string for the entire lifetime of the class loader. Even though `ref1` is a `WeakReference`, the string literal is strongly reachable via the String Constant Pool, so `ref1.get()` returns `"hello_literal"`.
2. `new String("hello_heap")` creates an explicit new object instance on the heap outside the pool. Once the temporary expression finishes, no strong references point to it. `System.gc()` collects it immediately, causing `ref2.get()` to return `null`.
</details>

---

## 13. Common Wrong Answers

1. **"Java uses reference counting to find dead objects."**
   - *Correction*: Java uses **Tracing Garbage Collection** based on Root Reachability. Reference counting cannot collect circular references (islands of isolation).
2. **"Calling `System.gc()` forces the JVM to run garbage collection."**
   - *Correction*: `System.gc()` is merely a hint to the JVM. The runtime can ignore it, and `-XX:+DisableExplicitGC` disables explicit GC invocations completely.
3. **"Soft references and Weak references behave identically."**
   - *Correction*: Weak references are reclaimed on the *very next* GC cycle. Soft references are retained through multiple GC cycles and cleared only when the JVM is about to run out of memory.
4. **"During a Minor GC, the JVM scans the entire Old generation to find references to young objects."**
   - *Correction*: The JVM uses **Card Tables** and JIT **Write Barriers** to track cross-generational references. It scans only dirty cards, which takes a few milliseconds.
5. **"`finalize()` is guaranteed to execute before an object is destroyed."**
   - *Correction*: The JVM specification provides zero guarantees that finalizers will run before application termination or in a timely fashion. This is why it was deprecated.

---

## 14. Revision Box

```text
================================================================================
                    GC ALGORITHMS & FUNDAMENTALS SUMMARY
================================================================================
1. ROOT REACHABILITY:
   - GC Roots: Thread Stacks + Static Fields + JNI Handles + System Anchors.
   - Objects unreachable from Roots are collected (Islands of Isolation die).
2. GENERATIONAL HYPOTHESIS:
   - Rule 1: Most objects die young (>95%).
   - Rule 2: Old objects rarely point to Young objects.
3. ALGORITHMS:
   - Young Gen: Mark-Copy (Eden -> Survivor To; Swap From/To). Fast, zero fragmentation.
   - Old Gen: Mark-Sweep-Compact (Slide live objects). Eliminates fragmentation.
4. CARD TABLES & WRITE BARRIERS:
   - 512-byte Old Gen cards. Mutator pointer updates trigger Write Barrier to mark
     card DIRTY. Minor GC scans only dirty cards!
5. SAFEPOINTS & TTSP:
   - Threads pause at safepoint polls (method return, loop backedge) for STW.
6. REFERENCE TYPES:
   - Strong: Never collected while reachable.
   - Soft: Cleared before OOM (Caches).
   - Weak: Cleared on next GC (WeakHashMap).
   - Phantom: Always null get(); used with ReferenceQueue for post-mortem cleanup.
   - Cleaner: Modern replacement for deprecated finalize().
================================================================================
```

### Rapid-Fire 10-Item Recall Checklist

1. **Root Reachability**: Java never uses reference counting; GC Roots (stack frames, statics, JNI handles) trace live objects, collecting isolated cyclic clusters cleanly.
2. **Generational Split**: > 95% of objects die young; Young Gen uses fast Mark-Copy; Tenured Old Gen uses Mark-Sweep-Compact.
3. **Survivor Ping-Pong**: Eden and `From` copy live survivors to `To`; their roles swap on every collection while survivor ages increment.
4. **Dynamic Tenuring**: If survivor objects of ages 1 to $N$ exceed `-XX:TargetSurvivorRatio` (50%), the tenuring threshold is automatically reduced to $N$.
5. **Card Table & Write Barrier**: Old-to-Young references are tracked by dirtying 512-byte card table entries via JIT write barriers, avoiding full Old Gen scans during Minor GC.
6. **TTSP Latency**: Time-To-Safepoint spikes occur when uncounted loops lack safepoint polling checks; Java 14+ mitigates this with loop strip mining.
7. **SoftReference Formula**: Lifetime is determined by $\text{Free Heap (MB)} \times \text{SoftRefLRUPolicyMSPerMB}$; shrinks to 0 as heap nears OOM.
8. **WeakReference Instant Purge**: Cleared on the very next GC cycle if no strong references exist; perfect for canonical metadata maps.
9. **WeakHashMap Trap**: Values are held by **strong references**; if a value references its key, the entry can never be garbage collected.
10. **Cleaner vs Finalize**: `Cleaner` executes via `PhantomReference` where `get()` returns `null`, mathematically preventing illegal object resurrection.

---

## 15. Sources

- **JVMS (Java Virtual Machine Specification)**:
  - [Chapter 2: The Structure of the Java Virtual Machine](https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-2.html)
- **OpenJDK JEPs**:
  - [JEP 421: Deprecate Finalization for Removal](https://openjdk.org/jeps/421) (Java 18).
  - [JEP 312: Thread-Local Handshakes](https://openjdk.org/jeps/312) (Java 10).
- **Official Documentation**:
  - HotSpot Virtual Machine Garbage Collection Tuning Guide (Oracle).
  - `java.lang.ref.Cleaner` API Specification.
