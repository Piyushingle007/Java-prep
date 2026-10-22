# 25. Exceptions Advanced and Best Practices

## 1. Title and Metadata Block
- **Topic**: Exceptions Advanced and Best Practices (Try-With-Resources, Suppressed Exceptions, Domain Hierarchy, Functional Result Types)
- **Module**: `02-language-fundamentals`
- **Difficulty**: Advanced to Expert
- **Estimated Study Time**: 40 minutes
- **Java Versions Covered**: Java 8 through Java 25 (LTS baseline Java 21)

---

## 2. Why Interviewers Ask This
Writing a `try-catch` block is easy. Designing a clean, resilient, and observable error architecture across microservices is hard. Senior and staff interviewers evaluate how you manage operational boundaries, resource lifecycles, and exception anti-patterns.

A 3-year developer:
- Logs the exception and re-throws it (`log.error(e); throw e;`).
- Closes streams manually in `finally` blocks, risking leaks when close itself throws.
- Catches generic `Exception` to "be safe".

An 8-year senior engineer:
- Knows exactly how `try-with-resources` desugars into bytecode with `addSuppressed()`.
- Knows the difference between `AutoCloseable` and `Closeable` (idempotency, thrown exception types).
- Designs structured domain exception hierarchies mapped to RFC 7807 error responses and HTTP status codes.
- Distinguishes business validation outcomes from exceptional system failures using functional `Result<T, E>` types.
- Configures resilience patterns (retry budgets, circuit breakers) without masking unrecoverable errors.

---

## 3. Prerequisites and Links
- Prerequisites:
  - [24. Exceptions Fundamentals](24-exceptions-fundamentals.md) - Hierarchy, `finally` traps, and bytecode exception tables.
  - [16. Interfaces and Abstract Classes](16-interfaces-and-abstract-classes.md) - `AutoCloseable` interface contracts.
- Related Topics:
  - [19. Records, Sealed Classes, and Pattern Matching](19-records-sealed-classes-and-pattern-matching.md) - Modeling domain error hierarchies with sealed types.
  - [55. IO, NIO, and NIO.2](../06-io-security-platform/55-io-nio-and-nio2.md) - Managing file channels and socket resources.

---

## 4. Key Terms in Simple Words
- **Try-With-Resources**: A Java statement (ARM block) that automatically closes declared resources in reverse order when the block exits.
- **AutoCloseable**: The base interface for resources managed by try-with-resources, requiring a `void close() throws Exception` method.
- **Closeable**: A sub-interface of `AutoCloseable` introduced in Java 5 that throws only `IOException` and strictly requires idempotency.
- **Suppressed Exception**: A secondary exception that occurred during cleanup and is attached inside the primary exception via `Throwable.addSuppressed()`.
- **Log and Throw**: An anti-pattern where an exception is logged and re-thrown at multiple layers, cluttering logs with duplicate stack traces.
- **Result / Either**: A functional container holding either a successful value or a failure error, avoiding thrown exceptions and stack walking overhead.
- **Idempotency Contract**: The design rule that calling `close()` multiple times on the same object must produce no additional side effects or exceptions.
- **Exception Translation (Bloch Item 73)**: Catching low-level implementation exceptions (e.g. `SQLException`) and wrapping them into a higher-level domain exception (e.g. `OrderNotFoundException`) with cause chained.
- **Fault Domain Isolation (Bulkhead)**: Partitioning thread pools, memory, or connection pools so failures in one downstream dependency do not cascade across the entire system.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy
Imagine renting safety deposit boxes at a bank vault.
- In manual cleanup (`finally`), if the bank alarm goes off while closing Box 1, you panic and run outside, leaving Box 2 wide open.
- With **Try-With-Resources**, the vault door has an automated closing arm. Even if Box 1 jams, the system records the jam in the incident log (suppression), safely locks Box 2, and then delivers the incident report to the manager.

```
+--------------------------------------------------------------+
|                    Try-With-Resources                        |
|                                                              |
|   Resource 1: AuditLogger (declared first)                   |
|   Resource 2: DatabaseConnection (declared second)           |
|                                                              |
|   [Try Block Body Executes]                                  |
|         │                                                    |
|         ▼ (Exception thrown: QueryTimeoutException)          |
|                                                              |
|   [Automatic Cleanup in REVERSE order]:                      |
|         1. Closes DatabaseConnection ──► Throws SocketError  |
|         2. Closes AuditLogger        ──► Throws DiskError    |
|                                                              |
|   [Final Outcome Caught]:                                    |
|   Primary Exception: QueryTimeoutException                   |
|   ├── Suppressed [0]: SocketError                            |
|   └── Suppressed [1]: DiskError                              |
+--------------------------------------------------------------+
```

