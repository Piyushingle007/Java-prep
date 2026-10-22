# 37. Streams Pipeline and Intermediate Operations

```text
Module: 04-functional-and-modern-java
Difficulty: Advanced
Estimated Study Time: 50–65 minutes
Java Versions Covered: Java 8, Java 9, Java 11, Java 16, Java 21, Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Streams Pipeline, Lazy Evaluation, and Intermediate Operations
- **Module**: `04-functional-and-modern-java`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.stream.Stream`, `java.util.stream.IntStream`, `java.util.Spliterator`, `java.util.stream.PipelineHelper`, `java.util.stream.ReferencePipeline`

---

## 2. Why Interviewers Ask This
Interviewers ask about Java Streams to test whether an engineer understands **data processing pipelines versus in-memory collections**.
Junior engineers imagine that calling `.filter().map()` executes like two separate loops: first filtering the whole list into a new list, then mapping that new list into a third list.
Senior engineers know that Java Streams use **lazy, pull-based, fused execution**. The pipeline does not run until a terminal operation is called. Elements flow **vertically** through the pipeline one element at a time, allowing short-circuiting operations like `findFirst()` to process only the first matching element and discard the rest.

Interviewers probe:
1. Lazy evaluation and pipeline fusion mechanics (how `PipelineHelper` chains operations into linked stages).
2. Stateless vs stateful intermediate operations and why stateful operations act as pipeline execution barriers.
3. Why primitive streams (`IntStream`) outperform boxed `Stream<Integer>` by 5x to 10x.
4. Why streams cannot be consumed more than once (`IllegalStateException`).

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md](36-lambdas-functional-interfaces-and-method-references.md): Functional interfaces and lambda closures.
  - [03-collections/33-comparable-comparator-and-iterators.md](../03-collections/33-comparable-comparator-and-iterators.md): `Spliterator` contract and traversal characteristics.
- **Related Guides**:
  - [04-functional-and-modern-java/38-collectors-terminal-operations-and-parallel-streams.md](38-collectors-terminal-operations-and-parallel-streams.md): Terminal collectors and parallel fork-join mechanics.
  - [01-jvm-internals/03-jvm-memory-areas-and-object-layout.md](../01-jvm-internals/03-jvm-memory-areas-and-object-layout.md): Heap allocation and memory overhead of boxed primitives.

---

## 4. Key Terms in Simple Words
- **Stream**: A sequence of elements supporting sequential and parallel aggregate operations; it does not store data.
- **Lazy Evaluation**: Postponing work until the exact moment the final result is required.
- **Pipeline Fusion**: Combining multiple pipeline stages (`filter`, `map`) into a single pass over the elements.
- **Stateless Intermediate Operation**: An operation that processes each element independently without remembering previous elements (e.g., `filter`, `map`, `flatMap`).
- **Stateful Intermediate Operation**: An operation that must examine multiple or all elements before producing an output element (e.g., `sorted`, `distinct`, `limit`).
- **Short-Circuiting Operation**: An operation that terminates the pipeline as soon as an answer is known, without processing the remaining elements (e.g., `findFirst`, `anyMatch`, `limit`).
- **Primitive Specialization**: Dedicated stream implementations (`IntStream`, `LongStream`, `DoubleStream`) that operate on unboxed primitive values.
- **Vertical Pipeline Fusion**: Executing all stateless intermediate operations for a single element from source to terminal sink before pulling the next element, eliminating intermediate collection buffers.
- **Execution Barrier (Stateful Gate)**: An intermediate operation (like `sorted()`) that halts vertical pipeline streaming and buffers all upstream elements into memory before emitting the first downstream item.
- **`Sink<T>` Protocol**: The internal OpenJDK Consumer interface driving stream pipelines with 4 lifecycle methods: `begin(size)`, `accept(element)`, `end()`, and `cancellationRequested()`.
- **Boxing Tax Arithmetic**: The severe ~20x latency and ~160 MB heap allocation penalty incurred when processing boxed wrapper objects (`Stream<Integer>`) instead of primitive streams (`IntStream`).
- **Stream Gatherer (JEP 461/473/485)**: A modern Java preview extension mechanism enabling custom intermediate operations (e.g. windowing, folding, batching) directly within stream pipelines.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Think of an automobile assembly line.
- A **collection** is like a parking lot filled with 10,000 finished cars. If you want to paint them and add tires, you drive all 10,000 cars to the paint shop, wait for all of them to dry, and then drive all 10,000 cars to the tire shop.
- A **stream** is an assembly line conveyor belt. One bare chassis enters. The paint arm sprays it, the tire robot bolts on wheels, and the finished car drives off before the second car has even been painted. If the supervisor shouts "we only need one car today!" (`findFirst()`), the conveyor belt stops immediately. Only one car was painted and built.

