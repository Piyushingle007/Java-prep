# Runnable Code Examples Catalog

This directory contains standalone, production-quality, verified Java code examples accompanying the 72 Core Java Interview Mastery guides.

Every example is written for the **JDK 21 LTS** baseline (with support for modern Java 25 features where indicated), carries package declarations, contains no external library dependencies, and is compiled and executed against real JVM runtimes.

---

## Compilation and Execution Quickstart

From the `java-interview-mastery` root directory:

```bash
# 1. Compile any example to the 'bin' directory
javac --release 21 -d bin examples/<module>/<topic>/*.java

# 2. Run the compiled class
java -cp bin com.interview.mastery.<package>.<ClassName>
```

---

## Examples Inventory

### Module 01: JVM Internals (`examples/01-jvm-internals/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `examples/01-jvm-internals/jvm-architecture/RuntimeDataAreasDemo.java` | [01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md) | `javac --release 21 -d bin examples/01-jvm-internals/jvm-architecture/*.java`<br>`java -cp bin com.interview.mastery.jvm.RuntimeDataAreasDemo` | Prints JVM name, vendor, version, heap init/max/used, non-heap (metaspace) memory, processor count, and bytecode stack calculation. |
| `examples/01-jvm-internals/classloading/ClassLoaderHierarchyDemo.java` | [02-classloading-and-linking.md](../01-jvm-internals/02-classloading-and-linking.md) | `javac --release 21 -d bin examples/01-jvm-internals/classloading/*.java`<br>`java -cp bin com.interview.mastery.classloading.ClassLoaderHierarchyDemo` | Demonstrates the 3-level classloader hierarchy: Application, Platform, and Bootstrap (null). |
| `examples/01-jvm-internals/classloading/CustomClassLoaderDemo.java` | [02-classloading-and-linking.md](../01-jvm-internals/02-classloading-and-linking.md) | `javac --release 21 -d bin examples/01-jvm-internals/classloading/*.java`<br>`java -cp bin com.interview.mastery.classloading.CustomClassLoaderDemo` | Demonstrates custom class loading, ClassCastException across different loaders, and NoClassDefFoundError after static initializer failure. |
| `examples/01-jvm-internals/memory-layout/ObjectLayoutCalculatorDemo.java` | [03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md) | `javac --release 21 -d bin examples/01-jvm-internals/memory-layout/*.java`<br>`java -cp bin com.interview.mastery.memory.ObjectLayoutCalculatorDemo` | Displays exact 64-bit object header breakdowns, 8-byte alignment padding calculations, and reproduces array size limit OutOfMemoryError. |
| `examples/01-jvm-internals/gc-fundamentals/ReferenceTypesAndCleanerDemo.java` | [04-garbage-collection-algorithms-and-fundamentals.md](../01-jvm-internals/04-garbage-collection-algorithms-and-fundamentals.md) | `javac --release 21 -d bin examples/01-jvm-internals/gc-fundamentals/*.java`<br>`java -cp bin com.interview.mastery.gc.ReferenceTypesAndCleanerDemo` | Proves WeakReference reclamation on GC, SoftReference retention, PhantomReference enqueueing, and Cleaner daemon cleanup. |
| `examples/01-jvm-internals/gc-collectors/GCCollectorsAndLogsDemo.java` | [05-gc-collectors-and-tuning.md](../01-jvm-internals/05-gc-collectors-and-tuning.md) | `javac --release 21 -d bin examples/01-jvm-internals/gc-collectors/*.java`<br>`java -Xlog:gc -cp bin com.interview.mastery.gc.GCCollectorsAndLogsDemo` | Programmatically inspects active G1/Parallel collectors and memory pools, induces allocation pressure, and logs GC pauses. |
| `examples/01-jvm-internals/jit-optimizations/JITOptimizationsDemo.java` | [06-jit-compilation-and-jvm-optimizations.md](../01-jvm-internals/06-jit-compilation-and-jvm-optimizations.md) | `javac --release 21 -d bin examples/01-jvm-internals/jit-optimizations/*.java`<br>`java -cp bin com.interview.mastery.jit.JITOptimizationsDemo` | Demonstrates JIT warmup speedup, loop unrolling, dead code elimination, and monomorphic vs megamorphic call-site devirtualization. |
| `examples/01-jvm-internals/troubleshooting-tools/TroubleshootingToolsDemo.java` | [07-jvm-tools-monitoring-and-troubleshooting.md](../01-jvm-internals/07-jvm-tools-monitoring-and-troubleshooting.md) | `javac --release 21 -d bin examples/01-jvm-internals/troubleshooting-tools/*.java`<br>`java -cp bin com.interview.mastery.diagnostics.TroubleshootingToolsDemo` | Simulates CPU spike and deadlocked threads, displaying OS PID and TID for jcmd/jstack thread dump analysis. |
| `examples/01-jvm-internals/performance-playbook/PerformanceAntiPatternsDemo.java` | [08-performance-tuning-playbook.md](../01-jvm-internals/08-performance-tuning-playbook.md) | `javac --release 21 -d bin examples/01-jvm-internals/performance-playbook/*.java`<br>`java -cp bin com.interview.mastery.performance.PerformanceAntiPatternsDemo` | Benchmarks String concatenation vs StringBuilder and Primitive vs Boxed arithmetic, measuring 15x-20x allocation overheads. |
| `examples/01-jvm-internals/ffm-and-unsafe/FFMAndUnsafeDemo.java` | [09-jni-foreign-function-memory-api-and-unsafe.md](../01-jvm-internals/09-jni-foreign-function-memory-api-and-unsafe.md) | `/opt/homebrew/opt/openjdk/bin/javac --enable-preview --source 25 -d bin examples/01-jvm-internals/ffm-and-unsafe/*.java`<br>`/opt/homebrew/opt/openjdk/bin/java -cp bin com.interview.mastery.ffm.FFMAndUnsafeDemo` | Allocates off-heap memory using Java 22+ Arena, invokes C strlen via Linker DowncallHandle, and compares with sun.misc.Unsafe. |

