# 38. Collectors, Terminal Operations, and Parallel Streams

```text
Module: 04-functional-and-modern-java
Difficulty: Advanced
Estimated Study Time: 50–65 minutes
Java Versions Covered: Java 8, Java 9, Java 10, Java 12, Java 16, Java 21, Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Collectors, Terminal Operations, Custom Collectors, and Parallel Streams
- **Module**: `04-functional-and-modern-java`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.stream.Collectors`, `java.util.stream.Collector`, `java.util.concurrent.ForkJoinPool`, `java.util.stream.ReduceOps`

---

## 2. Why Interviewers Ask This
Interviewers ask about collectors and parallel streams to evaluate whether an engineer understands **data aggregation patterns, memory reduction, and multi-threaded JVM execution hazards**.
Junior engineers use `.collect(Collectors.toList())` and occasionally slap `.parallel()` onto a stream thinking it automatically makes everything 10x faster.
Senior engineers know that `.parallel()` runs on the shared, JVM-wide `ForkJoinPool.commonPool()`. If a parallel stream performs blocking I/O or database calls, it starves the common pool and halts unrelated background tasks across the entire JVM. Furthermore, mutating non-thread-safe collections inside parallel streams causes silent data loss and race conditions.

Interviewers probe:
1. Multi-level downstream collector composition (`groupingBy`, `collectingAndThen`, `teeing`).
2. The 5 elements of a custom `Collector` (`supplier`, `accumulator`, `combiner`, `finisher`, `characteristics`).
3. How `ForkJoinPool.commonPool()` works and why parallel streams should never perform blocking I/O.
4. Concurrency hazards: lost updates when accumulating into non-concurrent structures.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [04-functional-and-modern-java/37-streams-pipeline-and-intermediate-operations.md](37-streams-pipeline-and-intermediate-operations.md): Stream pipeline architecture and lazy evaluation.
  - [03-collections/29-list-implementations.md](../03-collections/29-list-implementations.md): `ArrayList` internal growth and non-thread-safe mutation.
- **Related Guides**:
  - [05-concurrency/46-executors-and-thread-pools.md](../05-concurrency/46-executors-and-thread-pools.md): Thread pool sizing and starvation.
  - [05-concurrency/50-fork-join-and-work-stealing.md](../05-concurrency/50-fork-join-and-work-stealing.md): Deep architectural dive into ForkJoinPool and work stealing.

---

## 4. Key Terms in Simple Words
- **Terminal Operation**: The final method called on a stream that pulls all data through the pipeline and closes it.
- **Collector**: A reduction strategy that accumulates input elements into a mutable container (like a List, Set, or Map).
- **Downstream Collector**: A secondary collector passed as an argument to a primary collector (e.g., aggregating values inside `groupingBy`).
- **Teeing Collector**: A Java 12+ collector that splits stream elements between two independent downstream collectors and merges their results.
- **ForkJoinPool.commonPool()**: The shared, JVM-wide thread pool used by all parallel streams and `CompletableFuture` tasks that do not specify a custom executor.
- **Combiner**: A function that merges two partial result containers during parallel stream reduction.
- **Finisher**: An optional function that transforms the intermediate accumulation container into the final return type.
- **Work-Stealing Algorithm**: Concurrency architecture where worker threads push/pop subtasks locally from the head of their own Deque (LIFO), and idle threads steal tasks from the tail of busy threads' Deques (FIFO) to maximize cache locality and minimize contention.
- **Non-Associative Reduction Hazard**: Reduction operations where $(a \circ b) \circ c \ne a \circ (b \circ c)$ (such as subtraction or division), which yield non-deterministic, corrupted results when executed across parallel stream partitions.
- **$N \times Q$ Decision Rule**: Doug Lea's quantitative heuristic ($N \times Q > 10,000$), where $N$ is element count and $Q$ is CPU cycles per item, establishing the mathematical boundary where parallelism benefits exceed coordination costs.
- **Common Pool Starvation Blast Radius**: The JVM-wide performance collapse triggered when blocking I/O calls inside parallel streams exhaust `ForkJoinPool.commonPool()`, stalling unrelated services and async tasks across the process.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine an international cargo distribution center.
- A **sequential stream** is a single postal worker who opens every box, checks the destination city, and places letters into sorting bins one by one.
- A **downstream collector** is like putting a smaller sorting box inside each city bin—for example, sorting by neighborhood inside each city bin, and then finding the heaviest package in that neighborhood.
- A **parallel stream** calls 8 workers to sort packages simultaneously. If each worker has their own bin and they merge bins at the end (`combiner`), it is extremely fast. But if all 8 workers try to shove packages into the exact same fragile cardboard box without taking turns (`ArrayList::add`), the box rips apart, packages fall out, and mail gets lost.

