# Core Java Interview Mastery Pack (8+ Years Experience Level)

Welcome to the **Core Java Interview Mastery Pack**. This is a comprehensive, production-grade, self-contained study library consisting of **72 specialized topic guides** organized into **8 architectural modules**.

This library is designed specifically for experienced engineers (8+ years of experience), technical leads, and principal/architect candidates preparing for top-tier product and enterprise Java interviews.

---

## Library Architecture

The library covers the entire Java SE and JVM ecosystem from raw bytecodes and memory mechanics up to low-level concurrency, high-performance IO, and architectural machine-coding drills.

```
java-interview-mastery/
├── 00-meta/                              # Index, Study Plans, Coverage Checklist & Progress Tracker
├── 01-jvm-internals/                     # Files 01-09: Architecture, Classloading, Memory, GC, JIT, Tools
├── 02-language-fundamentals/             # Files 10-27: Types, Strings, OOP, Generics, Exceptions, Reflection
├── 03-collections/                       # Files 28-35: Data Structures, HashMap, Trees, Sequenced, Custom Maps
├── 04-functional-and-modern-java/        # Files 36-40: Lambdas, Streams Pipelines, Collectors, Optional, Time
├── 05-concurrency/                       # Files 41-54: JMM, Monitors, Locks, Atomics, Pools, Virtual Threads
├── 06-io-security-platform/              # Files 55-60: NIO/NIO.2, Serialization, JDBC, Security, Modules, Java 8-25
├── 07-engineering-practices/             # Files 61-63: Design Patterns, SOLID & Effective Java, JMH/Testing
├── 08-interview-drills/                  # Files 64-72: DSA Idioms, LLD Systems, Machine Coding, 100+ Puzzles, Mocks
└── examples/                             # Runnable Java 21/25 source code mirrored from guides
```

---

## Complete Master Index (Files 01 to 72)

### Module 01: JVM Internals (`01-jvm-internals/`)
*Internals of the Java Virtual Machine, runtime execution engine, memory layouts, garbage collection algorithms, and performance troubleshooting.*

- [01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md): Compilation pipeline, bytecode anatomy, execution engine, runtime data areas, CDS/AppCDS, and GraalVM native image boundaries.
- [02-classloading-and-linking.md](../01-jvm-internals/02-classloading-and-linking.md): Three-phase classloading (loading, linking, initialization), parent delegation hierarchy, custom loaders, `ClassNotFoundException` vs `NoClassDefFoundError`, and metaspace pressure.
- [03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md): Heap generations, thread stacks, object header mechanics, mark word, compressed oops, 8-byte alignment, TLAB allocation, escape analysis, and OOM variants.
- [04-garbage-collection-algorithms-and-fundamentals.md](../01-jvm-internals/04-garbage-collection-algorithms-and-fundamentals.md): Reachability graph, GC roots, mark-sweep-compact, copying, card tables, write barriers, safepoints, reference types, and `Cleaner` lifecycle.
- [05-gc-collectors-and-tuning.md](../01-jvm-internals/05-gc-collectors-and-tuning.md): Comparative analysis of Serial, Parallel, G1, ZGC (Generational ZGC), and Shenandoah collectors; log parsing (`-Xlog:gc*`), tuning flags, and container ergonomics.
- [06-jit-compilation-and-jvm-optimizations.md](../01-jvm-internals/06-jit-compilation-and-jvm-optimizations.md): Tiered compilation (C1/C2), method inlining, loop unrolling, escape analysis, deoptimization, warmup traps, and intrinsic methods.
- [07-jvm-tools-monitoring-and-troubleshooting.md](../01-jvm-internals/07-jvm-tools-monitoring-and-troubleshooting.md): Production diagnostic toolchains (`jcmd`, `jstack`, `jmap`, `jstat`, JFR), heap dump and thread dump forensics, memory leak patterns, and high-CPU diagnosis playbooks.
- [08-performance-tuning-playbook.md](../01-jvm-internals/08-performance-tuning-playbook.md): Step-by-step optimization methodology, profiling workflows, and top 10 performance anti-patterns with before/after benchmarks.
- [09-jni-foreign-function-memory-api-and-unsafe.md](../01-jvm-internals/09-jni-foreign-function-memory-api-and-unsafe.md): JNI mechanics, foreign function and memory (FFM) API (Panama), `sun.misc.Unsafe` migration, off-heap allocations, and direct buffers.