### Try-With-Resources Internals
Introduced in Java 7 (JEP 105), try-with-resources ensures every resource is closed regardless of how the block finishes (normal return, break, or thrown exception).

#### AutoCloseable vs Closeable
| Feature | `java.lang.AutoCloseable` (Java 7) | `java.io.Closeable` (Java 5) |
|---|---|---|
| **Package** | `java.lang` | `java.io` |
| **Method Signature** | `void close() throws Exception` | `void close() throws IOException` |
| **Idempotence** | Recommended, but not strictly required | **Strictly required** (calling `close()` again has no effect) |
| **Intended Use** | Any resource (DB connections, locks, native handles) | I/O byte/character streams |

#### Bytecode Translation (How `javac` Desugars Try-With-Resources)
When you write:
```java
try (Resource r = new Resource()) {
    r.doWork();
}
```
The Java compiler generates the equivalent of this robust code:
```java
Resource r = new Resource();
Throwable primaryException = null;
try {
    r.doWork();
} catch (Throwable t) {
    primaryException = t;
    throw t;
} finally {
    if (r != null) {
        if (primaryException != null) {
            try {
                r.close();
            } catch (Throwable closeException) {
                primaryException.addSuppressed(closeException);
            }
        } else {
            r.close();
        }
    }
}
```
Notice:
1. Resources are closed in **reverse order** of their declaration.
2. If the `try` block throws an exception, and `close()` also throws an exception, the `close()` exception is attached via `primaryException.addSuppressed(closeException)`.
3. The original exception is never lost!

### The Hidden Trap: Execution Order with Explicit `catch` and `finally`
When a `try-with-resources` block also declares explicit `catch` and `finally` clauses:
```java
try (Resource r = new Resource()) {
    r.process(); // 1. Body runs
} catch (Exception e) {
    // 3. User catch runs
} finally {
    // 4. User finally runs
}
```
**CRITICAL INTERVIEW TRAP**: The declared resource `r` is closed **BEFORE** the explicit `catch` block or explicit `finally` block executes!

```mermaid
sequenceDiagram
    participant User as Caller / Thread
    participant Header as Resource Header
    participant Body as Try Body
    participant Close as Resource.close()
    participant Catch as Explicit catch (...)
    participant Finally as Explicit finally { ... }

    User->>Header: Initialize Resource 1, Resource 2
    User->>Body: Execute business logic
    alt Exception occurs in body
        Body-->>User: Throws Primary Exception
        User->>Close: 1. Auto-close Resource 2 (Reverse order)
        User->>Close: 2. Auto-close Resource 1 (Reverse order)
        Note over Close: If close() fails, attached via addSuppressed()
        User->>Catch: 3. Enter explicit catch block (Resource is ALREADY closed!)
        User->>Finally: 4. Enter explicit finally block
    else Normal completion
        Body-->>User: Normal return / finish
        User->>Close: 1. Auto-close Resource 2
        User->>Close: 2. Auto-close Resource 1
        User->>Finally: 3. Enter explicit finally block
    end
```

### The Blocked Thread in Native I/O Trap
A common misconception is: *"Because my socket is inside a `try-with-resources` block, it can never leak."*
**Reality**: TWR guarantees `close()` is called **only when the thread exits the try block**.
If a thread calls `socket.getInputStream().read()` and blocks inside the native operating system call (`SocketInputStream.socketRead0`), and the remote peer crashes or hangs without sending TCP FIN/RST:
- The thread remains stuck indefinitely.
- The `try` block never finishes.
- The implicit `finally` never executes.
- `close()` is **never called**, and the OS file descriptor is leaked until the process restarts!

**Production Remedy**: Always enforce socket read timeouts (`socket.setSoTimeout(5000)`) or migrate to non-blocking I/O (`SocketChannel` with selectable timeouts).

### Production Exception Anti-Patterns
Senior engineers avoid these common pitfalls:

1. **The "Log and Throw" Trap**:
   ```java
   // BAD:
   catch (SQLException e) {
       log.error("Failed to query user", e);
       throw new UserServiceException(e);
   }
   ```
   *Why it is bad*: If every layer logs and rethrows, one single database failure produces multiple duplicate stack traces across logs.
   *The Rule*: **Log it OR Throw it. Never do both.**