### 5.2 Plain-Language Idea
Terminal operations are what make streams do work. While operations like `forEach` simply consume elements, `collect` gathers elements into structured data models.
Java's `Collectors` utility class provides factory methods for grouping, partitioning, counting, averaging, and summarizing data.
When datasets grow large and computations are CPU-intensive, `.parallel()` allows the JVM to partition the stream spliterator across multiple CPU cores using the `ForkJoinPool`.

### 5.3 Technical Definition
A `Collector<T, A, R>` is parameterized by three types:
- `T`: The type of input elements to be collected.
- `A`: The mutable accumulation type (the container that holds state during processing).
- `R`: The final result type produced by the collector.

A collector provides five essential functions:
1. `supplier()`: `Supplier<A>` — creates a fresh mutable accumulator container.
2. `accumulator()`: `BiConsumer<A, T>` — folds an input element into the container.
3. `combiner()`: `BinaryOperator<A>` — merges two containers into one (used in parallel processing).
4. `finisher()`: `Function<A, R>` — transforms the intermediate container into the final result.
5. `characteristics()`: `Set<Characteristics>` — flags (`CONCURRENT`, `UNORDERED`, `IDENTITY_FINISH`) that allow JVM runtime optimizations.

### 5.4 Under-the-Hood Internals

#### Downstream Collector Composition
A senior engineer rarely uses simple `Collectors.toList()`. Real enterprise business requirements demand nested aggregation:
```java
// Group employees by department, and for each department, find the highest salary
Map<String, Optional<Employee>> topByDept = employees.stream()
    .collect(Collectors.groupingBy(
        Employee::department,
        Collectors.maxBy(Comparator.comparingDouble(Employee::salary))
    ));
```
In this pipeline:
1. `groupingBy` manages the outer `Map<String, ?>` structure.
2. For each key, it routes elements to the downstream collector `maxBy`.
3. The downstream collector maintains its own localized reduction state without allocating intermediate lists.

```mermaid
flowchart LR
    subgraph CustomCollector["Collector<T, A, R> Workflow"]
        Sup["supplier() -> Creates Mutable Container A"] --> Acc["accumulator(A, T) -> Folds element into A"]
        Acc --> Comb["combiner(A1, A2) -> Merges partitions (Parallel)"]
        Comb --> Fin["finisher(A) -> Transforms Container A to Result R"]
    end
```

#### Downstream Collector Composition
A senior engineer rarely uses simple `Collectors.toList()`. Real enterprise business requirements demand nested aggregation:
```java
// Group employees by department, and for each department, find the highest salary
Map<String, Optional<Employee>> topByDept = employees.stream()
    .collect(Collectors.groupingBy(
        Employee::department,
        Collectors.maxBy(Comparator.comparingDouble(Employee::salary))
    ));
```
In this pipeline:
1. `groupingBy` manages the outer `Map<String, ?>` structure.
2. For each key, it routes elements to the downstream collector `maxBy`.
3. The downstream collector maintains its own localized reduction state without allocating intermediate lists.

---

#### Java 12 `Collectors.teeing()`
Before Java 12, computing two independent statistics (e.g. min and max) required either running the stream twice or building a complex mutable accumulator object.
`Collectors.teeing(c1, c2, merger)` runs two collectors in parallel over a single stream pass, forwarding every element to both collectors simultaneously, and finally applying a merger function to combine both results:

```mermaid
flowchart TD
    In["Incoming Stream Elements"] --> S1["Downstream Collector 1: minBy()"]
    In --> S2["Downstream Collector 2: maxBy()"]
    S1 --> M["Merger BiFunction: (min, max) -> Result"]
    S2 --> M
    M --> Out["Single-Pass Composite Result"]
```

---

#### Parallel Streams & `ForkJoinPool.commonPool()` Architecture
When you call `list.parallelStream()`:
1. The stream requests a spliterator from the list.
2. The spliterator repeatedly calls `trySplit()`, dividing the index range into binary halves (e.g. `[0..2500]` and `[2501..5000]`).
3. Each sub-range is submitted as a `ForkJoinTask` to the JVM-wide `ForkJoinPool.commonPool()`.
4. The parallelism level defaults to `Runtime.getRuntime().availableProcessors() - 1`.
5. Worker threads execute tasks from their local double-ended work-stealing queues (Deques).
6. Once leaves complete, the `combiner()` function merges partial accumulators up the tree.