---

### Module 02: Language Fundamentals (`02-language-fundamentals/`)
*Type system intricacies, object initialization, polymorphism resolution, modern language features (Java 14 to 25), generics erasure, and bytecode semantics.*

- [10-primitives-wrappers-operators-and-control-flow.md](../02-language-fundamentals/10-primitives-wrappers-operators-and-control-flow.md): Numeric promotion rules, overflow traps, IEEE 754 float precision, autoboxing cache boundaries, ternary operator type inference, and switch expressions.
- [11-strings-deep-dive.md](../02-language-fundamentals/11-strings-deep-dive.md): String immutability design rationale, string deduplication and pooling, compact strings (`byte[]` + coder), `invokedynamic` concatenation, and regex catastrophic backtracking.
- [12-arrays-and-varargs.md](../02-language-fundamentals/12-arrays-and-varargs.md): Array memory layout, array covariance and `ArrayStoreException`, multi-dimensional arrays, `System.arraycopy` zero-copy intrinsics, and varargs pollution traps.
- [13-classes-objects-constructors-and-initialization-order.md](../02-language-fundamentals/13-classes-objects-constructors-and-initialization-order.md): Full static and instance initialization sequence across inheritance hierarchies, constructor chaining, `this` escape vulnerabilities, and effectively final variables.
- [14-oop-pillars-and-class-relationships.md](../02-language-fundamentals/14-oop-pillars-and-class-relationships.md): Encapsulation boundaries, polymorphism mechanisms, composition vs inheritance, Liskov Substitution Principle (LSP) in enterprise code, and the fragile base class dilemma.
- [15-method-semantics-overloading-overriding-and-hiding.md](../02-language-fundamentals/15-method-semantics-overloading-overriding-and-hiding.md): 3-phase compile-time overload resolution (subtyping, boxing, varargs), dynamic dispatch, covariant returns, method hiding vs overriding, and field shadowing.
- [16-interfaces-and-abstract-classes.md](../02-language-fundamentals/16-interfaces-and-abstract-classes.md): Default/static/private interface methods, multiple inheritance resolution (diamond problem rules), marker interfaces, sealed interfaces, and backward-compatible API evolution.
- [17-inner-nested-anonymous-and-local-classes.md](../02-language-fundamentals/17-inner-nested-anonymous-and-local-classes.md): Static nested, inner, local, and anonymous classes; synthetic enclosing references, hidden memory leak vectors, and lambda compilation comparison.
- [18-enums.md](../02-language-fundamentals/18-enums.md): Enum compiler mechanics (`Enum<E>` subclassing), singleton serialization safety, constant-specific method implementations, `EnumSet`/`EnumMap` bit-vectors, and strategy enums.
- [19-records-sealed-classes-and-pattern-matching.md](../02-language-fundamentals/19-records-sealed-classes-and-pattern-matching.md): Data modeling with Algebraic Data Types (ADTs); record semantics and serialization invariants, sealed hierarchies, pattern matching for `switch`, record deconstruction, and exhaustiveness analysis (Java 14-25).
- [20-access-control-packages-and-jpms.md](../02-language-fundamentals/20-access-control-packages-and-jpms.md): JVM access rules, package encapsulation, Java Platform Module System (JPMS) module graph, strong encapsulation, `--add-opens`, split package traps, and `ServiceLoader`.
- [21-object-class-contract-copying-and-immutability.md](../02-language-fundamentals/21-object-class-contract-copying-and-immutability.md): Mathematical contracts of `equals`, `hashCode`, `toString`, and `compareTo`; clone flaws, deep vs shallow copying, thread-safe immutable class blueprints, and Project Valhalla value objects.
- [22-generics-fundamentals.md](../02-language-fundamentals/22-generics-fundamentals.md): Generic type safety, type parameters vs arguments, bounded types, raw types hazards, diamond operator, and why generic arrays are forbidden.
- [23-generics-advanced.md](../02-language-fundamentals/23-generics-advanced.md): Type erasure mechanics, bridge methods, heap pollution, reifiable vs non-reifiable types, PECS (`Producer Extends, Consumer Super`), recursive type bounds, and wildcard capture.
- [24-exceptions-fundamentals.md](../02-language-fundamentals/24-exceptions-fundamentals.md): JVM exception architecture (`Throwable`/`Error`/`Exception`), checked vs unchecked philosophical debate, stack trace generation overhead, exception chaining, and `finally` execution semantics.
- [25-exceptions-advanced-and-best-practices.md](../02-language-fundamentals/25-exceptions-advanced-and-best-practices.md): Try-with-resources internals, suppressed exceptions, custom domain hierarchy design, exception translation patterns, fail-fast vs fail-safe philosophy, and `UncaughtExceptionHandler`.
- [26-annotations-and-annotation-processing.md](../02-language-fundamentals/26-annotations-and-annotation-processing.md): Meta-annotations, retention policies, type annotations, runtime reflective inspection, and compile-time annotation processing (`JSR 269`) code generation.
- [27-reflection-proxies-and-method-handles.md](../02-language-fundamentals/27-reflection-proxies-and-method-handles.md): Reflection API performance costs, module encapsulation barriers, JDK dynamic proxies (`InvocationHandler`), `MethodHandle`, `VarHandle`, and framework bytecode generation comparison.