---

### Module 02: Language Fundamentals (`examples/02-language-fundamentals/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `examples/02-language-fundamentals/primitives-and-wrappers/PrimitivesAndWrappersDemo.java` | [10-primitives-wrappers-operators-and-control-flow.md](../02-language-fundamentals/10-primitives-wrappers-operators-and-control-flow.md) | `javac --release 21 -d bin examples/02-language-fundamentals/primitives-and-wrappers/*.java`<br>`java -cp bin com.interview.mastery.primitives.PrimitivesAndWrappersDemo` | Tests IntegerCache (-128 to 127), floating-point 0.1+0.2 binary error, Math.addExact overflow, ternary unboxing NPE trap, and modern switch with yield. |
| `examples/02-language-fundamentals/strings-deep-dive/StringsDeepDiveDemo.java` | [11-strings-deep-dive.md](../02-language-fundamentals/11-strings-deep-dive.md) | `javac --release 21 -d bin examples/02-language-fundamentals/strings-deep-dive/*.java`<br>`java -cp bin com.interview.mastery.strings.StringsDeepDiveDemo` | Demonstrates String pool reference identity, constant folding at compile-time, Compact Strings byte/coder stats, and benchmarks loop concat vs StringBuilder. |
| `examples/02-language-fundamentals/arrays-and-varargs/ArraysAndVarargsDemo.java` | [12-arrays-and-varargs.md](../02-language-fundamentals/12-arrays-and-varargs.md) | `javac --release 21 -d bin examples/02-language-fundamentals/arrays-and-varargs/*.java`<br>`java -cp bin com.interview.mastery.arrays.ArraysAndVarargsDemo` | Reproduces ArrayStoreException from array covariance, explores jagged multidimensional arrays, benchmarks System.arraycopy vs loop, and tests varargs dispatch. |
| `examples/02-language-fundamentals/initialization-order/InitializationOrderDemo.java` | [13-classes-objects-constructors-and-initialization-order.md](../02-language-fundamentals/13-classes-objects-constructors-and-initialization-order.md) | `javac --release 21 -d bin examples/02-language-fundamentals/initialization-order/*.java`<br>`java -cp bin com.interview.mastery.init.InitializationOrderDemo` | Demonstrates exact execution order across static and instance blocks/constructors, and reproduces the virtual method in constructor null field trap. |
| `examples/02-language-fundamentals/oop-pillars/OOPPillarsDemo.java` | [14-oop-pillars-and-class-relationships.md](../02-language-fundamentals/14-oop-pillars-and-class-relationships.md) | `javac --release 21 -d bin examples/02-language-fundamentals/oop-pillars/*.java`<br>`java -cp bin com.interview.mastery.oop.OOPPillarsDemo` | Verifies defensive copying against list tampering, reproduces Bloch Item 18 HashSet double counting bug vs forwarding decorator, and tests LSP Square/Rectangle violation. |
| `examples/02-language-fundamentals/method-semantics/MethodSemanticsDemo.java` | [15-method-semantics-overloading-overriding-and-hiding.md](../02-language-fundamentals/15-method-semantics-overloading-overriding-and-hiding.md) | `javac --release 21 -d bin examples/02-language-fundamentals/method-semantics/*.java`<br>`java -cp bin com.interview.mastery.methods.MethodSemanticsDemo` | Demonstrates 3-phase overload resolution (widening beats boxing beats varargs), static method hiding vs dynamic dispatch, covariant returns, and reflection on synthetic bridge methods. |
| `examples/02-language-fundamentals/interfaces-and-abstract/InterfacesAndAbstractDemo.java` | [16-interfaces-and-abstract-classes.md](../02-language-fundamentals/16-interfaces-and-abstract-classes.md) | `javac --release 21 -d bin examples/02-language-fundamentals/interfaces-and-abstract/*.java`<br>`java -cp bin com.interview.mastery.interfaces.InterfacesAndAbstractDemo` | Demonstrates interface default methods with explicit diamond conflict resolution, Java 9 private helper methods, and abstract class template method patterns. |
| `examples/02-language-fundamentals/nested-classes/NestedClassesDemo.java` | [17-inner-nested-anonymous-and-local-classes.md](../02-language-fundamentals/17-inner-nested-anonymous-and-local-classes.md) | `javac --release 21 -d bin examples/02-language-fundamentals/nested-classes/*.java`<br>`java -cp bin com.interview.mastery.nested.NestedClassesDemo` | Compares static nested vs non-static inner classes, uses reflection to prove the hidden this$0 outer pointer that causes memory leaks, and demonstrates local classes. |
| `examples/02-language-fundamentals/enums/EnumsDemo.java` | [18-enums.md](../02-language-fundamentals/18-enums.md) | `javac --release 21 -d bin examples/02-language-fundamentals/enums/*.java`<br>`java -cp bin com.interview.mastery.enums.EnumsDemo` | Demonstrates constant-specific class bodies, strategy enum pattern for overtime pay, EnumSet bitmask performance, and proves Enum.values() array clone allocation. |
| `examples/02-language-fundamentals/records-and-sealed/RecordsAndSealedDemo.java` | [19-records-sealed-classes-and-pattern-matching.md](../02-language-fundamentals/19-records-sealed-classes-and-pattern-matching.md) | `javac --release 21 -d bin examples/02-language-fundamentals/records-and-sealed/*.java`<br>`java -cp bin com.interview.mastery.records.RecordsAndSealedDemo` | Demonstrates Java 16+ records with compact constructors, sealed interfaces, and Java 21+ pattern matching for switch with record deconstruction and guard clauses. |
| `examples/02-language-fundamentals/access-and-jpms/AccessAndJPMSDemo.java` | [20-access-control-packages-and-jpms.md](../02-language-fundamentals/20-access-control-packages-and-jpms.md) | `javac --release 21 -d bin examples/02-language-fundamentals/access-and-jpms/*.java`<br>`java -cp bin com.interview.mastery.access.AccessAndJPMSDemo` | Demonstrates access modifiers, package-private vs protected visibility, and JPMS InaccessibleObjectException when reflecting on JDK internals. |
| `examples/02-language-fundamentals/object-contracts/ObjectContractsDemo.java` | [21-object-class-contract-copying-and-immutability.md](../02-language-fundamentals/21-object-class-contract-copying-and-immutability.md) | `javac --release 21 -d bin examples/02-language-fundamentals/object-contracts/*.java`<br>`java -cp bin com.interview.mastery.contracts.ObjectContractsDemo` | Demonstrates symmetry and transitivity violations in equals inheritance, and reproduces HashMap lookup failure when violating the hashCode contract. |
| `examples/02-language-fundamentals/generics-fundamentals/GenericsFundamentalsDemo.java` | [22-generics-fundamentals.md](../02-language-fundamentals/22-generics-fundamentals.md) | `javac --release 21 -d bin examples/02-language-fundamentals/generics-fundamentals/*.java`<br>`java -cp bin com.interview.mastery.generics.GenericsFundamentalsDemo` | Tests bounded type parameters, proves type erasure in bytecode via reflection, and reproduces heap pollution and ClassCastException via raw types. |
| `examples/02-language-fundamentals/generics-advanced/GenericsAdvancedDemo.java` | [23-generics-advanced.md](../02-language-fundamentals/23-generics-advanced.md) | `javac --release 21 -d bin examples/02-language-fundamentals/generics-advanced/*.java`<br>`java -cp bin com.interview.mastery.generics.GenericsAdvancedDemo` | Demonstrates the PECS principle in copy operations, recursive type bounds for max finders, self-referential builder patterns, and typesafe heterogeneous containers. |
| `examples/02-language-fundamentals/exceptions-fundamentals/ExceptionsFundamentalsDemo.java` | [24-exceptions-fundamentals.md](../02-language-fundamentals/24-exceptions-fundamentals.md) | `javac --release 21 -d bin examples/02-language-fundamentals/exceptions-fundamentals/*.java`<br>`java -cp bin com.interview.mastery.exceptions.ExceptionsFundamentalsDemo` | Tests finally return/throw traps that swallow exceptions, verifies exception chaining and root-cause analysis, and benchmarks fillInStackTrace vs lightweight exceptions. |
| `examples/02-language-fundamentals/exceptions-advanced/ExceptionsAdvancedDemo.java` | [25-exceptions-advanced-and-best-practices.md](../02-language-fundamentals/25-exceptions-advanced-and-best-practices.md) | `javac --release 21 -d bin examples/02-language-fundamentals/exceptions-advanced/*.java`<br>`java -cp bin com.interview.mastery.exceptions.ExceptionsAdvancedDemo` | Demonstrates try-with-resources closing order, suppressed exceptions extraction, custom domain exception hierarchy with error codes, and functional Result container. |
| `examples/02-language-fundamentals/annotations/AnnotationsDemo.java` | [26-annotations-and-annotation-processing.md](../02-language-fundamentals/26-annotations-and-annotation-processing.md) | `javac --release 21 -d bin examples/02-language-fundamentals/annotations/*.java`<br>`java -cp bin com.interview.mastery.annotations.AnnotationsDemo` | Tests RUNTIME vs CLASS retention reflection visibility, unpacks @Repeatable container annotations, and executes a mini reflective validation engine. |
| `examples/02-language-fundamentals/reflection-and-proxies/ReflectionAndProxiesDemo.java` | [27-reflection-proxies-and-method-handles.md](../02-language-fundamentals/27-reflection-proxies-and-method-handles.md) | `javac --release 21 -d bin examples/02-language-fundamentals/reflection-and-proxies/*.java`<br>`java -cp bin com.interview.mastery.reflection.ReflectionAndProxiesDemo` | Generates JDK dynamic proxy with timing interceptor, accesses private fields via reflection, uses VarHandles for atomic CAS, and benchmarks Direct vs MethodHandle vs Reflection. |

