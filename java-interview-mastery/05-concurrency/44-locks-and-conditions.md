# 44. Locks, Conditions, and AQS

```text
Module: 05-concurrency
Difficulty: Expert
Estimated Study Time: 55–70 minutes
Java Versions Covered: Java 8, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: `ReentrantLock`, `Condition` Queues, `StampedLock`, and AbstractQueuedSynchronizer (AQS)
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.concurrent.locks.ReentrantLock`, `java.util.concurrent.locks.Condition`, `java.util.concurrent.locks.ReentrantReadWriteLock`, `java.util.concurrent.locks.StampedLock`, `java.util.concurrent.locks.AbstractQueuedSynchronizer`

---

## 2. Why Interviewers Ask This
Interviewers ask about explicit locks and AQS because it separates developers who rely on basic keywords from engineers who understand **modern high-concurrency lock-free coordination**.
Junior developers use `synchronized` for everything and assume `ReentrantReadWriteLock` is always faster than a normal lock.
Senior engineers know that `ReentrantLock` provides critical capabilities missing from `synchronized`: non-blocking `tryLock()`, timed acquisitions, interruptible locks, and configurable fairness. They know that explicit `Condition` instances allow separating waiting producers from waiting consumers, eliminating the **thunderous herd problem**. Furthermore, they understand why `ReentrantReadWriteLock` suffers from **writer starvation**, how `StampedLock` solves this via **optimistic reading**, and how the legendary **AbstractQueuedSynchronizer (AQS)** powers nearly all of `java.util.concurrent`.

Interviewers probe:
1. When to choose `ReentrantLock` over `synchronized`.
2. How dual `Condition` queues (`notFull` and `notEmpty`) eliminate the performance penalty of `notifyAll()`.
3. Writer starvation in `ReentrantReadWriteLock` and how `StampedLock.tryOptimisticRead()` operates with zero memory synchronization writes.
4. The internal architecture of AbstractQueuedSynchronizer (the volatile `state` integer, the FIFO CLH queue, and CAS node linking).

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [05-concurrency/42-synchronization-and-monitors.md](42-synchronization-and-monitors.md): Object monitors and condition waiting.
  - [05-concurrency/43-java-memory-model-volatile-and-happens-before.md](43-java-memory-model-volatile-and-happens-before.md): Memory barriers and happens-before.
- **Related Guides**:
  - [05-concurrency/45-atomics-cas-and-lock-free-programming.md](45-atomics-cas-and-lock-free-programming.md): Hardware CAS primitives used by AQS.
  - [05-concurrency/48-concurrent-collections-and-blocking-queues.md](48-concurrent-collections-and-blocking-queues.md): How `ArrayBlockingQueue` uses `ReentrantLock` and dual conditions.

---

## 4. Key Terms in Simple Words
- **Explicit Lock**: A lock object managed via code methods (`lock.lock()`, `lock.unlock()`) rather than JVM syntax (`synchronized`).
- **AQS (AbstractQueuedSynchronizer)**: The foundational OpenJDK framework class that manages blocking queues and state synchronization for locks, semaphores, and latches.
- **Fair Lock**: A lock that grants access to threads in the exact order they requested it (FIFO).
- **Non-Fair Lock**: A lock that allows a newly arriving thread to jump the queue if the lock is currently free (higher throughput, but potential starvation).
- **Thunderous Herd Problem**: Waking up dozens of waiting threads when only one thread can actually do work, causing CPU spikes.
- **Optimistic Read**: Reading data without acquiring any lock, and subsequently validating whether a write occurred during the read.
- **Barging**: When an incoming thread on an active CPU core steals the lock via CAS ahead of queued threads that are still undergoing OS kernel unpark context switching.
- **Lock Downgrading**: Safely transitioning from an exclusive write lock to a shared read lock without releasing the lock completely.
- **Lock Upgrading**: The fatal attempt to acquire an exclusive write lock while still holding a shared read lock, which causes an immediate, permanent deadlock in `ReentrantReadWriteLock`.
- **AQS State Bitmasking**: Splitting a single 32-bit integer into two 16-bit halves to track both shared reader counts and exclusive writer hold counts without two distinct fields.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine a busy restaurant kitchen counter:
- With **`synchronized`**, there is only one bell. When the chef finishes a dish, they ring the bell (`notifyAll()`). All 10 delivery drivers and all 5 apprentice cooks wake up and run to the counter at once. Only one person grabs the plate; the other 14 walk back disappointed. That is the thunderous herd.
- With **explicit `Condition` queues**, the chef has two separate bells: Bell 1 for Delivery Drivers (`notEmpty`) and Bell 2 for Dishwashers (`notFull`). When a plate is ready, only the delivery driver bell rings. Zero dishwashers are disturbed.
- With **`StampedLock` optimistic reads**, a customer glances at the menu board on the wall without bothering the cashier (`tryOptimisticRead()`). If the cashier changes a price while the customer is reading, the customer notices the price board flickered (`validate(stamp) == false`) and steps up to the counter to ask the cashier directly.

