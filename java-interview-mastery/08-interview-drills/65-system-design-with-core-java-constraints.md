# 65: System Design with Core Java Constraints

## 1. Title and Metadata Block
- **Topic**: In-Memory Low-Level System Design (LLD) using Core Java and Concurrency Primitives
- **Module**: `08-interview-drills`
- **Difficulty**: Staff / Architect
- **Estimated Study Time**: 90 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 17]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
Low-Level Design (LLD) and Machine Coding rounds at top-tier companies test whether you can translate a high-level system requirement into a **production-grade, thread-safe Java service**:
1. **Concurrency Rigor**: Can you design an in-memory cache, rate limiter, or task scheduler without race conditions, deadlocks, or lock starvation under heavy load?
2. **Memory & Eviction Policies**: How do you implement Least Recently Used (LRU), Least Frequently Used (LFU), or Time-To-Live (TTL) expiration without unbounded memory leaks?
3. **Locking Trade-offs**: When should you use a coarse `ReentrantLock`, when should you use lock-striping (like `ConcurrentHashMap`), and when should you use lock-free atomic math?
4. **Clean Abstractions**: Can you build pluggable interfaces (Strategy pattern) for eviction, storage engines, and scheduling policies?

**What separates a 3-year answer from an 8-year answer:**
- **3-year candidate**: Uses `HashMap` with `synchronized` methods. Leaves expired TTL entries in memory forever (memory leak). Implements rate limiting with `Thread.sleep()`.
- **8-year senior engineer**: Uses `ConcurrentHashMap` with lazy expiration on `get()` combined with a background periodic sweeper thread or `DelayQueue`. Implements Token Bucket / Leaky Bucket using high-precision fractional nano-token math. Avoids coarse locks and explains CPU cache false sharing and GC pressure.

---

## 3. Prerequisites and Links
- [44-locks-and-conditions.md](../05-concurrency/44-locks-and-conditions.md) — ReentrantLock, Condition variables, and StampedLock.
- [48-concurrent-collections-and-blocking-queues.md](../05-concurrency/48-concurrent-collections-and-blocking-queues.md) — ConcurrentHashMap, DelayQueue, and SynchronousQueue.
- [53-concurrency-design-patterns-and-thread-safe-class-checklist.md](../05-concurrency/53-concurrency-design-patterns-and-thread-safe-class-checklist.md) — Thread-safe class audit checklists.

---

## 4. Key Architectural Blueprints in Core Java

### 1. In-Memory Cache with TTL and LRU Eviction
- **Data Structures**:
  - `LinkedHashMap` with access-order (`new LinkedHashMap<>(cap, 0.75f, true)`).
  - Wrapper `CacheEntry<V>` storing `expiresAt = System.currentTimeMillis() + ttlMillis`.
- **Eviction Strategy**:
  - **Eager Passive**: When `get(key)` is invoked, check `entry.isExpired()`. If expired, delete and return null.
  - **Active Sweeper**: Background virtual thread wakes up every $N$ seconds to sample and evict expired keys.
  - **Capacity Overflow**: `removeEldestEntry()` automatically evicts LRU entries when map size exceeds capacity.

### 2. Token Bucket Rate Limiter
- **Concept**: A bucket has a maximum capacity $B$ and continuously refills at a rate of $R$ tokens per second. Incoming requests consume $K$ tokens.
- **Math without Background Threads**: Instead of running a background timer that adds tokens every second, compute tokens lazily on arrival:
  $$\text{newTokens} = (\text{currentTime} - \text{lastRefillTime}) \times \text{refillRate}$$
  $$\text{tokens} = \min(\text{capacity}, \text{tokens} + \text{newTokens})$$
  This eliminates background thread overhead completely!

### 3. In-Memory Delayed Task Scheduler
- **Data Structure**: `java.util.concurrent.DelayQueue<DelayedTask>`.
- **Worker**: Dedicated consumer thread (or virtual thread) calls `delayQueue.take()`. The thread blocks until the nearest task's delay has elapsed, providing precise zero-polling execution.