---

### Module 03: Collections (`examples/03-collections/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `examples/03-collections/collections-overview/CollectionsOverviewDemo.java` | [28-collections-overview-hierarchy-and-complexity.md](../03-collections/28-collections-overview-hierarchy-and-complexity.md) | `javac --release 21 -d bin examples/03-collections/collections-overview/*.java`<br>`java -cp bin com.interview.mastery.collections.CollectionsOverviewDemo` | Demonstrates fail-fast iterators with modCount violation, safe removals with Iterator.remove(), and benchmarks contiguous ArrayList vs pointer-chasing LinkedList. |
| `examples/03-collections/list-implementations/ListImplementationsDemo.java` | [29-list-implementations.md](../03-collections/29-list-implementations.md) | `javac --release 21 -d bin examples/03-collections/list-implementations/*.java`<br>`java -cp bin com.interview.mastery.collections.ListImplementationsDemo` | Verifies ArrayList 1.5x capacity growth, tests CopyOnWriteArrayList concurrent snapshot iteration, and compares List.of vs Arrays.asList vs unmodifiableList. |
| `examples/03-collections/hashmap-internals/HashMapInternalsDemo.java` | [30-hashmap-internals.md](../03-collections/30-hashmap-internals.md) | `javac --release 21 -d bin examples/03-collections/hashmap-internals/*.java`<br>`java -cp bin com.interview.mastery.collections.HashMapInternalsDemo` | Simulates bit-spreading hash perturbation, verifies treeification threshold 8 (Node to TreeNode), and reproduces the mutable key lookup failure disaster. |
| `examples/03-collections/other-maps/OtherMapsDemo.java` | [31-other-maps-and-concurrent-map-overview.md](../03-collections/31-other-maps-and-concurrent-map-overview.md) | `javac --release 21 -d bin examples/03-collections/other-maps/*.java`<br>`java -cp bin com.interview.mastery.collections.OtherMapsDemo` | Implements an LRU cache with LinkedHashMap.removeEldestEntry(), demonstrates IdentityHashMap reference equality, tests WeakHashMap GC, and uses ConcurrentHashMap merge(). |
| `examples/03-collections/sets-and-queues/SetsAndQueuesDemo.java` | [32-sets-queues-deques-and-priorityqueue.md](../03-collections/32-sets-queues-deques-and-priorityqueue.md) | `javac --release 21 -d bin examples/03-collections/sets-and-queues/*.java`<br>`java -cp bin com.interview.mastery.collections.SetsAndQueuesDemo` | Verifies HashSet backing via HashMap/PRESENT, tests ArrayDeque circular buffer LIFO/FIFO operations, PriorityQueue min-heap, and benchmarks ArrayDeque vs Stack. |
| `examples/03-collections/comparators-and-timsort/ComparatorsAndTimSortDemo.java` | [33-comparable-comparator-and-iterators.md](../03-collections/33-comparable-comparator-and-iterators.md) | `javac --release 21 -d bin examples/03-collections/comparators-and-timsort/*.java`<br>`java -cp bin com.interview.mastery.collections.ComparatorsAndTimSortDemo` | Demonstrates the integer subtraction underflow comparator bug, tests fluent multi-field comparator chaining, proves TimSort stability, and traverses bidirectional ListIterator. |
| `examples/03-collections/sequenced-collections/SequencedCollectionsDemo.java` | [34-immutable-unmodifiable-utility-and-sequenced-collections.md](../03-collections/34-immutable-unmodifiable-utility-and-sequenced-collections.md) | `javac --release 21 -d bin examples/03-collections/sequenced-collections/*.java`<br>`java -cp bin com.interview.mastery.collections.SequencedCollectionsDemo` | Demonstrates Java 21 SequencedCollection and SequencedMap first/last APIs, mutates backing lists through reversed() views, and verifies Set.of duplicate and null rejections. |
| `examples/03-collections/custom-collections/CustomCollectionsDemo.java` | [35-custom-collections-and-custom-hash-keys.md](../03-collections/35-custom-collections-and-custom-hash-keys.md) | `javac --release 21 -d bin examples/03-collections/custom-collections/*.java`<br>`java -cp bin com.interview.mastery.collections.CustomCollectionsDemo` | Implements a bounded circular RingBuffer with memory leak prevention, builds an immutable composite key with cached hashCode, and runs a custom parallel range Spliterator. |