---

### Module 03: Collections (`03-collections/`)
*Data structures, algorithmic complexity, hashing internals, concurrent collections, and memory overheads.*

- [28-collections-overview-hierarchy-and-complexity.md](../03-collections/28-collections-overview-hierarchy-and-complexity.md): Complete collection framework hierarchy, Big-O algorithmic complexity matrix, memory footprint per node, and enterprise collection selection decision tree.
- [29-list-implementations.md](../03-collections/29-list-implementations.md): `ArrayList` growth algorithm, `modCount` structural mutation tracking, `LinkedList` cache-locality reality, `CopyOnWriteArrayList` snapshot semantics, and `List.of` immutability traps.
- [30-hashmap-internals.md](../03-collections/30-hashmap-internals.md): Bit-spreading hash function, power-of-two table sizing, collision resolution, red-black treeification thresholds (8/6), table resizing mechanics, Java 7 circular loop bug, and broken `hashCode` catastrophes.
- [31-other-maps-and-concurrent-map-overview.md](../03-collections/31-other-maps-and-concurrent-map-overview.md): `LinkedHashMap` access-order and LRU eviction, `TreeMap` red-black invariants, `WeakHashMap` reference queues, `IdentityHashMap`, and `ConcurrentHashMap` synchronized bin/CAS internals.
- [32-sets-queues-deques-and-priorityqueue.md](../03-collections/32-sets-queues-deques-and-priorityqueue.md): Set backing implementations, `PriorityQueue` binary heap array-representation, `ArrayDeque` circular buffer superiority over `LinkedList`, and queue contract taxonomy.
- [33-comparable-comparator-and-iterators.md](../03-collections/33-comparable-comparator-and-iterators.md): Natural ordering vs functional comparator pipelines, TimSort stability and invariants, fail-fast vs fail-safe iterators, and `ConcurrentModificationException` anatomy.
- [34-immutable-unmodifiable-utility-and-sequenced-collections.md](../03-collections/34-immutable-unmodifiable-utility-and-sequenced-collections.md): Unmodifiable wrappers vs true immutable collections (`List.of`, `Map.of`), null rejection policies, and the Java 21 Sequenced Collections hierarchy (`SequencedCollection`, `SequencedSet`, `SequencedMap`).
- [35-custom-collections-and-custom-hash-keys.md](../03-collections/35-custom-collections-and-custom-hash-keys.md): Step-by-step implementation of custom circular buffers, custom hash tables, LRU caches, custom `Spliterator`, and immutable composite hash key design principles.

---

### Module 04: Functional and Modern Java (`04-functional-and-modern-java/`)
*Functional programming paradigms, stream pipelines, custom collectors, and modern JDK APIs.*