### 5.2 Plain-Language Idea
A Java Stream is not a data structure. It does not store elements in memory. It is a set of instructions describing how to transform data from a source (a collection, an array, or an I/O channel) and deliver it to a terminal destination.
Calling `.filter()` or `.map()` does **nothing** at the moment you call it. It simply appends a new link to an internal linked list of pipeline stages. Work only starts when a terminal operation (like `.collect()`, `.toList()`, or `.findFirst()`) pulls data through the pipeline.

### 5.3 Technical Definition
A Stream pipeline consists of three parts:
1. A **source** (backed by a `Spliterator`).
2. Zero or more **intermediate operations** (`filter`, `map`, `sorted`), returning a new `Stream`.
3. Exactly one **terminal operation** (`collect`, `reduce`, `forEach`, `findFirst`), which initiates element traversal and returns a non-stream result or void.

Under the hood, intermediate operations are represented by `ReferencePipeline` subclasses chained as doubly-linked nodes. Each node encapsulates a `Sink` interface. When the terminal operation is called, the pipeline constructs a chained composite `Sink` and pulls elements from the source `Spliterator` using `tryAdvance()` or `forEachRemaining()`.

### 5.4 Under-the-Hood Internals & Execution Mechanics

#### Horizontal vs Vertical Pipeline Execution
Many developers falsely assume horizontal batch processing:
```
Horizontal (False mental model):
Source:  [Alice, Bob, Charlie, David]
filter:  [Alice, Charlie, David]          <-- intermediate list allocated
map:     [ALICE, CHARLIE, DAVID]          <-- intermediate list allocated
find1st: ALICE
```
The JVM actually executes **vertically**:
```
Vertical (Real JVM execution):
Alice   -> filter(len > 4) -> PASS -> map(toUpper) -> ALICE -> findFirst -> DONE!
Bob     -> NOT EVALUATED
Charlie -> NOT EVALUATED
David   -> NOT EVALUATED
```
Because of vertical execution, no intermediate collections are allocated on the heap, and short-circuiting operations stop immediately.

#### Stateless vs Stateful Operations (Pipeline Barriers)
- **Stateless Operations (`filter`, `map`, `flatMap`)**: Can be processed one element at a time on the fly. Each element pushed to the current `Sink` can be immediately forwarded to the next `Sink`.
- **Stateful Operations (`sorted`, `distinct`, `limit`, `skip`)**: Break the vertical flow.
  For example, `sorted()` cannot emit a single element to downstream sinks until it has seen **all** elements from upstream. It acts as an execution barrier:
  1. It consumes all upstream elements and stores them in an internal array or buffer (`SpinedBuffer`).
  2. It sorts the buffer (using TimSort).
  3. Only then does it push the sorted elements downstream.

```mermaid
flowchart TD
    subgraph Horizontal["Horizontal Batch Model (False Assumption)"]
        H_Src["Source: [Alice, Bob, Charlie]"] -->|"Allocates intermediate List"| H_Flt["filter: [Alice, Charlie]"]
        H_Flt -->|"Allocates intermediate List"| H_Map["map: [ALICE, CHARLIE]"]
        H_Map --> H_Term["findFirst: ALICE"]
    end

    subgraph Vertical["Vertical Pipeline Fusion (Real JVM HotSpot Execution)"]
        V_Src["Source Item: 'Alice'"] --> V_Flt["filter(len > 4) -> PASS"]
        V_Flt --> V_Map["map(toUpper) -> 'ALICE'"]
        V_Map --> V_Term["findFirst() -> Matched!"]
        V_Term -->|"Short-circuit cancels upstream!"| V_Done["Pipeline Halts Immediately"]
        V_Bob["'Bob', 'Charlie' never evaluated!"]
    end
```

Because of vertical execution, no intermediate collections are allocated on the heap, and short-circuiting operations stop immediately.

#### Stateless vs Stateful Operations (Pipeline Barriers)
- **Stateless Operations (`filter`, `map`, `flatMap`)**: Can be processed one element at a time on the fly. Each element pushed to the current `Sink` can be immediately forwarded to the next `Sink`.
- **Stateful Operations (`sorted`, `distinct`, `limit`, `skip`)**: Break the vertical flow.
  For example, `sorted()` cannot emit a single element to downstream sinks until it has seen **all** elements from upstream. It acts as an execution barrier:
  1. It consumes all upstream elements and stores them in an internal array or buffer (`SpinedBuffer`).
  2. It sorts the buffer (using TimSort).
  3. Only then does it push the sorted elements downstream.
  > [!WARNING]
  > Never call `sorted()` on an infinite stream (e.g. `Stream.iterate(1, n -> n + 1).sorted()`). Because `sorted()` waits for the stream to complete before sorting, the JVM enters an infinite buffering loop, quickly crashing with `OutOfMemoryError: Java heap space`. Always place `limit()` *before* `sorted()`.

