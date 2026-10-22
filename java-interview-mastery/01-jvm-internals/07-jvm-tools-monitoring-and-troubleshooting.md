# 07. JVM Diagnostic Tools, Monitoring, and Production Troubleshooting

---

## 1. Metadata Block

- **Topic**: JVM Diagnostic Toolchains (`jcmd`, `jstack`, `jmap`, `jstat`, `jinfo`, JFR, async-profiler), Heap & Thread Dump Forensics, and High-CPU/OOM Playbooks
- **Module**: 01 — JVM Internals
- **Difficulty**: Expert
- **Estimated Study Time**: 60 minutes
- **Java Versions Covered**: [Java 8], [Java 9], [Java 11], [Java 17], [Java 21], [Java 25]

---

## 2. Why Interviewers Ask This

When production is down and latency has spiked to 10 seconds, interviewers want to know: can you fix it without blindly restarting the container?

Senior and Principal candidates are judged on:
- Fast, systematic incident triage using command-line diagnostic tools (`jcmd`, `jstack`, `jstat`).
- Thread dump forensics: diagnosing deadlocks, thread pool starvation, and waiting monitor queues.
- Heap dump analysis: calculating shallow vs retained size, traversing the Dominator Tree in Eclipse MAT, and identifying memory leaks.
- Diagnosing high CPU by converting Linux LWP thread IDs to hexadecimal and matching them in `jstack`.
- Using JDK Flight Recorder (JFR) and async-profiler to profile production without safepoint bias.

---

## 3. Prerequisites and Links

- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](01-jvm-architecture-and-runtime.md) — Runtime data areas, stacks, and execution engine.
  - [03-jvm-memory-areas-and-object-layout.md](03-jvm-memory-areas-and-object-layout.md) — The 6 OutOfMemoryError variants.
  - [05-gc-collectors-and-tuning.md](05-gc-collectors-and-tuning.md) — GC log parsing and container ergonomics.
- **Related Guides**:
  - [08-performance-tuning-playbook.md](08-performance-tuning-playbook.md) — Systematic performance optimization.
  - [52-deadlock-livelock-starvation-and-race-conditions.md](../05-concurrency/52-deadlock-livelock-starvation-and-race-conditions.md) — Concurrency deadlock patterns.

---

## 4. Key Terms in Simple Words

- **`jcmd`**: The all-in-one JVM command-line utility for running diagnostics, recording JFR, and capturing dumps.
- **`jstack`**: A tool that prints the Java thread stack traces and lock states for all threads in a running JVM.
- **`jmap`**: A tool that inspects memory maps and triggers live heap dumps.
- **`jstat`**: A real-time sampling tool that displays GC performance, young generation capacity, and pause statistics.
- **`jinfo`**: A utility that views and dynamically modifies JVM system properties and manageable flags.
- **JFR (JDK Flight Recorder)**: An event-based, low-overhead (<1% CPU) profiling engine built directly into the HotSpot JVM kernel.
- **async-profiler**: An open-source low-overhead sampling profiler that avoids JVM safepoint bias using Linux `perf_events`.
- **Shallow Size**: The physical memory consumed by an object itself (its header and direct fields).
- **Retained Size**: The total memory that would be freed by the GC if this specific object were collected.
- **Dominator Tree**: A graph representation in Eclipse MAT showing which objects exclusively retain large subgraphs of memory.

### Quick Terms Glossary

| Term | Simple Meaning |
|:---|:---|
| **`jcmd`** | Modern replacement for `jstack`, `jmap`, and `jinfo`; sends diagnostic commands straight to HotSpot. |
| **`jstat`** | Real-time CLI speedometer sampling GC generations, pause counts, and Metaspace usage. |
| **JFR** | Built-in JVM flight recorder tracking lock events, allocation churn, and thread execution with < 1% overhead. |
| **async-profiler** | Non-blocking Linux perf profiler providing honest flamegraphs without safepoint bias. |
| **Shallow Size** | The raw memory footprint of an individual object's own fields and header. |
| **Retained Size** | The cumulative avalanche of memory reclaimed if this root object were deleted. |
| **Dominator Tree** | Graph-theory tree identifying which single object is keeping an entire mountain of memory hostage. |
| **NMT (Native Memory Tracking)**| JVM subsystem tracking non-heap memory (Metaspace, thread stacks, symbols, malloc). |

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy

Think of diagnosing a sick patient in an emergency room:
1. **The Stethoscope (`jstat`)**: Real-time vital signs. You listen to the heart rate (GC frequency) and breathing rate (allocation speed) without interrupting the patient.
2. **The Medical Chart (`jcmd` & `jinfo`)**: You review what medications the patient is on (**JVM flags and system properties**).
3. **The X-Ray (`jstack` Thread Dump)**: An instant freeze-frame snapshot of every bone and muscle in the body (**every thread, its stack trace, and what lock it is holding**).
4. **The Full Body MRI (`jmap` Heap Dump)**: A complete 3D scan of every cell in the body (**every single object on the heap, its size, and what points to it**).
5. **The 24-Hour Heart Monitor (JFR)**: A black box recorder that logs every pulse, blood pressure drop, and event continuously over days with zero physical burden on the patient.

