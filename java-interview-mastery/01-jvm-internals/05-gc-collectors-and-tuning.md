# 05. Garbage Collectors and JVM Performance Tuning

---

## 1. Metadata Block

- **Topic**: Production Garbage Collectors (Serial, Parallel, G1, ZGC, Shenandoah, Epsilon), GC Log Parsing, Tuning Flags, and Container Ergonomics
- **Module**: 01 — JVM Internals
- **Difficulty**: Advanced to Expert
- **Estimated Study Time**: 55 minutes
- **Java Versions Covered**: [Java 8], [Java 9], [Java 11], [Java 17], [Java 21], [Java 25]

---

## 2. Why Interviewers Ask This

A candidate who says "we tuned our application by increasing `-Xmx`" is marked as junior. An 8+ year senior engineer or architect knows that blindly increasing heap size can make latency worse by causing multi-second Stop-The-World pauses.

Interviewers ask this topic to test:
- Can you choose the right collector based on SLA requirements (Throughput vs P99.9 Latency vs Memory Footprint)?
- How G1 GC regions, Mixed Collections, and Initiating Heap Occupancy Percent (IHOP) work under the hood.
- How ZGC and Generational ZGC achieve sub-millisecond pause times on terabyte-sized heaps.
- Can you read a real unified GC log line (`-Xlog:gc*`) and identify an allocation stall, evacuation failure, or promotion failure?
- How to configure JVM memory flags inside Kubernetes containers so the pod is not terminated by the OS OOM killer.

---

## 3. Prerequisites and Links

- **Prerequisites**:
  - [03-jvm-memory-areas-and-object-layout.md](03-jvm-memory-areas-and-object-layout.md) — Heap structure, TLABs, and object headers.
  - [04-garbage-collection-algorithms-and-fundamentals.md](04-garbage-collection-algorithms-and-fundamentals.md) — Generational reachability, Card Tables, and Safepoints.
- **Related Guides**:
  - [07-jvm-tools-monitoring-and-troubleshooting.md](07-jvm-tools-monitoring-and-troubleshooting.md) — Profiling live JVMs using `jstat` and JFR.
  - [08-performance-tuning-playbook.md](08-performance-tuning-playbook.md) — Step-by-step diagnostic and optimization playbook.

---

## 4. Key Terms in Simple Words

- **Throughput**: The percentage of total time the JVM spends executing your business code versus running garbage collection.
- **Latency (Pause Time)**: The duration that application threads are frozen during a Stop-The-World (STW) pause.
- **Footprint**: The total amount of physical RAM consumed by the JVM process.
- **Region**: A fixed-size contiguous block of heap memory (1 MB to 32 MB) used by modern collectors like G1 and ZGC instead of monolithic generation zones.
- **Evacuation**: The process of copying live objects from one memory region to a new, empty region to eliminate fragmentation.
- **IHOP (Initiating Heap Occupancy Percent)**: The heap usage threshold that triggers G1 to start concurrent marking before the Old generation fills up.
- **Colored Pointers**: A technique where ZGC stores reference metadata inside unused bits of a 64-bit memory pointer.
- **Load Barrier**: A JIT-injected check executed when an application thread reads an object reference to ensure the pointer is valid.
- **Epsilon GC**: A "no-op" garbage collector that allocates memory but never reclaims it.

### Quick Terms Glossary

| Term | Simple Meaning |
|:---|:---|
| **Parallel GC** | High-throughput collector maximizing CPU compute time over pause times (great for batch jobs). |
| **G1 GC** | Default collector since Java 9; balances latency and throughput with regional heap partitioning. |
| **Region** | Equal-sized blocks (1 MB to 32 MB) into which G1 and ZGC split the heap. |
| **Humongous Object** | Any object larger than 50% of a G1 region, allocated directly in contiguous Old Gen regions. |
| **Collection Set (CSet)** | The chosen subset of memory regions evacuated during a G1 pause. |
| **IHOP** | The heap fullness trigger percentage (`-XX:InitiatingHeapOccupancyPercent`) launching G1 concurrent marking. |
| **Evacuation Failure** | When G1 runs out of free regions during a collection pause, forcing an expensive Full GC. |
| **ZGC** | Ultra-low latency concurrent collector with guaranteed sub-millisecond pauses on up to 16 TB heaps. |
| **Colored Pointers** | Embedding GC metadata bits (`Marked`, `Remapped`) directly inside 64-bit memory addresses. |
| **Load Barrier** | A tiny check run on object reference dereference that self-heals stale pointers concurrently. |
| **Allocation Stall** | A ZGC emergency where application threads allocate faster than the concurrent GC can reclaim. |

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy

Think of cleaning up trash in a large city:
1. **The Solo Janitor (Serial GC)**: One worker walks down every street with a broom. Everything stops until they finish. Good for a tiny studio apartment, terrible for a city.
2. **The Street Sweeper Fleet (Parallel GC)**: A massive convoy of automated sweeper trucks arrives. They clean the entire city in parallel. The city shuts down traffic completely while they work, but they clean at maximum speed.
3. **The Neighborhood Squads (G1 GC)**: The city is split into 2,000 neighborhood blocks (**Regions**). Every day, crews target only the dirtiest blocks with the most trash (**Garbage-First**), keeping traffic stops to a strict 200 ms budget.
4. **The Ghost Sweepers (ZGC / Shenandoah)**: Sweepers run invisibly alongside active moving cars, picking up litter without ever closing the roads. Pauses drop to less than 1 millisecond.
5. **No Cleaning at All (Epsilon GC)**: Trash piles up until the city fills up and shuts down. Used for crash tests to measure pure driving speed without street cleaners.