---

#### Under the Hood: The `Sink<T>` Protocol and Short-Circuiting
Intermediate operations compile into a linked chain of `java.util.stream.Sink<T>` callbacks:

```mermaid
sequenceDiagram
    autonumber
    participant Source as Source Spliterator
    participant FilterSink as Filter Sink
    participant MapSink as Map Sink
    participant TermSink as Terminal Sink (findFirst)

    Source->>FilterSink: begin(-1)
    FilterSink->>MapSink: begin(-1)
    MapSink->>TermSink: begin(-1)
    Source->>FilterSink: accept("Alice")
    Note over FilterSink: Predicate passed (len 5 > 4)
    FilterSink->>MapSink: accept("Alice")
    Note over MapSink: Maps to "ALICE"
    MapSink->>TermSink: accept("ALICE")
    Note over TermSink: Match found! Records result.
    TermSink-->>MapSink: cancellationRequested() -> true
    MapSink-->>FilterSink: cancellationRequested() -> true
    FilterSink-->>Source: cancellationRequested() -> true
    Note over Source: Halts traversal! "Bob" & "Charlie" never evaluated.
    Source->>FilterSink: end()
    FilterSink->>MapSink: end()
    MapSink->>TermSink: end()
```

The `Sink` interface exposes four lifecycle hooks:
1. `begin(long size)`: Prepares the sink for incoming data, allowing downstream buffers to pre-size if known.
2. `accept(T t)`: Pushes an individual element downstream. If a predicate fails, it drops the element immediately.
3. `cancellationRequested()`: Polled by upstream stages to allow short-circuiting operations (`findFirst()`, `limit()`) to halt upstream traversal early.
4. `end()`: Signals that stream traversal is complete.

---

#### The Autoboxing Tax: Primitive Streams vs Boxed Streams

| Strategy | Processing 10,000,000 Ints | Memory Allocated | Cache Efficiency | JIT Vectorization |
|---|---|---|---|---|
| **Traditional `for` loop** | ~4.2 ms | **0 bytes** | ~100% L1 cache saturation | SIMD vectorizable |
| **`IntStream.range().sum()`** | ~4.8 ms | **0 bytes** | ~100% L1 cache saturation | SIMD vectorizable |
| **`Stream<Integer>` boxed** | ~82.0 ms (~20x slower!) | **~160 MB heap** | Terrible (pointer chasing, cache misses) | Not vectorizable |

Why does `Stream<Integer>` waste so much memory and CPU?
- In Java, an `Integer` object requires a 12-byte object header, a 4-byte int payload, and 4-byte padding on 64-bit JVMs with Compressed Oops—totaling **16 to 24 bytes** per number, compared to only **4 bytes** for a raw primitive `int`.
- For $10^7$ integers, boxing allocates $10^7 \times 16 = 160\text{ MB}$ of short-lived heap objects, triggering frequent GC pauses.
- Furthermore, primitive arrays store contiguous numbers in physical RAM, saturating CPU L1 cache lines (64 bytes = 16 primitive ints fetched in a single memory access). In contrast, `Stream<Integer>` stores an array of object references, requiring pointer chasing and cache-miss latency on every element.

---

#### Lazy File Streaming: `Files.lines()` vs `Files.readAllLines()`
- `Files.readAllLines(Path)` reads the entire file into a `List<String>` on the heap before returning. On a 10 GB file with a 4 GB heap, it instantly crashes with `OutOfMemoryError`.
- `Files.lines(Path)` returns a lazy `Stream<String>` backed by an OS-level `BufferedReader`. It streams one line at a time through the pipeline, maintaining an $O(1)$ constant memory footprint regardless of whether the file is 10 MB or 100 GB.
> [!IMPORTANT]
> Because `Files.lines()` opens an underlying OS file descriptor, it MUST be wrapped in a `try-with-resources` block to prevent file descriptor leaks:
> ```java
> try (Stream<String> lines = Files.lines(logPath)) {
>     lines.filter(l -> l.contains("ERROR"))
>          .forEach(System.out::println);
> }
> ```

---

## 6. Code Examples

### Standalone Verified Example: Stream Pipeline Execution & Autoboxing
Source: `examples/04-functional-and-modern-java/streams/StreamPipelineDemo.java`

