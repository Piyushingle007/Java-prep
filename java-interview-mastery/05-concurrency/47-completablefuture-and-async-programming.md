# 47. CompletableFuture and Asynchronous Programming

```text
Module: 05-concurrency
Difficulty: Advanced
Estimated Study Time: 55–70 minutes
Java Versions Covered: Java 8, Java 9, Java 12, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: `CompletableFuture`, Reactive Chains, Async Composition, Exception Channels, and Timeout Policies
- **Module**: `05-concurrency`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.util.concurrent.CompletableFuture`, `java.util.concurrent.CompletionStage`, `java.util.concurrent.ForkJoinPool`

---

## 2. Why Interviewers Ask This
Interviewers ask about `CompletableFuture` to test whether an engineer can architect **non-blocking asynchronous microservices and fan-out/fan-in distributed pipelines**.
Junior developers use `future.get()` immediately after submitting a task, which destroys all asynchronous benefits by turning the pipeline into a blocking call. Even worse, they omit the `executor` parameter, unknowingly running blocking database and HTTP queries on the shared `ForkJoinPool.commonPool()`, paralyzing the entire JVM.
Senior engineers treat `CompletableFuture` as a **monadic execution graph**. They compose dependent pipelines with `thenCompose`, run parallel fan-outs with `thenCombine` and `allOf`, isolate thread pools to prevent cascading thread starvation, handle exceptions gracefully using `exceptionally` and `handle`, and enforce SLA boundaries using Java 9+ timeouts (`completeOnTimeout`).

Interviewers probe:
1. The exact difference between `thenApply`, `thenCompose`, and `thenCombine`.
2. Synchronous callback execution vs `...Async` variant thread dispatching.
3. Why default `CompletableFuture` stages without an explicit `Executor` crash production systems.
4. Exception propagation mechanics (`CompletionException` wrapping, `exceptionally` vs `handle`).
5. Java 9+ timeout policies (`orTimeout` and `completeOnTimeout`).

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md](../04-functional-and-modern-java/36-lambdas-functional-interfaces-and-method-references.md): Functional composition with `Function`, `Consumer`, `BiFunction`.
  - [05-concurrency/46-executors-and-thread-pools.md](46-executors-and-thread-pools.md): Custom thread pool isolation.
- **Related Guides**:
  - [05-concurrency/50-fork-join-and-work-stealing.md](50-fork-join-and-work-stealing.md): ForkJoinPool common pool hazards.
  - [05-concurrency/51-virtual-threads-structured-concurrency-and-scoped-values.md](51-virtual-threads-structured-concurrency-and-scoped-values.md): Loom Structured Concurrency vs CompletableFuture.

---

## 4. Key Terms in Simple Words
- **Future**: A handle representing the future result of an asynchronous computation.
- **CompletableFuture**: An advanced, non-blocking Future that can be manually completed, chained, and composed.
- **CompletionStage**: The formal interface representing a stage of a promise pipeline that performs an action upon completion of another stage.
- **thenApply**: Transforms the result of the current stage synchronously using a mapping function (`T -> U`).
- **thenCompose**: Flattens a nested future pipeline (`T -> CompletableFuture<U>`), equivalent to functional `flatMap`.
- **thenCombine**: Runs two independent futures concurrently and combines their results when both finish (`BiFunction<T, U, V>`).
- **commonPool**: The default shared JVM thread pool used when no executor is passed to an async method.
- **Treiber Stack of Completions**: The internal lock-free linked stack (`volatile Completion stack`) of dependent callbacks attached to a `CompletableFuture`, evaluated when `postComplete()` runs.
- **UniCompletion / BiCompletion**: The internal classes representing 1-dependency (e.g. `thenApply`) and 2-dependency (e.g. `thenCombine`) completion records pushed onto the Treiber stack.
- **StructuredTaskScope**: The Java 21+ Project Loom construct providing structured lifecycle management for concurrent subtasks, contrasting with unstructured `CompletableFuture` DAGs.
- **exceptionallyCompose**: The Java 12+ method that enables non-blocking asynchronous recovery by chaining an alternative fallback `CompletionStage` upon exception.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine ordering a meal at a fast-casual restaurant:
- **Blocking Future (`future.get()`)**: You order a burger, and the cashier stands frozen staring at you. You cannot sit down, check your phone, or order a drink until the burger is placed in your hands.
- **CompletableFuture**: The cashier hands you an electronic buzzer (`CompletableFuture`) and you walk to a table.
- **`thenApply`**: When the buzzer rings, you take the burger and sprinkle pepper on it (simple transformation).
- **`thenCompose`**: You take the burger to a separate smoothie counter, where the smoothie chef gives you a *second buzzer* for your drink. When that second buzzer rings, your complete order is done (monadic chain).
- **`thenCombine`**: You order the burger and your friend orders sushi at the same time. You both wait independently and sit down together to eat when both buzzers ring.