```
+-----------------------------------------------------------------------------------+
|                        JVM DIAGNOSTIC TOOLCHAIN MAP                               |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  [Real-Time Sampling]   ──►  jstat -gcutil <pid> 1000                             |
|  [Thread Diagnostics]   ──►  jstack <pid>  OR  jcmd <pid> Thread.print            |
|  [Heap Forensics]       ──►  jcmd <pid> GC.heap_dump /tmp/dump.hprof              |
|  [Continuous Profiling] ──►  JFR (JDK Flight Recorder) -> JMC (Mission Control)  |
|  [Low-Overhead Sampling]──►  async-profiler (Flamegraphs: CPU, Alloc, Wall-clock) |
|  [Offline Memory Audit] ──►  Eclipse MAT (Memory Analyzer Tool: Dominator Tree)   |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

---

### The Plain-Language Idea

When an application misbehaves in production, you should never guess. The JVM exposes rich diagnostic endpoints directly through its process ID (PID).

With three commands, an engineer can:
1. Identify which exact thread is consuming $100\%$ CPU (`top -H` + `printf '%x'` + `jstack`).
2. Identify which thread holds the lock that is blocking 200 other threads (`jstack`).
3. Identify which object graph is consuming 90% of heap RAM (`jcmd GC.heap_dump` + Eclipse MAT Dominator Tree).

---

### The Precise Definition

The HotSpot JVM provides diagnostic attachment mechanisms (`Attach API`) allowing local processes running under the same OS user to communicate with the target JVM via Unix domain sockets (Linux) or named pipes (Windows).

- **`jcmd`** is the recommended Swiss-Army knife utility that replaces older separate tools (`jstack`, `jmap`, `jinfo`).
- **Thread Dumps** capture the call stack of every Java thread, the associated OS native thread identifier (`nid`), and intrinsic monitor locks (WAITING, BLOCKED, TIMED_WAITING).
- **Heap Dumps** use the HPROF binary format to record all live instances, primitive values, reference arrays, and class metadata.

---

## 6. Code Examples

### Example: Programmatic Deadlock Detection & Diagnostic Forensics

File: `examples/01-jvm-internals/troubleshooting-tools/TroubleshootingToolsDemo.java`

```java
package com.interview.mastery.tools;

import java.lang.management.ManagementFactory;
import java.lang.management.ThreadInfo;
import java.lang.management.ThreadMXBean;
import java.util.concurrent.CountDownLatch;

/**
 * Demonstrates:
 * 1. Programmatic Deadlock Detection using ThreadMXBean (simulating what jstack does).
 * 2. Printing OS thread ID and thread state for high-CPU and hang troubleshooting.
 * 3. Step-by-step diagnostic commands for jcmd, jstack, jstat, and jmap.
 */
public final class TroubleshootingToolsDemo {

    private static final Object LOCK_A = new Object();
    private static final Object LOCK_B = new Object();

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. Current Process Diagnostic Info ===");
        long pid = ProcessHandle.current().pid();
        System.out.println("Process ID (PID)             : " + pid);
        System.out.println("Diagnostic command (Thread)  : jstack " + pid);
        System.out.println("Diagnostic command (Heap)    : jmap -dump:live,format=b,file=heap.hprof " + pid);
        System.out.println("Diagnostic command (Swiss)   : jcmd " + pid + " Thread.print");

        System.out.println("\n=== 2. Simulating Deadlock for Forensics ===");
        CountDownLatch readyLatch = new CountDownLatch(2);

        Thread thread1 = new Thread(() -> {
            synchronized (LOCK_A) {
                readyLatch.countDown();
                try {
                    Thread.sleep(50);
                } catch (InterruptedException ignored) {}
                synchronized (LOCK_B) {
                    System.out.println("Thread 1 acquired LOCK_B");
                }
            }
        }, "Worker-Deadlock-1");

        Thread thread2 = new Thread(() -> {
            synchronized (LOCK_B) {
                readyLatch.countDown();
                try {
                    Thread.sleep(50);
                } catch (InterruptedException ignored) {}
                synchronized (LOCK_A) {
                    System.out.println("Thread 2 acquired LOCK_A");
                }
            }
        }, "Worker-Deadlock-2");

        thread1.start();
        thread2.start();

        readyLatch.await();
        Thread.sleep(200); // Allow deadlock to stabilize

        // Programmatically run the JVM Deadlock Detector (same engine as jstack)
        ThreadMXBean threadMXBean = ManagementFactory.getThreadMXBean();
        long[] deadlockedThreads = threadMXBean.findDeadlockedThreads();

        if (deadlockedThreads != null && deadlockedThreads.length > 0) {
            System.out.println("Deadlock Detected! Deadlocked Thread IDs: " + deadlockedThreads.length);
            ThreadInfo[] infos = threadMXBean.getThreadInfo(deadlockedThreads);
            for (ThreadInfo info : infos) {
                System.out.printf("  - Thread '%s' (State: %s) waiting on lock '%s' held by '%s'%n",
                        info.getThreadName(),
                        info.getThreadState(),
                        info.getLockInfo(),
                        info.getLockOwnerName());
            }
        }

        System.out.println("\n=== 3. High CPU Thread Troubleshooting Formula ===");
        System.out.println("1. Find top thread LWP in Linux  : top -H -p " + pid);
        System.out.println("2. Convert thread ID to Hex      : printf '0x%x\\n' <tid>");
        System.out.println("3. Grep jstack output for nid    : jstack " + pid + " | grep -A 20 'nid=0x...'");

        System.exit(0);
    }
}
```

#### Actual Verified Output:
```text
=== 1. Current Process Diagnostic Info ===
Process ID (PID)             : 25132
Diagnostic command (Thread)  : jstack 25132
Diagnostic command (Heap)    : jmap -dump:live,format=b,file=heap.hprof 25132
Diagnostic command (Swiss)   : jcmd 25132 Thread.print

=== 2. Simulating Deadlock for Forensics ===
Deadlock Detected! Deadlocked Thread IDs: 2
  - Thread 'Worker-Deadlock-1' (State: BLOCKED) waiting on lock 'java.lang.Object@2a84aee7' held by 'Worker-Deadlock-2'
  - Thread 'Worker-Deadlock-2' (State: BLOCKED) waiting on lock 'java.lang.Object@452b3a41' held by 'Worker-Deadlock-1'

=== 3. High CPU Thread Troubleshooting Formula ===
1. Find top thread LWP in Linux  : top -H -p 25132
2. Convert thread ID to Hex      : printf '0x%x\n' <tid>
3. Grep jstack output for nid    : jstack 25132 | grep -A 20 'nid=0x...'
```

---

## 7. The Production Diagnostic Tool Suite

### 1. `jcmd`: The Master Diagnostic Utility
`jcmd` communicates directly with the HotSpot runtime:

```bash
# List all running Java processes
jcmd

