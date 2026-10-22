# 09. JNI, Foreign Function & Memory API, and sun.misc.Unsafe

---

## 1. Metadata Block

- **Topic**: Native Interoperability, Java Native Interface (JNI), Foreign Function & Memory (FFM) API (Project Panama), and the Deprecation of `sun.misc.Unsafe`
- **Module**: 01 — JVM Internals
- **Difficulty**: Expert
- **Estimated Study Time**: 55 minutes
- **Java Versions Covered**: [Java 8], [Java 9], [Java 17], [Java 21], [Java 22 (FFM Final)], [Java 24 / 25]

---

## 2. Why Interviewers Ask This

Java was designed to be safe, managed, and garbage-collected. However, high-frequency trading systems, game engines, machine learning runtimes (TensorFlow, PyTorch), and database engines often need to interact directly with hardware silicon, GPUs, and native C libraries.

Senior and Principal interviewers ask this topic to test:
- Do you understand the performance overhead and safety hazards of JNI (context switches, memory pinning, JVM crashes)?
- Why was `sun.misc.Unsafe` so widely adopted by frameworks (Netty, Kafka, Spark), and why is the OpenJDK team actively deprecating and encapsulating it (JEP 471)?
- How the modern **Foreign Function & Memory (FFM) API (JEP 454)** replaces both JNI and `Unsafe` with pure, type-safe, bounds-checked Java abstractions (`Arena`, `MemorySegment`, `Linker`).
- How off-heap direct memory management works and how to avoid native memory leaks outside the garbage-collected heap.

---

## 3. Prerequisites and Links

- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](01-jvm-architecture-and-runtime.md) — Native method stacks and execution engine.
  - [03-jvm-memory-areas-and-object-layout.md](03-jvm-memory-areas-and-object-layout.md) — Direct memory and `OutOfMemoryError: Direct buffer memory`.
- **Related Guides**:
  - [27-reflection-proxies-and-method-handles.md](../02-language-fundamentals/27-reflection-proxies-and-method-handles.md) — MethodHandle and VarHandle accessors.
  - [55-io-nio-nio2-and-networking.md](../06-io-security-platform/55-io-nio-nio2-and-networking.md) — Zero-copy byte buffers and native channels.

---

## 4. Key Terms in Simple Words

- **JNI (Java Native Interface)**: The legacy C-based bridge allowing Java bytecode to call native C/C++ libraries.
- **FFM API (Foreign Function & Memory API)**: The modern, pure-Java API (Project Panama) for allocating off-heap memory and invoking native functions.
- **`sun.misc.Unsafe`**: An internal, undocumented JDK class providing direct memory allocation, raw pointer math, and atomic CAS operations.
- **`MemorySegment`**: A safe contiguous region of off-heap or on-heap memory bounded by size and thread lifetime.
- **`Arena`**: An abstraction that manages the allocation lifecycle and deterministic freeing of native memory segments.
- **Off-Heap Memory**: Physical RAM allocated outside the garbage-collected Java heap using native OS `malloc()`.
- **Direct ByteBuffer**: A `java.nio.ByteBuffer` whose memory is allocated in native off-heap RAM rather than the Java heap.
- **JNI Transition Overhead**: The CPU penalty of saving CPU registers, converting types, and changing thread states when calling from Java into C.
- **`MemoryLayout`**: A declarative schema describing the physical binary layout of off-heap data (`ValueLayout` for primitives, `GroupLayout` for C structs, `SequenceLayout` for C arrays).
- **`asSlice()`**: A zero-copy slicing method creating a sub-window view over a `MemorySegment` without allocating additional native memory.
- **`Arena.global()`**: An unbounded arena that never closes; memory allocated in it remains alive for the entire lifetime of the JVM process.
- **`WrongThreadException`**: A runtime exception thrown immediately when a thread attempts to access a segment belonging to an `Arena.ofConfined()` created by a different thread.
- **Spatial vs Temporal Safety**: Spatial safety prevents out-of-bounds reads/writes past allocated buffer limits; Temporal safety prevents use-after-free access to memory after its enclosing arena has closed.

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy

Think of managing a secure embassy in a foreign country:
1. **Inside the Embassy (The Java Heap)**: The embassy is safe, strictly governed by diplomatic law, and clean. Janitors clean up trash continuously (**Garbage Collector**). You cannot be arrested here.
2. **Stepping Outside (JNI)**: You hire an armed security convoy to exit through passport control. Leaving takes 15 minutes of paperwork (**JNI transition overhead**). Once outside in the city, if a diplomat gets hit by a car, the entire embassy has zero protection (**SIGSEGV / JVM crash**).
3. **The Unofficial Backdoor (`sun.misc.Unsafe`)**: A spy kicks open an illegal secret tunnel in the embassy basement. You can sneak into the city instantly without paperwork. It is fast, but if the tunnel collapses, everyone dies, and the government is actively cementing it shut (**JEP 471 deprecation**).
4. **The High-Speed Diplomatic Skybridge (Modern FFM API)**: An engineered, enclosed skybridge connects the embassy directly to the local train station. It is fast, type-safe, authorized, and when you return, the bridge door locks deterministically (**`Arena.close()`**).