### 5.2 Plain-Language Idea
In classical Java 5 `Future<V>`, the only way to retrieve the result was calling `future.get()`, which blocks the calling thread until the computation is done.
Java 8 introduced `CompletableFuture`. It allows writing **declarative, non-blocking pipelines**:
```java
CompletableFuture.supplyAsync(() -> fetchOrder(id), customPool)
    .thenApply(this::calculateTax)
    .thenAccept(this::sendReceipt);
```
No thread is blocked waiting for the order to arrive. When the order completes in the background, the JVM automatically triggers the subsequent transformation stages.

### 5.3 Technical Definition
`CompletableFuture<T>` implements both `Future<T>` and `CompletionStage<T>`.
Internally, each `CompletableFuture` maintains:
1. `result`: A volatile `Object` representing either the returned value or an `AltResult` packaging an exception.
2. `stack`: A Treiber stack of `Completion` nodes representing registered downstream callback stages.

```mermaid
classDiagram
    class CompletableFuture {
        volatile Object result
        volatile Completion stack
        +complete(T) boolean
        +completeExceptionally(Throwable) boolean
        +thenApply(Function) CompletableFuture
        +thenCompose(Function) CompletableFuture
        +thenCombine(CompletionStage, BiFunction) CompletableFuture
    }
    class Completion {
        <<abstract>>
        volatile Completion next
        +tryFire(int) CompletableFuture
    }
    class UniApply {
        Executor executor
        CompletableFuture dep
        CompletableFuture src
        Function fn
    }
    class BiCombine {
        Executor executor
        CompletableFuture dep
        CompletableFuture src
        CompletableFuture snd
        BiFunction fn
    }

    CompletableFuture --> Completion : stack (Treiber head)
    Completion <|-- UniApply
    Completion <|-- BiCombine
    Completion --> Completion : next
```

When a stage completes:
1. It updates `result` via atomic CAS from `null` to the result representation.
2. It calls `postComplete()`, which pops dependent callback records from the Treiber stack one by one.
3. For synchronous stages (`thenApply`), it runs the callback immediately on the thread that completed the previous stage.
4. For asynchronous stages (`thenApplyAsync`), it submits a new task to the specified `Executor` (or `ForkJoinPool.commonPool()` if omitted).

### 5.4 Under-the-Hood Internals

#### Pipeline Execution Lifecycle Sequence
How threads interact across asynchronous pipeline stages:

```mermaid
sequenceDiagram
    autonumber
    actor Caller
    participant Stage1 as CF1 (supplyAsync)
    participant Pool as Custom Executor
    participant Stage2 as CF2 (thenApply)
    participant Stage3 as CF3 (thenAcceptAsync)

    Caller->>Pool: supplyAsync(fetchData, Pool)
    Pool-->>Stage1: Instantiates CF1 & enqueues task
    Caller->>Stage1: thenApply(parseJson)
    Note over Stage1,Stage2: CF1 still running: pushes UniApply onto CF1 stack
    Caller->>Stage2: thenAcceptAsync(saveDB, Pool)
    Note over Stage2,Stage3: CF2 pending: pushes UniAccept onto CF2 stack

    Pool->>Stage1: Worker 1 completes fetchData
    Stage1->>Stage1: postComplete() pops UniApply
    Note over Pool,Stage2: Worker 1 executes parseJson synchronously!
    Stage2->>Stage2: postComplete() pops UniAcceptAsync
    Stage2->>Pool: Enqueues UniAcceptAsync to Pool
    Pool->>Stage3: Worker 2 executes saveDB
```

