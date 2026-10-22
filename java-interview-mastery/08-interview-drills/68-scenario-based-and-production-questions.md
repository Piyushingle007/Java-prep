# 68: Scenario-Based and Production Incident Playbooks

## 1. Title and Metadata Block
- **Topic**: Production Incident Playbooks, JVM Diagnostics, and High-Throughput Triage
- **Module**: `08-interview-drills`
- **Difficulty**: Staff / Lead / Architect
- **Estimated Study Time**: 90 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 17]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
In senior and architect-track interviews, companies want to know what happens when things go wrong in production. Anyone can write code when the system is healthy; senior engineers are evaluated on how they **triage, stabilize, and diagnose severe production outages**:
1. **Systematic Diagnostics**: Do you possess an orderly, command-line triage workflow, or do you restart servers blindly without capturing evidence?
2. **JVM Tooling Fluency**: Do you know how to use `jstack`, `jmap`, `jcmd`, `jstat`, and Linux utilities (`top -H`, `perf`, `strace`, `lsof`) to isolate a rogue thread in 60 seconds?
3. **Failure Mode Depth**: Can you distinguish between CPU saturation caused by an infinite loop versus CPU saturation caused by Full GC thrashing?

---

## 3. The 4-Step Production Triage Framework

```
+---------------------------------------------------------------------------------+
| Step 1: Mitigate First, Root Cause Second (Traffic shifting, Canary isolation)  |
| Step 2: Capture Ephemeral Evidence (Heap dump, thread dumps, jstat metrics)     |
| Step 3: Scientific Root Cause Analysis (MAT dominator tree, thread correlation) |
| Step 4: Long-Term Prevention (Circuit breakers, backpressure, architectural fix)|
+---------------------------------------------------------------------------------+
```

---

## 4. Top 8 Production Incident Playbooks

### Playbook 1: Sudden 100% CPU Spike
- **Symptoms**: Monitoring alerts trigger high CPU load on JVM pods. Latencies spike.
- **Triage Command Pipeline**:
  ```bash
  # 1. Find the top CPU-consuming thread ID in the process:
  top -H -p <PID>
  # 2. Convert thread ID to hex:
  printf "%x\n" <TID>
  # 3. Inspect thread dump for matching 'nid=0x<hex_tid>':
  jcmd <PID> Thread.print | grep -A 20 "nid=0x<hex_tid>"
  ```
- **Root Cause Fork**:
  - If thread is `RUNNABLE` in application code: Infinite loop or regex catastrophic backtracking.
  - If multiple threads are named `VM Thread` or `GC Thread`: The JVM is thrashing in continuous Full GC cycles because the heap is exhausted!

---

### Playbook 2: `OutOfMemoryError: Java heap space`
- **Mitigation**: Automated heap dump generation flag:
  `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/dumps/jvm.hprof`
- **Analysis**:
  - Open `.hprof` in Eclipse Memory Analyzer Tool (MAT).
  - Run **Leak Suspects Report**.
  - Inspect the **Dominator Tree**: identifies the top retained memory roots.
  - Typical culprits: Unbounded in-memory collections, un-evicted cache maps, unbounded message buffers.

---

### Playbook 3: `OutOfMemoryError: Metaspace`
- **Symptoms**: Memory grows steadily despite stable heap usage until JVM crashes with Metaspace OOM.
- **Root Causes**:
  - Dynamic proxy or bytecode generation (CGLIB, Spring AOP, reflection factories) without deduplication.
  - ClassLoader leaks: Custom classloaders repeatedly loaded without unloading (common in OSGi or dynamic plugin architectures).
- **Remediation**:
  - Set `-XX:MaxMetaspaceSize=512m` to fail fast.
  - Inspect class count: `jcmd <PID> VM.classloader_stats`.

---