```
+-----------------------------------------------------------------------------------+
|                        JAVA NATIVE INTEROPERABILITY TIMELINE                      |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  Java 1.1 - Java 21 : JNI (Java Native Interface)                                 |
|                       - Requires writing C/C++ wrapper code (.c, .h, gcc).        |
|                       - Heavy transition penalty, memory pinning, JVM crashes.    |
|                                                                                   |
|  Java 1.4 - Present : sun.misc.Unsafe (Internal hack)                             |
|                       - Raw off-heap pointers, CAS, zero safety checks.           |
|                       - Deprecated for removal in Java 23/24 (JEP 471).           |
|                                                                                   |
|  Java 22+ (Final)   : Foreign Function & Memory (FFM) API (JEP 454)               |
|                       - Pure Java code calling native C libraries directly!       |
|                       - Safe, bounded off-heap memory allocation via Arena.       |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

---

### The Plain-Language Idea

For 25 years, if Java needed to call a C library (like OpenSSL or BLAS), developers had to write C glue code using JNI. If you made a single pointer error in C, the entire JVM crashed with a core dump (`SIGSEGV`), bypassing all Java `try-catch` blocks.

To bypass JNI overhead, high-performance libraries (Netty, Kafka) used `sun.misc.Unsafe` to allocate raw off-heap memory and manipulate memory addresses directly. But `Unsafe` breaks JVM security and memory safety.

Java 22 finalized the **Foreign Function & Memory (FFM) API**. For the first time in Java history, you can allocate native memory, execute raw pointer math with spatial and temporal bounds checks, and invoke native C functions directly from pure Java code without writing a single line of C!

---

### The Precise Definition

The FFM API (`java.lang.foreign`) provides two foundational capabilities:
1. **Foreign Memory Access**:
   - `MemorySegment`: Represents a contiguous region of memory (native off-heap or on-heap).
   - `Arena`: Controls the lifecycle and allocation scope of memory segments (`ofConfined()`, `ofShared()`, `ofAuto()`).
   - `ValueLayout`: Defines how primitives (`JAVA_INT`, `JAVA_LONG`, `ADDRESS`) are laid out in memory with endianness and alignment rules.
2. **Foreign Function Invocation**:
   - `Linker`: Links Java code to foreign native ABI calling conventions (C ABI).
   - `SymbolLookup`: Locates native library functions in loaded libraries (`.so`, `.dylib`, `.dll`).
   - `MethodHandle`: The typed invocation handle used to call the native C function.

---

### Under-The-Hood Internals

#### 1. Why JNI Is Slow and Dangerous
When Java calls a native method (`native void doWork();`):
1. **Thread State Transition**: The JVM must switch the calling thread state from `_thread_in_Java` to `_thread_in_native`.
2. **Safepoint Coordination**: While running native code, the thread cannot inspect Java objects. If the GC requests a safepoint, the thread must block upon attempting to return to Java space.
3. **Array Pinning / Copying**: The JVM must either pin the Java array in heap memory (preventing the GC from moving it) or allocate a native copy using `GetPrimitiveArrayCritical`.
4. **Register Spill**: CPU registers must be flushed and reloaded according to the host C ABI calling convention.
5. **No Inlining**: The C2 JIT compiler cannot inline C functions through JNI barriers.

#### 2. The Rise and Fall of `sun.misc.Unsafe` (JEP 471)
`Unsafe` provided methods that bypassed Java language safety:
- `allocateMemory(bytes)`: Raw `malloc()` off-heap.
- `freeMemory(address)`: Manual `free()`.
- `getByte(address)`, `putInt(address, val)`: Unchecked pointer dereferencing.
- `compareAndSwapInt()`: Hardware CAS (predecessor of `VarHandle`).

**Why Unsafe is being retired in Java 23/24+**:
- A single invalid pointer read causes a native kernel crash (`SIGSEGV`), destroying the entire JVM process without an exception.
- It bypasses JPMS module encapsulation, preventing modular runtime verification.
- **The Modern Replacements**:
  - For CAS and atomic memory access $\to$ **`java.lang.invoke.VarHandle`** (Java 9).
  - For off-heap memory and pointer math $\to$ **`java.lang.foreign.MemorySegment`** (Java 22).

#### 3. FFM API: Arenas and Memory Lifecycles
The FFM API solves the problem of "use-after-free" native memory leaks through **Arenas**:

| Arena Kind | Factory Method | Thread Safety | Lifetime & Deallocation |
|---|---|---|---|
| **Confined Arena** | `Arena.ofConfined()` | Single-threaded | Explicitly closed via `arena.close()`. Memory freed deterministically immediately. |
| **Shared Arena** | `Arena.ofShared()` | Multi-threaded | Accessible across multiple threads. Deterministically freed on `close()`. |
| **Automatic Arena** | `Arena.ofAuto()` | Multi-threaded | Managed by Java GC. Freed automatically when the segment becomes unreachable. |
| **Global Arena** | `Arena.global()` | Multi-threaded | Lives forever for the entire lifetime of the JVM process. |

#### 4. Spatial and Temporal Safety Enforcement Mechanics
Traditional C pointers and `sun.misc.Unsafe` suffer from two fatal vulnerabilities:
1. **Out-of-Bounds Access (Spatial Violation)**: Accessing memory beyond the allocated buffer silently corrupts adjacent data or crashes the JVM with `SIGSEGV`.
2. **Use-After-Free (Temporal Violation)**: Accessing memory after calling `free()` returns stale data or introduces remote code execution security exploits.

**How FFM Enforces Absolute Safety in HotSpot**:
- **Spatial Bounds Verification**: Every memory read and write operation on a `MemorySegment` mathematically verifies:
  $$0 \le \text{offset} + \text{size} \le \text{segment.byteSize()}$$
  If this bound is breached, the JVM throws `IndexOutOfBoundsException` in Java bytecode. During JIT compilation, the C2 compiler hoists this bounds check outside tight loops, generating zero-overhead raw native CPU instructions (`mov [rax], rbx`).
- **Temporal Lifetime Verification**: Every `MemorySegment` maintains an internal reference to its owning `Arena`'s scope state.
  - When `arena.close()` executes, the scope transitions atomically to `CLOSED` and the native OS memory pages are unmapped.
  - Any subsequent read or write immediately throws `IllegalStateException: Already closed`.
  - In `Arena.ofShared()`, closing threads coordinate via safepoint handshakes or read-write synchronizers to guarantee no active thread is mid-read when the memory page is unmapped.

#### 5. Declarative Modeling of C Structs via `MemoryLayout`
Instead of calculating manual byte offsets (e.g. `offset = 16 + i * 8`), the FFM API provides `MemoryLayout` to model C structures with exact hardware alignment:

```java
// Equivalent to native C declaration:
// struct TradeOrder {
//     long orderId;      // offset 0, 8 bytes
//     int  quantity;     // offset 8, 4 bytes
//     // 4 bytes automatic hardware alignment padding!
//     double price;      // offset 16, 8 bytes
// };
StructLayout orderLayout = MemoryLayout.structLayout(
    ValueLayout.JAVA_LONG.withName("orderId"),
    ValueLayout.JAVA_INT.withName("quantity"),
    MemoryLayout.paddingLayout(4), // explicit or auto-aligned padding
    ValueLayout.JAVA_DOUBLE.withName("price")
);