#### Synchronous vs Asynchronous Stage Execution (`...` vs `...Async`)
Look at the critical distinction between:
- `future.thenApply(fn)`: Executes `fn` **on the thread that completes the upstream future**! If the upstream future is already complete when `thenApply` is called, `fn` runs immediately on the *current caller thread*.
- `future.thenApplyAsync(fn, executor)`: Guarantees that `fn` will be scheduled as a brand new task submitted to the `executor`, decoupling execution completely from the upstream thread.

#### Combinators Reference Matrix

| Combinator Method | Input Parameters | Downstream Result | Execution Model |
| :--- | :--- | :--- | :--- |
| **`thenApply`** | `Function<T, U>` | `CompletableFuture<U>` | 1:1 Value transformation (Map) |
| **`thenAccept`** | `Consumer<T>` | `CompletableFuture<Void>` | Terminal consumption (no return) |
| **`thenRun`** | `Runnable` | `CompletableFuture<Void>` | Notification trigger (ignores input) |
| **`thenCompose`**| `Function<T, CompletionStage<U>>` | `CompletableFuture<U>` | Monadic flattening (FlatMap) |
| **`thenCombine`**| `CompletionStage<U>, BiFunction<T,U,V>` | `CompletableFuture<V>` | Parallel zip/join of two stages |
| **`applyToEither`**| `CompletionStage<T>, Function<T,U>` | `CompletableFuture<U>` | First-to-complete race mapper |
| **`allOf`** | `CompletableFuture<?>...` | `CompletableFuture<Void>` | Multi-stage barrier (all complete) |
| **`anyOf`** | `CompletableFuture<?>...` | `CompletableFuture<Object>`| Multi-stage race (first completes) |

#### Concurrency Paradigm Comparison Matrix

| Dimension | `CompletableFuture<T>` | Reactive Streams (RxJava / Reactor) | Virtual Threads (Java 21+) |
| :--- | :--- | :--- | :--- |
| **Model** | Push-based single-value DAG | Push/Pull multi-value streams | Imperative execution on virtual fibers |
| **Cardinality** | Exactly 1 value or 1 error | 0 to $\infty$ stream events | Exactly 1 return value per thread stack |
| **Backpressure** | **None** (unbounded buffering) | **Full** (`Flow.Subscriber.request(n)`) | **Natural** (kernel socket buffers / blocking) |
| **Stack Traces** | Broken across async callbacks | Complex (requires assembly hooks) | **Preserved standard thread stack traces** |
| **Best Used For**| Fan-out/fan-in RPC aggregation | Infinite streams, UI events, web sockets | High-throughput blocking I/O services |

#### The Common Pool Hazard
If you call `CompletableFuture.supplyAsync(() -> queryDatabase())` without passing a custom executor:
1. HotSpot runs the task on `ForkJoinPool.commonPool()`.
2. The common pool has only $N_{\text{cores}} - 1$ worker threads.
3. If database latency spikes, all worker threads block on network sockets.
4. Parallel streams, other asynchronous tasks, and internal JVM background tasks freeze system-wide!
**Architectural Rule**: Always provide an explicit, isolated `ExecutorService` for any I/O or long-running tasks.

---

## 6. Code Examples

### Standalone Verified Example: Composition, Exception Handling, and Timeouts
Source: `examples/05-concurrency/async/CompletableFutureDemo.java`