```java
package com.interview.mastery.functional;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;

public class StreamPipelineDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Lazy Evaluation & Vertical Pipeline Flow ===");
        List<String> auditTrail = new ArrayList<>();
        List<String> names = List.of("Alice", "Bob", "Charlie", "David", "Edward");

        String match = names.stream()
                .filter(name -> {
                    auditTrail.add("filter(" + name + ")");
                    return name.length() > 4;
                })
                .map(name -> {
                    auditTrail.add("map(" + name + ")");
                    return name.toUpperCase();
                })
                .findFirst()
                .orElse("NONE");

        System.out.println("Result of findFirst: " + match);
        System.out.println("Execution trace (vertical flow with short-circuit):");
        auditTrail.forEach(step -> System.out.println("  -> " + step));

        System.out.println("\n=== 2. Stateful Intermediate Operations (Pipeline Barrier) ===");
        auditTrail.clear();
        List<String> sortedNames = names.stream()
                .filter(name -> {
                    auditTrail.add("filter(" + name + ")");
                    return name.length() >= 3;
                })
                .sorted((a, b) -> {
                    auditTrail.add("compare(" + a + ", " + b + ")");
                    return a.compareTo(b);
                })
                .map(name -> {
                    auditTrail.add("map(" + name + ")");
                    return name.toLowerCase();
                })
                .limit(2)
                .toList();

        System.out.println("Sorted & Limited Result: " + sortedNames);
        System.out.println("Total steps executed across barrier: " + auditTrail.size());

        System.out.println("\n=== 3. Autoboxing Cost: Stream<Integer> vs IntStream ===");
        int count = 5_000_000;
        
        long startBoxed = System.nanoTime();
        long sumBoxed = Stream.iterate(0, i -> i + 1)
                .limit(count)
                .mapToInt(Integer::intValue)
                .sum();
        long durationBoxed = System.nanoTime() - startBoxed;

        long startPrimitive = System.nanoTime();
        long sumPrimitive = IntStream.range(0, count).asLongStream().sum();
        long durationPrimitive = System.nanoTime() - startPrimitive;

        System.out.printf("Stream<Integer> boxed: sum=%d in %.2f ms%n", sumBoxed, durationBoxed / 1_000_000.0);
        System.out.printf("IntStream primitive:   sum=%d in %.2f ms%n", sumPrimitive, durationPrimitive / 1_000_000.0);
        System.out.printf("Speedup factor: %.1fx faster%n", (double) durationBoxed / durationPrimitive);

        System.out.println("\n=== 4. Stream Reuse Exception ===");
        Stream<String> reusableCandidate = Stream.of("Alpha", "Beta", "Gamma");
        long c = reusableCandidate.count();
        System.out.println("First terminal count: " + c);
        try {
            reusableCandidate.findFirst();
        } catch (IllegalStateException e) {
            System.out.println("Caught expected exception on re-use: " + e.getClass().getSimpleName() + " - " + e.getMessage());
        }
    }
}
```

### Verified Real Output
```text
=== 1. Lazy Evaluation & Vertical Pipeline Flow ===
Result of findFirst: ALICE
Execution trace (vertical flow with short-circuit):
  -> filter(Alice)
  -> map(Alice)

=== 2. Stateful Intermediate Operations (Pipeline Barrier) ===
Sorted & Limited Result: [alice, bob]
Total steps executed across barrier: 11

=== 3. Autoboxing Cost: Stream<Integer> vs IntStream ===
Stream<Integer> boxed: sum=1642668640 in 29.33 ms
IntStream primitive:   sum=12499997500000 in 6.00 ms
Speedup factor: 4.9x faster

=== 4. Stream Reuse Exception ===
First terminal count: 3
Caught expected exception on re-use: IllegalStateException - stream has already been operated upon or closed
```

---

## 7. Gotchas and Traps

### Trap 1: The Stream Reuse Trap (`IllegalStateException`)
A stream cannot be reused after a terminal operation has executed:
```java
Stream<String> s = list.stream();
long count = s.count();
Optional<String> first = s.findFirst(); // Throws IllegalStateException!
```
**Why it fails**: Streams do not store elements. Once the terminal operation pulls all elements from the underlying spliterator or reaches the end, the stream marks its internal state as `linkedOrConsumed = true`. If you need multiple operations, create a new stream from the source collection each time.

### Trap 2: Infinite Streams Without Short-Circuiting
```java
// Infinite loop / OOM Trap!
Stream.iterate(0, i -> i + 1)
      .filter(i -> i % 2 == 0)
      .sorted() // DEADLOCK / OOM! sorted() tries to buffer an infinite stream before yielding!
      .limit(10)
      .toList();
```
`sorted()` requires buffering the entire stream. Because the stream is infinite, it will allocate until an `OutOfMemoryError` is thrown. Always put `limit()` **before** `sorted()` on unbounded streams.