// Strongly-typed VarHandles for field access without manual math:
VarHandle idHandle = orderLayout.varHandle(MemoryLayout.PathElement.groupElement("orderId"));
VarHandle priceHandle = orderLayout.varHandle(MemoryLayout.PathElement.groupElement("price"));
```

---

## 6. Code Examples

### Example: Off-Heap Direct Buffer vs Modern FFM API

File: `examples/01-jvm-internals/ffm-and-unsafe/FFMAndUnsafeDemo.java`

```java
package com.interview.mastery.nativeinterop;

import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;
import java.nio.ByteBuffer;

/**
 * Demonstrates:
 * 1. Off-heap memory allocation via Direct ByteBuffer.
 * 2. Modern Foreign Function & Memory (FFM) API (Project Panama, Java 22+ standard).
 * 3. Safe, deterministic off-heap native memory allocation and deallocation.
 */
public final class FFMAndUnsafeDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Off-Heap Memory via Direct ByteBuffer ===");
        demonstrateDirectByteBuffer();

        System.out.println("\n=== 2. Foreign Function & Memory (FFM) API ===");
        demonstrateFFMArena();
    }

    private static void demonstrateDirectByteBuffer() {
        int capacity = 1024; // 1 KB off-heap
        ByteBuffer directBuffer = ByteBuffer.allocateDirect(capacity);

        System.out.println("Is Direct Buffer off-heap? " + directBuffer.isDirect());
        System.out.println("Capacity: " + directBuffer.capacity() + " bytes");

        // Write integer and long off-heap
        directBuffer.putInt(0, 42);
        directBuffer.putLong(4, 999_999_999L);

        // Read values back from off-heap memory
        int readInt = directBuffer.getInt(0);
        long readLong = directBuffer.getLong(4);

        System.out.printf("DirectBuffer Read: int=%d, long=%d%n", readInt, readLong);
    }

    private static void demonstrateFFMArena() {
        // Arena defines the scope and lifecycle of off-heap memory allocations.
        // Arena.ofConfined() creates a deterministic, single-threaded native arena.
        try (Arena arena = Arena.ofConfined()) {
            // Allocate native memory for an array of 5 integers (5 * 4 = 20 bytes)
            MemorySegment segment = arena.allocate(ValueLayout.JAVA_INT, 5);
            System.out.println("Allocated Native Memory Segment size: " + segment.byteSize() + " bytes");

            // Write values into native off-heap memory
            for (int i = 0; i < 5; i++) {
                segment.setAtIndex(ValueLayout.JAVA_INT, i, (i + 1) * 10);
            }

            // Read values back from native memory
            System.out.print("Native Segment Values: ");
            for (int i = 0; i < 5; i++) {
                int value = segment.getAtIndex(ValueLayout.JAVA_INT, i);
                System.out.print(value + " ");
            }
            System.out.println();
        } // Arena closes here: native memory is immediately, deterministically freed!

        System.out.println("Arena closed: Native off-heap memory deterministically deallocated.");
    }
}
```

#### Actual Verified Output:
```text
=== 1. Off-Heap Memory via Direct ByteBuffer ===
Is Direct Buffer off-heap? true
Capacity: 1024 bytes
DirectBuffer Read: int=42, long=999999999