2. **Catching Generic `Exception` or `Throwable`**:
   ```java
   // BAD:
   catch (Exception e) {
       // Catches NullPointerException, InterruptedException, etc.
   }
   ```
   *Why it is bad*: Masking runtime programming bugs makes debugging impossible. Swallowing `InterruptedException` breaks thread shutdown.

3. **Swallowing Exceptions (Empty Catch Block)**:
   ```java
   // BAD:
   catch (IOException e) {
       // ignoring
   }
   ```
   *Why it is bad*: The system fails silently, corrupting state downstream.

4. **Throwing Generic `Exception`**:
   ```java
   // BAD:
   public void process() throws Exception { ... }
   ```
   *Why it is bad*: Callers have no idea what went wrong and cannot write specific recovery handlers.

---

## 6. Code Examples

### Runnable Example: Try-with-Resources, Suppressed Exceptions, and Domain Hierarchies
Source file: [ExceptionsAdvancedDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/02-language-fundamentals/exceptions-advanced/ExceptionsAdvancedDemo.java)

```java
package com.interview.mastery.exceptions;

import java.time.Instant;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;

public class ExceptionsAdvancedDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Try-With-Resources Closing Order & Suppressed Exceptions ===");
        tryWithResourcesDemo();

        System.out.println("\n=== 2. Production Domain Exception Hierarchy ===");
        try {
            withdrawFunds("ACC-9812", 1500.0, 1000.0);
        } catch (InsufficientFundsException e) {
            System.out.println("Caught Domain Exception: " + e.getMessage());
            System.out.println("Error Code: " + e.getErrorCode());
            System.out.println("Account ID: " + e.getAccountId());
            System.out.println("Deficit: $" + (e.getRequestedAmount() - e.getAvailableBalance()));
            System.out.println("Timestamp: " + e.getTimestamp());
        }

        System.out.println("\n=== 3. Functional Result<T, E> Error Handling Pattern ===");
        Result<Double, String> success = divide(100.0, 4.0);
        success.ifSuccess(val -> System.out.println("Division success: " + val))
               .ifFailure(err -> System.out.println("Division failed: " + err));

        Result<Double, String> failure = divide(100.0, 0.0);
        failure.ifSuccess(val -> System.out.println("Division success: " + val))
               .ifFailure(err -> System.out.println("Division failed: " + err));

        String transformed = divide(50.0, 2.0)
                .map(res -> "Result is: $" + res)
                .orElse("Computation failed");
        System.out.println("Chained Result: " + transformed);
    }

    static void tryWithResourcesDemo() {
        try (AuditLogger logger = new AuditLogger("PrimaryLogger");
             DatabaseConnection db = new DatabaseConnection("ProdPostgres")) {

            System.out.println("Executing business logic inside try block...");
            throw new IllegalStateException("Database query failed with timeout!");

        } catch (Exception e) {
            System.out.println("Primary caught exception: " + e.getMessage());
            Throwable[] suppressed = e.getSuppressed();
            System.out.println("Suppressed exceptions count: " + suppressed.length);
            for (int i = 0; i < suppressed.length; i++) {
                System.out.println(" - Suppressed [" + i + "]: " + suppressed[i].getMessage());
            }
        }
    }

    static void withdrawFunds(String accountId, double requested, double available)
            throws InsufficientFundsException {
        if (requested > available) {
            throw new InsufficientFundsException(
                    "Insufficient balance to complete withdrawal",
                    ErrorCode.INSUFFICIENT_FUNDS,
                    accountId,
                    requested,
                    available
            );
        }
    }

    static Result<Double, String> divide(double numerator, double denominator) {
        if (denominator == 0.0) {
            return Result.failure("Cannot divide " + numerator + " by zero!");
        }
        return Result.success(numerator / denominator);
    }

    static class DatabaseConnection implements AutoCloseable {
        private final String name;
        DatabaseConnection(String name) { this.name = name; }

        @Override
        public void close() throws Exception {
            System.out.println("Closing DatabaseConnection: " + name);
            throw new RuntimeException("Socket error while closing " + name);
        }
    }

    static class AuditLogger implements AutoCloseable {
        private final String name;
        AuditLogger(String name) { this.name = name; }

        @Override
        public void close() throws Exception {
            System.out.println("Closing AuditLogger: " + name);
            throw new RuntimeException("Disk full while flushing " + name);
        }
    }

    public enum ErrorCode {
        INSUFFICIENT_FUNDS(400, "ERR_ACC_001"),
        ACCOUNT_NOT_FOUND(404, "ERR_ACC_002"),
        SERVICE_UNAVAILABLE(503, "ERR_SYS_001");

        private final int httpStatus;
        private final String code;

        ErrorCode(int httpStatus, String code) {
            this.httpStatus = httpStatus;
            this.code = code;
        }

        public int getHttpStatus() { return httpStatus; }
        public String getCode() { return code; }
    }

    public static abstract class BaseDomainException extends Exception {
        private final ErrorCode errorCode;
        private final Instant timestamp;

        public BaseDomainException(String message, ErrorCode errorCode) {
            super(message);
            this.errorCode = Objects.requireNonNull(errorCode);
            this.timestamp = Instant.now();
        }

        public ErrorCode getErrorCode() { return errorCode; }
        public Instant getTimestamp() { return timestamp; }
    }

    public static class InsufficientFundsException extends BaseDomainException {
        private final String accountId;
        private final double requestedAmount;
        private final double availableBalance;

        public InsufficientFundsException(String message, ErrorCode errorCode,
                                          String accountId, double requestedAmount, double availableBalance) {
            super(message, errorCode);
            this.accountId = accountId;
            this.requestedAmount = requestedAmount;
            this.availableBalance = availableBalance;
        }

        public String getAccountId() { return accountId; }
        public double getRequestedAmount() { return requestedAmount; }
        public double getAvailableBalance() { return availableBalance; }
    }

    public static final class Result<T, E> {
        private final T value;
        private final E error;
        private final boolean isSuccess;

        private Result(T value, E error, boolean isSuccess) {
            this.value = value;
            this.error = error;
            this.isSuccess = isSuccess;
        }

        public static <T, E> Result<T, E> success(T value) {
            return new Result<>(value, null, true);
        }

        public static <T, E> Result<T, E> failure(E error) {
            return new Result<>(null, error, false);
        }

        public boolean isSuccess() { return isSuccess; }
        public T getValue() { return value; }
        public E getError() { return error; }

        public Result<T, E> ifSuccess(Consumer<T> consumer) {
            if (isSuccess) consumer.accept(value);
            return this;
        }

        public Result<T, E> ifFailure(Consumer<E> consumer) {
            if (!isSuccess) consumer.accept(error);
            return this;
        }

        public <U> Result<U, E> map(Function<T, U> mapper) {
            if (isSuccess) return Result.success(mapper.apply(value));
            return Result.failure(error);
        }

        public T orElse(T defaultValue) {
            return isSuccess ? value : defaultValue;
        }
    }
}
```