---

### Module 04: Functional & Modern Java (`examples/04-functional-and-modern-java/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `lambdas/LambdaInternalsDemo.java` | [36-lambdas-functional-interfaces-and-method-references.md](../04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md) | `javac --release 21 -d bin ...` | Capturing vs Non-Capturing allocation benchmark, invokedynamic synthetic method reflection. |
| `streams/StreamPipelineDemo.java` | [37-streams-pipeline-and-intermediate-operations.md](../04-functional-and-modern-java/37-streams-pipeline-and-intermediate-operations.md) | `javac --release 21 -d bin ...` | Proves lazy vertical execution flow, IntStream 4.9x primitive speedup, and stream reuse exception. |
| `collectors/CollectorsAndParallelDemo.java` | [38-collectors-terminal-operations-and-parallel-streams.md](../04-functional-and-modern-java/38-collectors-terminal-operations-and-parallel-streams.md) | `javac --release 21 -d bin ...` | Demonstrates Collectors.teeing, custom collector, and parallel stream race condition with 67% lost updates. |
| `optional/OptionalBestPracticesDemo.java` | [39-optional-and-functional-style.md](../04-functional-and-modern-java/39-optional-and-functional-style.md) | `javac --release 21 -d bin ...` | Verifies orElse eager evaluation trap vs orElseGet lazy supplier, and monadic chaining. |
| `time/JavaTimeDemo.java` | [40-java-time-api.md](../04-functional-and-modern-java/40-java-time-api.md) | `javac --release 21 -d bin ...` | Proves Daylight Saving Time (DST) 1-hour spring-forward gap and testable Clock injection. |