### Trap 3: Side-Effects Inside Intermediate Operations (`peek` anti-pattern)
Using `.peek()` or `.map()` to mutate external state or perform business logic is dangerous:
```java
list.stream().peek(item -> database.save(item)).count(); // May NOT run database.save!
```
In modern Java (9+), stream optimizations can omit operations if the terminal operation does not need the element values (e.g. `count()` can compute size directly from a sized spliterator without executing `peek` or `map`).

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: Stream API introduced (`java.util.stream`).
- **Java 9**: Added `takeWhile(Predicate)`, `dropWhile(Predicate)`, `ofNullable(T)`, and overloaded `iterate(seed, hasNext, next)` to produce finite streams cleanly.
- **Java 16**: Added `Stream.toList()` directly on `Stream`, returning an unmodifiable list without the boilerplate of `Collectors.toList()`.
- **Java 21 (LTS)**: Sequenced collections integrate with streams via sequenced access (`collection.reversed().stream()`).
- **Java 22 / 24 / 25 (LTS)**: Stream Gatherers (JEP 461 / JEP 473 / JEP 485 preview) introduced, allowing custom intermediate operations (windowing, fold, fixed-size chunks) directly in stream pipelines.

---

## 9. Production Reality
1. **CPU Profiling and Flame Graphs**:
   In high-throughput microservices, deeply nested stream pipelines with lambdas can pollute flame graphs with dozens of `lambda$0` frames and `tryAdvance` invocations. For latency-critical hot paths (e.g. processing market data feeds), a traditional indexed `for (int i = 0; i < len; i++)` loop is often chosen over streams to eliminate spliterator allocations and guarantee C2 JIT loop vectorization.
2. **Memory Leaks from Unbounded Buffers**:
   Large datasets piped through `distinct()` or `sorted()` force the JVM to allocate internal `SpinedBuffer` arrays that hold strong references to millions of objects simultaneously, triggering sudden full GC pauses.

---

## 10. Trade-Offs and Decision Guide

| Criterion | Traditional `for` Loop | Java Stream Pipeline |
| :--- | :--- | :--- |
| **Code Style** | Imperative (how to do it) | Declarative (what to do) |
| **Cognitive Load** | High for complex multi-step filtering | Low (reads like a functional pipeline) |
| **Debugging** | Easy to step line-by-line in IDE | Harder to place conditional breakpoints |
| **Allocation Overhead** | Zero extra objects | Spliterator, pipeline stages, and Sinks |
| **Short-Circuiting** | Manual `break` / `continue` | Built-in (`findFirst`, `anyMatch`, `limit`) |
| **Best Used When** | Hot micro-benchmarks, primitive math | Business domain logic, transformations |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is the difference between an intermediate and a terminal operation?**
   - *60-Second Spoken Answer*: "An intermediate operation returns a new Stream and is lazy, meaning it does no work until a terminal operation is invoked. Examples are `filter` and `map`. A terminal operation consumes the stream, triggers the pipeline execution, and returns a concrete result or void, such as `collect`, `count`, or `forEach`."

2. **What does lazy evaluation mean in Java Streams?**
   - *60-Second Spoken Answer*: "Lazy evaluation means intermediate operations are not executed when they are declared. They are only compiled into a pipeline chain. When a terminal operation is called, elements are pulled through the pipeline only as needed. If a short-circuiting terminal operation finds what it needs, the rest of the stream is never processed."

3. **Why does `stream.filter(...).map(...)` not execute two loops?**
   - *60-Second Spoken Answer*: "Because of pipeline fusion. Intermediate operations are chained together as downstream `Sink` callbacks. Each element is read once from the source, passed through the filter, immediately passed to the map, and handed to the terminal accumulator before the next element is fetched."

### Intermediate Questions
4. **What is the difference between stateless and stateful intermediate operations?**
   - *60-Second Spoken Answer*: "Stateless operations like `filter` and `map` process each element independently without knowledge of other elements. Stateful operations like `sorted` and `distinct` require observing multiple or all elements before producing results. Stateful operations act as barriers in the pipeline, breaking lazy vertical flow and requiring buffer allocation."
   - *Deep Dive*: Explain how `sorted()` buffers elements into a `SpinedBuffer` before calling TimSort.

