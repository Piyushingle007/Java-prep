# 52. Deadlock, Livelock, Starvation, and Race Conditions

```text
Module: 05-concurrency
Difficulty: Advanced to Expert
Estimated Study Time: 55–70 minutes
Java Versions Covered: Java 8, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Concurrency Hazards: Coffman Deadlock Conditions, Total Lock Ordering, Livelock Recovery, and Race Condition Taxonomy
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.lang.management.ThreadMXBean`, `java.util.concurrent.locks.ReentrantLock`, `java.lang.System.identityHashCode`

---

## 2. Why Interviewers Ask This
Interviewers ask about deadlocks, livelocks, and race conditions because **production outages in distributed and multi-threaded systems are almost always caused by these failure modes**.
Junior developers think a race condition just means "threads running fast" and attempt to fix deadlocks by randomly adding more `synchronized` keywords or changing sleep timers.
Senior engineers can state the **4 Coffman conditions** from memory and explain how breaking **Circular Wait** via **Total Lock Ordering** mathematically guarantees that deadlock cannot occur. They know how to extract and parse thread dumps (`jstack`) during production freezes, how to recover from **Livelocks** using randomized exponential backoff (like Ethernet CSMA/CD), and how to classify race conditions into **Check-Then-Act** versus **Read-Modify-Write**.

Interviewers probe:
1. The 4 Coffman conditions and which condition is the most practical to break in application architecture.
2. The Total Lock Ordering algorithm (using entity IDs or `System.identityHashCode()` with tie-breaking locks).
3. The exact difference between Deadlock (threads suspended, 0% CPU) and Livelock (threads spinning, 100% CPU).
4. Extracting deadlocks programmatically using `ThreadMXBean`.
5. Classifying race conditions: Check-Then-Act vs Read-Modify-Write.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [05-concurrency/42-synchronization-and-monitors.md](42-synchronization-and-monitors.md): Object monitor acquisition and `BLOCKED` state.
  - [05-concurrency/44-locks-and-conditions.md](44-locks-and-conditions.md): Explicit lock timeouts (`tryLock`).
- **Related Guides**:
  - [01-jvm-internals/07-diagnostics-tools-and-profiling.md](../01-jvm-internals/07-diagnostics-tools-and-profiling.md): Thread dump forensics and `jstack` commands.
  - [05-concurrency/54-concurrency-interview-scenarios.md](54-concurrency-interview-scenarios.md): Deadlock-free Dining Philosophers.

---

## 4. Key Terms in Simple Words
- **Deadlock**: A situation where two or more threads are permanently blocked, each waiting for a lock held by the other.
- **Coffman Conditions**: The four necessary and sufficient conditions that must all be present simultaneously for a deadlock to occur.
- **Circular Wait**: A closed chain of threads where each thread holds a resource needed by the next thread in the cycle.
- **Total Lock Ordering**: A design technique that assigns a global strict ordering to all lock objects, forcing every thread to acquire locks in the exact same sequence.
- **Livelock**: A situation where threads actively change their states in response to each other, consuming CPU, but making zero functional progress.
- **Starvation**: When a thread is perpetually denied access to a shared resource because other greedy or higher-priority threads monopolize it.
- **Race Condition**: A flaw where the correctness of a program depends on the relative timing or interleaving of threads.
- **Thread Starvation Deadlock**: A deadlock that occurs when tasks in a thread pool block waiting for subtasks that are queued in the same pool, with no worker threads available to run them.
- **Cache-Line Bouncing**: A hardware performance degradation where CPU cores repeatedly invalidate each other's L1/L2 cache lines while competing for a single shared atomic variable or lock state.
- **Open Call**: The design practice of invoking methods on external objects or listeners outside of synchronized blocks to prevent cross-layer lock inversion deadlocks.
- **Identity Hash Collision Tie-Breaker**: A secondary global mutex acquired only when two distinct objects yield the exact same `System.identityHashCode()`, guaranteeing deterministic lock ordering.
- **Lock Striping**: A technique that partitions a single large data structure across multiple independent lock buckets to reduce per-lock contention.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine a narrow one-lane bridge:
- **Deadlock**: Car A drives onto the bridge from the West; Car B drives onto the bridge from the East. They meet in the middle, bumper to bumper. Neither driver can move forward, and neither driver will back up. Both turn off their engines and sit frozen forever (0% CPU).
- **Livelock**: Two polite pedestrians try to pass each other in a narrow hallway. Pedestrian 1 steps to the left; Pedestrian 2 steps to the same side. Both apologize and step to the right at the exact same time. Both step to the left again. They dance back and forth for 20 minutes: sweating, burning calories (100% CPU), but nobody takes a single step forward!
- **Starvation**: A quiet customer waits at a crowded bar. Aggressive, loud customers keep pushing in front of them. The bartender only serves the loud customers, and the quiet customer never gets a drink.