```java
package com.interview.mastery.concurrency;

import java.util.concurrent.*;

public class CompletableFutureDemo {

    public static void main(String[] args) throws ExecutionException, InterruptedException {
        ExecutorService ioPool = Executors.newFixedThreadPool(2, r -> new Thread(r, "AsyncIOPool"));

        System.out.println("=== 1. thenApply vs thenCompose vs thenCombine ===");
        CompletableFuture<String> userFuture = CompletableFuture.supplyAsync(() -> {
            System.out.println("Fetching user on: " + Thread.currentThread().getName());
            return "User-42";
        }, ioPool);

        CompletableFuture<String> upperUserFuture = userFuture.thenApply(String::toUpperCase);
        System.out.println("Result of thenApply: " + upperUserFuture.get());

        CompletableFuture<String> composedFuture = userFuture.thenCompose(user ->
                CompletableFuture.supplyAsync(() -> {
                    System.out.println("Fetching preferences for " + user + " on: " + Thread.currentThread().getName());
                    return "DarkMode=ON";
                }, ioPool)
        );
        System.out.println("Result of thenCompose: " + composedFuture.get());

        CompletableFuture<Double> priceFuture = CompletableFuture.supplyAsync(() -> 100.0, ioPool);
        CompletableFuture<Double> discountFuture = CompletableFuture.supplyAsync(() -> 0.15, ioPool);

        CompletableFuture<Double> finalPriceFuture = priceFuture.thenCombine(discountFuture, (price, discount) -> price * (1.0 - discount));
        System.out.println("Result of thenCombine (Final Price): $" + finalPriceFuture.get());

        System.out.println("\n=== 2. Exception Handling with exceptionally & handle ===");
        CompletableFuture<String> failingFuture = CompletableFuture.supplyAsync(() -> {
            if (true) throw new RuntimeException("Database Connection Timeout");
            return "Success";
        }, ioPool).exceptionally(ex -> {
            System.out.println("Recovered from error: " + ex.getMessage());
            return "Fallback-Default-Data";
        });
        System.out.println("Result after exceptionally fallback: " + failingFuture.get());

        System.out.println("\n=== 3. Java 9+ Timeout Handling (completeOnTimeout) ===");
        CompletableFuture<String> slowService = CompletableFuture.supplyAsync(() -> {
            try {
                Thread.sleep(500); // Exceeds timeout
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return "Slow Response";
        }, ioPool).completeOnTimeout("Fast-Cached-Fallback", 100, TimeUnit.MILLISECONDS);

        System.out.println("Result of completeOnTimeout: " + slowService.get());

        ioPool.shutdown();
    }
}
```

### Verified Real Output
```text
=== 1. thenApply vs thenCompose vs thenCombine ===
Fetching user on: AsyncIOPool
Result of thenApply: USER-42
Fetching preferences for User-42 on: AsyncIOPool
Result of thenCompose: DarkMode=ON
Result of thenCombine (Final Price): $85.0

=== 2. Exception Handling with exceptionally & handle ===
Recovered from error: java.lang.RuntimeException: Database Connection Timeout
Result after exceptionally fallback: Fallback-Default-Data

=== 3. Java 9+ Timeout Handling (completeOnTimeout) ===
Result of completeOnTimeout: Fast-Cached-Fallback
```

---

## 7. Gotchas and Traps

### Trap 1: Nested Futures (`CompletableFuture<CompletableFuture<T>>`)
If you use `thenApply` with a function that returns a `CompletableFuture`:
```java
// BUG: Produces a nested future!
CompletableFuture<CompletableFuture<String>> nested = 
    userFuture.thenApply(user -> fetchPreferencesAsync(user));
```
You are forced to call `.get().get()` to unpack the value.
**Fix**: Use `thenCompose`, which automatically unwraps and flattens the nested future.

### Trap 2: `CompletionException` Unwrapping
When an exception occurs in an asynchronous stage, the JVM wraps the original exception in a `CompletionException` (or `ExecutionException` if using `.get()`).
If code checks `if (e instanceof TimeoutException)`, the check fails because `e` is actually a `CompletionException` whose `.getCause()` is the `TimeoutException`! Always unwrap causes when inspecting exceptions.

### Trap 3: `allOf` Does Not Return Combined Results
`CompletableFuture.allOf(f1, f2, f3)` returns a `CompletableFuture<Void>`. It does not aggregate the results into a list!
To retrieve all results cleanly without blocking, use:
```java
List<CompletableFuture<String>> futures = ...;
CompletableFuture<Void> all = CompletableFuture.allOf(futures.toArray(new CompletableFuture[0]));
CompletableFuture<List<String>> combined = all.thenApply(v ->
    futures.stream().map(CompletableFuture::join).toList()
);
```
Calling `join()` inside `thenApply` is non-blocking because `allOf` guarantees all futures are already complete!

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: `CompletableFuture` introduced (JSR-166).
- **Java 9**: Major enhancements:
  - Added SLA timeouts: `orTimeout(time, unit)` and `completeOnTimeout(val, time, unit)`.
  - Added `defaultExecutor()` and `newIncompleteFuture()`.
  - Added `completedStage(val)` and `failedStage(throwable)`.
  - Added `copy()` to prevent unauthorized completion by external callers.