### 4. Thread-Safe Bounded Connection Pool via Dynamic Proxy
- **Concept**: Intercepts `connection.close()` calls from client code so physical database sockets are recycled back to the pool rather than severed.
- **Data Structures**: `ArrayBlockingQueue<PhysicalConnection>` or `Semaphore` bounding concurrency.
- **Interception Mechanism**: Wraps the physical connection in a `java.lang.reflect.Proxy`. When `proxy.close()` is invoked, the `InvocationHandler` catches the call, cancels physical closing, and re-enqueues the connection back into the pool.

### 5. Asynchronous Pub-Sub Event Bus with Failure Isolation
- **Concept**: Decouples event producers from slow or failing consumers.
- **Data Structures**: `ConcurrentHashMap<Class<? extends Event>, CopyOnWriteArraySet<Consumer<Event>>>` for topic subscriptions.
- **Isolation Mechanism**: Dedicated bounded `ThreadPoolExecutor` with `ArrayBlockingQueue` per subscriber or topic. Each subscriber callback runs in an isolated `try-catch` block so slow or crashing subscribers never impact others.

---

### Architectural Sequence 1: Dual-Strategy TTL Cleanup (Lazy + DelayQueue Reaper)

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Map as ConcurrentHashMap<K, CacheEntry<V>>
    participant DQ as DelayQueue<DelayedKey<K>>
    participant Reaper as Background Daemon Thread

    Client->>Map: put(key="user:1", val=Data, ttl=500ms)
    Map->>DQ: offer(DelayedKey(key="user:1", expiry=now+500ms))
    Map-->>Client: Success

    Note over Reaper,DQ: Reaper parks non-blockingly on DQ.take()
    Note over DQ: 500ms elapses...
    DQ-->>Reaper: Unparks & returns DelayedKey("user:1")
    Reaper->>Map: get("user:1")
    Note over Reaper: Verifies entry has not been overwritten!
    Reaper->>Map: remove("user:1", expiredEntry) (Atomic CAS!)
    Note over Map: Memory freed proactively with zero CPU polling!
```

---

### Architectural Sequence 2: Connection Pool Dynamic Proxy Interception

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Proxy as Connection Proxy (java.lang.reflect.Proxy)
    participant Handler as PooledInvocationHandler
    participant Pool as ArrayBlockingQueue<PhysicalConnection>
    participant RealSocket as Physical JDBC Socket

    Client->>Pool: acquireConnection(timeout)
    Pool-->>Handler: Takes PhysicalConnection from queue
    Handler-->>Proxy: Instantiates Proxy wrapping socket
    Pool-->>Client: Returns Proxy to client
    Client->>Proxy: executeQuery("SELECT 1")
    Proxy->>RealSocket: Forwards directly to real socket
    RealSocket-->>Client: Returns ResultSet
    Client->>Proxy: close() [e.g. via try-with-resources]
    Proxy->>Handler: invoke(method="close")
    Note over Handler: Intercepts close()! Suppresses socket termination!
    Handler->>Pool: offer(PhysicalConnection)
    Note over Pool: Physical socket recycled back to pool queue!
```

---

### Master Core Java LLD Architecture Blueprints Matrix

| System Scenario | Core Data Structures | Concurrency & Sync Primitives | Eviction & Lifecycle Strategy |
|---|---|---|---|
| **In-Memory KV Cache** | `ConcurrentHashMap` + `DelayQueue` + Doubly-Linked List | Atomic CAS (`putIfAbsent`, `remove(k, v)`) + Lock-Striping | Dual-strategy: Lazy check on `get()` + Proactive `DelayQueue` daemon + LRU `removeEldestEntry`. |
| **Connection Pool** | `ArrayBlockingQueue` / `FastList` | Bounded Blocking Queue + CAS handoffs (`ConcurrentBag`) | Dynamic Proxy intercepts `close()`; returns physical socket to queue; leak detection timers. |
| **Pub-Sub Event Bus** | `ConcurrentHashMap` + `CopyOnWriteArraySet` | Dedicated `ThreadPoolExecutor` + Bounded `ArrayBlockingQueue` | Subscriber failure isolation via independent worker tasks; `CallerRunsPolicy` on queue saturation. |
| **Rate Limiter** | Atomic numeric state (`double tokens, long lastRefillNanos`) | `ReentrantLock` or `AtomicLong` CAS bit-packing | Fractional nano-token math computed lazily on request arrival; zero background threads. |
| **In-Memory Scheduler** | `DelayQueue<ScheduledTask>` + `ConcurrentHashMap` | Condition-based parking + Thread Pool dispatch | Leader-Follower thread pool or single reaper dispatching to worker executor on delay expiry. |

