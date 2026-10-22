# 54. Concurrency Interview Scenarios and Coding Drills

```text
Module: 05-concurrency
Difficulty: Expert
Estimated Study Time: 60–80 minutes
Java Versions Covered: Java 8, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Live Coding Concurrency Drills: Bounded Queue, Token Bucket, Thread-Safe LRU Cache, Coordinated Printing, and Dining Philosophers
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.concurrent.locks.ReentrantLock`, `java.util.concurrent.locks.Condition`, `java.util.concurrent.Semaphore`, `java.util.concurrent.ConcurrentHashMap`

---

## 2. Why Interviewers Ask This
Interviewers ask concurrency coding scenarios in live machine-coding and whiteboard rounds because **writing thread-safe coordination live under pressure tests true engineering mastery**.
Junior developers freeze up or write naive loops with `Thread.sleep()` that race and deadlock.
Senior engineers immediately ask about constraints: Is the queue bounded? What should happen on overflow? What is the expected reader-to-writer ratio? They implement synchronization cleanly using `ReentrantLock` and `Condition`, structure lock ordering to prevent deadlocks, guard condition waits in `while` loops against spurious wakeups, and produce clean, idiomatic Java code in under 20 minutes.

Interviewers probe:
1. Building a custom Bounded Blocking Queue from scratch using low-level locks and conditions.
2. Implementing production-grade rate limiters (Token Bucket and Sliding Window Log).
3. Thread-safe LRU Cache with O(1) operations.
4. Coordinated thread printing drills (Odd/Even, FooBar, 3-Thread Sequence).
5. Solving the Dining Philosophers problem without deadlocks or starvation.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [05-concurrency/44-locks-and-conditions.md](44-locks-and-conditions.md): Explicit locks, condition queues, and signaling.
  - [05-concurrency/49-synchronizers.md](49-synchronizers.md): Semaphore permit management.
- **Related Guides**:
  - [05-concurrency/52-deadlock-livelock-starvation-and-race-conditions.md](52-deadlock-livelock-starvation-and-race-conditions.md): Total lock ordering to prevent cycles.
  - [08-interview-drills/65-system-design-with-core-java-constraints.md](../08-interview-drills/65-system-design-with-core-java-constraints.md): System design with in-memory concurrency.

---

## 4. Key Terms in Simple Words
- **Bounded Blocking Queue**: A fixed-capacity queue that blocks producers when full and blocks consumers when empty.
- **Token Bucket**: A rate-limiting algorithm where tokens accumulate at a fixed rate, and requests consume tokens to proceed.
- **Sliding Window Log**: A precise rate-limiting algorithm that records timestamps of requests and evicts timestamps older than the time window.
- **LRU Cache (Least Recently Used)**: A cache that evicts the least recently accessed item when capacity is exceeded.
- **Dining Philosophers**: A classic concurrency problem illustrating synchronization and deadlock avoidance when sharing multiple resources.
- **Dual Condition Queue**: A design pattern separating wait queues into two conditions (`notFull` and `notEmpty`) under one lock, eliminating thundering herd wakeups.
- **Lost Wakeup**: A concurrency defect where a signal is sent to a condition queue but consumed by the wrong thread or missed, causing threads to freeze in perpetual sleep.
- **Mesa Monitor Semantics**: The monitor discipline where signaling (`signal()` / `notify()`) does not transfer lock ownership immediately; awakened threads compete for the lock and must re-evaluate conditions in a `while` loop.
- **Memory Loitering**: Retaining an obsolete object reference in an internal array (e.g., omitting `items[takeIndex] = null;`), which prevents garbage collection.
- **Zero-Even-Odd Handshake**: A multi-thread coordination pattern using alternating semaphores or state flags to enforce a strict sequential interleaving across three or more threads.
- **Asymmetric Resource Ordering**: Breaking the Circular Wait condition by enforcing different acquisition policies for odd vs even participants (e.g. odd picks right fork first, even picks left fork first).

---

## 5. Implementation Blueprints & Coding Solutions

### 5.1 Drill 1: Bounded Blocking Queue From Scratch
**Problem**: Implement a fixed-capacity thread-safe queue with blocking `put(item)` and `take()` methods without using JDK blocking queues.

```java
public class CustomBlockingQueue<T> {
    private final Object[] items;
    private int putIndex = 0;
    private int takeIndex = 0;
    private int count = 0;

    private final ReentrantLock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition();
    private final Condition notEmpty = lock.newCondition();

    public CustomBlockingQueue(int capacity) {
        if (capacity <= 0) throw new IllegalArgumentException("Capacity must be positive");
        this.items = new Object[capacity];
    }

    public void put(T item) throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == items.length) {
                notFull.await(); // Releases lock and waits for consumer signal
            }
            items[putIndex] = item;
            if (++putIndex == items.length) putIndex = 0; // Circular wrap
            count++;
            notEmpty.signal(); // Wakes one waiting consumer
        } finally {
            lock.unlock();
        }
    }

    @SuppressWarnings("unchecked")
    public T take() throws InterruptedException {
        lock.lockInterruptibly();
        try {
            while (count == 0) {
                notEmpty.await(); // Releases lock and waits for producer signal
            }
            T item = (T) items[takeIndex];
            items[takeIndex] = null; // Prevent memory leak
            if (++takeIndex == items.length) takeIndex = 0;
            count--;
            notFull.signal(); // Wakes one waiting producer
            return item;
        } finally {
            lock.unlock();
        }
    }
}
```