=== 2. Foreign Function & Memory (FFM) API ===
Allocated Native Memory Segment size: 20 bytes
Native Segment Values: 10 20 30 40 50 
Arena closed: Native off-heap memory deterministically deallocated.
```

#### Line-by-Line Explanation:
- In Part 1, `ByteBuffer.allocateDirect(1024)` calls native `os::malloc` to allocate 1 KB outside the Java heap. Memory cleanup is lazy and non-deterministic, tied to phantom references.
- In Part 2, `Arena.ofConfined()` creates a native memory arena.
- `arena.allocate(ValueLayout.JAVA_INT, 5)` allocates exactly 20 bytes of native off-heap memory with guaranteed 4-byte hardware alignment.
- `segment.setAtIndex()` and `segment.getAtIndex()` perform bounds-checked native pointer reads and writes. If you access index 5, it throws `IndexOutOfBoundsException`—it does NOT crash the JVM!
- When the `try-with-resources` block exits, `arena.close()` executes. The native memory is **immediately and deterministically freed** back to the operating system.

---

## 7. Gotchas and Traps

1. **Direct ByteBuffer Native Memory Leak**:
   - `ByteBuffer.allocateDirect()` does NOT free memory when it goes out of scope. It relies on a `Cleaner` phantom reference.
   - If heap memory is large and unused, the JVM will not run GC. Thousands of uncollected DirectByteBuffers can exhaust host RAM, causing an OS OOM kill without ever triggering a Java heap GC!
   - *Fix*: Use the FFM API (`Arena.ofConfined()`) for deterministic `close()` deallocation.

2. **The "Use-After-Free" Protection in FFM**:
   - If you close an `Arena` and then attempt to read from a `MemorySegment` allocated by that arena:
     ```java
     arena.close();
     segment.get(ValueLayout.JAVA_INT, 0); // Throws IllegalStateException!
     ```
   - The FFM API checks temporal safety: it throws `IllegalStateException: Already closed`, completely preventing the silent memory corruption bugs common in C.

3. **`sun.misc.Unsafe` Deprecation Warnings in Java 23/24+**:
   - Running code that uses `Unsafe.allocateMemory()` or `Unsafe.objectFieldOffset()` now emits loud JVM console warnings:
     `WARNING: A terminally deprecated method in sun.misc.Unsafe has been called`.
   - In Java 25, these methods are scheduled to throw `UnsupportedOperationException` by default.

---

## 8. Version Evolution (Java 8 to 25)

- **[Java 8]**: JNI and `sun.misc.Unsafe` were the only ways to access off-heap memory and hardware atomics.
- **[Java 9]**:
  - `VarHandle` introduced to replace `Unsafe` memory ordering and CAS primitives.
  - Strong module encapsulation blocked access to internal packages without `--add-opens`.
- **[Java 14–21]**:
  - Project Panama evolved through incubating and preview JEPs (JEP 412, JEP 419, JEP 434, JEP 442).
- **[Java 22 (LTS)]**:
  - **Foreign Function & Memory (FFM) API was finalized (JEP 454)** as a permanent standard feature in package `java.lang.foreign`.
- **[Java 23 / 24 / 25]**:
  - **JEP 471 (Deprecate the Memory-Access Methods in `sun.misc.Unsafe` for Removal)**: Begins phased degradation of `Unsafe`, directing all enterprise libraries to migrate to `VarHandle` and FFM `MemorySegment`.

---

## 9. Production Reality

### When is Native Memory / FFM Access Justified?

1. **Large In-Memory Caches (> 100 GB)**:
   - Storing 500 GB of cache entries inside the Java heap creates massive GC scanning overhead.
   - Storing entries off-heap via FFM `MemorySegment` allows a service to hold 500 GB of data while keeping the Java heap tiny (4 GB), completely insulating the application from GC pauses.
2. **High-Performance Network IO (Netty / Aeron)**:
   - Sockets read data into native kernel buffers. Using off-heap memory segments allows **Zero-Copy Transfers**: network data moves directly from the NIC hardware into native memory without copying bytes across the JNI heap boundary.
3. **Hardware Acceleration (Machine Learning / Cryptography)**:
   - Calling native SIMD libraries (Intel MKL, CUDA, OpenSSL) for tensor multiplication and cryptographic signing.

---

## 10. Trade-Offs and Decision Guide

### JNI vs FFM API vs Pure Java

| Dimension | Legacy JNI | Modern FFM API (Java 22+) | Pure Java SE |
|---|---|---|---|
| **C Glue Code Required** | Yes (Must write `.c` and compile `.so`/`.dll`). | **No**. Pure Java interfaces. | None. |
| **Memory Safety** | Zero. Buffer overflows crash the JVM (`SIGSEGV`). | **Enforced**. Spatial and temporal bounds checks. | 100% memory safe. |
| **Deallocation** | Manual C `free()`. Prone to leaks. | **Deterministic** (`try-with-resources` on `Arena`). | Managed automatically by GC. |
| **Transition Overhead** | High (50–100 ns register save/restore). | **Low** (JIT can inline native downcalls). | Zero transition cost. |
| **Portability** | Low (Must compile native binaries per OS/Arch). | High (Dynamic linking to system libraries). | Universal (Runs anywhere). |
| **Recommendation** | **Legacy only**. Do not write new JNI code. | **Preferred for native interop and off-heap**. | **Default for 95% of business logic**. |

---

## 11. Interview Q&A Bank

### Warm-Up (4 Questions)

#### Q1: What is the primary difference between on-heap memory and off-heap memory in Java?
- **60-Second Spoken Answer**:
  "On-heap memory is physical RAM allocated and managed by the Java Virtual Machine. All standard Java objects instantiated with `new` reside on the heap, and their lifecycle is managed automatically by the Garbage Collector. Off-heap memory is physical RAM allocated outside the JVM's managed heap, directly from the host operating system via native calls like `malloc()`. Off-heap memory is completely invisible to the Garbage Collector, meaning it generates zero GC pause overhead, but it requires explicit programmatic lifecycle management to avoid native memory leaks."
- **Follow-Up**: How does an application allocate off-heap memory in Java 21+?
  - *Answer*: Using `ByteBuffer.allocateDirect()` or the modern FFM API `Arena.ofConfined().allocate()`.

#### Q2: What is the Foreign Function & Memory (FFM) API, and what JEP finalized it?
- **60-Second Spoken Answer**:
  "The Foreign Function & Memory (FFM) API is a modern, pure-Java framework developed under Project Panama that allows Java programs to interoperate with code and data outside the JVM. It was finalized as a standard Java SE feature in Java 22 via **JEP 454**. The FFM API enables Java code to safely allocate, access, and manage off-heap native memory using `MemorySegment` and `Arena`, and call foreign native C libraries directly using `Linker` and `SymbolLookup` without writing any JNI C glue code."
- **Follow-Up**: What module contains the FFM API?
  - *Answer*: `java.base` under package `java.lang.foreign`.

#### Q3: Why is the OpenJDK team deprecating `sun.misc.Unsafe`?
- **60-Second Spoken Answer**:
  "`sun.misc.Unsafe` was never intended to be a public API; it was an internal implementation detail of the JDK. It provides unrestricted, unchecked access to raw physical memory addresses and object layouts. A single out-of-bounds pointer read or invalid offset calculation in `Unsafe` crashes the entire operating system process with a native core dump (`SIGSEGV`), bypassing all Java security checks and exception handlers. The OpenJDK team is phasing it out (JEP 471) because safe, high-performance standard replacements now exist: `VarHandle` for atomic memory operations, and the FFM API for off-heap memory management."
- **Follow-Up**: What happens in Java 23+ if code calls memory-access methods on `Unsafe`?
  - *Answer*: The JVM issues runtime deprecation warnings, and flags are provided to restrict access before complete removal.

#### Q4: What is the difference between `Arena.ofConfined()` and `Arena.ofShared()` in the FFM API?
- **60-Second Spoken Answer**:
  "`Arena.ofConfined()` creates a memory arena that is strictly confined to the single thread that allocated it. Only the owner thread can read, write, or close the allocated memory segments. Because it has no multi-threaded concurrency, it has the highest performance and lowest overhead. `Arena.ofShared()` creates a thread-safe arena where memory segments can be accessed concurrently by multiple threads. Closing a shared arena is coordinated safely across threads using JVM safepoints or handshakes to ensure no thread is reading memory at the moment of deallocation."
- **Follow-Up**: Which arena type should you use inside a standard try-with-resources block?
  - *Answer*: `Arena.ofConfined()` is ideal for deterministic, single-threaded scoped tasks.

---

### Intermediate (6 Questions)

#### Q5: What is the performance overhead of traditional JNI, and why does FFM execute faster?
- **60-Second Spoken Answer**:
  "Traditional JNI incurs significant overhead:
  1. It requires crossing the Java-to-native execution boundary, forcing the JVM to switch thread states and synchronize safepoints.
  2. Data passed across JNI must often be copied or pinned to prevent the GC from relocating the underlying heap array during the native call.
  3. The C2 JIT compiler cannot inline C functions called through JNI function pointers.
  The **FFM API** minimizes this overhead: downcalls to native functions use optimized `MethodHandle` invocations compiled directly by C2 into native machine code. It supports direct memory segments without copying, and JIT compiler intrinsics can inline native memory reads and writes directly into CPU instructions."
- **Follow-Up**: Can the FFM API invoke C standard library functions like `strlen` or `qsort`?
  - *Answer*: Yes, directly by looking up symbols via `Linker.nativeLinker().defaultLookup().find("strlen")`.

#### Q6: How does the FFM API guarantee "Spatial Safety" and "Temporal Safety"?
- **60-Second Spoken Answer**:
  "The FFM API guarantees safety through two fundamental rules:
  1. **Spatial Safety (Bounds Checking)**: A `MemorySegment` has a strict size boundary (`byteSize()`). Any attempt to read or write beyond that boundary throws `IndexOutOfBoundsException` in Java instead of corrupting neighboring memory or triggering a native segmentation fault.
  2. **Temporal Safety (Lifetime Checking)**: A `MemorySegment` is bound to the lifecycle of an `Arena`. Once `arena.close()` is called, the memory is deallocated, and any subsequent attempt to access that segment throws `IllegalStateException: Already closed`. This mathematically eliminates the classic C 'use-after-free' security vulnerability."
- **Follow-Up**: What happens if an application thread attempts to close a Confined Arena from another thread?
  - *Answer*: It throws `WrongThreadException`.

#### Q7: Why do Direct ByteBuffers sometimes cause OutOfMemoryErrors when Java heap usage is low?
- **60-Second Spoken Answer**:
  "Direct ByteBuffers (`ByteBuffer.allocateDirect()`) allocate memory in native off-heap RAM via `malloc()`. The Java heap object itself is merely a tiny 64-byte wrapper holding a native memory address pointer. Deallocation of the off-heap native memory relies on a `Cleaner` phantom reference, which only runs when the Java heap wrapper object is garbage collected. If the application allocates large native buffers (e.g. 100 MB each) but allocates very few heap objects, the Java heap never becomes full. Because heap pressure is low, the JVM does not trigger a garbage collection, leaving the native memory uncollected until `-XX:MaxDirectMemorySize` is breached, throwing `OutOfMemoryError: Direct buffer memory`."
- **Follow-Up**: How do you tune the maximum direct memory allocation in the JVM?
  - *Answer*: Use `-XX:MaxDirectMemorySize=<size>` (e.g. `-XX:MaxDirectMemorySize=2g`).

#### Q8: How did frameworks like Netty replace `sun.misc.Unsafe` in modern Java versions?
- **60-Second Spoken Answer**:
  "Netty historically used `Unsafe` to implement fast pooled ByteBuf allocators, read socket buffers directly off-heap, and perform fast atomic operations. When Java 9 introduced strong encapsulation and Java 22 finalized the FFM API, Netty implemented modular abstraction layers:
  1. For atomic field updates and memory fences, Netty migrated to standard **`VarHandle`** APIs.
  2. For off-heap memory management and platform native access, modern Netty versions support native memory backends backed by **`java.lang.foreign.MemorySegment`** and `Arena`.
  This allows Netty to run on modern Java runtimes without requiring dangerous `--add-opens` flags."
- **Follow-Up**: What flag is required in Java 17+ to allow libraries to access internal Unsafe APIs if not migrated?
  - *Answer*: `--add-opens java.base/sun.misc=ALL-UNNAMED`.

#### Q9: What is the difference between a Downcall and an Upcall in the FFM API?
- **60-Second Spoken Answer**:
  "In the Foreign Function & Memory API:
  - A **Downcall** is an invocation originating in Java code that calls a foreign native C function (for example, Java calling the C standard library `printf()` or `malloc()`). It is created using `Linker.downcallHandle()`.
  - An **Upcall** is an invocation originating in foreign native C code that calls back into a Java method (for example, passing a Java comparator lambda as a function pointer callback to the C standard library `qsort()` function). It is created using `Linker.upcallStub()`."
- **Follow-Up**: Does an upcall stub require memory management?
  - *Answer*: Yes. The upcall stub is allocated inside an `Arena` and is freed when the arena closes.

#### Q10: How does `MemorySegment.ofArray()` bridge on-heap and off-heap memory?
- **60-Second Spoken Answer**:
  "The FFM API unifies on-heap and off-heap memory under the same `MemorySegment` abstraction. `MemorySegment.ofArray(new int[100])` wraps a standard Java on-heap primitive array into a memory segment. The developer can write unified algorithms (such as vector mathematical transformations or serialization routines) that operate on `MemorySegment` pointers without knowing or caring whether the underlying bytes reside on the Java heap or in off-heap native memory. If the segment is on-heap, bounds checks still apply, but memory management is handled by the garbage collector."
- **Follow-Up**: Can you call `arena.close()` on a segment created from `MemorySegment.ofArray()`?
  - *Answer*: No. On-heap array segments are backed by the JVM heap lifecycle, not an explicit native Arena.

---

### Senior / Staff / Architect (5 Questions)

#### Q11: Under what precise architectural constraints would you mandate off-heap memory over the standard Java heap in enterprise design?
- **60-Second Spoken Answer**:
  "I mandate off-heap memory strictly when three constraints intersect:
  1. **Massive In-Memory Dataset Size**: The dataset exceeds 64 GB to multiple terabytes (e.g. in-memory databases, large graph computing, high-capacity key-value caches). Keeping this volume on the Java heap causes massive GC metadata overhead and long compaction pauses.
  2. **Zero-Copy Network / Disk IO**: The application streams high-frequency data from network sockets directly to disk (e.g. Kafka, Netty, high-throughput trading gateways). Using off-heap buffers allows direct DMA (Direct Memory Access) transfers without copying bytes between the native kernel and the Java heap.
  3. **Process Restart Survival / Memory-Mapped Files**: Storing data off-heap via memory-mapped files (`MemorySegment.mapFile`) allows cached data to survive JVM process crashes and restarts without reloading from a database."
- **Follow-Up**: What is the primary operational penalty of off-heap memory?
  - *Answer*: Memory is hidden from standard heap monitoring tools (`jmap`, GC logs); diagnosing leaks requires Native Memory Tracking (NMT) and OS-level profiling tools.

#### Q12: Walk me through using the FFM API to invoke a native C library function (e.g. `strlen`) from pure Java code.
- **60-Second Spoken Answer**:
  "The implementation requires four steps:
  ```java
  // 1. Obtain native Linker and search for the symbol in the default C library
  Linker linker = Linker.nativeLinker();
  SymbolLookup stdlib = linker.defaultLookup();
  MemorySegment strlenAddress = stdlib.find("strlen").orElseThrow();

  // 2. Define the FunctionDescriptor (returns long, accepts pointer address)
  FunctionDescriptor descriptor = FunctionDescriptor.of(ValueLayout.JAVA_LONG, ValueLayout.ADDRESS);

  // 3. Create a strongly typed MethodHandle
  MethodHandle strlenHandle = linker.downcallHandle(strlenAddress, descriptor);

  // 4. Allocate a native string in an Arena and invoke the MethodHandle
  try (Arena arena = Arena.ofConfined()) {
      MemorySegment nativeString = arena.allocateFrom("Core Java Mastery");
      long length = (long) strlenHandle.invokeExact(nativeString);
      System.out.println("String length from C: " + length); // 17
  }
  ```
  This executes at native C speeds without compiling any C glue code."
- **Follow-Up**: What happens if you pass an incorrect argument type to `invokeExact`?
  - *Answer*: It throws `WrongMethodTypeException` at compile or invocation time, ensuring strict type safety.

#### Q13: Explain how `sun.misc.Unsafe` was used to achieve high-speed object serialization, and how modern Java provides a safe alternative.
- **60-Second Spoken Answer**:
  "Historically, high-speed serialization frameworks (Kryo, FST) used `Unsafe.allocateInstance(Class)` to instantiate objects **without calling any constructor**. They then calculated field memory offsets using `Unsafe.objectFieldOffset(Field)` and used raw pointer writes (`Unsafe.putInt`, `Unsafe.putObject`) to inject field values directly into memory, bypassing constructor invariants, encapsulation, and access checks.
  In modern Java, this is replaced by:
  1. **Method Handles & VarHandles**: Providing fast, reflective, type-checked field access with direct native JIT intrinsic performance.
  2. **Records & Canonical Constructors**: Modern serialization frameworks leverage records and constructor method handles, preserving class invariants while maintaining high throughput."
- **Follow-Up**: Why is bypassing constructors considered dangerous in enterprise security?
  - *Answer*: It allows attackers to instantiate invalid or partially initialized objects that violate business invariants (e.g. creating a `SecurityContext` with a null authentication token).

#### Q14: How does JEP 471 restrict `sun.misc.Unsafe` across its phased deprecation roadmap?
- **60-Second Spoken Answer**:
  "JEP 471 outlines a phased, multi-release deprecation plan for the memory-access methods in `sun.misc.Unsafe`:
  - **Phase 1 (Java 23)**: All memory-access methods in `Unsafe` are marked `@Deprecated(forRemoval = true)`. Invoking them emits a runtime warning on the console.
  - **Phase 2 (Java 24 / 25)**: Warnings are elevated, and the default CLI flag `--sun-misc-unsafe-memory-access=deny` is introduced. Calling memory methods throws an `UnsupportedOperationException` unless explicitly overridden via command line flags.
  - **Phase 3 (Future)**: The memory access methods are permanently removed from `sun.misc.Unsafe`, leaving only a stub or completely deleting the class.
  This forces all enterprise libraries to transition to `VarHandle` and the FFM API."
- **Follow-Up**: Does JEP 471 deprecate the entire `Unsafe` class immediately?
  - *Answer*: No, it specifically targets the on-heap and off-heap memory-access methods. Other internal JVM methods will be retired in subsequent steps.

#### Q15: What is the risk of using JNI with Garbage Collectors like ZGC or Shenandoah?
- **60-Second Spoken Answer**:
  "In modern concurrent garbage collectors (ZGC, Shenandoah), the GC moves and evacuates objects *while application threads are running*.
  When Java passes a heap object pointer into native C code via JNI (e.g. `GetPrimitiveArrayCritical`), the JVM must **pin** the object or the entire memory region in place to prevent the GC from relocating the memory while the C function is reading it.
  In single-generation or regional collectors, pinning a region disrupts concurrent evacuation: if multiple threads pin regions, the concurrent GC stalls, causing **allocation stalls** and severe latency spikes. The FFM API eliminates this hazard by encouraging off-heap memory allocations (`MemorySegment`) that never reside on the GC-managed heap, allowing native execution to proceed with zero GC interference."
- **Follow-Up**: How does the FFM API handle passing heap arrays to native code without pinning?
  - *Answer*: The FFM API copies the required heap slice into an off-heap temporary memory segment, ensuring the garbage collector remains completely free to move heap objects.

#### Q16: What is MemoryLayout in the FFM API, and how do you model and access a native C struct with automatic alignment in pure Java?
- **60-Second Spoken Answer**:
  "`MemoryLayout` is the FFM API's declarative schema language for describing the binary memory footprint of native data.
  Instead of error-prone manual byte-offset calculations, `MemoryLayout.structLayout()` groups member layouts:
  ```java
  StructLayout pointLayout = MemoryLayout.structLayout(
      ValueLayout.JAVA_INT.withName("x"),
      ValueLayout.JAVA_INT.withName("y")
  );
  ```
  To read and write fields, you extract a strongly-typed `VarHandle` using path elements:
  `VarHandle xHandle = pointLayout.varHandle(MemoryLayout.PathElement.groupElement("x"));`
  `xHandle.set(segment, 0L, 100);`
  The layout automatically computes platform-specific member byte offsets and hardware alignment padding according to the CPU ABI, guaranteeing correct memory alignment and eliminating manual pointer offset bugs."
- **Follow-Up**: How does `MemoryLayout` model C unions or arrays?
  - *Answer*: Using `MemoryLayout.unionLayout()` for overlapping union memory, and `MemoryLayout.sequenceLayout(elementCount, elementLayout)` for C arrays.

#### Q17: How do you design a 100+ GB off-heap cache in modern Java 22+ using FFM MemorySegment, and why does this eliminate the 2 GB limit of ByteBuffer?
- **60-Second Spoken Answer**:
  "Legacy `ByteBuffer` models capacity and indices using 32-bit signed integers (`int`), creating a hard physical ceiling of $2^{31}-1$ bytes (approx 2.14 GB) per buffer. Caching 128 GB required managing dozens of fragmented buffers with complex modulus index math.
  The **FFM API eliminates this completely** by modeling segment byte sizes and offsets with 64-bit `long`:
  1. **Allocation**: Create a shared arena and allocate a single contiguous 128 GB native segment:
     `try (Arena arena = Arena.ofShared()) { MemorySegment bigStore = arena.allocate(128L * 1024 * 1024 * 1024); }`
  2. **Partitioning via Slicing**: Carve out fixed-size blocks (e.g. 4 KB per cached item) using `bigStore.asSlice(offset, 4096)`. `asSlice()` creates a lightweight sub-window view with zero memory copying.
  3. **Concurrency**: Multiple worker threads read and write to distinct slices concurrently with full hardware memory speed.
  4. **GC Immunity**: The entire 128 GB dataset resides outside the JVM heap, reducing GC pause times from seconds down to sub-millisecond levels."
- **Follow-Up**: What happens to the 128 GB native memory when the application shuts down?
  - *Answer*: Closing the `Arena` immediately unmaps and frees all 128 GB of native RAM back to the operating system deterministically.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Use-After-Free in FFM API

```java
import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;

