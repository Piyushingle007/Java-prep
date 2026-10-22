# 70: Rapid-Fire 300 Questions & Answers (Senior/Staff Level)

## 1. Title and Metadata Block
- **Topic**: 300 Rapid-Fire Core Java Technical Questions with Crisp 2-Line Answers
- **Module**: `08-interview-drills`
- **Difficulty**: Senior / Staff / Architect
- **Estimated Study Time**: 120 minutes
- **Java Versions Covered**: `[Java 8]` through `[Java 25]`

---

## 2. Structure & How to Use This Drill
This rapid-fire bank is designed for rapid memory recall and warmup before high-intensity technical phone screens and rounds. Each question contains a high-density, 2-line answer that directly answers the interviewer's question without hesitation or fluff.

---

## Module 01: JVM Internals (Q1–Q40)
1. **What is the difference between JDK, JRE, and JVM?**
   - *Answer*: JVM executes bytecode; JRE provides JVM plus standard core runtime libraries; JDK provides JRE plus development tools (`javac`, `jcmd`, `jdb`). In Java 11+, standard JRE distributions were discontinued in favor of modular `jlink` runtimes.
2. **What are the phases of Class Linking?**
   - *Answer*: Verification (checks bytecode adheres to JVM constraints), Preparation (allocates memory for static fields and initializes them to default zeros), and Resolution (maps symbolic references into direct memory references).
3. **What is the difference between `ClassNotFoundException` and `NoClassDefFoundError`?**
   - *Answer*: `ClassNotFoundException` is a checked exception thrown when dynamically loading a class via reflection (`Class.forName()`) fails to find the `.class` file. `NoClassDefFoundError` is an unchecked Error thrown when a class present at compile time is missing at runtime during linking/initialization.
4. **How does Parent Delegation work in ClassLoaders?**
   - *Answer*: When a ClassLoader receives a request to load a class, it delegates the search to its parent ClassLoader before attempting to find the class itself. This prevents untrusted classes from replacing core `java.lang` classes.
5. **What is Metaspace and how does it differ from PermGen?**
   - *Answer*: Metaspace (Java 8+) stores class metadata in off-heap native process memory, eliminating arbitrary PermGen out-of-memory errors. It resizes dynamically up to `-XX:MaxMetaspaceSize`.
6. **What is an Object Header in HotSpot 64-bit JVM?**
   - *Answer*: An object header consists of a 64-bit Mark Word (identity hashcode, GC age, lock state bits) and a Klass Word (pointer to metadata, 64-bit uncompressed or 32-bit compressed via Compressed OOPs).
7. **What is Compressed OOPs?**
   - *Answer*: Compressed Ordinary Object Pointers represent 64-bit heap addresses as 32-bit shifted offsets, enabling 32-bit pointer density and CPU cache efficiency on heaps up to 32 GB (`-XX:+UseCompressedOops`).
8. **What is Object Padding in Java?**
   - *Answer*: HotSpot aligns all objects on 8-byte boundaries. If object fields do not total a multiple of 8 bytes, padding bytes are appended to ensure 64-bit processor memory bus alignment.
9. **Explain the generational hypothesis.**
   - *Answer*: Most created objects die very young (over 90% become unreachable shortly after allocation). Splitting the heap into Young and Old generations allows GCs to collect short-lived garbage rapidly with low pause times.
10. **What is Card Marking in Garbage Collectors?**
    - *Answer*: A technique where the JVM marks bytes in a Card Table whenever an Old Generation object writes a reference to a Young Generation object, allowing Young GC to scan cross-generational references without scanning the entire Old Gen.
11. **What is the difference between Minor, Major, and Full GC?**
    - *Answer*: Minor GC reclaims Young Generation memory only. Major GC reclaims Old Generation memory. Full GC stops the entire world to compact and reclaim both Young and Old generations plus Metaspace.
12. **How does G1GC partition the heap?**
    - *Answer*: G1GC divides the heap into thousands of equal-sized non-contiguous regions (1MB to 32MB) dynamically assigned as Eden, Survivor, Old, or Humongous regions, targeting a user-defined pause target (`-XX:MaxGCPauseMillis`).
13. **What is a Humongous Object in G1GC?**
    - *Answer*: Any object whose size exceeds 50% of a G1 region size. Humongous objects are allocated directly into contiguous Old Gen regions and bypass standard Eden-survivor aging.
14. **How does ZGC achieve sub-millisecond pause times?**
    - *Answer*: ZGC performs object relocation, reference updating, and marking concurrently with application threads using load barriers and colored pointers, ensuring pauses stay under 1ms regardless of heap size.
15. **What is Generational ZGC in Java 21?**
    - *Answer*: JEP 439 enhances ZGC by splitting the heap into young and old generations while retaining concurrent colored-pointer marking, significantly reducing CPU overhead and allocation stall risks.
16. **What is Tiered Compilation?**
    - *Answer*: The JVM starts executing code via the interpreter, compiles hot methods quickly using C1 (Client compiler with basic profiling), and re-compiles ultra-hot methods using C2 (Server compiler with heavy aggressive optimizations).
17. **What is On-Stack Replacement (OSR)?**
    - *Answer*: A JIT optimization where a long-running interpreted loop inside a method is recompiled and swapped with optimized compiled machine code while the loop is actively executing.
18. **What is Method Inlining?**
    - *Answer*: A critical JIT C2 optimization that replaces a method call instruction with the actual body of the called method, eliminating call overhead and unlocking further dead-code elimination.
19. **What is Escape Analysis?**
    - *Answer*: JIT analysis that determines if an object allocated within a method escapes outside the method scope. If it does not escape, the JVM can allocate it on the stack (via scalar replacement) or eliminate synchronization locks.
20. **What is Scalar Replacement?**
    - *Answer*: When escape analysis proves an object does not escape, the compiler disassembles the object into its individual primitive fields (scalars) stored in CPU registers, avoiding heap allocation entirely.
21. **What is Biased Locking and why was it disabled in modern Java?**
    - *Answer*: A legacy lock optimization assuming a lock is only accessed by one thread. It was deprecated and disabled in Java 15 because revocations required expensive global Safepoint pauses on modern multicore CPUs.
22. **What is a JVM Safepoint?**
    - *Answer*: A point in program execution where all application threads pause cooperatively so the JVM can perform stop-the-world operations like GC pauses, thread dumps, or deoptimizations.
23. **What is AppCDS (Application Class Data Sharing)?**
    - *Answer*: A feature that pre-processes and dumps application class metadata into an archived shared memory file, allowing multiple JVM instances to map classes instantly and cut startup time by 50%+.
24. **How does GraalVM Native Image differ from standard OpenJDK?**
    - *Answer*: GraalVM uses Ahead-of-Time (AOT) compilation with closed-world assumptions to compile Java bytecode directly into a standalone OS binary with instant sub-10ms startup and tiny memory footprints, but without dynamic JIT optimizations.
25. **What is the command to capture a thread dump on modern Linux?**
    - *Answer*: `jcmd <PID> Thread.print` or `jstack <PID>`.
26. **What does `jstat -gcutil <PID> 1000` output?**
    - *Answer*: It prints real-time garbage collection statistics every second, showing percentage utilization of Eden, Survivor, Old Gen, Metaspace, and total GC count and pause duration.
27. **What is the difference between `jmap -dump:live,format=b,file=heap.hprof <PID>` and standard heap dump?**
    - *Answer*: The `live` flag forces a Full GC before capturing the heap dump, saving only reachable, non-garbage objects to keep the dump file size smaller and focused on active memory leaks.
28. **What causes `java.lang.OutOfMemoryError: Requested array size exceeds VM limit`?**
    - *Answer*: Attempting to allocate an array whose length exceeds the JVM limit (typically `Integer.MAX_VALUE - 2` due to object header storage constraints).
29. **What is a Memory Barrier (Fence) in HotSpot?**
    - *Answer*: A CPU instruction (e.g., `mfence`, `lock addl`) inserted by the compiler to prevent hardware CPU caches from reordering memory reads and writes across the barrier.
30. **What is the difference between Shallow Size and Retained Size?**
    - *Answer*: Shallow size is the bytes consumed by the object's own fields and header. Retained size is the sum of shallow sizes of all objects that would be garbage collected if this object were destroyed.
31. **What is String Deduplication in G1GC?**
    - *Answer*: An optimization (`-XX:+UseStringDeduplication`) where the GC scans the heap during pauses and makes duplicate `String` instances point to the same underlying `byte[]` value array, saving 15-25% heap memory.
32. **What is the default initial heap size and maximum heap size if unspecified?**
    - *Answer*: In modern container-aware OpenJDK, default initial heap is typically 1/64th of physical RAM, and max heap (`-Xmx`) defaults to 25% (1/4th) of container/host memory.
33. **What is Safepoint Bias / Long TTST?**
    - *Answer*: Time-To-Safepoint (TTST) is the delay between when a safepoint is requested and when the slowest application thread reaches a poll point (often delayed by uncounted loops).
34. **What is Compact Strings in Java 9+?**
    - *Answer*: Strings use `byte[]` instead of `char[]` with a 1-byte coder flag (`LATIN1` vs `UTF16`), halving String memory usage for ISO-8859-1 text.