---

### In-Memory Core Java vs External Distributed Engine Trade-Offs

| System | Core Java In-Process Solution | Distributed Alternative (Redis / Kafka / HikariCP) | Primary Architectural Trade-Off |
|---|---|---|---|
| **KV Cache** | `ConcurrentHashMap` + `DelayQueue` | Redis / KeyDB | Sub-microsecond local RAM latency vs node-restart data loss & JVM heap limits. |
| **Connection Pool** | `ArrayBlockingQueue` + Dynamic Proxy | HikariCP | Educational clarity vs byte-code synthesized fast delegates & lock-free `ConcurrentBag`. |
| **Pub-Sub Bus** | `ConcurrentHashMap` + Thread Pool | Apache Kafka / RabbitMQ | Zero infrastructure overhead vs lack of disk durability, consumer group rebalancing, and message replay. |
| **Rate Limiter** | Token Bucket with monotonic nanos | Distributed Redis Lua Token Bucket | Zero network hops ($< 10\text{ ns}$) vs inability to enforce aggregate rate limits across multi-node clusters. |

## 5. Code Examples and Verified Output

Source mirrored in [CoreJavaSystemDesignDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/08-interview-drills/systemdesign/CoreJavaSystemDesignDemo.java).

```java
package com.interview.mastery.drills;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.locks.ReentrantLock;

public class CoreJavaSystemDesignDemo {

    // 1. Thread-Safe In-Memory LRU Cache with TTL
    public static class TtlLruCache<K, V> {
        private final int capacity;
        private final long ttlMillis;
        private final ReentrantLock lock = new ReentrantLock();

        private static class CacheEntry<V> {
            final V value;
            final long expiresAt;

            CacheEntry(V value, long ttlMillis) {
                this.value = value;
                this.expiresAt = System.currentTimeMillis() + ttlMillis;
            }

            boolean isExpired() {
                return System.currentTimeMillis() > expiresAt;
            }
        }

        private final Map<K, CacheEntry<V>> map;

        public TtlLruCache(int capacity, long ttlMillis) {
            this.capacity = capacity;
            this.ttlMillis = ttlMillis;
            this.map = new LinkedHashMap<>(capacity, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<K, CacheEntry<V>> eldest) {
                    return size() > TtlLruCache.this.capacity;
                }
            };
        }

        public void put(K key, V value) {
            lock.lock();
            try {
                map.put(key, new CacheEntry<>(value, ttlMillis));
            } finally {
                lock.unlock();
            }
        }

        public V get(K key) {
            lock.lock();
            try {
                CacheEntry<V> entry = map.get(key);
                if (entry == null) return null;
                if (entry.isExpired()) {
                    map.remove(key);
                    return null;
                }
                return entry.value;
            } finally {
                lock.unlock();
            }
        }

        public int size() {
            lock.lock();
            try {
                return map.size();
            } finally {
                lock.unlock();
            }
        }
    }

    // 2. Token Bucket Rate Limiter
    public static class TokenBucketRateLimiter {
        private final long capacity;
        private final double refillRatePerSec;
        private double tokens;
        private long lastRefillTimestamp;
        private final ReentrantLock lock = new ReentrantLock();

        public TokenBucketRateLimiter(long capacity, double refillRatePerSec) {
            this.capacity = capacity;
            this.refillRatePerSec = refillRatePerSec;
            this.tokens = capacity;
            this.lastRefillTimestamp = System.nanoTime();
        }

        public boolean tryAcquire(long requiredTokens) {
            lock.lock();
            try {
                refill();
                if (tokens >= requiredTokens) {
                    tokens -= requiredTokens;
                    return true;
                }
                return false;
            } finally {
                lock.unlock();
            }
        }

        private void refill() {
            long now = System.nanoTime();
            double seconds = (now - lastRefillTimestamp) / 1_000_000_000.0;
            tokens = Math.min(capacity, tokens + seconds * refillRatePerSec);
            lastRefillTimestamp = now;
        }
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("=== 1. Thread-Safe In-Memory LRU Cache with TTL ===");
        TtlLruCache<String, String> cache = new TtlLruCache<>(2, 200);

        cache.put("user:1", "Alice");
        cache.put("user:2", "Bob");
        System.out.println("Get user:1: " + cache.get("user:1")); // user:1 accessed (MRU)

        cache.put("user:3", "Charlie"); // Evicts LRU ("user:2")
        System.out.println("Get user:2 (expected null, evicted): " + cache.get("user:2"));
        System.out.println("Get user:3: " + cache.get("user:3"));

        System.out.println("Sleeping 250ms for TTL expiration...");
        Thread.sleep(250);
        System.out.println("Get user:1 after TTL (expected null): " + cache.get("user:1"));

        System.out.println("\n=== 2. Token Bucket Rate Limiter ===");
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(3, 1.0);

        for (int i = 1; i <= 5; i++) {
            boolean allowed = limiter.tryAcquire(1);
            System.out.printf("Request %d: %s%n", i, allowed ? "ALLOWED" : "REJECTED (Rate limit exceeded)");
        }
    }
}
```

