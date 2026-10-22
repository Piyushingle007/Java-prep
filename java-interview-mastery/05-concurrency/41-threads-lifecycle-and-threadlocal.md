# 41. Threads, Lifecycle, and ThreadLocal

```text
Module: 05-concurrency
Difficulty: Advanced
Estimated Study Time: 50–65 minutes
Java Versions Covered: Java 8, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Java Thread Architecture, Lifecycle State Machine, Interruption Protocol, and ThreadLocal Leaks
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.lang.Thread`, `java.lang.Thread.State`, `java.lang.ThreadLocal`, `java.lang.InheritableThreadLocal`, `java.lang.ScopedValue` (Java 21+)

---

## 2. Why Interviewers Ask This
Interviewers ask about threads and `ThreadLocal` because concurrency is where senior engineers are tested most rigorously.
Junior developers think calling `thread.stop()` is acceptable, that `thread.interrupt()` forcibly kills a thread, and that `ThreadLocal` is a harmless magical global variable.
Senior engineers know that platform threads in Java have a 1:1 mapping to OS kernel threads, costing ~1 MB of stack memory and OS scheduling overhead. They know that thread cancellation in Java is **strictly cooperative**: calling `.interrupt()` merely sets a boolean flag, and long-running loops must actively poll `Thread.currentThread().isInterrupted()`. Most importantly, they know that using `ThreadLocal` inside application server thread pools causes **devastating memory leaks and security context bleed** if not cleaned up in a `finally` block.

Interviewers probe:
1. The 6 states of `Thread.State` and their exact trigger transitions.
2. The cooperative interruption protocol (why `InterruptedException` clears the interrupt flag, and why swallowing it is a cardinal sin).
3. `ThreadLocal` internals (`ThreadLocalMap`, weak keys, strong values, and why thread pooling prevents GC reclamation).
4. Java 21 `ScopedValue` as the modern, immutable, lightweight replacement for `ThreadLocal`.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-internals/03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md): Thread stacks, frames, and heap references.
  - [01-jvm-internals/07-diagnostics-tools-and-profiling.md](../01-jvm-internals/07-diagnostics-tools-and-profiling.md): Analyzing thread states in thread dumps via `jstack`.
- **Related Guides**:
  - [05-concurrency/46-executors-and-thread-pools.md](46-executors-and-thread-pools.md): Thread pool worker thread lifecycles.
  - [05-concurrency/51-virtual-threads-structured-concurrency-and-scoped-values.md](51-virtual-threads-structured-concurrency-and-scoped-values.md): Loom virtual threads vs OS platform threads.

---