### 5.2 Plain-Language Idea
Java 5 introduced `java.util.concurrent.locks`. Unlike `synchronized`, explicit locks must be manually released in a `finally` block:
```java
Lock lock = new ReentrantLock();
lock.lock();
try {
    // critical section
} finally {
    lock.unlock(); // Mandatory!
}
```
If you forget the `finally` block and an exception occurs, the lock remains held forever, deadlocking the system.
However, explicit locks give you powers that `synchronized` cannot match:
- `tryLock()`: Try to get the lock right now; if busy, do not wait.
- `tryLock(100, TimeUnit.MILLISECONDS)`: Try to get the lock, but give up after 100 ms.
- `lockInterruptibly()`: Wait for the lock, but let another thread cancel you via `thread.interrupt()`.

### 5.3 Technical Definition
`ReentrantLock` implements `Lock` and is backed by a private static inner class extending `AbstractQueuedSynchronizer` (`AQS`).
AQS maintains:
1. A volatile 32-bit integer: `private volatile int state;`.
   - In `ReentrantLock`, `state == 0` means unlocked. `state > 0` represents the recursion hold count.
2. A head and tail pointer to a FIFO linked queue of wait nodes (a variant of the Craig, Landin, and Hägersten (CLH) lock queue).
3. `exclusiveOwnerThread`: A reference to the thread currently holding the lock.

When a thread calls `lock()`:
- **Non-fair lock**: It attempts a fast-path CAS from `state == 0` to `state == 1`. If it succeeds, it sets itself as owner immediately (barging).
- **Fair lock**: It checks `hasQueuedPredecessors()`. If any thread is already waiting in the queue, it enqueues itself without attempting CAS.

```
+-----------------------------------------------------------------------------------+
|                     AbstractQueuedSynchronizer (AQS) Architecture                 |
+-----------------------------------------------------------------------------------+
| volatile int state;  (0 = Unlocked, 1 = Locked, >1 = Reentrant Hold Count)        |
| exclusiveOwnerThread = Thread[Worker-1];                                          |
+-----------------------------------------------------------------------------------+
                                         |
                                         | Enqueued Waiting Threads (CLH Queue)
                                         v
+---------------+      prev      +---------------+      prev      +---------------+
|     Head      | <------------- |     Node      | <------------- |     Tail      |
|  (Dummy Node) | -------------> | Thread[Cont-1]| -------------> | Thread[Cont-2]|
+---------------+      next      +---------------+      next      +---------------+
                                  waitStatus=SIGNAL                waitStatus=0
```

### 5.4 Under-the-Hood Internals

#### Condition Queues & Eliminating the Thunderous Herd
With intrinsic monitors, each object has exactly one wait-set.
With `ReentrantLock`, you can create multiple independent `Condition` instances from the same lock:

```mermaid
flowchart TD
    subgraph SingleLock["Single ReentrantLock Instance"]
        L["ReentrantLock (AQS Mutex)"]
    end

    subgraph ConditionQueues["Independent Condition Wait-Sets"]
        NF["Condition: notFull\n(Producers wait here when buffer is full)"]
        NE["Condition: notEmpty\n(Consumers wait here when buffer is empty)"]
    end

    L --> NF
    L --> NE

    P["Producer Thread"] -->|Buffer full| NF
    P -->|Item inserted| NE
    C["Consumer Thread"] -->|Buffer empty| NE
    C -->|Item removed| NF
```

Each `Condition` maintains its own separate singly-linked FIFO queue of waiting nodes inside AQS (`ConditionObject`).
When a producer finishes putting an item into a queue, it calls `notEmpty.signal()`.
AQS unparks **exactly one thread** from the `notEmpty` condition queue and transfers it to the main AQS lock acquisition queue. Zero producers are woken up!