### Verified Real Output
```text
=== 1. Try-With-Resources Closing Order & Suppressed Exceptions ===
Executing business logic inside try block...
Closing DatabaseConnection: ProdPostgres
Closing AuditLogger: PrimaryLogger
Primary caught exception: Database query failed with timeout!
Suppressed exceptions count: 2
 - Suppressed [0]: Socket error while closing ProdPostgres
 - Suppressed [1]: Disk full while flushing PrimaryLogger

=== 2. Production Domain Exception Hierarchy ===
Caught Domain Exception: Insufficient balance to complete withdrawal
Error Code: INSUFFICIENT_FUNDS
Account ID: ACC-9812
Deficit: $500.0
Timestamp: 2026-10-19T20:21:42.015110Z

=== 3. Functional Result<T, E> Error Handling Pattern ===
Division success: 25.0
Division failed: Cannot divide 100.0 by zero!
Chained Result: Result is: $25.0
```

---

## 7. Gotchas and Traps

### Trap 1: Closing Order is Strict Reverse Order
If Resource B depends on Resource A:
```java
try (ResourceA a = new ResourceA();
     ResourceB b = new ResourceB(a)) {
    // Correct! b will be closed BEFORE a is closed.
}
```
If you declare `ResourceB` first, `ResourceA` closes first, leaving `ResourceB` trying to close against an already destroyed underlying dependency!

### Trap 2: Try-With-Resources with Existing References (Java 9)
In Java 7 and 8, you had to declare a fresh local variable inside the parentheses:
```java
// Java 7/8 required fresh declaration:
final Connection conn = getConnection();
try (Connection c = conn) { ... }
```
Java 9 introduced effectively final resource references:
```java
// Java 9+ syntax:
final Connection conn = getConnection();
try (conn) { ... } // Valid!
```
The trap: `conn` is now closed after the block. Reusing `conn` below the block throws an `SQLException` (connection closed).