### Verified Real Output
```text
=== 1. Thread-Safe In-Memory LRU Cache with TTL ===
Get user:1: Alice
Get user:2 (expected null, evicted): null
Get user:3: Charlie
Sleeping 250ms for TTL expiration...
Get user:1 after TTL (expected null): null

=== 2. Token Bucket Rate Limiter ===
Request 1: ALLOWED
Request 2: ALLOWED
Request 3: ALLOWED
Request 4: REJECTED (Rate limit exceeded)
Request 5: REJECTED (Rate limit exceeded)
```

---

## 6. Architectural Deep Dives for Core LLD Scenarios

### Scenario A: In-Memory Key-Value Store with Log Compaction
- **Architecture**: Append-only log on disk + In-memory Hash Index (Bitcask architecture).
- **Core Java Details**: `FileChannel` writes key-value pairs sequentially. `ConcurrentHashMap<String, Long>` stores byte offsets in the log file.
- **Compaction**: Background thread iterates over the log file, copies only the latest values for each key into a new consolidated file, and atomically swaps file descriptors.

### Scenario B: In-Memory Event Bus with Consumer Groups
- **Architecture**: Pluggable publish-subscribe engine inspired by Apache Kafka.
- **Components**:
  - `Topic`: Backed by a thread-safe ring buffer or `ArrayList<Event>` with index-based offset tracking.
  - `ConsumerGroup`: Tracks `committedOffset` per consumer group.
  - Multi-consumer dispatch: Each consumer maintains its own pull offset, reading independently without copying the underlying event payload.

---

## 7. Common Gotchas & Traps in LLD Rounds
1. **Passive-Only TTL Expiration**:
   - If keys are written with a 5-minute TTL and never read again, passive expiration on `get()` never triggers! The memory remains allocated indefinitely, leading to an `OutOfMemoryError`. Always combine passive expiration with a periodic active background cleaner.
2. **Coarse Locking Bottle-necks**:
   - Wrapping a whole `LinkedHashMap` in a single `synchronized` block serializes all reads and writes. For high-concurrency caches, consider striped segments (Caffeine architecture) or separate read-write locks (`ReentrantReadWriteLock`).
3. **Floating Point Precision in Token Bucket**:
   - Using `float` for token counts leads to cumulative precision drift. Always use `double` or integer nanosecond time conversion.

---

## 8. Interview Q&A Bank (15 Questions)

### Warm-Up (Questions 1–4)
1. **How does `LinkedHashMap` support LRU eviction out of the box?**
   - *Spoken Answer (60s)*: "`LinkedHashMap` maintains a doubly linked list through all its entries. When initialized with `accessOrder = true`, accessing an entry moves it to the end (MRU). Overriding `removeEldestEntry(entry)` tells the map to automatically delete the head (LRU) whenever `size() > capacity`."