# Print JVM command line flags
jcmd <pid> VM.flags

# Capture thread dump (modern replacement for jstack)
jcmd <pid> Thread.print

# Capture heap dump (modern replacement for jmap)
jcmd <pid> GC.heap_dump /tmp/heap.hprof

# Inspect Native Memory Tracking (NMT)
jcmd <pid> VM.native_memory baseline
jcmd <pid> VM.native_memory detail.diff

# Start a 60-second JDK Flight Recording
jcmd <pid> JFR.start name=prod_profile duration=60s filename=/tmp/profile.jfr
```

### 2. `jstat`: Real-Time Garbage Collection Sampling
```bash
# Sample GC metrics every 1,000 ms (1 second)
jstat -gcutil <pid> 1000
```
**Sample Output**:
```text
  S0     S1     E      O      M     CCS    YGC     YGCT    FGC    FGCT    CGC    CGCT     GCT
  0.00 100.00  42.50  68.20  94.10  91.20    145    0.852     2    0.124    12    0.045    1.021
```
- `E` (Eden), `S0`/`S1` (Survivors), `O` (Old generation), `M` (Metaspace): Percentages of capacity used.
- `YGC` / `YGCT`: Young GC count and cumulative time in seconds.
- `FGC` / `FGCT`: Full GC count and cumulative time. If `FGC` is incrementing rapidly, the application is in an active memory crisis.

---

## 8. The High-CPU Troubleshooting Playbook

When an alert triggers stating that a Java service has pegged CPU usage at 100%, follow this exact 4-step procedure:

```
[Step 1: Find Process PID]     ──► top
                                        │
[Step 2: Find Thread LWP TID]  ──► top -H -p <pid>  (Identify top CPU thread, e.g. 25145)
                                        │
[Step 3: Convert TID to Hex]   ──► printf '0x%x\n' 25145  ==> "0x6239"
                                        │
[Step 4: Grep in jstack]       ──► jstack <pid> | grep -A 25 "nid=0x6239"
```

### Reading the Thread Dump Output
```text
"OrderCalculationWorker-4" #42 prio=5 os_prio=0 cpu=45210.12ms nid=0x6239 runnable [0x00007f9c1b3f0000]
   java.lang.Thread.State: RUNNABLE
        at java.util.HashMap.get(HashMap.java:558)
        at com.mastery.service.PricingEngine.compute(PricingEngine.java:142)