- **Java 12**: Added `exceptionallyCompose()` allowing async recovery fallback stages.
- **Java 21 (LTS)**: Seamless integration with Virtual Threads (`supplyAsync(..., Executors.newVirtualThreadPerTaskExecutor())`).
- **Java 25 (LTS)**: Loom Structured Concurrency provides structured alternatives (`StructuredTaskScope`) to complex `CompletableFuture` trees.

---

## 9. Production Reality
1. **Thread Pool Exhaustion and Deadlocks**:
   If an asynchronous stage submits another asynchronous task to the **same bounded thread pool** and blocks on `.join()`, the pool can deadlock itself. If all 10 worker threads are executing Stage 1 and waiting for Stage 2 to execute on the same pool, no threads are free to run Stage 2! Never block on `.join()` inside tasks running on bounded pools.
2. **Context Propagation in Microservices**:
   Distributed tracing IDs (MDC, Zipkin, OpenTelemetry) stored in `ThreadLocal` do **not** automatically transfer across `CompletableFuture` asynchronous stage boundaries. If you switch threads with `thenApplyAsync`, logging loses the correlation ID unless wrapped in custom context-propagating executor decorators.

---

## 10. Trade-Offs and Decision Guide

| Criterion | `thenApply` | `thenCompose` | `thenCombine` |
| :--- | :--- | :--- | :--- |
| **Input Function** | `Function<T, U>` | `Function<T, CompletableFuture<U>>` | `BiFunction<T, U, V>` |
| **Functional Equivalent**| `map` | `flatMap` | `zip` |
| **Concurrency** | Sequential after current stage | Sequential chain of async futures | Two futures execute in parallel |
| **Return Type** | `CompletableFuture<U>` | `CompletableFuture<U>` | `CompletableFuture<V>` |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is `CompletableFuture` in Java?**
   - *60-Second Spoken Answer*: "`CompletableFuture` is an implementation of `Future` and `CompletionStage` introduced in Java 8. It allows writing non-blocking, event-driven asynchronous code by chaining transformation, combination, and error-handling callbacks that execute automatically when tasks finish, without calling blocking `get()` methods."

2. **What is the difference between `thenApply` and `thenApplyAsync`?**
   - *60-Second Spoken Answer*: "`thenApply` executes the mapping function synchronously, either on the thread that completes the previous stage or on the caller thread if already complete. `thenApplyAsync` guarantees that the callback will be submitted as an independent task to a specified executor, executing on a separate background thread."

3. **What is the difference between `join()` and `get()`?**
   - *60-Second Spoken Answer*: "Both block until the future completes. However, `get()` throws checked exceptions (`InterruptedException` and `ExecutionException`), forcing verbose try-catch boilerplate. `join()` throws unchecked `CompletionException`, making it suitable for functional stream pipelines."

### Intermediate Questions
4. **When should you use `thenCompose` instead of `thenApply`?**
   - *60-Second Spoken Answer*: "Use `thenApply` when your transformation returns a plain value `U`, yielding a `CompletableFuture<U>`. Use `thenCompose` when your transformation returns another `CompletableFuture<U>`—such as an asynchronous network call. `thenCompose` flattens the result so you avoid an awkward nested `CompletableFuture<CompletableFuture<U>>`, exactly like `flatMap` in Streams."
   - *Deep Dive*: Explain how `thenCompose` links dependent asynchronous promises.

5. **Why should you never use `CompletableFuture` without an explicit Executor in production?**
   - *60-Second Spoken Answer*: "Because methods without an executor parameter default to `ForkJoinPool.commonPool()`. The common pool is shared process-wide across all parallel streams and async tasks. If an async task performs blocking I/O, it starves common pool worker threads, causing latency spikes and freezes across completely unrelated components in the JVM."

6. **How do `exceptionally` and `handle` differ for error recovery?**
   - *60-Second Spoken Answer*: "`exceptionally` executes only if the pipeline throws an exception, returning a fallback value of the same type. `handle` executes unconditionally, receiving both the result and the throwable as arguments. It can inspect whether an exception occurred, transform the result or the error, and return a completely different type."

### Senior/Staff Questions
7. **How do Java 9 timeout methods (`orTimeout` and `completeOnTimeout`) work under the hood?**
   - *60-Second Spoken Answer*: "They register a scheduled task with an internal system-wide daemon scheduler thread. If the future completes before the duration, the scheduled task is canceled. If the duration expires first, the scheduler thread triggers: `orTimeout` completes the future exceptionally with a `TimeoutException`, while `completeOnTimeout` sets a default fallback value without throwing."