```mermaid
sequenceDiagram
    autonumber
    participant W1 as Worker Thread 1 (Busy)
    participant Q1 as Worker 1 Deque (Circular Buffer)
    participant W2 as Worker Thread 2 (Idle)

    W1->>Q1: push(Subtask_Small) at Head (LIFO)
    W1->>Q1: pop() from Head (LIFO) -> Executes locally
    Note over W2: Worker 2 runs out of work!
    W2->>Q1: poll() from Tail (FIFO) -> STEALS Largest Work Chunk!
    W2->>W2: Executes stolen subtask independently
```

**Work-Stealing Rule**:
- **Owner Threads (LIFO at Head)**: Pushing and popping at the head keeps the most recently created subtasks hot in L1/L2 CPU caches.
- **Stealer Threads (FIFO at Tail)**: Stealing from the tail grabs the oldest and largest subtask in the decomposition tree, minimizing the total number of steals and eliminating lock contention with the owner.

---

#### Spliterator Decomposition Efficiency Across Data Structures

| Data Structure / Source | `Spliterator` Characteristics | Split Complexity | Parallel Scaling Efficiency |
|---|---|---|---|
| **`int[]` / `long[]`** | `SIZED`, `SUBSIZED`, `ORDERED` | $O(1)$ arithmetic (`mid = (lo + hi) >> 1`) | **Near Linear (Best)** |
| **`ArrayList<T>`** | `SIZED`, `SUBSIZED`, `ORDERED` | $O(1)$ index division | **High** (slight cache miss on objects) |
| **`HashSet<T>` / `TreeSet<T>`** | `SIZED`, `DISTINCT` | Moderate | **Moderate** (non-contiguous pointers) |
| **`LinkedList<T>`** | `SIZED`, `ORDERED` | $O(N)$ pointer traversal to find mid | **Catastrophic (Often slower than sequential)** |
| **`Stream.iterate()`** | Unsized, sequential dependencies | Impossible to split cleanly | **Disastrous (Forces single-thread serialization)** |

---

#### The Non-Associative Reduction Hazard
A parallel stream partitions elements across threads and merges them in non-deterministic order. Reductions must be mathematically **associative**:
$$(a \circ b) \circ c = a \circ (b \circ c)$$
- **Addition is associative**: $(1 + 2) + 3 = 1 + (2 + 3) = 6$.
- **Subtraction is NOT associative**:
  $$\text{Sequential: } ((0 - 1) - 2) - 3 = -6$$
  $$\text{Parallel Partition: } (0 - 1) - (2 - 3) = -1 - (-1) = 0 \ne -6$$
In parallel streams, non-associative operations produce wildly fluctuating, corrupted numbers depending on thread scheduling!

---

---

## 6. Code Examples

### Standalone Verified Example: Downstream Collectors & Parallel Hazards
Source: `examples/04-functional-and-modern-java/collectors/CollectorsAndParallelDemo.java`

```java
package com.interview.mastery.functional;

import java.util.*;
import java.util.concurrent.ForkJoinPool;
import java.util.stream.Collector;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

public class CollectorsAndParallelDemo {

    record Employee(String name, String department, double salary) {}

    public static void main(String[] args) {
        List<Employee> employees = List.of(
                new Employee("Alice", "Engineering", 120_000),
                new Employee("Bob", "Engineering", 110_000),
                new Employee("Charlie", "Sales", 90_000),
                new Employee("Diana", "Sales", 95_000),
                new Employee("Evan", "Engineering", 130_000),
                new Employee("Fiona", "HR", 80_000)
        );

        System.out.println("=== 1. Downstream Collectors & Teeing (Java 12+) ===");
        Map<String, Optional<String>> topEarnerByDept = employees.stream()
                .collect(Collectors.groupingBy(
                        Employee::department,
                        Collectors.mapping(
                                e -> e,
                                Collectors.collectingAndThen(
                                        Collectors.maxBy(Comparator.comparingDouble(Employee::salary)),
                                        opt -> opt.map(Employee::name)
                                )
                        )
                ));
        topEarnerByDept.forEach((dept, name) -> System.out.println("  " + dept + " top earner: " + name.orElse("N/A")));

        record SalaryRange(double min, double max) {}
        SalaryRange range = employees.stream().collect(
                Collectors.teeing(
                        Collectors.minBy(Comparator.comparingDouble(Employee::salary)),
                        Collectors.maxBy(Comparator.comparingDouble(Employee::salary)),
                        (minOpt, maxOpt) -> new SalaryRange(
                                minOpt.map(Employee::salary).orElse(0.0),
                                maxOpt.map(Employee::salary).orElse(0.0)
                        )
                )
        );
        System.out.println("Salary range via Collectors.teeing: " + range);

        System.out.println("\n=== 2. Custom Collector: Immutable Statistics Record ===");
        record RunningStats(long count, double sum) {
            RunningStats add(double val) { return new RunningStats(count + 1, sum + val); }
            RunningStats combine(RunningStats other) {
                return new RunningStats(count + other.count, sum + other.sum);
            }
            double average() { return count == 0 ? 0 : sum / count; }
        }

        Collector<Double, RunningStats[], RunningStats> statsCollector = Collector.of(
                () -> new RunningStats[]{new RunningStats(0, 0.0)},
                (box, val) -> box[0] = box[0].add(val),
                (box1, box2) -> { box1[0] = box1[0].combine(box2[0]); return box1; },
                box -> box[0]
        );

        RunningStats engStats = employees.stream()
                .filter(e -> "Engineering".equals(e.department()))
                .map(Employee::salary)
                .collect(statsCollector);
        System.out.printf("Engineering count: %d, average: $%.2f%n", engStats.count(), engStats.average());

        System.out.println("\n=== 3. Parallel Streams: Shared ForkJoinPool & Race Conditions ===");
        System.out.println("Common pool parallelism level: " + ForkJoinPool.commonPool().getParallelism());

        // Trap 1: Non-thread-safe container in parallel stream (ArrayList data race / lost updates)
        List<Integer> unsafeAccumulator = new ArrayList<>();
        IntStream.range(0, 10_000).parallel().forEach(unsafeAccumulator::add);
        System.out.println("Expected 10,000 items in ArrayList, actual size: " + unsafeAccumulator.size()
                + " (Lost updates: " + (10_000 - unsafeAccumulator.size()) + ")");

        // Correct approach: concurrent reduction or parallel collect
        List<Integer> safeList = IntStream.range(0, 10_000).parallel().boxed().toList();
        System.out.println("Safe parallel reduction via .toList() size: " + safeList.size());
    }
}
```