35. **What is the difference between `-Xms` and `-Xmx`?**
    - *Answer*: `-Xms` sets the initial minimum heap allocation on startup; `-Xmx` sets the maximum allowable heap ceiling. In production servers, setting both equal prevents runtime heap resizing pauses.
36. **What happens during JIT Deoptimization?**
    - *Answer*: When an optimistic assumption made by C2 is invalidated at runtime (e.g., a new class is loaded violating monomorphic call site assumptions), the JVM discards compiled native code and transitions execution back to interpreted bytecode.
37. **What is a PhantomReference used for?**
    - *Answer*: It is enqueued only after the referenced object has been finalized and physically reclaimed by the GC, enabling safe post-mortem cleanup of off-heap native resources without object resurrection risks.
38. **What is the purpose of `Cleaner` (Java 9+)?**
    - *Answer*: A replacement for deprecated `Object.finalize()` that uses `PhantomReference` to manage native cleanup safely without blocking GC finalizer threads or risking resurrection.
39. **What is the difference between Class initialization and Class loading?**
    - *Answer*: Loading reads bytecode bytes into Metaspace. Initialization runs static initializers (`<clinit>`) and assigns static fields, occurring only upon first active use (e.g., `new`, static method call).
40. **What is the JVM flag to trace JIT compilation activity in real time?**
    - *Answer*: `-XX:+PrintCompilation`.

---

## Module 02: Language Fundamentals (Q41–Q80)
41. **Why is `String` immutable in Java?**
   - *Answer*: Security (safe parameter passing for network/file paths), Caching (String pool reuse and hashcode pre-computation), and Thread Safety (sharable without synchronization).
42. **What is the difference between `==` and `.equals()`?**
   - *Answer*: `==` compares reference memory addresses (identity) for objects, or raw values for primitives. `.equals()` evaluates semantic value equivalence defined by the class.
43. **What is the general contract of `hashCode()` when `equals()` is overridden?**
   - *Answer*: If two objects are equal according to `equals()`, they must produce the exact same integer `hashCode()`. If hashcodes are different, the objects are guaranteed unequal.
44. **What happens if you override `equals()` without overriding `hashCode()`?**
   - *Answer*: The object violates hash collection contracts. Storing and retrieving the object from a `HashMap` or `HashSet` fails because distinct instances land in different hash buckets.
45. **What is the range of values cached by `IntegerCache`?**
   - *Answer*: `-128` to `127` inclusive (configurable up to a higher limit via `-XX:AutoBoxCacheMax`).
46. **What is Autoboxing and Unboxing?**
   - *Answer*: The automatic conversion that the Java compiler makes between primitive types and their corresponding object wrapper classes (e.g., `int` to `Integer` via `valueOf`).
47. **What is a NullPointerException risk with unboxing?**
   - *Answer*: Unboxing a `null` wrapper object (e.g., `int x = (Integer) null;`) compiles cleanly but throws runtime `NullPointerException` when invoking `intValue()`.
48. **What does the `final` keyword mean on a class, method, and variable?**
   - *Answer*: A `final` class cannot be subclassed; a `final` method cannot be overridden; a `final` variable cannot have its reference or primitive value reassigned after initialization.
49. **Does declaring a reference variable `final` make the object immutable?**
   - *Answer*: No. It only prevents pointing the variable to a different heap instance. The internal mutable state of the referenced object can still be modified.
50. **What is the difference between `finally` and `finalize()`?**
   - *Answer*: `finally` is a language keyword ensuring cleanup code executes following a `try` block. `finalize()` is a deprecated method on `Object` historically invoked by the GC prior to memory reclamation.
51. **Can a `finally` block fail to execute?**
   - *Answer*: Yes, if `System.exit()` is invoked, the JVM crashes with a fatal signal (SIGKILL), the OS runs out of power, or an infinite loop occurs within `try`.
52. **What is Try-With-Resources (Java 7+)?**
   - *Answer*: A construct that automatically closes any resource implementing `AutoCloseable` at block exit in reverse order of declaration, avoiding suppressed exception masking.
53. **What is a Suppressed Exception?**
   - *Answer*: An exception thrown during resource cleanup (`close()`) that is attached via `addSuppressed()` to the primary exception thrown inside the `try` block rather than overwriting it.
54. **What is Type Erasure in Generics?**
   - *Answer*: The compile-time process where generic type parameters are replaced with their upper bounds (or `Object`) and necessary type casts are inserted, preserving backward binary compatibility with legacy pre-Java 5 JVMs.
55. **What is a Bridge Method?**
   - *Answer*: A synthetic method generated by the compiler to preserve subtyping polymorphism when a parameterized subclass overrides a method with an erased raw-type signature in its superclass.
56. **Explain PECS (Producer Extends, Consumer Super).**
   - *Answer*: Use `? extends T` when your generic collection produces (reads) items of type `T`. Use `? super T` when your collection consumes (writes) items of type `T`.
57. **Why can't you instantiate a generic array (`new T[10]`) in Java?**
   - *Answer*: Arrays are reified and covariant at runtime (they enforce type checks on every write), whereas generics are erased at compile time. Instantiating `new T[]` would violate array type safety.
58. **What is the difference between `List<Object>` and `List<?>`?**
   - *Answer*: You can insert an `Object` (or any subtype) into a `List<Object>`. `List<?>` is a wildcard list of an unknown type; you cannot add any non-null element to it.
59. **What is a Java Record (Java 16+)?**
   - *Answer*: A transparent, shallowly immutable data carrier class where the compiler automatically generates private final fields, canonical constructor, accessors, `equals`, `hashCode`, and `toString`.
60. **Can a Record extend another class?**
   - *Answer*: No. All records implicitly extend `java.lang.Record`, and Java does not support multiple class inheritance. Records can, however, implement interfaces.
61. **What is a Compact Constructor in a Record?**
   - *Answer*: A constructor declaration without parameter lists (`public Point { ... }`) used strictly for validation and defensive copies, where field assignments are implicitly handled at the end.
62. **What are Sealed Classes (Java 17+)?**
   - *Answer*: Classes or interfaces that restrict which other classes or interfaces may extend or implement them using the `permits` clause, enabling compile-time closed-world type hierarchies.
63. **What modifier must a subclass of a sealed class declare?**
   - *Answer*: Every permitted subclass must explicitly declare either `final`, `sealed`, or `non-sealed`.
64. **What is Pattern Matching for `switch` (Java 21+)?**
   - *Answer*: Enhances `switch` to test expressions against complex type patterns and extract scoped variables directly with compile-time exhaustiveness checking on sealed hierarchies without requiring `default`.
65. **What is Record Pattern deconstruction (Java 21+)?**
   - *Answer*: Deconstructs record components directly in `instanceof` or `switch` cases (e.g., `case Point(int x, int y)`), extracting inner values in a single declarative step.
66. **What is the difference between checked and unchecked exceptions?**
   - *Answer*: Checked exceptions extend `Exception` (excluding `RuntimeException`) and are verified at compile time, requiring `throws` or `catch`. Unchecked exceptions extend `RuntimeException` or `Error` and represent programming bugs.
67. **Why is catching `Throwable` or `Exception` an anti-pattern?**
   - *Answer*: It catches severe system errors (`OutOfMemoryError`, `StackOverflowError`, `ThreadDeath`) or hides bugs that should bubble up, preventing the application from failing fast or handling specific recovery.
68. **What is variable shadowing versus method overriding?**
   - *Answer*: Method overriding resolves dynamically at runtime based on the object instance. Variable shadowing hides a superclass field based on compile-time reference type.
69. **Can you override a `static` method in Java?**
   - *Answer*: No. Static methods are bound at compile time based on the reference type (method hiding), not dynamically dispatched at runtime.
70. **What is the `transient` keyword?**
   - *Answer*: It marks an instance field to be ignored by the Java serialization mechanism, preventing its state from being written to the serialized byte stream.
71. **What is the `strictfp` keyword?**
   - *Answer*: Historically forced IEEE 754 floating-point consistency across hardware platforms; made obsolete and always-on by default in Java 17.
72. **What is a Polymorphic Signature in `MethodHandle`?**
   - *Answer*: A native method marked `@PolymorphicSignature` (like `invokeExact`) where the compiler generates bytecode matching the exact argument types and return type of the caller without boxing.
73. **Why does `0.1 + 0.2 != 0.3` in Java?**
   - *Answer*: IEEE 754 binary floating-point representation cannot represent fractional decimal powers of 10 exactly, causing small precision rounding errors in `double` and `float`.
74. **What class should you use for exact monetary calculations?**
   - *Answer*: `java.math.BigDecimal` (instantiated using `BigDecimal.valueOf(double)` or String constructor, never `new BigDecimal(double)`).
75. **What is the difference between `Comparable` and `Comparator`?**
   - *Answer*: `Comparable` provides natural ordering to a class via `compareTo(T o)` inside the entity. `Comparator` defines external, custom ordering strategies via `compare(T o1, T o2)`.
76. **Can an interface have concrete methods?**
   - *Answer*: Yes. Java 8 introduced `default` and `static` interface methods; Java 9 introduced `private` interface methods for helper logic.