8. **How would you aggregate results from 10 parallel API calls using `CompletableFuture.allOf()`?**
   - *60-Second Spoken Answer*: "Create a list of 10 `CompletableFuture` instances using `supplyAsync` on an isolated thread pool. Pass them to `CompletableFuture.allOf(futures.toArray(...))`. Chain a `thenApply` to the `allOf` future: inside `thenApply`, stream the original futures and call `.map(CompletableFuture::join).toList()`. Because `allOf` guarantees all 10 are complete, `join()` returns immediately without blocking."

9. **How does Loom Structured Concurrency compare with `CompletableFuture` in Java 21+?**
   - *60-Second Spoken Answer*: "`CompletableFuture` represents unstructured concurrency: tasks are detached, can outlive their caller, and propagate cancellation incompletely. In Java 21+, `StructuredTaskScope` binds sub-tasks to a lexical code block: if one task fails, remaining sibling tasks are automatically canceled, preventing thread leaks and preserving clear stack traces."

10. **What does `cf.cancel(true)` actually do, and why does it NOT interrupt the running worker thread?**
    - *60-Second Spoken Answer*: "Calling `cf.cancel(true)` marks the specific `CompletableFuture` instance as exceptionally completed with a `CancellationException` and prevents any unexecuted downstream dependent stages from firing. However, unlike `FutureTask`, `CompletableFuture` holds no reference to the underlying `Thread` executing the task. Consequently, passing `true` does *not* send a `Thread.interrupt()` signal. The worker thread will continue processing in the background until it finishes, wasting CPU and socket resources unless cooperative cancellation flags are explicitly checked."

11. **How does `whenComplete` differ from `handle` regarding return types and exception replacement?**
    - *60-Second Spoken Answer*: "`whenComplete(BiConsumer<T, Throwable>)` is strictly a terminal side-effect listener; it cannot transform the payload or return a fallback value—the downstream future retains the original outcome. However, if the `BiConsumer` itself throws an exception $E_2$, $E_2$ replaces or suppresses the original outcome. In contrast, `handle(BiFunction<T, Throwable, U>)` is a value-producing stage that can recover from an error, return a fallback value, or transform the return type to a completely different type $U$."

12. **Explain the internal `postComplete()` mechanism and how the Treiber stack is popped upon `complete()`.**
    - *60-Second Spoken Answer*: "`postComplete()` manages cascading asynchronous notifications. When `complete()` or `completeExceptionally()` CAS-swaps the `result` field from null, `postComplete()` pops the head of the lock-free Treiber stack (`stack`). For each popped `Completion` record, it invokes `tryFire(mode)`. If the stage was registered with an executor (`*Async`), it enqueues the record into that executor; if synchronous, the current thread executes the action inline. It repeats this in a loop until all dependent stages in the DAG are triggered."

13. **What is the thread execution rule for `thenApply` vs `thenApplyAsync` when the upstream future is already complete?**
    - *60-Second Spoken Answer*: "This is a critical concurrency nuance: If the upstream future is *already complete* when `thenApply(fn)` is invoked, `fn` executes immediately and synchronously on the **current calling thread** that invoked `thenApply()`. If the upstream future is still pending, `fn` executes on whichever worker thread completes the upstream stage. To guarantee that a callback never executes on the calling thread (e.g. an event loop or UI thread), you must use `thenApplyAsync(fn, executor)`."

14. **How does `exceptionallyCompose` in Java 12+ solve the blocking fallback anti-pattern?**
    - *60-Second Spoken Answer*: "Prior to Java 12, `exceptionally(Function<Throwable, T>)` required returning a synchronous value $T$. If your fallback required an asynchronous secondary service call (returning `CompletableFuture<T>`), calling `exceptionally` produced a nested `CompletableFuture<CompletableFuture<T>>`, forcing developers to call `.join()` inside the fallback and block the thread. Java 12 introduced `exceptionallyCompose(Function<Throwable, CompletionStage<T>>)`, which flattens the fallback stage asynchronously without blocking any thread."