---

### 5.2 Drill 2: Thread-Safe LRU Cache (O(1) Time)
**Problem**: Design an in-memory Key-Value cache of fixed capacity with $O(1)$ `get()` and `put()` operations that evicts the least recently used entry when full.

```java
public class ConcurrentLRUCache<K, V> {
    private static class Node<K, V> {
        final K key;
        V value;
        Node<K, V> prev, next;
        Node(K key, V value) { this.key = key; this.value = value; }
    }

    private final int capacity;
    private final Map<K, Node<K, V>> map = new ConcurrentHashMap<>();
    private final Node<K, V> head = new Node<>(null, null); // Dummy head
    private final Node<K, V> tail = new Node<>(null, null); // Dummy tail
    private final ReentrantLock listLock = new ReentrantLock();

    public ConcurrentLRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    public V get(K key) {
        Node<K, V> node = map.get(key);
        if (node == null) return null;
        listLock.lock();
        try {
            moveToHead(node);
        } finally {
            listLock.unlock();
        }
        return node.value;
    }

    public void put(K key, V value) {
        listLock.lock();
        try {
            Node<K, V> existing = map.get(key);
            if (existing != null) {
                existing.value = value;
                moveToHead(existing);
            } else {
                if (map.size() >= capacity) {
                    Node<K, V> lru = removeTail();
                    if (lru != null) map.remove(lru.key);
                }
                Node<K, V> newNode = new Node<>(key, value);
                addToHead(newNode);
                map.put(key, newNode);
            }
        } finally {
            listLock.unlock();
        }
    }

    private void addToHead(Node<K, V> node) {
        node.next = head.next;
        node.prev = head;
        head.next.prev = node;
        head.next = node;
    }

    private void removeNode(Node<K, V> node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void moveToHead(Node<K, V> node) {
        removeNode(node);
        addToHead(node);
    }

    private Node<K, V> removeTail() {
        Node<K, V> res = tail.prev;
        if (res == head) return null;
        removeNode(res);
        return res;
    }
}
```

---

### 5.3 Drill 3: Deadlock-Free Dining Philosophers
**Problem**: 5 philosophers sit around a table with 5 forks. Each needs two forks to eat. Prevent deadlock and starvation.

```java
public class DiningPhilosophers {
    private final Object[] forks = new Object[5];

    public DiningPhilosophers() {
        for (int i = 0; i < 5; i++) forks[i] = new Object();
    }

    public void eat(int philosopherId) throws InterruptedException {
        int leftFork = philosopherId;
        int rightFork = (philosopherId + 1) % 5;

        // Break symmetry via Total Lock Ordering: always acquire lower-indexed fork first!
        int firstFork = Math.min(leftFork, rightFork);
        int secondFork = Math.max(leftFork, rightFork);

        synchronized (forks[firstFork]) {
            synchronized (forks[secondFork]) {
                // Eating: Invariant safe, deadlock impossible!
                System.out.printf("Philosopher %d is eating with forks %d and %d%n",
                        philosopherId, firstFork, secondFork);
                Thread.sleep(10);
            }
        }
    }
}
```

---

### 5.4 Drill 4: Zero-Even-Odd Three-Thread Coordination (Semaphore Handshake)
**Problem**: Suppose you are given class `ZeroEvenOdd` with three methods: `zero()`, `even()`, and `odd()`. The same instance is passed to three threads. Thread A calls `zero()`, Thread B calls `even()`, and Thread C calls `odd()`. Output the sequence `0102030405...0N` up to $N$.

```java
public class ZeroEvenOdd {
    private final int n;
    private final Semaphore zeroSem = new Semaphore(1); // Starts unlocked
    private final Semaphore evenSem = new Semaphore(0);
    private final Semaphore oddSem = new Semaphore(0);

    public ZeroEvenOdd(int n) {
        this.n = n;
    }

    public void zero(IntConsumer printNumber) throws InterruptedException {
        for (int i = 1; i <= n; i++) {
            zeroSem.acquire();
            printNumber.accept(0);
            if (i % 2 == 1) {
                oddSem.release(); // Handshake to odd thread
            } else {
                evenSem.release(); // Handshake to even thread
            }
        }
    }

    public void even(IntConsumer printNumber) throws InterruptedException {
        for (int i = 2; i <= n; i += 2) {
            evenSem.acquire();
            printNumber.accept(i);
            zeroSem.release(); // Handshake back to zero thread
        }
    }

    public void odd(IntConsumer printNumber) throws InterruptedException {
        for (int i = 1; i <= n; i += 2) {
            oddSem.acquire();
            printNumber.accept(i);
            zeroSem.release(); // Handshake back to zero thread
        }
    }
}
```