### 5.2 Plain-Language Idea
Deadlocks occur when locks are acquired in conflicting orders:
```java
// Thread 1
synchronized (lockA) {
    synchronized (lockB) { ... }
}

// Thread 2
synchronized (lockB) {
    synchronized (lockA) { ... } // DEADLOCK!
}
```
If Thread 1 grabs `lockA` and Thread 2 grabs `lockB` simultaneously, both threads hang forever.
The solution is never allowing threads to acquire locks in arbitrary orders.

### 5.3 Technical Definition: The 4 Coffman Conditions
Discovered by Edward G. Coffman Jr. in 1971, a deadlock **cannot occur** unless all four conditions hold:
1. **Mutual Exclusion**: Resources cannot be shared; only one thread can hold a resource at a time.
2. **Hold and Wait**: A thread holds at least one resource while waiting to acquire additional resources held by other threads.
3. **No Preemption**: Resources cannot be forcibly confiscated from a thread holding them; only the holding thread can release the resource voluntarily.
4. **Circular Wait**: A circular dependency exists: Thread $T_1$ waits for a lock held by $T_2$, which waits for $T_3$, which waits for $T_1$.

To prevent deadlocks, software architects target condition 4: **Break Circular Wait**.

```
+-----------------------------------------------------------------------------------+
|                        The Coffman Circular Wait Cycle                            |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                   [ Thread 1 ]  --- Holds Lock A ---> ( Lock A )                  |
|                         |                                  |                      |
|                      Waiting                             Wanted                   |
|                        For                                 By                     |
|                         v                                  v                      |
|                     ( Lock B ) <--- Holds Lock B ---  [ Thread 2 ]                |
|                                                                                   |
|   Both threads permanently BLOCKED in kernel mutex sleep (Deadlock!)             |
+-----------------------------------------------------------------------------------+
```

### 5.4 Under-the-Hood Internals

#### Total Lock Ordering Algorithm
To break the Circular Wait condition, enforce a strict global ordering on all locks:
If Lock $L_1 < L_2$, every thread in the system **must** acquire $L_1$ before $L_2$.
How do you order locks when objects have no natural ordering?
1. **Domain Identifiers**: For database entities (e.g. `Account`), sort by account primary key:
   ```java
   Account first = from.id < to.id ? from : to;
   Account second = from.id < to.id ? to : from;
   synchronized (first) {
       synchronized (second) { ... }
   }
   ```
2. **Memory Identity Hash Codes (`System.identityHashCode`)**:
   If domain IDs do not exist, use `System.identityHashCode(obj)`.
   If a hash collision occurs (extremely rare), use an auxiliary static "tie-breaking lock":
   ```java
   int hashA = System.identityHashCode(lockA);
   int hashB = System.identityHashCode(lockB);
   if (hashA < hashB) {
       synchronized (lockA) { synchronized (lockB) { ... } }
   } else if (hashB < hashA) {
       synchronized (lockB) { synchronized (lockA) { ... } }
   } else {
       // Hash collision tie-breaker!
       synchronized (tieLock) {
           synchronized (lockA) { synchronized (lockB) { ... } }
       }
   }
   ```

#### Concurrency Race Conditions Taxonomy
1. **Check-Then-Act**:
   A thread observes state $S$, verifies it satisfies a condition, and acts on it. However, between the check and the act, another thread modifies $S$:
   ```java
   if (map.containsKey(key)) {
       return map.get(key); // Hazard: another thread could have removed key!
   }
   ```
   *Solution*: Atomic operations like `map.computeIfAbsent(key, mappingFunction)`.
2. **Read-Modify-Write**:
   A thread reads a value, transforms it locally, and writes it back:
   ```java
   count++; // getfield, iadd, putfield
   ```
   *Solution*: Hardware atomic CAS (`AtomicInteger.incrementAndGet()`).

### 5.5 Thread Dump Anatomy: Diagnosing Deadlocks with `jstack` / `jcmd`

When a production JVM deadlocks, capturing a thread dump (`jcmd <PID> Thread.print` or `jstack <PID>`) reveals the exact circular dependency at the bottom of the dump:

```text
Found one Java-level deadlock:
=============================
"Worker-A-to-B":
  waiting to lock monitor 0x00007f9c28004580 (object 0x0000000712345678, a Account),
  which is held by "Worker-B-to-A"
"Worker-B-to-A":
  waiting to lock monitor 0x00007f9c28006790 (object 0x0000000712345688, a Account),
  which is held by "Worker-A-to-B"

Java stack information for the threads listed above:
===================================================
"Worker-A-to-B":
        at Bank.transfer(Bank.java:18)
        - waiting to lock <0x0000000712345678> (a Account)
        - locked <0x0000000712345688> (a Account)
"Worker-B-to-A":
        at Bank.transfer(Bank.java:18)
        - waiting to lock <0x0000000712345688> (a Account)
        - locked <0x0000000712345678> (a Account)
```

```mermaid
graph TD
    subgraph Cycle["Circular Wait Deadlock Cycle"]
        T1["Thread: Worker-A-to-B<br/>(State: BLOCKED)"]
        T2["Thread: Worker-B-to-A<br/>(State: BLOCKED)"]
        L1["Account A<br/>Lock 0x...688"]
        L2["Account B<br/>Lock 0x...678"]

        T1 -->|1. Holds Lock| L1
        T1 -.->|2. Waits for| L2
        T2 -->|3. Holds Lock| L2
        T2 -.->|4. Waits for| L1
    end
```

### 5.6 Livelock Collision Storm: The Mechanics of Symmetric Retries

Livelock occurs when contending threads repeatedly detect conflict, release acquired locks, and retry in synchronized lockstep:

```mermaid
sequenceDiagram
    autonumber
    participant T1 as Thread 1
    participant L1 as Lock A
    participant L2 as Lock B
    participant T2 as Thread 2

    T1->>L1: tryLock(A) -> SUCCEEDS
    T2->>L2: tryLock(B) -> SUCCEEDS
    
    T1->>L2: tryLock(B) -> FAILS (Held by T2)
    T2->>L1: tryLock(A) -> FAILS (Held by T1)
    
    Note over T1,T2: Both threads back off simultaneously!
    T1->>L1: unlock(A)
    T2->>L2: unlock(B)
    
    Note over T1,T2: Both sleep for fixed 10ms (Symmetric Retry)
    T1->>T1: sleep(10ms)
    T2->>T2: sleep(10ms)
    
    Note over T1,T2: Cycle repeats infinitely! 100% CPU burned, 0 progress.
    T1->>L1: tryLock(A) -> SUCCEEDS
    T2->>L2: tryLock(B) -> SUCCEEDS
```

**Remedy: Randomized Exponential Jitter**:
By replacing fixed retry delays with randomized backoff (`Thread.sleep(ThreadLocalRandom.current().nextInt(minDelay, maxDelay))`), thread synchronization symmetry is shattered. One thread retries slightly earlier, acquires both locks, and completes, allowing the second thread to succeed on its subsequent turn.

### 5.7 Thread Starvation Deadlock (Pool-Induced Deadlock)

Deadlocks can occur without **any** explicit `synchronized` or `ReentrantLock` monitors:

$$\text{Hazard Condition: } \text{Fixed Pool Workers } \le \text{Concurrent Parent Tasks}$$

When parent tasks dispatched to an `ExecutorService` submit child subtasks to the **same** thread pool and synchronously block on `.get()`:
1. Every available worker thread in the fixed pool picks up a parent task.
2. Each parent task submits a child task to the pool and calls `future.get()`.
3. The child tasks sit in the executor's work queue waiting for an idle worker thread.
4. Because all worker threads are permanently blocked in `.get()` waiting for the child tasks, no thread can ever pick up a child task.
5. The entire application deadlocks without any lock contention.

### 5.8 Hardware Lock Contention and Cache-Line Bouncing

When multiple CPU cores contend for the same lock variable or volatile atomic counter:
- Modern SMP hardware uses cache coherency protocols (MESI/MOESI).
- Whenever Core 1 writes to the lock word via an atomic `CMPXCHG`, it broadcasts an **Invalidate** message across the memory interconnect bus.
- Cores 2, 3, and 4 experience an L1/L2 cache-line invalidation and must stall their pipeline while reloading the 64-byte cache line over the memory bus.
- This continuous invalidation storm—termed **Cache-Line Bouncing**—saturates the CPU memory bus, causing throughput degradation that impacts completely unrelated threads on the same physical CPU socket.

---

## 6. Code Examples

### Standalone Verified Example: Total Lock Ordering and Deadlock Detection
Source: `examples/05-concurrency/deadlocks/DeadlockAndOrderingDemo.java`