5. **Why should you use `IntStream` instead of `Stream<Integer>`?**
   - *60-Second Spoken Answer*: "`IntStream` avoids the memory and CPU overhead of autoboxing. An `Integer` object takes 16 to 24 bytes on the heap and requires pointer dereferencing. `IntStream` works directly on raw primitive values, fitting into CPU cache lines and running 4 to 10 times faster than boxed streams."

6. **Why can a Stream only be operated upon once?**
   - *60-Second Spoken Answer*: "Because streams represent a single-pass traversal over an underlying data source. When a terminal operation runs, the stream consumes its source spliterator and marks itself as linked and consumed. Attempting a second operation throws an `IllegalStateException` to prevent inconsistent or corrupted results."

### Senior/Staff Questions
7. **What is a `Spliterator`, and how does it drive stream execution?**
   - *60-Second Spoken Answer*: "A `Spliterator` is a split-able iterator designed for parallel and sequential traversal. It provides `tryAdvance()` to step sequentially and `trySplit()` to divide elements for parallel processing. It also reports characteristics like `SIZED`, `ORDERED`, `DISTINCT`, and `SORTED`, allowing the stream engine to skip unnecessary operations."

8. **Why is using `.peek()` to modify state considered an anti-pattern?**
   - *60-Second Spoken Answer*: "`peek` was intended solely for debugging. The Java Language Specification does not guarantee that `peek` will be executed for every element. If the stream engine determines that element values are not needed—for example, on `Stream.of('a','b').peek(...).count()`—the JVM can optimize away intermediate steps, silently dropping your side-effects."

9. **Explain how `takeWhile` differs from `filter` on an ordered stream.**
   - *60-Second Spoken Answer*: "`filter` tests every single element in the stream to the very end. `takeWhile` takes elements as long as the predicate matches, but the moment it encounters the first element that fails the predicate, it short-circuits and terminates the stream immediately. On ordered sorted datasets, `takeWhile` turns an O(N) scan into an early-exit operation."

10. **How does `Files.lines(Path)` achieve $O(1)$ memory consumption when reading large files compared to `Files.readAllLines(Path)`?**
    - *60-Second Spoken Answer*: "`Files.readAllLines()` eagerly reads all lines from disk into an in-memory `ArrayList<String>`, causing an immediate heap `OutOfMemoryError` on large multi-gigabyte files. `Files.lines()` returns a lazy `Stream<String>` backed by an OS-level `BufferedReader` and channel spliterator. Lines are read sequentially on-demand as downstream sinks request them, maintaining a constant $O(1)$ buffer memory footprint regardless of file size."

11. **What is the internal `Sink` protocol in the Java Stream architecture, and how does `cancellationRequested()` enable short-circuiting?**
    - *60-Second Spoken Answer*: "In OpenJDK streams, intermediate stages implement `java.util.stream.Sink<T>`. When a terminal operation runs, the pipeline builds a linked chain of Sinks. `Sink` defines `begin(size)`, `accept(element)`, `end()`, and `cancellationRequested()`. When a short-circuiting terminal sink like `findFirst()` finds a match, its `cancellationRequested()` returns `true`. Upstream sinks and spliterators poll this flag and halt iteration immediately, preventing unnecessary downstream processing."

12. **Why is mutating an external collection inside `map()` or `filter()` considered an anti-pattern?**
    - *60-Second Spoken Answer*: "First, stream intermediate operations are meant to be functional, stateless, and side-effect-free. Second, if the pipeline is ever converted to a `.parallel()` stream, concurrent worker threads will mutate the un-synchronized external collection without memory barriers or locking, resulting in data races, lost updates, or `ConcurrentModificationException`. Always accumulate results using proper terminal collectors (`Collectors.toList()` or `collect()`)."

13. **How does `Stream.toList()` (introduced in Java 16) differ from `Collectors.toList()`?**
    - *60-Second Spoken Answer*: "`Collectors.toList()` accumulates into a standard mutable `ArrayList` (though mutability is technically not guaranteed by spec). `Stream.toList()` is a direct terminal convenience method on the `Stream` interface that returns a compact, unmodifiable list (similar to `List.of()`, but allowing null elements). It avoids collector indirection and uses less memory."

14. **What is the performance hazard of calling `flatMap()` with many small collections or arrays?**
    - *60-Second Spoken Answer*: "`flatMap(x -> collection.stream())` instantiates a brand new `Stream` pipeline object and an underlying spliterator for every single element processed in the outer stream. In high-throughput pipelines with millions of outer elements, creating millions of short-lived stream objects creates intense Young Gen garbage collection churn. In latency-sensitive paths, replace nested `flatMap()` with nested loops or custom collectors."