### Playbook 4: Application Freezes with 0% CPU
- **Symptoms**: Zero HTTP throughput, requests timing out, but CPU utilization drops to near zero.
- **Root Causes**:
  1. **Thread Deadlock**: Two or more threads locked in circular monitor or `ReentrantLock` wait.
     - *Diagnosis*: `jcmd <PID> Thread.print` automatically reports deadlocked threads.
  2. **Connection Pool Exhaustion**: All worker threads are blocked waiting for a JDBC connection from HikariCP (`connectionTimeout = 30000ms`).
     - *Diagnosis*: Thread dump shows hundreds of threads in `WAITING` state at `HikariPool.getConnection()`.

---

### Playbook 5: `OutOfMemoryError: Direct buffer memory`
- **Symptoms**: System memory climbs, JVM heap is nearly empty, but JVM crashes with Direct Memory OOM.
- **Root Cause**: Off-heap memory allocated via `ByteBuffer.allocateDirect()` (often by Netty, NIO, or gRPC) is not being released.
- **Remediation**:
  - Explicitly size direct memory: `-XX:MaxDirectMemorySize=1g`.
  - Ensure Netty buffer pooling is enabled and buffers are released via `ReferenceCountUtil.release()`.

---

### Playbook 6: High P99 Latency Spikes (Stop-The-World GC Pauses)
- **Symptoms**: P50 is 5ms, but P99 is 800ms.
- **Diagnosis**:
  - Enable GC logging: `-Xlog:gc*,gc+phases=debug:file=/var/log/gc.log:time,uptime,pid:filecount=5,filesize=100M`.
  - Analyze GC pauses: look for `Pause Young (Normal)` or `Pause Full` exceeding 100ms.
- **Remediation**:
  - Tune G1GC pause target: `-XX:MaxGCPauseMillis=200`.
  - Increase survivor space or young generation to prevent short-lived objects from prematurely tenure-aging into Old Gen.
  - On Java 21+, evaluate **Generational ZGC** (`-XX:+UseZGC -XX:+ZGenerational`) for sub-millisecond pauses.

---

### Playbook 7: `RejectedExecutionException` & ThreadPool Starvation
- **Symptoms**: Background tasks or async API requests fail with `RejectedExecutionException`.
- **Root Cause**: The task arrival rate exceeds pool throughput, and the task queue has reached its bounded capacity.
- **Remediation**:
  - Avoid unbounded queues (prevents OOM).
  - Use `ThreadPoolExecutor.CallerRunsPolicy` to apply natural backpressure: the submitting thread executes the task itself, slowing down inbound requests.

---

### Playbook 8: HikariCP Connection Leaks
- **Symptoms**: `HikariPool-1 - Connection is not available, request timed out after 30000ms`.
- **Diagnosis**:
  - Set `leakDetectionThreshold = 2000` (HikariCP logs a stack trace if a connection is checked out longer than 2 seconds).
  - Thread dumps reveal code executing long-running external HTTP calls or slow computations inside an active `@Transactional` block.
- **Remediation**: Never perform network I/O or heavy computation while holding a database connection.

---

### Playbook 9: Virtual Thread Carrier Pinning & Starvation (Java 21+)
- **Symptoms**: Throughput of virtual threads drops catastrophically; latencies skyrocket; application becomes unresponsive despite low CPU usage and millions of lightweight threads created.
- **Root Cause (Carrier Pinning)**: A virtual thread cannot unmount from its underlying platform carrier thread (`ForkJoinPool` worker) when blocking on I/O if the blocking operation occurs inside:
  1. A `synchronized` block or `synchronized` method (monitorenter opcode pins the native carrier).
  2. A native JNI call or Foreign Function & Memory (FFM) frame.
  When all carrier threads (defaulting to CPU core count) are pinned by slow I/O, no other virtual thread can execute, inducing complete pool starvation!
- **Diagnosis**:
  ```bash
  # Enable JVM-level diagnostic flag at launch:
  java -Djdk.tracePinnedThreads=full -jar app.jar
  
  # Or inspect JDK Flight Recorder (JFR) event:
  jcmd <PID> JFR.start name=pinning settings=profile duration=60s filename=pinning.jfr
  # Search for event: 'jdk.VirtualThreadPinned'
  ```