- [36-lambdas-functional-interfaces-and-method-references.md](../04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md): Lambda compilation via `invokedynamic` and `LambdaMetafactory`, non-capturing vs capturing closure allocations, core functional interfaces, and method reference classification.
- [37-streams-pipeline-and-intermediate-operations.md](../04-functional-and-modern-java/37-streams-pipeline-and-intermediate-operations.md): Lazy execution model, pipeline fusion, stateless vs stateful operations, short-circuiting mechanics, primitive specialized streams, and stream spliterator splitting.
- [38-collectors-terminal-operations-and-parallel-streams.md](../04-functional-and-modern-java/38-collectors-terminal-operations-and-parallel-streams.md): Downstream collectors composition (`groupingBy`, `partitioningBy`, `teeing`), custom collector architecture, and parallel stream hazards in the shared `ForkJoinPool.commonPool()`.
- [39-optional-and-functional-style.md](../04-functional-and-modern-java/39-optional-and-functional-style.md): Correct `Optional` value-based API design, common anti-patterns (`.get()` abuse, fields, collections), `orElse` eager evaluation traps, and higher-order function composition.
- [40-java-time-api.md](../04-functional-and-modern-java/40-java-time-api.md): ISO-8601 temporal models (`Instant`, `ZonedDateTime`, `LocalDate`), daylight saving transitions (DST) pitfalls, thread-safe formatting (`DateTimeFormatter`), and clock abstraction testing.

---

### Module 05: Concurrency (`05-concurrency/`)
*The deepest module in the library: memory models, low-level monitors, atomic operations, thread pools, async futures, and Project Loom virtual threads.*

- [41-threads-lifecycle-and-threadlocal.md](../05-concurrency/41-threads-lifecycle-and-threadlocal.md): OS vs Java thread mapping, lifecycle state transitions, thread interruption protocol, `ThreadLocal` memory leaks in pooled threads, and `ScopedValue` modern alternatives.
- [42-synchronization-and-monitors.md](../05-concurrency/42-synchronization-and-monitors.md): Object monitor architecture, biased/lightweight/heavyweight lock inflation lifecycle, lock coarsening/elision JIT passes, and correct `wait`/`notifyAll` condition idioms.
- [43-java-memory-model-volatile-and-happens-before.md](../05-concurrency/43-java-memory-model-volatile-and-happens-before.md): Java Memory Model (JMM) formal specification, CPU hardware cache hierarchies, instruction reordering, volatile read/write memory barriers, happens-before rules, and safe publication.
- [44-locks-and-conditions.md](../05-concurrency/44-locks-and-conditions.md): `ReentrantLock` non-blocking acquisition and fairness, `ReentrantReadWriteLock` writer starvation, `StampedLock` optimistic read validation, `Condition` queues, and AbstractQueuedSynchronizer (AQS) mechanics.
- [45-atomics-cas-and-lock-free-programming.md](../05-concurrency/45-atomics-cas-and-lock-free-programming.md): Hardware Compare-And-Swap (CAS), ABA mitigation with `AtomicStampedReference`, `LongAdder` cell-striping under high contention, cache line false sharing, and lock-free Treiber stack construction.
- [46-executors-and-thread-pools.md](../05-concurrency/46-executors-and-thread-pools.md): `ThreadPoolExecutor` internal worker lifecycle, core/max sizing, work queue saturation, custom `RejectedExecutionHandler` strategies, thread naming, and clean graceful shutdown.
- [47-completablefuture-and-async-programming.md](../05-concurrency/47-completablefuture-and-async-programming.md): Non-blocking asynchronous composition (`thenApplyAsync`, `thenCompose`, `thenCombine`), exception propagation channels, custom thread pool isolation, and async fan-out timeouts.
- [48-concurrent-collections-and-blocking-queues.md](../05-concurrency/48-concurrent-collections-and-blocking-queues.md): Deep architectural dive into `ArrayBlockingQueue`, `LinkedBlockingQueue`, `SynchronousQueue`, `DelayQueue`, `ConcurrentLinkedQueue`, and `CopyOnWriteArraySet`.
- [49-synchronizers.md](../05-concurrency/49-synchronizers.md): Coordination primitives: one-shot `CountDownLatch`, reusable `CyclicBarrier`, `Semaphore` permits, and multi-phase `Phaser` dynamic registration with production rate limiters.
- [50-fork-join-and-work-stealing.md](../05-concurrency/50-fork-join-and-work-stealing.md): Fork/Join framework, dual-ended work-stealing deques, `RecursiveTask` vs `RecursiveAction`, split threshold balancing, and Amdahl's Law concurrency limits.
- [51-virtual-threads-structured-concurrency-and-scoped-values.md](../05-concurrency/51-virtual-threads-structured-concurrency-and-scoped-values.md): Project Loom virtual thread architecture, continuation suspension, carrier thread scheduling, carrier pinning causes and resolution, Structured Concurrency, and Scoped Values.
- [52-deadlock-livelock-starvation-and-race-conditions.md](../05-concurrency/52-deadlock-livelock-starvation-and-race-conditions.md): Coffman deadlock conditions, total lock ordering algorithms, thread dump deadlocks extraction (`jstack`), livelock recovery, and concurrency race conditions taxonomy.
- [53-concurrency-design-patterns-and-thread-safe-class-checklist.md](../05-concurrency/53-concurrency-design-patterns-and-thread-safe-class-checklist.md): Core concurrent architecture patterns (Producer-Consumer, Worker Pool, Thread Confinement, Disruptor ring buffer concept) and a 12-point senior thread-safety audit checklist.
- [54-concurrency-interview-scenarios.md](../05-concurrency/54-concurrency-interview-scenarios.md): Comprehensive implementation drills: bounded blocking queue, token bucket and sliding window rate limiters, thread-safe LRU cache, coordinated printing (odd/even, FooBar), and deadlock-free Dining Philosophers.