```
+-----------------------------------------------------------------------------------+
|                           THE 6 PRODUCTION GC COLLECTORS                          |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  1. SERIAL GC      : Single-threaded STW. Small heaps (< 100 MB), embedded chips. |
|  2. PARALLEL GC    : Multi-threaded STW. Maximum throughput, batch computation.   |
|  3. G1 GC          : Region-based. Default since Java 9. Balance of pause & speed.|
|  4. ZGC            : Colored pointers, concurrent. Sub-millisecond pause (Java 15)|
|  5. GENERATIONAL ZGC: Young/Old separation with ZGC (<1ms pause) (Java 21 LTS).   |
|  6. SHENANDOAH GC  : Concurrent compaction using load-reference barriers.        |
|  7. EPSILON GC     : No-op. Zero reclamation. Benchmarking & ephemeral tasks.     |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

---

### The Plain-Language Idea

No single garbage collector is "best" for every system. Garbage collection is governed by an engineering triangle: **Throughput vs Latency vs Memory Footprint**. You cannot maximize all three simultaneously.
- If you want **maximum throughput** (e.g. offline batch processing or data crunching), choose **Parallel GC**. It pauses longer, but uses fewer CPU cycles for background bookkeeping.
- If you want **predictable response times** (e.g. general web microservices), choose **G1 GC**. It lets you specify a target pause time (e.g. `-XX:MaxGCPauseMillis=200`).
- If you want **ultra-low latency** (e.g. financial trading, gaming, or microservices with strict P99 SLAs under 5 ms), choose **Generational ZGC**. It trades slightly higher memory footprint and CPU overhead for sub-millisecond pauses.

---

### The Precise Definition

The HotSpot JVM provides several distinct garbage collection engines:
1. **Parallel GC** (`-XX:+UseParallelGC`): Generational throughput collector. Parallel Young generation copying (Parallel Scavenge) + Parallel Old generation compacting (Parallel Old).
2. **G1 GC** (`-XX:+UseG1GC`): Default server collector since Java 9. Heap is partitioned into equal-sized **Regions** ($1\text{ MB}$ to $32\text{ MB}$, power of 2). G1 prioritizes collecting regions with the highest garbage ratio to meet a soft pause target (`-XX:MaxGCPauseMillis`).
3. **ZGC** (`-XX:+UseZGC`): Scalable, low-latency concurrent collector. Performs all marking, evacuation, and reference processing concurrently with mutator threads using **Colored Pointers** and **Load Barriers**. Pauses are independent of heap size ($< 1\text{ ms}$).
4. **Generational ZGC** (`-XX:+UseZGC -XX:+ZGenerational` in Java 21): Extends ZGC with generational separation, dramatically improving throughput and allocation headroom.

---

### Under-The-Hood Internals

#### 1. G1 GC Architecture: Regions and Collection Sets
Instead of dividing memory into monolithic contiguous areas, G1 breaks the entire heap into approximately 2,048 logical regions:
- **Region Sizing Formula**: HotSpot calculates region size dynamically on startup:
  $$\text{Region Size} = \frac{\text{Heap Size}}{2048}$$
  The result is clamped between $1\text{ MB}$ and $32\text{ MB}$ and rounded down to the nearest power of 2 ($1, 2, 4, 8, 16, 32\text{ MB}$).
  - *Example 1*: A $4\text{ GB}$ heap $\to 4096 / 2048 = 2\text{ MB}$ regions ($2,048$ regions).
  - *Example 2*: A $16\text{ GB}$ heap $\to 16384 / 2048 = 8\text{ MB}$ regions ($2,048$ regions).
  - You can manually override this with `-XX:G1HeapRegionSize=<size>[m]`.
- **Eden Regions**: Fresh allocations.
- **Survivor Regions**: Retained young objects that survived one or more Minor GCs.
- **Old Regions**: Long-lived tenured objects.
- **Humongous Regions**: Any single object that exceeds **$50\%$ of a standard region size** (e.g. an array $> 1\text{ MB}$ on a 2 MB region heap).
  - *The Humongous Hazard*: Humongous objects bypass TLAB and Eden entirely and must be allocated in contiguous Old Gen regions. If the heap is fragmented, G1 may fail to find contiguous regions, triggering an immediate Full GC.
- **Collection Set (CSet)**: The set of regions chosen for evacuation during a GC cycle. In a **Young GC**, CSet contains only Eden and Survivor regions. In a **Mixed GC**, CSet contains all Young regions plus a selected subset of the most fragmented Old regions.

```
+-----+-----+-----+-----+-----+-----+-----+-----+
|  E  |  O  |  E  |  S  |  H  |  H  | Free|  O  |   E = Eden
+-----+-----+-----+-----+-----+-----+-----+-----+   S = Survivor
|  O  | Free|  E  |  O  | Free|  S  |  E  | Free|   O = Old
+-----+-----+-----+-----+-----+-----+-----+-----+   H = Humongous
| Free|  E  | Free|  O  |  E  |  O  | Free|  E  |
+-----+-----+-----+-----+-----+-----+-----+-----+
```

#### 2. G1 GC Cycle and IHOP Tuning
G1 transitions through distinct operational phases:
1. **Young Collection**: Evacuates live young objects to Survivor or Old regions. STW pause.
2. **Concurrent Marking**: When old generation occupancy crosses the **IHOP threshold** (`-XX:InitiatingHeapOccupancyPercent`, default 45%), G1 starts concurrent marking without pausing mutator threads.
3. **Remark (STW)**: Flushes remaining SATB (Snapshot-At-The-Beginning) buffers and completes global marking.
4. **Cleanup (STW & Concurrent)**: Reclaims completely empty regions immediately and updates accounting.
5. **Mixed Collection**: Executes a series of evacuation pauses that collect all Young regions plus the most profitable Old regions.

#### 3. ZGC Mechanics: Colored Pointers and Load Barriers
How can ZGC move an object to a new memory address while application threads are actively reading and writing to it?
- **Colored Pointers**: On 64-bit systems, a reference pointer uses 44 bits for addressable heap ($16\text{ TB}$) and reserves the remaining high bits for metadata flags:
  - Bit 42: `Marked0` (Live object phase A)
  - Bit 43: `Marked1` (Live object phase B)
  - Bit 44: `Remapped` (Object pointer points to its new, relocated address)
- **Load Barrier (Self-Healing Pointers)**:
  Whenever an application thread dereferences a field (`Order o = customer.order;`), the JIT compiler executes a 2-instruction load barrier:
  1. Inspect the pointer's color bits.
  2. If the pointer is `Remapped`, dereference immediately (zero delay).
  3. If the pointer points to an object currently being evacuated, the load barrier intercepts the call, consults ZGC's Forwarding Table, relocates the object immediately (or reads the new location), updates the reference to the new address (**self-healing**), and returns the new object!
  4. Subsequent reads by any thread execute at full native speed.

---

## 6. Code Examples

### Example: Programmatic Collector Detection and Unified GC Log Parsing

File: `examples/01-jvm-internals/gc-collectors/GCCollectorsAndLogsDemo.java`

```java
package com.interview.mastery.gc;

import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryPoolMXBean;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Demonstrates:
 * 1. Programmatic inspection of active Garbage Collector(s) and memory pools.
 * 2. Distinguishing between Young generation and Old generation collectors.
 * 3. Allocation pressure simulation and GC invocation metrics.
 */