- **Remediation**:
  - Replace `synchronized (lock)` with `java.util.concurrent.locks.ReentrantLock`. `ReentrantLock` uses virtual-thread-aware parking without pinning carrier threads.
  - Upgrade third-party database drivers and HTTP clients to versions compiled with Java 21+ virtual-thread support.

---

### Playbook 10: Off-Heap Native Memory Leak (RSS Climbing, Flat JVM Heap)
- **Symptoms**: Resident Set Size (RSS) reported by Linux (`top` or `ps aux`) grows continuously until the Linux kernel OOM Killer sends `SIGKILL` (Exit Code 137). Meanwhile, JVM heap charts in Grafana remain completely flat and healthy.
- **Root Cause**: Memory allocated outside the JVM garbage-collected heap is leaking:
  1. Unreleased `DirectByteBuffer` allocations via JNI, Netty, or gRPC.
  2. Unclosed compression streams (`java.util.zip.Deflater` / `Inflater` allocate native zlib memory).
  3. Glibc memory fragmentation (`MALLOC_ARENA_MAX` default creates up to 8 arenas per CPU core).
- **Diagnosis Pipeline**:
  ```bash
  # 1. Start JVM with Native Memory Tracking (NMT):
  # -XX:NativeMemoryTracking=summary or -XX:NativeMemoryTracking=detail
  
  # 2. Establish a baseline during normal operation:
  jcmd <PID> VM.native_memory baseline
  
  # 3. After RSS grows by 500MB, compute diff against baseline:
  jcmd <PID> VM.native_memory detail.diff
  
  # Look for growth under:
  # - 'Internal' (DirectByteBuffers)
  # - 'Thread' (native OS thread stack frames)
  # - 'Symbol' or 'Arena'
  ```
- **Remediation**:
  - Clamp Glibc arenas in containerized environments: `export MALLOC_ARENA_MAX=2`.
  - Cap direct memory explicitly: `-XX:MaxDirectMemorySize=1g`.
  - Verify all `Deflater` / `Inflater` and Netty `ByteBuf` instances are released via `try-with-resources` or `ReferenceCountUtil.release()`.

---

### Architectural Blueprints: Diagnostic Workflows & Decision Trees

#### 1. High CPU Diagnostic Triage Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor Ops as Senior SRE / Engineer
    participant Linux as Linux OS (Kernel/Shell)
    participant HotSpot as JVM Process (PID)
    participant Dump as Thread Dump Analyzer

    Ops->>Linux: Run top -H -p <PID>
    Note over Linux: Lists individual native OS threads (TID)<br/>Sorted by %CPU consumption
    Linux-->>Ops: Highest CPU TID = 24982 (98.4% CPU)

    Ops->>Linux: printf "%x\n" 24982
    Linux-->>Ops: Hexadecimal Native Thread ID: 0x6196

    Ops->>HotSpot: jcmd <PID> Thread.print
    HotSpot-->>Dump: Emits complete JVM thread dump with native thread IDs (nid)

    Ops->>Dump: grep -A 25 "nid=0x6196" thread_dump.txt
    
    alt Thread Name is "GC Thread" or "VM Thread"
        Dump-->>Ops: State: RUNNABLE in Garbage Collector
        Note over Ops: ROOT CAUSE: Memory Exhaustion / Full GC Thrashing!<br/>Action: Capture heap dump & inspect MAT Dominator Tree
    else Thread Name is "http-nio-8080-exec-12"
        Dump-->>Ops: State: RUNNABLE in App Code (e.g., Regex.match or while(true))
        Note over Ops: ROOT CAUSE: Application Infinite Loop or Catastrophic Backtracking!<br/>Action: Inspect offending line of code & hotfix
    end