```
- You immediately identify the exact thread name (`OrderCalculationWorker-4`), its thread state (`RUNNABLE`), the CPU time consumed, and the exact source line (`PricingEngine.java:142` spinning inside `HashMap.get`).

---

## 9. The Heap Dump & Memory Leak Playbook

When an application crashes with `OutOfMemoryError: Java heap space`:

### 1. Ensure Automatic Heap Dumps in Production
Always configure the JVM to dump heap on death:
```bash
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/log/dumps/oom.hprof
```

### 2. Eclipse MAT (Memory Analyzer Tool) Analysis Workflow
1. **Open `oom.hprof` in Eclipse MAT**: Run the automated **Leak Suspects Report**.
2. **Inspect the Dominator Tree**:
   - The Dominator Tree lists objects ordered by their **Retained Size**.
   - If a single `ConcurrentHashMap` instance retains 2.8 GB of a 3 GB heap, you have identified the culprit immediately.
3. **Trace Immediate Dominator to GC Roots**:
   - Right-click the suspect object → **Path to GC Roots** → **Exclude all phantom/weak/soft references**.
   - This reveals the exact strong reference chain keeping the object alive (e.g. an unevicted static cache or thread-pool `ThreadLocal`).

```
+-----------------------------------------------------------------------------------+
|                           DOMINATOR TREE CONCEPT                                  |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  [GC ROOT: OrderService]                                                          |
|         │                                                                         |
|         ▼                                                                         |
|  [OrderCache (Shallow: 64 bytes, Retained: 2.8 GB)]  <── DOMINATOR                |
|         │                                                                         |
|         ├──► [Entry 1 (100 MB)]                                                   |
|         ├──► [Entry 2 (100 MB)]                                                   |
|         └──► ... (thousands of unevicted entries)                                 |
|                                                                                   |
|  Deleting OrderCache frees all 2.8 GB!                                            |
+-----------------------------------------------------------------------------------+
```

---

## 10. Trade-Offs and Tool Selection Guide

### Profiler Comparison: JFR vs async-profiler vs VisualVM

| Dimension | VisualVM / Traditional Profilers | JDK Flight Recorder (JFR) | async-profiler |
|---|---|---|---|
| **Mechanism** | Method bytecode instrumentation or BCI | JVM kernel internal events | OS `perf_events` + AsyncGetCallTrace |
| **Safepoint Bias** | **Severe**: Only samples threads at safepoints. Misses hot loops! | Minimal: Native engine events. | **Zero**: Samples threads anywhere in native, kernel, or Java code. |
| **Production Overhead** | High (5%–30% CPU penalty). **Unsafe for prod.** | Extremely low (< 1% CPU). Safe for 24/7 prod. | Extremely low (< 2% CPU). Safe for prod. |
| **Visual Output** | UI graphs, tree tables | JDK Mission Control (JMC) | Flamegraphs (HTML SVG) |
| **Best Used For** | Local development and debugging | Enterprise compliance, event tracing, memory allocations | CPU profiling, lock contention, flamegraph generation |

---

## 11. Interview Q&A Bank

### Warm-Up (4 Questions)

#### Q1: What is the difference between `jstack` and `jcmd <pid> Thread.print`?
- **60-Second Spoken Answer**:
  "Both commands produce a Java thread dump showing all active threads, their execution states, and stack traces. However, `jstack` is a legacy standalone binary that connects via the external Attach API or SA (Serviceability Agent). `jcmd` is the modern, unified diagnostic tool recommended since Java 8. `jcmd <pid> Thread.print` executes directly inside the target JVM process via the JVM's internal diagnostic command framework, providing better stability, lower overhead, and support for additional options like printing native thread stacks and locks."
- **Follow-Up**: What flag should you pass to include locks in a thread dump?
  - *Answer*: `jstack -l <pid>` or `jcmd <pid> Thread.print -l`.

#### Q2: What are the four primary thread states you see in a Java thread dump?
- **60-Second Spoken Answer**:
  "The four states are:
  1. **`RUNNABLE`**: The thread is actively executing code or waiting for CPU time from the OS scheduler.
  2. **`BLOCKED`**: The thread is paused, waiting to acquire a Java intrinsic `synchronized` monitor lock currently held by another thread.
  3. **`WAITING`**: The thread is suspended indefinitely waiting for another thread to notify it (e.g. `Object.wait()`, `LockSupport.park()`, `Thread.join()`).
  4. **`TIMED_WAITING`**: The thread is sleeping or waiting with an explicit timeout (e.g. `Thread.sleep(ms)`, `condition.await(time)`, `LockSupport.parkNanos()`)."
- **Follow-Up**: If a thread is blocked on a socket read, what state does the thread dump show?
  - *Answer*: `RUNNABLE`. The JVM considers native OS network blocking calls as `RUNNABLE` because the thread is waiting on kernel IO, not a JVM monitor.

#### Q3: What is the difference between Shallow Size and Retained Size in a heap dump?
- **60-Second Spoken Answer**:
  "**Shallow Size** is the physical memory consumed strictly by the object itself—its object header, primitive fields, and reference pointer addresses. It does not count the memory of objects it points to. **Retained Size** is the total memory that would be reclaimed by the garbage collector if this specific object were removed. It equals the object's shallow size plus the shallow sizes of all other objects that are reachable *exclusively* from this object. In memory leak forensics, Retained Size is the critical metric because it tells you which root object is holding onto gigabytes of data."
- **Follow-Up**: What is the shallow size of an empty `java.lang.Object` on a 64-bit JVM with compressed oops?
  - *Answer*: 16 bytes (12-byte header + 4 bytes padding).

#### Q4: What is JFR (JDK Flight Recorder), and why is it safe to run in production?
- **60-Second Spoken Answer**:
  "JDK Flight Recorder is a continuous, low-overhead event-monitoring framework built directly into the HotSpot JVM kernel. It records thread execution, memory allocations, GC pauses, lock contention, and IO latency. Unlike traditional profilers that inject bytecode and distort performance, JFR writes binary events to circular memory buffers with an overhead of less than 1% CPU utilization. It was open-sourced in Java 11 and is completely safe to run 24/7 in production enterprise environments."
- **Follow-Up**: What desktop application do you use to visualize a `.jfr` file?
  - *Answer*: JDK Mission Control (JMC).

---

### Intermediate (6 Questions)

#### Q5: Walk me through your step-by-step method to diagnose a thread that is causing 100% CPU utilization in Linux.
- **60-Second Spoken Answer**:
  "First, run `top -H -p <pid>` in the Linux terminal. The `-H` flag displays individual native threads (Lightweight Processes). Identify the Thread ID (LWP) consuming the highest CPU percentage—for example, TID `24180`.
  Second, convert that decimal thread ID to hexadecimal using `printf '0x%x\n' 24180`, which yields `0x5e74`.
  Third, generate a thread dump using `jcmd <pid> Thread.print` or `jstack <pid>`.
  Fourth, search the thread dump for the native thread ID: `grep -A 25 'nid=0x5e74' dump.txt`.
  This immediately pinpoints the exact thread name, thread state, and the source code line causing the spin loop."
- **Follow-Up**: What if the high-CPU thread turns out to be `VM Thread` or `GangWorker`?
  - *Answer*: If the thread is a GC worker thread (`GangWorker`), the high CPU is caused by GC thrashing or an impending OutOfMemoryError, not business application code.

#### Q6: What is Safepoint Bias in profiling, and why does async-profiler produce more accurate flamegraphs than VisualVM?
- **60-Second Spoken Answer**:
  "Safepoint Bias occurs when a profiler can only inspect thread call stacks when threads are paused at JVM safepoints. In HotSpot, safepoint polls exist only at method returns and loop backedges. If a thread is executing a tight, unrolled loop without safepoint polls, or executing native code, a traditional profiler cannot sample it until it exits the loop. Consequently, traditional profilers over-sample methods near safepoints and completely miss the code that actually burned the CPU. **async-profiler** eliminates this bias by using Linux kernel `perf_events` combined with the JVM's `AsyncGetCallTrace` API. It interrupts threads via OS POSIX signals at arbitrary CPU instructions, capturing true, unbiased stack traces."
- **Follow-Up**: Can async-profiler capture memory allocations as well as CPU?
  - *Answer*: Yes. It intercepts TLAB allocation calls and direct Eden allocations to generate allocation flamegraphs.

#### Q7: How do you identify a thread pool exhaustion incident in a thread dump?
- **60-Second Spoken Answer**:
  "In a thread dump, search for the worker threads belonging to the pool (e.g. `http-nio-8080-exec-*` for Tomcat). In a pool exhaustion incident:
  1. All configured worker threads exist (thread count equals `maximumPoolSize`).
  2. All worker threads are in the `WAITING` or `TIMED_WAITING` state, or blocked waiting for an external downstream resource (e.g. stuck at `SocketInputStream.read()` waiting for an unresponsive database or microservice).
  3. The work queue is saturated, and new incoming requests are rejected with `RejectedExecutionException`.
  The fix is to enforce aggressive client-side socket timeouts and implement circuit breakers to avoid pinning thread pool workers indefinitely."
- **Follow-Up**: How does this scenario differ from thread pool saturation on CPU?
  - *Answer*: On CPU saturation, worker threads are in `RUNNABLE` state executing calculations. On exhaustion, they are waiting on IO or locks.

#### Q8: What is a Dominator Tree in Eclipse MAT, and how does it identify memory leaks?
- **60-Second Spoken Answer**:
  "In graph theory, Node A **dominates** Node B if every path from the GC root to Node B must pass through Node A. In Eclipse MAT, the Dominator Tree transforms the complex object graph into an inverted tree where top-level nodes dominate large subtrees. If a dominator object is garbage collected, all objects in its dominated subtree are also garbage collected. When analyzing a heap dump, the Dominator Tree sorts objects by **Retained Size**. A senior engineer looks at the top 3 objects in the Dominator Tree: if one object retains 80% of the heap, that object or its enclosing collection is the memory leak."
- **Follow-Up**: What MAT action reveals why that dominator object is not being collected?
  - *Answer*: 'Path to GC Roots', excluding weak and soft references.

#### Q9: What is Native Memory Tracking (NMT), and when would you use it over a standard heap dump?
- **60-Second Spoken Answer**:
  "A standard heap dump (`jmap`) only captures objects inside the Java Heap. It is completely blind to off-heap native memory. If a process's memory footprint (RSS) grows until the Linux OOM killer strikes, but the Java heap is only 20% full, the leak is in native memory. **Native Memory Tracking (NMT)** is an internal HotSpot feature enabled via `-XX:NativeMemoryTracking=summary` or `detail`. It tracks native memory allocations by subsystem: Metaspace, Thread Stacks, CodeCache, GC data structures, and Direct ByteBuffers. You use `jcmd <pid> VM.native_memory baseline` and `detail.diff` to pinpoint exactly which native category is leaking."
- **Follow-Up**: What is the performance overhead of enabling NMT detail?
  - *Answer*: NMT with `detail` adds roughly 5% to 10% CPU overhead; `summary` mode adds under 2% and is suitable for staging and production triage.

#### Q10: How do you read a thread dump to detect a classic Java Deadlock?
- **60-Second Spoken Answer**:
  "At the very bottom of a standard `jstack` or `jcmd Thread.print` output, the HotSpot JVM automatically runs an internal cycle-detection algorithm on object monitors and prints:
  `Found 1 deadlock`.
  Below this header, it lists the deadlocked threads, showing:
  - Thread 1 is `BLOCKED` on monitor `0x0001` held by Thread 2.
  - Thread 2 is `BLOCKED` on monitor `0x0002` held by Thread 1.
  It prints the exact source file and line numbers where each thread acquired its first lock and is waiting for the second lock. However, note that `jstack` only detects deadlocks involving `synchronized` monitors and `ReentrantLock`—it cannot detect logical deadlocks involving raw latches or semaphores."
- **Follow-Up**: How can you programmatically detect deadlocks inside application code?
  - *Answer*: Use `ManagementFactory.getThreadMXBean().findDeadlockedThreads()`.

---

### Senior / Staff / Architect (5 Questions)

#### Q11: Walk me through diagnosing an application where memory climbs 2% per day, but GC logs show healthy sawtooth collections.
- **60-Second Spoken Answer**:
  "If memory climbs 2% per day while GC logs show a healthy sawtooth, the leak is likely **Off-Heap Native Memory**, not Java heap. The Java heap is cleaning up normally, but native process RSS is expanding.
  **Step 1**: Check the post-GC baseline in GC logs. If the post-GC baseline in heap *is* slowly rising, it is a very slow Java heap leak (e.g. an unbounded map).
  **Step 2**: If the heap baseline is completely flat, the leak is native. Enable Native Memory Tracking: `-XX:NativeMemoryTracking=summary`.
  **Step 3**: Take an NMT baseline: `jcmd <pid> VM.native_memory baseline`. After 24 hours, run `jcmd <pid> VM.native_memory detail.diff`.
  **Step 4**: Inspect the diff:
  - If **Thread** is growing: threads are leaking (unclosed thread pools).
  - If **Class** is growing: Metaspace / dynamic classloader leak.
  - If **Internal / Direct Buffer** is growing: native off-heap allocations via JNI, Netty, or `allocateDirect()` are leaking."
- **Follow-Up**: What tool would you use if the native leak originates from C/C++ libraries called via JNI?
  - *Answer*: jemalloc or Valgrind Massif, or Linux `bcc-tools/memleak` to trace `malloc()` calls.

#### Q12: How do you configure and trigger a JFR recording on a live production JVM without restarting it?
- **60-Second Spoken Answer**:
  "Since Java 9, JFR is built into OpenJDK and requires no commercial license or special boot flags. To profile a live production JVM without restart:
  ```bash
  # 1. Start a 2-minute recording targeting CPU and memory allocation
  jcmd <pid> JFR.start name=prod_triage duration=120s settings=profile filename=/var/log/triage.jfr

  # 2. Check recording status
  jcmd <pid> JFR.check

  # 3. If needed early, dump immediately
  jcmd <pid> JFR.dump name=prod_triage filename=/var/log/triage.jfr
  ```
  The resulting `/var/log/triage.jfr` file is copied to an engineer's machine and analyzed in JDK Mission Control (JMC) to inspect CPU execution paths, memory allocation pressure, and thread contention."
- **Follow-Up**: What is the difference between the `default.jfc` and `profile.jfc` configurations?
  - *Answer*: `default.jfc` has ultra-low overhead (<0.5%) for 24/7 continuous recording. `profile.jfc` samples execution stacks and lock contention more aggressively (<2% overhead) for deep troubleshooting.

#### Q13: Explain how you would diagnose a "Stop-The-World pause" that shows high duration in APM, but GC logs report zero GC pause time.
- **60-Second Spoken Answer**:
  "This classic discrepancy is caused by **Non-GC Safepoint Pauses** or long **Time To Safepoint (TTSP)** delays.
  APM tools track user-perceived request stalls. When the JVM hits a safepoint, it freezes all threads. But GC is only *one* of many operations that require a safepoint! Other operations include: Revoking biased locks, deoptimizing C2 code, generating thread dumps, and class redefinition.
  To diagnose:
  Enable safepoint logging:
  `-Xlog:safepoint=debug:file=/var/log/safepoints.log:time,uptime,pid:filecount=5,filesize=50M`.
  Inspect the log:
  1. Check the `vmop` column: if it shows `Deoptimize` or `RevokeBias`, non-GC operations are halting the JVM.
  2. Check the `sync` duration: if `sync` is 3,000 ms and `total` is 3,020 ms, threads took 3 seconds just to pause! This indicates a long-running counted loop without safepoint checks."
- **Follow-Up**: How do you fix long safepoint sync times caused by counted loops?
  - *Answer*: Enable `-XX:+UseCountedLoopSafepoints`.

#### Q14: How does a thread dump reveal lock contention and lock striping effectiveness?
- **60-Second Spoken Answer**:
  "In a thread dump, lock contention appears as multiple threads in `BLOCKED (on object monitor)` state waiting on the exact same lock address—for example:
  `waiting to lock <0x0000000712345678> held by thread "Worker-1"`.
  If 50 threads are waiting on `0x0000000712345678`, that monitor is a massive concurrency bottleneck.
  When evaluating **Lock Striping** (e.g. `ConcurrentHashMap` segment locks or striped locks):
  A thread dump should show worker threads waiting on *different* monitor addresses across different stripes (`<0x0001>`, `<0x0002>`, `<0x0003>`), rather than a single bottleneck. If all threads are queued on a single stripe, the hash function has poor distribution, causing stripe collapse."
- **Follow-Up**: What JVM tool visualizes lock contention over time?
  - *Answer*: JFR's `jdk.JavaMonitorEnter` events visualized in JMC's 'Lock Instances' tab.

#### Q15: Walk me through generating and interpreting a Flamegraph using async-profiler.
- **60-Second Spoken Answer**:
  "To generate a CPU flamegraph using async-profiler:
  ```bash
  ./profiler.sh -d 30 -f /tmp/flamegraph.html <pid>
  ```
  This samples the JVM for 30 seconds and outputs an interactive HTML SVG flamegraph.
  **Interpreting the Flamegraph**:
  - The **X-axis** represents the total population of CPU samples (100% width represents total CPU time). It is *alphabetically ordered*, not chronological!
  - The **Y-axis** represents the call stack depth, from bottom (root callers) to top (leaf methods).
  - Look for **wide plateaus (flat tops)**: Any box with a wide top edge represents a method that is burning significant CPU cycles directly on its own instructions, rather than calling child methods.
  - Clicking on a wide plateau zooms into that call stack, instantly revealing the bottleneck algorithm (e.g. JSON serialization, regex parsing, or hashing)."
- **Follow-Up**: How do you generate an allocation flamegraph instead of CPU?
  - *Answer*: Run `./profiler.sh -d 30 -e alloc -f /tmp/alloc.html <pid>`.

#### Q16: What is the difference between an exit code 137 in Kubernetes vs a JVM OutOfMemoryError, and why is no heap dump produced during exit code 137?
- **60-Second Spoken Answer**:
  "Exit code 137 means the Linux kernel sent a `SIGKILL` (signal 9) to the container process (`128 + 9 = 137`). This is triggered by the **cgroup OOM Killer** when the *total* memory of the container exceeds its Kubernetes `resources.limits.memory`.
  Crucially, the JVM's `-XX:+HeapDumpOnOutOfMemoryError` is only triggered when the JVM throws a Java-level `java.lang.OutOfMemoryError` inside Java code (e.g. heap exhaustion or Metaspace limit).
  When the container memory limit is breached—often because of off-heap memory, direct ByteBuffers, thread stacks, Metaspace, or native memory leaks (jemalloc/glibc)—the Linux kernel immediately terminates the process with `SIGKILL`. `SIGKILL` cannot be caught, handled, or intercepted by the JVM. As a result, the JVM has zero time to execute its shutdown hooks or write an `.hprof` heap dump file to disk!"
- **Follow-Up**: How do you prevent K8s exit code 137 and capture diagnostics?
  - *Answer*: Set `-XX:MaxRAMPercentage=75.0` to leave 25% headroom for off-heap/native memory, monitor container memory working set with Prometheus, and enable Native Memory Tracking (`-XX:NativeMemoryTracking=summary`).

#### Q17: How do you triage a massive 16 GB production heap dump in Eclipse MAT when your developer laptop only has 16 GB of physical RAM?
- **60-Second Spoken Answer**:
  "Parsing a 16 GB heap dump directly in Eclipse MAT on a 16 GB laptop will cause the IDE to run out of memory because index generation requires substantial RAM.
  The production-standard triage strategy has three steps:
  1. **Headless Server-Side Indexing**: Run MAT's headless command-line script (`ParseHeapDump.sh`) on a beefy build server or dedicated jump host with 32+ GB of RAM:
     `./ParseHeapDump.sh -suppress_prompts /dumps/prod_heap.hprof org.eclipse.mat.api:suspects org.eclipse.mat.api:overview`
  2. **Automated HTML Leak Report**: The headless parser automatically produces zip-packaged HTML reports (`prod_heap_Leak_Suspects.zip`) that can be opened in any web browser without needing MAT installed.
  3. **Lightweight Index Reuse**: Once MAT builds the `.index` files on the server, copy both the `.hprof` and the generated index files (`.dom.bin`, `.idx`, etc.) to your local laptop. MAT will open the dump instantly with less than 2 GB of local RAM because the heavy graph processing has already been pre-computed!"
- **Follow-Up**: What is the first view you inspect in MAT once the dump is open?
  - *Answer*: The **Dominator Tree** grouped by class loader or package, sorting by **Retained Heap** to pinpoint which root object holds the memory.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Misinterpreting jstack CPU

```text
"ThreadPoolWorker-1" #12 prio=5 os_prio=0 cpu=125000.45ms nid=0x4123 waiting on condition
   java.lang.Thread.State: WAITING (parking)
        at jdk.internal.misc.Unsafe.park(Native Method)
        - parking to wait for  <0x000000076a123450> (a java.util.concurrent.locks.AbstractQueuedSynchronizer$ConditionObject)
        at java.util.concurrent.locks.LockSupport.park(LockSupport.java:341)