### 5.5 Dual-Condition Bounded Buffer Sequence & State Transitions
Using two distinct condition variables (`notFull` and `notEmpty`) bound to a single `ReentrantLock` completely eliminates the "Thundering Herd" problem by ensuring that signals are directed only to the thread class that can actually make progress:

```mermaid
sequenceDiagram
    autonumber
    actor Producer as Producer Thread
    participant Lock as ReentrantLock
    participant Buffer as Circular Object[Capacity=2]
    participant NotEmpty as Condition notEmpty
    participant NotFull as Condition notFull
    actor Consumer as Consumer Thread

    Producer->>Lock: put(Item 1) -> lockInterruptibly()
    Note over Buffer: Buffer: [Item 1, null] (count = 1)
    Producer->>NotEmpty: signal() (Wakes waiting consumers)
    Producer->>Lock: unlock()

    Producer->>Lock: put(Item 2) -> lockInterruptibly()
    Note over Buffer: Buffer: [Item 1, Item 2] (count = 2 FULL!)
    Producer->>NotEmpty: signal()
    Producer->>Lock: unlock()

    Producer->>Lock: put(Item 3) -> lockInterruptibly()
    Note over Producer,NotFull: Buffer full! while(count == 2) -> notFull.await()<br/>Releases lock & parks Producer
    
    Consumer->>Lock: take() -> lockInterruptibly()
    Note over Buffer: Dequeues Item 1, nulls slot [null, Item 2] (count = 1)
    Consumer->>NotFull: signal() (Wakes waiting Producer ONLY!)
    Consumer->>Lock: unlock()
    Note over Producer: Producer unparks, reacquires lock, inserts Item 3!
```

### 5.6 Dining Philosophers: Deadlock Cycle vs Asymmetric Ordering

```mermaid
flowchart TD
    subgraph SymmetricalDeadlock["Symmetrical Order: Circular Wait (DEADLOCK)"]
        P0["Phil 0 (holds Fork 0)"] -->|"waits for Fork 1"| P1["Phil 1 (holds Fork 1)"]
        P1 -->|"waits for Fork 2"| P2["Phil 2 (holds Fork 2)"]
        P2 -->|"waits for Fork 3"| P3["Phil 3 (holds Fork 3)"]
        P3 -->|"waits for Fork 4"| P4["Phil 4 (holds Fork 4)"]
        P4 -->|"waits for Fork 0"| P0
    end

    subgraph AsymmetricOrder["Asymmetric Ordering: Cycle Broken (DEADLOCK-FREE)"]
        AP0["Phil 0 (Even: picks Left=0, then Right=1)"]
        AP1["Phil 1 (Odd: picks Right=2, then Left=1)"]
        AP4["Phil 4 (Even: picks Left=4, then Right=0)"]
        Broken["Fork 1 has 2 contenders competing in opposite order.<br/>At least 1 philosopher always acquires both forks and eats!"]
    end

    style SymmetricalDeadlock fill:#ffebee,stroke:#c62828
    style AsymmetricOrder fill:#e8f5e9,stroke:#2e7d32
```

### 5.7 Master Classic Concurrency Problems Matrix

| Classic Concurrency Problem | Invariant Guarded | Core Coordination Primitive | Concurrency Bottleneck | Deadlock / Livelock Failure Mode | Real-World Java Application |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Bounded Blocking Queue** | $0 \le \text{count} \le \text{capacity}$ | `ReentrantLock` + 2 `Condition`s | Lock contention on single array lock | Lost wakeup if using single condition with `signal()` | `ArrayBlockingQueue`, Thread pool task queue |
| **Token Bucket Rate Limiter** | $0 \le \text{tokens} \le \text{burstLimit}$ | `ReentrantLock` or Atomic CAS | Contention on timestamp / token variable | Drift on NTP clock jump if using `currentTimeMillis` | API Gateway rate limiting (Stripe, Cloudflare) |
| **Thread-Safe LRU Cache** | Fixed capacity; $O(1)$ eviction | `ReentrantLock` + Doubly Linked List | Reads mutate list (must move accessed node to head) | Lock convoying; `ConcurrentModificationException` | In-memory query caching (Hibernate L2, Caffeine) |
| **Dining Philosophers** | Both adjacent forks required to eat | Total Lock Ordering / Asymmetric Pick | Philosophers waiting on neighbors | Circular wait deadlock if all grab left fork first | Distributed resource allocation without cyclic wait |
| **Readers-Writers Problem** | Multiple readers XOR single writer | `ReentrantReadWriteLock` / `StampedLock` | Writer starvation under constant read load | Lock escalation deadlock (read lock cannot upgrade to write)| Config dictionaries, routing tables |
| **Sleeping Barber Problem** | Barber sleeps when no customers; queue capped | `Semaphore` (customers, barber, mutex) | Thread coordination overhead | Customer abandonment / thread starvation | Thread pool worker lifecycle & rejection policies |
| **Zero-Even-Odd Sequence** | Strict sequential interleaving ($0 \to 1 \to 0 \to 2$) | 3 `Semaphore`s (or 1 Lock + Conditions) | Strict serialized execution (no parallelism) | Desynchronization / thread freeze if permit handoff fails | Coordinated pipeline stages, hardware turn-taking |