2. **What is the difference between Token Bucket and Leaky Bucket rate limiting algorithms?**
   - *Spoken Answer (60s)*: "Token Bucket allows bursts of traffic up to the bucket's capacity while enforcing an average rate over time. Leaky Bucket smooths out bursts by discharging requests at a strictly constant, unvarying rate."

3. **Why should you avoid using a background thread just to refill tokens in a Token Bucket?**
   - *Spoken Answer (60s)*: "A background thread wastes CPU cycles and context switching overhead. Instead, you can calculate the number of generated tokens lazily upon the arrival of each request based on the elapsed time since the previous request."

4. **What JDK class is best suited for implementing a delayed task execution engine?**
   - *Spoken Answer (60s)*: "`java.util.concurrent.DelayQueue`. It is an unbounded blocking queue where elements can only be pulled when their delay has expired. `take()` blocks the consumer until the earliest task is ready."

### Intermediate (Questions 5–10)
5. **How do you prevent `OutOfMemoryError` in a cache with TTL expiration?**
   - *Spoken Answer (60s)*: "Combine two strategies: lazy expiration during `get()` lookups, plus a scheduled background task that randomly samples a small batch of keys (e.g., 20 keys every 100ms) and evicts expired ones (the Redis eviction algorithm). In addition, enforce a hard maximum capacity limit with LRU eviction."

6. **Why is `ConcurrentHashMap` alone insufficient to implement an LRU cache?**
   - *Spoken Answer (60s)*: "`ConcurrentHashMap` does not track access order. To support LRU, you must maintain an access-ordered linked list alongside the map. Updating this list on every read requires synchronization, which defeats the lock-free read benefits of `ConcurrentHashMap` unless sophisticated striped locking (like Caffeine's RingBuffer) is implemented."

7. **How does Caffeine Cache achieve high-concurrency LRU performance?**
   - *Spoken Answer (60s)*: "Caffeine separates read recording from cache mutation. Reads record their access to a lossy lock-free ring buffer (similar to database WAL logs). A background maintenance thread drains the ring buffer and updates the eviction list in batches, keeping read latency nearly identical to an unsynchronized `ConcurrentHashMap`."

8. **What is the difference between `System.currentTimeMillis()` and `System.nanoTime()` when implementing rate limiters?**
   - *Spoken Answer (60s)*: "`currentTimeMillis()` measures wall-clock time and can jump forwards or backwards due to NTP synchronization. `nanoTime()` reads the CPU's monotonic cycle counter, which never runs backwards, making it the only reliable choice for measuring elapsed intervals."

9. **How would you implement a thread-safe sliding window rate limiter in Core Java?**
   - *Spoken Answer (60s)*: "Maintain a `Deque<Long>` of timestamps for each client. When a request arrives, remove all timestamps older than `now - windowSize`. If the remaining timestamps count is less than the limit, add `now` to the deque and allow the request; otherwise reject."

10. **How do you handle thread safety in an in-memory Event Bus?**
    - *Spoken Answer (60s)*: "Use `CopyOnWriteArrayList` for the listener registry to allow fast lock-free event publishing. When publishing, invoke listeners via the Open Call pattern outside any synchronized blocks to prevent deadlocks."

### Senior/Staff (Questions 11–15)
11. **How would you design an in-memory Key-Value store that supports atomic transactions (ACID)?**
    - *Spoken Answer (60s)*: "Use Multi-Version Concurrency Control (MVCC). Each write creates a new version tagged with a monotonically increasing transaction ID. Active transactions read snapshots consistent with their start time. Commit validation checks for write-write conflicts using CAS before atomically making the transaction visible."

12. **How do you design an in-memory priority scheduler that prevents task starvation?**
    - *Spoken Answer (60s)*: "Use aging: dynamically increase a task's priority the longer it waits in the queue. Alternatively, use Deficit Weighted Round Robin (DWRR) or Fair Queuing where lower-priority queues are allocated a guaranteed percentage of execution time."

13. **What is lock-striping and how would you implement it in a custom cache?**
    - *Spoken Answer (60s)*: "Lock-striping partitions the key space across an array of $N$ independent locks (e.g., 16 locks). The lock for a key is selected by `(key.hashCode() & 0x7FFFFFFF) % N`. This allows up to $N$ concurrent writes to different segments without lock contention."

