# 72: High-Density Cheat Sheets & 24-Hour Last-Minute Revision

## 1. Title and Metadata Block
- **Topic**: High-Density Architectural Cheat Sheets and 24-Hour Last-Minute Revision Checklist
- **Module**: `08-interview-drills`
- **Difficulty**: Senior / Staff / Architect
- **Estimated Study Time**: 60 minutes
- **Java Versions Covered**: `[Java 8]` through `[Java 25]`

---

## 2. Cheat Sheet 1: HotSpot 64-bit Object Layout & Memory Map

```
+-------------------------------------------------------------------------------+
|                        HotSpot 64-bit Object in Heap                          |
+-------------------------------------------------------------------------------+
| 1. Mark Word (8 bytes / 64 bits):                                             |
|    - Hashcode (31 bits)                                                       |
|    - GC Age (4 bits: max age 15)                                              |
|    - Biased Lock flag (1 bit, deprecated/disabled in modern Java)             |
|    - Lock state bits (2 bits: 01=unlocked, 00=lightweight, 10=heavyweight)    |
+-------------------------------------------------------------------------------+
| 2. Klass Word (4 bytes with +UseCompressedClassPointers, 8 bytes uncompressed)|
|    - Pointer to Metaspace instanceKlass metadata                              |
+-------------------------------------------------------------------------------+
| 3. Array Length (4 bytes, only present for array objects)                     |
+-------------------------------------------------------------------------------+
| 4. Instance Fields (Primitives & Compressed OOP references: 4 bytes each)     |
+-------------------------------------------------------------------------------+
| 5. Alignment Padding (0 to 7 bytes to round total object to multiple of 8)    |
+-------------------------------------------------------------------------------+
```

---

## 3. Cheat Sheet 2: Collections Time & Space Complexity

| Collection | Data Structure | `get()` / Search | `add()` / Insert | `remove()` | Null Keys/Values? | Thread Safe? |
|---|---|---|---|---|---|---|
| `ArrayList` | Dynamic Array | $O(1)$ | $O(1)$ amortized | $O(N)$ | Yes / Yes | No |
| `LinkedList` | Doubly Linked List | $O(N)$ | $O(1)$ at ends | $O(1)$ at node | Yes / Yes | No |
| `ArrayDeque` | Circular Ring Buffer | $O(1)$ at ends | $O(1)$ amortized | $O(1)$ at ends | No / No | No |
| `HashMap` | Bucket Array + RB Tree | $O(1)$ avg, $O(\log N)$ | $O(1)$ amortized | $O(1)$ avg | 1 Null / Many | No |
| `LinkedHashMap` | Hash Table + Linked List | $O(1)$ | $O(1)$ | $O(1)$ | 1 Null / Many | No |
| `TreeMap` | Red-Black Tree | $O(\log N)$ | $O(\log N)$ | $O(\log N)$ | No / Many | No |
| `ConcurrentHashMap` | Buckets + CAS + Mutex | $O(1)$ avg | $O(1)$ amortized | $O(1)$ avg | No / No | **Yes** |
| `PriorityQueue` | Binary Min-Heap | $O(1)$ peek | $O(\log N)$ | $O(\log N)$ | No / No | No |
| `CopyOnWriteArrayList` | Replaced Array Clone | $O(1)$ | $O(N)$ copy | $O(N)$ copy | Yes / Yes | **Yes** |

---

## 4. Cheat Sheet 3: Java Concurrency & JMM Rules

```
+-------------------------------------------------------------------------------+
|                           Java Memory Model (JMM)                             |
+-------------------------------------------------------------------------------+
| Volatile Write:                                                               |
|   [StoreStore Barrier] -> Volatile Write -> [StoreLoad Barrier]               |
|   Guarantees all prior writes are visible to other threads before this write.  |
+-------------------------------------------------------------------------------+
| Volatile Read:                                                                |
|   Volatile Read -> [LoadLoad Barrier] & [LoadStore Barrier]                   |
|   Guarantees subsequent reads/writes cannot be reordered before this read.    |
+-------------------------------------------------------------------------------+
| Happens-Before Invariants:                                                    |
| 1. Program Order: Each action in a single thread happens-before later actions.|
| 2. Monitor Lock: Unlock on a monitor happens-before subsequent lock on same.  |
| 3. Volatile Variable: Write to volatile happens-before subsequent read.       |
| 4. Thread Start: thread.start() happens-before any action in started thread.  |
| 5. Thread Termination: Actions in thread happen-before thread.join() returns. |
| 6. Transitivity: If A happens-before B, and B happens-before C, then A -> C.  |
+-------------------------------------------------------------------------------+
```

