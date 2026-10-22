# 42. Synchronization and Monitors

```text
Module: 05-concurrency
Difficulty: Advanced
Estimated Study Time: 50–65 minutes
Java Versions Covered: Java 8, Java 11, Java 15, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Java Object Monitors, Synchronized Keyword, Lock Inflation, and Condition Waiting
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: HotSpot C++ `ObjectMonitor.hpp`, `BasicObjectLock.hpp`, `java.lang.Object` (`wait`, `notify`, `notifyAll`)

---

## 2. Why Interviewers Ask This
Interviewers ask about `synchronized` and monitors to inspect whether a senior candidate understands **HotSpot JVM low-level lock mechanics versus casual language syntax**.
Junior developers think `synchronized` is just a keyword that "pauses other threads".
Senior engineers know that every Java object has a Mark Word in its header that tracks its lock state. They can explain how the JVM avoids expensive OS kernel mutexes using **lock inflation**: transitioning from unlocked to lightweight stack-based CAS locking, and only inflating to an OS `ObjectMonitor` when real thread contention occurs. They also know why `wait()` must always be wrapped in a `while` loop to protect against spurious wakeups, and why calling `notify()` instead of `notifyAll()` causes deadlocks.

Interviewers probe:
1. The internal HotSpot C++ `ObjectMonitor` structure (`_owner`, `_EntryList`, `_WaitSet`, `_recursions`).
2. Lock inflation phases (unlocked -> lightweight lock -> heavyweight OS mutex; and why biased locking was deprecated in Java 15).
3. Compiler bytecode (`monitorenter`, `monitorexit`) and why `javac` generates an implicit exception table to guarantee lock release.
4. JIT optimizations: Lock Elision (via Escape Analysis) and Lock Coarsening.
5. The `while (!condition) wait()` idiom and the danger of missed signals with `notify()`.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-internals/03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md): Object header and Mark Word bit layout.
  - [05-concurrency/41-threads-lifecycle-and-threadlocal.md](41-threads-lifecycle-and-threadlocal.md): Thread states (`BLOCKED` vs `WAITING`).
- **Related Guides**:
  - [05-concurrency/43-java-memory-model-volatile-and-happens-before.md](43-java-memory-model-volatile-and-happens-before.md): Memory barriers emitted by monitor exit and enter.
  - [05-concurrency/44-locks-and-conditions.md](44-locks-and-conditions.md): `ReentrantLock` and AQS comparison with intrinsic monitors.

---

## 4. Key Terms in Simple Words
- **Monitor**: A synchronization mechanism that allows threads to have mutual exclusion (only one thread inside) and cooperation (waiting for conditions).
- **Mark Word**: A 64-bit field in an object's header that stores hash codes, GC age bits, and lock state bits.
- **Lightweight Lock**: A lock implemented by atomic CAS on the thread's stack frame without calling the OS kernel.
- **Heavyweight Lock**: A lock backed by an operating system mutex (`pthread_mutex_t`), requiring context switches to the kernel.
- **Lock Inflation**: The one-way transition of an object's lock state from lightweight to heavyweight under contention.
- **Spurious Wakeup**: A thread waking up from `wait()` even though no `notify()` or `notifyAll()` was called.
- **Lock Elision**: A JIT compiler optimization that removes lock synchronization if escape analysis proves the object never escapes the thread.
- **Adaptive Spinning**: HotSpot's heuristic technique where contending threads spin in user-space with CPU `PAUSE` instructions before falling back to expensive OS mutex parking.
- **Lock Coarsening**: A JIT compiler optimization merging adjacent synchronized blocks on the same monitor into a single larger synchronized block to reduce fence overhead.
- **ACC_SYNCHRONIZED**: The method-level access flag in bytecode indicating an implicit monitor acquisition on method entry and release on exit.
- **_cxq (Contention Queue)**: The lock-free LIFO singly-linked list in HotSpot's `ObjectMonitor` where threads failing initial CAS contention are parked.


---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine a public single-person restroom with an indicator lock on the door.
- **Lightweight locking**: When you enter, you put your name tag on the door handle using a sticky note (CAS operation on your stack). If nobody else is trying to use the restroom, you finish, take your note off, and leave. It takes zero paperwork and zero interaction with security guards.
- **Heavyweight locking (Inflation)**: While you are inside, two other people arrive and start fighting for the handle. A security guard (OS kernel) is called. The guard installs a heavy steel padlock (`ObjectMonitor`), creates an official waiting queue (`_EntryList`), and puts the waiting people to sleep in chairs until the restroom is unlocked.
- **Condition Waiting (`_WaitSet`)**: You enter the restroom, but discover there is no toilet paper. You step into a separate waiting bench (`wait()`), releasing the door lock so maintenance can bring supplies. When supplies arrive, the cleaner calls everyone (`notifyAll()`).

### 5.2 Plain-Language Idea
In Java, any object can act as a lock using `synchronized`:
```java
synchronized (lock) {
    // Critical section: only one thread executes at a time
}
```
Synchronized provides two guarantees:
1. **Mutual Exclusion (Atomicity)**: Only one thread can execute inside the critical section.
2. **Visibility (JMM Happens-Before)**: Changes made by the exiting thread are flushed to memory and made visible to the next thread entering the monitor.

### 5.3 Technical Definition
At the bytecode level, `synchronized` blocks emit `monitorenter` and `monitorexit` instructions. Synchronized methods set the `ACC_SYNCHRONIZED` flag in the method access flags, handled implicitly by the JVM frame invoker.
In the HotSpot JVM, intrinsic locks are implemented by the C++ class `ObjectMonitor`:
- `_owner`: Pointer to the thread that currently owns the monitor.
- `_recursions`: Recursion depth counter (incremented on reentrant entry, decremented on exit).
- `_EntryList`: Contention queue holding threads in `BLOCKED` state waiting to acquire the monitor.
- `_WaitSet`: Queue holding threads in `WAITING` state that voluntarily yielded the lock via `wait()`.

### 5.4 Under-the-Hood Internals & Lock Inflation

#### The Object Header Mark Word Lock States
In a 64-bit JVM, the 2 lowest bits of the Mark Word determine the lock state:

| Lock State | 2 Lowest Bits | Stored in Mark Word |
| :--- | :--- | :--- |
| **Unlocked (Normal)** | `01` | HashCode (31 bits) + Age (4 bits) + Biased flag (`0`) |
| **Lightweight Locked** | `00` | Pointer to `BasicObjectLock` on thread's execution stack |
| **Heavyweight Locked** | `10` | 62-bit Pointer to OS `ObjectMonitor` structure |
| **Marked for GC** | `11` | Used internally by GC marking phases |

```
+-----------------------------------------------------------------------------------+
|                           Lock Inflation State Machine                            |
+-----------------------------------------------------------------------------------+
|  [Unlocked: 01]                                                                   |
|         |                                                                         |
|         | Thread performs CAS to copy Mark Word into stack frame (Displaced Mark) |
|         v                                                                         |
|  [Lightweight Lock: 00]  (Zero OS kernel interaction; pure user-space CAS)        |
|         |                                                                         |
|         | Another thread attempts CAS -> FAILS! Contention detected               |
|         | OR thread calls wait() / notify()                                       |
|         v                                                                         |
|  [Heavyweight Lock: 10]  (Allocates HotSpot ObjectMonitor + OS pthread mutex)     |
|         |                                                                         |
|         | Contending threads suspended by OS kernel (Thread.State: BLOCKED)       |
+-----------------------------------------------------------------------------------+
```

```mermaid
flowchart TD
    Unlocked["Unlocked State (Tag: 01)
    Mark Word: HashCode + GC Age"] -->|"Thread attempts lock via CAS"| ThinLock["Lightweight Lock (Tag: 00)
    Mark Word points to BasicLock on Thread Stack"]
    ThinLock -->|"Contention / wait() called"| Inflated["Heavyweight Lock (Tag: 10)
    Mark Word points to native C++ ObjectMonitor"]
    Inflated -.->|"Deflation (STW GC Safepoint only)"| Unlocked
```

#### Why Biased Locking Was Deprecated (JEP 374 in Java 15)
Biased locking assumed that single-threaded lock acquisition was common. It biased the lock toward the first acquiring thread without CAS.
However, revoking a bias when another thread showed up required a **global JVM safepoint (Stop-The-World pause)** to inspect thread stacks! Modern multi-threaded architectures made bias revocation pauses costlier than the lightweight CAS instructions they were designed to save. JEP 374 disabled biased locking by default in Java 15 and removed it entirely in subsequent releases.

#### Bytecode: Why Multiple `monitorexit` Instructions Exist
Look at the bytecode emitted by `javac` for a synchronized block:
```text
 0: aload_1
 1: dup
 2: astore_2
 3: monitorenter
 4: invokevirtual #7  // doWork()
 7: aload_2
 8: monitorexit
 9: goto          17
12: astore_3
13: aload_2
14: monitorexit       // Generated inside exception table!
15: aload_3
16: athrow
17: return
Exception table:
   from    to  target type
       4     9    12   any
      12    15    12   any
```
`javac` guarantees that locks can never remain held if an unhandled exception or error occurs. It generates an implicit exception table covering lines 4 to 9 and routes control to a second `monitorexit` instruction before re-throwing the exception.

```mermaid
flowchart TD
    subgraph SynchronizedBlockBytecode["Synchronized Block Bytecode Structure"]
        A["aload_1 (Load Lock Object)"] --> B["monitorenter (Acquire Monitor)"]
        B --> C["Execute Critical Section Bytecode"]
        C --> D["aload_1"]
        D --> E["monitorexit (Normal Exit)"]
        E --> F["goto Return"]
        
        C -.->|"Exception Thrown"| H["Exception Handler Catch-All"]
        H --> I["aload_1"]
        I --> J["monitorexit (Guaranteed Cleanup)"]
        J --> K["athrow (Rethrow Exception)"]
    end
```

#### The Anatomy of HotSpot `ObjectMonitor`
When an intrinsic lock inflates, HotSpot allocates a native C++ `ObjectMonitor` instance in off-heap memory:
- `_header`: Preserves the displaced original Mark Word (hashcode, age bits).
- `_owner`: Pointer to the Java `Thread` currently holding the monitor.
- `_recursions`: Counter tracking nested synchronized re-entries by the owner thread.
- `_cxq`: Lock-free LIFO singly-linked queue where threads failing initial CAS contention are parked.
- `_EntryList`: Queue of contending threads (`BLOCKED` state) waiting for monitor acquisition when the owner unlocks.
- `_WaitSet`: Doubly-linked list of threads (`WAITING` state) that called `Object.wait()`, awaiting `notify()` / `notifyAll()`.

#### Intrinsic Locks (`synchronized`) vs Explicit Locks (`ReentrantLock`)

| Dimension | `synchronized` (Intrinsic Monitor) | `ReentrantLock` (`java.util.concurrent`) |
| :--- | :--- | :--- |
| **Acquisition Protocol** | Block structured, auto-release via exception table | Explicit `lock()` and manual `try-finally unlock()` |
| **Interruptibility** | Cannot be interrupted while waiting for lock | **Yes** (`lockInterruptibly()`) |
| **Timeout Support** | None (blocks indefinitely) | **Yes** (`tryLock(timeout, unit)`) |
| **Fairness Policy** | Unfair only | Configurable (Fair vs Non-Fair) |
| **Conditions** | Exactly 1 implicit condition queue (`wait`/`notify`) | **Multiple** explicit `Condition` instances (`newCondition()`) |
| **JIT Optimization** | Optimized by JIT (elision, coarsening, adaptive spinning) | Standard library code (minimal JIT elision) |
| **Virtual Threads (Java 21)** | Pins carrier thread during blocking calls | **Never pins carrier thread** (clean unmount) |

#### JIT Compiler Lock Optimizations
1. **Lock Elision (Escape Analysis)**:
   If C2 JIT determines that a locked object never escapes the declaring method (e.g. `synchronized (new Object()) { ... }`), the JIT compiler deletes the `monitorenter` and `monitorexit` instructions completely!
2. **Lock Coarsening**:
   If consecutive synchronized blocks lock on the same object (e.g., inside a loop), the JIT compiler merges them into a single larger synchronized block to eliminate repeated lock acquire/release overhead.
3. **Adaptive Spinning**:
   Before parking a thread on an OS mutex, HotSpot spins in a user-space loop executing CPU `PAUSE` instructions (`Thread.onSpinWait`). If the lock holder releases the monitor within a few hundred clock cycles, the contender acquires it immediately without an expensive OS kernel context switch (~1–5 $\mu$s).


---

## 6. Code Examples

### Standalone Verified Example: Condition Waiting & Reentrancy
Source: `examples/05-concurrency/monitors/LockInflationAndMonitorsDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.LinkedList;
import java.util.Queue;

public class LockInflationAndMonitorsDemo {

    static class BoundedBuffer<T> {
        private final Queue<T> queue = new LinkedList<>();
        private final int capacity;

        BoundedBuffer(int capacity) {
            this.capacity = capacity;
        }

        public synchronized void put(T item) throws InterruptedException {
            // CRITICAL: Always use while loop, NEVER 'if', to guard against spurious wakeups
            while (queue.size() == capacity) {
                wait(); // Releases monitor and enters Wait-Set
            }
            queue.add(item);
            notifyAll(); // Wakes up all waiting consumers and producers
        }

        public synchronized T take() throws InterruptedException {
            while (queue.isEmpty()) {
                wait();
            }
            T item = queue.poll();
            notifyAll();
            return item;
        }

        public synchronized int size() {
            return queue.size();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Producer-Consumer Monitor Coordination ===");
        BoundedBuffer<Integer> buffer = new BoundedBuffer<>(2);

        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) {
                    buffer.put(i);
                    System.out.println("[Producer] Put item: " + i + " (Buffer size: " + buffer.size() + ")");
                    Thread.sleep(20);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "ProducerThread");

        Thread consumer = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) {
                    int val = buffer.take();
                    System.out.println("[Consumer] Took item: " + val + " (Buffer size: " + buffer.size() + ")");
                    Thread.sleep(40);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "ConsumerThread");

        producer.start();
        consumer.start();

        producer.join();
        consumer.join();

        System.out.println("\n=== 2. Lock Contention & Heavyweight Inflation ===");
        Object lock = new Object();
        synchronized (lock) {
            System.out.println("Held monitor level 1");
            synchronized (lock) {
                System.out.println("Held monitor level 2 (Reentrancy verified)");
                synchronized (lock) {
                    System.out.println("Held monitor level 3 (Reentrancy verified)");
                }
            }
        }
        System.out.println("All monitor frames successfully popped.");
    }
}
```

### Verified Real Output
```text
=== 1. Producer-Consumer Monitor Coordination ===
[Producer] Put item: 1 (Buffer size: 1)
[Consumer] Took item: 1 (Buffer size: 0)
[Producer] Put item: 2 (Buffer size: 1)
[Consumer] Took item: 2 (Buffer size: 0)
[Producer] Put item: 3 (Buffer size: 1)
[Producer] Put item: 4 (Buffer size: 2)
[Consumer] Took item: 3 (Buffer size: 1)
[Producer] Put item: 5 (Buffer size: 2)
[Consumer] Took item: 4 (Buffer size: 1)
[Consumer] Took item: 5 (Buffer size: 0)

=== 2. Lock Contention & Heavyweight Inflation ===
Held monitor level 1
Held monitor level 2 (Reentrancy verified)
Held monitor level 3 (Reentrancy verified)
All monitor frames successfully popped.
```

---

## 7. Gotchas and Traps

### Trap 1: Using `if` Instead of `while` for `wait()`
```java
// BUG! Never do this:
if (queue.isEmpty()) {
    wait();
}
return queue.remove(); // Crash! NoSuchElementException
```
**Why it bites**:
1. **Spurious Wakeup**: Under POSIX thread implementations, the OS kernel can wake waiting threads without any user notification.
2. **State Stealing**: When Thread A is notified, it moves to `BLOCKED`. Before Thread A re-acquires the lock, Thread B can swoop in, acquire the lock, and drain the queue. When Thread A finally enters, the queue is empty again!
**Rule**: Always use `while (!condition) { wait(); }`.

### Trap 2: Using `notify()` Instead of `notifyAll()`
`notify()` selects one arbitrary thread from the `_WaitSet`.
Suppose you have two producer threads and two consumer threads waiting on a full buffer. A consumer takes an item and calls `notify()`. If the JVM wakes up another **consumer** instead of a producer, the woken consumer sees the buffer is still not full, calls `wait()`, and goes back to sleep. All 4 threads are now waiting forever! This is a **missed signal deadlock**.

### Trap 3: Synchronizing on Primitive Wrapper or String Literals
```java
// Anti-pattern: String literal pooling lock!
synchronized ("MY_LOCK") { ... }
```
Because string literals are pooled in the JVM String Pool, unrelated components or third-party libraries across the entire JVM that synchronize on `"MY_LOCK"` will contend for the exact same lock! Always synchronize on a `private final Object lock = new Object();`.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: Biased locking enabled by default (`-XX:+UseBiasedLocking`).
- **Java 15**: Biased locking disabled by default and deprecated (JEP 374).
- **Java 17 (LTS)**: Clean removal of biased locking paths from HotSpot source.
- **Java 21 (LTS)**: Virtual threads introduce **Carrier Thread Pinning** when calling `synchronized` or `Object.wait()`. If a virtual thread blocks inside a `synchronized` block, it pins its underlying OS carrier thread, preventing other virtual threads from running on that core! Migrating to `ReentrantLock` solves pinning.
- **Java 24 / 25 (LTS)**: JEP 491 (Synchronize Virtual Threads without Pinning) eliminates carrier pinning for `synchronized`, restoring full Loom scalability.

---

## 9. Production Reality
1. **Virtual Thread Pinning in Java 21**:
   In Java 21 LTS, executing blocking database I/O inside `synchronized` methods pins carrier threads. In high-load systems with 50,000 virtual threads, this exhausts the small carrier pool (`ForkJoinPool`), dropping throughput to near zero. Inspect pinning via `-Djdk.tracePinnedThreads=full`.
2. **Diagnosing Monitor Deadlocks via Thread Dumps**:
   HotSpot includes built-in cycle detection for intrinsic monitors. When you run `jstack`, if a monitor deadlock exists, it prints:
   ```text
   Found one Java-level deadlock:
   =============================
   "Thread-1": waiting to lock monitor 0x00007f... (held by "Thread-2")
   "Thread-2": waiting to lock monitor 0x00007f... (held by "Thread-1")
   ```

---

## 10. Trade-Offs and Decision Guide

| Criterion | `synchronized` Monitor | `ReentrantLock` |
| :--- | :--- | :--- |
| **Syntax** | Clean block statement; auto-release | Explicit `lock()` and `try-finally unlock()` |
| **Non-blocking / Timed**| No (always blocks indefinitely) | Yes (`tryLock()`, `tryLock(time, unit)`) |
| **Fairness Policy** | Unfair only | Configurable (Fair or Unfair) |
| **Condition Queues** | Exactly 1 implicit condition per object | Multiple explicit `Condition` instances per lock |
| **JIT Optimization** | Lock elision & coarsening supported | Standard library class (no elision) |
| **Virtual Threads (Java 21)**| Pins carrier thread on block | Never pins carrier thread |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is an intrinsic lock in Java?**
   - *60-Second Spoken Answer*: "Every object in Java has an intrinsic lock, also called a monitor. When a thread enters a `synchronized` method or block, it acquires the intrinsic lock of that object. Any other thread attempting to acquire the same lock is placed in a BLOCKED state until the lock is released."

2. **Is the `synchronized` lock reentrant in Java?**
   - *60-Second Spoken Answer*: "Yes, synchronized locks are fully reentrant. If a thread already holds the monitor on an object, it can enter other synchronized blocks on the same object without blocking. The JVM maintains an internal recursion counter in the monitor that increments on each entry and decrements on each exit."

3. **Why must `wait()`, `notify()`, and `notifyAll()` be called from inside a synchronized block?**
   - *60-Second Spoken Answer*: "Because they manipulate the object monitor's internal state—specifically moving threads between the active owner, `_WaitSet`, and `_EntryList`. Calling them without holding the monitor results in an `IllegalMonitorStateException` to prevent race conditions during condition testing."

### Intermediate Questions
4. **Explain the phases of lock inflation in HotSpot JVM.**
   - *60-Second Spoken Answer*: "An object starts unlocked. When a thread first synchronizes, HotSpot uses lightweight locking: it writes the object's Mark Word to the thread's stack frame via atomic CAS without OS overhead. If another thread contends for the lock while held, the lock inflates to a heavyweight lock: HotSpot allocates a full C++ `ObjectMonitor` backed by an OS mutex, and contending threads are put to sleep by the kernel."
   - *Deep Dive*: Explain Mark Word bits `01` -> `00` -> `10`.

5. **Why was biased locking deprecated in Java 15?**
   - *60-Second Spoken Answer*: "Biased locking avoided atomic CAS operations for single-threaded lock usage. However, revoking a bias when another thread arrived required a global JVM safepoint pause that stopped all threads across the JVM. With modern multi-core processors and atomic instructions becoming faster, the latency penalty of safepoint revocations far outweighed the benefits."

6. **Why is `while (!condition) wait();` mandatory instead of `if (!condition) wait();`?**
   - *60-Second Spoken Answer*: "For two critical reasons: First, operating systems can cause spurious wakeups where a thread wakes up from `wait()` without any notification. Second, in a multi-threaded system, between the time a thread is notified and when it re-acquires the lock, another thread can enter and invalidate the condition. The while loop re-checks the predicate and puts the thread back to sleep if the condition is no longer met."

### Senior/Staff Questions
7. **What is Virtual Thread Pinning in Java 21, and how does it relate to `synchronized`?**
   - *60-Second Spoken Answer*: "In Java 21 LTS, when a virtual thread enters a `synchronized` block or method and performs a blocking operation (like I/O or sleep), it cannot unmount from its OS carrier thread. It 'pins' the carrier thread. If many virtual threads block inside synchronized methods, the small carrier pool is starved, crippling application throughput. The solution in Java 21 is replacing synchronized with `ReentrantLock`."

8. **How does JIT Lock Elision work using Escape Analysis?**
   - *60-Second Spoken Answer*: "During C2 compilation, escape analysis analyzes the scope of an object. If the compiler proves that an object never escapes the thread that created it (for example, a `StringBuffer` created inside a method that is not passed outside), the JIT compiler knows that no other thread can ever synchronize on it. It elides, or completely strips out, the `monitorenter` and `monitorexit` bytecode."

9. **Explain the difference between `_EntryList` and `_WaitSet` in HotSpot's `ObjectMonitor`.**
   - *60-Second Spoken Answer*: "`_EntryList` holds threads in the `BLOCKED` state that are actively contending to acquire the monitor lock. `_WaitSet` holds threads in the `WAITING` state that previously acquired the monitor, but voluntarily released it by calling `wait()`. When `notifyAll()` is called, threads in `_WaitSet` are moved to `_EntryList` so they can compete to re-acquire the lock once the notifying thread exits."

10. **What is the exact difference between `monitorenter`/`monitorexit` bytecode instructions and the `ACC_SYNCHRONIZED` method flag?**
    - *60-Second Spoken Answer*: "`synchronized` blocks emit explicit `monitorenter` and `monitorexit` bytecode instructions surrounding the critical section, paired with an implicit exception table generated by `javac` to guarantee that `monitorexit` is executed even if an unhandled exception or error occurs. In contrast, `synchronized` methods do not emit `monitorenter`/`monitorexit` bytecode. Instead, `javac` sets the `ACC_SYNCHRONIZED` flag in the method's access flags attribute in the `.class` file. The JVM's method invocation runtime reads this flag, implicitly acquiring the monitor before creating the frame and releasing it when the frame pops."

11. **What happens if an overridden method in a subclass omits the `synchronized` modifier?**
    - *60-Second Spoken Answer*: "In Java, the `synchronized` modifier is an implementation detail, NOT part of the method's polymorphic signature or interface contract. If a superclass defines `public synchronized void process()`, and a subclass overrides it as `public void process()`, the subclass method is completely unsynchronized! Threads executing the subclass method will not acquire any monitor lock unless explicitly re-declared with `synchronized` or wrapped in `synchronized(this)`."

12. **How does adaptive spinning work before monitor inflation in HotSpot?**
    - *60-Second Spoken Answer*: "Before parking a thread on an OS mutex, HotSpot enters an adaptive spin loop. The thread executes CPU `PAUSE` instructions (`Thread.onSpinWait`) to poll the lock status in user-space. The duration of the spin is 'adaptive' because it is determined by recent lock acquisition history on that specific monitor: if the previous spin succeeded, the JVM spins longer; if the previous thread failed and was forced to park, the JVM aborts spinning immediately to save CPU cycles."

13. **Can an inflated heavyweight lock ever de-escalate back to lightweight or unlocked?**
    - *60-Second Spoken Answer*: "In standard Java application execution, lock inflation is essentially a one-way street: once an object inflates to an `ObjectMonitor`, it remains inflated for the rest of its lifecycle. However, the JVM includes a subsystem called **Monitor Deflation**. During Stop-The-World (STW) Garbage Collection safepoints, the GC scans for idle `ObjectMonitor`s whose owner and waiting queues are empty and deflates them back to the unlocked state, reclaiming native memory."

14. **What is the difference between static synchronized methods and instance synchronized methods regarding lock contention?**
    - *60-Second Spoken Answer*: "An instance synchronized method locks the monitor of the calling object instance (`this`). Multiple threads calling synchronized methods on different instances of the same class do not contend with each other. In contrast, a static synchronized method locks the monitor of the `Class` object (`MyClass.class`). All threads calling static synchronized methods across all instances in the entire classloader contend for that single class monitor, creating a major global throughput bottleneck."

15. **In a production incident, two completely unrelated services deadlock on `java.lang.String (0x0000000712345678)`. What is the root cause and remediation?**
    - *60-Second Spoken Answer*: "The root cause is that both independent services synchronized on identical string literals (e.g. `synchronized (\"LOCK\")`). Because Java interns all literal strings into the JVM-wide String Pool, both subsystems are locking the exact same physical heap object. The immediate remediation is to replace string literal locks with dedicated, private object instances: `private final Object lock = new Object();`."

16. **How do intrinsic monitor locks enforce memory visibility under the Java Memory Model?**
    - *60-Second Spoken Answer*: "Under JMM Chapter 17.4, an unlock action on a monitor happens-before every subsequent lock action on that same monitor. Entering a monitor (`monitorenter`) invalidates local CPU registers and L1/L2 caches, forcing values to be reloaded from shared main memory. Exiting a monitor (`monitorexit`) creates a store barrier that flushes all modified variables to main memory before releasing the lock, guaranteeing full memory visibility to any subsequent thread entering the monitor."

17. **In an incident post-mortem, a consumer thread spiked to 100% CPU running `while (!queue.isEmpty()) { process(queue.poll()); }`. How does monitor synchronization fix this?**
    - *60-Second Spoken Answer*: "The thread was running a tight spin-wait loop without pausing when the queue became empty, burning 100% of a CPU core doing zero useful work. Using intrinsic monitor synchronization, the consumer waits on the monitor when empty: `synchronized(lock) { while (queue.isEmpty()) lock.wait(); process(queue.poll()); }`. Calling `lock.wait()` releases the monitor and suspends the thread into the OS kernel with 0% CPU consumption until a producer enqueues an item and calls `lock.notifyAll()`."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Deadlock via Synchronized String Literals
```java
public void taskA() {
    synchronized ("GLOBAL_LOCK") {
        System.out.println("In A");
    }
}
public void taskB() {
    synchronized ("GLOBAL_LOCK") {
        System.out.println("In B");
    }
}
```
**Question**: Why is locking on `"GLOBAL_LOCK"` dangerous in production?
<details><summary>Solution</summary>
Because String literals are interned in the JVM String Pool. If another module or library in the same JVM also uses the literal string <code>"GLOBAL_LOCK"</code>, they will unintentionally share the exact same lock object, causing unexpected cross-subsystem contention or deadlocks. Always use a <code>private final Object lock = new Object();</code>.
</details>

### Exercise 2: `wait()` Without Lock
```java
Object lock = new Object();
lock.wait();
```
**Question**: What happens when this line executes?
<details><summary>Solution</summary>
It throws an <code>IllegalMonitorStateException</code> immediately at runtime! A thread must own the object's monitor (via <code>synchronized(lock)</code>) before calling <code>wait()</code>, <code>notify()</code>, or <code>notifyAll()</code>.
</details>

### Exercise 3: Static vs Instance Synchronized Lock Independence
```java
public class StaticVsInstanceLockPuzzle {
    public static synchronized void staticMethod() {
        System.out.print("Static ");
    }

    public synchronized void instanceMethod() {
        System.out.print("Instance ");
    }

    public static void main(String[] args) throws InterruptedException {
        StaticVsInstanceLockPuzzle obj = new StaticVsInstanceLockPuzzle();
        Thread t1 = new Thread(StaticVsInstanceLockPuzzle::staticMethod);
        Thread t2 = new Thread(obj::instanceMethod);

        t1.start();
        t2.start();
        t1.join();
        t2.join();
    }
}
```
**Question**: Do `t1` and `t2` block each other? What does this code print?
<details><summary>Solution</summary>
Output: <code>Static Instance </code> (or <code>Instance Static </code>). <code>staticMethod</code> acquires the monitor on <code>StaticVsInstanceLockPuzzle.class</code>, whereas <code>instanceMethod</code> acquires the monitor on the instance <code>obj</code>. Because they lock two completely independent objects, they do not contend or block each other and execute concurrently.
</details>

### Exercise 4: Re-entrant Lock Count Preservation
```java
public class ReentrantPuzzle {
    public synchronized void outer() {
        System.out.print("Outer ");
        inner();
    }

    public synchronized void inner() {
        System.out.print("Inner");
    }

    public static void main(String[] args) {
        new ReentrantPuzzle().outer();
    }
}
```
**Question**: Does `outer()` deadlock when calling `inner()`?
<details><summary>Solution</summary>
Output: <code>Outer Inner</code>. Java intrinsic monitors are fully re-entrant. When a thread already holding the monitor calls another synchronized method on the same object, the JVM simply increments the monitor's <code>_recursions</code> counter and proceeds without deadlocking.
</details>

### Exercise 5: Overriding Synchronized Method Without Synchronized Modifier
```java
class Parent {
    public synchronized void compute() {
        System.out.println("Parent synchronized");
    }
}

class Child extends Parent {
    @Override
    public void compute() {
        System.out.println("Child compute");
    }
}
```
**Question**: Is `Child.compute()` synchronized?
<details><summary>Solution</summary>
No! The <code>synchronized</code> keyword is an implementation detail and is <b>not inherited</b> across method overrides. Unless <code>Child.compute()</code> explicitly declares the <code>synchronized</code> modifier, it executes without acquiring any monitor lock!
</details>


---

## 13. Common Wrong Answers
- **Wrong**: *"Heavyweight locks use spin-locks while lightweight locks use OS mutexes."*
  **Correction**: It is the exact opposite. Lightweight locks use CPU user-space CAS operations on the thread's stack. Heavyweight locks allocate OS mutexes where threads sleep.
- **Wrong**: *"Calling `notify()` wakes up the highest priority waiting thread."*
  **Correction**: The JVM specification makes no guarantees about which thread `notify()` wakes up. It is completely arbitrary and depends on JVM implementation and OS thread scheduling.

---

## 14. Revision Box
- `synchronized` uses object monitors implemented via `monitorenter` and `monitorexit`.
- HotSpot `ObjectMonitor` contains `_owner`, `_EntryList` (BLOCKED), and `_WaitSet` (WAITING).
- Lock inflation: Unlocked -> Lightweight (stack CAS) -> Heavyweight (OS mutex).
- Biased locking was deprecated and removed (JEP 374).
- Always use `while (!condition) wait();` to defend against spurious wakeups and state stealing.
- Use `notifyAll()` instead of `notify()` to prevent missed-signal deadlocks.
- Beware carrier thread pinning with `synchronized` in Java 21 Virtual Threads.

### 10-Item Rapid Recall Checklist
1. **Duality of Guarantees**: `synchronized` provides both mutual exclusion (atomicity) and JMM memory visibility (happens-before fence flushes).
2. **Mark Word Bit Tags**: Unlocked (`01`), Lightweight (`00`), Heavyweight (`10`), Marked for GC (`11`).
3. **Lock Escalation Path**: Unlocked -> Lightweight (user-space CAS on stack) -> Heavyweight (`ObjectMonitor` via OS kernel mutex).
4. **Adaptive Spinning**: HotSpot spins using CPU `PAUSE` (`Thread.onSpinWait`) before falling back to expensive OS thread parking.
5. **No Biased Locking**: Deprecated in Java 15 (JEP 374) because global safepoint revocation pauses outweighed CAS speedups.
6. **Bytecode Duality**: Synchronized blocks use `monitorenter`/`monitorexit` with an implicit exception table; methods use `ACC_SYNCHRONIZED`.
7. **The While Rule**: Always wrap `wait()` in a `while (!condition)` loop to guard against spurious wake-ups and state invalidation.
8. **Never Lock Literals**: Never synchronize on `String` literals or boxed integers; JVM pool caching causes cross-subsystem deadlocks.
9. **NotifyAll Standard**: Always prefer `notifyAll()` over `notify()` to prevent missed-signal deadlocks in mixed condition queues.
10. **Carrier Thread Pinning**: In Java 21 Virtual Threads, blocking inside `synchronized` pins the carrier OS thread; replace with `ReentrantLock` for I/O.


---

## 15. Sources
- OpenJDK HotSpot Source Code: `src/hotspot/share/runtime/objectMonitor.hpp`
- JLS Chapter 17.1: *Synchronization and Monitors*
- JEP 374: *Deprecate and Disable Biased Locking*
- JEP 444: *Virtual Threads & Carrier Pinning*