### Trap 3: Masking Failures with Multiple Catch Blocks Order
Subclass exceptions must always be caught **before** superclass exceptions:
```java
try {
    doIO();
} catch (IOException e) {
    // Handles all IO
} catch (FileNotFoundException e) {
    // COMPILE ERROR: Unreachable catch block!
}
```

---

## 8. Version Evolution
- **Java 7 (JEP 105)**: Try-with-resources statement, `AutoCloseable` interface, and `Throwable.addSuppressed()` / `getSuppressed()`.
- **Java 9 (JEP 213)**: Try-with-resources permits effectively final variables without fresh variable declarations.
- **Java 17 / 21**: Pattern matching in `switch` and sealed hierarchies allow modeling compiler-exhaustive error results without throwing exceptions.

---

## 9. Production Reality
1. **Unclosed JDBC Connections in Production Pools**:
   - Before try-with-resources, manual `finally` blocks often missed closing statements or result sets if an earlier close failed.
   - This caused HikariCP connection pool exhaustion (`Connection leak detection triggered`) under high load.
   - Enforcing try-with-resources on all JDBC resources eliminated leak alerts across production services.

2. **Error Envelope Standardization (RFC 7807)**:
   - Modern REST APIs do not return raw Java exception strings.
   - Map domain exceptions to standard RFC 7807 `application/problem+json`:
     - `type`: URI identifying the error type.
     - `title`: Short human-readable summary.
     - `status`: HTTP status code (400, 404, 409, 500).
     - `detail`: Context-specific error description.
     - `instance`: Correlation ID / trace ID.

---

## 10. Trade-Offs and Decision Guide

| Design Approach | Advantages | Disadvantages | Best Used For |
|---|---|---|---|
| **Domain Exceptions** | Clean separation of business failures; captures stack traces; halts execution immediately. | Heavy allocation overhead; requires stack unwinding; verbose `try-catch`. | Unrecoverable failures, infrastructure errors, and security rejections. |
| **Functional Result / Either** | No exception allocation cost; explicit error handling enforced by type system; composable with `map` and `flatMap`. | Verbose error propagation across deep stack frames; does not halt execution automatically. | High-frequency business validations, parsing, and reactive stream pipelines. |
| **Sealed Interface Result Types** | Exhaustive pattern matching in `switch` (compile-time checked); clean type safety. | Requires Java 17+; slightly more boiler-plate class definitions. | Domain service responses where callers must handle all possible outcomes. |

---

## 11. Interview Q&A Bank (15 Questions)

### Tier 1: Warm-up (Questions 1–5)

#### Q1: What is the purpose of the `try-with-resources` statement?
- **60-Second Spoken Answer**:
  "`try-with-resources` ensures that any resource declared within its parentheses is automatically closed at the end of the statement, regardless of whether the `try` block completes normally or throws an exception. It eliminates the need for manual cleanup in `finally` blocks and prevents resource leaks."

#### Q2: What interface must a class implement to be used in `try-with-resources`?
- **60-Second Spoken Answer**:
  "It must implement `java.lang.AutoCloseable` (or its sub-interface `java.io.Closeable`). The interface contains a single method: `void close() throws Exception`."

#### Q3: In what order are resources closed in a `try-with-resources` statement?
- **60-Second Spoken Answer**:
  "Resources are closed in the exact **reverse order** of their declaration. The resource declared last is closed first, and the resource declared first is closed last. This prevents dependency conflicts during teardown."

#### Q4: What is a suppressed exception?
- **60-Second Spoken Answer**:
  "A suppressed exception is an exception that occurred while closing a resource in a `try-with-resources` block when the `try` block itself had already thrown a primary exception. Instead of overwriting the primary exception, the JVM attaches the secondary exception to it using `Throwable.addSuppressed()`."

#### Q5: How do you retrieve suppressed exceptions from a caught exception?
- **60-Second Spoken Answer**:
  "You call the `Throwable.getSuppressed()` method on the caught exception object. It returns an array of `Throwable[]` containing all suppressed exceptions in the order they occurred."

---

### Tier 2: Intermediate (Questions 6–10)

#### Q6: What is the difference between `AutoCloseable` and `Closeable`?
- **60-Second Spoken Answer**:
  "`Closeable` is an older interface from Java 5 in `java.io` whose `close()` method throws only `IOException` and requires idempotency. `AutoCloseable` was introduced in Java 7 in `java.lang` to support any resource, and its `close()` method can throw `Exception`. `Closeable` now extends `AutoCloseable`."