---

## 5. Cheat Sheet 4: Modern Java Version Ledger (Java 8 to 25)

- **Java 8 (LTS)**: Lambdas, Streams, Functional Interfaces, `java.time`, Metaspace (PermGen removed), HashMap treeification.
- **Java 9**: Modules (JPMS), Factory collections (`List.of`), Private interface methods, ProcessHandle.
- **Java 10**: Local-Variable Type Inference (`var`), G1 full parallel GC.
- **Java 11 (LTS)**: HTTP Client (HTTP/2), Epsilon no-op GC, Flight Recorder open-sourced, String methods (`isBlank`, `lines`).
- **Java 14**: Switch Expressions final, NPE helpful messages.
- **Java 15**: Text Blocks (`"""`).
- **Java 16**: Records (`record`), Pattern Matching for `instanceof`, JPackage.
- **Java 17 (LTS)**: Sealed Classes (`sealed`, `permits`), Foreign Function & Memory (Incubator), macOS/AArch64 native.
- **Java 21 (LTS)**: Virtual Threads (Project Loom), Sequenced Collections, Record Patterns, Pattern Matching for switch, Generational ZGC.
- **Java 22/23**: Foreign Function & Memory final, Class-File API preview, Stream Gatherers preview.
- **Java 25 (LTS)**: Flexible Constructor Bodies (statements before `super`), Scoped Values, Structured Concurrency finalized, Primitive types in patterns.

---

## 6. Cheat Sheet 5: Garbage Collector Selection & Tuning Matrix

| GC Algorithm | CLI Flag | Target Metric | STW Pause Duration | Heap Sizing Sweet Spot | Concurrency Level | Memory Barrier Mechanism | CPU Overhead |
|:---|:---|:---|:---|:---|:---|:---|:---|
| **Serial GC** | `-XX:+UseSerialGC` | Minimal memory footprint | High (Hundreds of ms to secs) | Tiny heaps (< 100 MB) | Single-threaded; Stop-The-World | None | Zero background CPU |
| **Parallel GC** | `-XX:+UseParallelGC` | Maximum Throughput | High (Proportional to live data) | Medium-large (1 GB – 32 GB) | Multi-threaded STW Young & Old | Simple write barriers | High during STW; zero background CPU |
| **G1 GC** (Default) | `-XX:+UseG1GC` | Balanced Latency / Throughput | Configurable (`-XX:MaxGCPauseMillis=200`) | 4 GB – 64 GB | Concurrent marking; Parallel copy STW | Pre-write barrier (SATB) + Post-write Card Table | Moderate (10–15% CPU background) |
| **Shenandoah GC** | `-XX:+UseShenandoahGC` | Ultra-low latency | Sub-millisecond to < 10 ms | 4 GB – 100+ GB | Concurrent evacuation, marking, update-refs | Load-Reference Barrier (LRB) / Brooks pointers | Moderate-High (15–20% CPU) |
| **ZGC** (Generational)| `-XX:+UseZGC -XX:+ZGenerational` | Ultra-low latency | **< 1 millisecond** (sub-ms guaranteed) | 8 GB – 16 TB | Concurrent marking, relocation, references | Colored Pointers (4 metadata bits) + Load Barriers | Moderate (Generational mode optimizes CPU) |
| **Epsilon GC** | `-XX:+UnlockExperimentalVMOptions -XX:+UseEpsilonGC` | Zero GC (No-op) | **Zero (Never pauses)** | Strictly bounded by heap ceiling | None (Throws OOM when heap exhausted) | None | Zero GC CPU overhead |

---

## 7. Cheat Sheet 6: Concurrency Utilities & Synchronizers Decision Matrix

### 1. Synchronizer Selection Matrix