---

### Module 05: Concurrency (`examples/05-concurrency/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `threads/ThreadLifecycleAndLocalDemo.java` | [41-threads-lifecycle-and-threadlocal.md](../05-concurrency/41-threads-lifecycle-and-threadlocal.md) | `javac --release 21 -d bin ...` | Thread states, cooperative interruption protocol, ThreadLocal pool memory leaks. |
| `monitors/LockInflationAndMonitorsDemo.java` | [42-synchronization-and-monitors.md](../05-concurrency/42-synchronization-and-monitors.md) | `javac --release 21 -d bin ...` | HotSpot ObjectMonitor, lock inflation mark word bits, while vs if wait loop. |
| `jmm/VolatileAndVisibilityDemo.java` | [43-java-memory-model-volatile-and-happens-before.md](../05-concurrency/43-java-memory-model-volatile-and-happens-before.md) | `javac --release 21 -d bin ...` | JMM visibility barriers, volatile count++ 33,000 lost updates under contention. |
| `locks/LocksAndAqsDemo.java` | [44-locks-and-conditions.md](../05-concurrency/44-locks-and-conditions.md) | `javac --release 21 -d bin ...` | ReentrantLock tryLock, dual-condition queues, StampedLock optimistic reads, AQS state. |
| `atomics/LockFreeStackAndAtomicsDemo.java` | [45-atomics-cas-and-lock-free-programming.md](../05-concurrency/45-atomics-cas-and-lock-free-programming.md) | `javac --release 21 -d bin ...` | Lock-free Treiber stack, LongAdder 8.6x speedup over AtomicLong via striped cells. |
| `pools/ThreadPoolExecutorDemo.java` | [46-executors-and-thread-pools.md](../05-concurrency/46-executors-and-thread-pools.md) | `javac --release 21 -d bin ...` | ThreadPoolExecutor saturation order, CallerRunsPolicy backpressure, 2-phase shutdown. |
| `async/CompletableFutureDemo.java` | [47-completablefuture-and-async-programming.md](../05-concurrency/47-completablefuture-and-async-programming.md) | `javac --release 21 -d bin ...` | Non-blocking thenApply, thenCompose, thenCombine, custom pool isolation. |
| `queues/BlockingQueuesDemo.java` | [48-concurrent-collections-and-blocking-queues.md](../05-concurrency/48-concurrent-collections-and-blocking-queues.md) | `javac --release 21 -d bin ...` | ArrayBlockingQueue, LinkedBlockingQueue, SynchronousQueue direct handoffs. |
| `synchronizers/SynchronizersDemo.java` | [49-synchronizers.md](../05-concurrency/49-synchronizers.md) | `javac --release 21 -d bin ...` | CountDownLatch start gate, CyclicBarrier reusable rendezvous, Semaphore rate limiter. |
| `forkjoin/ForkJoinDemo.java` | [50-fork-join-and-work-stealing.md](../05-concurrency/50-fork-join-and-work-stealing.md) | `javac --release 21 -d bin ...` | Work-stealing deques, RecursiveTask, 10M array sum in 7.92 ms, Amdahl's Law. |
| `loom/VirtualThreadsDemo.java` | [51-virtual-threads-structured-concurrency-and-scoped-values.md](../05-concurrency/51-virtual-threads-structured-concurrency-and-scoped-values.md) | `javac --release 21 -d bin ...` | Runs 10,000 virtual threads in 45 ms, carrier unpinning via ReentrantLock. |
| `deadlocks/DeadlockAndOrderingDemo.java` | [52-deadlock-livelock-starvation-and-race-conditions.md](../05-concurrency/52-deadlock-livelock-starvation-and-race-conditions.md) | `javac --release 21 -d bin ...` | Total Lock Ordering: 10,000 concurrent transfers with zero deadlocks; ThreadMXBean detection. |
| `patterns/ProducerConsumerPatternDemo.java` | [53-concurrency-design-patterns-and-thread-safe-class-checklist.md](../05-concurrency/53-concurrency-design-patterns-and-thread-safe-class-checklist.md) | `javac --release 21 -d bin ...` | Producer-Consumer with Poison Pill sentinel shutdown, thread confinement. |
| `drills/RateLimiterAndCoordinatedPrintingDemo.java` | [54-concurrency-interview-scenarios.md](../05-concurrency/54-concurrency-interview-scenarios.md) | `javac --release 21 -d bin ...` | Token Bucket limiter, Thread-safe LRU Cache, alternating Odd/Even printing. |