```

#### 2. Production Incident Diagnostic Decision Tree

```mermaid
flowchart TD
    A["Production Alert Fired"] --> B{"Primary Metric Symptom?"}

    B -->|"CPU at 100%"| C["Run top -H -p <PID> & printf '%x' <TID>"]
    C --> D{"Thread Type consuming CPU?"}
    D -->|"VM Thread / GC Worker"| E["Memory Exhaustion Thrashing<br/>Run jstat -gcutil <PID> 1000<br/>Trigger Heap Dump via jcmd"]
    D -->|"Application Worker Thread"| F["Infinite Loop or Regex Backtracking<br/>Inspect Stack Trace at nid=0x<hex>"]

    B -->|"Application Frozen / 0% CPU"| G["Generate Thread Dump via jcmd Thread.print"]
    G --> H{"Thread Dump Finding?"}
    H -->|"Found 1 deadlock between Java threads"| I["Deadlock in App Locks<br/>Break circular dependency"]
    H -->|"Hundreds in WAITING on HikariPool"| J["Connection Pool Starvation<br/>Inspect leakDetection logs & long @Transactional HTTP calls"]

    B -->|"Memory Climbing / Container OOM"| K{"Heap or Off-Heap?"}
    K -->|"Heap Full (OOM: Java heap space)"| L["Open .hprof in Eclipse MAT<br/>Check Dominator Tree & Retained Size"]
    K -->|"Heap Flat but RSS High (SIGKILL 137)"| M["Native Off-Heap Leak<br/>Run jcmd VM.native_memory detail.diff<br/>Set MALLOC_ARENA_MAX=2"]

    B -->|"High P99 Latencies"| N["Correlate -Xlog:gc* with Timestamps"]
    N --> O{"STW GC Pause Matches P99 Spike?"}
    O -->|"Yes"| P["Tune G1GC / Evaluate Generational ZGC"]
    O -->|"No"| Q["Downstream I/O Latency or Lock Contention"]