---

### Module 06: IO, Security, Platform (`06-io-security-platform/`)
*Modern IO subsystems, secure coding principles, serialization defense, and Java platform evolution.*

- [55-io-nio-nio2-and-networking.md](../06-io-security-platform/55-io-nio-nio2-and-networking.md): Classical stream IO vs NIO channels and buffers, `Selector` multiplexing, memory-mapped buffers (`FileChannel.map`), zero-copy transfers (`transferTo`), and modern `HttpClient`.
- [56-serialization.md](../06-io-security-platform/56-serialization.md): `Serializable` protocol, `serialVersionUID` evolution, transient fields, custom `writeObject`/`readObject`, deserialization security vulnerabilities, serialization filters (`JEP 290`), and serialization proxies.
- [57-jdbc-fundamentals.md](../06-io-security-platform/57-jdbc-fundamentals.md): Connection lifecycle, `PreparedStatement` pre-compilation, SQL injection defense, transaction isolation levels and anomalies, batch processing, and connection pool architecture (HikariCP).
- [58-security-fundamentals.md](../06-io-security-platform/58-security-fundamentals.md): Java cryptography architecture (`JCA`), cryptographically secure randomness (`SecureRandom`), password hashing (PBKDF2/Argon2), TLS/SSL key stores, and `SecurityManager` deprecation/removal.
- [59-classpath-jars-build-tools-and-jlink.md](../06-io-security-platform/59-classpath-jars-build-tools-and-jlink.md): Classpath vs Modulepath resolution, JAR manifests, multi-release JARs, Maven/Gradle dependency mediation rules, `NoSuchMethodError` troubleshooting, and custom runtime stripping with `jlink`.
- [60-java-version-evolution-8-to-25.md](../06-io-security-platform/60-java-version-evolution-8-to-25.md): Comprehensive release-by-release ledger from Java 8 through Java 25 LTS; LTS strategy, feature deprecations, migration playbooks (8 → 11 → 17 → 21 → 25), and conversational interview strategy.

---

### Module 07: Engineering Practices (`07-engineering-practices/`)
*Enterprise patterns, architectural principles, clean refactoring, and accurate microbenchmarking.*

- [61-design-patterns-in-java.md](../07-engineering-practices/61-design-patterns-in-java.md): Classical GoF design patterns in modern Java idiom (Singleton variants including double-checked locking and enum singleton, Factory, Builder, Observer, Decorator, Proxy) and their thread-safety analysis.
- [62-solid-clean-code-and-effective-java.md](../07-engineering-practices/62-solid-clean-code-and-effective-java.md): SOLID principles through pragmatic Java examples, clean architecture heuristics, distilled Joshua Bloch *Effective Java* rules, and code smell refactoring patterns.
- [63-testing-logging-assertions-and-microbenchmarking.md](../07-engineering-practices/63-testing-logging-assertions-and-microbenchmarking.md): Testable architecture design, concurrent testing strategies, structured logging best practices (MDC, performance impact), assertions, and microbenchmarking rigor with JMH (preventing dead-code elimination and constant folding).