### Standalone Verified Example: Coordinated Printing & Token Bucket Limiter
Source: `examples/05-concurrency/drills/RateLimiterAndCoordinatedPrintingDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.concurrent.*;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;

public class RateLimiterAndCoordinatedPrintingDemo {

    // 1. Coordinated Odd-Even Printing using Lock & Condition
    static class OddEvenPrinter {
        private int current = 1;
        private final int max;
        private final Lock lock = new ReentrantLock();
        private final Condition condition = lock.newCondition();

        OddEvenPrinter(int max) { this.max = max; }

        public void printOdd() {
            while (current <= max) {
                lock.lock();
                try {
                    while (current % 2 == 0 && current <= max) {
                        condition.await();
                    }
                    if (current <= max) {
                        System.out.println("[OddThread]  " + current);
                        current++;
                        condition.signalAll();
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    lock.unlock();
                }
            }
        }

        public void printEven() {
            while (current <= max) {
                lock.lock();
                try {
                    while (current % 2 != 0 && current <= max) {
                        condition.await();
                    }
                    if (current <= max) {
                        System.out.println("[EvenThread] " + current);
                        current++;
                        condition.signalAll();
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } finally {
                    lock.unlock();
                }
            }
        }
    }

    // 2. Token Bucket Rate Limiter
    static class TokenBucketRateLimiter {
        private final int maxTokens;
        private final Semaphore semaphore;
        private final ScheduledExecutorService scheduler;

        public TokenBucketRateLimiter(int maxTokens, long refillPeriodMs) {
            this.maxTokens = maxTokens;
            this.semaphore = new Semaphore(maxTokens);
            this.scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
                Thread t = new Thread(r, "TokenRefiller");
                t.setDaemon(true);
                return t;
            });

            this.scheduler.scheduleAtFixedRate(() -> {
                int toAdd = this.maxTokens - semaphore.availablePermits();
                if (toAdd > 0) {
                    semaphore.release(toAdd);
                }
            }, refillPeriodMs, refillPeriodMs, TimeUnit.MILLISECONDS);
        }

        public boolean tryAcquire() {
            return semaphore.tryAcquire();
        }

        public void shutdown() {
            scheduler.shutdown();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Coordinated Odd-Even Thread Printing ===");
        OddEvenPrinter printer = new OddEvenPrinter(6);
        Thread oddThread = new Thread(printer::printOdd, "OddPrinter");
        Thread evenThread = new Thread(printer::printEven, "EvenPrinter");

        oddThread.start();
        evenThread.start();
        oddThread.join();
        evenThread.join();

        System.out.println("\n=== 2. Token Bucket Rate Limiter Verification ===");
        TokenBucketRateLimiter rateLimiter = new TokenBucketRateLimiter(2, 100);

        System.out.println("Acquire 1: " + rateLimiter.tryAcquire()); // true
        System.out.println("Acquire 2: " + rateLimiter.tryAcquire()); // true
        System.out.println("Acquire 3 (exceeds burst capacity): " + rateLimiter.tryAcquire()); // false

        System.out.println("Waiting 120ms for token refill...");
        Thread.sleep(120);
        System.out.println("Acquire 4 after refill: " + rateLimiter.tryAcquire()); // true

        rateLimiter.shutdown();
    }
}
```

### Verified Real Output
```text
=== 1. Coordinated Odd-Even Thread Printing ===
[OddThread]  1
[EvenThread] 2
[OddThread]  3
[EvenThread] 4
[OddThread]  5
[EvenThread] 6

=== 2. Token Bucket Rate Limiter Verification ===
Acquire 1: true
Acquire 2: true
Acquire 3 (exceeds burst capacity): false
Waiting 120ms for token refill...
Acquire 4 after refill: true
```

---

## 7. Gotchas and Traps

### Trap 1: Deadlock in Alternating Printing via `notify()`
In coordinated printing problems with more than 2 threads (e.g. printing 1, 2, 3 across 3 threads), using `notify()` instead of `notifyAll()` causes deadlocks. If Thread 1 finishes and notifies Thread 3 instead of Thread 2, Thread 3 checks the condition, sees it is not its turn, goes back to sleep, and all threads freeze. Always use `condition.signalAll()` or dedicated condition queues per thread.

### Trap 2: Memory Leaks in Custom Queues
In `CustomBlockingQueue`, when an item is removed from the array:
```java
// BUG: Memory Leak!
T item = (T) items[takeIndex++];
return item;
```
If you do not set `items[takeIndex] = null;`, the array retains a strong reference to the object until overwritten. In a queue holding large 10 MB payloads, memory stays rooted on the heap indefinitely.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: `StampedLock` and `ConcurrentHashMap.computeIfAbsent()` streamline lock-free caching patterns.
- **Java 21 (LTS)**: Virtual threads make building high-concurrency rate limiters simpler; threads can block on semaphores without wasting OS kernel threads.
- **Java 25 (LTS)**: Scoped Values integrate with coordinated task pipelines for clean context propagation.

---