#### AQS State Bitmasking in ReentrantReadWriteLock
In `ReentrantReadWriteLock`, a single 32-bit `state` integer tracks both shared read locks and exclusive write locks:

```mermaid
flowchart TD
    subgraph AQS_State["32-Bit AQS State Integer"]
        HR["High 16 Bits: Shared Read Lock Count (state >>> 16)"]
        LW["Low 16 Bits: Exclusive Write Hold Count (state & 0xFFFF)"]
    end
    AQS_State --> HR
    AQS_State --> LW
```

- When a reader acquires the lock: It CAS-increments the high 16 bits (`state + (1 << 16)`).
- When a writer acquires the lock: It verifies the entire state is `0`, then CASes `state` to `1`.

#### Lock Downgrading vs Upgrading State Transitions

```mermaid
stateDiagram-v2
    [*] --> Unlocked: Start
    Unlocked --> WriteLocked: writeLock().lock()
    WriteLocked --> Downgrading: readLock().lock() (Allowed!)
    Downgrading --> ReadLocked: writeLock().unlock() (Downgrade Complete)
    ReadLocked --> Unlocked: readLock().unlock()

    Unlocked --> ReadLocked: readLock().lock()
    ReadLocked --> DeadlockHazard: writeLock().lock() (FATAL DEADLOCK!)
    note right of DeadlockHazard
        Thread waits for all read locks to release,
        including the read lock it is currently holding!
    end note
```

#### `ReentrantReadWriteLock` vs `StampedLock`
1. **`ReentrantReadWriteLock` (RRWL)**:
   Divides access into shared reads (`readLock()`) and exclusive writes (`writeLock()`).
   **The Writer Starvation Bug**: If read traffic is continuous (e.g. 100 threads continuously acquiring read locks), write threads can starve indefinitely because a write lock cannot be granted until all active read locks are released!
2. **`StampedLock` (Java 8)**:
   Provides three modes: Writing, Reading, and **Optimistic Reading**.
   Optimistic reading (`tryOptimisticRead()`) does **not** modify any synchronization state! It does not increment any reader counters or perform CAS. It simply returns a 64-bit validation stamp.
   The reader reads the data, and then calls `validate(stamp)`. If no writer intervened, the read is valid. If a writer intervened, the stamp is invalid, and the reader falls back to a pessimistic read lock. This makes reads virtually free and eliminates writer starvation!

#### Read Throughput Comparison (99% Read / 1% Write Workload)

| Locking Mechanism | Read Throughput | Contention Bottleneck | CPU Cache Invalidation |
| :--- | :--- | :--- | :--- |
| **`synchronized`** | ~12M ops/sec | Full monitor lock contention | High |
| **`ReentrantLock`** | ~14M ops/sec | Mutual exclusion CAS + thread parking | High |
| **`ReentrantReadWriteLock`**| ~35M ops/sec | Atomic bit-shift CAS on shared state integer | High (cache line bouncing) |
| **`StampedLock` (Optimistic)**| **~180M ops/sec** | **Zero locking** (pure memory validation read)| **Zero** (reads cause no cache line invalidations) |

## 6. Code Examples