15. **Why does chaining long listener pipelines on a never-completing `CompletableFuture` cause an OutOfMemoryError?**
    - *60-Second Spoken Answer*: "Until a `CompletableFuture` completes, all registered `Completion` objects remain strongly referenced via its internal `volatile Completion stack` field. If an application attaches callbacks or listeners to a long-lived or static future that never completes, each callback stage allocates a `UniApply` or `UniAccept` object that chains to its predecessors. This creates an unbounded memory leak, eventually crashing the JVM with `OutOfMemoryError: Java heap space`."

16. **How do you propagate MDC or `ThreadLocal` context across `CompletableFuture` asynchronous stage boundaries?**
    - *60-Second Spoken Answer*: "Because asynchronous stages switch threads via thread pools, `ThreadLocal` variables (like SLF4J MDC trace IDs or security contexts) are lost at stage transitions. To propagate context, you must either: 1. Decorate the `ExecutorService` so that every submitted `Runnable` captures the caller's MDC map and restores it inside the worker thread before execution. 2. Or wrap individual supplier and function stages in utility decorators (e.g. `MdcAwareSupplier.wrap(...)`). In Java 21+, `ScopedValue` provides native context inheritance across structured task scopes."

17. **How would you implement a non-blocking retry mechanism with exponential backoff using `CompletableFuture`?**
    - *60-Second Spoken Answer*: "You use a scheduled executor alongside `CompletableFuture.exceptionallyCompose()`. When an operation fails, instead of retrying synchronously, you schedule a delayed retry task on a `ScheduledExecutorService` with delay $2^n \times \text{baseMillis}$. The scheduled task returns a `CompletableFuture` that completes the retry attempt. By chaining this recursively through `exceptionallyCompose`, retries occur completely asynchronously without blocking any worker threads during backoff sleep periods."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Accidental Blocking
```java
CompletableFuture<String> f = CompletableFuture.supplyAsync(() -> fetchRemoteData())
    .thenApply(data -> process(data));
String result = f.get(); // Is this good practice?
```
**Question**: What is the architectural flaw?
<details><summary>Solution</summary>
Calling <code>f.get()</code> blocks the current thread! In a reactive or servlet framework, blocking on <code>.get()</code> ties up request threads. Furthermore, no executor was passed to <code>supplyAsync</code>, risking starvation in <code>ForkJoinPool.commonPool()</code>.
</details>

### Exercise 2: Swallowed Exception in Pipeline
```java
CompletableFuture.supplyAsync(() -> {
    throw new IllegalStateException("Crash");
}).thenAccept(System.out::println);
```
**Question**: Does the application crash or print the exception?
<details><summary>Solution</summary>
Neither! The exception is saved in the future. Because no <code>join()</code>, <code>get()</code>, <code>exceptionally()</code>, or <code>handle()</code> was attached to inspect the error, the failure is silently ignored.
</details>

### Exercise 3: `cf.cancel(true)` Non-Interruption Hazard
```java
CompletableFuture<Void> cf = CompletableFuture.runAsync(() -> {
    while (!Thread.currentThread().isInterrupted()) {
        doHeavyCalculation();
    }
    System.out.println("Loop terminated cleanly.");
});

Thread.sleep(100);
cf.cancel(true); // Attempt to cancel the calculation!
```
**Question**: Will "Loop terminated cleanly." print?
<details><summary>Solution</summary>
No! <code>cf.cancel(true)</code> transitions the <code>CompletableFuture</code> to completed exceptionally with <code>CancellationException</code>, but does <strong>NOT</strong> interrupt the worker thread! The worker thread continues spinning in the while loop forever because its interrupt flag is never set. To support cancellation, you must capture the executing thread reference manually or use Java 21 <code>StructuredTaskScope</code>.
</details>

### Exercise 4: Exception Masking in `whenComplete`
```java
CompletableFuture<String> cf = CompletableFuture.supplyAsync(() -> {
    throw new IllegalArgumentException("Original Root Cause");
}).whenComplete((res, ex) -> {
    // Attempting logging, but throws NullPointerException!
    String upper = ex.getCause().getMessage().toUpperCase(); // ex.getCause() is null!
});

try {
    cf.join();
} catch (CompletionException e) {
    System.out.println("Caught exception: " + e.getCause().getClass().getSimpleName());
}
```
**Question**: What exception is caught in main?
<details><summary>Solution</summary>
It catches <code>NullPointerException</code>, NOT <code>IllegalArgumentException</code>! When <code>whenComplete</code> throws an exception, that secondary exception replaces the original upstream exception. Because <code>ex</code> was already the root <code>IllegalArgumentException</code> (not a wrapper), <code>ex.getCause()</code> was null, throwing an NPE that masked the original error! Always guard <code>whenComplete</code> blocks against unexpected exceptions.
</details>