```java
package com.interview.mastery.concurrency;

import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;

public class DeadlockAndOrderingDemo {

    static class Account {
        final int id;
        int balance;
        final Object lock = new Object();

        Account(int id, int balance) {
            this.id = id;
            this.balance = balance;
        }
    }

    public static void safeTransfer(Account from, Account to, int amount) {
        Account firstLock = from.id < to.id ? from : to;
        Account secondLock = from.id < to.id ? to : from;

        synchronized (firstLock.lock) {
            synchronized (secondLock.lock) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Deadlock Prevention via Total Lock Ordering ===");
        Account accA = new Account(101, 1000);
        Account accB = new Account(102, 1000);

        Thread t1 = new Thread(() -> {
            for (int i = 0; i < 5_000; i++) safeTransfer(accA, accB, 1);
        }, "Transfer-A-to-B");

        Thread t2 = new Thread(() -> {
            for (int i = 0; i < 5_000; i++) safeTransfer(accB, accA, 1);
        }, "Transfer-B-to-A");

        t1.start();
        t2.start();
        t1.join();
        t2.join();

        System.out.println("Transfers completed without deadlock!");
        System.out.println("Account A balance: " + accA.balance + ", Account B balance: " + accB.balance);

        System.out.println("\n=== 2. Programmatic Deadlock Detection via ThreadMXBean ===");
        ThreadMXBean bean = ManagementFactory.getThreadMXBean();
        long[] deadlocked = bean.findDeadlockedThreads();
        System.out.println("Deadlocked threads detected currently: " + (deadlocked == null ? "None (0)" : deadlocked.length));
    }
}
```

### Verified Real Output
```text
=== 1. Deadlock Prevention via Total Lock Ordering ===
Transfers completed without deadlock!
Account A balance: 1000, Account B balance: 1000

=== 2. Programmatic Deadlock Detection via ThreadMXBean ===
Deadlocked threads detected currently: None (0)
```

---

## 7. Gotchas and Traps

### Trap 1: Livelock in Retry Loops Without Random Backoff
When threads encounter contention, naive developers write retry loops:
```java
// LIVELOCK HAZARD:
while (true) {
    if (lockA.tryLock()) {
        if (lockB.tryLock()) {
            try { doWork(); break; }
            finally { lockB.unlock(); lockA.unlock(); }
        }
        lockA.unlock(); // Back off
    }
    Thread.sleep(10); // Synchronized lockstep retry!
}
```
If Thread 1 and Thread 2 start at the same time, both grab Lock A, both fail on Lock B, both release Lock A, sleep for 10ms, and repeat the exact same dance forever!
**Fix**: Introduce **Randomized Jitter Exponential Backoff**: `Thread.sleep(ThreadLocalRandom.current().nextInt(10, 50));`.

### Trap 2: Hidden Lock Ordering in Library Callbacks
Deadlocks frequently occur across third-party listeners:
```java
public synchronized void updateState() {
    this.state = newState;
    listener.onStateChanged(this); // ALIEN METHOD INVOCATION!
}
```
Invoking an "alien method" (a callback provided by another class) while holding an internal lock is a severe anti-pattern. If the listener tries to synchronize on its own lock and call back into your service, a hidden cycle occurs. Always execute listeners outside synchronized blocks (open calls).

---

## 8. Version Evolution (Java 8 to 25)
- **Java 5**: `ThreadMXBean.findDeadlockedThreads()` introduced to detect monitor and ownable synchronizer deadlocks programmatically.
- **Java 8**: `StampedLock` introduced optimistic reading, avoiding exclusive write locks that contribute to deadlocks.
- **Java 21 (LTS)**: Thread dumps via `jcmd <PID> Thread.dump_to_file -format=json` format thread dumps in JSON for automated deadlock detection pipelines.
- **Java 25 (LTS)**: Modern Loom continuations support deadlock detection tooling across virtual threads.

---

## 9. Production Reality
1. **Automated Health Check Deadlock Probes**:
   Production microservices expose an internal health check that periodically calls `ManagementFactory.getThreadMXBean().findDeadlockedThreads()`. If the returned array is non-null, the pod marks itself unhealthy (`livenessProbe = FAIL`), triggering Kubernetes to capture a diagnostic thread dump and restart the pod automatically.
2. **Open Calls Rule (Brian Goetz)**:
   In large enterprise frameworks, enforce the "Open Call" architecture rule: **never call methods in external classes while holding a lock**. Copy necessary state to local variables, release the lock, and invoke the external method lock-free.

---

## 10. Trade-Offs and Decision Guide