14. **How would you design a memory-bounded off-heap cache in pure Java?**
    - *Spoken Answer (60s)*: "Allocate off-heap memory using `ByteBuffer.allocateDirect()` or the Foreign Function & Memory API (`Arena.ofShared()`). Store serialized object bytes in native memory and maintain an in-memory index mapping keys to native memory addresses, eliminating GC overhead."

15. **How do you test time-dependent system designs (e.g., TTL caches, rate limiters) reliably in unit tests?**
    - *Spoken Answer (60s)*: "Never use `Thread.sleep()` in tests. Inject a testable `Clock` or `Ticker` abstraction (e.g., `java.time.Clock`). In unit tests, use a manual `TestClock` that allows you to deterministically advance simulated time forward instantly without waiting."

16. **How does Dynamic Proxy interception allow custom connection pools to support standard JDBC `try-with-resources` without severing physical sockets?**
    - *Spoken Answer (60s)*: "In standard JDBC code, exiting a `try-with-resources` block invokes `connection.close()`. If client code holds a raw physical socket connection, this would physically terminate the TCP connection, requiring an expensive TLS handshake on the next request. A connection pool wraps physical connections in a `java.lang.reflect.Proxy` implementing `Connection`. Its `InvocationHandler` intercepts the `close()` method call, cancels calling `close()` on the physical socket, and instead places the raw connection back into the pool's `ArrayBlockingQueue`. All other business methods are forwarded directly to the physical connection."

17. **Explain the TTL Overwrite Race Condition in an in-memory cache with `DelayQueue` and how `ConcurrentMap.remove(key, value)` prevents it.**
    - *Spoken Answer (60s)*: "Suppose Thread 1 inserts `put("session:1", "dataA", 100ms)`, pushing `DelayedKey("session:1", now+100ms)` into the `DelayQueue`. Before the key expires, Thread 2 updates the entry via `put("session:1", "dataB", 10000ms)`, pushing a new `DelayedKey` with a 10-second expiry. When 100ms elapses, the cleaner thread wakes up with the first `DelayedKey`. If it naively calls `store.remove("session:1")`, it permanently deletes the newly refreshed `dataB`! The solution is atomic conditional removal: verify `store.get(key).isExpired()` and invoke `store.remove(key, expectedEntry)` using the map's atomic 2-argument CAS method so only the exact expired entry object is removed."

---

## 9. Spot the Bug / Predict the Output

### Snippet 1
```java
public class DelayQueueOrderingPuzzle {
    record Task(String name, long delayMillis) implements Delayed {
        @Override
        public long getDelay(TimeUnit unit) {
            return unit.convert(delayMillis, TimeUnit.MILLISECONDS);
        }
        @Override
        public int compareTo(Delayed o) {
            return Long.compare(this.delayMillis, ((Task) o).delayMillis);
        }
    }

    public static void main(String[] args) {
        DelayQueue<Task> queue = new DelayQueue<>();
        queue.offer(new Task("Slow", 500));
        queue.offer(new Task("Fast", 50));

        System.out.println("Head of queue: " + queue.peek().name());
    }
}
```
**Question**: What is printed, and how does `DelayQueue` determine head element order?
<details><summary>Solution</summary>
**Output**: `Head of queue: Fast`
**Explanation**: `DelayQueue` is backed by a binary min-heap ordered by the elements' `compareTo()` implementation. The task with the smallest delay (`50ms`) is positioned at the head of the queue, ensuring consumers wake up to execute the most imminent task first.
</details>

---

### Snippet 2
```java
public class TokenBucketMathPuzzle {
    public static void main(String[] args) {
        double refillRatePerMillis = 10.0 / 1000.0; // 10 tokens/sec = 0.01 tokens/ms
        long elapsedMillis = 80;

        double accumulatedTokens = elapsedMillis * refillRatePerMillis;
        boolean canConsumeOneToken = accumulatedTokens >= 1.0;

        System.out.println("Tokens accumulated: " + accumulatedTokens);
        System.out.println("Can consume 1 token? " + canConsumeOneToken);
    }
}
```
**Question**: What is printed, and why does fractional token replenishment matter in high-throughput rate limiters?
<details><summary>Solution</summary>
**Output**:
```text
Tokens accumulated: 0.8
Can consume 1 token? false
```
**Explanation**: In 80 ms, exactly 0.8 tokens accumulate. Because rate limiters must enforce integer token deductions, the request is rejected until at least 100 ms has elapsed ($100 \times 0.01 = 1.0$). Maintaining tokens as a `double` or tracking integer nanoseconds allows smooth sub-millisecond rate limiting without discretization jitter.
</details>