```

#### An engineer looks at `cpu=125000.45ms` and claims this thread is currently burning 100% CPU. Are they right or wrong? Why?
<details>
<summary><b>Solution</b></summary>

**Answer**: Completely wrong!

**Explanation**:
The `cpu=` field in `jstack` is a **cumulative lifetime metric**: it represents the total CPU time the thread has consumed since it was created.
Notice the state: `java.lang.Thread.State: WAITING (parking)`. The thread is currently **asleep and parked** on a condition queue, consuming **0% CPU** at the time of the dump!
To determine if a thread is currently burning CPU, you must compare two thread dumps taken 5 seconds apart and calculate the delta ($\Delta \text{cpu}$), or correlate with real-time `top -H -p <pid>`.
</details>

---

### Exercise 2: The Silent OOM Dump Failure

A service crashes with `OutOfMemoryError: Java heap space`, but no heap dump file is found on disk, despite running with:
```bash
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/log/dumps/oom.hprof
```

#### Why did the JVM fail to write the heap dump?
<details>
<summary><b>Solution</b></summary>

**Common Causes**:
1. **Directory Permissions / Missing Directory**: The target directory `/var/log/dumps/` does not exist on disk, or the container process user (e.g. `nobody` or `appuser`) lacks write permissions to that directory.
2. **Disk Full**: The heap size was 8 GB, but the container host disk only had 2 GB of free space. The JVM aborts writing when the disk fills up.
3. **Container OOM Killer**: The Linux kernel killed the process (`kill -9`) before the JVM could finish writing the multi-gigabyte dump file.
</details>

---

### Exercise 3: Socket Read in Runnable State

```text
"http-nio-8080-exec-10" #25 daemon prio=5 os_prio=0 cpu=12.45ms nid=0x5124 runnable
   java.lang.Thread.State: RUNNABLE
        at java.net.SocketInputStream.socketRead0(Native Method)
        at java.net.SocketInputStream.socketRead(SocketInputStream.java:115)
        at java.net.SocketInputStream.read(SocketInputStream.java:168)