77. **What is the Diamond Problem and how does Java resolve it in interfaces?**
   - *Answer*: When a class inherits conflicting default methods from two interfaces, the compiler fails compilation and forces the class to explicitly override and resolve the conflict.
78. **What is a functional interface?**
   - *Answer*: An interface containing exactly one abstract method (SAM), annotated optionally with `@FunctionalInterface`, eligible to be instantiated via lambdas or method references.
79. **What is the difference between shallow copy and deep copy?**
   - *Answer*: A shallow copy creates a new object instance but copies internal field references. A deep copy recursively duplicates all nested referenced objects in the entire object graph.
80. **Why is `clone()` considered broken in Java?**
   - *Answer*: It bypasses constructors, relies on field-by-field shallow memory copies via native code, throws checked `CloneNotSupportedException`, and requires awkward casts. Copy constructors or static factory methods are preferred.

---

## Module 03: Collections Framework (Q81–Q120)
81. **What is the internal data structure of `HashMap` in Java 8+?**
   - *Answer*: An array of buckets (`Node<K, V>[]`) where each bucket is a singly linked list that treeifies into a Red-Black Tree (`TreeNode`) when chain length reaches 8 and total capacity is at least 64.
82. **Why does `HashMap` treeify at threshold 8 and untreeify at 6?**
   - *Answer*: Under Poisson distribution with good hashcodes, the probability of 8 collisions in a bucket is less than 1 in 10 million. The gap between 8 and 6 prevents rapid thrashing between list and tree upon frequent insertions and deletions.
83. **Why must `HashMap` capacity always be a power of two?**
   - *Answer*: It allows replacing expensive modulo arithmetic (`hash % length`) with a blazing-fast bitwise AND operation: `hash & (length - 1)`.
84. **What is the `HashMap` secondary hash perturbation function?**
   - *Answer*: `hash = (h = key.hashCode()) ^ (h >>> 16)`. It XORs the upper 16 bits into the lower 16 bits to ensure high-order bits participate in bucket indexing when table size is small.
85. **What is the Load Factor of a `HashMap` and what is its default value?**
   - *Answer*: The ratio of elements to bucket array capacity that triggers a table resize. Default is `0.75f`, providing an optimal balance between time lookup cost and memory overhead.
86. **What is the time complexity of `HashMap.get()`?**
   - *Answer*: Average $O(1)$ amortized; worst-case $O(\log N)$ when all keys collide into a single treeified Red-Black Tree bucket.
87. **How does `HashSet` work internally?**
   - *Answer*: `HashSet` is backed by a private `HashMap` instance where added elements are stored as map keys and a static dummy `Object` (`PRESENT`) is mapped as the value.
88. **What is the difference between `HashMap` and `Hashtable`?**
   - *Answer*: `Hashtable` is legacy, synchronizes every method, forbids null keys and values, and uses modulo arithmetic. `HashMap` is unsynchronized, allows one null key and multiple null values, and uses bitwise power-of-two indexing.
89. **What is `ConcurrentHashMap` locking mechanism in Java 8+?**
   - *Answer*: Java 8+ replaced Segment locks with CAS operations for empty bucket insertions and synchronized locks on the single first node of the bucket bin for updates, maximizing concurrent throughput.
90. **Can `ConcurrentHashMap` contain `null` keys or values?**
   - *Answer*: No. Null keys and values are strictly prohibited to prevent race conditions where a caller cannot distinguish whether a key is absent or explicitly mapped to `null`.
91. **What is `LinkedHashMap` and how does it maintain order?**
   - *Answer*: A subclass of `HashMap` that maintains a doubly linked list running through all its entries, preserving insertion order or access order (for LRU caches).
92. **How do you implement an LRU cache with `LinkedHashMap`?**
   - *Answer*: Construct with `new LinkedHashMap<>(cap, 0.75f, true)` and override `removeEldestEntry(entry)` to return `size() > capacity`.
93. **What is `IdentityHashMap`?**
   - *Answer*: A specialized map that compares keys based on reference identity (`k1 == k2`) using `System.identityHashCode()` rather than `equals()`.
94. **What is `EnumMap`?**
   - *Answer*: A map specialized for enum keys internally backed by a compact, raw array indexed by the enum's `ordinal()`, delivering unbeatable $O(1)$ performance with zero hashing overhead.
95. **What is `TreeMap` and what ordering does it enforce?**
   - *Answer*: A `NavigableMap` backed by a Red-Black Tree that guarantees $O(\log N)$ time for search, insertion, and deletion, sorted according to natural ordering or a supplied `Comparator`.
96. **What is a Fail-Fast iterator?**
   - *Answer*: An iterator that immediately throws `ConcurrentModificationException` if the underlying collection is modified structurally during iteration by checking a `modCount` counter.
97. **What is a Fail-Safe (or Weakly Consistent) iterator?**
   - *Answer*: An iterator that operates on a clone or snapshot of the collection (e.g., `CopyOnWriteArrayList` or `ConcurrentHashMap`), guaranteeing it never throws `ConcurrentModificationException` even if mutated concurrently.
98. **How does `CopyOnWriteArrayList` handle mutations?**
   - *Answer*: Every write operation (`add`, `set`, `remove`) acquires a lock and makes a complete, fresh copy of the underlying array, updating the volatile reference. Reads proceed lock-free at $O(1)$.
99. **When should you use `CopyOnWriteArrayList`?**
   - *Answer*: Only in read-heavy, write-rare scenarios (e.g., event listener lists, service registries) where iteration vastly outnumbers mutations.
100. **What is the difference between `ArrayDeque` and `LinkedList` for queue implementations?**
    - *Answer*: `ArrayDeque` is backed by a circular array with zero node allocation and cache locality, running significantly faster than `LinkedList`, which allocates an object node for every single queue item.
101. **What is `PriorityQueue` internal data structure?**
    - *Answer*: An unbounded min-heap backed by a dynamic array, offering $O(1)$ peek, $O(\log N)$ enqueue and dequeue, and $O(N)$ linear-time heap construction.
102. **How does `ArrayList` resize when it runs out of capacity?**
    - *Answer*: It grows by 50% ($newCapacity = oldCapacity + (oldCapacity >> 1)$) and copies elements to the new array using `Arrays.copyOf()`.
103. **What is the initial default capacity of an `ArrayList`?**
    - *Answer*: 10 (lazily allocated upon first element insertion).
104. **What is the time complexity of deleting an element at index 0 from `ArrayList`?**
    - *Answer*: $O(N)$ because all subsequent elements must be shifted left by one slot using native `System.arraycopy()`.
105. **What is `Collections.unmodifiableList()` vs `List.of()` (Java 9+)?**
    - *Answer*: `unmodifiableList()` is a read-only wrapper around a backing list that still reflects mutations if the underlying list is modified. `List.of()` returns a truly immutable, compact, standalone collection.
106. **What happens if you try to add `null` to `List.of()`?**
    - *Answer*: It throws `NullPointerException` immediately. Factory collections (`List.of`, `Set.of`, `Map.of`) reject null elements entirely.
107. **What is `ConcurrentSkipListMap`?**
    - *Answer*: A scalable, thread-safe, concurrent `NavigableMap` implementation backed by a SkipList, offering $O(\log N)$ search, insertion, and deletion without global locks.
108. **What is `WeakHashMap` and how is it used?**
    - *Answer*: A map whose keys are held via `WeakReference`. When a key is no longer referenced elsewhere, its entry is automatically reclaimed by the GC, useful for memory caches.
109. **Why is `WeakHashMap` dangerous for value-referencing keys?**
    - *Answer*: If the cache value object holds a strong reference back to the key, the key can never become weakly reachable, causing a permanent memory leak.
110. **How does `BitSet` work in Java?**
    - *Answer*: A dynamically resizable vector of bits backed by an internal `long[]` array, consuming 1 bit per state with high-performance bitwise logic (`and`, `or`, `xor`).
111. **What is the difference between `poll()` and `remove()` in `Queue`?**
    - *Answer*: `poll()` returns `null` if the queue is empty; `remove()` throws `NoSuchElementException`.
112. **What is the difference between `peek()` and `element()` in `Queue`?**
    - *Answer*: `peek()` returns `null` if the queue is empty; `element()` throws `NoSuchElementException`.
113. **What is `Collections.synchronizedMap()`?**
    - *Answer*: A wrapper around a standard map that synchronizes every method using a single coarse mutex, causing heavy thread contention compared to `ConcurrentHashMap`.
114. **Why should you specify initial capacity when creating collections?**
    - *Answer*: It prevents expensive array reallocations and rehashing operations as the collection expands, cutting CPU overhead and memory churn.
115. **What is the difference between `subList()` on `ArrayList` and creating a new list?**
    - *Answer*: `subList()` returns a view backed by the original list. Structural modifications to the backing list invalidate the view and cause `ConcurrentModificationException`.
116. **How does `TreeSet` determine element uniqueness?**
    - *Answer*: It uses the `compareTo()` or `compare()` method of its `Comparator`, not `equals()`. If `compare(a, b) == 0`, the element is treated as a duplicate.
117. **What is `BlockingQueue` and name three implementations?**
    - *Answer*: A thread-safe queue that blocks producers when full and consumers when empty. Examples: `ArrayBlockingQueue`, `LinkedBlockingQueue`, `PriorityBlockingQueue`.