### Exercise 5: Thread Pool Self-Deadlock on Nested Join
```java
ExecutorService pool = Executors.newFixedThreadPool(2);

CompletableFuture<String> task1 = CompletableFuture.supplyAsync(() -> {
    CompletableFuture<String> subTask = CompletableFuture.supplyAsync(() -> "SubResult", pool);
    return "Result-" + subTask.join(); // BUG: Blocks worker waiting on same pool!
}, pool);

CompletableFuture<String> task2 = CompletableFuture.supplyAsync(() -> {
    CompletableFuture<String> subTask = CompletableFuture.supplyAsync(() -> "SubResult", pool);
    return "Result-" + subTask.join(); // BUG: Blocks worker waiting on same pool!
}, pool);

System.out.println(task1.join());
```
**Question**: What happens when `task1` and `task2` execute concurrently on a 2-thread pool?
<details><summary>Solution</summary>
<strong>Permanent deadlock!</strong> Both threads in the 2-thread pool are occupied by `task1` and `task2`. Both tasks submit subtasks to the <em>exact same pool</em> and block on <code>subTask.join()</code>. Because the pool has only 2 threads and both are blocked, no threads are available to execute the subtasks. The pool deadlocks permanently. Never block on <code>.join()</code> or <code>.get()</code> inside a task running on a bounded thread pool; use <code>thenCompose</code> instead!
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"Calling `.thenApplyAsync()` makes the transformation faster than `.thenApply()`."*
  **Correction**: Not necessarily. `thenApplyAsync` submits a new task to a thread pool, incurring thread dispatch and queue scheduling overhead. If the operation is a simple computation, `thenApply` is faster.
- **Wrong**: *"CompletableFuture.allOf() returns a future containing a list of all results."*
  **Correction**: `allOf()` returns a `CompletableFuture<Void>`. You must extract individual results manually after `allOf()` completes.

---

## 14. Revision Box

### Core Takeaways
- `CompletableFuture` enables non-blocking, declarative promise pipelines.
- Use `thenApply` for synchronous value mapping (`T -> U`).
- Use `thenCompose` for flattening async futures (`T -> CompletableFuture<U>`).
- Use `thenCombine` for parallel fan-in of two independent futures.
- Always provide a custom `Executor` for I/O tasks to avoid poisoning `ForkJoinPool.commonPool()`.
- Enforce SLAs using Java 9+ `completeOnTimeout` and `orTimeout`.
- Handle exceptions using `exceptionally`, `handle`, and `whenComplete`.

### 10-Item Rapid Recall Checklist
1. [ ] What is the dual contract of `CompletableFuture` (`Future<T>` pull vs `CompletionStage<T>` push)?
2. [ ] Which thread executes `thenApply(fn)` if the upstream stage is already complete vs pending?
3. [ ] Why will `CompletableFuture.supplyAsync(supplier)` poison the entire JVM if used for blocking I/O without an explicit executor?
4. [ ] How does `thenCompose` flatten a monadic future compared to `thenApply` returning a nested future?
5. [ ] What is the difference between `CompletableFuture.allOf` (returns Void) and `CompletableFuture.anyOf` (returns Object)?
6. [ ] Why does `cf.cancel(true)` NOT interrupt the background thread executing the supplier?
7. [ ] What are the two SLA timeout methods added in Java 9 (`orTimeout` vs `completeOnTimeout`)?
8. [ ] How does `exceptionallyCompose` in Java 12 enable non-blocking asynchronous fallback recovery?
9. [ ] Why does calling `.join()` inside a task submitted to a bounded thread pool risk permanent pool self-deadlock?
10. [ ] How is the internal lock-free Treiber stack of `Completion` records managed during `postComplete()`?

---

## 15. Sources
- OpenJDK JSR-166: `CompletableFuture` & `CompletionStage`
- Doug Lea: *Design of CompletableFuture*
- JEP 266: *More Concurrency Updates (Java 9 Timeouts & CompletableFuture Enhancements)*
- Brian Goetz: *Concurrency and Reactive Pipelines*