#### Q7: Why is the "Log and Throw" pattern considered an anti-pattern?
- **60-Second Spoken Answer**:
  "Logging and then re-throwing the same exception causes duplicate log entries for a single failure as the exception bubbles up through different architectural layers. This inflates log volume, clutters monitoring tools, and complicates root-cause analysis. You should either handle and log the exception, or wrap and rethrow it, but never both."

#### Q8: What changed regarding `try-with-resources` in Java 9?
- **60-Second Spoken Answer**:
  "In Java 7 and 8, any resource managed by `try-with-resources` had to be explicitly declared as a fresh local variable inside the `try (...)` parentheses. Java 9 allowed effectively final variables declared outside the `try` block to be referenced directly inside the parentheses."

#### Q9: How does try-with-resources handle exceptions thrown both in the try block and during `close()`?
- **60-Second Spoken Answer**:
  "The exception thrown by the `try` block is treated as the primary exception and is thrown to the caller. The exception thrown during `close()` is caught internally and attached to the primary exception as a suppressed exception via `addSuppressed()`. If multiple resources throw errors during close, all are appended to the suppressed list."

#### Q10: How should custom domain exceptions be structured in an enterprise system?
- **60-Second Spoken Answer**:
  "Enterprise domain exceptions should extend a common base unchecked exception. They should include structured metadata: an error code enum, a correlation ID, an ISO timestamp, and domain-specific attributes (such as accountId). They should map directly to HTTP response codes and never expose internal database or system details to external clients."

---

### Tier 3: Senior/Staff (Questions 11–15)

#### Q11: When would you choose a functional `Result<T, E>` pattern over throwing Java exceptions?
- **60-Second Spoken Answer**:
  "I choose a `Result<T, E>` type when error conditions represent normal, expected business outcomes (such as validation failures, card declines, or missing optional search criteria), especially in high-throughput pipelines. Using `Result` avoids the steep native CPU cost of `fillInStackTrace()` and makes the error handling contract explicit in the method return type."

#### Q12: How can sealed interfaces and pattern matching replace traditional exception hierarchies in Java 21?
- **60-Second Spoken Answer**:
  "In Java 21, you can model operation outcomes as a sealed interface, such as `sealed interface PaymentOutcome permits Success, InsufficientFunds, GatewayTimeout`. The caller uses pattern matching in a `switch` statement to handle each case. The compiler verifies exhaustiveness, ensuring that callers cannot accidentally forget to handle a failure mode, all with zero exception overhead."

#### Q13: How does the JVM handle memory allocation if `OutOfMemoryError` is thrown inside a `close()` method during try-with-resources?
- **60-Second Spoken Answer**:
  "If `close()` throws an `OutOfMemoryError`, it attempts to call `addSuppressed()` on the primary exception. However, `addSuppressed()` requires allocating an internal `ArrayList` inside `Throwable`. If the heap is genuinely exhausted, `addSuppressed()` itself throws another `OutOfMemoryError`, typically resulting in thread termination and JVM instability. This is why attempting complex recovery during OOM is discouraged."

#### Q14: How do you implement retry logic with exponential backoff safely without starving thread pools?
- **60-Second Spoken Answer**:
  "First, define a strict retry budget (e.g. maximum 3 attempts) and only retry on transient, idempotent failures (such as HTTP 503 or network timeouts), never on client errors (HTTP 4xx). Second, use exponential backoff with full jitter to avoid the thundering herd problem. Third, in asynchronous or reactive systems, schedule retries using an event loop or `ScheduledExecutorService` rather than calling `Thread.sleep()`, which blocks the carrier thread."

#### Q15: What is the Circuit Breaker pattern and how does it prevent cascading system failures?
- **60-Second Spoken Answer**:
  "A circuit breaker monitors calls to a remote dependency. When the failure rate exceeds a configured threshold, the circuit 'opens', immediately failing subsequent calls with a `CircuitBreakerOpenException` without hitting the remote service. After a sleep window, it enters a 'half-open' state to test if the dependency has recovered. This protects downstream services from thread pool exhaustion and cascading latency."

#### Q16: In a `try-with-resources` statement with both an explicit `catch` block and an explicit `finally` block, what is the exact execution order between `close()`, `catch`, and `finally`?
- **60-Second Spoken Answer**:
  "Resources declared in the `try (...)` specification header are closed **first** (in strict reverse order of their declaration) immediately upon exiting the body of the `try` block. This automatic closing occurs **before** control enters any explicit `catch` block, and **before** the explicit `finally` block executes. If a resource throws an exception during `close()`, that exception is passed into the explicit `catch` block (or added as a suppressed exception if the body had already thrown). The explicit `finally` block runs last of all."