| Concurrency Hazard | CPU Utilization | Thread State | Best Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Deadlock** | 0% (Threads frozen) | `BLOCKED` or `WAITING` | Total Lock Ordering, `tryLock` timeouts |
| **Livelock** | High / 100% (Threads spinning)| `RUNNABLE` | Randomized Jitter Exponential Backoff |
| **Starvation** | Uneven across threads | Long periods in `WAITING` | Fair locks, FIFO queues, avoid thread priorities |
| **Race Condition** | Normal | `RUNNABLE` | Atomic CAS, immutable objects, proper locks |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is a deadlock in Java?**
   - *60-Second Spoken Answer*: "A deadlock is a concurrent failure state where two or more threads are permanently blocked, each holding a lock that the other thread needs, and waiting for the other thread to release it. Neither thread can proceed, and the application halts progress on those threads indefinitely."

2. **What is the difference between a deadlock and a livelock?**
   - *60-Second Spoken Answer*: "In a deadlock, threads are completely suspended (typically in BLOCKED or WAITING state) consuming 0% CPU while waiting for locks. In a livelock, threads are actively running (RUNNABLE) and consuming high CPU, but they repeatedly change their state in lockstep response to each other, making zero functional forward progress."

3. **What is thread starvation?**
   - *60-Second Spoken Answer*: "Thread starvation occurs when a runnable thread is perpetually denied access to CPU time or shared resources because other higher-priority or greedy threads monopolize access. Using non-fair locks or misconfigured thread priorities are common causes."

### Intermediate Questions
4. **Name the four Coffman conditions required for a deadlock.**
   - *60-Second Spoken Answer*: "The four Coffman conditions are: First, Mutual Exclusion: only one thread can hold a resource at a time. Second, Hold and Wait: a thread holds a resource while waiting for another. Third, No Preemption: resources cannot be forcibly confiscated. Fourth, Circular Wait: a closed circular chain of threads waiting for locks held by the next thread. All four must be present for a deadlock to exist."

5. **How does Total Lock Ordering prevent deadlocks?**
   - *60-Second Spoken Answer*: "Total Lock Ordering breaks the Circular Wait condition. By establishing a global, consistent order across all lockable resources—such as sorting account locks by account ID—every thread is forced to acquire locks in the exact same sequence. Because no thread can acquire Lock B before Lock A, a circular dependency cycle is mathematically impossible."
   - *Deep Dive*: Reference the verified `safeTransfer` demo where 10,000 bi-directional transfers ran with zero deadlocks.

6. **How can you detect deadlocks in a running production JVM?**
   - *60-Second Spoken Answer*: "First, take a thread dump using `jstack <PID>` or `jcmd <PID> Thread.print`. HotSpot automatically analyzes monitor and synchronizer graphs and prints 'Found one Java-level deadlock' with thread names and lock IDs. Second, programmatically using `ManagementFactory.getThreadMXBean().findDeadlockedThreads()` in an automated health check."

### Senior/Staff Questions
7. **What is an 'alien method' and why does invoking it inside a synchronized block cause deadlocks?**
   - *60-Second Spoken Answer*: "An alien method is any method whose behavior is unknown to your class—such as a plugin callback, listener, or overridable subclass method. If you call an alien method while holding an intrinsic lock, you yield control to outside code while holding your lock. If that external method acquires a secondary lock or calls back into another component that synchronizes on your class, a deadlock occurs. Always make 'open calls' by releasing locks before invoking callbacks."

8. **Explain the difference between Check-Then-Act and Read-Modify-Write race conditions.**
   - *60-Second Spoken Answer*: "Check-Then-Act occurs when a thread checks a condition (like `if (!map.containsKey(k))`) and then acts on it (`map.put(k, v)`), but another thread alters the state between the check and act. Read-Modify-Write occurs when a thread reads a value, performs a calculation, and writes it back (like `count++`), where concurrent reads cause lost updates. Check-Then-Act is fixed via atomic compound operations (`putIfAbsent`); Read-Modify-Write is fixed via hardware CAS (`AtomicInteger`)."

9. **How does randomized exponential backoff resolve livelocks in distributed retry mechanisms?**
   - *60-Second Spoken Answer*: "Livelocks persist because contending threads retry operations in identical or synchronized time intervals. By introducing randomized exponential backoff (multiplying the backoff window exponentially on each failure and picking a random delay within that window), the symmetry between threads is broken. One thread retries earlier, claims the resources, and completes, allowing the second thread to succeed on its next attempt."