118. **What is `SynchronousQueue`?**
    - *Answer*: A zero-capacity blocking queue where each `put()` must wait for a corresponding `take()` by another thread, acting as a direct handoff rendezvous.
119. **What is `DelayQueue`?**
    - *Answer*: An unbounded blocking queue of `Delayed` elements where an item can only be polled when its delay has expired, ordered by earliest expiration.
120. **Can you sort an `ArrayList` in place?**
    - *Answer*: Yes, using `list.sort(comparator)` which internally delegates to `Arrays.sort()` using TimSort.

---

## Module 04: Functional and Modern Java (Q121–Q160)
121. **How do Lambdas work under the hood in Java?**
    - *Answer*: They use the `invokedynamic` bytecode instruction targeting `LambdaMetafactory`, dynamically generating a lightweight call site that links to a private synthetic method without generating `.class` files on disk.
122. **What is the difference between a Capturing and Non-Capturing Lambda?**
    - *Answer*: A non-capturing lambda accesses no outside variables and is cached as a singleton instance. A capturing lambda reads local variables and must allocate a new object instance on every evaluation.
123. **What does 'Effectively Final' mean?**
    - *Answer*: A local variable whose value is never changed after initialization, even if not explicitly declared with the `final` keyword, allowing it to be safely captured by lambdas.
124. **Why must variables captured by lambdas be effectively final?**
    - *Answer*: Because Java captures local variables by value (copying), not by reference. Allowing mutation would create confusing discrepancies between the original variable and the captured copy.
125. **Name the four core functional interfaces in `java.util.function`.**
    - *Answer*: `Function<T, R>` (apply), `Predicate<T>` (test), `Consumer<T>` (accept), and `Supplier<T>` (get).
126. **What is a Method Reference and name its 4 forms?**
    - *Answer*: A compact syntax for a lambda that calls an existing method. Forms: Static (`Class::staticMethod`), Bound Instance (`instance::method`), Unbound Instance (`Class::instanceMethod`), Constructor (`Class::new`).
127. **What is the difference between Intermediate and Terminal Stream operations?**
    - *Answer*: Intermediate operations (e.g., `filter`, `map`) are lazy and return a new Stream pipeline. Terminal operations (e.g., `collect`, `forEach`) trigger traversal and pipeline execution, consuming the Stream.
128. **Can a Java Stream be reused after a terminal operation?**
    - *Answer*: No. A Stream is single-use. Invoking any operation on an already consumed Stream throws `IllegalStateException: stream has already been operated upon or closed`.
129. **What is the difference between `map()` and `flatMap()`?**
    - *Answer*: `map()` transforms each element of type $T$ into a single element of type $R$ ($1:1$). `flatMap()` transforms each element into a Stream of elements and flattens all inner streams into a single output stream ($1:N$).
130. **Why should you avoid using `Stream.parallel()` indiscriminately?**
    - *Answer*: Parallel streams share the common JVM `ForkJoinPool.commonPool()`. Long-running or blocking I/O tasks saturate the common pool, starving unrelated parallel operations across the entire JVM.
131. **What is the difference between `findFirst()` and `findAny()`?**
    - *Answer*: `findFirst()` guarantees returning the strictly first element in encounter order. `findAny()` returns any matching element nondeterministically, enabling maximum throughput in parallel streams.
132. **What is the difference between `reduce()` and `collect()`?**
    - *Answer*: `reduce()` combines stream elements into a single immutable value by repeated functional accumulation. `collect()` performs mutable reduction into a mutable container like `List` or `Map`.
133. **What is `Collectors.teeing()` (Java 12+)?**
    - *Answer*: A collector that passes each element to two downstream collectors simultaneously and merges their results using a bifunction (e.g., computing sum and count in a single pass to calculate average).
134. **What is the difference between `Optional.orElse()` and `Optional.orElseGet()`?**
    - *Answer*: `orElse(val)` eagerly evaluates the fallback value even if the `Optional` is present. `orElseGet(supplier)` lazily evaluates the supplier only if the `Optional` is empty.
135. **Why should `Optional` never be used as a method parameter or field?**
    - *Answer*: It is not serializable, introduces extra heap wrapping overhead, and complicates caller APIs. `Optional` is strictly designed as a method return type to represent possible absence.
136. **What is `Optional.flatMap()` used for?**
    - *Answer*: To chain methods that themselves return an `Optional`, preventing awkward nested `Optional<Optional<T>>` types.
137. **How does `IntStream` avoid boxing overhead?**
    - *Answer*: It operates directly on primitive `int` values using specialized primitive functional interfaces (`IntConsumer`, `IntPredicate`), avoiding `Integer` heap allocations.
138. **What does `Stream.peek()` do and why is it discouraged for production logic?**
    - *Answer*: Designed purely for debugging pipeline transformations without modifying elements; JIT and Stream optimizations can skip `peek()` invocations if pipeline size is fixed.
139. **What is the difference between `Instant` and `ZonedDateTime` in `java.time`?**
    - *Answer*: `Instant` is an instantaneous point on the universal timeline in UTC epoch seconds. `ZonedDateTime` is a full date-time with a specific geographical time-zone and daylight saving rules (`ZoneId`).
140. **Why should you never use `java.util.Date` or `Calendar` in modern Java?**
    - *Answer*: They are mutable, not thread-safe, confusingly 0-indexed for months, and mix epoch timestamps with display formatting. `java.time` is immutable and ISO compliant.
141. **What is the difference between `Duration` and `Period` in `java.time`?**
    - *Answer*: `Duration` measures machine time in seconds and nanoseconds. `Period` measures human date time in years, months, and days.
142. **How do you make time-dependent code testable in modern Java?**
    - *Answer*: Inject `java.time.Clock` into your services instead of calling static `Instant.now()`, allowing unit tests to freeze or advance time using `Clock.fixed()`.
143. **What is the difference between `toList()` on Stream (Java 16+) and `collect(Collectors.toList())`?**
    - *Answer*: `stream.toList()` returns an unmodifiable list with less allocation overhead. `Collectors.toList()` returns a mutable `ArrayList` by specification.
144. **What is `Stream.iterate` with predicate (Java 9+)?**
    - *Answer*: A finite stream generator resembling a traditional `for` loop: `Stream.iterate(init, hasNextPredicate, nextUnaryOperator)`.
145. **What is `Collectors.groupingByConcurrent()`?**
    - *Answer*: A concurrent collector that accumulates elements into a `ConcurrentHashMap` in parallel without requiring intermediate merge steps across threads.
146. **What is `Function.identity()`?**
    - *Answer*: A static helper returning a function that always returns its input argument unchanged (`t -> t`).
147. **What is Currying in functional programming?**
    - *Answer*: Transforming a function that takes multiple arguments into a chain of functions that each take a single argument.
148. **Can a lambda throw a checked exception?**
    - *Answer*: Only if the functional interface's abstract method explicitly declares that checked exception in its `throws` clause.
149. **What is `Optional.ifPresentOrElse()` (Java 9+)?**
    - *Answer*: Executes a consumer if the value is present; otherwise executes a `Runnable` fallback action.
150. **What is Text Blocks (Java 15+)?**
    - *Answer*: Multi-line string literals enclosed in triple quotes (`"""`) that preserve formatting and strip accidental leading indentation automatically.
151. **What is String Templates (Java 21 preview, revised Java 23/25)?**
    - *Answer*: Safe string interpolation combining text literals with embedded expressions evaluated by a template processor (e.g., `STR."Hello \{name}"`).
152. **What is the difference between `String.intern()` and literal assignment?**
    - *Answer*: String literals are automatically interned into the String pool at class load time. `intern()` manually looks up or registers a dynamically constructed String into the pool.
153. **What is `Objects.requireNonNull(arg, "message")`?**
    - *Answer*: A fail-fast validation utility that verifies an argument is non-null, throwing `NullPointerException` with the provided message immediately.
154. **What is `Spliterator`?**
    - *Answer*: A specialized iterator ("splitable iterator") designed for partitioning and traversing elements sequentially or in parallel for Java Streams.
155. **What are the characteristics of a `Spliterator`?**
    - *Answer*: Bitwise flags describing the source: `ORDERED`, `DISTINCT`, `SORTED`, `SIZED`, `NONNULL`, `IMMUTABLE`, `CONCURRENT`, `SUBSIZED`.
156. **What is `Short-Circuiting` in Streams?**
    - *Answer*: An operation that terminates processing as soon as a condition is satisfied without inspecting the remaining elements (e.g., `limit()`, `anyMatch()`, `findFirst()`).
157. **Why is `parallelStream()` counter-productive on small collections?**
    - *Answer*: The CPU cost of splitting tasks, managing dequeues, and merging thread results in ForkJoinPool exceeds the sequential processing time.
158. **What is the difference between `Comparator.comparing()` and `Comparator.comparingInt()`?**
    - *Answer*: `comparingInt()` takes a `ToIntFunction`, extracting primitive integers directly without boxing values into `Integer` objects.
159. **What is `Optional.or()` (Java 9+)?**
    - *Answer*: Returns the current `Optional` if present, or lazily produces an alternative `Optional` supplied by a `Supplier`.