- **Follow-up**: Can the explicit `catch` block reference the resource variables declared in the `try (...)` header?
  - *Answer*: "No. Variables declared in the `try (...)` header are scoped strictly to the body of the `try` block; attempting to reference them in `catch` or `finally` results in a compilation error."

#### Q17: Why can `try-with-resources` fail to close a socket when a thread is blocked in network I/O, and how do you protect production services against it?
- **60-Second Spoken Answer**:
  "`try-with-resources` guarantees that `close()` is invoked only when execution exits the `try` block. If a thread is blocked inside a blocking native I/O read call (`SocketInputStream.socketRead0`) because the remote endpoint hung or crashed without sending TCP FIN/RST, and no `SO_TIMEOUT` was configured, the `try` block never exits. Consequently, the implicit `finally` never runs, `close()` is never called, and the socket file descriptor leaks permanently until process termination. To prevent this, always set explicit socket read timeouts via `socket.setSoTimeout(ms)` or migrate to non-blocking I/O (`java.nio.channels.SocketChannel`), which implements `InterruptibleChannel` and closes safely upon thread interruption."
- **Follow-up**: Does calling `Thread.interrupt()` unblock a thread stuck in classic `java.net.Socket.getInputStream().read()`?
  - *Answer*: "No. Classic `java.net.Socket` stream I/O is non-interruptible; the thread remains stuck in native OS code until data arrives or the socket is closed asynchronously from another thread."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Why is this resource leak possible?
```java
public void process() throws Exception {
    AutoCloseable res = new MyResource();
    try (res) {
        res = new MyResource(); // mutating variable
    }
}
```
#### Solution
- **Error**: Compilation failure.
- **Explanation**: A resource referenced in Java 9+ try-with-resources must be `final` or effectively final. Attempting to reassign `res` violates this requirement and fails compilation.

---

### Exercise 2: Predict the caught exception
```java
public class CloseTest {
    static class Res implements AutoCloseable {
        public void close() { throw new RuntimeException("Close Exception"); }
    }

    public static void main(String[] args) {
        try (Res r = new Res()) {
            throw new IllegalStateException("Try Exception");
        } catch (Exception e) {
            System.out.println(e.getMessage());
            System.out.println(e.getSuppressed()[0].getMessage());
        }
    }
}
```
#### Solution
- **Output**:
  ```text
  Try Exception
  Close Exception
  ```
- **Explanation**: The exception in the `try` block (`Try Exception`) is the primary exception. The exception thrown by `close()` is automatically attached as a suppressed exception.

---

### Exercise 3: Spot the bug in this exception translation
```java
try {
    userService.updatePassword(userId, password);
} catch (Exception e) {
    throw new SecurityException("Password update failed: " + e.getMessage());
}
```
#### Solution
- **Bug**: The original exception `e` is not passed as the `cause` in the constructor (`new SecurityException("...", e)`).
- **Consequence**: The root cause stack trace is lost forever. Diagnosing whether it was a database failure, network drop, or NPE in production becomes extremely difficult.

---

### Exercise 4: TWR with Explicit Catch and Finally Order Puzzle
```java
class Door implements AutoCloseable {
    private final String name;
    Door(String name) { this.name = name; }
    @Override
    public void close() { System.out.print("Close(" + name + ") "); }
}

public class ExecutionOrderPuzzle {
    public static void main(String[] args) {
        try (Door d1 = new Door("D1"); Door d2 = new Door("D2")) {
            System.out.print("Body ");
            throw new RuntimeException("BodyError");
        } catch (Exception e) {
            System.out.print("Catch(" + e.getMessage() + ") ");
        } finally {
            System.out.print("Finally ");
        }
    }
}
```
What is the exact output of this program?
<details>
<summary>Solution</summary>

**Output:**
```text
Body Close(D2) Close(D1) Catch(BodyError) Finally 
```
**Explanation:** 
1. The `try` block body executes, printing `Body ` and throwing `RuntimeException`.
2. Before the explicit `catch` block is reached, `try-with-resources` closes all declared resources in **reverse order**: `d2` is closed first (`Close(D2) `), then `d1` (`Close(D1) `).
3. The explicit `catch` block executes next, printing `Catch(BodyError) `.
4. The explicit `finally` block executes last, printing `Finally `.
</details>

---