10. **How can a deadlock occur between threads without ANY explicit `synchronized` or `Lock` blocks?**
    - *60-Second Spoken Answer*: "Known as Thread Starvation Deadlock or Pool-Induced Deadlock. If tasks running inside a fixed-size thread pool submit child subtasks to the exact same pool and synchronously block on `subtask.get()`, all worker threads become occupied waiting for subtasks that sit queued behind them. Because no worker thread is free to process the queue, the entire pool deadlocks without a single mutual exclusion lock."

11. **How do you parse and interpret a raw `jstack` / `jcmd` thread dump to identify a Java-level deadlock?**
    - *60-Second Spoken Answer*: "Look at the bottom of the thread dump for `'Found one Java-level deadlock:'`. HotSpot prints the thread names, their states (`BLOCKED (on object monitor)` or `WAITING (parking)`), the monitor memory addresses (`<0x...>` object hex IDs), and which thread currently holds each monitor. Trace the cycle: Thread A holds Lock 1 and waits for Lock 2, while Thread B holds Lock 2 and waits for Lock 1."

12. **What is cache-line bouncing and how does it degrade multi-core CPU throughput under high lock contention?**
    - *60-Second Spoken Answer*: "When multiple CPU cores repeatedly execute atomic CAS instructions on the same memory variable (like a lock word or volatile counter), the MESI cache-coherency protocol forces every writing core to broadcast an invalidation message across the memory bus. Other cores' L1/L2 caches are invalidated and must reload the 64-byte line from L3 cache or DRAM. This bus storm, called cache-line bouncing, consumes interconnect bandwidth and causes severe CPU stalls across all cores."

13. **How does `System.identityHashCode()` tie-breaking work when a hash collision occurs between two lockable objects?**
    - *60-Second Spoken Answer*: "`System.identityHashCode(obj)` returns the default memory-based hash code, which is not guaranteed to be strictly unique. If two distinct objects yield the exact same identity hash, you cannot determine safe ordering by hash alone. In that rare collision edge case, code must acquire a global static `tieBreakerLock` before acquiring both object locks in arbitrary order, ensuring only one thread can ever attempt to lock colliding pairs simultaneously."

14. **How does unfair lock handoff lead to thread starvation under extreme contention?**
    - *60-Second Spoken Answer*: "Non-fair `ReentrantLock` allows 'barging': when an active thread releases the lock, a newly arriving thread running on another CPU core can immediately acquire it via CAS without waiting in the AQS queue. If the lock is under continuous heavy contention, queued threads that are parked on the OS wait queue may never get scheduled because newly arriving threads continually steal the lock, resulting in indefinite thread starvation."

15. **What is the architectural difference between a Resource Deadlock and a Lock Deadlock?**
    - *60-Second Spoken Answer*: "A Lock Deadlock involves mutual exclusion primitives (`synchronized`, `ReentrantLock`) blocking threads in `BLOCKED` or `WAITING` state, detectable by `ThreadMXBean`. A Resource Deadlock occurs at higher architectural layers—such as connection pools, thread pools, or distributed semaphore permits—where threads wait in `TIMED_WAITING` for scarce resources. `ThreadMXBean.findDeadlockedThreads()` cannot detect resource deadlocks because no JVM-level monitor cycles exist."

16. **How do you structure an 'Open Call' architecture to prevent cross-service lock ordering inversions?**
    - *60-Second Spoken Answer*: "An 'Open Call' means calling external methods, listeners, or foreign services with NO locks held. If a method needs to mutate internal state and notify a listener, it performs the internal update inside a `synchronized` or lock block, saves any needed data to local stack variables, releases the lock, and then calls `listener.notify(data)`. This eliminates circular lock dependencies between independent architectural components."

17. **How does Java 21's Virtual Thread pinning interact with deadlock and carrier thread starvation?**
    - *60-Second Spoken Answer*: "When a virtual thread executes a blocking operation inside a `synchronized` block in Java 21, it 'pins' its underlying OS carrier thread. If multiple virtual threads become pinned on mutually dependent resources, all carrier threads in the `ForkJoinPool` carrier pool become frozen. This causes JVM-wide thread starvation deadlock because even unpinned virtual threads cannot find a carrier thread to run on. Migrating to `ReentrantLock` allows virtual threads to unmount cleanly, preventing carrier starvation."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Deadlock in Simple Transfer
```java
class Bank {
    public void transfer(Account from, Account to, int amt) {
        synchronized (from) {
            synchronized (to) {
                from.debit(amt);
                to.credit(amt);
            }
        }
    }
}
```
**Question**: Under what circumstances will this deadlock?
<details><summary>Solution</summary>
It deadlocks if Thread 1 calls <code>transfer(accA, accB, 100)</code> while Thread 2 concurrently calls <code>transfer(accB, accA, 50)</code>. Thread 1 locks accA and waits for accB; Thread 2 locks accB and waits for accA. The fix is Total Lock Ordering: sort accounts by ID before synchronizing.
</details>