160. **What is modern Pattern Matching for `instanceof` (Java 16+)?**
    - *Answer*: Combines type checking and casting into a single atomic operation: `if (obj instanceof String s) { s.length(); }`.

---

## Module 05: Concurrency & Loom (Q161–Q210)
161. **What are the six states of a Java Thread?**
    - *Answer*: `NEW`, `RUNNABLE`, `BLOCKED` (waiting for monitor lock), `WAITING` (indefinite wait), `TIMED_WAITING` (timed sleep/join/wait), `TERMINATED`.
162. **What is the difference between `BLOCKED` and `WAITING` states?**
    - *Answer*: `BLOCKED` means the thread is suspended waiting to acquire an intrinsic monitor lock held by another thread. `WAITING` means the thread voluntarily paused by calling `wait()`, `join()`, or `LockSupport.park()`.
163. **What is the difference between `Thread.sleep()` and `Object.wait()`?**
    - *Answer*: `sleep()` pauses execution without releasing any acquired monitor locks. `wait()` must be called inside a `synchronized` block and atomically releases the monitor lock so other threads can execute.
164. **Why must `wait()` always be called inside a `while` loop?**
    - *Answer*: To guard against spurious wakeups (threads waking without a notification) and state changes that occurred between notification and the thread re-acquiring the monitor lock.
165. **What is cooperative thread interruption in Java?**
    - *Answer*: Threads cannot be forcibly killed safely. Calling `thread.interrupt()` sets an internal interrupt status flag. The target thread must periodically poll `Thread.currentThread().isInterrupted()` or catch `InterruptedException` to terminate cleanly.
166. **What happens to the interrupt flag when `InterruptedException` is caught?**
    - *Answer*: The JVM automatically clears the interrupt flag. You must restore it via `Thread.currentThread().interrupt()` so calling code higher up the stack remains aware of the cancellation request.
167. **What is the Java Memory Model (JMM)?**
    - *Answer*: The formal specification defining the visibility, reordering, and ordering rules between CPU caches, registers, and main memory across threads.
168. **What does the `volatile` keyword guarantee?**
    - *Answer*: 1. Visibility: reads and writes bypass CPU registers and read/write directly to main memory. 2. Ordering: establishes happens-before relationships that prevent instruction reordering around the volatile access.
169. **Does `volatile` guarantee atomicity?**
    - *Answer*: No. `volatile` does not make compound operations atomic (e.g., `count++` consists of read, modify, and write steps, resulting in lost updates under concurrent access).
170. **What is a Happens-Before relationship?**
    - *Answer*: A formal memory guarantee that memory writes by thread A prior to action X are visible to thread B when it performs action Y.
171. **What is Double-Checked Locking and why does it require `volatile`?**
    - *Answer*: A lazy-initialization pattern. Without `volatile`, instruction reordering can assign the heap memory address to the reference variable before the constructor finishes, exposing a half-initialized object to other threads.
172. **What is Compare-And-Swap (CAS)?**
    - *Answer*: A CPU hardware instruction (e.g., `cmpxchg`) that atomically updates a memory location to a new value only if it matches an expected old value, enabling lock-free concurrency.
173. **What is the ABA Problem in lock-free programming?**
    - *Answer*: A race condition where a memory location changes from A to B and back to A, deceiving a CAS check into assuming no change occurred.
174. **How does `AtomicStampedReference` solve the ABA problem?**
    - *Answer*: It pairs the object reference with an integer stamp (or version number) updated atomically on every mutation.
175. **Why is `LongAdder` faster than `AtomicLong` under high contention?**
    - *Answer*: `AtomicLong` spins in a single-variable CAS retry loop, causing CPU cache-line bouncing. `LongAdder` maintains a striped array of cell counters (`@Contended`), distributing thread updates across separate cache lines.
176. **What is Deadlock and name the 4 Coffman conditions?**
    - *Answer*: Two or more threads blocked forever waiting for locks held by each other. Conditions: Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait.
177. **How do you break the Circular Wait condition to prevent deadlock?**
    - *Answer*: Total Lock Ordering: enforce a global, deterministic order in which locks must always be acquired across all threads (e.g., ordering by account ID).
178. **What is Livelock?**
    - *Answer*: A condition where two or more threads continuously change their states in response to each other without making any forward progress, consuming 100% CPU.
179. **What is Thread Starvation?**
    - *Answer*: When a runnable thread is perpetually denied CPU time or lock acquisition because higher-priority threads or unfair locks monopolize the resource.
180. **What is `ReentrantLock` and name 3 advantages over `synchronized`?**
    - *Answer*: An explicit lock implementing `Lock`. Advantages: timed lock acquisition (`tryLock(timeout)`), fair lock acquisition options, and multiple independent `Condition` variables.
181. **What is `StampedLock` (Java 8+)?**
    - *Answer*: An advanced lock supporting three modes: Writing, Reading, and Optimistic Reading. Optimistic reads do not acquire a lock; they obtain a stamp and validate it later via `validate(stamp)`.
182. **What is the core data structure underlying `ReentrantLock` and `Semaphore`?**
    - *Answer*: `AbstractQueuedSynchronizer` (AQS), a framework managing an atomic integer state and a FIFO doubly linked wait queue of blocked threads using `LockSupport.park()`.
183. **What is the saturation order of `ThreadPoolExecutor`?**
    - *Answer*: 1. Spawn `corePoolSize` threads. 2. Buffer tasks in `workQueue`. 3. If queue is full, spawn up to `maximumPoolSize` threads. 4. If pool reaches max and queue is full, trigger `RejectedExecutionHandler`.
184. **Name the four standard `RejectedExecutionHandler` policies.**
    - *Answer*: `AbortPolicy` (throws `RejectedExecutionException`), `CallerRunsPolicy` (caller thread executes task), `DiscardPolicy` (silently drops task), `DiscardOldestPolicy` (drops head of queue and retries).
185. **Why should you never use an unbounded queue with `maximumPoolSize > corePoolSize`?**
    - *Answer*: Because `ThreadPoolExecutor` only expands beyond `corePoolSize` when the queue is completely full. With an unbounded queue, the pool never scales beyond core threads and risks `OutOfMemoryError`.
186. **What is the standard formula for sizing thread pools for CPU-bound tasks?**
    - *Answer*: $N_{\text{threads}} = N_{\text{CPU}} + 1$, where $+1$ handles occasional minor page faults without context switching overhead.
187. **What is the formula for sizing thread pools for I/O-bound tasks?**
    - *Answer*: $N_{\text{threads}} = N_{\text{CPU}} \times (1 + \frac{\text{Wait Time}}{\text{Compute Time}})$.
188. **What is the difference between `shutdown()` and `shutdownNow()` in `ExecutorService`?**
    - *Answer*: `shutdown()` stops accepting new tasks and finishes already submitted tasks. `shutdownNow()` attempts to cancel running tasks via thread interruption and returns unstarted queued tasks.
189. **What is `CompletableFuture`?**
    - *Answer*: A monadic, non-blocking asynchronous promise representing a pending result, supporting callback chaining (`thenApply`), composition (`thenCompose`), and combination (`thenCombine`).
190. **What is the difference between `thenApply()` and `thenCompose()`?**
    - *Answer*: `thenApply(fn)` maps a function $T \to U$ (similar to `map`). `thenCompose(fn)` maps a function $T \to \text{CompletableFuture}<U>$ and flattens the result (similar to `flatMap`).
191. **What is `CountDownLatch` and can it be reset?**
    - *Answer*: A synchronization aid that blocks threads until an atomic counter decrements to zero via `countDown()`. It is single-use and cannot be reset.
192. **What is `CyclicBarrier` and how does it differ from `CountDownLatch`?**
    - *Answer*: A reusable rendezvous point where $N$ threads call `await()` and block until all $N$ arrive, optionally triggering a barrier action before resetting for the next cycle.
193. **What is `Semaphore`?**
    - *Answer*: A concurrency tool that manages a set of permits, used to throttle access to a bounded resource pool (`acquire()` and `release()`).
194. **What is `ForkJoinPool` and what algorithm does it use?**
    - *Answer*: An executor optimized for divide-and-conquer tasks using the **Work-Stealing Algorithm**, where idle worker threads steal tasks from the tail of busy worker deques.
195. **What is a Virtual Thread (Project Loom, Java 21+)?**
    - *Answer*: A lightweight, user-mode thread managed directly by the JVM runtime rather than the OS kernel, allowing millions of concurrent threads with tiny memory footprints (~1 KB stack).
196. **How does a Virtual Thread handle blocking I/O calls?**
    - *Answer*: When a virtual thread executes a blocking system call (e.g., socket read, `sleep`), the JVM unmounts the virtual thread from its underlying OS carrier thread and parks it in heap memory, freeing the carrier thread for other tasks.
197. **What is Carrier Thread Pinning in Virtual Threads?**
    - *Answer*: When a virtual thread executes inside a `synchronized` block/method or native call, it becomes pinned to its underlying carrier thread and cannot unmount during blocking I/O. Use `ReentrantLock` to prevent pinning.
198. **What is Structured Concurrency (Java 21 preview)?**
    - *Answer*: An API (`StructuredTaskScope`) that treats concurrent subtasks spawned from a task as a single unit of work, ensuring all child threads complete or cancel before the parent exits.