---

### Module 06: IO, Security, Platform (`examples/06-io-security-platform/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `nio/NioAndZeroCopyDemo.java` | [55-io-nio-nio2-and-networking.md](../06-io-security-platform/55-io-nio-nio2-and-networking.md) | `javac --release 21 -d bin ...` | ByteBuffer flip/compact, FileChannel.transferTo Zero-Copy kernel bypass. |
| `serialization/SerializationDefenseDemo.java` | [56-serialization.md](../06-io-security-platform/56-serialization.md) | `javac --release 21 -d bin ...` | Serialization Proxy Pattern enforcing domain invariants against corrupted byte streams. |
| `jdbc/JdbcAndIsolationDemo.java` | [57-jdbc-fundamentals.md](../06-io-security-platform/57-jdbc-fundamentals.md) | `javac --release 21 -d bin ...` | SQL AST precompilation, batch processing, transaction isolation anomalies. |
| `security/CryptoAndRandomDemo.java` | [58-security-fundamentals.md](../06-io-security-platform/58-security-fundamentals.md) | `javac --release 21 -d bin ...` | SecureRandom vs Random predictability, PBKDF2 with salt, MessageDigest constant-time. |
| `platform/VersionEvolutionDemo.java` | [60-java-version-evolution-8-to-25.md](../06-io-security-platform/60-java-version-evolution-8-to-25.md) | `javac --release 21 -d bin ...` | Sealed classes + Records Algebraic Data Types (ADTs), Pattern Matching switch. |