public final class GCCollectorsAndLogsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Active Garbage Collector Inspection ===");
        printActiveCollectors();

        System.out.println("\n=== 2. Memory Pool Association ===");
        printMemoryPools();

        System.out.println("\n=== 3. Allocation Pressure Simulation ===");
        simulateAllocationPressure();

        System.out.println("\n=== 4. Post-Allocation Collector Metrics ===");
        printActiveCollectors();
    }

    public static void printActiveCollectors() {
        List<GarbageCollectorMXBean> gcBeans = ManagementFactory.getGarbageCollectorMXBeans();
        for (GarbageCollectorMXBean gcBean : gcBeans) {
            System.out.printf("Collector: %-25s | Collections: %4d | Total Time: %4d ms | Memory Pools: %s%n",
                    gcBean.getName(),
                    gcBean.getCollectionCount(),
                    gcBean.getCollectionTime(),
                    Arrays.toString(gcBean.getMemoryPoolNames()));
        }
    }

    public static void printMemoryPools() {
        List<MemoryPoolMXBean> poolBeans = ManagementFactory.getMemoryPoolMXBeans();
        for (MemoryPoolMXBean poolBean : poolBeans) {
            System.out.printf("Pool: %-30s | Type: %-10s | Peak Used: %5d KB%n",
                    poolBean.getName(),
                    poolBean.getType(),
                    poolBean.getPeakUsage().getUsed() / 1024);
        }
    }

    private static void simulateAllocationPressure() {
        System.out.println("Allocating short-lived objects to trigger Young GC...");
        // Allocate 50 MB of temporary byte arrays
        for (int i = 0; i < 500; i++) {
            byte[] transientData = new byte[100 * 1024]; // 100 KB
            if (transientData.length == 0) {
                System.out.println("Unexpected empty array");
            }
        }

        // Allocate a few long-lived objects
        List<byte[]> retainedData = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            retainedData.add(new byte[512 * 1024]); // 512 KB
        }
        System.out.println("Retained objects count: " + retainedData.size());

        // Suggest garbage collection
        System.gc();
    }
}
```

#### Actual Verified Output (Default G1 Collector with `-Xlog:gc`):
```text
[0.003s][info][gc] Using G1
=== 1. Active Garbage Collector Inspection ===
Collector: G1 Young Generation       | Collections:    0 | Total Time:    0 ms | Memory Pools: [G1 Eden Space, G1 Survivor Space, G1 Old Gen]
Collector: G1 Concurrent GC          | Collections:    0 | Total Time:    0 ms | Memory Pools: [G1 Old Gen]
Collector: G1 Old Generation         | Collections:    0 | Total Time:    0 ms | Memory Pools: [G1 Eden Space, G1 Survivor Space, G1 Old Gen]

=== 2. Memory Pool Association ===
Pool: CodeHeap 'non-nmethods'        | Type: Non-heap memory | Peak Used:  1214 KB
Pool: Metaspace                      | Type: Non-heap memory | Peak Used:   729 KB
Pool: CodeHeap 'profiled nmethods'   | Type: Non-heap memory | Peak Used:   126 KB
Pool: Compressed Class Space         | Type: Non-heap memory | Peak Used:    63 KB
Pool: G1 Eden Space                  | Type: Heap memory | Peak Used:  2048 KB
Pool: G1 Old Gen                     | Type: Heap memory | Peak Used:  1156 KB
Pool: G1 Survivor Space              | Type: Heap memory | Peak Used:     0 KB
Pool: CodeHeap 'non-profiled nmethods' | Type: Non-heap memory | Peak Used:    37 KB

=== 3. Allocation Pressure Simulation ===
Allocating short-lived objects to trigger Young GC...
[0.049s][info][gc] GC(0) Pause Young (Normal) (G1 Evacuation Pause) 49M->1M(258M) 1.981ms
Retained objects count: 10
[0.065s][info][gc] GC(1) Pause Full (System.gc()) 12M->6M(34M) 12.792ms

=== 4. Post-Allocation Collector Metrics ===
Collector: G1 Young Generation       | Collections:    1 | Total Time:    1 ms | Memory Pools: [G1 Eden Space, G1 Survivor Space, G1 Old Gen]
Collector: G1 Concurrent GC          | Collections:    0 | Total Time:    0 ms | Memory Pools: [G1 Old Gen]
Collector: G1 Old Generation         | Collections:    1 | Total Time:   12 ms | Memory Pools: [G1 Eden Space, G1 Survivor Space, G1 Old Gen]
```

---

### Decoding a Real Unified GC Log Line

Look at the line emitted by `-Xlog:gc`:
```text
[0.049s][info][gc] GC(0) Pause Young (Normal) (G1 Evacuation Pause) 49M->1M(258M) 1.981ms
```

Here is how an 8+ year engineer reads this line piece by piece:
- `[0.049s]`: Timestamp: exactly 49 milliseconds after JVM boot.
- `[info][gc]`: Logging tag and log level (`info`).
- `GC(0)`: The unique sequence number of this GC cycle (0th collection).
- `Pause Young (Normal)`: The type of collection. A standard Young GC collecting only young regions.
- `(G1 Evacuation Pause)`: The trigger cause. Eden filled up, triggering an evacuation pause to copy live objects to Survivor regions.
- `49M->1M`: **Before and After Heap Usage**. Before the collection, 49 MB was used. After collection, 48 MB of dead garbage was freed, leaving only 1 MB of live surviving data!
- `(258M)`: **Total Committed Heap Size**. The current physical heap memory allocated by the OS.
- `1.981ms`: **The Stop-The-World Pause Duration**. Application threads were paused for exactly 1.981 milliseconds.

Now examine the Full GC line:
```text
[0.065s][info][gc] GC(1) Pause Full (System.gc()) 12M->6M(34M) 12.792ms
```
- `Pause Full (System.gc())`: Triggered by explicit `System.gc()`.
- Notice the pause time: **12.792 ms**, over $6\times$ longer than the Young GC pause, because it had to inspect and compact both Young and Old generations!

---

## 7. Gotchas and Traps

1. **The Humongous Allocation Trap in G1**:
   - In G1, any object larger than $50\%$ of a region is classified as **Humongous**.
   - If region size is 2 MB, allocating a single `byte[1024 * 1024 + 1]` array (1 MB + 1 byte) is treated as Humongous.
   - *Problem*: Humongous objects bypass the Young generation and are allocated **directly in the Old generation**. If you allocate many humongous objects, the Old generation fills up rapidly, triggering premature G1 concurrent marking cycles and Full GCs!
   - *Fix*: Increase region size using `-XX:G1HeapRegionSize=16m` or `32m`.

2. **Evacuation Failure (`to-space exhausted`) in G1**:
   - If G1 tries to evacuate objects from Eden to Survivor or Old regions, but the Old generation has no contiguous free regions remaining, G1 hits **Evacuation Failure** (`to-space exhausted`).
   - *Result*: The JVM is forced to abort concurrent collection and falls back to a single-threaded or parallel **Full GC**, causing a massive multi-second pause!

3. **Setting `-Xms` Different From `-Xmx` in Containers**:
   - *Trap*: Setting `-Xms512m` and `-Xmx4g` on a 4 GB container.
   - *Result*: As traffic surges, the JVM asks the Linux kernel to dynamically expand the heap from 512 MB toward 4 GB. Allocating native memory pages under heavy load increases CPU latency, and can trigger the container OOM killer before GC has time to react.
   - *Best Practice*: Always set `-Xms` equal to `-Xmx` in production microservices (`-Xms4g -Xmx4g`) to pre-commit all heap memory during startup.

4. **The `-XX:NewRatio` Override Trap**:
   - Explicitly setting `-XX:NewRatio=2` or `-Xmn` with G1 GC locks the Young generation size. This completely **disables G1's adaptive sizing ergonomics**, preventing G1 from expanding or shrinking Eden to meet your `-XX:MaxGCPauseMillis` target!

---

## 8. Version Evolution (Java 8 to 25)

- **[Java 8]**:
  - Parallel GC was the default collector.
  - G1 existed but had performance limitations and required manual tuning.
- **[Java 9]**:
  - **G1 became the default collector** for server-class JVMs.
  - Unified JVM Logging (`-Xlog:gc*`) replaced legacy `-XX:+PrintGCDetails`.
- **[Java 10]**:
  - G1 Full GC was parallelized (previously Full GC was single-threaded).
- **[Java 11]**:
  - Epsilon GC (no-op) and ZGC (experimental on Linux) introduced.
- **[Java 14 / 15]**:
  - ZGC and Shenandoah became production-ready (non-experimental).
  - CMS (Concurrent Mark Sweep) collector was **permanently removed**.
- **[Java 21 (LTS)]**:
  - **Generational ZGC (JEP 439)** was introduced (`-XX:+UseZGC -XX:+ZGenerational`), separating ZGC into Young and Old generations for $4\times$ higher throughput and sub-millisecond pauses.
- **[Java 24 / 25]**:
  - Generational ZGC becomes the default mode when `-XX:+UseZGC` is specified.
  - Continued optimizations in region compaction and reduced memory barrier overhead.

---

## 9. Production Reality: Sizing JVM in Kubernetes Containers

A senior engineer must master **Container Ergonomics**:

```bash
# Correct Production JVM flags for a 4 GB Kubernetes Container (limits: memory: 4Gi)
java \
  -XX:+UseContainerSupport \
  -XX:MaxRAMPercentage=75.0 \
  -XX:InitialRAMPercentage=75.0 \
  -XX:+UseG1GC \
  -XX:MaxGCPauseMillis=200 \
  -XX:+ParallelRefProcEnabled \
  -XX:+AlwaysPreTouch \
  -XX:MaxMetaspaceSize=256m \
  -XX:+HeapDumpOnOutOfMemoryError \
  -XX:HeapDumpPath=/var/log/dumps/oom.hprof \
  -Xlog:gc*,gc+phases=debug:file=/var/log/gc/gc.log:time,uptime,pid:filecount=5,filesize=100M \
  -jar app.jar