### Exercise 5: Suppression When Try Body Completes Normally
```java
class FailingResource implements AutoCloseable {
    private final String id;
    FailingResource(String id) { this.id = id; }
    @Override
    public void close() { throw new RuntimeException("Fail " + id); }
}

public class MultiCloseFailPuzzle {
    public static void main(String[] args) {
        try (FailingResource r1 = new FailingResource("R1");
             FailingResource r2 = new FailingResource("R2")) {
            System.out.print("BodyOK ");
        } catch (Exception e) {
            System.out.println("Caught: " + e.getMessage() + 
                               ", Suppressed: " + e.getSuppressed()[0].getMessage());
        }
    }
}
```
What is the exact output of this program?
<details>
<summary>Solution</summary>

**Output:**
```text
BodyOK Caught: Fail R2, Suppressed: Fail R1
```
**Explanation:** 
Because the `try` block completes normally without an exception, the first exception thrown during teardown becomes the primary caught exception. Resources close in reverse declaration order, so `r2` closes first and throws `"Fail R2"` (becoming primary). Then `r1` closes and throws `"Fail R1"`, which is attached as a suppressed exception under `Fail R2`.
</details>

---

## 13. Common Wrong Answers

- **Wrong**: *"Try-with-resources replaces the finally block entirely; you cannot use finally with try-with-resources."*
  - **Correction**: You can add explicit `catch` and `finally` blocks to a `try-with-resources` statement. The resources are closed **before** the explicit `catch` or `finally` blocks execute.
- **Wrong**: *"In try-with-resources, resources are closed in the order they are listed."*
  - **Correction**: Resources are closed in the **reverse order** of declaration.
- **Wrong**: *"If both the try block and close() throw an exception, the close() exception replaces the try exception."*
  - **Correction**: In `try-with-resources`, the `try` block exception is preserved as primary; the `close()` exception is attached as a suppressed exception.

---

## 14. Revision Box
- `try-with-resources` manages `AutoCloseable` objects, closing them in **reverse declaration order**.
- `AutoCloseable.close()` throws `Exception`; `Closeable.close()` throws `IOException` and must be idempotent.
- Suppressed exceptions (`addSuppressed()`, `getSuppressed()`) preserve secondary cleanup errors without masking the primary failure.
- Never "Log and Throw" at the same layer.
- Subclass exceptions must precede superclass exceptions in catch blocks.
- Keep custom domain exceptions unchecked, include structured error codes, and avoid leaking internal infrastructure details.
- Use functional `Result<T, E>` or Java 21 sealed types for high-frequency business validations to avoid stack walking costs.

### 10-Item Rapid Recall Checklist
1. **TWR Contract**: Any class implementing `java.lang.AutoCloseable` can participate in try-with-resources.
2. **Reverse Close Order**: Resources declared in the `try(...)` specification close in strict reverse order of declaration.
3. **Suppression Invariant**: Secondary errors during `close()` are attached via `e.addSuppressed()` rather than masking the primary body exception.
4. **Execution Timing Trap**: Resources are closed *before* any explicit `catch` or `finally` block runs.
5. **Out-of-Scope in Catch/Finally**: Variables declared in the `try(...)` header are strictly scoped to the `try` block body.
6. **Closeable vs AutoCloseable**: `Closeable.close()` throws `IOException` and requires idempotency; `AutoCloseable.close()` throws `Exception`.
7. **Log and Throw Anti-Pattern**: Log it OR throw it; never do both at the same layer.
8. **Java 9 TWR Variable Reuse**: Effectively final references can be used in TWR (`try (conn)`); reusing `conn` afterward fails because it is closed.
9. **TWR Stalled Thread Trap**: If a thread blocks in non-interruptible native I/O (`socketRead0`) with no timeout, TWR never exits and `close()` is never called.
10. **Modern Error Modeling**: Use RFC 7807 problem details at HTTP boundaries, and Java 21 sealed interfaces for zero-cost exhaustive business outcomes.

---

## 15. Sources
- [The Java Language Specification, Section 14.20.3 (try-with-resources)](https://docs.oracle.com/javase/specs/jls/se21/html/jls-14.html#jls-14.20.3)
- [JEP 105: Precise Rethrow & Try-With-Resources (Java 7)](https://openjdk.org/jeps/105)
- [RFC 7807: Problem Details for HTTP APIs](https://datatracker.ietf.org/doc/html/rfc7807)
- Effective Java (3rd Edition), Joshua Bloch: Item 9 (Prefer try-with-resources to try-finally), Item 73 (Throw exceptions appropriate to the abstraction).