```

#### A junior engineer claims this thread is actively processing business code at maximum speed. What is the real situation?
<details>
<summary><b>Solution</b></summary>

**Explanation**:
The thread is blocked waiting for data from a remote network socket!
In the JVM, native blocking IO calls (`socketRead0`) are mapped to the Java thread state `RUNNABLE`. Even though the thread state says `RUNNABLE`, the OS thread is blocked inside the Linux kernel waiting for network packets. If hundreds of threads show this exact stack, the microservice is stalling because a downstream service or database is not responding!
</details>

---

### Exercise 4: The Thread Stack Exhaustion Mystery

A service crashes with:
```text
java.lang.OutOfMemoryError: unable to create native thread: possibly out of memory or process/resource limits reached
```
The operations dashboard shows that heap memory usage was only **15%** of maximum heap (`-Xmx8g`, current usage: 1.2 GB). The engineer claims: *"How can we have an OutOfMemoryError when 85% of our heap is completely free? Is this a JVM bug?"*

```bash
# JVM startup flags:
java -Xms8g -Xmx8g -Xss2m -jar billing-service.jar
```

#### What is causing this failure and why is the free Java heap irrelevant?
<details>
<summary><b>Solution</b></summary>

**Explanation**:
Thread stacks are allocated **strictly off-heap** in native OS virtual memory!
- Each platform thread created by the JVM requests `-Xss` amount of stack memory directly from the operating system via `pthread_create` / `mmap`.
- With `-Xss2m` (2 MB per thread) and 3,000 active threads, thread stacks alone consume $3,000 \times 2\text{ MB} = 6\text{ GB}$ of native RAM outside the heap.
- Together with the 8 GB heap, Metaspace, and C2 JIT compiler allocations, total process memory exceeds the OS virtual memory limit or container cgroup limit.
- Additionally, the Linux kernel enforces thread limits via `cat /proc/sys/kernel/threads-max` and user process limits (`ulimit -u` / `nproc`). If the number of OS threads hits this ceiling, the OS rejects thread creation even if physical RAM is abundant.
- **Fix**: Reduce `-Xss` to default (`-Xss1m` or `-Xss512k`), size thread pools with bounded queues instead of unbounded thread creation, or migrate to Java 21 Virtual Threads (`Thread.ofVirtual()`).
</details>

---

### Exercise 5: Leaking Listeners via Static Event Publisher

Spot the memory leak in the following event registration snippet:

```java
public class StockTickerService {
    private static final List<PriceAlertListener> LISTENERS = new CopyOnWriteArrayList<>();