```

### Why these exact flags?
1. `-XX:MaxRAMPercentage=75.0`: In a 4 GB container, 75% gives a **3 GB heap**, leaving **1 GB of physical RAM** for off-heap buffers, Metaspace (256 MB), thread stacks, native code cache, and the OS cgroup margin.
2. `-XX:+AlwaysPreTouch`: Pre-faults all memory pages during JVM boot. This trades a few seconds of initial startup time for zero page-fault latency spikes during production traffic.
3. `-XX:+ParallelRefProcEnabled`: Processes weak, soft, and phantom reference queues using multiple GC threads rather than a single thread, eliminating long pauses caused by reference processing.

---

## 10. Trade-Offs and Collector Decision Matrix

| Dimension | Parallel GC | G1 GC | Generational ZGC | Shenandoah GC |
|---|---|---|---|---|
| **JVM Flag** | `-XX:+UseParallelGC` | `-XX:+UseG1GC` | `-XX:+UseZGC`<br>`-XX:+ZGenerational` | `-XX:+UseShenandoahGC` |
| **Primary Goal** | Maximum Throughput | Balanced (Throughput & Latency) | Ultra-Low Latency (<1ms) | Ultra-Low Latency (<5ms) |
| **Typical Pause Time**| 100 ms – 5,000 ms | 50 ms – 250 ms | **< 1 ms** | **< 5 ms** |
| **Max Heap Sizing** | Best on small heaps (< 4 GB) | Great on 4 GB – 32 GB | Scales from 16 MB to **16 TB** | Great on 4 GB – 100 GB+ |
| **CPU Overhead** | Lowest (zero barriers) | Medium (Card/SATB write barriers) | Slightly higher (Load barriers) | Slightly higher (LRB barriers) |
| **Memory Footprint** | Smallest | Medium | Slightly higher metadata | Slightly higher metadata |
| **Best Used For** | Batch ETL, data crunchers, offline reports | Web microservices, APIs, standard backend | Financial trading, gaming, real-time SLAs | Latency-critical microservices |

---

## 11. Interview Q&A Bank

### Warm-Up (4 Questions)

#### Q1: Which garbage collector is the default in modern Java (Java 9 through Java 21+)?
- **60-Second Spoken Answer**:
  "The default garbage collector for 64-bit server-class JVMs since Java 9 is the **G1 (Garbage-First) GC**. Prior to Java 9 (in Java 8 and earlier), the default was the Parallel GC. G1 was made the default because it provides a predictable balance between high throughput and low, bounded pause times across modern multi-core machines with multi-gigabyte heaps."
- **Follow-Up**: How does G1 define a "server-class" machine?
  - *Answer*: Any system with at least 2 CPU cores and at least 2 GB of physical RAM.

#### Q2: What is the primary operational trade-off between Parallel GC and G1 GC?
- **60-Second Spoken Answer**:
  "The trade-off is **Throughput versus Latency**. Parallel GC achieves the highest possible throughput because it does not run complex background concurrent marking threads or JIT write barriers. However, when it collects, it stops all application threads for long pauses. G1 GC achieves significantly lower, predictable pause times by dividing the heap into regions and collecting concurrently. But G1 incurs a 5% to 10% throughput penalty due to background thread CPU consumption and write barrier overhead."
- **Follow-Up**: What type of workload is best suited for Parallel GC?
  - *Answer*: Offline batch processing, data analytics pipelines, and background computation where execution completion time matters, but individual pause latency is irrelevant.

#### Q3: What is the purpose of Epsilon GC, and why would anyone use a collector that never collects garbage?
- **60-Second Spoken Answer**:
  "Epsilon GC (introduced in Java 11 via JEP 318) is a **No-Op Garbage Collector**. It handles memory allocation (via TLABs) but never executes any garbage collection cycles. When the heap is exhausted, the JVM immediately throws an OutOfMemoryError and shuts down. It is used for three primary purposes: first, performance testing and microbenchmarking to measure pure application CPU efficiency with zero GC overhead; second, ephemeral command-line tools or serverless functions that run for a few seconds and allocate less than their heap limit; and third, extreme ultra-latency systems where the JVM is restarted cyclically before memory runs out."
- **Follow-Up**: What flag enables Epsilon GC?
  - *Answer*: `-XX:+UnlockExperimentalVMOptions -XX:+UseEpsilonGC`.

#### Q4: What does the flag `-XX:MaxGCPauseMillis` do in G1 GC?
- **60-Second Spoken Answer**:
  "`-XX:MaxGCPauseMillis` sets a soft target goal for the maximum duration of a Stop-The-World pause in G1 GC. Its default value is 200 milliseconds. G1 uses adaptive heuristics to dynamically resize the Young generation (Eden and Survivor region counts) and adjust the number of Old regions included in Mixed collections so that actual pause times stay within this target. It is important to remember that this is a **soft goal**, not a hard real-time guarantee. If you set it unrealistically low (e.g. 5 ms), G1 may not be able to reclaim garbage fast enough, eventually causing memory exhaustion and an unpreventable Full GC."
- **Follow-Up**: What happens to throughput if you set `-XX:MaxGCPauseMillis=20`?
  - *Answer*: G1 shrinks the Young generation dramatically, causing very frequent, tiny collections. CPU overhead increases and total application throughput drops.

---

### Intermediate (6 Questions)

#### Q5: Explain how G1 GC uses Regions and why it is called "Garbage-First".
- **60-Second Spoken Answer**:
  "Instead of partitioning the heap into three fixed, contiguous chunks of memory, G1 divides the entire heap into approximately 2,048 uniform, non-contiguous blocks called **Regions**, ranging from 1 MB to 32 MB in size. Regions are dynamically assigned roles as Eden, Survivor, or Old. G1 is called 'Garbage-First' because during its concurrent marking phase, it calculates the amount of live data in every Old region. When scheduling a collection, it prioritizes collecting the regions that contain the **most garbage (least live data)** first. Evacuating mostly-dead regions yields the maximum amount of free memory in the shortest pause time."
- **Deep Dive Answer**:
  If an Old region is 95% garbage and 5% live data, G1 copies only the 5% live objects into a new region and immediately reclaims the entire original region. Conversely, if an Old region is 98% live data, G1 skips collecting it because copying 98% of objects would burn CPU time without recovering significant memory.
- **Follow-Up**: What are Humongous Regions in G1?
  - *Answer*: Any object whose size exceeds 50% of a G1 region is classified as Humongous and is allocated directly in a contiguous sequence of Old regions.

#### Q6: What is a Mixed GC in G1, and how does it differ from a Minor GC and a Full GC?
- **60-Second Spoken Answer**:
  "A **Minor GC** in G1 collects strictly Young generation regions (all Eden and Survivor regions). A **Full GC** is a catastrophic, multi-threaded fallback where the entire heap is compacted because G1 ran out of memory. A **Mixed GC** is the normal mechanism G1 uses to clean the Old generation without running a Full GC. In a Mixed GC, G1 evacuates **all Young regions plus a selected subset of the most profitable Old regions**. G1 typically executes a sequence of several Mixed GCs (controlled by `-XX:G1MixedGCCountTarget`, default 8) to gradually reclaim Old space while keeping each individual pause under the `-XX:MaxGCPauseMillis` budget."
- **Follow-Up**: What triggers G1 to start the transition toward Mixed GCs?
  - *Answer*: Crossing the Initiating Heap Occupancy Percent (IHOP) threshold triggers concurrent marking, which concludes with Mixed collections.

#### Q7: How does ZGC achieve sub-millisecond pause times regardless of heap size?
- **60-Second Spoken Answer**:
  "ZGC achieves sub-millisecond pauses by executing virtually all garbage collection work—including object marking, reference processing, and physical object relocation (evacuation)—**concurrently with mutator application threads**. In traditional collectors like G1, moving objects requires an STW pause so threads don't read stale pointers. ZGC solves this using two innovations: **Colored Pointers** and **Load Barriers**. Reference pointers store metadata in the upper bits of 64-bit addresses. When an application thread reads an object reference, the JIT load barrier checks if the object is being moved. If so, the load barrier relocates the object on the fly, updates the reference, and returns the live address immediately. Because threads can run while memory is being compacted, STW pauses are limited to trivial thread-local handshakes lasting under 1 millisecond."
- **Follow-Up**: Does ZGC pause time increase if you increase heap size from 16 GB to 1 TB?
  - *Answer*: No. ZGC pauses depend on the number of root references (thread stacks), not the total heap size. A 1 TB heap experiences the same sub-millisecond pause as a 16 GB heap.

#### Q8: What was added in Generational ZGC (Java 21, JEP 439), and why was it necessary?
- **60-Second Spoken Answer**:
  "In its original version (Java 15–20), ZGC was a single-generation collector: it treated all objects identically, scanning the entire heap during every cycle. While pauses were sub-millisecond, high allocation rate workloads suffered from **Allocation Stalls**: application threads created objects faster than the single-generation concurrent GC could scan the whole heap. **Generational ZGC** (Java 21) introduced the Weak Generational Hypothesis to ZGC. It splits the heap into Young and Old generations, each with its own colored pointers and collection frequencies. Young collections run frequently and scan only newly allocated objects, recovering memory rapidly and multiplying throughput by up to $4\times$ while keeping pauses under 1 millisecond."
- **Follow-Up**: How do you enable Generational ZGC in Java 21?
  - *Answer*: `-XX:+UseZGC -XX:+ZGenerational`. (In Java 24+, Generational mode becomes the default for ZGC).

#### Q9: Explain how to configure JVM flags in a Kubernetes container to prevent Out-Of-Memory (OOM) kills.
- **60-Second Spoken Answer**:
  "To prevent container OOM kills (Exit Code 137), you must account for both heap and non-heap native memory. First, ensure `-XX:+UseContainerSupport` is active so the JVM respects cgroup CPU and memory limits. Second, instead of hardcoding `-Xmx` in megabytes, use `-XX:MaxRAMPercentage=75.0`. This reserves 25% of the container's RAM limit for native memory: thread stacks (`N * -Xss`), Metaspace, CodeCache, and direct byte buffers. Third, explicitly cap Metaspace with `-XX:MaxMetaspaceSize=256m` so a classloader leak fails with a Java exception rather than killing the entire container. Fourth, set initial RAM equal to max RAM (`-XX:InitialRAMPercentage=75.0`) to avoid runtime memory resizing overhead."
- **Follow-Up**: Why should you never set `-XX:MaxRAMPercentage=100.0`?
  - *Answer*: Because total process RSS includes non-heap memory. If heap consumes 100% of container limits, the moment thread stacks or metaspace allocate memory, the Linux kernel OOM killer terminates the pod instantly.

#### Q10: What does the unified GC log flag `-Xlog:gc*` do, and how do you rotate GC logs in production?
- **60-Second Spoken Answer**:
  "`-Xlog:gc*` is the modern unified logging syntax introduced in Java 9 that replaced legacy flags like `-XX:+PrintGCDetails`. The `*` wildcard enables all GC-tagged logging messages across all phases at `info` level. In production, GC logs must be configured with file rotation to prevent filling up the host disk:
  `-Xlog:gc*:file=/var/log/gc.log:time,uptime,pid:filecount=5,filesize=100M`.
  This writes logs to `/var/log/gc.log`, includes ISO-8601 timestamps and process IDs, limits the file size to 100 MB, and rotates through a maximum of 5 files."
- **Follow-Up**: How can you dynamically enable GC logging on a live JVM without restarting?
  - *Answer*: Use `jcmd <pid> VM.log output=file=/var/log/gc.log what=gc*`.

---

### Senior / Staff / Architect (5 Questions)

#### Q11: How would you resolve a G1 GC "Evacuation Failure" (`to-space exhausted`) in a high-volume trading engine?
- **60-Second Spoken Answer**:
  "Evacuation Failure occurs when G1 attempts to copy surviving objects from Young regions to Survivor or Old regions, but the Old generation has no contiguous free regions available. This triggers an emergency Full GC, causing a multi-second outage. To fix this:
  First, **initiate concurrent marking earlier** by lowering the IHOP threshold with `-XX:InitiatingHeapOccupancyPercent=35` or `-XX:+G1UseAdaptiveIHOP`.
  Second, **increase reserve memory** by raising `-XX:G1ReservePercent=15` (default 10%), which forces G1 to keep a larger buffer of empty regions strictly for evacuation headroom.
  Third, **increase GC worker threads** using `-XX:ConcGCThreads` so concurrent marking finishes before allocation outpaces collection.
  Fourth, inspect whether **humongous allocations** are fragmenting the Old space and increase `-XX:G1HeapRegionSize` to 16M or 32M."
- **Follow-Up**: How can you confirm that humongous allocations are the root cause?
  - *Answer*: Check GC logs for `Pause Young (Concurrent Start) (G1 Humongous Allocation)`.

#### Q12: Compare ZGC vs Shenandoah GC. What are their architectural differences?
- **60-Second Spoken Answer**:
  "Both ZGC and Shenandoah are concurrent, ultra-low-latency garbage collectors that perform evacuation concurrently with application threads. However, their internal pointer mechanics differ fundamentally:
  **ZGC** uses **Colored Pointers** and **Load Barriers**. It encodes reference metadata directly into unused upper bits of 64-bit memory addresses and updates references on the fly using a forwarding table. ZGC requires 64-bit architectures.
  **Shenandoah** uses **Brooks Pointers** (in earlier versions) or **Load-Reference Barriers (LRBs)**. Every object in Shenandoah carries an extra hidden reference pointer in its object header that points to the object's current live location. During concurrent evacuation, the LRB checks the header pointer. Shenandoah works on both 32-bit and 64-bit architectures and does not consume address bits, but adds a small memory overhead to every object header."
- **Follow-Up**: Which one is included in official Oracle OpenJDK binaries?
  - *Answer*: ZGC is developed and fully supported by Oracle in OpenJDK. Shenandoah is developed primarily by Red Hat and is included in Red Hat OpenJDK, Amazon Corretto, and Eclipse Temurin, but is excluded from Oracle's commercial JDK distributions.

#### Q13: What is "Allocation Stall" in ZGC, and what metrics indicate it is happening?
- **60-Second Spoken Answer**:
  "An Allocation Stall in ZGC is the low-latency equivalent of a Full GC pause. While ZGC does not pause threads for compaction, if mutator threads allocate memory faster than ZGC's concurrent threads can mark and reclaim space, the JVM runs completely out of free memory pages. Mutator threads requesting new memory are forced to **stall and sleep** until the concurrent GC cycle completes and frees a page. In APM tools and GC logs, an allocation stall appears as sudden latency spikes lasting hundreds of milliseconds. In `-Xlog:gc*`, look for messages containing `Allocation Stall (ThreadName) ... ms`. We fix it by upgrading to Generational ZGC, increasing heap headroom, or increasing concurrent GC threads with `-XX:ConcGCThreads`."
- **Follow-Up**: How does Generational ZGC mitigate allocation stalls?
  - *Answer*: By collecting the Young generation frequently, it reclaims transient garbage rapidly, maintaining an ample supply of free pages for newly allocating threads.

#### Q14: How does `-XX:+AlwaysPreTouch` eliminate latency spikes in latency-sensitive microservices?
- **60-Second Spoken Answer**:
  "When the JVM starts and reserves memory via `-Xms4g -Xmx4g`, the operating system kernel does not actually allocate physical RAM pages immediately; it merely maps virtual memory addresses. Physical memory pages are only mapped when a thread touches (writes to) an address for the first time, triggering an OS **minor page fault**. In production, when the application receives its first massive burst of user traffic, thousands of page faults occur simultaneously as new heap regions are touched, introducing severe latency spikes and CPU stalls. `-XX:+AlwaysPreTouch` forces the JVM during startup to write zero to every single page in the heap. This pre-faults all physical pages into native RAM upfront, ensuring zero page-fault overhead during live production traffic."
- **Follow-Up**: What is the downside of `-XX:+AlwaysPreTouch`?
  - *Answer*: It increases the initial JVM startup time by a few seconds, which is a worthwhile trade-off for long-running services.

#### Q15: Walk me through tuning a Java 21 microservice experiencing P99 latency SLA violations (> 500 ms) under G1 GC.
- **60-Second Spoken Answer**:
  "First, inspect the GC log to identify whether the pause is caused by Young GC, Mixed GC, or Full GC.
  If caused by **Young GC pauses**, check if `-XX:MaxGCPauseMillis` is respected. If TTSP (Time To Safepoint) is high, check for counted loops and enable `-XX:+UseCountedLoopSafepoints`.
  If caused by **long Mixed GC pauses**, decrease `-XX:G1MixedGCCountTarget=16` (to distribute old region evacuations over more cycles) and lower `-XX:G1MixedGCLiveThresholdPercent=65` so G1 avoids evacuating heavily populated regions.
  If caused by **Full GCs**, check for evacuation failure or humongous allocations.
  If the application requires strict sub-10ms P99 SLAs that G1 cannot reliably meet under heavy allocation, I recommend transitioning to **Generational ZGC** (`-XX:+UseZGC -XX:+ZGenerational`), which guarantees sub-millisecond pauses by design."
- **Follow-Up**: What is the impact on CPU usage when migrating from G1 to Generational ZGC?
  - *Answer*: CPU utilization typically increases by 2% to 8% due to concurrent load barriers and background marking threads.

#### Q16: Explain the exact G1 Region Size calculation formula, what constitutes a Humongous Object, and why humongous allocations harm G1 efficiency.
- **60-Second Spoken Answer**:
  "G1 divides the heap into approximately 2,048 regions. At startup, it divides `-Xmx` by 2,048 and rounds down to the nearest power of 2, clamping the result between 1 MB and 32 MB. For an 8 GB heap, $8192 / 2048 = 4\text{ MB}$ regions.
  Any object whose memory size exceeds **50% of the region size** (e.g. $> 2\text{ MB}$ on a 4 MB region heap) is classified as a **Humongous Object**.
  Humongous objects harm G1 performance because:
  1. They bypass Eden and TLAB entirely, forcing an immediate synchronous allocation in contiguous Old Gen regions.
  2. If contiguous free regions cannot be found due to heap fragmentation, G1 immediately aborts normal operation and triggers an emergency Stop-The-World Full GC.
  3. They accelerate Old Gen occupancy, prematurely tripping IHOP and initiating continuous concurrent marking cycles.
  To resolve this, we increase region size via `-XX:G1HeapRegionSize=16m` or re-architect large byte buffers into pooled chunks."
- **Follow-Up**: How can you monitor humongous allocations in GC logs?
  - *Answer*: Look for `Humongous allocation: <size>` or `G1 Humongous Allocation` events in unified GC logs (`-Xlog:gc*`).

#### Q17: How do ZGC Colored Pointers and the Load Barrier's 'Self-Healing' mechanism eliminate STW evacuation pauses?
- **60-Second Spoken Answer**:
  "Traditional collectors pause application threads while relocating objects to update every reference in the heap.
  ZGC avoids this by separating relocation from reference updating:
  1. ZGC evacuates an object concurrently to a new memory page and records the old $\to$ new address mapping in an off-heap **Forwarding Table**.
  2. Application threads continue running concurrently. When an application thread reads an object reference (`obj.field`), the JIT compiler's **Load Barrier** checks the reference's color bits (specifically the `Remapped` bit).
  3. If the bit is set to `Remapped`, the pointer is already pointing to the new address, and the CPU dereferences it with zero overhead.
  4. If the bit is not `Remapped`, the load barrier intercepts the access, queries the forwarding table, patches the pointer in place on the thread's stack to point directly to the new address (**self-healing**), and returns the new reference.
  Subsequent dereferences by any thread hit the updated pointer directly. This eliminates the need to freeze threads during evacuation, maintaining sub-millisecond pause times."
- **Follow-Up**: Does ZGC support 32-bit JVMs?
  - *Answer*: No. ZGC strictly requires a 64-bit architecture because it encodes colored metadata bits directly into the unused upper bits of 64-bit pointers.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: The Broken G1 Flag Combination

```bash
java -XX:+UseG1GC -Xmn2g -Xms8g -Xmx8g -XX:MaxGCPauseMillis=50 -jar app.jar
```

#### What is the architectural flaw in these JVM flags?
<details>
<summary><b>Solution</b></summary>

**Flaw**: `-Xmn2g` completely neutralizes `-XX:MaxGCPauseMillis=50`!

**Explanation**:
`-Xmn` hardcodes the young generation size to exactly 2 GB.
G1 GC relies on **dynamic Young generation sizing** to meet its pause target: if pauses are exceeding 50 ms, G1 dynamically shrinks Eden; if pauses are under 50 ms, G1 expands Eden to improve throughput.
By hardcoding `-Xmn2g`, you forbid G1 from resizing the young generation. If evacuating 2 GB of Eden takes 150 ms, G1 has no ability to adjust, and will consistently violate your 50 ms pause target. Never set `-Xmn` with G1 GC!
</details>

---

### Exercise 2: The Container Memory Calculation Trap

A team deploys a Java microservice in Kubernetes:
```yaml
resources:
  requests:
    memory: "2Gi"
  limits:
    memory: "2Gi"