public class FFMLifecyclePuzzle {
    public static void main(String[] args) {
        MemorySegment segment;
        try (Arena arena = Arena.ofConfined()) {
            segment = arena.allocate(ValueLayout.JAVA_INT, 1);
            segment.set(ValueLayout.JAVA_INT, 0, 99);
        }

        // Attempting to read value after arena is closed
        int val = segment.get(ValueLayout.JAVA_INT, 0);
        System.out.println("Value: " + val);
    }
}
```

#### What happens when this program runs?
<details>
<summary><b>Solution</b></summary>

**Output**: Throws `java.lang.IllegalStateException: Already closed`

**Explanation**:
The FFM API enforces **Temporal Safety**.
The memory segment is bound to the lifecycle of the `Arena`. When the `try-with-resources` block completes, `arena.close()` is invoked, immediately deallocating the underlying native memory.
Any subsequent read or write to `segment` detects that the owning arena has been closed and throws an `IllegalStateException` in Java. In C, this would be an undefined "use-after-free" bug that corrupts memory; in Java FFM, it is a safe, guaranteed exception.
</details>

---

### Exercise 2: Off-Heap Direct Buffer Memory Leak

```java
import java.nio.ByteBuffer;

public class DirectBufferLeakSimulator {
    public static void main(String[] args) {
        while (true) {
            // Allocate 10 MB off-heap direct buffer on every iteration
            ByteBuffer buffer = ByteBuffer.allocateDirect(10 * 1024 * 1024);
            buffer.putInt(0, 123);
        }
    }
}
```

#### When run with `-Xmx4g -XX:MaxDirectMemorySize=100m`, what happens, and why?
<details>
<summary><b>Solution</b></summary>

**Output**: Crashes with `java.lang.OutOfMemoryError: Direct buffer memory`

**Explanation**:
Each iteration allocates 10 MB of native memory outside the Java heap.
The Java heap object `buffer` is tiny (~64 bytes). Because `-Xmx4g` provides plenty of heap space, the JVM never triggers a Young or Full GC.
Because no GC runs, the `Cleaner` phantom references for the old `ByteBuffer` wrappers are never processed.
Once the total allocated native memory reaches 100 MB (`-XX:MaxDirectMemorySize=100m`), the JVM rejects the next allocation and throws `OutOfMemoryError: Direct buffer memory`.
</details>

---

### Exercise 3: Unsafe Memory Segmentation Fault

```java
// Hypothetical legacy Unsafe code
long address = unsafe.allocateMemory(4); // Allocate 4 bytes
unsafe.putInt(address, 42);
unsafe.freeMemory(address); // Free memory