## 4. Key Terms in Simple Words
- **Platform Thread**: A standard Java thread backed 1:1 by an operating system kernel thread.
- **Thread.State**: An enum representing the 6 lifecycle states of a thread in the JVM (`NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, `TERMINATED`).
- **Cooperative Cancellation**: A model where a thread cannot be forcibly stopped by another thread; it must willingly check an interruption flag and exit cleanly.
- **ThreadLocal**: A class that provides thread-local variables; each thread accessing the variable has its own independently initialized copy.
- **ThreadLocalMap**: A package-private hash map maintained inside each `Thread` instance that stores `ThreadLocal` values.
- **ScopedValue**: A Java 21+ preview/standard feature providing immutable, bounded-lifetime data sharing across threads without memory leak hazards.
- **Linear Probing & Fibonacci Hashing**: `ThreadLocalMap`'s collision resolution strategy using open addressing and golden ratio multiplier `0x61c88647` to scatter keys uniformly across powers-of-two capacity tables.
- **Expunge Stale Entry**: The heuristic scanning mechanism inside `ThreadLocalMap` that purges entries whose `WeakReference` key has been reclaimed by the garbage collector.
- **Daemon Thread Invariant**: A background thread whose existence does not keep the JVM alive; when all user threads finish, daemon threads are terminated immediately without executing their `finally` blocks.
- **UncaughtExceptionHandler**: A functional interface registered on a `Thread` or JVM-wide that intercepts unhandled exceptions before thread termination, preventing silent thread death.


---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine an office building with dedicated private desks.
- A **ThreadLocal** is like a personal desk drawer assigned to an employee. When Employee A sits at Desk 1, they put their secret passport in the drawer.
- In a **thread pool**, employees share desks on different shifts. If Employee A goes home at 5 PM but forgets to empty the drawer, Employee B sits down at Desk 1 the next morning, opens the drawer, and finds Employee A's passport! That is **context bleeding**.
- Even worse: if the passport is tied to a giant confidential legal binder, the cleaning staff can never throw away the binder because Desk 1 is permanently welded to the floor. That is a **ThreadLocal memory leak**.

### 5.2 Plain-Language Idea
When you run code in Java, it executes on a thread. In standard Java, creating a `new Thread()` requests the OS kernel to allocate an OS thread with its own 1 MB stack.
Threads transition through well-defined states: they start in `NEW`, run in `RUNNABLE`, wait on monitors or locks, and die in `TERMINATED`.
You cannot kill a running thread from the outside because doing so would leave shared locks held and data structures corrupted. Instead, you send an `interrupt()` signal, and the worker thread periodically checks for that signal.

### 5.3 Technical Definition
A Java thread is represented by `java.lang.Thread`.
The lifecycle is defined by `Thread.State`:
1. `NEW`: Created but `start()` has not been called.
2. `RUNNABLE`: Executing in the JVM or waiting for OS CPU time.
3. `BLOCKED`: Waiting to acquire a Java monitor lock (`synchronized` block).
4. `WAITING`: Waiting indefinitely for another thread to perform a specific action (`wait()`, `join()`, `LockSupport.park()`).
5. `TIMED_WAITING`: Waiting for a specified time (`sleep()`, `wait(ms)`, `join(ms)`, `parkNanos()`).
6. `TERMINATED`: The `run()` method has completed or thrown an unhandled exception.

```mermaid
stateDiagram-v2
    [*] --> NEW: new Thread()
    NEW --> RUNNABLE: thread.start()
    
    RUNNABLE --> BLOCKED: Waiting for synchronized monitor
    BLOCKED --> RUNNABLE: Monitor acquired
    
    RUNNABLE --> WAITING: Object.wait() / Thread.join() / LockSupport.park()
    WAITING --> RUNNABLE: notify() / notifyAll() / unpark()
    
    RUNNABLE --> TIMED_WAITING: sleep(t) / wait(t) / parkNanos(t)
    TIMED_WAITING --> RUNNABLE: Timeout expires / notify() / unpark()
    
    RUNNABLE --> TERMINATED: run() completes or uncaught exception
    TERMINATED --> [*]
```

### 5.4 Under-the-Hood Internals

#### OS Kernel Thread Mapping (1:1 Model)
In HotSpot on Linux, macOS, and Windows, standard platform threads map 1:1 to operating system kernel threads:
- **Stack Memory Overhead**: Each platform thread allocates a default **1 MB stack (`-Xss1m`)** in off-heap virtual memory.
  $$2,000 \text{ threads} \times 1 \text{ MB} = \mathbf{2 \text{ GB off-heap virtual memory}}$$
- **Context-Switch Latency**: When thread count exceeds physical CPU cores, the OS kernel scheduler (e.g., Linux CFS) must constantly swap CPU registers, program counters, and stack pointers. A native context switch costs **1,000 to 5,000 nanoseconds** (1–5 $\mu$s). Under thousands of threads, up to 40% of CPU time is wasted on scheduling churn.

```mermaid
flowchart TD
    subgraph UserSpace["JVM User Space"]
        T1["Java Thread 1 (Stack 1MB)"]
        T2["Java Thread 2 (Stack 1MB)"]
        T3["Java Thread 3 (Stack 1MB)"]
    end

    subgraph KernelSpace["OS Kernel Space"]
        KT1["OS pthread 1"]
        KT2["OS pthread 2"]
        KT3["OS pthread 3"]
        Scheduler["Linux CFS Scheduler (Context Switching Overhead)"]
    end

    T1 <--> KT1
    T2 <--> KT2
    T3 <--> KT3
    KT1 --> Scheduler
    KT2 --> Scheduler
    KT3 --> Scheduler
```

#### Cooperative Interruption Protocol
The Java language strictly deprecates `Thread.stop()` because it forcibly terminates a thread while it holds locks, leaving invariants broken.
Interruption works via an internal boolean flag:
1. `thread.interrupt()` sets the interrupt status flag.
2. If the thread is blocked in an interruptible method (`Thread.sleep()`, `Object.wait()`, `Thread.join()`), the JVM clears the flag and throws `InterruptedException`.
3. If the thread is executing pure CPU calculations, setting the flag does **nothing** automatically! The code must manually check:
   ```java
   while (!Thread.currentThread().isInterrupted()) {
       // do work
   }
   ```
4. **The Cardinal Rule**: If you catch `InterruptedException`, you must either re-throw it or restore the flag:
   ```java
   try {
       Thread.sleep(100);
   } catch (InterruptedException e) {
       Thread.currentThread().interrupt(); // Restore interrupt status!
   }
   ```

#### Interruption Methods: Instance vs Static
| Method | Target | Clears Interrupt Status Flag? | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **`thread.isInterrupted()`** | Target `thread` instance | **NO** (Read-only query) | Polling loop condition (`!isInterrupted()`) |
| **`Thread.interrupted()`** | **Current** executing thread | **YES** (Destructive read) | Checking AND resetting flag before recovery |

#### Daemon Threads and JVM Shutdown Hazard
A thread is designated as a daemon via `thread.setDaemon(true)` **before** calling `start()`.
- **Shutdown Invariant**: The JVM process exits immediately once **all non-daemon (user) threads terminate**, regardless of whether daemon threads are still executing!
- **The `finally` Trap**: When the JVM initiates abrupt exit, **`finally` blocks in active daemon threads DO NOT EXECUTE**. Never perform database commits, financial ledger balancing, or unbuffered file flushes inside daemon threads without registering an explicit JVM shutdown hook (`Runtime.getRuntime().addShutdownHook(...)`).

#### `ThreadLocal` Internals & The Memory Leak Mechanism
How does `ThreadLocal` work without a global synchronized map?
1. Every `Thread` instance contains a package-private field: `ThreadLocal.ThreadLocalMap threadLocals = null;`.
2. The `ThreadLocalMap` is an open-addressing hash table using **linear probing** and Fibonacci hashing (`0x61c88647`).
3. The table holds `Entry` objects:
   ```java
   static class Entry extends WeakReference<ThreadLocal<?>> {
       Object value; // STRONG reference to value!
       Entry(ThreadLocal<?> k, Object v) {
           super(k);
           value = v;
       }
   }
   ```

```text
  Current Thread Object
┌────────────────────────────────────────┐
│ threadLocals ─────────┐                │
└───────────────────────┼────────────────┘
                        │
                        ▼
┌────────────────────────────────────────────────────────┐
│ ThreadLocalMap                                         │
│   Entry[] table;                                       │
│     [0] ──> null                                       │
│     [1] ──> Entry extends WeakReference<ThreadLocal>   │
│             ├── Key:   WeakRef(ThreadLocal instance)   │
│             └── Value: StrongRef(SecurityContext obj)  │
└────────────────────────────────────────────────────────┘
```

4. **The Leak Mechanism**: If the application drops all strong references to the `ThreadLocal` key, the GC reclaims the key. The entry's key becomes `null` (stale entry). However, `Entry.value` remains **strongly reachable** from the `Thread` instance.
5. In a thread pool (Tomcat HTTP workers, `Executors.newFixedThreadPool`), threads **never die**. The strong reference to `value` persists indefinitely.
6. If `value` holds a `ClassLoader` or domain object, the entire ClassLoader and all loaded classes leak, triggering `java.lang.OutOfMemoryError: Metaspace`.

#### Thread Pool Context Bleed (Security Hazard)
If a pooled worker thread runs Request 1 for Alice and fails to call `remove()`, Request 2 for Bob on that same thread will read Alice's security credentials:

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Worker as Pooled Worker Thread
    participant TL as ThreadLocal<UserContext>
    participant Map as ThreadLocalMap

    Client->>Worker: Submit Request 1 (User: Alice)
    Worker->>TL: TL.set(AliceContext)
    TL->>Map: Put Entry(WeakRef(TL), AliceContext)
    Worker->>Worker: Process Request 1
    Note over Worker: BUG: Omits TL.remove()!
    Worker-->>Client: Return Response 1
    Note over Worker,Map: Thread returns to pool with AliceContext still in Map!

    Client->>Worker: Submit Request 2 (User: Bob)
    Worker->>TL: TL.get() (Reads prior state!)
    TL->>Map: Finds existing Entry
    Map-->>Worker: Returns AliceContext!
    Note over Worker: CRITICAL BUG: Security cross-talk (Bob sees Alice data)
```


---

## 6. Code Examples

### Standalone Verified Example: Thread States, Interruption, and ThreadLocal Leaks
Source: `examples/05-concurrency/threads/ThreadLifecycleAndLocalDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.concurrent.*;

public class ThreadLifecycleAndLocalDemo {

    private static final ThreadLocal<String> userContext = new ThreadLocal<>();

    public static void main(String[] args) throws InterruptedException, ExecutionException {
        System.out.println("=== 1. Thread Lifecycle State Transitions ===");
        Object lock = new Object();
        Thread worker = new Thread(() -> {
            try {
                Thread.sleep(100);
                synchronized (lock) {
                    lock.wait();
                }
            } catch (InterruptedException e) {
                System.out.println("Worker thread received interruption!");
            }
        }, "WorkerThread");

        System.out.println("State before start: " + worker.getState()); // NEW
        worker.start();
        System.out.println("State after start:  " + worker.getState()); // RUNNABLE

        Thread.sleep(50);
        System.out.println("State during sleep: " + worker.getState()); // TIMED_WAITING

        Thread.sleep(100);
        System.out.println("State during wait:  " + worker.getState()); // WAITING

        synchronized (lock) {
            lock.notify();
        }
        worker.join();
        System.out.println("State after death:  " + worker.getState()); // TERMINATED

        System.out.println("\n=== 2. Cooperative Interruption Protocol ===");
        Thread computeTask = new Thread(() -> {
            long count = 0;
            while (!Thread.currentThread().isInterrupted()) {
                count++;
            }
            System.out.println("Compute task gracefully acknowledged interruption after " + count + " iterations.");
        });
        computeTask.start();
        Thread.sleep(20);
        computeTask.interrupt();
        computeTask.join();

        System.out.println("\n=== 3. ThreadLocal in Pooled Threads (Memory Leak & Context Bleed) ===");
        ExecutorService pool = Executors.newFixedThreadPool(1);

        // Task 1: Sets context for User-A but forgets to remove()!
        pool.submit(() -> {
            userContext.set("User-A-Authentication-Token");
            System.out.println("Task 1 executed by " + Thread.currentThread().getName() + " -> Set: " + userContext.get());
        }).get();

        // Task 2: Executed on the SAME pooled thread without setting context
        pool.submit(() -> {
            String leakedContext = userContext.get();
            System.out.println("Task 2 executed by " + Thread.currentThread().getName() + " -> LEAKED CONTEXT FOUND: " + leakedContext);
        }).get();

        // Task 3: Best Practice with try-finally cleanup
        pool.submit(() -> {
            try {
                userContext.set("User-C-Authentication-Token");
                System.out.println("Task 3 running with clean context: " + userContext.get());
            } finally {
                userContext.remove(); // CRITICAL: Always remove in finally!
                System.out.println("Task 3 cleaned up context successfully.");
            }
        }).get();

        // Task 4: Verify context is now null
        pool.submit(() -> {
            System.out.println("Task 4 sees clean context: " + userContext.get());
        }).get();

        pool.shutdown();
    }
}
```

### Verified Real Output
```text
=== 1. Thread Lifecycle State Transitions ===
State before start: NEW
State after start:  RUNNABLE
State during sleep: TIMED_WAITING
State during wait:  WAITING
State after death:  TERMINATED

=== 2. Cooperative Interruption Protocol ===
Compute task gracefully acknowledged interruption after 67342088 iterations.

=== 3. ThreadLocal in Pooled Threads (Memory Leak & Context Bleed) ===
Task 1 executed by pool-1-thread-1 -> Set: User-A-Authentication-Token
Task 2 executed by pool-1-thread-1 -> LEAKED CONTEXT FOUND: User-A-Authentication-Token
Task 3 running with clean context: User-C-Authentication-Token
Task 3 cleaned up context successfully.
Task 4 sees clean context: null
```

---

## 7. Gotchas and Traps

### Trap 1: Swallowing `InterruptedException`
```java
try {
    Thread.sleep(1000);
} catch (InterruptedException e) {
    // Empty catch block: SWALLOWED!
}
```
**Why it bites**: When `InterruptedException` is thrown, the JVM **clears the interrupt flag**. If you catch it and do nothing, higher-level frameworks (like thread pool executors or shutdown hooks) have no idea an interruption was requested. The thread continues executing indefinitely. Always call `Thread.currentThread().interrupt()` to restore the flag.

### Trap 2: Context Bleeding Across HTTP Requests
In web servers (Spring MVC, Tomcat, Netty), incoming HTTP requests are handled by pooled worker threads.
If Request 1 sets a security context in `ThreadLocal` for Tenant A and crashes before clearing it, Request 2 (from Tenant B) scheduled on the same worker thread reads Tenant A's security context! This is a catastrophic multi-tenant security vulnerability.

### Trap 3: `Thread.interrupted()` vs `Thread.isInterrupted()`
- `Thread.currentThread().isInterrupted()`: Checks the status flag **without** modifying it.
- `Thread.interrupted()`: Checks the status flag AND **clears** it back to false!
Calling `Thread.interrupted()` twice consecutively returns `false` on the second call. Use `isInterrupted()` for condition loops.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: Standard thread model and `ThreadLocal` unchanged.
- **Java 19 / 20**: Project Loom introduced Virtual Threads and Scoped Values as preview features.
- **Java 21 (LTS)**: Virtual Threads finalized (JEP 444). `ScopedValue` introduced as preview (JEP 446).
- **Java 24 / 25 (LTS)**: `ScopedValue` finalized, providing an immutable, stack-confined alternative to `ThreadLocal` that operates with near-zero overhead on virtual threads.

---

## 9. Production Reality
1. **Thread Dumps During Outages (`jstack`)**:
   When an application hangs in production, run `jcmd <PID> Thread.print` or `jstack <PID>`. Look for thread states:
   - Thousands of threads in `BLOCKED`: Monitor lock contention on a single synchronized block.
   - Thousands in `WAITING (parking)`: Thread pool queue starvation or deadlocked AQS synchronizers.
   - High CPU with threads in `RUNNABLE`: An infinite loop or lock-free spin loop failing to terminate.
2. **Tomcat Metaspace Leaks**:
   Redeploying a WAR file in Tomcat without restarting the JVM frequently caused `OutOfMemoryError: Metaspace`. The culprit was almost always a third-party library storing a custom class in a `ThreadLocal` on Tomcat's HTTP worker threads. When the application unloaded, the worker threads still held strong references to the class's ClassLoader.

---

## 10. Trade-Offs and Decision Guide

| Criterion | Platform Thread | Virtual Thread (Java 21+) | `ThreadLocal` | `ScopedValue` (Java 21+) |
| :--- | :--- | :--- | :--- | :--- |
| **OS Mapping** | 1:1 Kernel thread | M:N Carrier thread | Bound to Thread instance | Bound to scope block |
| **Memory Cost** | ~1 MB stack | ~Few hundred bytes | Strong value reference | Immutable, garbage collected at scope exit |
| **Context Bleed Risk** | High in thread pools | Low (short-lived) | Extreme if `remove()` omitted | Zero (automatically unbound) |
| **Best Used For** | CPU-bound computations | High-concurrency I/O | Legacy framework integration | Modern request-scoped context |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **Name the 6 lifecycle states of a Java thread.**
   - *60-Second Spoken Answer*: "The six states defined in `Thread.State` are: `NEW` when initialized before calling start; `RUNNABLE` when executing or ready to execute; `BLOCKED` when waiting to acquire a synchronized monitor lock; `WAITING` when waiting indefinitely via wait, join, or park; `TIMED_WAITING` when waiting with a timeout like sleep or wait with milliseconds; and `TERMINATED` when execution completes."

2. **Why was `Thread.stop()` deprecated?**
   - *60-Second Spoken Answer*: "`Thread.stop()` was deprecated because it is inherently unsafe. It causes a thread to unlock all monitors that it has locked immediately, leaving shared objects in an inconsistent, corrupt state. If other threads access these corrupted objects, arbitrary and unpredictable bugs occur."

3. **What is the difference between `Thread.sleep()` and `Object.wait()`?**
   - *60-Second Spoken Answer*: "`Thread.sleep()` pauses the current thread for a specified duration without releasing any locks. `Object.wait()` must be called from inside a synchronized block, and it atomically releases the object monitor lock and places the thread into the object's wait-set until `notify()` or `notifyAll()` is called."

### Intermediate Questions
4. **How does cooperative thread interruption work in Java?**
   - *60-Second Spoken Answer*: "Java does not support preemptive cancellation. Calling `thread.interrupt()` sets a boolean interrupt flag. If the thread is blocked in an interruptible method like `sleep()` or `wait()`, the JVM clears the flag and throws `InterruptedException`. If the thread is running normal code, it must actively poll `Thread.currentThread().isInterrupted()` and exit cleanly."
   - *Deep Dive*: Explain why swallowing `InterruptedException` breaks pool shutdowns.

5. **Explain the internal structure of `ThreadLocal` and how it causes memory leaks.**
   - *60-Second Spoken Answer*: "`ThreadLocal` values are stored in a `ThreadLocalMap` inside each `Thread` instance. The map entries use `WeakReference` for keys, but strong references for values. In a thread pool, threads live forever. Even if the `ThreadLocal` key is garbage collected, the strong reference to the value remains rooted in the thread's map until the thread dies or `remove()` is explicitly invoked. This leaks memory and causes context bleed across tasks."
   - *Deep Dive*: Point to the verified output showing Task 2 reading Task 1's leaked token.

6. **What is `InheritableThreadLocal` and what danger does it carry in thread pools?**
   - *60-Second Spoken Answer*: "`InheritableThreadLocal` copies parent thread local values to child threads upon creation. In a thread pool, worker threads are created once during application startup. If a request creates an `InheritableThreadLocal`, pooled threads created later inherit that state, but existing pooled threads do not. This leads to erratic, non-deterministic bugs in pooled environments."

### Senior/Staff Questions
7. **What is `ScopedValue` in modern Java, and how does it solve `ThreadLocal` flaws?**
   - *60-Second Spoken Answer*: "`ScopedValue`, introduced in Java 21, is designed for structured concurrency. Unlike `ThreadLocal`, a `ScopedValue` is immutable and bounded to a specific code block (`ScopedValue.where(KEY, val).run(...)`). It cannot be modified during execution, carries zero risk of context bleeding across tasks, is automatically discarded when the scope block exits, and avoids memory overhead on virtual threads."

8. **What is the difference between `BLOCKED` and `WAITING` in a production thread dump?**
   - *60-Second Spoken Answer*: "`BLOCKED` means the thread is trying to enter or re-enter a `synchronized` block and is waiting for another thread to release that specific object monitor. `WAITING` means the thread called `Object.wait()`, `Thread.join()`, or `LockSupport.park()`. Notably, threads waiting for a `java.util.concurrent.locks.ReentrantLock` appear in thread dumps as `WAITING (parking)`, not `BLOCKED`."

9. **How would you architect a clean request-context lifecycle in a high-throughput Java microservice?**
   - *60-Second Spoken Answer*: "Wrap request execution in a strict `try-finally` block at the entry filter or interceptor. In the `try` block, bind request ID, security tokens, and tenant IDs to `ThreadLocal` or `ScopedValue`. In the `finally` block, unconditionally invoke `.remove()` on all thread-locals. In Java 21+, migrate to `ScopedValue` with virtual threads to guarantee zero-leak, immutable propagation."

10. **Why is there no `RUNNING` state in `java.lang.Thread.State`?**
    - *60-Second Spoken Answer*: "The JVM intentionally does not track whether a thread is actively executing instructions on a physical CPU core versus sitting in the OS scheduler's run-queue. CPU scheduling and core dispatching are entirely delegated to the operating system kernel (e.g., Linux CFS). A thread in `RUNNABLE` state could be crunching numbers on a core, waiting for its next OS time slice, or suspended inside a native socket I/O call. Tracking `RUNNING` inside the JVM would introduce prohibitive kernel-to-user-space synchronization overhead."

11. **What happens if an active daemon thread is executing a `finally` block when the last user thread terminates?**
    - *60-Second Spoken Answer*: "The `finally` block will NOT finish or may never run at all! The JVM process terminates immediately and abruptly the moment all non-daemon (user) threads finish executing. Daemon thread call stacks are abruptly discarded and their execution is cut off mid-instruction. Never perform critical transactional cleanups, database commits, or unbuffered file writes inside daemon threads without registering an explicit JVM shutdown hook."

12. **What is the exact difference between `Thread.interrupted()` and `Thread.currentThread().isInterrupted()`?**
    - *60-Second Spoken Answer*: "`Thread.interrupted()` is a static method that checks the interrupt status of the current thread AND resets (clears) the flag back to `false`. `thread.isInterrupted()` is an instance method that checks the interrupt status of the target thread without modifying the flag. Using `Thread.interrupted()` inside a polling condition loop will clear the flag on the first check, preventing downstream code from detecting the cancellation request."

13. **Why do threads waiting on `ReentrantLock.lock()` appear in thread dumps as `WAITING (parking)` instead of `BLOCKED`?**
    - *60-Second Spoken Answer*: "In the JVM specification, the `BLOCKED` state is strictly reserved for threads waiting to enter an intrinsic `synchronized` monitor lock. `ReentrantLock`, `CountDownLatch`, and `Semaphore` are implemented in pure Java on top of `AbstractQueuedSynchronizer` (AQS), which suspends waiting threads using `LockSupport.park()`. Consequently, threads queued for an explicit lock transition into `WAITING` (or `TIMED_WAITING`), never `BLOCKED`."

14. **How does `ThreadLocalMap` resolve hash collisions and what is 'heuristic expunction'?**
    - *60-Second Spoken Answer*: "Unlike `HashMap` which uses chained buckets and red-black trees, `ThreadLocalMap` is an open-addressing hash table that resolves collisions using **linear probing**. Keys are hashed using a Fibonacci multiplier (`0x61c88647`). During `get()`, `set()`, or `remove()`, if `ThreadLocalMap` encounters an entry where the weak key was garbage collected (`entry.get() == null`), it performs 'heuristic expunction' (`expungeStaleEntry`), nulling the strong value reference and rehashing subsequent elements until an empty slot is reached. However, if a pooled thread never calls `ThreadLocal` methods again, heuristic expunction never runs, leaving values permanently leaked."

15. **In an incident post-mortem, an application crashes with `OutOfMemoryError: unable to create native thread`, but heap usage is only 20%. What is happening and how do you resolve it?**
    - *60-Second Spoken Answer*: "The error is caused by native OS memory exhaustion, not Java heap starvation. Each Java platform thread consumes a default 1 MB off-heap virtual stack (`-Xss1m`) and an OS kernel thread. If the application creates unpooled threads (e.g., `new Thread()` per request), thousands of threads consume gigabytes of off-heap RAM or hit the OS process limit (`ulimit -u` on Linux). Solutions include bounding threads with a `ThreadPoolExecutor`, reducing stack size via `-Xss512k`, or migrating to Java 21 Virtual Threads which allocate lightweight continuations on the heap instead of 1 MB OS stacks."

16. **How does `UncaughtExceptionHandler` prevent silent thread death in asynchronous thread pools and background daemons?**
    - *60-Second Spoken Answer*: "When an unhandled checked or runtime exception is thrown inside a thread's `run()` method, standard Java threads print a brief trace to `System.err` and terminate silently. If tasks are submitted via `ExecutorService.submit()`, the exception is swallowed inside the `Future` until `get()` is called! By configuring `Thread.setDefaultUncaughtExceptionHandler()` or passing a custom `ThreadFactory` to thread pools, unhandled exceptions are routed to enterprise logging frameworks (e.g. SLF4J), triggering alerts before threads silently disappear."

17. **Why is declaring `ThreadLocal` as an instance field rather than `private static final` considered an anti-pattern?**
    - *60-Second Spoken Answer*: "Declaring `ThreadLocal` as an instance variable causes a new `ThreadLocal` key object to be created for every instance of the enclosing class. Each distinct key occupies a new entry slot in the executing thread's `ThreadLocalMap`, rapidly bloating the table and triggering linear probing collision clusters. Declaring it `private static final` ensures there is exactly one canonical key instance shared across the entire classloader, keeping `ThreadLocalMap` compact and performant."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Swallowed Interruption
```java
Thread t = new Thread(() -> {
    while (true) {
        try {
            Thread.sleep(500);
        } catch (InterruptedException e) {
            System.out.println("Interrupted!");
        }
    }
});
t.start();
Thread.sleep(100);
t.interrupt();
```
**Question**: Does the thread terminate after printing "Interrupted!"?
<details><summary>Solution</summary>
No! The thread continues looping forever. When <code>Thread.sleep()</code> catches the interrupt, the JVM clears the interrupt flag. Because the catch block does not call <code>Thread.currentThread().interrupt()</code> or <code>break</code>, the while loop never exits.
</details>

### Exercise 2: State After `join()`
```java
Thread t = new Thread(() -> {
    System.out.println("Running");
});
t.start();
t.join();
System.out.println(t.getState());
```
**Question**: What state does `t.getState()` return?
<details><summary>Solution</summary>
<code>TERMINATED</code>. Calling <code>join()</code> blocks the main thread until <code>t</code> has completely finished running and terminated.
</details>

### Exercise 3: Static `Thread.interrupted()` Clearing Status
```java
Thread.currentThread().interrupt();

// First call: checks and CLEARS interrupt status
boolean check1 = Thread.interrupted();
// Second call: flag was already cleared!
boolean check2 = Thread.interrupted();

System.out.println(check1 + " " + check2);
```
**Question**: What does this code print?
<details><summary>Solution</summary>
Output: <code>true false</code>. Static <code>Thread.interrupted()</code> returns the current thread's interrupt status AND clears it. The first call returns <code>true</code> and resets the flag to <code>false</code>. The second call immediately returns <code>false</code>.
</details>

### Exercise 4: Calling `run()` Instead of `start()`
```java
Thread t = new Thread(() -> {
    System.out.print(Thread.currentThread().getName() + " ");
});

t.run();   // Synchronous call on caller's thread!
t.start(); // Asynchronous call on new OS thread!
```
**Question**: What does this code print?
<details><summary>Solution</summary>
Output: <code>main Thread-0 </code> (or similar worker thread name). Calling <code>t.run()</code> executes the method synchronously inside the calling thread (<code>main</code>). Calling <code>t.start()</code> instructs the OS to schedule a brand-new platform thread (<code>Thread-0</code>), which then executes <code>run()</code> asynchronously.
</details>

### Exercise 5: Daemon Thread `finally` Block Execution
```java
Thread daemon = new Thread(() -> {
    try {
        Thread.sleep(5000);
    } catch (InterruptedException e) {
    } finally {
        System.out.println("Daemon finally executed");
    }
});
daemon.setDaemon(true);
daemon.start();

System.out.println("Main exiting");
```
**Question**: Will "Daemon finally executed" be printed when the main thread exits?
<details><summary>Solution</summary>
Output: Prints <code>Main exiting</code> and terminates immediately without printing <code>Daemon finally executed</code>! When all non-daemon (user) threads finish executing, the JVM halts immediately. Active daemon threads are killed mid-instruction; their call stacks are discarded without executing <code>finally</code> blocks!
</details>

---


## 13. Common Wrong Answers
- **Wrong**: *"Calling `thread.interrupt()` immediately kills the target thread."*
  **Correction**: Interruption is strictly cooperative. It only sets a flag or throws `InterruptedException` if the thread is in a blocking call. CPU-bound code must poll `Thread.currentThread().isInterrupted()`.
- **Wrong**: *"Because `ThreadLocalMap` entries use `WeakReference`, `ThreadLocal` values are automatically garbage collected."*
  **Correction**: Only the **key** is weakly referenced. The **value** is strongly referenced. If the thread lives forever in a pool, the value never gets collected until explicitly removed.

---

## 14. Revision Box
- The 6 thread states: `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, `TERMINATED`.
- Platform threads map 1:1 to OS kernel threads (~1 MB stack per thread).
- Interruption is cooperative; never swallow `InterruptedException` without restoring the flag.
- `ThreadLocalMap` holds strong references to values; always call `threadLocal.remove()` in a `finally` block.
- In thread pools, failure to clean `ThreadLocal` causes memory leaks and cross-request context bleeding.
- Java 21+ `ScopedValue` provides immutable, leak-free context propagation for virtual threads.

### 10-Item Rapid Recall Checklist
1. **6 Thread States**: `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, `TERMINATED` (accessible via `thread.getState()`).
2. **No RUNNING State**: JVM groups CPU-executing, run-queue waiting, and native socket I/O into `RUNNABLE`; the OS scheduler manages core dispatch.
3. **BLOCKED vs WAITING**: `BLOCKED` is strictly for `synchronized` monitor acquisition; `ReentrantLock` parking is recorded as `WAITING (parking)`.
4. **Cooperative Interruption**: Interruption never forcibly kills a thread; it sets a boolean flag that CPU loops must poll cooperatively.
5. **Restore Interrupted Flag**: Catching `InterruptedException` clears the flag; always restore it via `Thread.currentThread().interrupt()`.
6. **Static vs Instance Interrupted**: Static `Thread.interrupted()` checks AND clears the flag; instance `isInterrupted()` is a non-destructive read.
7. **Daemon Shutdown Trap**: When user threads finish, JVM halts immediately; `finally` blocks in running daemon threads DO NOT execute.
8. **Platform Thread Cost**: Each platform thread maps 1:1 to an OS thread with ~1 MB off-heap stack memory and microsecond context switching.
9. **ThreadLocalMap Weak Key / Strong Value**: Key is weakly referenced, but value is strongly referenced; in thread pools, values leak unless `remove()` is called in `finally`.
10. **ScopedValue Advantage**: Java 21 `ScopedValue` provides immutable, scope-bounded context propagation that automatically cleans up with zero leak risk.


---

## 15. Sources
- JLS Chapter 17: *Threads and Locks*
- Oracle Java Documentation: `java.lang.Thread` and `java.lang.ThreadLocal`
- Brian Goetz: *Java Concurrency in Practice*, Chapter 7: Cancellation and Shutdown
- JEP 444: *Virtual Threads* & JEP 446: *Scoped Values*