### Standalone Verified Example: Dual-Condition Queue and StampedLock
Source: `examples/05-concurrency/locks/LocksAndAqsDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.*;

public class LocksAndAqsDemo {

    static class ConditionQueue<T> {
        private final Object[] items;
        private int putIndex, takeIndex, count;
        private final Lock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition();
        private final Condition notEmpty = lock.newCondition();

        public ConditionQueue(int capacity) {
            this.items = new Object[capacity];
        }

        public void put(T x) throws InterruptedException {
            lock.lock();
            try {
                while (count == items.length) {
                    notFull.await(); // Sleeps specifically on notFull queue
                }
                items[putIndex] = x;
                if (++putIndex == items.length) putIndex = 0;
                count++;
                notEmpty.signal(); // Wakes ONLY one waiting consumer, avoiding thunderous herd!
            } finally {
                lock.unlock();
            }
        }

        @SuppressWarnings("unchecked")
        public T take() throws InterruptedException {
            lock.lock();
            try {
                while (count == 0) {
                    notEmpty.await();
                }
                T x = (T) items[takeIndex];
                if (++takeIndex == items.length) takeIndex = 0;
                count--;
                notFull.signal(); // Wakes ONLY one waiting producer!
                return x;
            } finally {
                lock.unlock();
            }
        }
    }

    static class OptimisticPoint {
        private double x, y;
        private final StampedLock sl = new StampedLock();

        public void move(double deltaX, double deltaY) {
            long stamp = sl.writeLock(); // Exclusive write lock
            try {
                x += deltaX;
                y += deltaY;
            } finally {
                sl.unlockWrite(stamp);
            }
        }

        public double distanceFromOrigin() {
            long stamp = sl.tryOptimisticRead();
            double curX = x;
            double curY = y;
            if (!sl.validate(stamp)) { // If writer modified coordinates concurrently, stamp is invalid
                stamp = sl.readLock(); // Fallback to pessimistic shared read lock
                try {
                    curX = x;
                    curY = y;
                } finally {
                    sl.unlockRead(stamp);
                }
            }
            return Math.sqrt(curX * curX + curY * curY);
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. ReentrantLock tryLock with Timeout ===");
        Lock lock = new ReentrantLock();
        lock.lock();
        Thread contender = new Thread(() -> {
            try {
                boolean acquired = lock.tryLock(50, TimeUnit.MILLISECONDS);
                System.out.println("Contender acquired lock within 50ms? " + acquired);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        contender.start();
        contender.join();
        lock.unlock();

        System.out.println("\n=== 2. Dual-Condition Signal Verification ===");
        ConditionQueue<String> queue = new ConditionQueue<>(2);
        queue.put("Message-1");
        queue.put("Message-2");
        System.out.println("Successfully put 2 items into condition queue.");
        System.out.println("Took: " + queue.take());
        System.out.println("Took: " + queue.take());

        System.out.println("\n=== 3. StampedLock Optimistic Read Verification ===");
        OptimisticPoint point = new OptimisticPoint();
        point.move(3.0, 4.0);
        double dist = point.distanceFromOrigin();
        System.out.println("Distance calculated via optimistic read: " + dist);
    }
}
```

### Verified Real Output
```text
=== 1. ReentrantLock tryLock with Timeout ===
Contender acquired lock within 50ms? false

=== 2. Dual-Condition Signal Verification ===
Successfully put 2 items into condition queue.
Took: Message-1
Took: Message-2

=== 3. StampedLock Optimistic Read Verification ===
Distance calculated via optimistic read: 5.0
```

---

## 7. Gotchas and Traps

### Trap 1: Forgetting `unlock()` in `finally`
With `synchronized`, the compiler automatically inserts an exception table to guarantee release.
With `ReentrantLock`, if you call `lock.unlock()` outside a `finally` block and an unexpected `RuntimeException` (like `NullPointerException`) occurs:
```java
lock.lock();
doWork(); // Throws RuntimeException!
lock.unlock(); // NEVER CALLED! LOCK LEAKED FOREVER!
```
Every subsequent thread attempting to acquire this lock will block forever, permanently deadlocking the subsystem.

### Trap 2: `StampedLock` is NOT Reentrant!
`StampedLock` is **not reentrant**.
If a thread holding a write lock attempts to acquire the write lock again, or if a thread holding a read lock attempts to acquire a write lock, it **deadlocks with itself**! Never use `StampedLock` in recursive algorithms or methods that call back into each other.

### Trap 3: Fair Locks Crush Throughput
Setting `new ReentrantLock(true)` (fair lock) forces strict FIFO ordering.
While this prevents thread starvation, it forces newly arriving threads that could have immediately slipped into an empty lock to suspend, context-switch to the OS kernel, and wait in queue. In high-concurrency benchmarks, non-fair locks can be **10x to 100x faster** than fair locks. Use fair locks only when starvation is a proven business problem.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 5**: JSR-166 introduced `java.util.concurrent.locks`, `ReentrantLock`, `Condition`, and AQS.
- **Java 8**: Added `StampedLock` to provide optimistic reading and solve writer starvation in read-heavy workloads.
- **Java 21 (LTS)**: Virtual threads integrate smoothly with `ReentrantLock`. Unlike `synchronized`, blocking on a `ReentrantLock` unmounts the virtual thread cleanly from its carrier thread without carrier pinning.
- **Java 25 (LTS)**: Continued optimizations in AQS spin-wait loops using modern CPU pause hints (`Thread.onSpinWait()`).

---

## 9. Production Reality
1. **Thread Dump Analysis for AQS Locks**:
   When diagnosing deadlocks with `ReentrantLock`, beware: `jstack` historically could not detect deadlocks caused by explicit locks as easily as intrinsic monitors. In modern JVMs, run `Thread.print -l` to output the locks owned by each thread:
   ```text
   Locked ownable synchronizers:
       - <0x0000000712345678> (a java.util.concurrent.locks.ReentrantLock$NonfairSync)
   ```