---

### Module 07: Engineering Practices (`examples/07-engineering-practices/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `patterns/ModernDesignPatternsDemo.java` | [61-design-patterns-in-java.md](../07-engineering-practices/61-design-patterns-in-java.md) | `javac --release 21 -d bin ...` | Validated Builder, Functional Observer with Open Calls, Function.andThen Decorator. |
| `clean/SolidAndEffectiveJavaDemo.java` | [62-solid-clean-code-and-effective-java.md](../07-engineering-practices/62-solid-clean-code-and-effective-java.md) | `javac --release 21 -d bin ...` | Defensive copying (Item 50), Composition over Inheritance (Item 18), LSP validation. |
| `benchmarking/JmhAndTestingPatternsDemo.java` | [63-testing-logging-assertions-and-microbenchmarking.md](../07-engineering-practices/63-testing-logging-assertions-and-microbenchmarking.md) | `javac --release 21 -d bin ...` | Dead Code Elimination (DCE) proof (0.11 ns vs 0.51 ns with Blackhole), MDC logging. |

---

### Module 08: Interview Drills (`examples/08-interview-drills/`)

| Example Path | Topic Guide | How to Compile & Run | Expected Output Summary |
|---|---|---|---|
| `algorithms/JavaIdiomaticAlgorithmsDemo.java` | [64-data-structures-and-algorithms-in-java-idioms.md](../08-interview-drills/64-data-structures-and-algorithms-in-java-idioms.md) | `javac --release 21 -d bin ...` | Monotonic stack Next Greater Element, Sliding Window, Min-Heap Top-K, Prefix Trie. |
| `systemdesign/CoreJavaSystemDesignDemo.java` | [65-system-design-with-core-java-constraints.md](../08-interview-drills/65-system-design-with-core-java-constraints.md) | `javac --release 21 -d bin ...` | Thread-safe LRU Cache with TTL expiration, Token Bucket rate limiter with burst. |
| `machinecoding/MachineCodingParkingLotDemo.java` | [66-machine-coding-round-templates.md](../08-interview-drills/66-machine-coding-round-templates.md) | `javac --release 21 -d bin ...` | 90-minute multi-floor Parking Lot machine-coding solution with thread safety & strategies. |
| `puzzles/TrickyOutputPuzzlesDemo.java` | [67-output-based-tricky-questions-bank.md](../08-interview-drills/67-output-based-tricky-questions-bank.md) | `javac --release 21 -d bin ...` | Overload resolution (widening vs boxing vs varargs), finally return masking, static init order. |