| Synchronizer | Reset / Reusable? | Dynamic Parties? | Waiters Blocked Until... | Production Use Case |
|:---|:---|:---|:---|:---|
| **`CountDownLatch`** | No (One-shot) | No (Fixed at construction) | Counter decrements to zero (`countDown()`) | Service startup dependency waiting, multi-threaded test coordination. |
| **`CyclicBarrier`** | Yes (Auto-resets) | No (Fixed parties) | All $N$ threads reach the barrier (`await()`) | Parallel iterative matrix computation, batch stage synchronization. |
| **`Phaser`** | Yes (Multi-phase) | Yes (`register()`, `arriveAndDeregister()`) | All registered parties arrive at current phase | Complex multi-stage pipeline workflows with dynamic worker joins/leaves. |
| **`Semaphore`** | N/A (Permit pool) | N/A (Dynamic permits via `release()`) | Permits become available (`acquire()`) | Bounded resource pools (connection pools, hardware access rate limits). |
| **`Exchanger`** | Yes | No (Strictly 2 threads) | Both threads rendezvous to swap objects | Producer-consumer double-buffering (swapping full/empty buffers). |

### 2. Lock & Striped Primitives Selection Matrix

| Lock / Atomic Mechanism | Reentrant? | Read/Write Split? | Optimistic Mode? | Contention Scaling | Recommended Production Use Case |
|:---|:---|:---|:---|:---|:---|
| **`synchronized`** | Yes | No | Biased $\to$ Thin $\to$ Fat | Low overhead when uncontended; blocks in OS mutex when contended. | Default mutual exclusion; zero boilerplate; safe with virtual threads in JDK 24. |
| **`ReentrantLock`** | Yes | No | No | Queues on AQS; supports `tryLock(timeout)` and fairness. | When timeouts, interruptibility, fairness, or multiple conditions are required. |
| **`ReentrantReadWriteLock`**| Yes | Yes (Shared Read, Exclusive Write) | No | Readers block writers; write lock acquisition causes reader stall. | Medium read-heavy workloads (70-90% reads). Suffers starvation under heavy load. |
| **`StampedLock`** | **No** | Yes | **Yes** (`validate(stamp)`) | Extreme throughput; optimistic reads execute without atomic barrier. | Extreme read-heavy workloads (95%+ reads). Not reentrant! Do not use with recursion. |
| **`AtomicLong`** | N/A | N/A | N/A | CAS retry storm under high concurrency. | Low-contention counters, single-variable state flags. |
| **`LongAdder`** | N/A | N/A | N/A | **Linear** scaling with CPU cores via striped `@Contended` cells. | High-frequency telemetry, metrics, rate limiter counters under heavy concurrency. |

---

## 8. Cheat Sheet 7: Production JVM Flags Master Reference

```bash
# =================================================================
# 1. HEAP SIZING & COMPRESSED OOPS
# =================================================================
-Xms4g -Xmx4g                                # Pin heap to avoid runtime resizing pauses
-XX:+UseCompressedOops                       # 32-bit pointer density on heaps < 32GB
-XX:+AlwaysPreTouch                          # Pre-fault heap memory pages on startup

# =================================================================
# 2. OUT-OF-MEMORY EVIDENCE CAPTURE (MANDATORY IN PRODUCTION)
# =================================================================
-XX:+HeapDumpOnOutOfMemoryError               # Automatically dump heap on OOM
-XX:HeapDumpPath=/var/log/jvm/heap_dump.hprof # Absolute path for heap dump
-XX:+ExitOnOutOfMemoryError                  # Terminate JVM immediately on OOM to fail fast

# =================================================================
# 3. UNIFIED GC LOGGING (JAVA 9+)
# =================================================================
-Xlog:gc*,gc+phases=debug:file=/var/log/jvm/gc.log:time,uptime,pid:filecount=5,filesize=100M

# =================================================================
# 4. OFF-HEAP & NATIVE MEMORY DIAGNOSTICS
# =================================================================
-XX:NativeMemoryTracking=detail              # Enables native memory baseline & diffing
-XX:MaxDirectMemorySize=2g                   # Hard ceiling on DirectByteBuffer allocations

# =================================================================
# 5. VIRTUAL THREAD CARRIER PINNING (JAVA 21+)
# =================================================================
-Djdk.tracePinnedThreads=full                # Emits full stack trace when carrier thread pins
```

---

## 9. Architectural Blueprints & Decision Trees

### 1. Master HotSpot Garbage Collector Selection Decision Tree