## 9. Production Reality
1. **Token Bucket vs Leaky Bucket vs Sliding Window**:
   - **Token Bucket**: Allows bursts of traffic up to bucket capacity; great for API gateways (Stripe, GitHub APIs).
   - **Leaky Bucket**: Enforces strict constant-rate egress smoothing; great for packet shaping.
   - **Sliding Window Log**: Eliminates window boundary burst doubling at the cost of higher in-memory timestamp tracking.
2. **LRU Cache Concurrency Contention**:
   In high-read production caches (e.g. Caffeine Cache), moving nodes in a doubly-linked list on every single read causes severe lock contention. Caffeine avoids this by using **Read Buffers (RingBuffers)**: reads record cache hits into lock-free ring buffers, and a background thread drains the buffers in batches to update LRU order.

---

## 10. Trade-Offs and Decision Guide

| Rate Limiter Algorithm | Burst Allowed? | Memory Footprint | Time Complexity | Accuracy |
| :--- | :--- | :--- | :--- | :--- |
| **Token Bucket** | Yes (up to bucket size) | $O(1)$ (counter + timestamp)| $O(1)$ | High |
| **Leaky Bucket** | No (strict smooth rate)| $O(1)$ (counter) | $O(1)$ | High |
| **Fixed Window** | Yes (2x burst at boundary)| $O(1)$ (counter per window) | $O(1)$ | Low (boundary flaws) |
| **Sliding Window Log**| Yes | $O(N)$ (timestamps stored) | $O(\log N)$ or $O(N)$ | Highest (exact) |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **How do you coordinate two threads to alternate printing odd and even numbers?**
   - *60-Second Spoken Answer*: "We use a shared state variable `current` protected by a `ReentrantLock` and a `Condition` (or `synchronized` and `wait/notifyAll`). The odd thread checks `while (current % 2 == 0) condition.await()`, prints the odd number, increments `current`, and calls `condition.signalAll()`. The even thread does the symmetric check for even numbers."

2. **What is the difference between a Token Bucket and a Leaky Bucket?**
   - *60-Second Spoken Answer*: "A Token Bucket allows bursts of requests up to its maximum token capacity while refilling tokens at a constant rate. A Leaky Bucket processes requests at a strictly constant rate regardless of bursts, smoothing out traffic spikes like water leaking through a small hole."

3. **Why do we need a doubly-linked list in an LRU Cache?**
   - *60-Second Spoken Answer*: "A doubly-linked list allows $O(1)$ removal and insertion of nodes at both the head and tail, as well as $O(1)$ moving of an existing node to the head when accessed, provided we have direct pointer access to the node from a hash map."

### Intermediate Questions
4. **How do you solve the Dining Philosophers problem without deadlocks?**
   - *60-Second Spoken Answer*: "The deadlock occurs because of Circular Wait when every philosopher grabs their left fork simultaneously. We break Circular Wait using Total Lock Ordering: each philosopher always acquires the lower-indexed fork first, and the higher-indexed fork second. For the last philosopher, this reverses their acquisition order, breaking the cycle and guaranteeing deadlock-free execution."
   - *Deep Dive*: Explain how the alternative solution—limiting the table to 4 philosophers via a Semaphore—also prevents deadlocks by breaking Hold and Wait.

5. **In a custom Bounded Blocking Queue, why must we null out elements upon removal?**
   - *60-Second Spoken Answer*: "Because the underlying storage is an object array that persists across the queue's lifetime. If we simply advance the `takeIndex` without setting `items[takeIndex] = null`, the array maintains a strong reference to the dequeued object on the heap. Even though the application considers the item removed, the Garbage Collector cannot reclaim it, leading to memory leaks."

6. **How does a Sliding Window Log rate limiter work?**
   - *60-Second Spoken Answer*: "It maintains a queue of timestamps for each user. When a request arrives, it evicts all timestamps older than `currentTime - windowSize`. If the remaining timestamps are less than the limit, the current timestamp is appended and the request is allowed. Otherwise, it is rejected. It provides exact rate limiting without boundary doubling flaws."

### Senior/Staff Questions
7. **How does Caffeine Cache avoid lock contention on cache reads?**
   - *60-Second Spoken Answer*: "Traditional LRU caches lock the linked list on every `get()` to move the node to the head, creating severe write contention on reads. Caffeine eliminates this by treating reads as immutable lookups in a `ConcurrentHashMap` and writing the accessed key into a thread-local lock-free ring buffer. A maintenance task drains these ring buffers in asynchronous batches to reorder the eviction list, achieving near-perfect read concurrency."

8. **How would you implement FooBar alternate printing across two threads?**
   - *60-Second Spoken Answer*: "Maintain a boolean flag `fooTurn = true` protected by a `ReentrantLock` and a `Condition`. Thread Foo loops: locks, awaits `while (!fooTurn)`, prints 'Foo', sets `fooTurn = false`, signals all, and unlocks. Thread Bar loops: locks, awaits `while (fooTurn)`, prints 'Bar', sets `fooTurn = true`, signals all, and unlocks."

9. **Design a thread-safe Rate Limiter that supports multiple pricing tiers and distributed synchronization.**
   - *60-Second Spoken Answer*: "At the single-instance layer, use a Token Bucket backed by atomic CAS timestamps. For distributed multi-node rate limiting, use Redis with a Lua script executing a Token Bucket or Sliding Window Log to guarantee atomicity in a single round-trip. For high availability, implement local token batching: nodes pre-allocate buckets of 100 tokens from Redis to avoid network latency on every request."