### Exercise 2: Check-Then-Act Race Condition
```java
Map<String, String> cache = new ConcurrentHashMap<>();
public String getOrCreate(String key) {
    if (!cache.containsKey(key)) {
        cache.put(key, expensiveLoad(key));
    }
    return cache.get(key);
}
```
**Question**: What is the bug?
<details><summary>Solution</summary>
This is a <strong>check-then-act race condition</strong>. Even though <code>ConcurrentHashMap</code> is thread-safe, the compound operation is not atomic. If two threads call <code>getOrCreate("A")</code> simultaneously when empty, both pass the check and both execute <code>expensiveLoad("A")</code>. The fix is: <code>return cache.computeIfAbsent(key, this::expensiveLoad);</code>.
</details>

### Exercise 3: Alien Method Invocation Deadlock
```java
class OrderService {
    private final List<OrderListener> listeners = new ArrayList<>();
    private final Object lock = new Object();

    public void completeOrder(Order order) {
        synchronized (lock) {
            order.setStatus(OrderStatus.COMPLETED);
            for (OrderListener listener : listeners) {
                listener.onOrderCompleted(order); // Alien method call holding internal lock!
            }
        }
    }
}
```
**Question**: How can this innocent listener notification trigger a fatal deadlock in production?
<details><summary>Solution</summary>
<b>Cross-component lock inversion deadlock!</b>
Thread 1 calls <code>completeOrder()</code>, acquiring <code>lock</code>, and invokes <code>listener.onOrderCompleted()</code>. The listener implementation (e.g. <code>AuditService</code>) acquires its own lock (<code>auditLock</code>).
Simultaneously, Thread 2 calls <code>AuditService.auditAll()</code>, which acquires <code>auditLock</code> and calls <code>orderService.getOrderStatus()</code>, which attempts to acquire <code>lock</code>.
Thread 1 holds <code>lock</code> waiting for <code>auditLock</code>; Thread 2 holds <code>auditLock</code> waiting for <code>lock</code>. Deadlock!
<br/><b>Fix (Open Call)</b>: Make a defensive snapshot of listeners, release the lock, and invoke callbacks outside the synchronized block:
<pre><code>List&lt;OrderListener&gt; snapshot;
synchronized (lock) {
    order.setStatus(OrderStatus.COMPLETED);
    snapshot = new ArrayList&lt;&gt;(listeners);
}
for (OrderListener l : snapshot) l.onOrderCompleted(order); // Open call!</code></pre>
</details>

### Exercise 4: Thread Starvation Deadlock in Fixed Thread Pool
```java
ExecutorService pool = Executors.newFixedThreadPool(2);

public Future<String> processBatch(String input) {
    return pool.submit(() -> {
        Future<String> subtask = pool.submit(() -> transform(input));
        return subtask.get(); // Blocking wait on child task in same pool!
    });
}

// Main:
processBatch("A");
processBatch("B");
```
**Question**: What happens when both `processBatch("A")` and `processBatch("B")` run concurrently?
<details><summary>Solution</summary>
<b>Permanent Pool-Induced Deadlock!</b>
The fixed thread pool has exactly 2 worker threads. Both workers pick up the outer parent tasks ("A" and "B").
Both workers submit a child task to the pool and immediately block waiting on <code>subtask.get()</code>.
Both child tasks sit in the unbounded task queue waiting for an idle worker thread.
Because both worker threads are permanently blocked waiting for the child tasks to complete, no thread is available to run the child tasks. The pool hangs indefinitely with 0% CPU consumption without any locks involved!
<br/><b>Rule</b>: Never block on tasks submitted to the same thread pool.
</details>