```

#### 3. Master Production Outage Diagnosis & Triage Matrix

| Incident Symptom | Suspected Subsystem | Quick CLI Diagnosis Pipeline | Root Cause Mechanism | Immediate Mitigation & Permanent Fix |
|:---|:---|:---|:---|:---|
| **CPU 100% (Single Core)** | Application Execution | `top -H -p <PID>` &rarr; `printf '%x'` &rarr; `jcmd Thread.print` | Infinite loop or catastrophic regex backtracking on bad input. | Isolate canary node; push regex fix with atomic grouping `(?>...)` or loop guard. |
| **CPU 100% (All Cores)** | JVM Garbage Collector | `jstat -gcutil <PID> 1s` (check if `FGC` count climbing rapidly) | Old Gen full; GC threads continuously cycle trying to free < 2% memory. | Increase `-Xmx`; capture heap dump; analyze MAT Dominator Tree to truncate leak. |
| **0% CPU, 100% Latency** | JDBC Connection Pool | `jcmd <PID> Thread.print` &rarr; look for `HikariPool.getConnection()` | All connection leases exhausted by slow queries or HTTP inside `@Transactional`. | Set `leakDetectionThreshold=2000`; move external I/O out of transactional scope. |
| **0% CPU, Total Lockup** | Monitor Synchronization | `jcmd <PID> Thread.print` (HotSpot reports `"Found one Java-level deadlock"`) | Circular lock acquisition order between Thread A and Thread B. | Restart affected instance; enforce global lock acquisition ordering across modules. |
| **Exit Code 137 (SIGKILL)** | Native OS Memory (Off-Heap) | `jcmd <PID> VM.native_memory detail.diff` | Glibc arena fragmentation, unclosed direct buffers, or native zlib leaks. | Set `MALLOC_ARENA_MAX=2`; enforce buffer release; clamp `-XX:MaxDirectMemorySize`. |
| **`OutOfMemoryError: Metaspace`** | ClassLoader Subsystem | `jcmd <PID> VM.classloader_stats` | Dynamic CGLIB/Spring proxies or OSGi plugins leaking references in static roots. | Set `-XX:MaxMetaspaceSize=512m`; fix ClassLoader static references; avoid runtime proxy generation. |
| **P99 Latency Spikes (500ms+)** | Stop-The-World GC Pauses | `grep "Pause" /var/log/jvm/gc.log` | G1GC Humongous allocations or Young Gen undersizing causing evacuation failures. | Tune `-XX:MaxGCPauseMillis=100`; adopt Generational ZGC (`-XX:+UseZGC -XX:+ZGenerational`). |
| **Virtual Thread Freeze** | ForkJoin Carrier Pool | `java -Djdk.tracePinnedThreads=full` | Virtual threads executing blocking I/O while holding `synchronized` monitor lock. | Refactor `synchronized` blocks to `ReentrantLock` so virtual threads unmount cleanly. |

---

## 5. Interview Q&A Bank (17 Questions)

### Warm-Up (Questions 1–4)
1. **If a production JVM hits 100% CPU, what is the first command you run?**
   - *Spoken Answer (60s)*: "I run `top -H -p <PID>` to identify which specific OS thread is consuming the CPU. I convert the highest thread ID to hexadecimal using `printf '%x\n' <TID>`, and then search for that hexadecimal native ID (`nid`) in a thread dump taken with `jcmd <PID> Thread.print`."

2. **What JVM flags should always be configured for production memory diagnostics?**
   - *Spoken Answer (60s)*: "Always configure `-XX:+HeapDumpOnOutOfMemoryError` and `-XX:HeapDumpPath=/dumps/` so the JVM automatically dumps the exact state of the heap at the moment of failure. In addition, configure unified GC logging using `-Xlog:gc*`."

3. **What is the difference between a shallow heap size and a retained heap size in MAT?**
   - *Spoken Answer (60s)*: "Shallow size is the memory consumed by the object itself (its fields and header). Retained size is the total memory that would be freed if this object were garbage collected, including all objects transitively reachable only through this object."

4. **Why is restarting a failed production node immediately an anti-pattern?**
   - *Spoken Answer (60s)*: "Restarting clears the ephemeral state needed to diagnose the root cause. A senior engineer pulls the instance from the load balancer, captures thread dumps, heap dumps, and system metrics, and only then restarts or replaces the node."

### Intermediate (Questions 5–10)
5. **How do you determine if a 100% CPU spike is caused by business logic or Garbage Collection?**
   - *Spoken Answer (60s)*: "Check the thread names consuming the CPU. If the CPU is consumed by threads named `VM Thread` or `GC Thread`, the JVM is thrashing in GC loops trying to reclaim exhausted memory. If it is an application thread like `http-nio-exec`, it is an application loop or heavy computation."

6. **What is a ClassLoader leak and how does it manifest in production?**
   - *Spoken Answer (60s)*: "A ClassLoader leak occurs when classes loaded by a custom ClassLoader maintain references in static fields or ThreadLocals of a system classloader. Because classes hold a reference to their defining ClassLoader, the ClassLoader and all its classes cannot be unloaded, eventually causing `java.lang.OutOfMemoryError: Metaspace`."

7. **How does HikariCP's `leakDetectionThreshold` work?**
   - *Spoken Answer (60s)*: "When a thread borrows a connection, HikariCP schedules a task to run after the threshold (e.g., 2000ms). If the connection has not been closed when the task runs, HikariCP logs a warning containing the exact stack trace where the connection was checked out."

8. **What causes a `java.lang.OutOfMemoryError: Unable to create new native thread`?**
   - *Spoken Answer (60s)*: "This happens when the JVM requests the OS kernel to allocate a new OS thread, but the OS refuses because the process has exceeded the `max user processes` limit (`ulimit -u`) or physical virtual memory has been exhausted. Sizing thread stacks with `-Xss` and migrating to Virtual Threads in Java 21 resolves this."

9. **How do you troubleshoot a distributed deadlock across two database services?**
   - *Spoken Answer (60s)*: "JVM thread dumps cannot detect distributed deadlocks because each JVM only knows its own threads. You must correlate database transaction lock waits (`pg_stat_activity` or `INFORMATION_SCHEMA.INNODB_LOCK_WAITS`) and distributed trace spans to identify circular lock dependencies between services."

10. **Why should you never execute external HTTP calls inside a database transaction?**
    - *Spoken Answer (60s)*: "Holding a database transaction keeps a physical connection checked out from the pool. If the downstream HTTP service experiences a 5-second latency spike, database connections remain tied up idle, causing connection pool exhaustion for all other incoming requests."

### Senior/Staff (Questions 11–17)
11. **How do you diagnose intermittent P99 latency spikes on a high-throughput Java microservice?**
    - *Spoken Answer (60s)*: "I correlate three telemetry streams at the timestamp of the spike: 1. GC pause logs (`-Xlog:gc*`) to see if Stop-The-World pauses match the spike duration. 2. Thread dump states to inspect lock contention or thread pool saturation. 3. System-level metrics (CPU steal on virtualized hardware, disk I/O wait times)."

12. **What is false sharing in multi-threaded architectures and how do you diagnose it in production?**
    - *Spoken Answer (60s)*: "False sharing occurs when threads running on different CPU cores modify distinct variables that share the same 64-byte L1/L2 cache line, forcing continual cache coherence invalidations. It manifests as high CPU load without increased throughput. You diagnose it using Linux `perf c2c` (cache-to-cache) profiling."

13. **How would you architect backpressure into an asynchronous worker pool handling incoming Kafka events?**
    - *Spoken Answer (60s)*: "Use a bounded blocking queue with `CallerRunsPolicy` on the worker pool. When the worker pool is saturated, the Kafka consumer thread itself is forced to execute tasks, naturally pausing consumer poll cycles (`KafkaConsumer.poll()`). This slows down ingestion without dropping messages or running out of memory."

14. **How do you troubleshoot memory leaks caused by `ThreadLocal` in thread pools?**
    - *Spoken Answer (60s)*: "In MAT, filter the dominator tree by instances of `java.lang.Thread`. Expand the `threadLocals` map field on worker threads. Look for large custom objects or ClassLoader references stored as values. The fix is ensuring `ThreadLocal.remove()` is called in a `finally` block before task completion."

15. **When should you choose Generational ZGC over G1GC in modern Java?**
    - *Spoken Answer (60s)*: "Choose Generational ZGC (`-XX:+UseZGC -XX:+ZGenerational`) in Java 21+ when strict latency SLAs require max GC pauses under 1 millisecond on multi-gigabyte or terabyte heaps, and you have enough spare CPU capacity to accommodate concurrent GC worker threads."

16. **How do you diagnose and resolve Virtual Thread carrier thread pinning in Java 21+?**
    - *Spoken Answer (60s)*: "In Java 21, virtual threads run on a shared `ForkJoinPool` carrier pool. When a virtual thread performs blocking I/O inside a `synchronized` block or JNI frame, it cannot unmount; it pins its carrier OS thread. If all carrier threads are pinned, the entire application starves. I diagnose this by passing `-Djdk.tracePinnedThreads=full` on JVM startup or analyzing the `jdk.VirtualThreadPinned` event in Java Flight Recorder (JFR). The permanent resolution is replacing `synchronized` with `java.util.concurrent.locks.ReentrantLock`, which cleanly supports unmounting."
    - *Follow-Up / Gotcha*: Does a simple `Thread.sleep()` pin a carrier thread inside a `synchronized` block? Yes, any parking or blocking operation within a `monitorenter`/`monitorexit` block locks the carrier thread to that specific virtual thread until exit.

17. **How do you isolate an off-heap native memory leak when JVM heap usage is completely flat?**
    - *Spoken Answer (60s)*: "When Linux Resident Set Size (RSS) grows until the OOM killer fires but JVM heap graphs are flat, the leak is off-heap. I enable Native Memory Tracking via `-XX:NativeMemoryTracking=detail`. During steady state, I take a baseline with `jcmd <PID> VM.native_memory baseline`. After RSS increases, I run `jcmd <PID> VM.native_memory detail.diff` to identify whether the leak resides in `Internal` (Direct ByteBuffers), `Thread` (stack frames), or native malloc arenas. In containerized environments, setting `MALLOC_ARENA_MAX=2` prevents glibc heap fragmentation from masquerading as a leak."
    - *Follow-Up / Gotcha*: What if NMT shows no growth, but RSS still explodes? That indicates allocations occurring completely outside the JVM HotSpot runtime—for example, third-party C/C++ libraries loaded via JNI or native compression libraries. To diagnose those, you must preload `jemalloc` with heap profiling enabled (`MALLOC_CONF=prof:true`).

---

## 6. Spot the Bug / Production Incident Post-Mortems

### Incident 1: The Leaky `ThreadLocal` in Tomcat/Jetty Worker Threads
```java
public class SecurityContextFilter implements Filter {
    private static final ThreadLocal<UserSession> CURRENT_USER = new ThreadLocal<>();