    public static void register(PriceAlertListener listener) {
        LISTENERS.add(listener);
    }

    public static void notifyAll(StockQuote quote) {
        LISTENERS.forEach(l -> l.onPriceUpdate(quote));
    }
}

// In short-lived request processing:
public class TradingSession {
    private final byte[] sessionHistory = new byte[50 * 1024 * 1024]; // 50 MB session cache
    private final String userId;

    public TradingSession(String userId) {
        this.userId = userId;
        StockTickerService.register(quote -> {
            if (quote.getSymbol().equals("AAPL")) {
                handleAlert(quote);
            }
        });
    }

    private void handleAlert(StockQuote quote) {
        // reads sessionHistory
        System.out.println("Alert for " + userId + " history size: " + sessionHistory.length);
    }
}
```

#### What will happen to `TradingSession` instances after users log out, and how does Eclipse MAT show this leak?
<details>
<summary><b>Solution</b></summary>

**Explanation**:
Every time a `TradingSession` is instantiated, it registers an anonymous lambda (`PriceAlertListener`) with the global static list `StockTickerService.LISTENERS`.
- Because the lambda calls the instance method `handleAlert(quote)` and touches instance state, the lambda holds a **synthetic hidden reference** to the enclosing `TradingSession` instance (`TradingSession.this`).
- Because `StockTickerService.LISTENERS` is `static final`, it resides in the GC Root set for the lifetime of the JVM.
- Even after a user disconnects and their session ends, the static list retains the lambda, which retains the `TradingSession`, which retains the 50 MB `sessionHistory` array!
- After just 20 user sessions, 1 GB of dead memory is pinned indefinitely to the static GC root.

**In Eclipse MAT**:
1. Open Dominator Tree: `java.lang.Class` (StockTickerService) -> `CopyOnWriteArrayList` -> `Object[]` holds 90%+ retained heap.
2. Right-click any retained `TradingSession` -> **Path to GC Roots** -> **Exclude all phantom/weak/soft references**.
3. MAT draws a direct red line from `StockTickerService.LISTENERS` $\to$ lambda closure $\to$ `TradingSession.this`.
- **Fix**: Implement an explicit `unregister(PriceAlertListener)` or use `WeakReference` for subscriber callbacks.
</details>

---

## 13. Common Wrong Answers

1. **"`top` without `-H` is sufficient to find high-CPU Java threads."**
   - *Correction*: `top` without `-H` only shows the total CPU consumption of the entire multi-threaded JVM process. You must pass `top -H -p <pid>` to view individual Lightweight Processes (TIDs).
2. **"`jstack` detects all possible deadlocks in Java."**
   - *Correction*: `jstack` only detects deadlocks involving intrinsic `synchronized` monitors and `ReentrantLock`. It cannot detect deadlocks caused by custom latches, semaphores, or external network deadlocks.
3. **"Taking a production heap dump has no impact on users."**
   - *Correction*: Generating a multi-gigabyte heap dump pauses the entire JVM in a Stop-The-World state while memory pages are serialized to disk. On large heaps, this pause can last from 5 to 60 seconds!
4. **"The CPU value in `jstack` tells you how much CPU the thread is consuming right now."**
   - *Correction*: It is a cumulative lifetime counter. You must calculate the delta between two snapshots to determine active CPU usage.
5. **"All profilers produce accurate measurements in Java."**
   - *Correction*: Profilers that rely on safepoint polling suffer from severe Safepoint Bias. Use async-profiler or JFR for accurate, unbiased production profiling.

---

## 14. Revision Box

```text
================================================================================
                    JVM MONITORING & TROUBLESHOOTING SUMMARY