10. **Why does Java use Mesa monitor semantics instead of Hoare monitor semantics, and what are the exact coding implications?**
    - *60-Second Spoken Answer*: "Under Hoare monitor semantics, when Thread A calls `signal()`, the monitor lock is immediately transferred to the awakened Thread B, guaranteeing that the condition predicate is strictly true when B resumes. Under Java's Mesa monitor semantics, `signal()` merely moves Thread B from the condition queue to the lock sync queue; Thread A continues holding the lock until its own critical section finishes. Consequently, by the time Thread B actually re-acquires the lock, an intervening thread C may have barged in and altered the shared state. This makes wrapping `condition.await()` inside a `while (!conditionMet)` loop mandatory rather than optional."
    - *Follow-up*: What other factor makes `while` mandatory? Spurious wakeups by the operating system kernel and POSIX thread implementation.

11. **What causes the 'Thundering Herd' problem in condition queues, and how does `signal()` with dual conditions eliminate it?**
    - *60-Second Spoken Answer*: "The Thundering Herd occurs when a single condition queue uses `notifyAll()` or `signalAll()` to wake up multiple threads when only one can proceed. For instance, in a bounded buffer with 20 waiting producers and 20 waiting consumers, calling `notifyAll()` wakes all 40 threads. All 40 contend for the lock; 39 discover they cannot make progress and park again, wasting CPU cycles and context switches. By splitting the queue into two dedicated conditions (`notFull` for producers, `notEmpty` for consumers), a consumer calls `notFull.signal()`, waking exactly one producer without disturbing any consumer threads."
    - *Follow-up*: When is `signalAll()` actually necessary on a condition? When threads wait on varying state thresholds (e.g. allocating memory buffers of different sizes) where waking only one thread might wake a thread whose request cannot be satisfied.

12. **How do you design a lock-free bounded queue using CAS and ring buffers, and what is the trade-off vs `ArrayBlockingQueue`?**
    - *60-Second Spoken Answer*: "A lock-free bounded queue uses a fixed-size array and atomic sequence numbers (`head` and `tail`) updated via CAS. Producers claim slots by advancing `tail` with `compareAndSet()`, and consumers advance `head`. When the buffer is full or empty, threads either busy-spin using `Thread.onSpinWait()` or yield. The trade-off is extreme throughput and sub-microsecond latency (millions of ops/sec with zero context switches) versus heavy CPU burn. `ArrayBlockingQueue` uses AQS locks to park threads in the OS kernel, conserving CPU at the cost of context-switch latency."
    - *Follow-up*: What library implements this pattern? The LMAX Disruptor, which uses cache-line padding and sequence barriers.

13. **Explain how you would implement a distributed rate limiter across a multi-node microservice cluster.**
    - *60-Second Spoken Answer*: "For a distributed microservice cluster, individual in-memory token buckets cannot coordinate across nodes. We use a centralized Redis cluster executing a Token Bucket or Sliding Window Log via an atomic Lua script. The script takes the client ID, window size, and max tokens, calculates elapsed time, updates the bucket in Redis in a single atomic round-trip, and returns 1 (allow) or 0 (reject). To prevent Redis becoming a network bottleneck under millions of QPS, instances can use Local Token Batching: each node pre-allocate blocks of tokens (e.g. 100 tokens at a time) from Redis, decrementing locally until the batch is exhausted."
    - *Follow-up*: How do you handle Redis failures? Fall back to local in-memory token buckets (fail-open or degraded mode) with circuit breakers.

14. **How do you solve the Readers-Writers problem with writer-preference to avoid writer starvation in Java?**
    - *60-Second Spoken Answer*: "In naive reader-preference models, as long as at least one reader holds the lock, incoming readers can acquire it, starving waiting writers indefinitely if there is a continuous stream of reads. In Java's `ReentrantReadWriteLock(true)` (fair mode), threads acquire locks in strict FIFO arrival order: if a writer requests the lock, subsequent readers are enqueued behind the writer, guaranteeing bounded wait time. Alternatively, `StampedLock` provides optimistic reads that do not acquire a read lock at all, allowing writers to acquire the write lock without waiting for readers."
    - *Follow-up*: Can a thread holding a read lock upgrade to a write lock in `ReentrantReadWriteLock`? No! Lock upgrading is not supported and immediately deadlocks if attempted because both readers wait for each other to release the read lock.

15. **Why does Caffeine Cache use lock-free ring buffers for read recordings instead of updating the LRU list directly?**
    - *60-Second Spoken Answer*: "In a traditional LRU cache, every `get()` must move the accessed node to the head of a doubly-linked list. This turns every read operation into a synchronized write, causing intense lock contention on multi-core servers where 95%+ of operations are reads. Caffeine decouples reads from eviction maintenance: reads perform lock-free hash lookups and record the accessed key into a thread-local, striped ring buffer (`StripedBuffer`). A background actor/maintenance thread drains these buffers in batches and applies the eviction list updates asynchronously."
    - *Follow-up*: What eviction algorithm does Caffeine use? Window TinyLFU (W-TinyLFU), which combines frequency and recency using Count-Min Sketch.