2. **Preventing Deadlocks with `tryLock(timeout)`**:
   In financial transaction processing, acquiring locks on multiple accounts (e.g. `transfer(accA, accB)`) risks deadlocks if accounts are locked in reverse order. Senior engineers use `tryLock(100, TimeUnit.MILLISECONDS)`: if the second lock cannot be acquired within 100 ms, the first lock is immediately released, and the transaction backs off and retries, eliminating deadlocks mathematically.

---

## 10. Trade-Offs and Decision Guide

| Lock Type | Reentrant? | Optimistic Mode? | Condition Support? | Throughput under 95% Reads |
| :--- | :--- | :--- | :--- | :--- |
| **`synchronized`** | Yes | No | 1 implicit condition | Moderate |
| **`ReentrantLock`** | Yes | No | Multiple explicit Conditions | High |
| **`ReentrantReadWriteLock`** | Yes | No | Conditions on writeLock only | Moderate (writer starvation risk) |
| **`StampedLock`** | **No** | **Yes (`tryOptimisticRead`)** | **None** | Highest (near single-threaded speed) |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is `ReentrantLock`?**
   - *60-Second Spoken Answer*: "`ReentrantLock` is an explicit mutual exclusion lock implementing the `Lock` interface. Like `synchronized`, it is reentrant and enforces mutual exclusion. Unlike `synchronized`, it provides advanced features like non-blocking `tryLock`, timed lock acquisition, interruptible locks, and configurable fairness policies."

2. **Why must `unlock()` always be called inside a `finally` block?**
   - *60-Second Spoken Answer*: "Because unlike `synchronized`, the JVM does not automatically release explicit locks when an exception occurs. If an unhandled exception is thrown inside the critical section and `unlock()` is not inside a `finally` block, the lock remains held forever, causing all future threads attempting acquisition to deadlock."

3. **What is the difference between fair and non-fair locks?**
   - *60-Second Spoken Answer*: "A fair lock grants access in strict FIFO order to the thread that has been waiting longest in the queue. A non-fair lock allows an incoming thread to acquire the lock immediately if it is free, bypassing the queue. Non-fair locks are the default because they avoid expensive thread suspension and context switches, providing much higher throughput."

### Intermediate Questions
4. **How do multiple `Condition` objects eliminate the thunderous herd problem?**
   - *60-Second Spoken Answer*: "With `synchronized`, there is only one wait-set, forcing the use of `notifyAll()`, which wakes up every waiting thread even if only one can proceed. With `ReentrantLock`, we can create separate `Condition` instances, such as `notFull` and `notEmpty`. Producers signal only the `notEmpty` condition, waking up exactly one waiting consumer without waking up any other producers."
   - *Deep Dive*: Explain how `ConditionObject` maintains its own FIFO queue within AQS.

5. **What is the writer starvation problem in `ReentrantReadWriteLock`?**
   - *60-Second Spoken Answer*: "In `ReentrantReadWriteLock`, multiple threads can hold the read lock simultaneously. If read requests are frequent and continuous, at least one reader is always active, meaning the active read count never drops to zero. As a result, write lock requests can wait indefinitely, starving writers. `StampedLock` resolves this using optimistic reads."

6. **How does `StampedLock.tryOptimisticRead()` work?**
   - *60-Second Spoken Answer*: "`tryOptimisticRead()` returns a non-zero stamp if the lock is not currently held in write mode. Crucially, it does not acquire any lock, increment any reader count, or perform atomic CAS memory operations. The reader reads data into local variables and then calls `validate(stamp)`. If no write occurred during the read, the data is valid; otherwise, it falls back to a pessimistic read lock."

### Senior/Staff Questions
7. **Explain the internal architecture of AbstractQueuedSynchronizer (AQS).**
   - *60-Second Spoken Answer*: "AQS is the backbone of Java concurrency. It manages synchronization using three components: First, a `volatile int state` variable modified via atomic CAS (representing lock hold counts or semaphore permits). Second, a FIFO linked queue of wait nodes based on a CLH lock variant, where blocked threads park using `LockSupport.park()`. Third, an `exclusiveOwnerThread` reference. Synchronizers implement hook methods like `tryAcquire` and `tryRelease` to manipulate state."