================================================================================
1. THE 4-STEP HIGH-CPU FORMULA:
   - top -H -p <pid>  -> Identify highest CPU thread TID.
   - printf '0x%x\n' <tid> -> Convert TID to hex.
   - jcmd <pid> Thread.print -> Grep for 'nid=0x...'.
2. PRODUCTION TOOLS:
   - jcmd: All-in-one Swiss-Army knife (VM.flags, Thread.print, GC.heap_dump).
   - jstat -gcutil <pid> 1000: Real-time 1-second GC sampling.
   - JFR: <1% overhead continuous recording, analyze in JMC.
   - async-profiler: Zero safepoint bias, flamegraph generation.
3. HEAP DUMP ANALYSIS (Eclipse MAT):
   - Dominator Tree: Identifies objects with massive Retained Size.
   - Path to GC Roots: Exclude weak/soft to find leaking strong roots.
4. THREAD STATES:
   - RUNNABLE (CPU or socketRead) | BLOCKED (waiting for synchronized monitor) |
   - WAITING / TIMED_WAITING (parked on condition, lock, or sleep).
================================================================================
```

### Rapid-Fire 10-Item Recall Checklist
1. **High-CPU Identification**: Run `top -H -p <pid>` to find the highest CPU consuming Linux thread ID (TID).
2. **Hex Conversion**: Convert the TID using `printf '0x%x\n' <tid>` to match the `nid=0x...` in thread dumps.
3. **IO Runnable Illusion**: A thread in state `RUNNABLE` inside `socketRead0` is blocked on network IO at the OS kernel level, not burning CPU.
4. **Cumulative CPU Trap**: The `cpu=...ms` attribute in thread dumps is lifetime total; always compare two snapshots to get true active delta.
5. **Safepoint Bias Elimination**: Standard sampling profilers only halt at safepoints, skewing measurements; use `async-profiler` or JFR.
6. **Shallow vs Retained Size**: Shallow is an object's own memory; Retained is the total memory reclaimed if that object is garbage collected.
7. **Leak Isolation**: In Eclipse MAT, inspect the Dominator Tree and trace **Path to GC Roots** excluding weak/soft references.
8. **K8s Exit Code 137**: Kernel cgroup OOM killer sends `SIGKILL` directly to the container; no JVM hooks run and no heap dump is written.
9. **Stack Native Exhaustion**: Thread stacks (`-Xss`) consume native OS RAM; high thread count can crash the JVM while heap is 90% empty.
10. **Native Memory Tracking**: Enable `-XX:NativeMemoryTracking=summary` and run `jcmd <pid> VM.native_memory baseline` / `detail.diff` to trace off-heap leaks.

---

## 15. Sources

- **OpenJDK Diagnostic Documentation**:
  - [Diagnostic Command Reference (`jcmd`)](https://docs.oracle.com/en/java/javase/21/docs/specs/man/jcmd.html)
  - [JDK Flight Recorder Architecture Guide](https://docs.oracle.com/en/java/javase/21/jfr/index.html)
- **Open-Source Profiling Projects**:
  - [async-profiler GitHub Repository & Documentation](https://github.com/async-profiler/async-profiler)
  - [Eclipse Memory Analyzer (MAT) Documentation](https://www.eclipse.org/mat/)