---

### Module 08: Interview Drills (`08-interview-drills/`)
*Senior interview preparation: data structure idioms, low-level system design, machine-coding blueprints, 100+ puzzles, production scenarios, leadership drills, and mock panels.*

- [64-data-structures-and-algorithms-in-java-idioms.md](../08-interview-drills/64-data-structures-and-algorithms-in-java-idioms.md): 30 representative senior algorithm implementations leveraging Java collection idioms, two-pointer techniques, monotonic deques, `PriorityQueue` heaps, and avoiding autoboxing overhead.
- [65-system-design-with-core-java-constraints.md](../08-interview-drills/65-system-design-with-core-java-constraints.md): Full in-memory low-level designs in pure Java: multi-tier cache with eviction & TTL, rate limiter, task scheduler, connection pool, pub/sub event bus, and in-memory key-value store.
- [66-machine-coding-round-templates.md](../08-interview-drills/66-machine-coding-round-templates.md): 90-minute machine-coding execution blueprint and 5 complete, tested, production-grade implementations (Parking Lot, Elevator Controller, In-Memory File System, Library System, Ride Matching).
- [67-output-based-tricky-questions-bank.md](../08-interview-drills/67-output-based-tricky-questions-bank.md): 100+ tricky "what is the output" code snippets with comprehensive step-by-step JVM evaluation traces covering boxing, init order, overload resolution, exception control flow, and concurrency traps.
- [68-scenario-based-and-production-questions.md](../08-interview-drills/68-scenario-based-and-production-questions.md): 40+ real-world production incident response playbooks: diagnosing latency spikes, silent thread pool exhaustion, metaspace leaks, memory climbing, and CPU starvation.
- [69-behavioral-and-technical-leadership-questions.md](../08-interview-drills/69-behavioral-and-technical-leadership-questions.md): STAR-method leadership interview responses for 8+ year engineers: architectural disagreements, postmortem leadership, mentoring juniors, technical debt management, and engineering culture.
- [70-rapid-fire-300-questions.md](../08-interview-drills/70-rapid-fire-300-questions.md): 300 rapid-fire questions and crisp 2-line answers organized by topic for final week review, linked directly to deep dive guides.
- [71-mock-interview-rounds.md](../08-interview-drills/71-mock-interview-rounds.md): 8 complete 60-minute mock interview transcripts with candidate-interviewer dialogue, evaluation rubrics, red flags, and scoring criteria.
- [72-cheat-sheets-and-last-minute-revision.md](../08-interview-drills/72-cheat-sheets-and-last-minute-revision.md): Single-page cheat sheets (collections complexity, GC selection, JMM memory barriers, concurrency synchronizers), 7-day/30-day revision schedules, and high-impact senior conversational phrases.

---

## Runnable Code Examples (`examples/`)

Every guide is accompanied by verified, standalone, runnable Java code located in `examples/<module>/<topic>/`.

```
examples/
├── 01-jvm-internals/
├── 02-language-fundamentals/
├── 03-collections/
├── 04-functional-and-modern-java/
├── 05-concurrency/
├── 06-io-security-platform/
├── 07-engineering-practices/
└── 08-interview-drills/
```

To compile and execute any example using JDK 21+ toolchain:
```bash
# Example: Running the HashMap treeification verification experiment
cd "java-interview-mastery"
javac --release 21 -d bin examples/03-collections/hashmap-internals/*.java
java -cp bin com.interview.mastery.collections.HashMapTreeificationDemo
```

---

## Meta Documents

1. [00-INDEX.md](00-INDEX.md) (This document): Global table of contents and architecture map.
2. [00-STUDY-PLAN.md](00-STUDY-PLAN.md): 60-day, 30-day, and 14-day study tracks, dependency graph, and interview round mapping.
3. [00-COVERAGE-CHECKLIST.md](00-COVERAGE-CHECKLIST.md): 700+ item concrete concept coverage checklist mapped across all files.
4. [00-PROGRESS.md](00-PROGRESS.md): Live progress tracker, word count, review state, compilation records, and architectural decisions log.