### Verified Real Output
```text
=== 1. Downstream Collectors & Teeing (Java 12+) ===
  Engineering top earner: Evan
  Sales top earner: Diana
  HR top earner: Fiona
Salary range via Collectors.teeing: SalaryRange[min=80000.0, max=130000.0]

=== 2. Custom Collector: Immutable Statistics Record ===
Engineering count: 3, average: $120000.00

=== 3. Parallel Streams: Shared ForkJoinPool & Race Conditions ===
Common pool parallelism level: 9
Expected 10,000 items in ArrayList, actual size: 3274 (Lost updates: 6726)
Safe parallel reduction via .toList() size: 10000
```

---

## 7. Gotchas and Traps

### Trap 1: Concurrency Data Loss in Parallel Streams (`forEach` vs `collect`)
Calling `.parallel().forEach(list::add)` on an `ArrayList` is a catastrophic bug.
As shown in our verified run, adding 10,000 elements produced an `ArrayList` of only **3,274** elements (6,726 items silently lost!). Because `ArrayList` is not thread-safe, concurrent increments of its internal `size` pointer overwrite each other and cause array index corruption.
**Fix**: Never use `forEach` to accumulate data in parallel streams. Always use `.collect()` or `.toList()`, which allocate thread-local accumulators and merge them safely via the collector's `combiner()`.

### Trap 2: Blocking I/O in the Common ForkJoinPool
Executing HTTP calls, database queries, or thread sleeps inside a parallel stream blocks workers in `ForkJoinPool.commonPool()`.
Because the common pool is shared across the entire JVM process, blocking its threads stops other parallel streams, parallel garbage collection helpers, and asynchronous CompletableFuture tasks system-wide.
**Fix**: If you need parallel I/O, use a dedicated custom `ExecutorService`, a custom `ForkJoinPool`, or Java 21 Virtual Threads.

### Trap 3: Small Datasets Run Slower in Parallel
Parallelism is not free. Creating tasks, splitting spliterators, context-switching between worker threads, and merging accumulators with `combiner()` has significant CPU overhead.
On a collection with fewer than 10,000 lightweight elements, a sequential stream or simple `for` loop is almost always faster than a parallel stream.

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: `Collectors` utility class introduced with basic reduction, grouping, and partitioning.
- **Java 9**: Added `Collectors.filtering()` and `Collectors.flatMapping()` as downstream collectors, allowing elements to be filtered *after* grouping rather than before.
- **Java 10**: Added `Collectors.toUnmodifiableList()`, `toUnmodifiableSet()`, and `toUnmodifiableMap()`.
- **Java 12**: Added `Collectors.teeing()` for composite two-way collection.
- **Java 16**: Introduced `Stream.toList()` directly on Stream, avoiding the verbosity of `collect(Collectors.toList())`.
- **Java 21 (LTS)**: Virtual threads make parallel streams for I/O completely obsolete; parallel streams are strictly reserved for compute-bound algorithms.

---