199. **What are Scoped Values (Java 21 preview)?**
    - *Answer*: An immutable, lightweight alternative to `ThreadLocal` designed for safely passing contextual data across virtual threads with bounded lifecycles and zero memory leak risks.
200. **What is `ThreadLocal` and how does it cause memory leaks in thread pools?**
    - *Answer*: Stores data accessible only by the current thread. In thread pools, worker threads are never destroyed; if `ThreadLocal.remove()` is not called, referenced objects remain permanently in memory.
201. **What is False Sharing and how does `@Contended` prevent it?**
    - *Answer*: When multiple threads modify independent variables on the same 64-byte CPU cache line, forcing continuous cache invalidation. `@Contended` adds padding bytes to isolate the variable on its own cache line.
202. **What is `LockSupport.park()` and `unpark()`?**
    - *Answer*: Low-level thread blocking primitives that consume or provide an atomic binary permit, without requiring object monitor locks.
203. **What is the Poison Pill pattern in Producer-Consumer queues?**
    - *Answer*: A special sentinel object placed on the queue by a producer to signal consumers that processing has ended and they should terminate cleanly.
204. **What is an Open Call in concurrent programming?**
    - *Answer*: Invoking an external callback or unknown method outside of any synchronized block or lock to prevent alien-method deadlocks.
205. **What is thread confinement?**
    - *Answer*: Ensuring an object is only accessed by a single thread, achieving thread safety without locks or synchronization (e.g., Swing EDT, thread-confined database connections).
206. **What is the difference between Fair and Non-Fair locks?**
    - *Answer*: Fair locks grant access in the strict order of request arrival (FIFO). Non-fair locks permit lock barging, delivering much higher throughput by avoiding thread unparking delays.
207. **What happens if an unhandled exception occurs in a `Runnable` submitted to `ExecutorService.submit()`?**
    - *Answer*: The exception is swallowed by the executor and stored in the returned `Future`. It is only thrown when `future.get()` is invoked (wrapped in an `ExecutionException`).
208. **What is `CompletableFuture.allof()`?**
    - *Answer*: Returns a new `CompletableFuture` that completes when all the given futures complete, enabling parallel scatter-gather workflows.
209. **What is `ThreadMXBean`?**
    - *Answer*: A JVM management interface used to monitor thread CPU consumption, inspect thread states, and programmatically detect deadlocks (`findDeadlockedThreads()`).
210. **How many carrier threads does `Executors.newVirtualThreadPerTaskExecutor()` use by default?**
    - *Answer*: Equal to the number of available CPU cores (`Runtime.getRuntime().availableProcessors()`), backed by a specialized `ForkJoinPool`.

---

## Module 06: IO, Security, Platform (Q211–Q245)
211. **What is the difference between Java IO and Java NIO?**
    - *Answer*: Java IO is stream-oriented and blocking (byte-at-a-time). Java NIO is buffer-oriented, channel-based, and non-blocking using OS selectors.
212. **What are the three core abstractions of Java NIO?**
    - *Answer*: `Channel` (open connection to hardware/file/socket), `Buffer` (container for data chunks), and `Selector` (multiplexes multiple non-blocking channels onto a single thread).
213. **What do `position`, `limit`, and `capacity` represent in a `ByteBuffer`?**
    - *Answer*: `capacity` is maximum fixed buffer size; `position` is the index of the next byte to read or write; `limit` is the index ceiling where reading or writing must stop.
214. **What does `buffer.flip()` do?**
    - *Answer*: Sets `limit = position` and `position = 0`, switching the buffer from channel-writing mode to channel-reading mode.
215. **What does `buffer.compact()` do?**
    - *Answer*: Copies unread bytes to the beginning of the buffer, sets `position` immediately after them, and sets `limit = capacity`, preparing the buffer for more writes without discarding unread data.
216. **What is Zero-Copy file transfer in Java NIO?**
    - *Answer*: `FileChannel.transferTo()` delegates directly to the OS kernel `sendfile` system call, transferring bytes from file disk cache to network socket buffer via DMA without copying bytes into JVM heap memory.
217. **What is a `MappedByteBuffer`?**
    - *Answer*: A direct byte buffer mapped directly to an operating system virtual memory page backed by a file via `mmap`, providing ultra-fast disk reads and writes without OS read system calls.
218. **What is the difference between Direct and Non-Direct ByteBuffers?**
    - *Answer*: Non-direct buffers live on the JVM heap and must be copied to native memory before OS I/O calls. Direct buffers are allocated in native OS memory outside the JVM heap, enabling direct I/O without copy overhead.
219. **What is the Serialization Proxy Pattern (Effective Java Item 85)?**
    - *Answer*: Enforces invariant validation by replacing the serialized form of a class with an immutable private static nested proxy class using `writeReplace()` and `readResolve()`.
220. **What is JEP 290 Serialization Filtering?**
    - *Answer*: A security mechanism allowing JVM-wide and stream-specific filtering of incoming serialized object streams (validating class names, array sizes, and graph depths) to prevent gadget-chain RCE attacks.
221. **Why should you never use `java.util.Random` for cryptographic keys or security tokens?**
    - *Answer*: `Random` uses a Linear Congruential Formula with a 48-bit seed; observing just two consecutive outputs allows an attacker to predict all past and future values. Always use `java.security.SecureRandom`.
222. **What is Constant-Time Comparison and why is it used for password hashes?**
    - *Answer*: Using `MessageDigest.isEqual()` ensures byte comparison executes in uniform time regardless of where bytes differ, eliminating side-channel timing attacks that deduce secret keys.
223. **What is the purpose of password salting and key stretching (PBKDF2/Argon2)?**
    - *Answer*: Salt prevents rainbow table precomputations. Key stretching forces thousands of hashing iterations to make brute-force cracking computationally prohibitively expensive on GPUs.
224. **What happened to the Java SecurityManager in modern Java?**
    - *Answer*: Deprecated for removal in Java 17 (JEP 411) and permanently disabled in modern releases because it added severe performance overhead and failed to provide reliable sandbox security.
225. **What is the difference between Classpath and Modulepath (JPMS)?**
    - *Answer*: Classpath is a flat, unvalidated search path prone to "JAR hell" and missing runtime dependencies. Modulepath enforces explicit module declarations (`module-info.java`), encapsulation, and reliable dependency resolution at startup.
226. **What does `exports` vs `opens` mean in `module-info.java`?**
    - *Answer*: `exports` exposes a package for compile-time and runtime public access. `opens` allows deep reflection access into private members of a package at runtime (used by frameworks like Spring/Jackson).
227. **What is `jlink`?**
    - *Answer*: A command-line tool that strips unused standard modules from the JDK to assemble a customized, self-contained, ultra-minimal Java runtime (often shrinking runtimes from 350 MB to under 40 MB).
228. **What is a Multi-Release JAR (MRJAR)?**
    - *Answer*: A JAR file containing class files tailored for different Java versions (e.g., standard classes under root, Java 21-specific classes under `META-INF/versions/21/`), allowing a single artifact to leverage modern features on newer JDKs.
229. **What are the four ANSI SQL transaction isolation levels?**
    - *Answer*: Read Uncommitted (allows dirty reads), Read Committed (prevents dirty reads), Repeatable Read (prevents non-repeatable reads), Serializable (prevents phantom reads).
230. **What is a Dirty Read?**
    - *Answer*: When transaction A reads uncommitted data written by transaction B. If transaction B subsequently rolls back, transaction A operated on invalid data.
231. **What is a Non-Repeatable Read?**
    - *Answer*: When transaction A reads a row, transaction B updates or deletes that row and commits, and transaction A re-reads the row obtaining different values.
232. **What is a Phantom Read?**
    - *Answer*: When transaction A queries a range of rows, transaction B inserts a new row matching that range and commits, and transaction A re-executes the query finding a newly appeared "phantom" row.
233. **Why does `PreparedStatement` prevent SQL injection?**
    - *Answer*: The database compiles the SQL statement into an Abstract Syntax Tree (AST) before bind parameters are sent. User input is treated strictly as literal data, never executed as executable SQL code.
234. **Why is JDBC batching (`executeBatch()`) critical for performance?**
    - *Answer*: It bundles hundreds or thousands of SQL insert/update statements into a single network packet, eliminating individual network round-trips to the database.
235. **Why is HikariCP faster than older connection pools (DBCP/C3P0)?**
    - *Answer*: It utilizes bytecode-optimized `FastList` (eliminating bounds checks), custom lock-free `ConcurrentBag`, and eliminates connection-tracking wrapper overhead.
236. **What does `Statement.RETURN_GENERATED_KEYS` do?**
    - *Answer*: Instructs the JDBC driver to return auto-incremented database primary keys immediately following an `INSERT` statement via `getGeneratedKeys()`.
237. **What is the difference between `Path` and `File` in Java?**
    - *Answer*: `java.io.File` is legacy and lacks support for symbolic links, file attributes, and unified error handling. `java.nio.file.Path` is the modern, extensible file system interface introduced in Java 7.
238. **How do you efficiently read all lines from a massive 10 GB file in Java?**
    - *Answer*: `Files.lines(path)` which returns a lazy, memory-efficient Stream of lines read on demand, rather than `Files.readAllLines()` which loads the entire file into heap memory.