8. **Why does `StampedLock` not support `Condition` variables?**
   - *60-Second Spoken Answer*: "`Condition` variables require reentrancy and atomic release of monitor state while entering a wait-set. Because `StampedLock` is strictly non-reentrant and its state uses a complex stamp bitmask representing mode and version rather than a simple hold counter, supporting `Condition` would introduce severe synchronization complexities and compromise its ultra-high-speed optimistic reading design."

9. **Why is `ReentrantLock` preferred over `synchronized` when using Virtual Threads in Java 21?**
   - *60-Second Spoken Answer*: "In Java 21 LTS, blocking inside a `synchronized` block pins the virtual thread to its underlying OS carrier thread, preventing the carrier from executing other virtual threads. In contrast, blocking on `ReentrantLock` uses `LockSupport.park()`, which unmounts the virtual thread cleanly from its carrier. This avoids carrier thread exhaustion in high-concurrency Loom applications."

10. **What is Lock Downgrading vs Lock Upgrading in `ReentrantReadWriteLock` and why does Upgrading cause deadlock?**
    - *60-Second Spoken Answer*: "Lock downgrading is the process of acquiring a read lock while holding a write lock, and then releasing the write lock. This is fully supported and allows a writer to continue reading data without leaving a vulnerable unlocked window for other writers. Conversely, lock upgrading—attempting to acquire a write lock while holding a read lock—is strictly prohibited and causes an instant self-deadlock. The thread blocks waiting for all read locks to release before granting the write lock, but cannot release its own read lock because it is blocked!"
    - *Deep Dive*: If two reader threads attempt to upgrade simultaneously, both wait for each other to release their read lock, producing a textbook mutual dependency deadlock.

11. **How does AQS represent shared vs exclusive locks using a single 32-bit integer?**
    - *60-Second Spoken Answer*: "In `ReentrantReadWriteLock`, AQS splits its 32-bit `volatile int state` into two 16-bit bitmasks: The high 16 bits represent the count of shared read locks held (`state >>> 16`), allowing up to 65,535 concurrent readers. The low 16 bits represent the recursive hold count of the exclusive write lock (`state & 0xFFFF`), allowing up to 65,535 re-entrant acquisitions. This clever packing ensures atomic state transitions across both reader and writer locks using a single hardware CAS instruction."

12. **Why does `StampedLock` suffer from potential CPU spinning or deadlocks if interrupted without `readLockInterruptibly()`?**
    - *60-Second Spoken Answer*: "Unlike `ReentrantLock`, `StampedLock.readLock()` and `writeLock()` are not designed to be interrupt-tolerant. Under certain OpenJDK implementations, interrupting a thread that is waiting inside a standard non-interruptible `StampedLock.writeLock()` can cause internal node states in its wait queue to become inconsistent, leading to 100% CPU core spinning in an unrecoverable loop. Production systems must strictly use `readLockInterruptibly()` or `writeLockInterruptibly()` if tasks can ever be cancelled."

13. **Explain how `tryLock(timeout, unit)` breaks the Coffman "Hold and Wait" condition to prevent deadlocks.**
    - *60-Second Spoken Answer*: "The four Coffman conditions required for deadlocks are Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Standard `synchronized` and `lock.lock()` enforce 'Hold and Wait' because a thread blocks indefinitely waiting for a second resource while clinging to the first. `tryLock(timeout, unit)` breaks this condition: if the second lock cannot be acquired within the designated timeout, the thread aborts the operation, releases its already-held locks in a `finally` block, waits with randomized jitter, and retries."

14. **How does `ConditionObject` transfer a node from the condition queue to the AQS sync queue during `signal()`?**
    - *60-Second Spoken Answer*: "A `ConditionObject` maintains a distinct, singly-linked FIFO queue of waiting nodes. When `condition.signal()` is called: 1. AQS removes the first node from the condition queue (`firstWaiter`). 2. It resets the node's `waitStatus` from `CONDITION` to `0`. 3. It enqueues the node onto the tail of the main AQS doubly-linked lock sync queue via atomic CAS (`enq()`). 4. It unparks the thread or sets the predecessor node's `waitStatus` to `SIGNAL` so the thread will be unparked when the lock is released."