    @Override
    public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain) 
            throws IOException, ServletException {
        HttpServletRequest request = (HttpServletRequest) req;
        UserSession session = authenticate(request);
        CURRENT_USER.set(session);

        chain.doFilter(req, res); // Invokes downstream controllers
        // BUG: Missing CURRENT_USER.remove() in a finally block!
    }
}
```
- **What Happens in Production**: Tomcat and Jetty reuse worker threads in a fixed pool (`http-nio-exec-*`). When `CURRENT_USER.set()` executes, the thread's internal `threadLocals` map acquires an entry where the key is a `WeakReference` to `CURRENT_USER` and the value is a strong reference to `UserSession`. Because the thread never dies, `UserSession` (and transitively the entire `ClassLoader` that loaded it) is never garbage collected, producing creeping Old Gen exhaustion or Metaspace OOM!
- **The Senior Fix**:
  ```java
  try {
      CURRENT_USER.set(session);
      chain.doFilter(req, res);
  } finally {
      CURRENT_USER.remove(); // Guarantees thread-local cleanup upon request termination!
  }
  ```

---

### Incident 2: Catastrophic Regex Backtracking Meltdown
```java
// Production validation regex intended to sanitize user identifiers
Pattern pattern = Pattern.compile("([a-zA-Z0-9]+)+$");
Matcher matcher = pattern.matcher(untrustedInput);
boolean matches = matcher.matches();
```
- **What Happens in Production**: The nested quantifier `([a-zA-Z0-9]+)+$` possesses exponential $O(2^n)$ worst-case time complexity. If an attacker passes a 35-character payload like `"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!"`, the non-deterministic finite automaton (NFA) engine tests every possible partition of substrings against the trailing character. A single thread spins at 100% CPU for over 15 minutes! If multiple concurrent requests arrive, all CPU cores peg at 100%, causing total service outage.
- **The Senior Fix**: Use atomic grouping `(?>...)` or possessive quantifiers `++` to eliminate state backtracking, or impose a strict timeout:
  ```java
  // Possessive quantifier prevents back-tracking across matched characters:
  Pattern safePattern = Pattern.compile("^[a-zA-Z0-9]++$");
  ```

---

### Incident 3: The 30-Second Connection Pool Hijack
```java
@Service
public class OrderService {
    @Autowired private OrderRepository orderRepo;
    @Autowired private PaymentGatewayClient paymentClient; // External Third-Party REST API