16. **How does the classic Sleeping Barber concurrency problem map to modern thread pool architectures?**
    - *60-Second Spoken Answer*: "The Sleeping Barber problem is the theoretical foundation of thread pools: the barber represents a worker thread, the waiting room chairs represent a bounded task queue (`ArrayBlockingQueue`), customer arrival represents task submission (`submit()`), and a full waiting room represents task rejection (`RejectedExecutionHandler`). If no tasks exist, the barber sleeps on an AQS condition queue. When a task arrives, it wakes the barber; if the chairs are full, the arriving customer is turned away (`AbortPolicy`)."
    - *Follow-up*: How do you implement this in Java without `ThreadPoolExecutor`? Using three Semaphores: `customers` (starts 0), `barber` (starts 0), and `mutex` (starts 1) to guard chair capacity.

17. **What is memory loitering in custom collection/queue implementations, and how do you diagnose it with heap dump analysis?**
    - *60-Second Spoken Answer*: "Memory loitering occurs when an internal data structure (such as an array-backed ring buffer) holds references to elements that have been logically removed from the application's perspective. For example, in `CustomBlockingQueue.take()`, if you retrieve `items[takeIndex]` and increment the index without setting `items[takeIndex] = null`, the array retains a strong reference. In a long-running queue that processed large payloads, these objects cannot be reclaimed by GC. In Eclipse MAT, you diagnose this by inspecting the dominator tree or checking 'Paths to GC Roots', revealing strong references rooted in the queue array."
    - *Follow-up*: How does this differ from a classic memory leak? In loitering, the references are eventually overwritten when the ring buffer wraps around, but memory remains pinned for unpredictable durations."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Queue Put Without While Loop
```java
public synchronized void put(Object x) throws InterruptedException {
    if (count == items.length) {
        wait();
    }
    items[putIndex++] = x;
    count++;
    notifyAll();
}
```
**Question**: What is the bug?
<details><summary>Solution</summary>
Using <code>if</code> instead of <code>while</code>! If a spurious wakeup occurs, or if another thread inserts an item before this thread re-acquires the monitor, <code>count == items.length</code> will still be true, causing an <code>ArrayIndexOutOfBoundsException</code> or overwriting data. Always use <code>while (count == items.length) wait();</code>.
</details>

### Exercise 2: Token Bucket Permit Leak
```java
public boolean tryAcquire() {
    if (semaphore.tryAcquire()) {
        try {
            return true;
        } finally {
            semaphore.release(); // Bug!
        }
    }
    return false;
}
```
**Question**: What is the bug?
<details><summary>Solution</summary>
It immediately releases the permit inside the finally block! A rate limiter must <em>consume</em> the token to represent request usage; releasing it immediately means the token count never decreases, rendering the rate limiter completely ineffective!
</details>

### Exercise 3: The Coordinated Printing Deadlock via `notify()`
```java
public class SequencePrinter {
    private int state = 1;

    public synchronized void print1() throws InterruptedException {
        while (state != 1) wait();
        System.out.print("1");
        state = 2;
        notify(); // Subtle bug with > 2 threads!
    }

    public synchronized void print2() throws InterruptedException {
        while (state != 2) wait();
        System.out.print("2");
        state = 3;
        notify(); // Subtle bug!
    }

    public synchronized void print3() throws InterruptedException {
        while (state != 3) wait();
        System.out.print("3");
        state = 1;
        notify(); // Subtle bug!
    }
}
```
**Question**: Why does running these three methods in a loop across three threads randomly hang forever?
<details><summary>Solution</summary>
<b>Lost Wakeup Deadlock via <code>notify()</code>!</b>
With 3 threads, when Thread 1 finishes printing "1" and sets <code>state = 2</code>, it calls <code>notify()</code>.
The JVM may choose to wake <b>Thread 3</b> instead of Thread 2.
Thread 3 wakes up, evaluates <code>while (state != 3)</code> (which is true, because state is 2!), and calls <code>wait()</code> without notifying anyone else!
Thread 2 is still waiting for a notification, Thread 3 is back to sleep, and Thread 1 is waiting for its turn. All three threads are permanently blocked on <code>wait()</code>!
<br/><b>Fix</b>: Replace <code>notify()</code> with <code>notifyAll()</code>, or use three separate semaphores/conditions.
</details>

### Exercise 4: The LRU Cache Concurrent Modification Bug
```java
public class SimpleLRU<K, V> extends LinkedHashMap<K, V> {
    private final int maxEntries;
    public SimpleLRU(int maxEntries) {
        super(maxEntries, 0.75f, true); // access-order = true
        this.maxEntries = maxEntries;
    }
    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > maxEntries;
    }
}

// In multi-threaded service:
Map<String, String> cache = Collections.synchronizedMap(new SimpleLRU<>(100));
```
**Question**: What happens when multiple threads perform concurrent `get()` calls on `cache`?
<details><summary>Solution</summary>
While <code>Collections.synchronizedMap</code> synchronizes top-level map methods, iterating over the map or compound operations without external synchronization throws <code>ConcurrentModificationException</code>!
Crucially, with <code>access-order = true</code>, even a <code>get()</code> call structurally mutates the internal doubly linked list by moving the accessed node to the end. If Thread A iterates over <code>cache.keySet()</code> while Thread B calls <code>cache.get("key")</code>, Thread A immediately crashes with <code>ConcurrentModificationException</code> or enters an infinite loop if pointers are corrupted under concurrent access!
</details>