// Accessing memory after free
int value = unsafe.getInt(address + 1_000_000_000L); // Arbitrary invalid address
```

#### What happens to the Java program?
<details>
<summary><b>Solution</b></summary>

**Output**: The entire JVM process crashes immediately with a native core dump:
`# A fatal error has been detected by the Java Runtime Environment: SIGSEGV (0xb) at pc=...`

**Explanation**:
`sun.misc.Unsafe` performs zero bounds checking and zero lifetime verification. Attempting to dereference an arbitrary or freed memory address triggers an OS hardware page fault (SIGSEGV on Linux/macOS, Access Violation on Windows). The operating system kernel terminates the entire JVM process immediately. No Java `try-catch` block can catch it! This illustrates why `Unsafe` is being removed.
</details>

---

### Exercise 4: Cross-Thread Access on a Confined Arena

A developer creates a high-performance off-heap worker pool:

```java
import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;

public class ConfinedArenaWorkerPuzzle {
    public static void main(String[] args) throws Exception {
        try (Arena arena = Arena.ofConfined()) {
            MemorySegment segment = arena.allocate(ValueLayout.JAVA_INT, 10);
            segment.setAtIndex(ValueLayout.JAVA_INT, 0, 42);

            // Pass segment to background worker thread
            Thread worker = new Thread(() -> {
                int value = segment.getAtIndex(ValueLayout.JAVA_INT, 0);
                System.out.println("Worker read: " + value);
            });

            worker.start();
            worker.join();
        }
    }
}
```