15. **In an ultra-read-heavy system (99% reads), why does `ReentrantReadWriteLock` degrade CPU cache performance compared to `StampedLock`?**
    - *60-Second Spoken Answer*: "`ReentrantReadWriteLock` requires every reader thread to execute an atomic CAS instruction to increment the shared read count in the AQS state integer. Across modern multi-socket server hardware with 64+ cores, every CAS causes hardware cache coherency invalidation (MESI invalidation broadcast across the CPU bus). The cache line containing the lock state bounces continuously between CPU core caches. `StampedLock.tryOptimisticRead()` executes a pure memory read of the stamp with zero CAS and zero cache line invalidation, allowing read throughput to scale linearly with CPU core counts."

16. **How does Java 9's refactoring of AQS with `VarHandle` improve lock performance over `sun.misc.Unsafe`?**
    - *60-Second Spoken Answer*: "Prior to Java 9, AQS relied heavily on proprietary `sun.misc.Unsafe` for raw memory offsets and low-level compare-and-swap operations. In Java 9, AQS was completely refactored to use standard, strongly typed `java.lang.invoke.VarHandle`. `VarHandle` provides precise memory fencing access modes (such as `getAcquire`, `setRelease`, and `compareAndSet`), enabling the JIT compiler to emit architecture-tailored memory barriers (e.g. lightweight one-way barriers on ARM64) that outperform blanket `Unsafe` fences."

17. **How do Fair Locks cause thread convoying and severe latency degradation under high concurrency?**
    - *60-Second Spoken Answer*: "Thread convoying occurs when threads queue up behind a bottleneck in lockstep. With fair locking (`new ReentrantLock(true)`), any thread attempting to acquire the lock must check `hasQueuedPredecessors()`. Even if the lock is completely unheld at that instant, the arriving thread is forced to park and enqueue if another thread is waiting. Because the OS kernel takes several microseconds to context-switch and wake up the queued thread, the lock sits idle and unused during every handoff! Non-fair locks permit incoming threads to 'barge in' and execute during these idle bubbles, increasing total system throughput by up to 20x."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Missing Finally Unlock
```java
Lock lock = new ReentrantLock();
public void process() {
    lock.lock();
    if (checkValidation()) {
        throw new IllegalArgumentException("Invalid");
    }
    lock.unlock();
}
```
**Question**: What is the severe bug here?
<details><summary>Solution</summary>
If <code>checkValidation()</code> returns true, the exception is thrown before <code>lock.unlock()</code> is reached. The lock is permanently leaked, deadlocking any future threads that call <code>process()</code>. The fix is placing <code>lock.unlock()</code> inside a <code>finally</code> block.
</details>

### Exercise 2: Self-Deadlock with StampedLock
```java
StampedLock sl = new StampedLock();
long stamp1 = sl.writeLock();
long stamp2 = sl.writeLock(); // Self-deadlock!
```
**Question**: Does `stamp2` acquire the lock?
<details><summary>Solution</summary>
No! <code>StampedLock</code> is <strong>not reentrant</strong>. The thread attempts to acquire an exclusive lock it already owns, deadlocking itself indefinitely.
</details>

### Exercise 3: Read-to-Write Lock Upgrading Deadlock
```java
ReentrantReadWriteLock rrwl = new ReentrantReadWriteLock();
public void updateCache(String key, String value) {
    rrwl.readLock().lock();
    try {
        if (!cache.containsKey(key)) {
            // Attempt to upgrade to write lock while holding read lock!
            rrwl.writeLock().lock();
            try {
                cache.put(key, value);
            } finally {
                rrwl.writeLock().unlock();
            }
        }
    } finally {
        rrwl.readLock().unlock();
    }
}
```
**Question**: What happens when `updateCache()` runs with an empty cache?
<details><summary>Solution</summary>
<strong>Permanent self-deadlock!</strong> <code>ReentrantReadWriteLock</code> does NOT support lock upgrading. When the thread calls <code>writeLock().lock()</code>, it blocks waiting for ALL read locks to be released. However, because it is still holding its own read lock and waiting on the write lock, it will never reach the <code>readLock().unlock()</code> block. To fix, release the read lock first, then acquire the write lock.
</details>