```mermaid
flowchart TD
    Start["Select JVM Garbage Collector"] --> QFootprint{"Microservice / CLI with < 100MB RAM?"}
    
    QFootprint -- Yes --> Serial["Serial GC (-XX:+UseSerialGC)<br>Minimal memory footprint; single-threaded"]
    QFootprint -- No --> QEpsilon{"Profiling / Benchmarking (Zero GC overhead)?"}
    
    QEpsilon -- Yes --> Epsilon["Epsilon GC (-XX:+UseEpsilonGC)<br>Zero GC pauses; throws OOM on exhaustion"]
    QEpsilon -- No --> QGoal{"Primary Application SLA Goal?"}

    QGoal -- "Maximum Throughput (Batch, ML, Analytics)" --> Parallel["Parallel GC (-XX:+UseParallelGC)<br>Maximizes CPU compute; pauses acceptable"]
    QGoal -- "Ultra-Low Latency (Financial, Gaming, SLAs < 10ms)" --> QJDK21{"Java 21+ Available?"}
    
    QJDK21 -- Yes --> GenZGC["Generational ZGC (-XX:+UseZGC -XX:+ZGenerational)<br>Sub-millisecond guaranteed pauses on up to 16TB heaps"]
    QJDK21 -- No --> Shenandoah["Shenandoah GC (-XX:+UseShenandoahGC)<br>Concurrent evacuation on Java 11/17"]

    QGoal -- "Balanced Web Application (Default, P99 < 200ms)" --> G1["G1 GC (-XX:+UseG1GC)<br>Default for general purpose enterprise services"]
```

### 2. Concurrency & Executor Selection Decision Tree

```mermaid
flowchart TD
    Start["Need Concurrent Execution Engine?"] --> QType{"What kind of workload?"}

    QType -- "I/O Bound (DB, HTTP, RPC, Disk)" --> QJDK21{"Using Java 21+?"}
    QJDK21 -- Yes --> VTExec["Executors.newVirtualThreadPerTaskExecutor()<br>Millions of lightweight threads; synchronous code"]
    QJDK21 -- No --> BoundedPool["ThreadPoolExecutor with Bounded Queue<br>Size: N_cpu * (1 + Wait/Compute) with CallerRunsPolicy"]

    QType -- "CPU Bound (Crypto, Sorting, Math)" --> QDivide{"Recursive Divide-and-Conquer?"}
    QDivide -- Yes --> FJPool["ForkJoinPool.commonPool()<br>Work-stealing deque per thread"]
    QDivide -- No --> FixedCPU["Executors.newFixedThreadPool(N_cpu)<br>Avoids CPU context-switching thrashing"]
```

---

## 10. The 24-Hour Last-Minute Master Revision (Top 50 Gotchas & Mechanics)

Review these 50 essential points the night before your interview:

1. **`equals()` & `hashCode()`**: If `a.equals(b)` is true, `a.hashCode() == b.hashCode()` must be true. Distinct hashcodes guarantee unequal objects.
2. **`IntegerCache`**: Covers `-128` to `127`. `Integer a = 127, b = 127; (a == b)` is `true`; `128 == 128` is `false`.
3. **`String` Immutability**: Backed by `byte[]` with `LATIN1`/`UTF16` coder flag. String concatenation in loops creates garbage; use `StringBuilder`.
4. **`HashMap` Capacity**: Always a power of two so `hash & (capacity - 1)` replaces expensive modulo. Treeifies at bucket length 8, untreeifies at 6.
5. **`ConcurrentHashMap`**: Uses CAS on empty bins and synchronizes on the first node of the bin for updates. Forbids `null` keys and values.
6. **`ArrayDeque`**: Circular array with zero node allocation; vastly outperforms `LinkedList` and `Stack`.
7. **JIT Compilation**: Interpreter -> C1 (client) -> C2 (server). Escape analysis enables Scalar Replacement and Lock Elision.
8. **Generational Hypothesis**: Over 90% of objects die young. TLAB enables lock-free Young Gen allocation.
9. **G1GC vs ZGC**: G1 partitions heap into 1-32MB regions with target pause (`-XX:MaxGCPauseMillis`). ZGC uses colored pointers and load barriers for <1ms pauses.
10. **`volatile`**: Guarantees visibility and ordering via hardware memory barriers; does NOT guarantee atomicity for compound operations like `count++`.
11. **Double-Checked Locking**: Strictly requires `volatile` on the instance reference to prevent instruction reordering.
12. **`ReentrantLock`**: Supports `tryLock(timeout)`, fair queues, and multiple `Condition` queues. Always unlock in a `finally` block!
13. **`LongAdder`**: Striped counters with `@Contended` padding outperform `AtomicLong` under high thread contention by eliminating cache-line bouncing.
14. **Thread States**: `NEW`, `RUNNABLE`, `BLOCKED` (waiting for monitor), `WAITING` (`wait()`, `park()`), `TIMED_WAITING`, `TERMINATED`.
15. **Virtual Threads**: User-mode lightweight threads ($M:N$). Blocked I/O unmounts from carrier threads. Avoid `synchronized` (carrier pinning); use `ReentrantLock`.
16. **Streams Execution**: Lazy and push-based. Elements move vertically through intermediate stages; executes only on terminal operations. Single-use only!
17. **`Optional`**: Designed strictly as a method return type. `orElse()` evaluates eagerly; `orElseGet()` evaluates lazily via Supplier.
18. **Defensive Copying**: Make defensive copies of mutable objects in constructors BEFORE validating invariants.
19. **Effective Java Item 18**: Favor composition over inheritance to prevent brittle base classes and double-counting bugs (`InstrumentedHashSet`).
20. **Liskov Substitution**: Preconditions cannot be strengthened; postconditions cannot be weakened; invariants must be preserved.
21. **Zero-Copy I/O**: `FileChannel.transferTo()` uses OS kernel `sendfile` to transfer bytes directly from disk cache to socket buffer via DMA.
22. **100% CPU Triage**: `top -H -p <PID>` -> `printf '%x\n' <TID>` -> `jcmd <PID> Thread.print | grep nid=0x<hex>`.
23. **0% CPU Freeze**: Check thread dumps for deadlocks or HikariCP connection pool starvation.
24. **Overload Resolution**: Widening primitive beats Autoboxing; Autoboxing beats Varargs.
25. **`finally` Trap**: Never place a `return` statement in a `finally` block; it silently swallows and discards all exceptions thrown in `try`.
26. **PECS Mnemonic**: Producer Extends (read-only from generic source), Consumer Super (write-only into generic sink). `List<? super Integer>` accepts Integer and its supertypes.
27. **Bridge Methods**: Synthetic methods generated by `javac` to preserve polymorphism when parameterized subclasses override generic erased superclass methods.
28. **Checked vs Unchecked**: Checked exceptions represent recoverable business conditions; unchecked exceptions (`RuntimeException`) represent programming defects or unrecoverable faults.
29. **Try-With-Resources**: Auto-closes in reverse order of declaration; cleanup exceptions are attached as suppressed exceptions (`Throwable.getSuppressed()`).
30. **ClassLoader Hierarchy**: Bootstrap ClassLoader (native C++) $\to$ Platform ClassLoader $\to$ Application (System) ClassLoader via Parent Delegation.
31. **Card Marking**: HotSpot uses a card table array where dirty card bytes track Old-to-Young references, avoiding scanning the entire Old Generation during Minor GC.
32. **Compressed OOPs 32GB Ceiling**: Beyond 32GB heap size, Compressed OOPs disable automatically, expanding object pointers to 64 bits and degrading CPU cache line density.
33. **Biased Locking Deprecation**: Disabled in Java 15+ because revocation required expensive global safepoints that degraded throughput on modern multicore CPUs.
34. **Humongous Allocations in G1**: Objects > 50% G1 region size go straight to Old Gen; avoid by right-sizing `-XX:G1HeapRegionSize`.
35. **`StampedLock` Non-Reentrancy**: `StampedLock` is NOT reentrant. Calling acquire while already holding the lock on the same thread results in self-deadlock.
36. **`ThreadLocal` Pool Leaks**: In thread pools, un-evicted `ThreadLocal` values stay pinned to living worker threads; always call `.remove()` in a `finally` block.
37. **`CompletableFuture` Exception Wrapping**: Async exceptions are wrapped in `CompletionException`; handle with `.exceptionally()` or `.handle()`.
38. **Zero-Allocation Logging**: SLF4J parameterized logging (`log.info("{}", arg)`) avoids String concatenation garbage when the log level is disabled.
39. **JMH Benchmark Hygiene**: Always pass benchmark return values into a JMH `Blackhole` or return them to prevent C2 dead-code elimination.
40. **Amdahl's Law**: Parallelization speedup is strictly bounded by sequential execution: $\text{Speedup} = \frac{1}{(1-P) + P/N}$.
41. **Monotonic Clocks**: Always use `System.nanoTime()` for duration and rate calculations; `currentTimeMillis()` is subject to NTP clock jumps.
42. **Off-Heap RSS Leaks**: If Linux RSS grows while JVM heap is flat, use `-XX:NativeMemoryTracking=detail` and set `MALLOC_ARENA_MAX=2`.
43. **HikariCP Leak Detection**: Configure `leakDetectionThreshold = 2000` to catch connections held longer than 2 seconds with an automatic stack trace dump.
44. **No HTTP in Transactions**: Never make network HTTP or gRPC calls while holding a database transaction or connection.
45. **`CallerRunsPolicy`**: Applies natural backpressure to saturated thread pools by forcing the caller/submitting thread to execute the task.
46. **Strangler Fig Pattern**: Incrementally migrate monolithic legacy endpoints behind an API gateway/canary rather than executing risky big-bang rewrites.
47. **Blameless Post-Mortems**: Every production outage is a failure of systemic guardrails, testing harnesses, and CI gates, never individual malice or incompetence.
48. **Double-Checked Locking Invariant**: Requires `volatile` instance variable to enforce a store-store barrier before publishing the reference.
49. **`PhantomReference` Usage**: Ideal for off-heap native resource cleanup without risks of object resurrection or GC finalizer stalls.
50. **Extreme Ownership**: Take transparent accountability for system incidents, verify with empirical telemetry before proposing changes, and automate guardrails permanently.