239. **What is the Foreign Function & Memory (FFM) API (Java 22+)?**
    - *Answer*: A clean, safe, modern pure-Java replacement for JNI (`Arena`, `MemorySegment`, `Linker`), enabling native memory allocation and calling C libraries without JNI boilerplate.
240. **What is Vector API (Incubator)?**
    - *Answer*: An API for expressing vector computations that compile at runtime into Single Instruction Multiple Data (SIMD) CPU instructions (AVX/Neon), yielding 4x-16x speedups for mathematical arrays.
241. **What is a Scatter/Gather operation in Java NIO?**
    - *Answer*: Scattering reads bytes from a single channel into multiple buffers in sequence; gathering writes bytes from multiple buffers into a single channel in a single invocation.
242. **Why is `char[]` preferred over `String` for passwords in memory?**
    - *Answer*: `String` is immutable and lingers in the heap/string pool until GC runs. A `char[]` array can be immediately overwritten with zeros (`Arrays.fill(pwd, '0')`) once used.
243. **What is TLS ALPN in Java?**
    - *Answer*: Application-Layer Protocol Negotiation allows client and server to negotiate protocols (e.g., HTTP/2) during the initial TLS handshake without extra network round-trips.
244. **What is the difference between Synchronous and Asynchronous FileChannel?**
    - *Answer*: `FileChannel` blocks the calling thread on OS disk I/O. `AsynchronousFileChannel` delegates I/O to background OS threads and notifies callers via `Future` or `CompletionHandler`.
245. **What is Java Flight Recorder (JFR)?**
    - *Answer*: An event-based profiling framework built directly into HotSpot that continuously captures low-overhead (<1% CPU) runtime metrics, allocations, and thread locks directly to disk.

---

## Module 07: Engineering Practices (Q246–Q275)
246. **What is the Single Responsibility Principle?**
    - *Answer*: A class should have one, and only one, reason to change, meaning it encapsulates only one cohesive business responsibility.
247. **What is the Open-Closed Principle?**
    - *Answer*: Software entities should be open for extension but closed for modification, achieved through polymorphic interfaces and abstractions.
248. **What is the Liskov Substitution Principle?**
    - *Answer*: Subtypes must be substitutable for their supertypes without altering the correctness or invariant contracts of the program.
249. **What is the Interface Segregation Principle?**
    - *Answer*: Clients should not be forced to depend upon interfaces containing methods they do not use; prefer fine-grained role interfaces.
250. **What is the Dependency Inversion Principle?**
    - *Answer*: High-level policy modules should not depend on low-level detail modules; both should depend upon abstractions.
251. **What is the difference between Strategy and State design patterns?**
    - *Answer*: Strategy encapsulates interchangeable algorithms chosen by the client. State allows an object to alter its behavior dynamically when its internal state changes, where states initiate transitions.
252. **How do you implement the Strategy pattern in Java 8+?**
    - *Answer*: By passing functional interfaces (`Function<T, R>`, `Predicate<T>`) or method references directly into constructors or methods without creating concrete strategy classes.
253. **What is the Initialization-on-Demand Holder idiom?**
    - *Answer*: A lazy singleton implementation where an inner static helper class loads only when `getInstance()` is called, leveraging JVM class initialization locks without synchronization overhead.
254. **What is the Open Call pattern in concurrency?**
    - *Answer*: Releasing all internal monitor locks before invoking an external listener or callback to prevent alien-method deadlocks.
255. **What is the difference between Factory Method and Abstract Factory?**
    - *Answer*: Factory Method creates a single product using a method or subclass override. Abstract Factory provides an interface for creating families of related products.
256. **What is the Decorator pattern and how is it used in `java.io`?**
    - *Answer*: Attaches additional responsibilities to an object dynamically by wrapping it (e.g., `new BufferedReader(new InputStreamReader(new FileInputStream(f)))`).
257. **How does modern Java simplify the Decorator pattern?**
    - *Answer*: Using function composition: `Function.andThen()` chains multiple transformation decorators without nested wrapper classes.
258. **What is Dead Code Elimination in microbenchmarks?**
    - *Answer*: An optimization where the JIT C2 compiler deletes computations whose results are never read or have no observable side effects.
259. **What is JMH `Blackhole` and how does it work?**
    - *Answer*: A utility that consumes benchmark return values into volatile fields, guaranteeing to the JIT compiler that the computation results are observed.
260. **What is Constant Folding in compilers?**
    - *Answer*: When expressions with compile-time constants are pre-computed at compile time and replaced with literal values, skewing naive benchmarks.
261. **Why is SLF4J parameterized logging (`log.info("{}", arg)`) preferred?**
    - *Answer*: The arguments are only evaluated and formatted if the targeted log level is currently enabled, preventing heap garbage allocation when disabled.
262. **What is Mapped Diagnostic Context (MDC)?**
    - *Answer*: A `ThreadLocal`-backed context map used by logging frameworks to automatically append metadata (e.g., `traceId`, `userId`) to all log statements on that thread.
263. **What is the risk of using MDC with thread pools?**
    - *Answer*: Reused pooled worker threads retain stale MDC context data from previous requests unless cleared in a `finally` block via `MDC.clear()`.
264. **What is the difference between Unit Tests and Integration Tests?**
    - *Answer*: Unit tests verify isolated business logic in milliseconds with external dependencies stubbed. Integration tests verify interactions across real modules, databases, or network contracts.
265. **What is the Over-Mocking anti-pattern?**
    - *Answer*: Mocking internal collaborator classes and private methods, which tightly couples tests to internal implementation details and makes refactoring impossible.
266. **What is the difference between a Mock and a Fake?**
    - *Answer*: A Mock verifies interactions (method call counts and arguments). A Fake has a real working implementation with simplified state (e.g., an in-memory repository).
267. **What is Test-Driven Development (TDD) cycle?**
    - *Answer*: Red (write a failing test first), Green (write minimum code to pass the test), Refactor (improve design and remove duplication while keeping tests green).
268. **Why should you never use `Thread.sleep()` in unit tests?**
    - *Answer*: It causes flaky, slow tests; inject a mockable `Clock` or use Awaitility (`await().atMost(...)`) for polling conditions.
269. **What is the Telescoping Constructor anti-pattern?**
    - *Answer*: Providing cascading overloaded constructors with incremental parameters, leading to parameter-swapping bugs. Use a Builder or Record instead.
270. **What is Primitive Obsession?**
    - *Answer*: Using primitive types (`String`, `Long`) to represent domain concepts (emails, currency, order IDs) instead of strongly-typed Value Objects.
271. **What is Feature Envy?**
    - *Answer*: A code smell where a method in class A frequently invokes getters on class B to perform calculations; the method belongs inside class B.
272. **What is Defensive Copying?**
    - *Answer*: Creating fresh copies of mutable objects passed into constructors or returned by accessors to prevent external callers from mutating private internal state.
273. **Why must constructor defensive copies occur BEFORE parameter validation?**
    - *Answer*: To prevent Time-of-Check to Time-of-Use (TOCTOU) race conditions where another thread mutates the parameter immediately after validation.
274. **What is the Rule of Three in refactoring?**
    - *Answer*: Do not abstract duplication when code is written twice; abstract only when the same pattern appears for the third time to avoid premature abstractions.
275. **What is the Mikado Method?**
    - *Answer*: A structured refactoring technique where complex legacy changes are broken into a visual dependency tree, rolling back code after failed attempts until prerequisites are clean.

---

## Module 08: System Design & Production Drills (Q276–Q300)
276. **How do you size an in-memory cache to prevent JVM OOM?**
    - *Answer*: Establish a hard maximum capacity with an LRU eviction policy, calculate average object shallow/retained byte size, and set max heap allocation accordingly.
277. **How do you implement a Token Bucket Rate Limiter without background threads?**
    - *Answer*: Calculate tokens refilled lazily on each incoming request using `(now - lastRefillTime) * refillRate`, updating token count atomically under lock.
278. **What is the advantage of Sliding Window Counter over Fixed Window Counter?**
    - *Answer*: It prevents traffic burst exploits at boundary edges where 2x rate limit volume can be processed within adjacent seconds.
279. **How do you handle temporary movie seat reservations with expiration?**
    - *Answer*: Transition seat state via CAS to `LOCKED` with an expiration timestamp; run a `DelayQueue` sweeper or validate timestamp lazily upon new booking attempts.
280. **What is the difference between Monolithic locks and Striped locks?**
    - *Answer*: Monolithic locks serialize all access on a single mutex. Striped locks partition keys across an array of $N$ locks, allowing $N$ concurrent mutations to distinct segments.
281. **How do you prevent thread starvation in an in-memory priority queue?**
    - *Answer*: Implement dynamic priority aging: increase the priority score of tasks that have spent significant wait time in the queue.
282. **How does Netty achieve high-throughput non-blocking I/O?**
    - *Answer*: Uses event loops (one thread per core), direct off-heap pooled byte buffers, zero-copy slicing, and asynchronous pipeline handlers.
283. **How do you diagnose high thread contention in production?**
    - *Answer*: Capture thread dumps and search for threads in `BLOCKED (on object monitor)`; use JFR to monitor `jdk.JavaMonitorEnter` lock wait duration events.