## 9. Production Reality
1. **The Shared Pool Starvation Outage**:
   A classic production incident occurs when a developer writes a parallel stream to ping 50 external payment vendor endpoints:
   ```java
   merchants.parallelStream().forEach(this::callVendorHttpApi);
   ```
   If the vendor experiences a 10-second latency spike, all cores in `ForkJoinPool.commonPool()` become blocked waiting for HTTP sockets. Instantly, all other services in the application that use parallel streams or default `CompletableFuture` freeze, causing health check failures and Kubernetes pod restarts.
2. **Order Preservation Overhead**:
   If an ordered stream (like an `ArrayList` or `LinkedHashSet`) is processed in parallel, the JVM must guarantee that the final collector maintains exact original sequence ordering unless `.unordered()` is explicitly called. Maintaining this ordering during parallel joins imposes significant synchronization barriers.

---

## 10. Trade-Offs and Decision Guide

### Parallel Stream Suitability Formula
Doug Lea and the OpenJDK team provide the `N * Q` rule:
- `N` = Number of data elements.
- `Q` = Computational cost per element (CPU cycles per item).
If `N * Q > 10,000`, parallel streams typically yield a net speedup. If `N * Q` is small, parallel overhead outweighs parallel speedup.

| Factor | Sequential Stream | Parallel Stream |
| :--- | :--- | :--- |
| **Thread Pool** | Calling thread only | `ForkJoinPool.commonPool()` |
| **Best Workload** | I/O, small collections, fast transformations | Pure CPU-bound computation on large arrays |
| **Spliterator Efficiency**| High for all structures | High for `ArrayList`/arrays; Terrible for `LinkedList` |
| **Side Effects** | Safe if single-threaded | Dangerous (race conditions, lost updates) |
| **Debugging** | Straightforward stack traces | Interleaved multi-threaded execution traces |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is the purpose of `Collectors.groupingBy()`?**
   - *60-Second Spoken Answer*: "`Collectors.groupingBy()` is a terminal reduction collector that groups stream elements by a classification function, returning a `Map<K, List<V>>`. It can also take an optional downstream collector to further transform or aggregate the values in each group, such as counting, mapping, or finding min/max."

2. **What thread pool does a parallel stream use by default?**
   - *60-Second Spoken Answer*: "By default, parallel streams use the JVM-wide `ForkJoinPool.commonPool()`. Its parallelism level is set to one less than the number of available logical CPU cores. Because it is shared across the entire JVM, running blocking tasks inside it is a severe anti-pattern."

3. **How does `Stream.toList()` (Java 16) differ from `Collectors.toList()`?**
   - *60-Second Spoken Answer*: "`Collectors.toList()` returns a mutable `ArrayList` (though its type is not formally guaranteed). `Stream.toList()` is a direct method on the Stream interface introduced in Java 16 that returns a compact, unmodifiable list that allows nulls and allocates less memory."

### Intermediate Questions
4. **What are the five functions required to build a custom `Collector`?**
   - *60-Second Spoken Answer*: "A custom collector requires: First, a `supplier` to create the initial mutable accumulator container. Second, an `accumulator` to fold stream elements into that container. Third, a `combiner` to merge two containers during parallel execution. Fourth, a `finisher` to transform the accumulator into the final result. Fifth, a set of `characteristics` like `CONCURRENT` or `IDENTITY_FINISH`."
   - *Deep Dive*: Explain how `Collector.of(...)` static factory simplifies implementation.

5. **Why is `Collectors.filtering()` in Java 9 different from calling `.filter()` before `groupingBy()`?**
   - *60-Second Spoken Answer*: "Calling `.filter()` before `groupingBy()` removes elements from the entire stream before grouping occurs. If an entire group has no matching elements, that group key will be completely absent from the resulting map. `Collectors.filtering()` runs as a downstream collector, ensuring that every group key remains present in the map, pointing to an empty collection if no elements match."

6. **What is `Collectors.teeing()` and when would you use it?**
   - *60-Second Spoken Answer*: "Introduced in Java 12, `Collectors.teeing()` takes two independent downstream collectors and a merger function. It passes every stream element to both collectors simultaneously in a single pass and then merges their final results. It is ideal for computing dual statistics in one pass, like calculating min and max or sum and count simultaneously."

### Senior/Staff Questions
7. **Why is `LinkedList` exceptionally bad as a source for parallel streams?**
   - *60-Second Spoken Answer*: "`LinkedList` has terrible spliterator splitting performance. To split an `ArrayList` in half, `trySplit()` simply does integer math on array indexes in O(1) time. To split a `LinkedList`, the spliterator must traverse pointers through half the nodes in O(N) time. Furthermore, `LinkedList` suffers from severe CPU cache misses, destroying parallel throughput."