    @Transactional
    public void checkout(Order order) {
        orderRepo.save(order); // 1. Checks out DB connection from HikariCP
        
        // BUG: Making slow external network HTTP call while holding DB connection!
        PaymentResponse response = paymentClient.processPayment(order.getAmount());
        
        if (response.isSuccess()) {
            order.setStatus(OrderStatus.PAID);
            orderRepo.save(order);
        }
    } // DB connection returned only here
}
```
- **What Happens in Production**: `@Transactional` binds an active physical JDBC connection from HikariCP to the current thread *before* `checkout()` executes. If the third-party `PaymentGatewayClient` experiences a network hiccup and takes 4 seconds to respond, that JDBC connection sits idle doing zero work. Under a load of only 15 concurrent users, a 10-connection pool is completely exhausted, and all other incoming database queries block until they throw `HikariPool-1 - Connection is not available, request timed out after 30000ms`.
- **The Senior Fix**: Decouple the external HTTP call completely from the database transaction boundary:
  ```java
  public void checkout(Order order) {
      // 1. Process payment outside any DB transaction:
      PaymentResponse response = paymentClient.processPayment(order.getAmount());
      
      // 2. Open short-lived DB transaction ONLY for data mutation:
      if (response.isSuccess()) {
          orderTransactionService.markOrderPaid(order.getId());
      }
  }
  ```

---

## 7. Revision Box

### Core Playbook Rules
- 100% CPU: `top -H -p <PID>` -> `printf '%x\n' <TID>` -> `jcmd <PID> Thread.print | grep nid=0x<hex>`.
- Always configure `-XX:+HeapDumpOnOutOfMemoryError` in production.
- Eclipse MAT: Dominator Tree finds retained heap hogs; Leak Suspects generates instant reports.
- Metaspace OOM: Investigate dynamic bytecode generation and ClassLoader leaks.
- Frozen app with 0% CPU: Look for deadlocks or HikariCP connection pool starvation.
- Never make external HTTP calls while holding a database connection.
- CallerRunsPolicy provides natural backpressure without out-of-memory queues.

### 10-Item Rapid Recall Checklist
1. **High CPU Isolation**: `top -H -p <PID>` isolates thread ID; `printf '%x'` yields native hex ID (`nid`); `jcmd <PID> Thread.print` maps it to exact line of code.
2. **CPU Thrashing Rule**: If high CPU threads are named `VM Thread` or `GC Thread`, the root cause is heap exhaustion, not an application infinite loop.
3. **Automatic Heap Dumps**: Always run production JVMs with `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/dumps/`.
4. **Dominator Tree Principle**: Dominator trees in Eclipse MAT reveal *retained size* (memory freed upon collection), identifying the true leak root.
5. **ThreadLocal Hygiene**: In pooled thread environments, always invoke `ThreadLocal.remove()` inside a `finally` block to prevent ClassLoader leaks.
6. **Virtual Thread Pinning**: In Java 21+, avoid `synchronized` around blocking I/O; use `ReentrantLock` to prevent carrier thread pinning (`-Djdk.tracePinnedThreads=full`).
7. **Connection Pool Rule**: Never perform external HTTP, gRPC, or long computations inside a `@Transactional` boundary.
8. **Native Off-Heap Leaks**: If RSS grows but JVM heap is flat, use `-XX:NativeMemoryTracking=detail` and diff with `jcmd <PID> VM.native_memory detail.diff`.
9. **Linux Arena Fragmentation**: Set `MALLOC_ARENA_MAX=2` in containerized environments to prevent glibc malloc arena bloat.
10. **Backpressure Execution**: Use `ThreadPoolExecutor.CallerRunsPolicy` on bounded queues to force producer threads to execute tasks when pools saturate.

---

## 8. Sources
- OpenJDK Diagnostic Commands (`jcmd`, `jstack`, `jmap`, `jstat`).
- OpenJDK JEP 444: Virtual Threads (Carrier Pinning & Monitor Enter Mechanics).
- Eclipse Memory Analyzer Tool (MAT) Documentation & Dominator Tree Analysis.
- HikariCP Configuration & Leak Detection Guidelines (`github.com/brettwooldridge/HikariCP`).
- Brendan Gregg: *Systems Performance: Enterprise and the Cloud* (2nd Edition).