### Exercise 5: Livelock Storm with Fixed Retry Interval
```java
ReentrantLock lockA = new ReentrantLock();
ReentrantLock lockB = new ReentrantLock();

void workerLoop(ReentrantLock first, ReentrantLock second) throws Exception {
    while (true) {
        if (first.tryLock()) {
            try {
                if (second.tryLock()) {
                    try { doWork(); return; }
                    finally { second.unlock(); }
                }
            } finally {
                first.unlock(); // Back off
            }
        }
        Thread.sleep(20); // Fixed 20ms retry sleep!
    }
}
```
**Question**: Why does this code cause 100% CPU burn with zero completed jobs when run by two threads in opposite order?
<details><summary>Solution</summary>
<b>Symmetric Livelock!</b>
Thread 1 holds A, fails on B, releases A, and sleeps 20ms. Thread 2 holds B, fails on A, releases B, and sleeps 20ms.
Because both sleep for the exact same duration, they wake up simultaneously, repeat the collision, release, and sleep again in endless lockstep.
<br/><b>Fix</b>: Add randomized exponential jitter:
<pre><code>long delay = ThreadLocalRandom.current().nextLong(10, 50);
Thread.sleep(delay);</code></pre>
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"Adding more synchronized blocks solves all race conditions."*
  **Correction**: Adding uncoordinated synchronized blocks introduces severe deadlock hazards and destroys performance without fixing race conditions if locks are acquired on different objects.
- **Wrong**: *"Livelock means threads are dead and frozen."*
  **Correction**: In livelock, threads are actively running and burning CPU cycles at 100% utilization. They are not frozen; they are simply trapped in an endless reactive loop.

---

## 14. Revision Box
- The 4 Coffman conditions: Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait.
- Break Circular Wait using Total Lock Ordering (sort by ID or `System.identityHashCode`).
- Deadlock = 0% CPU, threads BLOCKED.
- Livelock = 100% CPU, threads RUNNABLE but trapped in reactive retries; fix with randomized backoff.
- Starvation = Thread perpetually denied CPU access; fix with fair locks and FIFO queues.
- Race conditions: Check-Then-Act (`computeIfAbsent`) vs Read-Modify-Write (CAS / `AtomicInteger`).
- Detect deadlocks via `jstack` or programmatic `ThreadMXBean.findDeadlockedThreads()`.

### 10-Item Rapid Recall Checklist
1. **Four Coffman Conditions**: Mutual Exclusion (non-shareable), Hold & Wait (retaining lock while asking for another), No Preemption (cannot forcibly strip locks), Circular Wait ($T_1 \to L_2 \to T_2 \to L_1$). Deadlock is structurally impossible if any one condition is broken.
2. **Total Lock Ordering**: The primary defense against circular wait. Sort lock acquisition order globally (by unique entity ID, DB primary key, or `System.identityHashCode` tie-breaking) before locking.
3. **Timed Try-Lock Prevention**: Break the "Hold & Wait" condition by using `ReentrantLock.tryLock(timeout, unit)`. If the second lock cannot be acquired within the timeout, release the first lock, back off, and retry.
4. **Livelock & Randomized Backoff**: Threads in livelock are RUNNABLE and consume 100% CPU executing reactive retries. Always introduce randomized exponential jitter (e.g. `ThreadLocalRandom.current().nextLong(min, max)`) to break deterministic symmetry.
5. **Thread Starvation & Fair Locks**: Starvation occurs when greedy threads monopolize CPU time or locks. Mitigate using `new ReentrantLock(true)` (strict FIFO acquisition in AQS) and fair blocking queues, balancing fairness against throughput overhead.
6. **Thread Pool Starvation Deadlock**: If tasks in a bounded thread pool synchronously block waiting for child tasks submitted to the same pool, all threads become exhausted waiting on queued subtasks, creating an unrecoverable 0% CPU lockup without locks.
7. **Production Thread Dump Diagnosis**: Capture thread dumps using `jcmd <PID> Thread.print` or `jstack -l <PID>`. Search for `"Found one Java-level deadlock:"` showing cyclic `waiting to lock <0x...>` held by other blocked threads.
8. **Programmatic Deadlock Detection**: Use `ManagementFactory.getThreadMXBean().findDeadlockedThreads()` (monitors and ownable synchronizers) or `findMonitorDeadlockedThreads()` in watchdog health checks.
9. **Race Condition Archetypes**: Check-Then-Act (time-of-check to time-of-use race; fix with atomic `computeIfAbsent` or locks) vs Read-Modify-Write (loss of update; fix with hardware CAS `AtomicInteger` or `LongAdder`).
10. **Open Calls Pattern**: Never invoke alien/foreign methods (listeners, callbacks, external service calls) while holding an internal lock. Take a defensive snapshot of state or listeners under lock, release the lock, and invoke the alien call outside the synchronized block.

---

## 15. Sources
- Edward G. Coffman Jr., Michael J. Elphick, Arie Shoshani: *System Deadlocks* (Computing Surveys)
- Brian Goetz: *Java Concurrency in Practice*, Chapter 10: Avoiding Liveness Hazards
- Oracle Java Documentation: `java.lang.management.ThreadMXBean`