```
And runs with:
```bash
java -Xms1800m -Xmx1800m -XX:MaxMetaspaceSize=512m -jar app.jar
```

#### What will happen under high load, and why?
<details>
<summary><b>Solution</b></summary>

**Output**: The Kubernetes Pod will be killed by the Linux kernel OOM Killer (`Exit Code 137`).

**Explanation**:
The pod limit is 2 GiB ($2,048\text{ MB}$).
The JVM flags configure:
- Heap: $1,800\text{ MB}$
- Metaspace max: $512\text{ MB}$
- Potential minimum total: $1,800 + 512 = 2,312\text{ MB} > 2,048\text{ MB}$!
Even before Metaspace fills up, thread stacks (e.g. 200 threads $\times 1\text{ MB} = 200\text{ MB}$), CodeCache (64 MB), and JVM internal C++ native allocations will push the process Resident Set Size (RSS) far beyond 2,048 MB.
The Linux kernel cgroup controller will terminate the pod with SIGKILL (`137`).

**The Fix**: For a 2 GiB container, set `-XX:MaxRAMPercentage=75.0` (which sets heap to ~1.5 GB), leaving 500 MB for Metaspace, stacks, and native buffers.
</details>

---

### Exercise 3: Predicting GC Log Behavior

```java
public class ExplicitGCTest {
    public static void main(String[] args) {
        System.out.println("Calling System.gc()");
        System.gc();
        System.out.println("Finished");
    }
}
```
Run with:
```bash
java -XX:+DisableExplicitGC -Xlog:gc -cp bin ExplicitGCTest
```

#### What is the GC log output?
<details>
<summary><b>Solution</b></summary>

**Output**:
```text
Calling System.gc()
Finished
```
*(Zero GC log lines are emitted!)*

**Explanation**:
The flag `-XX:+DisableExplicitGC` instructs the JVM runtime to completely ignore calls to `System.gc()` and `Runtime.getRuntime().gc()`. The method call becomes a no-op at runtime, preventing external libraries from triggering unwanted Full GC pauses.
</details>

---

### Exercise 4: G1 Humongous Object Allocation Thrashing

```java
public class HumongousAllocationPuzzle {
    public static void main(String[] args) {
        // Ran with: -Xms4g -Xmx4g -XX:+UseG1GC -Xlog:gc*
        for (int i = 0; i < 50; i++) {
            byte[] largeBuffer = new byte[1024 * 1024 * 2]; // 2 MB buffer
        }
        System.out.println("Processing complete.");
    }
}
```

#### On a 4 GB heap under default G1 settings, why does this loop trigger unexpected concurrent marking cycles and old generation allocations?
<details>
<summary><b>Solution</b></summary>

**Explanation**:
1. On a 4 GB heap, G1 calculates region size as $4096 / 2048 = 2\text{ MB}$.
2. The threshold for humongous objects is $50\%$ of region size: $0.5 \times 2\text{ MB} = 1\text{ MB}$.
3. Each `new byte[1024 * 1024 * 2]` array consumes slightly over 2 MB (including array header and alignment).
4. Because 2 MB > 1 MB, every single array is classified as a **Humongous Object**!
5. Humongous objects bypass Eden and are allocated directly into contiguous **Old generation** regions.
6. Allocating 50 consecutive 2 MB humongous objects rapidly drives Old generation occupancy past the default IHOP threshold (45%), immediately triggering concurrent marking and premature mixed GC cycles.
7. **Fix**: Increase region size via `-XX:G1HeapRegionSize=8m` so 2 MB arrays are treated as standard Young generation objects in Eden.
</details>

---

### Exercise 5: ZGC Load Barrier Self-Healing Verification

```java
public class ZGCLoadBarrierPuzzle {
    static class Node {
        int id;
        Node next;
        Node(int id) { this.id = id; }
    }