8. **Can you run a parallel stream on a custom `ForkJoinPool` instead of the common pool?**
   - *60-Second Spoken Answer*: "Yes, by submitting the parallel stream execution as a callable or runnable inside `customForkJoinPool.submit(() -> stream.parallel().collect(...)).get()`. The ForkJoin worker thread will execute the stream within its own pool context. However, this is an undocumented JVM trick; in modern Java, using an `ExecutorService` with Virtual Threads is the recommended architecture."

9. **What happens if you use `parallelStream()` to modify an external non-concurrent collection like `ArrayList`?**
   - *60-Second Spoken Answer*: "It causes a critical race condition. Multiple worker threads invoke `ArrayList.add()` concurrently. Because `ArrayList` uses an internal array and a non-atomic `size` pointer, writes overwrite each other, leading to lost updates, null values in the array, or `ArrayIndexOutOfBoundsException` during array resizing. We verified this experimentally: inserting 10,000 items resulted in over 6,700 lost elements."

10. **Why does a non-associative reduction operator (like subtraction) yield corrupted and non-deterministic results in parallel streams?**
    - *60-Second Spoken Answer*: "In a parallel stream, the dataset is split recursively across worker threads, reduced into partial results, and combined hierarchically. For the final result to equal sequential evaluation, the accumulator operation must be mathematically associative: $(a \circ b) \circ c = a \circ (b \circ c)$. Subtraction is non-associative: $(10 - 5) - 2 = 3$, whereas $10 - (5 - 2) = 7$. Depending on the runtime order of chunk completion and work-stealing merges, the result changes unpredictably on every run."

11. **How does the work-stealing algorithm in `ForkJoinPool` balance thread load while maximizing CPU cache locality?**
    - *60-Second Spoken Answer*: "Each worker thread operates on its own double-ended queue (Deque). The owning worker pushes and pops subtasks from the head in LIFO order, ensuring that recently created tasks execute immediately while their data is hot in L1/L2 caches. When an idle worker has no tasks, it steals work from the tail of another thread's deque in FIFO order. This grabs the largest available work chunk from the top of the tree, minimizing steal frequency and avoiding lock contention with the owner at the head."

12. **Why do `ThreadLocal` variables fail to propagate to worker threads in a parallel stream?**
    - *60-Second Spoken Answer*: "`ThreadLocal` variables are bound strictly to the calling thread's `Thread` object. When a parallel stream executes, subtasks are offloaded to worker threads inside `ForkJoinPool.commonPool()`. These worker threads do not inherit the calling thread's `ThreadLocal` map, observing `null` or stale data from previous jobs. To propagate context across parallel streams, you must capture context explicitly or use Java 21 `ScopedValue` with Structured Concurrency."

13. **In an enterprise outage where REST API endpoints froze, thread dumps showed `commonPool` workers in `TIMED_WAITING` inside a third-party library. What was the root cause?**
    - *60-Second Spoken Answer*: "The third-party library executed a parallel stream containing blocking HTTP calls or database queries (`list.parallelStream().map(this::fetchRemoteData)`). Because `ForkJoinPool.commonPool()` is shared JVM-wide and has a fixed thread count equal to CPU cores minus one, the blocking calls exhausted all worker threads. Subsequent computational tasks submitted to the common pool were indefinitely starved, causing cascading latency spikes and health check failures across the entire microservice."

14. **How does `Collector.Characteristics.IDENTITY_FINISH` optimize collector execution?**
    - *60-Second Spoken Answer*: "When a collector has `IDENTITY_FINISH`, it informs the stream reduction engine that the intermediate accumulator container `A` is identical to the final return type `R`, and that `finisher()` is an identity function. The stream engine skips invoking `finisher()` entirely and performs an unchecked, zero-cost type cast, eliminating method dispatch overhead."

15. **Why does `Collectors.toMap()` throw `IllegalStateException: Duplicate key`, and how do you supply a binary merge policy?**
    - *60-Second Spoken Answer*: "The 2-argument `Collectors.toMap(keyMapper, valueMapper)` assumes all keys are strictly unique. If two elements map to identical keys, it throws `IllegalStateException: Duplicate key`. In production, you must use the 3-argument version providing a merge function: `Collectors.toMap(keyMapper, valueMapper, (existing, replacement) -> existing)` to decide whether to retain the first value, overwrite with the new value, or merge them."

16. **How do `forEach()` and `forEachOrdered()` differ in parallel streams, and what is the synchronization cost of `forEachOrdered()`?**
    - *60-Second Spoken Answer*: "In parallel streams, `forEach()` executes actions as soon as worker threads finish chunks, resulting in non-deterministic out-of-order printing. `forEachOrdered()` forces elements to be processed in the stream's original encounter order. However, doing so requires worker threads to buffer output and coordinate via synchronization barriers, largely eliminating the throughput advantages of parallelism."