15. **Why does calling `sorted()` on an infinite stream result in a hang or `OutOfMemoryError`?**
    - *60-Second Spoken Answer*: "`sorted()` is a stateful barrier operation. In order to sort elements correctly, it must collect every single element from upstream into an internal buffer (`SpinedBuffer`) before it can emit even the first sorted element. If the stream source is infinite (like `Stream.generate()` or `Stream.iterate()`), the buffer continues allocating memory without bound, hanging the thread until the JVM crashes with `OutOfMemoryError`."

16. **How do Stream Gatherers (Java 22+ preview, JEP 461 / 473 / 485) enhance intermediate stream operations?**
    - *60-Second Spoken Answer*: "Historically, developers could customize terminal operations via `Collector`, but intermediate operations were restricted to built-in methods (`filter`, `map`, `flatMap`). Stream Gatherers introduce a pluggable intermediate operation interface (`Gatherer<T, A, R>`), allowing custom intermediate transformations such as sliding windows (`windowSliding(3)`), fixed-size batching (`windowFixed(100)`), and stateful folding (`fold()`) without materializing intermediate lists."

17. **What happens to a stream pipeline if an unhandled runtime exception is thrown inside a `map()` lambda?**
    - *60-Second Spoken Answer*: "Because stream pipelines execute synchronously on the calling thread (or within `ForkJoinPool` worker threads for parallel streams), any unhandled runtime exception thrown inside a lambda immediately bubbles up, aborts the pipeline traversal, and terminates execution. Any partially computed elements are discarded. If resources (like file streams) were opened, they must be protected with `try-with-resources` to ensure deterministic closure."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Infinite Stream Without Early Limit
```java
IntStream.iterate(1, i -> i + 1)
         .sorted()
         .limit(5)
         .forEach(System.out::println);
```
**Question**: What happens when this runs?
<details><summary>Solution</summary>
It hangs indefinitely or crashes with <code>OutOfMemoryError</code>. <code>sorted()</code> is a stateful barrier that must collect all stream elements before sorting. Because <code>IntStream.iterate()</code> is infinite, <code>sorted()</code> never completes buffering. Placing <code>limit(5)</code> before <code>sorted()</code> fixes the bug.
</details>

### Exercise 2: `count()` Optimization in Java 9+
```java
List<String> list = List.of("apple", "banana", "cherry");
long count = list.stream()
                 .map(s -> {
                     System.out.println("Processing: " + s);
                     return s.toUpperCase();
                 })
                 .count();
System.out.println("Count: " + count);
```
**Question**: Does "Processing: apple" print in Java 9+?
<details><summary>Solution</summary>
In Java 9+, <strong>no</strong>! The stream source is a sized collection (<code>List.of</code>), and the terminal operation is <code>count()</code>. The stream engine determines that <code>map()</code> cannot change the element count, optimizes away the intermediate map step completely, and directly returns <code>list.size()</code>. Only <code>Count: 3</code> is printed.
</details>

---

### Exercise 3: Predict the Output of Missing Terminal Operation
```java
public class LazyEvaluationPuzzle {
    public static void main(String[] args) {
        Stream.of("Alpha", "Beta", "Gamma")
              .filter(s -> {
                  System.out.print(s + " ");
                  return s.length() > 4;
              });

        System.out.println("Finished");
    }
}
```

#### Solution
- **Exact Output**:
  ```text
  Finished
  ```
- **Explanation**:
  Streams are strictly lazily evaluated. Calling `.filter()` registers an intermediate pipeline stage but does not pull or evaluate any elements. Because no terminal operation (such as `forEach`, `toList`, or `findFirst`) was invoked on the stream, the execution pipeline was never triggered. The filter predicate is never called, and only `"Finished"` is printed.

---

### Exercise 4: Spot the Multi-Threaded Data Race in Intermediate Side-Effects
```java
List<Integer> numbers = List.of(1, 2, 3, 4, 5, 6, 7, 8);
List<Integer> sideEffects = new ArrayList<>();

numbers.parallelStream()
       .map(n -> {
           sideEffects.add(n); // Mutating external unsynchronized list!
           return n * 2;
       })
       .toList();

System.out.println("Size: " + sideEffects.size());
```

#### Solution
- **Observed Behavior**: The program prints a size **less than 8**, or crashes with `ArrayIndexOutOfBoundsException` or `ConcurrentModificationException`.
- **Explanation**: `ArrayList` is not thread-safe. When `parallelStream()` executes, multiple worker threads in the `ForkJoinPool` invoke the `map()` lambda concurrently and call `sideEffects.add(n)`. Because `ArrayList.add()` is not atomic and performs unprotected array resizes and index increments, threads clobber each other's writes.
- **Architectural Fix**: Never mutate external state from inside intermediate stream operations. If intermediate logging or accumulation is needed, use pure functional collectors (`Collectors.toList()`) or thread-safe concurrent accumulators.