#### What happens when this program executes?
<details>
<summary><b>Solution</b></summary>

**Output**: The background thread crashes with:
```text
Exception in thread "Thread-0" java.lang.WrongThreadException: Confined arena accessed from another thread
```

**Explanation**:
1. `Arena.ofConfined()` creates an arena that is strictly bound to the thread that called `allocate()` (the `main` thread).
2. The FFM runtime records the owning `Thread` inside the arena's memory scope.
3. When the worker thread calls `segment.getAtIndex()`, the FFM runtime verifies that `Thread.currentThread() == scope.ownerThread()`.
4. Because the caller is `Thread-0`, the check fails, throwing `WrongThreadException`. This guarantees thread confinement with zero locks or synchronization overhead on the main thread!
5. **The Fix**: If memory must be shared across threads, allocate using **`Arena.ofShared()`** instead.
</details>

---

### Exercise 5: Zero-Copy Slicing and In-Place Mutation

Predict the output of the following memory segment slicing code:

```java
import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;

public class SegmentSlicingPuzzle {
    public static void main(String[] args) {
        try (Arena arena = Arena.ofConfined()) {
            // Allocate 16 bytes off-heap (holds two 8-byte longs)
            MemorySegment parent = arena.allocate(16);
            parent.setAtIndex(ValueLayout.JAVA_LONG, 0, 100L);
            parent.setAtIndex(ValueLayout.JAVA_LONG, 1, 200L);

            // Create a sub-window view over the second long (bytes 8..15)
            MemorySegment slice = parent.asSlice(8, 8);
            System.out.println("Slice size: " + slice.byteSize());

            // Mutate offset 0 of the slice
            slice.set(ValueLayout.JAVA_LONG, 0, 999L);

            // Read from the parent segment at byte offset 8
            long parentVal = parent.get(ValueLayout.JAVA_LONG, 8);
            System.out.println("Parent at offset 8: " + parentVal);
            System.out.println("Values match: " + (parentVal == 999L));
        }
    }
}
```