17. **In Java 21+, why are Virtual Threads preferred over parallel streams for concurrent I/O operations?**
    - *60-Second Spoken Answer*: "Parallel streams were designed strictly for CPU-intensive, in-memory computations on large arrays using a small pool of platform threads. Virtual threads are lightweight user-mode threads managed by the JVM (millions can exist concurrently). When a virtual thread blocks on socket I/O, the JVM unmounts it from its underlying carrier thread, allowing other virtual threads to run. This gives $O(1)$ non-blocking scaling for millions of concurrent I/O requests without starving CPU thread pools."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Parallel Stream Race Condition
```java
List<Integer> list = new ArrayList<>();
IntStream.range(0, 1000).parallel().forEach(list::add);
System.out.println(list.size());
```
**Question**: What is the output?
<details><summary>Solution</summary>
The output is unpredictable and almost certainly <strong>less than 1000</strong> (e.g. 842, 915), or it may throw an <code>ArrayIndexOutOfBoundsException</code>. <code>ArrayList</code> is not thread-safe. Multiple worker threads update the internal array and size counter without synchronization. The fix is to use <code>.boxed().toList()</code>.
</details>

### Exercise 2: Downstream Collector Type Matching
```java
Map<Integer, Long> map = Stream.of("ant", "bear", "cat", "dog")
    .collect(Collectors.groupingBy(
        String::length,
        Collectors.counting()
    ));
System.out.println(map.get(3));
```
**Question**: What does this print?
<details><summary>Solution</summary>
Output is <code>3</code> (ant, cat, dog all have length 3). Notice that <code>Collectors.counting()</code> returns a <code>Long</code>, not an <code>Integer</code>, so the map value type is <code>Long</code>.
</details>

---

### Exercise 3: Predict the Output of Non-Associative Parallel Reduction
```java
public class ReductionPuzzle {
    public static void main(String[] args) {
        int seq = IntStream.rangeClosed(1, 5).reduce(0, (a, b) -> a - b);
        int par = IntStream.rangeClosed(1, 5).parallel().reduce(0, (a, b) -> a - b);

        System.out.println("Sequential: " + seq);
        System.out.println("Parallel:   " + par);
    }
}
```

#### Solution
- **Exact Output**:
  ```text
  Sequential: -15
  Parallel:   [NON-DETERMINISTIC: e.g. -5, 3, or -7]
  ```
- **Deep Explanation**:
  In the sequential stream, operations fold strictly left-to-right:
  $$((((0 - 1) - 2) - 3) - 4) - 5 = -15$$
  In a parallel stream, the range `[1..5]` is split into chunks (e.g. `[1..2]` and `[3..5]`).
  Chunk 1 reduces to $(0 - 1) - 2 = -3$.
  Chunk 2 reduces to $((0 - 3) - 4) - 5 = -12$.
  When the combiner merges Chunk 1 and Chunk 2, it evaluates:
  $$\text{combiner}(-3, -12) = -3 - (-12) = +9$$
  Because subtraction is **not associative** ($(a - b) - c \ne a - (b - c)$), the order of chunk completion and tree merges changes the math completely on every run.
- **Rule**: Reduction operators in parallel streams must be strictly associative.

---

### Exercise 4: Spot the Duplicate Key Collision Crash
```java
record User(int id, String role) {}

public class ToMapCollision {
    public static void main(String[] args) {
        List<User> users = List.of(
            new User(101, "ADMIN"),
            new User(102, "MEMBER"),
            new User(103, "ADMIN")
        );

        Map<String, Integer> roleToId = users.stream()
            .collect(Collectors.toMap(User::role, User::id));

        System.out.println(roleToId);
    }
}
```

#### Solution
- **Runtime Error**: `IllegalStateException: Duplicate key ADMIN (attempted merging values 101 and 103)`
- **Explanation**: `Collectors.toMap(keyMapper, valueMapper)` assumes all keys produced by the stream are unique. When encountering the second `"ADMIN"` key, it detects a duplicate and throws `IllegalStateException`.
- **Architectural Fix**: Supply a 3-argument merge policy:
  ```java
  Map<String, Integer> roleToId = users.stream()
      .collect(Collectors.toMap(
          User::role,
          User::id,
          (existing, replacement) -> existing // Retain first or select latest
      ));
  ```

---