---

## 11. Revision Box

### Core Last-Minute Delivery Rules
- Speak in natural, direct sentences: lead with the core mechanism, then explain the why.
- Always distinguish between CPU-bound (infinite loops, GC thrashing) and I/O-bound / lock-bound (0% CPU, connection pool exhaustion) failure modes.
- Highlight memory implications: object headers, TLAB, TTI/TTL eviction, and carrier thread unmounting.
- When answering system design questions, address concurrency, memory bounds, and monotonicity up front.

### 10-Item Rapid Recall Checklist
1. **Object Header Anatomy**: 64-bit Mark Word (hash, age, lock bits) + 32-bit Klass Word + array length (if array) + padding to 8-byte boundary.
2. **Generational Sweet Spot**: Over 90% of objects die young; TLAB bump-the-pointer enables lock-free allocation in Young Gen.
3. **PECS Invariant**: Producer Extends (read-only), Consumer Super (write-only).
4. **HashMap Resizing Math**: Capacity is always power of 2 so `hash & (n - 1)` performs fast bitwise masking instead of modulo.
5. **Happens-Before Edge**: Volatile write flushes CPU store buffers; volatile read invalidates L1/L2 caches; pairs establish memory ordering.
6. **Virtual Thread Pinning**: Never block on I/O inside `synchronized` in Java 21; use `ReentrantLock` to unmount from carrier thread cleanly.
7. **Zero-Copy Pipeline**: `FileChannel.transferTo()` avoids userspace buffer copies using kernel `sendfile` and DMA hardware.
8. **JMH Blackhole**: Prevents C2 JIT dead code elimination by consuming benchmark return values into volatile state.
9. **Linux 100% CPU Triage**: `top -H -p <PID>` -> `printf '%x'` -> `jcmd <PID> Thread.print | grep nid=0x<hex>`.
10. **Blameless Engineering**: Production outages are opportunities to fix systemic holes in automated testing and deployment gates.

---

## 12. Sources
- OpenJDK HotSpot Source Code and JLS (Java Language Specification).
- Joshua Bloch: *Effective Java* (3rd Edition).
- Brian Goetz: *Java Concurrency in Practice*.
- Scott Oaks: *Java Performance: In-Depth Advice for Tuning and Optimizing*.
- Brendan Gregg: *Systems Performance: Enterprise and the Cloud* (2nd Edition).