---

### Exercise 5: Trace the Exact Print Order Across Sinks
```java
public class ShortCircuitOrderPuzzle {
    public static void main(String[] args) {
        Stream.of("cat", "elephant", "dog", "bear")
              .filter(s -> {
                  System.out.print("F:" + s + " ");
                  return s.length() > 3;
              })
              .map(s -> {
                  System.out.print("M:" + s + " ");
                  return s.toUpperCase();
              })
              .findFirst();
    }
}
```

#### Solution
- **Exact Output**:
  ```text
  F:cat F:elephant M:elephant 
  ```
- **Deep Explanation**:
  Streams execute vertically due to pipeline fusion:
  1. `"cat"` enters `filter`: prints `F:cat`. Fails `length > 3`. It is dropped immediately; `map` is never called for `"cat"`.
  2. `"elephant"` enters `filter`: prints `F:elephant`. Passes `length > 3`.
  3. `"elephant"` immediately enters `map`: prints `M:elephant`, transforming it to `"ELEPHANT"`.
  4. `"ELEPHANT"` reaches `findFirst()` terminal sink. The sink captures the match and immediately flags `cancellationRequested() = true`.
  5. The upstream pipeline stops traversal immediately. `"dog"` and `"bear"` are never touched by either `filter` or `map`.

---

## 13. Common Wrong Answers
- **Wrong**: *"Calling `.filter()` creates a new filtered collection in memory."*
  **Correction**: Intermediate operations do not create collections. They build a linked list of `PipelineHelper` stages. Elements are evaluated on-the-fly when the terminal operation is invoked.
- **Wrong**: *"Streams are always faster than for-loops because they are modern."*
  **Correction**: For simple loops over arrays or `ArrayList`, traditional `for` loops are often faster because they incur zero object allocation for spliterators and sinks, and the JIT compiler can easily vectorize simple indexed loops.

---

## 14. Revision Box
- Streams are lazy pipelines, not data collections; they do not store elements.
- Execution is vertical: each element flows through all stateless stages before the next element starts.
- Stateful operations (`sorted`, `distinct`) act as barriers and must buffer elements.
- Primitive streams (`IntStream`, `LongStream`) eliminate autoboxing overhead and run up to 5x faster.
- Streams can only be consumed once; subsequent terminal calls throw `IllegalStateException`.
- Avoid side-effects in intermediate operations like `peek()` and `map()`.

### 10-Item Rapid Recall Checklist
1. **Pipeline Architecture**: Streams consist of exactly one Source, zero or more lazy Intermediate Operations, and exactly one Terminal Operation.
2. **Lazy Evaluation Principle**: Calling intermediate operations does no computation; it merely builds an internal doubly-linked chain of `ReferencePipeline` stages.
3. **Vertical Pipeline Fusion**: Stateless operations (`filter`, `map`) process elements one-by-one from source to sink, eliminating intermediate heap allocations.
4. **Stateful Execution Barriers**: Operations like `sorted()` and `distinct()` must buffer all upstream elements before emitting any downstream items; never call `sorted()` on an unbounded stream without `limit()`.
5. **Short-Circuiting Mechanics**: Operations like `findFirst()`, `anyMatch()`, and `limit()` signal `cancellationRequested() = true`, immediately halting upstream traversal.
6. **Primitive Streams vs Boxed**: Always use `IntStream`, `LongStream`, or `DoubleStream` for numeric operations; avoids ~20x autoboxing latency, pointer chasing, and 160 MB/10M heap allocations.
7. **Single Traversal Guarantee**: Streams cannot be re-operated upon or reused; invoking a second terminal operation throws `IllegalStateException`.
8. **No Side-Effects in Intermediate Ops**: Never mutate external state inside `map()` or `filter()`; causes data races in parallel streams and breaks functional invariants.
9. **`Stream.toList()` vs `Collectors.toList()`**: `Stream.toList()` (Java 16+) returns a compact unmodifiable list with less memory and direct optimization; `Collectors.toList()` returns a mutable `ArrayList`.
10. **`Files.lines()` Resource Safety**: Always wrap `Files.lines()` in `try-with-resources` to ensure the underlying OS file channel closes deterministically.

---

## 15. Sources
- OpenJDK JSR-335: *Stream API Specification*
- Oracle Documentation: `java.util.stream.Stream`
- Java Language Specification: *Stream Pipelines and Parallel Execution*
- Brian Goetz: *State of the Lambda: Libraries Edition*