#### What does this program print?
<details>
<summary><b>Solution</b></summary>

**Output**:
```text
Slice size: 8
Parent at offset 8: 999
Values match: true
```

**Explanation**:
`parent.asSlice(offset, newSize)` does **not** copy memory bytes or allocate a new native memory block.
It merely creates a new `MemorySegment` view that points directly to `parent.address() + offset` with a clamped spatial boundary (`newSize = 8`).
Because both `slice` and `parent` point to the identical physical off-heap RAM addresses, mutating `slice` at offset 0 immediately alters the physical memory read by `parent` at offset 8!
</details>

---

## 13. Common Wrong Answers

1. **"JNI is faster than pure Java because C is always faster than Java."**
   - *Correction*: For small methods, JNI is significantly **slower** than pure Java due to the thread state transition overhead, inability of the JIT to inline C functions, and array copying penalties. JNI only wins for massive, computationally heavy algorithms (e.g. matrix multiplication) that run for hundreds of milliseconds per call.
2. **"`sun.misc.Unsafe` memory is managed by the Java Garbage Collector."**
   - *Correction*: Memory allocated via `Unsafe.allocateMemory()` is completely outside the JVM heap and is 100% invisible to the Garbage Collector. It must be manually freed via `Unsafe.freeMemory()`, or it leaks permanently until process termination.
3. **"The Foreign Function & Memory (FFM) API requires installing gcc and writing C wrapper files."**
   - *Correction*: FFM requires **zero C code**. You write 100% pure Java code using `Linker`, `FunctionDescriptor`, and `MethodHandle` to bind directly to pre-compiled native shared libraries (`.so`, `.dylib`, `.dll`).
4. **"`ByteBuffer.allocateDirect()` frees native memory as soon as the reference goes out of scope."**
   - *Correction*: It frees memory only when its `Cleaner` phantom reference is enqueued and processed during a Java GC cycle, which may take minutes or hours if heap pressure is low.
5. **"You can catch a `SIGSEGV` crash from native code using `catch (Throwable t)` in Java."**
   - *Correction*: A hardware segmentation fault kills the OS process at the kernel level. It is not a Java exception and cannot be caught.

---

## 14. Revision Box

```text
================================================================================
                    JNI, FFM API & UNSAFE SUMMARY
================================================================================
1. JNI HAZARDS:
   - Requires C/C++ glue code. Heavy thread state transition overhead (50-100 ns).
   - Array pinning prevents GC compaction. Pointer errors cause native SIGSEGV crashes.
2. SUN.MISC.UNSAFE RETIREMENT (JEP 471):
   - Fast but lethal: raw pointer math, no bounds checks, crashes JVM.
   - Phased out in Java 23/24+. Migrating to VarHandle (CAS) and FFM API (Off-heap).
3. FOREIGN FUNCTION & MEMORY (FFM) API (JAVA 22+ FINAL, JEP 454):
   - Pure Java native access: Linker, SymbolLookup, MethodHandle. No C code required!
   - Spatial Safety: Bounds checks prevent buffer overflows (IndexOutOfBoundsException).
   - Temporal Safety: Arena lifecycles prevent use-after-free (IllegalStateException).
4. ARENA LIFECYCLES:
   - ofConfined(): Single-threaded, deterministic close() deallocation.
   - ofShared(): Multi-threaded, deterministic close() deallocation.
   - ofAuto(): Garbage-collector managed native memory.
================================================================================
```

### Rapid-Fire 10-Item Recall Checklist
1. **FFM Purpose (JEP 454)**: Pure-Java, type-safe replacement for legacy JNI and `sun.misc.Unsafe` finalized in Java 22.
2. **The 4 Pillars**: `MemorySegment` (spatial memory), `MemoryLayout` (binary schema), `Arena` (temporal lifecycle), and `Linker` (C calling convention).
3. **Spatial Bounds Safety**: Reads/writes verify $0 \le \text{offset} + \text{size} \le \text{byteSize()}$, throwing `IndexOutOfBoundsException` rather than crashing.
4. **Temporal Lifetime Safety**: Accessing memory after `arena.close()` throws `IllegalStateException: Already closed`, preventing use-after-free exploits.
5. **Confined vs Shared**: `Arena.ofConfined()` is single-threaded and fastest (throws `WrongThreadException` across threads); `Arena.ofShared()` is thread-safe.
6. **Zero-C Native Calls**: `Linker.nativeLinker().downcallHandle(...)` compiles C functions into directly inlinable Java `MethodHandle`s without C glue code.
7. **Breaking the 2 GB Limit**: `MemorySegment` uses 64-bit `long` offsets, allowing multi-terabyte off-heap allocations unlike 32-bit `ByteBuffer`.
8. **Zero-Copy Slicing**: `segment.asSlice(offset, size)` creates a sub-window view over physical memory without allocating or copying bytes.
9. **Unsafe Retirement (JEP 471)**: Memory-access methods in `sun.misc.Unsafe` are deprecated for removal across Java 23/24+.
10. **VarHandle Migration**: High-performance CAS and volatile memory operations migrate from `Unsafe` to standard `java.lang.invoke.VarHandle`.

---

## 15. Sources

- **OpenJDK JEPs**:
  - [JEP 454: Foreign Function & Memory API](https://openjdk.org/jeps/454) (Java 22 LTS).
  - [JEP 471: Deprecate the Memory-Access Methods in sun.misc.Unsafe for Removal](https://openjdk.org/jeps/471) (Java 23 / 24).
  - [JEP 193: Variable Handles](https://openjdk.org/jeps/193) (Java 9).
- **Official Documentation**:
  - [Java SE 22 `java.lang.foreign` Package Specification](https://docs.oracle.com/en/java/javase/22/docs/api/java.base/java/lang/foreign/package-summary.html).
  - Oracle Java Native Interface (JNI) Specification.