### Exercise 4: Reading Multi-Field State Without Validation
```java
class CoordinateSystem {
    private double x, y;
    private final StampedLock sl = new StampedLock();

    public void update(double newX, double newY) {
        long stamp = sl.writeLock();
        try { x = newX; y = newY; }
        finally { sl.unlockWrite(stamp); }
    }

    public double getMagnitude() {
        long stamp = sl.tryOptimisticRead();
        double curX = x;
        double curY = y;
        // BUG: Forgot to validate(stamp)!
        return Math.hypot(curX, curY);
    }
}
```
**Question**: What is the subtle concurrency bug in `getMagnitude()`?
<details><summary>Solution</summary>
Because <code>tryOptimisticRead()</code> does not acquire a lock, an intervening call to <code>update(10, 20)</code> can execute between <code>double curX = x;</code> and <code>double curY = y;</code>. The reader will compute the magnitude using the new <code>x</code> and the old <code>y</code>, producing an impossible, corrupted geometric coordinate! You must ALWAYS call <code>sl.validate(stamp)</code> and fall back to <code>sl.readLock()</code> if validation fails.
</details>

### Exercise 5: Uninterruptible Lock In Task Cancellation
```java
class Worker implements Runnable {
    private final Lock lock = new ReentrantLock();

    public void run() {
        lock.lock(); // Uninterruptible acquisition!
        try {
            while (!Thread.currentThread().isInterrupted()) {
                doWork();
            }
        } finally {
            lock.unlock();
        }
    }
}
```
**Question**: If thread `t` running `Worker` is blocked waiting for `lock`, what happens when another thread calls `t.interrupt()`?
<details><summary>Solution</summary>
The interrupt signal is completely ignored! <code>lock.lock()</code> is uninterruptible; the thread will continue to sit blocked in the AQS queue indefinitely until the lock is released. Only after acquiring the lock will the thread observe its interrupt flag. To enable responsive cancellation while waiting for locks, use <code>lock.lockInterruptibly()</code>.
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"ReentrantReadWriteLock is always faster than ReentrantLock."*
  **Correction**: RRWL has much higher synchronization bookkeeping overhead (tracking read counts and write holds). If write traffic is non-trivial or read sections are short, `ReentrantLock` is significantly faster than RRWL.
- **Wrong**: *"Calling `Condition.await()` keeps the lock held."*
  **Correction**: Like `Object.wait()`, `condition.await()` atomically releases the lock and suspends the thread. When `signal()` wakes it, the thread must re-acquire the lock before returning from `await()`.

---

## 14. Revision Box

### Core Takeaways
- `ReentrantLock` provides non-blocking `tryLock`, timed lock, and fairness configuration.
- Always release explicit locks in a `finally` block: `try { ... } finally { lock.unlock(); }`.
- Dual `Condition` queues (`notFull` and `notEmpty`) eliminate the thunderous herd problem.
- AQS manages locks via a `volatile int state` and a FIFO CLH wait queue.
- `ReentrantReadWriteLock` risks writer starvation under continuous read load.
- `StampedLock.tryOptimisticRead()` operates with zero memory synchronization writes.
- `StampedLock` is strictly non-reentrant.
- In Java 21, `ReentrantLock` prevents carrier pinning on virtual threads.

### 10-Item Rapid Recall Checklist
1. [ ] What are the 4 methods on `Lock` for acquisition (`lock`, `lockInterruptibly`, `tryLock`, `tryLock(time, unit)`)?
2. [ ] Why is `lock.unlock()` mandatory inside a `finally` block, and what happens if an uncaught exception is thrown?
3. [ ] What is "barging" in non-fair `ReentrantLock`, and why does it provide 10-20x higher throughput than fair locking?
4. [ ] How do dual `Condition` queues (`notFull` and `notEmpty`) eliminate the thunderous herd problem in bounded buffers?
5. [ ] How is the 32-bit AQS `state` integer partitioned in `ReentrantReadWriteLock` (high 16 vs low 16 bits)?
6. [ ] What is the exact difference between lock downgrading (allowed) and lock upgrading (deadlock hazard)?
7. [ ] How does `StampedLock.tryOptimisticRead()` execute with zero CAS operations and zero CPU cache line invalidations?
8. [ ] Why does `StampedLock` deadlock if invoked recursively within the same thread?
9. [ ] Why does `ReentrantLock` prevent carrier thread pinning with Virtual Threads in Java 21 while `synchronized` may pin?
10. [ ] How does `tryLock(timeout, unit)` break Coffman's "Hold and Wait" condition to eliminate multi-resource deadlocks?

---

## 15. Sources
- Doug Lea: *The java.util.concurrent Synchronizer Framework (AQS)*
- Oracle Java Documentation: `java.util.concurrent.locks.ReentrantLock` and `StampedLock`
- Brian Goetz: *Java Concurrency in Practice*, Chapter 13: Explicit Locks
- JEP 444: *Virtual Threads & LockSupport Integration*