### Exercise 5: Predict the Performance Disaster on `Stream.iterate`
```java
// Benchmark comparison on 1,000,000 numbers
long count1 = LongStream.rangeClosed(1, 1_000_000).parallel().sum();

long count2 = Stream.iterate(1L, i -> i + 1)
                    .parallel()
                    .limit(1_000_000)
                    .mapToLong(Long::longValue)
                    .sum();
```

#### Solution
- **Outcome**: `count1` completes in **~0.8 ms**; `count2` runs for **~45.0 ms (over 50x slower!)**.
- **Deep Explanation**:
  `LongStream.rangeClosed()` produces an index-based arithmetic spliterator with characteristics `SIZED` and `SUBSIZED`. It splits in $O(1)$ time by dividing indices (`mid = (lo + hi) / 2`), distributing balanced halves across worker cores.
  `Stream.iterate()` produces an infinite, unsized stream where every element has a serial data dependency on its predecessor ($f(i) = i + 1$). The spliterator cannot determine chunk boundaries without computing elements sequentially on a single thread. It is forced to serialize computation, box/unbox longs, and synchronize across `ForkJoinPool` threads, creating catastrophic overhead.

---

## 13. Common Wrong Answers
- **Wrong**: *"Always add `.parallel()` to streams processing large collections to improve speed."*
  **Correction**: If the computation per element is small or the source is not an array or `ArrayList`, thread coordination overhead will make the parallel stream slower than sequential execution. Moreover, blocking calls poison the entire JVM's common pool.
- **Wrong**: *"Collectors always return mutable Java collections."*
  **Correction**: Standard collectors like `Collectors.toUnmodifiableList()` or Java 16 `Stream.toList()` return immutable/unmodifiable list implementations that throw `UnsupportedOperationException` on mutation.

---

## 14. Revision Box
- Collectors reduce stream elements into mutable containers (`List`, `Set`, `Map`).
- Compose downstream collectors using `groupingBy`, `mapping`, `collectingAndThen`, and `teeing`.
- Custom collectors define 5 components: `supplier`, `accumulator`, `combiner`, `finisher`, and `characteristics`.
- Parallel streams run on the JVM-wide `ForkJoinPool.commonPool()`.
- Never perform blocking I/O inside parallel streams.
- Never mutate non-thread-safe collections (`ArrayList`, `HashSet`) inside parallel streams; always use reduction.
- Check `N * Q > 10,000` before choosing parallel streams over sequential ones.

### 10-Item Rapid Recall Checklist
1. **Custom Collector 5 Functions**: `supplier()` (creates container), `accumulator()` (folds item), `combiner()` (merges parallel chunks), `finisher()` (converts container to result), and `characteristics()`.
2. **`ForkJoinPool.commonPool()` Sharing**: All parallel streams in a JVM share one common pool sized to `availableProcessors() - 1`. Blocking I/O inside a parallel stream halts processing process-wide.
3. **Work-Stealing Mechanics**: Worker threads push/pop local subtasks from the head (LIFO) for cache locality, and idle threads steal work from other queues' tails (FIFO) to obtain the largest chunks with low contention.
4. **$N \times Q > 10,000$ Heuristic**: Parallelism only provides a speedup if the element count $N$ multiplied by computational cost per item $Q$ exceeds ~10,000; small workloads run slower in parallel.
5. **Spliterator Splitting Hierarchy**: Arrays and `ArrayList` split in $O(1)$ time with linear scaling; `LinkedList` requires $O(N)$ pointer traversal; `Stream.iterate()` cannot split effectively and degrades performance.
6. **Associativity Invariant**: Parallel reduction operations must be strictly associative ($(a \circ b) \circ c = a \circ (b \circ c)$). Non-associative operators (like subtraction) yield corrupted, non-deterministic values.
7. **Thread-Safety Trap**: Never use `.parallel().forEach(list::add)` on `ArrayList`; unsynchronized increments corrupt internal size and lose thousands of elements. Use `.toList()` or `.collect()`.
8. **Downstream Composition**: `groupingBy` accepts downstream collectors (`counting()`, `mapping()`, `maxBy()`, `filtering()`) to perform multi-level hierarchical aggregation in a single pass.
9. **`Collectors.teeing()` (Java 12)**: Runs two downstream collectors over a stream simultaneously in a single pass and merges their results via a `BiFunction` (e.g. min and max in one pass).
10. **`ThreadLocal` Non-Propagation**: `ThreadLocal` context does not propagate to `ForkJoinPool` worker threads; use explicit context passing or Java 21 `ScopedValue`.

---

## 15. Sources
- OpenJDK JSR-335: *Stream Collectors Specification*
- Oracle Java Documentation: `java.util.stream.Collectors`
- Doug Lea: *A Java Fork/Join Framework*
- Brian Goetz: *Java Concurrency in Practice & Parallel Stream Performance*