### Exercise 5: The Token Bucket Clock Skew Vulnerability
```java
public class FragileRateLimiter {
    private long lastRefill = System.currentTimeMillis();
    private double tokens = 10.0;

    public synchronized boolean allowRequest() {
        long now = System.currentTimeMillis();
        long elapsed = now - lastRefill; // Vulnerable to NTP adjustments!
        tokens = Math.min(10.0, tokens + (elapsed * 0.01));
        lastRefill = now;
        if (tokens >= 1.0) {
            tokens -= 1.0;
            return true;
        }
        return false;
    }
}
```
**Question**: What catastrophic bug occurs when an OS NTP time synchronization syncs the system clock backward by 2 seconds?
<details><summary>Solution</summary>
<b>Negative Elapsed Time Calculation!</b>
If the server's wall clock is adjusted backward by NTP (e.g. backward leap or clock slew correction), <code>now &lt; lastRefill</code>.
<code>elapsed</code> becomes <b>negative</b>! <code>tokens + (elapsed * 0.01)</code> reduces the available tokens, potentially dropping <code>tokens</code> into negative numbers and freezing the rate limiter from allowing requests until the clock catches up!
<br/><b>Fix</b>: Always use monotonic time:
<pre><code>long now = System.nanoTime(); // Monotonic time, immune to wall-clock adjustments!</code></pre>
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"In Dining Philosophers, philosophers should pick up both forks at the same time using a single lock."*
  **Correction**: While locking the entire table with a single lock prevents deadlocks, it forces all philosophers to eat one at a time, destroying concurrency. Total Lock Ordering allows non-adjacent philosophers (e.g. Philosopher 0 and Philosopher 2) to eat simultaneously.
- **Wrong**: *"Token bucket cannot handle bursts of traffic."*
  **Correction**: Token bucket is specifically designed to allow bursts of traffic up to the bucket's maximum capacity. Leaky bucket is the algorithm that prevents bursts.

---

## 14. Revision Box
- Custom bounded blocking queues require low-level `ReentrantLock` with dual `Condition` queues.
- Always use `while` loops for condition waiting to guard against spurious wakeups.
- Null out removed array elements in custom queues to prevent memory leaks.
- Total Lock Ordering solves Dining Philosophers by breaking circular wait.
- Token Bucket allows bursts; Leaky Bucket smooths rates; Sliding Window Log eliminates boundary spikes.
- Coordinated thread printing requires alternating turn state flags and signaling.

### 10-Item Rapid Recall Checklist
1. **Mesa Monitor Semantics Rule**: Java condition signaling does not transfer lock ownership immediately. Always enclose `condition.await()` in `while (!conditionMet)`.
2. **Dual Condition Separation**: Separate bounded buffer wait queues into `notFull` and `notEmpty` conditions to avoid waking the wrong thread class and eliminate the Thundering Herd.
3. **`signal()` vs `signalAll()`**: Use `signal()` only when exactly one thread can consume the notification and all threads wait for the same predicate; use `signalAll()` for multi-threshold conditions.
4. **Memory Loitering Elimination**: Explicitly null out array references on `take()` (`items[takeIndex] = null;`) so GC can reclaim popped objects immediately.
5. **Dining Philosophers Asymmetric Fix**: Break the Circular Wait condition by ordering fork acquisitions (odd philosophers pick right first; even philosophers pick left first).
6. **Token Bucket Monotonic Time**: Always compute elapsed refill time using `System.nanoTime()` rather than `System.currentTimeMillis()` to prevent NTP backward clock skew bugs.
7. **LRU Cache Read-Contention Dilemma**: In an LRU cache, reads mutate the linked list to update access order. High-performance caches (Caffeine) decouple reads via thread-local ring buffers.
8. **Three-Thread Sequence Coordination**: Multi-thread handshakes (Zero-Even-Odd, FooBar) are cleanest when using distinct `Semaphore` permits or state flags with targeted signaling.
9. **Readers-Writers Lock Escalation Warning**: `ReentrantReadWriteLock` strictly forbids upgrading from a read lock to a write lock; attempting it causes immediate unrecoverable deadlock.
10. **Sleeping Barber Mapping**: Directly maps to thread pools: barber is worker thread, waiting chairs are bounded queue, customer arrival is `execute()`, full shop is rejection handler.

---

## 15. Sources
- Brian Goetz: *Java Concurrency in Practice*, Chapter 14: Building Custom Synchronizers
- Edsger W. Dijkstra: *Hierarchical Ordering of Sequential Processes (Dining Philosophers)*
- Ben Manes: *Design of Caffeine Cache & Concurrent LRU Eviction*
- Martin Fowler: *Token Bucket and Rate Limiting Patterns*