    public static void main(String[] args) {
        Node root = new Node(1);
        root.next = new Node(2);

        // Assume ZGC concurrent relocation phase moves root.next to a new address.
        // Thread A dereferences root.next:
        Node child = root.next;

        // Thread B dereferences root.next 1 microsecond later:
        Node sameChild = root.next;
    }
}
```

#### What happens internally during Thread A's read versus Thread B's read?
<details>
<summary><b>Solution</b></summary>

**Explanation**:
1. During Thread A's read (`Node child = root.next`), ZGC has relocated the `next` node to a new memory page, but the reference in `root.next` still holds the old address (with color bit `Remapped = 0`).
2. Thread A's JIT **Load Barrier** detects the stale color bit, intercepts the read, queries the forwarding table, and copies/returns the new pointer.
3. Crucially, the load barrier immediately **updates `root.next` in memory** to the new pointer and flips its color bit to `Remapped = 1` (**Self-Healing**).
4. When Thread B reads `root.next` 1 microsecond later, the color bit is already `Remapped = 1`. Thread B executes a standard single CPU read instruction without triggering any load barrier slow path!
</details>

---

## 13. Common Wrong Answers

1. **"Increasing `-Xmx` always improves application performance."**
   - *Correction*: Increasing heap size reduces collection frequency, but dramatically increases Stop-The-World pause durations for collectors like Parallel and G1. On huge heaps, Full GC pauses can last tens of seconds.
2. **"`-XX:MaxGCPauseMillis` guarantees that GC pauses will never exceed that value."**
   - *Correction*: It is a **soft target goal**, not a hard real-time guarantee. If allocation pressure is extreme, pauses will exceed the target.
3. **"ZGC eliminates all garbage collection pauses completely."**
   - *Correction*: ZGC eliminates pause scaling with heap size and keeps pauses sub-millisecond ($< 1\text{ ms}$), but it still performs brief Stop-The-World thread-local handshakes during root scanning.
4. **"In Docker containers, setting `-Xmx` is all you need to control memory."**
   - *Correction*: Total process memory includes Metaspace, thread stacks, CodeCache, and direct off-heap memory. Always size `-XX:MaxRAMPercentage` to 70–75% of container limits.
5. **"Humongous objects in G1 are allocated in the Eden space."**
   - *Correction*: Humongous objects bypass the Young generation entirely and are allocated directly in contiguous **Old generation regions**.

---

## 14. Revision Box

```text
================================================================================
                    GC COLLECTORS & TUNING SUMMARY