---

### Snippet 3
```java
public class BlockingQueueSaturationPuzzle {
    public static void main(String[] args) {
        ArrayBlockingQueue<String> pool = new ArrayBlockingQueue<>(1);
        pool.offer("Conn-1");
        boolean offeredConn2 = pool.offer("Conn-2");

        System.out.println("Pool size: " + pool.size());
        System.out.println("Was Conn-2 added? " + offeredConn2);
    }
}
```
**Question**: What is printed, and what is the difference between `offer()` and `put()`?
<details><summary>Solution</summary>
**Output**:
```text
Pool size: 1
Was Conn-2 added? false
```
**Explanation**: `ArrayBlockingQueue.offer()` is a non-blocking method: if the bounded capacity is reached, it immediately returns `false` without blocking the calling thread. In contrast, `put()` would block indefinitely until space became available in the queue.
</details>

---

## 10. Revision Box

### Core Principles Summary
- LRU Cache: `LinkedHashMap` with `accessOrder = true` and `removeEldestEntry`.
- TTL Cache: Combine lazy passive check on `get()` with active periodic background sweeper.
- Token Bucket: Calculate refilled tokens lazily via `(now - lastRefill) * rate`; avoid background threads.
- Monotonic Time: Always use `System.nanoTime()` for rate limiters, never `System.currentTimeMillis()`.
- Delayed Tasks: Use `java.util.concurrent.DelayQueue` for zero-polling scheduled execution.
- High Concurrency: Coarse lock -> Lock striping -> Concurrent ring buffers (Caffeine pattern).

### 10-Item Rapid Recall Checklist

1. [ ] **Dynamic Proxy Pooling**: Wrap physical connections in a `Proxy` so `connection.close()` intercepts and returns the connection to the queue rather than severing the socket.
2. [ ] **Dual-Strategy TTL**: Combine lazy check on `get()` with an asynchronous `DelayQueue` daemon thread to prevent passive-only memory leaks on unread keys.
3. [ ] **TTL Overwrite Guard**: Always use atomic CAS `store.remove(key, expiredEntry)` to prevent the cleaner from deleting a key that was refreshed with a newer TTL.
4. [ ] **Lazy Token Refill**: Compute token replenishment lazily on request arrival using `(now - lastRefill) * rate`; never run a dedicated background thread per bucket.
5. [ ] **Monotonic Nanos**: Use `System.nanoTime()` for rate limiters and timeout calculations; `System.currentTimeMillis()` can jump backwards during NTP syncs.
6. [ ] **Bounded Queues**: Always enforce bounded capacities (`ArrayBlockingQueue`) in thread pools and event buses to avoid unbounded heap exhaustion.
7. [ ] **Subscriber Isolation**: In Pub-Sub buses, dispatch each subscriber callback in an isolated worker task with `try-catch` so one crashing subscriber never affects others.
8. [ ] **DelayQueue Power**: `DelayQueue.take()` parks consumer threads non-blockingly until the exact millisecond of expiration, providing zero-CPU scheduled execution.
9. [ ] **Lock Striping**: Partition locks into $N$ segments (`key.hashCode() % N`) to avoid single-lock serialization bottlenecks in concurrent caches.
10. [ ] **Java 21 Loom Throttling**: Use Virtual Threads for concurrent client request processing, but use a `Semaphore(poolSize)` to strictly bound database socket connections.

---

## 11. Sources
- Ben Manes: *Design of Caffeine Cache* (`github.com/ben-manes/caffeine`).
- OpenJDK: `java.util.LinkedHashMap`, `java.util.concurrent.DelayQueue`.
- Martin Kleppmann: *Designing Data-Intensive Applications* (In-memory storage engines).