284. **What is the Circuit Breaker pattern?**
    - *Answer*: Protects services from cascading failures by tracking failure rates and transitioning between `CLOSED` (normal), `OPEN` (fail fast immediately), and `HALF-OPEN` (trial recovery).
285. **What is the Idempotency Key pattern?**
    - *Answer*: Clients send a unique UUID header with requests; the server records the key and cached response in an atomic store to ignore duplicate retried submissions.
286. **What is Backpressure?**
    - *Answer*: A flow-control mechanism where a downstream consumer signals an upstream producer to slow down or pause ingestion to prevent memory buffer exhaustion.
287. **How do you implement backpressure in Java `ThreadPoolExecutor`?**
    - *Answer*: Use a bounded `ArrayBlockingQueue` with `CallerRunsPolicy`. When saturated, the producer thread executes the task itself, pausing further submissions.
288. **What is a Blameless Post-Mortem?**
    - *Answer*: An outage review that assumes engineers acted with good intentions, focusing on systemic, architectural, and procedural improvements rather than assigning individual fault.
289. **What is the 20% Technical Debt Rule?**
    - *Answer*: Allocating 20% of every sprint's engineering capacity to refactoring, library upgrades, and test automation to maintain long-term product delivery speed.
290. **What is the Strangler Fig pattern?**
    - *Answer*: An incremental migration strategy where legacy system functionality is gradually replaced by new microservices behind an API routing layer until the legacy system is retired.
291. **What is the Two-Phase Commit (2PC) protocol and why is it avoided in microservices?**
    - *Answer*: A distributed consensus protocol (Prepare and Commit) that holds locks across multiple databases, causing severe latency spikes and single points of coordinator failure.
292. **What is the Saga Pattern?**
    - *Answer*: Manages distributed transactions across microservices as a sequence of local transactions, triggering compensating transactions to undo changes if a step fails.
293. **What is the Outbox Pattern?**
    - *Answer*: Solves dual-write inconsistencies by storing database changes and outbound message events in the same atomic database transaction before a message relay publishes them.
294. **What is CPU Steal in cloud virtual machines?**
    - *Answer*: The percentage of time a virtual CPU waits for the hypervisor to allocate physical CPU time while the host serves other noisy-neighbor tenant VMs.
295. **What is a Canary Deployment?**
    - *Answer*: Rolling out a new software release to a tiny fraction of users (e.g., 2%) to verify metrics and error rates before deploying to the entire fleet.
296. **What is Blue-Green Deployment?**
    - *Answer*: Running two identical production environments (Blue active, Green idle); deployments land on Green, tested, and traffic is instantly switched at the load balancer.
297. **What is Chaos Engineering?**
    - *Answer*: Intentionally injecting failures into production systems (killing pods, adding network latency) to test resilience, circuit breakers, and self-healing systems.
298. **How do you size JVM thread stack memory (`-Xss`)?**
    - *Answer*: Default is 1 MB per platform thread. Decreasing to 256k-512k saves significant memory if deep call stacks or recursion are not used, or migrate to Virtual Threads.
299. **What is Amdahl's Law?**
    - *Answer*: The theoretical speedup of a program from parallel processing is strictly limited by the sequential fraction of the task: $\text{Speedup} = \frac{1}{(1 - P) + \frac{P}{N}}$.
300. **What is the single most important habit of a Principal Java Engineer?**
    - *Answer*: Validating assumptions with empirical evidence: profiling before optimizing, writing reproducible regression tests before fixing bugs, and designing systems that fail safely and visibly.

---

## 3. Rapid Memory Recall Blueprint & Diagnostic Matrix

### 1. Rapid Recall Architecture Map (8 Modules)

```mermaid
flowchart TD
    Core["Java Technical Mastery: 8 Core Pillars"]
    
    Core --> M1["M01: JVM Internals<br>• Stack vs Register<br>• C1/C2 JIT & Tiered<br>• ZGC vs G1GC Pauses"]
    Core --> M2["M02: Language Fundamentals<br>• Value vs Reference<br>• PECS & Generics<br>• Records & Pattern Match"]
    Core --> M3["M03: Collections Framework<br>• HashMap Treeification<br>• ConcurrentHashMap CAS<br>• ArrayDeque vs LinkedList"]
    Core --> M4["M04: Functional & Modern<br>• Lambdas & invokedynamic<br>• Stream Spliterators<br>• Virtual Threads JEP 444"]
    Core --> M5["M05: Concurrency Mastery<br>• JMM Happens-Before<br>• AQS & State Synchronizers<br>• Lock-Free Disrupter Ring"]
    Core --> M6["M06: IO & Platform<br>• NIO epoll/kqueue<br>• Netty Direct Buffers<br>• Zero-Copy sendfile"]
    Core --> M7["M07: Engineering Practices<br>• SOLID & Effective Java<br>• JMH Microbenchmarking<br>• Zero-Allocation Logging"]
    Core --> M8["M08: System Design & Triage<br>• 100% CPU top -H Triage<br>• MAT Dominator Tree<br>• Blameless Post-Mortems"]
```

### 2. Master 8-Module Rapid Diagnostic Cheat Sheet

| Module | Core Failure Mode / Trap | Diagnostic Tool / Signature | The Senior Gotcha Rule |
|:---|:---|:---|:---|
| **01. JVM Internals** | High CPU due to Full GC Thrashing | `jstat -gcutil <PID> 1000` (`FGC` climbing, `O` at 100%) | If GC threads consume CPU, the root cause is heap exhaustion, not business code loops. |
| **02. Language Fundamentals** | Broken Hash Collection Contract | `map.get(key) == null` despite equal object inserted | If `.equals()` is overridden, `hashCode()` MUST be overridden using identical fields. |
| **03. Collections** | ConcurrentModificationException | Fast-fail iterator detects `modCount != expectedModCount` | Never mutate collections during structural iteration; use `Iterator.remove()` or concurrent collections. |
| **04. Functional & Modern** | Virtual Thread Carrier Pinning | `-Djdk.tracePinnedThreads=full` | Never perform blocking network I/O inside `synchronized` blocks in Java 21; use `ReentrantLock`. |
| **05. Concurrency** | Data Race & Memory Stale Reads | Thread A writes variable; Thread B spins in infinite loop | Memory visibility requires volatile writes, locks, or atomic variables establishing happens-before edges. |
| **06. IO & Security** | File Descriptor / Direct Buffer Leak | `lsof -p <PID>` / Linux Exit Code 137 (SIGKILL) | Always close I/O via try-with-resources; cap direct buffers with `-XX:MaxDirectMemorySize`. |
| **07. Engineering** | Premature JIT Dead Code Elimination | Naive benchmark measures 0.00 ns execution time | Microbenchmarks without JMH `Blackhole` or `@Benchmark` return values will be erased by C2. |
| **08. Production Drills** | Connection Pool Starvation | `HikariPool-1 - Connection not available` | Never execute external HTTP calls or long computations inside an active `@Transactional` block. |

---

## 4. Revision Box

### Core Rapid-Fire Rules
- This 300-question master drill covers all 8 modules from JVM bytecode to distributed architecture.
- For phone screens, keep spoken answers under 45 seconds, focus on direct mechanisms, and state trade-offs explicitly.
- Re-read this document the morning of your technical interview rounds to prime active technical recall.

### 10-Item Rapid Recall Checklist
1. **Stack vs Register**: JVM bytecode uses operand stack (`iload`/`istore`); JIT C2 registers map operands to hardware CPU registers.
2. **Generational Hypothesis**: Over 90% of objects die young; separating Young and Old generations prevents expensive full-heap scans.
3. **PECS Mnemonic**: Producer Extends (read-only from generic source), Consumer Super (write-only into generic sink).
4. **HashMap Treeification**: At bin size 8 and table capacity 64, linked lists convert to red-black trees ($O(\log n)$) to prevent hash collision DoS.
5. **Happens-Before Invariant**: A write to a `volatile` variable happens-before every subsequent read of that same volatile.
6. **Virtual Thread Rule**: Lightweight user-mode threads scheduled by `ForkJoinPool` onto carrier OS threads; never pool virtual threads.
7. **Zero-Copy I/O**: `FileChannel.transferTo()` uses the Linux `sendfile` syscall, bypassing userspace buffers entirely.
8. **JMH Benchmark Hygiene**: Always pass benchmark returns into a JMH `Blackhole` to prevent C2 dead-code elimination.
9. **Production CPU Triage**: Run `top -H -p <PID>`, convert TID to hex via `printf '%x'`, and grep `nid=0x<hex>` in `jcmd <PID> Thread.print`.
10. **Blameless Culture**: Production failures are systemic gaps (missing automated tests, absent canary gates), never individual human incompetence.

---

## 5. Sources
- OpenJDK HotSpot Virtual Machine Specification & JLS (Java Language Specification).
- Brian Goetz: *Java Concurrency in Practice*.
- Joshua Bloch: *Effective Java* (3rd Edition).
- Scott Oaks: *Java Performance: In-Depth Advice for Tuning and Optimizing*.
- Martin Kleppmann: *Designing Data-Intensive Applications*.