================================================================================
1. COLLECTOR SELECTION:
   - PARALLEL GC: Highest throughput, long pauses (Batch/ETL).
   - G1 GC: Default. Balanced throughput & latency. Region-based (4 GB - 32 GB).
   - GENERATIONAL ZGC: Ultra-low latency (<1ms pause). High-speed concurrent.
2. G1 INTERNALS:
   - 2,048 Regions. CSet = Young + high-yield Old regions.
   - IHOP (default 45%): Triggers concurrent mark.
   - Humongous: >50% region size, allocated straight into Old Gen.
3. ZGC INNOVATIONS:
   - Colored Pointers (metadata in pointer bits) + Load Barriers (self-healing).
   - Pauses do NOT increase with heap size.
4. CONTAINER SIZING RULES:
   - Enable -XX:+UseContainerSupport.
   - Set -XX:MaxRAMPercentage=75.0 (leave 25% for Metaspace, Stacks, Direct Mem).
   - Always pre-touch memory in production: -XX:+AlwaysPreTouch.
   - Set -Xms == -Xmx to prevent runtime heap resizing latency spikes.
================================================================================
```

### Rapid-Fire 10-Item Recall Checklist

1. **G1 Default**: Default server collector since Java 9; aims for soft pause goals (`-XX:MaxGCPauseMillis=200`).
2. **G1 Region Sizing**: Heap is partitioned into ~2,048 regions ($1\text{ MB}$ to $32\text{ MB}$, power of 2: $\text{Heap} / 2048$).
3. **Humongous Penalty**: Objects $> 50\%$ of region size are allocated in contiguous Old Gen regions, causing severe fragmentation and premature Full GCs.
4. **Never Set `-Xmn` with G1**: Disables dynamic young generation sizing, crippling G1's ability to meet pause time targets.
5. **IHOP Trigger**: When Old Gen occupancy exceeds `-XX:InitiatingHeapOccupancyPercent` (default 45%), G1 launches concurrent marking.
6. **Evacuation Failure**: Occurs when G1 exhausts free regions during evacuation (`to-space exhausted`), falling back to a brutal single-threaded or parallel Full GC.
7. **ZGC Sub-Millisecond Pauses**: ZGC pauses are $< 1\text{ ms}$ regardless of whether the heap is 16 GB or 16 TB.
8. **ZGC Colored Pointers**: Metadata flags (`Marked0`, `Marked1`, `Remapped`) are stored directly in pointer bits 42–44 of 64-bit virtual memory addresses.
9. **Load Barrier Self-Healing**: On dereference of a stale pointer, the load barrier queries the forwarding table, repairs the reference in memory, and returns the new address.
10. **Container Best Practice**: In Kubernetes, configure `-XX:MaxRAMPercentage=75.0`, `-XX:+AlwaysPreTouch`, and `-Xms == -Xmx` to prevent Linux OOM-killer (exit code 137).

---

## 15. Sources

- **OpenJDK JEPs**:
  - [JEP 248: Make G1 the Default Garbage Collector](https://openjdk.org/jeps/248) (Java 9).
  - [JEP 376: ZGC: Concurrent Thread-Stack Processing](https://openjdk.org/jeps/376) (Java 16).
  - [JEP 439: Generational ZGC](https://openjdk.org/jeps/439) (Java 21 LTS).
- **Official Documentation**:
  - Oracle HotSpot Virtual Machine Garbage Collection Tuning Guide (JDK 21 LTS).
  - Monica Beckwith, *Java Garbage Collection Handbook*.
