# Core Java Master Checklist: 700+ Concrete Concepts

This checklist indexes every individual concept, JVM mechanism, API, data structure, concurrency primitive, design pattern, and interview drill across the 72 guides.

> **Progress Policy**: An item is marked checked `[x]` ONLY when the corresponding guide has been authored, verified with runnable code, and peer-reviewed. Initially, all items are `[ ]`.

---

## Module 01: JVM Internals (Files 01–09)

### 01. JVM Architecture & Runtime
- [x] JDK vs JRE vs JVM structural differences
- [x] Java compilation pipeline (Source `.java` → `javac` → Bytecode `.class` → Execution Engine)
- [x] Classfile format structure (Magic number `0xCAFEBABE`, constant pool, access flags, attributes)
- [x] Bytecode inspection using `javap -c -v -p`
- [x] JVM Execution engine: Interpreter vs Just-In-Time (JIT) Compiler
- [x] Runtime Data Areas: Method Area / Metaspace
- [x] Runtime Data Areas: Heap (Young & Old generations)
- [x] Runtime Data Areas: Java Thread Stack & Stack Frames
- [x] Stack Frame components: Local Variable Table, Operand Stack, Frame Data
- [x] Runtime Data Areas: Program Counter (PC) Register
- [x] Runtime Data Areas: Native Method Stack
- [x] JVM bootstrap and startup process (Launcher, primordial thread, initialization)
- [x] Class Data Sharing (CDS) and Application Class Data Sharing (AppCDS)
- [x] Ahead-Of-Time (AOT) compilation concepts
- [x] GraalVM Native Image: Closed-world assumption, build-time vs run-time initialization, reflection configuration

### 02. Classloading & Linking
- [x] Three phases of class loading: Loading, Linking, Initialization
- [x] Linking phase step 1: Verification (Bytecode verifier, structural safety, stack map frames)
- [x] Linking phase step 2: Preparation (Allocation of static storage, default primitive zeroing)
- [x] Linking phase step 3: Resolution (Symbolic references to direct memory pointers, lazy vs eager)
- [x] Class Initialization triggers (`new`, static method call, static field write/read, reflection, subclass init)
- [x] Built-in ClassLoader hierarchy: Bootstrap ClassLoader (C++ native / `null` in Java)
- [x] Platform / Extension ClassLoader (`jdk.internal.loader.ClassLoaders$PlatformClassLoader`)
- [x] System / Application ClassLoader (`jdk.internal.loader.ClassLoaders$AppClassLoader`)
- [x] Parent Delegation Model: Delegation upwards, search downwards rationale
- [x] How to bypass/break parent delegation (OSGi, Web app containers, SPI context loaders)
- [x] Custom `ClassLoader` implementation (`findClass` vs `loadClass`)
- [x] `ClassNotFoundException` (checked, dynamic lookup failure via `Class.forName`)
- [x] `NoClassDefFoundError` (unchecked error, runtime linkage failure when class was present at compile time)
- [x] Thread Context ClassLoader (TCCL) and solving the SPI cross-loader dilemma
- [x] Class unloading conditions (ClassLoader itself must be unreachable, all instances garbage collected)
- [x] Metaspace memory footprint and class metadata lifecycle

### 03. JVM Memory Areas & Object Layout
- [x] JVM Heap layout: Young Generation (Eden, Survivor S0/From, Survivor S1/To)
- [x] JVM Heap layout: Old (Tenured) Generation
- [x] Thread Stack memory: Frame allocation, `-Xss` configuration, thread density
- [x] Metaspace architecture (native memory, `-XX:MetaspaceSize`, `-XX:MaxMetaspaceSize`, compressed class space)
- [x] Code Cache (`-XX:ReservedCodeCacheSize`, JIT-compiled native code storage)
- [x] Off-Heap / Direct Memory (`-XX:MaxDirectMemorySize`, `Unsafe`, Direct ByteBuffers)
- [x] Object memory layout: 64-bit JVM header architecture
- [x] Object Mark Word bits: Hash code, GC age (4 bits = max 15), lock flags (biased, thin, fat)
- [x] Object Klass Word: Pointer to instance class metadata
- [x] Compressed OOPs (Ordinary Object Pointers, `-XX:+UseCompressedOops`, 32GB boundary)
- [x] Compressed Class Pointers (`-XX:+UseCompressedClassPointers`)
- [x] 8-byte object alignment and padding bytes
- [x] Array object layout (additional 4-byte array length field)
- [x] Thread Local Allocation Buffers (TLABs) bump-the-pointer allocation without locking
- [x] Escape Analysis: Scope determination (NoEscape, ArgEscape, GlobalEscape)
- [x] Scalar Replacement (deconstructing objects into primitive registers on stack)
- [x] OutOfMemoryError variant: `Java heap space` (allocation failure, memory leak)
- [x] OutOfMemoryError variant: `GC Overhead limit exceeded` (98%+ time in GC, <2% heap freed)
- [x] OutOfMemoryError variant: `Metaspace` (dynamic class generation, proxy leaks)
- [x] OutOfMemoryError variant: `Requested array size exceeds VM limit`
- [x] OutOfMemoryError variant: `Unable to create new native thread` (OS ulimit, thread stack exhaustion)
- [x] OutOfMemoryError variant: `Direct buffer memory`

### 04. Garbage Collection Algorithms & Fundamentals
- [x] Object Reachability: Directed acyclic object graph
- [x] GC Roots definition: Thread stack local variables, static references, JNI handles, JVM internal references
- [x] Weak Generational Hypothesis: Most objects die young, old objects rarely reference young objects
- [x] Mark-Sweep algorithm (Fragmentation downside)
- [x] Mark-Sweep-Compact algorithm (Compaction overhead, pointer relocation)
- [x] Copying / Scavenge algorithm (Eden to Survivor, semi-space efficiency)
- [x] Card Tables and Remembered Sets (RSet): Tracking Old-to-Young references
- [x] Write Barriers: Mutator interception to update Card Table entries
- [x] JVM Safepoints: What they are, how threads reach safepoints, polling pages
- [x] Stop-The-World (STW) pauses: Mechanics, mutator thread suspension
- [x] Strong references (`Object o = new Object()`)
- [x] Soft references (`SoftReference<T>`, memory-sensitive caches, GC clearing before OOM)
- [x] Weak references (`WeakReference<T>`, canonical maps, cleared on next GC cycle)
- [x] Phantom references (`PhantomReference<T>`, `ReferenceQueue`, post-mortem cleanup)
- [x] Deprecation of `finalize()` (JEP 421, resurrection hazards, ordering guarantees missing)
- [x] Modern object cleanup via `java.lang.ref.Cleaner`

### 05. GC Collectors & Tuning
- [x] Serial GC (`-XX:+UseSerialGC`): Single-threaded mark-copy, small heap ergonomics
- [x] Parallel GC (`-XX:+UseParallelGC`): Multi-threaded throughput collector, batch processing
- [x] Garbage-First (G1) GC (`-XX:+UseG1GC`): Default since Java 9, region-based heap architecture
- [x] G1 Region types: Eden, Survivor, Old, Humongous regions
- [x] G1 Phases: Initial Mark (STW), Concurrent Mark, Remark (STW), Cleanup, Mixed Collection
- [x] G1 Initiating Heap Occupancy Percent (`-XX:InitiatingHeapOccupancyPercent=45`)
- [x] Z Garbage Collector (ZGC) architecture: Ultra-low latency (<1ms pause times)
- [x] ZGC Colored Pointers: Reference metadata stored in unused 64-bit pointer bits
- [x] ZGC Load Barriers: Self-healing object pointers on dereference
- [x] Generational ZGC (`-XX:+UseZGC -XX:+ZGenerational` in Java 21)
- [x] Shenandoah GC (`-XX:+UseShenandoahGC`): Ultra-low pause using Brooks pointers / load-reference barriers
- [x] Epsilon GC (`-XX:+UseEpsilonGC`): No-op GC for performance benchmarking and ephemeral tasks
- [x] Collector selection criteria: Latency vs Throughput vs Memory Footprint
- [x] Unified GC Logging flags: `-Xlog:gc*`, `-Xlog:gc+phases=debug:file=gc.log:time,uptime,pid:filecount=5,filesize=100M`
- [x] Critical GC tuning flags: `-Xms`, `-Xmx`, `-XX:NewRatio`, `-XX:SurvivorRatio`, `-XX:MaxGCPauseMillis`
- [x] Container-aware JVM ergonomics: `-XX:+UseContainerSupport`, `-XX:MaxRAMPercentage`, CPU cgroup awareness

### 06. JIT Compilation & JVM Optimizations
- [x] Bytecode interpreter execution speed vs native execution
- [x] Tiered Compilation architecture: Tier 0 (Interpreter), Tier 1–3 (C1 Client Compiler), Tier 4 (C2 Server Compiler)
- [x] Method invocation and loop backedge profiling counters
- [x] On-Stack Replacement (OSR) compilation for long-running loops
- [x] Method Inlining: Mechanics, inline cache, size limits (`-XX:MaxInlineSize`, `-XX:FreqInlineSize`)
- [x] Loop optimizations: Loop unrolling, vectorization (SIMD), loop peeling, range check elimination
- [x] Escape analysis in JIT: Lock elision and scalar replacement
- [x] Deoptimization: Uncommon traps, class loading invalidating assumptions, falling back to interpreter
- [x] JVM Warmup curve and JIT compilation storms
- [x] JVM Intrinsics: Hardware-optimized native instructions (`Math.sin`, `System.arraycopy`, `StringLatin1`)
- [x] Diagnosing JIT: `-XX:+PrintCompilation`, `-XX:+UnlockDiagnosticVMOptions`, `-XX:+LogCompilation`
- [x] Microbenchmarking pitfalls: Dead-code elimination, constant folding

### 07. JVM Tools, Monitoring & Troubleshooting
- [x] `jcmd` Swiss-army knife: `GC.heap_dump`, `Thread.print`, `VM.flags`, `VM.system_properties`
- [x] `jstack`: Capturing thread dumps, parsing thread states (RUNNABLE, BLOCKED, WAITING, TIMED_WAITING)
- [x] `jmap`: Generating heap dumps (`-dump:live,format=b,file=heap.hprof`), class histogram (`-histo`)
- [x] `jstat`: Real-time GC sampling (`jstat -gcutil <pid> 1000`)
- [x] `jinfo`: Dynamically reading and modifying JVM manageable flags
- [x] JDK Flight Recorder (JFR): Continuous low-overhead production profiling (`-XX:StartFlightRecording`)
- [x] JDK Mission Control (JMC): Visualizing JFR recordings, lock contention, memory allocation flamegraphs
- [x] Async-profiler: Non-safepoint biased CPU and heap allocation profiling
- [x] VisualVM & Eclipse Memory Analyzer Tool (MAT): Dominator tree, shallow vs retained heap calculation
- [x] Thread dump analysis: Finding deadlocks, thread pool starvation, thread contention hotspots
- [x] Heap dump forensics: Identifying memory leak suspects, unclosed streams, duplicate strings
- [x] High CPU troubleshooting playbook: `top -H -p <pid>`, converting LWP thread ID to hex, matching in `jstack`
- [x] Memory Leak troubleshooting playbook: Step-by-step heap dump comparison over time

### 08. Performance Tuning Playbook
- [x] Performance engineering methodology: Measure → Profile → Identify Bottleneck → Isolate Change → Verify
- [x] Anti-pattern 1: String concatenation in tight loops vs `StringBuilder`
- [x] Anti-pattern 2: Autoboxing and unboxing in hot loops
- [x] Anti-pattern 3: Excessive temporary object allocation leading to Eden thrashing
- [x] Anti-pattern 4: CPU Cache False Sharing and `@Contended` padding
- [x] Anti-pattern 5: Lock contention and coarse-grained synchronization
- [x] Anti-pattern 6: Incorrect collection selection (e.g. `LinkedList` vs `ArrayList`)
- [x] Anti-pattern 7: Nested loops causing N+1 memory and computation expansion
- [x] Anti-pattern 8: Redundant or uncoordinated synchronization
- [x] Anti-pattern 9: High-frequency logging overhead and string format evaluation
- [x] Anti-pattern 10: Using exceptions for regular program control flow

### 09. JNI, Foreign Function & Memory API, and Unsafe
- [x] Java Native Interface (JNI) architecture: Native methods, JNIEnv, C headers (`javac -h`)
- [x] JNI performance overhead: Transition costs, pinning, copying data between JVM and native heap
- [x] JNI safety risks: JVM crashes (SIGSEGV), native memory leaks, lack of type safety
- [x] `sun.misc.Unsafe`: Off-heap memory, direct memory access, volatile/CAS operations
- [x] The deprecation and encapsulation of `sun.misc.Unsafe` (JEP 471)
- [x] Foreign Function & Memory (FFM) API overview (Project Panama, Java 22 final)
- [x] `Arena` and memory lifecycles: `Arena.ofConfined()`, `Arena.ofShared()`, `Arena.ofAuto()`
- [x] `MemorySegment` and `MemoryLayout`: Structured off-heap native memory allocation
- [x] Calling native C functions using `Linker` and `SymbolLookup`
- [x] `ByteBuffer.allocateDirect`: Off-heap native buffer mechanics, Cleaner-backed deallocation
- [x] Production trade-offs: When native code integration is justified vs pure Java

---

## Module 02: Language Fundamentals (Files 10–27)

### 10. Primitives, Wrappers, Operators & Control Flow
- [x] 8 primitive types, bit sizes, value ranges, IEEE 754 float representation
- [x] Integral overflow and underflow behavior (silent wraparound)
- [x] Floating-point precision pitfalls: `0.1 + 0.2 != 0.3`, `Double.NaN`, `Infinity`
- [x] Exact decimal calculations with `BigDecimal` (string constructor vs double constructor)
- [x] Binary Numeric Promotion rules in arithmetic expressions
- [x] Autoboxing and unboxing mechanics (`valueOf()` vs `xxxValue()`)
- [x] Autoboxing Cache boundaries: `IntegerCache` (-128 to 127), `ByteCache`, `ShortCache`, `LongCache`, `CharacterCache`
- [x] Reference identity (`==`) vs logical equality (`equals()`) on wrappers
- [x] Java expression evaluation order (strictly left-to-right)
- [x] Short-circuit logical operators (`&&`, `||`) vs non-short-circuit bitwise operators (`&`, `|`)
- [x] Operator precedence traps (e.g., `+` vs `<<`, assignment operator right-associativity)
- [x] Bitwise operators: Bit shift (`<<`, `>>` signed, `>>>` unsigned)
- [x] Ternary operator typing rules: Unboxing and numeric promotion surprises
- [x] Switch statement: Classic fallthrough, compile-time tableswitch vs lookupswitch
- [x] Switch expressions: `->` arrow syntax, `yield` statement, exhaustiveness
- [x] Enhanced for-loop (`for-each`): Under-the-hood compilation (Iterable vs Array)
- [x] Labeled breaks and continues
- [x] Local Variable Type Inference (`var`): Valid usage, limits, and compiler type inference rules

### 11. Strings Deep Dive
- [x] `java.lang.String` immutability rationale: Security, caching, thread-safety, hashcode stability
- [x] String Constant Pool (intern pool): Storage in Heap (since Java 7), `String.intern()`
- [x] `String` vs `StringBuilder` vs `StringBuffer`: Mutability, thread-safety, capacity expansion
- [x] Compact Strings (Java 9): LATIN1 (1 byte per char) vs UTF16 (2 bytes per char), coder byte flag
- [x] String concatenation compilation: Java 8 `StringBuilder` vs Java 9+ `invokedynamic` with `StringConcatFactory`
- [x] Switch on Strings: Under-the-hood compilation using `hashCode()` + `.equals()` verification
- [x] Regular Expressions in Java: `Pattern`, `Matcher`, and Catastrophic Backtracking (ReDoS)
- [x] Text Blocks (Java 15): Strip indent rules, escape delimiters, formatting
- [x] `String.format` / `formatted()` overhead vs concatenation
- [x] Charset encoding and decoding pitfalls (`StandardCharsets.UTF_8` vs system platform default)
- [x] String memory footprint and String Deduplication in G1 GC (`-XX:+UseStringDeduplication`)

### 12. Arrays & Varargs
- [x] Array memory layout: Contiguous heap allocation, length header, element references
- [x] Array covariance (`Object[] objArr = new String[5];`)
- [x] Runtime `ArrayStoreException` caused by array covariance
- [x] Multi-dimensional arrays: Jagged / Ragged array representation
- [x] `java.util.Arrays` utility methods (`binarySearch`, `sort`, `mismatch`, `equals` vs `deepEquals`)
- [x] `System.arraycopy`: Native memory block copy performance advantages
- [x] Varargs syntax (`...`): Under-the-hood array allocation
- [x] Varargs method overloading ambiguities and precedence
- [x] Array vs `ArrayList` trade-offs: Memory density, primitive storage, resizing costs

### 13. Classes, Objects, Constructors & Initialization Order
- [x] Object instantiation lifecycle: Allocation, zeroing, constructor invocation
- [x] Static initialization blocks (`static { ... }`)
- [x] Instance initialization blocks (`{ ... }`)
- [x] Detailed Class Initialization Order: Superclass static → Subclass static → Superclass instance → Superclass constructor → Subclass instance → Subclass constructor
- [x] The `final` keyword on fields, methods, classes, and method parameters
- [x] Blank final fields and constructor initialization requirements
- [x] Constructor chaining: `this(...)` and `super(...)` placement constraints
- [x] The "this escape" vulnerability during construction (leaking uninitialized references to other threads)
- [x] Effectively final variables in local classes and lambda captures

### 14. OOP Pillars & Class Relationships
- [x] Encapsulation: Access boundaries, data hiding, invariants enforcement
- [x] Abstraction: Decoupling implementation from contract
- [x] Inheritance: Code reuse vs tight coupling
- [x] Polymorphism: Subtype polymorphism, parametric polymorphism (generics), ad-hoc polymorphism (overloading)
- [x] Composition over Inheritance principle: Design rationale and real-world examples
- [x] Class relationships: Association (Uses-a), Aggregation (Has-a, weak), Composition (Contains-a, lifecycle bound)
- [x] Liskov Substitution Principle (LSP) in practice: Preconditions, postconditions, and invariant rules
- [x] Fragile Base Class Problem: How subclass overrides break when superclass implementation changes

### 15. Method Semantics: Overloading, Overriding & Hiding
- [x] Overload resolution 3-phase algorithm: Phase 1 (No boxing/varargs), Phase 2 (Boxing allowed), Phase 3 (Varargs allowed)
- [x] Most specific method rule in overloading and ambiguous call compile errors
- [x] Method Overriding rules: Same signature, accessible visibility, compatible return type
- [x] Covariant Return Types in overridden methods
- [x] Checked exception rules in overriding (cannot throw broader or new checked exceptions)
- [x] Static vs Dynamic Binding: `invokestatic`, `invokespecial`, `invokevirtual`, `invokeinterface`
- [x] Static Method Hiding: Why static methods cannot be overridden
- [x] Field Hiding / Shadowing: Variable resolution based on reference type, not object type
- [x] Java's Pass-by-Value reality (primitives pass value; references pass reference-pointer value)
- [x] Recursion, stack depth, and `StackOverflowError` thresholds

### 16. Interfaces & Abstract Classes
- [x] Interface contracts: Implicit `public static final` fields, implicit `public abstract` methods
- [x] Default methods in interfaces (`default` keyword): Purpose, library evolution
- [x] Static methods in interfaces: Non-inheritable utility methods
- [x] Private methods in interfaces (Java 9): Code reuse between default methods
- [x] Functional Interfaces and `@FunctionalInterface` annotation criteria
- [x] Abstract Class vs Interface architectural decision guide
- [x] Marker Interfaces (e.g., `Serializable`, `Cloneable`, `RandomAccess`) vs Annotations
- [x] Multiple inheritance of behavior in interfaces: Diamond Problem resolution rules (Classes win; Sub-interfaces win)
- [x] Sealed interfaces (`sealed ... permits`): Restricting hierarchy implementations
- [x] Backward-compatible API evolution techniques

### 17. Inner, Nested, Anonymous & Local Classes
- [x] Static Nested Classes: Outer class coupling, memory independence
- [x] Non-static Member Inner Classes: Hidden synthetic enclosing instance reference (`Outer.this`)
- [x] Memory leaks caused by inner classes retaining outer instances (e.g., in UI listeners or long-lived caches)
- [x] Local Classes: Scope within methods, variable capture rules
- [x] Anonymous Inner Classes: Syntax, single-use classes, bytecode generation (`Outer$1.class`)
- [x] Anonymous classes vs Lambdas: Meaning of `this`, synthetic class generation vs dynamic call sites

### 18. Enums
- [x] Enum compiler generation: Subclassing `java.lang.Enum<E>`, `final` class
- [x] Enum methods: `values()` array allocation cost, `valueOf()`, `ordinal()` dangers
- [x] Enum fields and constructors: Private by default, executed once per constant
- [x] Constant-specific class bodies (abstract methods implemented uniquely per constant)
- [x] `EnumSet`: High-performance bit-vector implementation (`RegularEnumSet` vs `JumboEnumSet`)
- [x] `EnumMap`: Array-indexed lookup table performance superiority over `HashMap`
- [x] Enum Singleton Pattern: Protection against reflection and deserialization attacks
- [x] Strategy Enums: Passing algorithmic behavior through enum constants
- [x] Serialization of Enums: Name-based serialization guarantees

### 19. Records, Sealed Classes & Pattern Matching
- [x] Records (Java 16): Canonical constructor, components, implicit accessors, equals, hashCode, toString
- [x] Compact Constructors in records: Validation and normalization idioms
- [x] Record immutability limits: Shallow immutability when holding mutable references
- [x] Record serialization: Custom `readObject` ignored; constructed strictly via canonical constructor
- [x] Sealed Classes and Interfaces (Java 17): `sealed`, `non-sealed`, `final`, `permits` clause
- [x] Modeling Algebraic Data Types (Sum types via sealed hierarchies + Product types via records)
- [x] Pattern matching for `instanceof` (Java 16): Binding variables without explicit casting
- [x] Pattern matching for `switch` (Java 21): Type patterns, `null` case handling
- [x] Guarded patterns in switch (`when` clause)
- [x] Record patterns (Java 21): Deconstructing records directly in patterns
- [x] Exhaustiveness checking in sealed switch statements: Eliminating `default` branches
- [x] Unnamed patterns and variables (`_`) (Java 22, JEP 456)

### 20. Access Control, Packages & JPMS
- [x] Four Java access modifiers: `public`, `protected`, package-private (default), `private`
- [x] `protected` access subtleties: Access within package vs across package via inheritance
- [x] Package encapsulation strategies in enterprise codebases
- [x] Java Platform Module System (JPMS, Java 9): `module-info.java`
- [x] Module directives: `requires`, `requires transitive`, `exports`, `exports ... to`
- [x] Strong encapsulation in JPMS: Encapsulated internal packages unreachable by reflection
- [x] Deep reflection access via `opens` and `opens ... to`
- [x] Command line migration escape hatches: `--add-opens`, `--add-exports`, `--add-reads`
- [x] Split Packages problem: Two JARs defining classes in the same package
- [x] ServiceLoader pattern in modular Java (`uses` and `provides ... with`)

### 21. Object Class Contract, Copying & Immutability
- [x] The `equals(Object)` mathematical contract: Reflexive, Symmetric, Transitive, Consistent, Non-null
- [x] The `hashCode()` contract: Consistency, equal objects must have equal hashCodes
- [x] Consequence of breaking `equals`/`hashCode`: Lost elements in `HashMap`/`HashSet`
- [x] `toString()` contract and best practices for debugging and security (PII redaction)
- [x] `compareTo(T)` contract: Consistency with `equals()` and sorting stability
- [x] `Object.clone()` flaws: `CloneNotSupportedException`, shallow copy default, lack of constructor invocation
- [x] Shallow Copy vs Deep Copy: Memory graph implications
- [x] Defensive Copying idiom (in constructors and accessors)
- [x] Copy Constructors and static factory copy methods
- [x] Blueprint for designing truly Immutable Classes (Effective Java Item 17)
- [x] Builder Pattern for complex immutable objects
- [x] Value-based classes (warnings against identity operations)
- [x] Project Valhalla direction: Identity-free value objects (`inline` classes)

### 22. Generics Fundamentals
- [x] Compile-time type safety rationale: Eliminating `ClassCastException` at runtime
- [x] Generic Classes and Generic Interfaces: Type parameters syntax (`<T>`, `<K, V>`)
- [x] Generic Methods: Independent method type parameters
- [x] Bounded Type Parameters: Upper bounds (`<T extends Number>`)
- [x] Multiple bounds syntax (`<T extends Comparable<T> & Serializable>`)
- [x] Raw Types hazards: Loss of type safety, compiler unchecked warnings
- [x] Diamond Operator (`<>`) type inference
- [x] Static generic factory methods
- [x] Why generic array creation is forbidden (`new T[10]` compile error)

### 23. Generics Advanced
- [x] Type Erasure: How the JVM compiles generics into raw types and casts
- [x] Synthetic Bridge Methods: Ensuring polymorphism works across type erasure
- [x] Heap Pollution: Storing references of incompatible parameterized types
- [x] Reifiable vs Non-reifiable types
- [x] Wildcards: Unbounded (`<?>`), Upper Bounded (`<? extends T>`), Lower Bounded (`<? super T>`)
- [x] The PECS Principle: Producer Extends, Consumer Super
- [x] Wildcard Capture and helper method idiom (`captureHelper`)
- [x] Recursive Type Bounds (`<T extends Comparable<T>>`)
- [x] Generic Varargs and `@SafeVarargs` annotation requirements
- [x] Type inference enhancements across Java releases
- [x] Accessing generic type information at runtime via Reflection (`ParameterizedType`, Super Type Tokens)

### 24. Exceptions Fundamentals
- [x] Java Exception Hierarchy: `Throwable` → `Error` vs `Exception` → `RuntimeException`
- [x] Checked Exceptions vs Unchecked Exceptions: Philosophical rationale and modern consensus
- [x] JVM Error category: Hardware failures, resource exhaustion (`OutOfMemoryError`, `StackOverflowError`)
- [x] `try-catch-finally` execution control flow mechanics
- [x] The danger of `return` or `throw` inside a `finally` block (swallowing previous exceptions)
- [x] Multi-catch block syntax (`catch (IOException | SQLException e)`) and finality
- [x] Exception chaining and root cause propagation (`new Exception("msg", cause)`)
- [x] `Throwable.fillInStackTrace()` performance overhead and stack walking costs
- [x] Disabling stack trace generation for lightweight flow exceptions

### 25. Exceptions Advanced & Best Practices
- [x] Try-with-resources statement: Syntax and bytecode translation
- [x] `AutoCloseable` vs `Closeable`: Idempotence and exception signature differences
- [x] Suppressed Exceptions: Tracking secondary exceptions during resource closure (`getSuppressed()`)
- [x] Designing custom domain exception hierarchies (Checked business exceptions vs Unchecked system faults)
- [x] Exception Translation / Wrapping pattern in layered architectures
- [x] Anti-pattern: Catching `Throwable` or `Exception` indiscriminately
- [x] Anti-pattern: Log and Throw (duplicate logging spam)
- [x] Handling exceptions inside Lambdas and Stream pipelines
- [x] Uncaught Exception Handlers: `Thread.setDefaultUncaughtExceptionHandler`
- [x] Fail-Fast vs Fail-Safe system design philosophy

### 26. Annotations & Annotation Processing
- [x] Annotation syntax: `@interface`, element types, default values
- [x] Meta-annotations: `@Retention` (SOURCE, CLASS, RUNTIME)
- [x] Meta-annotations: `@Target` (ElementType: TYPE, METHOD, FIELD, PARAMETER, etc.)
- [x] Meta-annotations: `@Documented`, `@Inherited`
- [x] Repeatable annotations: `@Repeatable` and container annotations
- [x] Type Annotations (Java 8, `ElementType.TYPE_USE`) for static analysis checkers
- [x] Runtime annotation processing via Reflection API (`getAnnotation()`, `isAnnotationPresent()`)
- [x] Compile-time Annotation Processing (`javax.annotation.processing.Processor`)
- [x] Code generation via Filer and abstract syntax tree integration (Lombok, MapStruct, Dagger)

### 27. Reflection, Proxies & Method Handles
- [x] Java Reflection API: `Class<T>`, `Method`, `Field`, `Constructor`
- [x] Reflective instantiation and `setAccessible(true)` mechanics
- [x] Performance overhead of reflection: JIT inlining barriers, boxing, access checks
- [x] Reflection barriers in modern Java: JPMS module system (`InaccessibleObjectException`)
- [x] Dynamic Proxies (`java.lang.reflect.Proxy`): Dynamic interface implementation via `InvocationHandler`
- [x] Limitations of JDK Dynamic Proxies (Interfaces only vs Bytecode manipulation like ByteBuddy/CGLIB for classes)
- [x] Method Handles API (`java.lang.invoke.MethodHandle`, `MethodHandles.Lookup`): Direct, typed, low-overhead references
- [x] `VarHandle` (Java 9): Safe, high-performance replacement for `sun.misc.Unsafe` field accessors
- [x] Security risks of unrestricted reflection in enterprise applications

---

## Module 03: Collections (Files 28–35)

### 28. Collections Overview, Hierarchy & Complexity
- [x] Complete Java Collections Framework (JCF) architecture: `Iterable` → `Collection` (`List`, `Set`, `Queue`) and `Map`
- [x] Big-O Time and Space Complexity Master Matrix (Access, Search, Insertion, Deletion)
- [x] Memory footprint overhead per element across different collection implementations
- [x] Array-backed vs Node-linked data structure trade-offs (Cache locality vs Fragmented pointers)
- [x] Fail-Fast vs Fail-Safe iterator mechanisms and the `modCount` field
- [x] Enterprise collection selection decision trees for high-throughput systems

### 29. List Implementations
- [x] `ArrayList` internal structure: Object array backing, default capacity (10), lazy allocation
- [x] `ArrayList` growth algorithm: $1.5\times$ expansion (`oldCapacity + (oldCapacity >> 1)`) and `Arrays.copyOf`
- [x] `ArrayList.trimToSize()` and `ensureCapacity()` optimization
- [x] `LinkedList` internals: Doubly-linked list, `Node<E>` overhead (24 bytes per node on 64-bit JVM)
- [x] Cache locality truth: Why `ArrayList` outperforms `LinkedList` even on random insertions
- [x] Legacy list classes: `Vector` (synchronized method overhead) and `Stack` (bad inheritance from Vector)
- [x] `CopyOnWriteArrayList`: Volatile array reference, array copy on write, lock-free iteration
- [x] `Arrays.asList()` traps: Fixed-size list, backed by original array, structural mutations throw
- [x] `List.of()` (Java 9): True immutable list, null rejection, compact internal representations
- [x] Sublist views (`List.subList()`): Shared backing list, `ConcurrentModificationException` risks

### 30. HashMap Internals
- [x] `HashMap` internal architecture: Array of buckets (`Node<K, V>[] table`)
- [x] Hashing & Bit-Spreading function: `(h = key.hashCode()) ^ (h >>> 16)` to minimize bucket collisions
- [x] Calculating bucket index: Bitwise AND `(n - 1) & hash` vs expensive modulo `%`
- [x] Why table capacity is strictly a power of two ($2^n$)
- [x] Collision resolution: Singly-linked list chaining
- [x] Red-Black Treeification threshold: Treeifying list when bucket length $\ge 8$ and table capacity $\ge 64$
- [x] Untreeification threshold: Reverting tree back to linked list when node count shrinks to $\le 6$
- [x] Table resizing and rehashing: Doubling capacity, bit-index check (`(e.hash & oldCap) == 0`) preserving order
- [x] Load Factor ($0.75$) mathematical balance between space and time
- [x] Initial capacity sizing formula: $\lceil \text{expectedElements} / \text{loadFactor} \rceil$
- [x] Java 7 vs Java 8 differences: Top insertion vs tail insertion; elimination of the circular infinite loop bug
- [x] `null` key handling: Always stored in bucket 0 with hash 0
- [x] Broken `hashCode()` consequences: Table skew, degradation to $O(N)$ or $O(\log N)$
- [x] Mutable keys catastrophe: Modifying key after insertion makes element unretrievable

### 31. Other Maps & ConcurrentMap Overview
- [x] `LinkedHashMap` internals: `HashMap.Node` extended with `before` and `after` pointers
- [x] `LinkedHashMap` ordering modes: Insertion-order vs Access-order
- [x] Building an LRU Cache with `LinkedHashMap` by overriding `removeEldestEntry()`
- [x] `TreeMap`: NavigableMap backed by Red-Black Self-Balancing Binary Search Tree ($O(\log N)$)
- [x] `WeakHashMap`: Weakly referenced keys, `ReferenceQueue` polling, ephemeral metadata caching
- [x] `IdentityHashMap`: Reference equality (`==`) hashing using `System.identityHashCode()`, linear probing
- [x] `EnumMap`: Array-indexed by enum `ordinal()`, zero collision, compact memory footprint
- [x] `Hashtable`: Synchronized legacy map, null key/value rejection
- [x] `ConcurrentHashMap` Java 7 design: Segmented Locking (ReentrantLock per Segment array)
- [x] `ConcurrentHashMap` Java 8+ design: CAS for empty bucket initialization, `synchronized` lock per bucket head
- [x] `ConcurrentHashMap.size()` implementation: `CounterCell` striping (LongAdder concept)
- [x] Atomic compute methods: `computeIfAbsent()`, `computeIfPresent()`, `merge()`
- [x] `ConcurrentSkipListMap`: Thread-safe sorted map backed by probabilistic SkipList ($O(\log N)$)

### 32. Sets, Queues, Deques & PriorityQueue
- [x] `HashSet` internals: Backed by private `HashMap` instance, dummy `PRESENT` object value
- [x] `LinkedHashSet` internals: Backed by `LinkedHashMap` for predictable iteration order
- [x] `TreeSet` internals: Backed by `TreeMap`
- [x] Queue interface method contracts: Throws exception (`add`, `remove`, `element`) vs Returns special value (`offer`, `poll`, `peek`)
- [x] Deque (Double Ended Queue) interface: Stack and Queue unified operations
- [x] `ArrayDeque`: Resizable circular array buffer, superiority over `LinkedList` and `Stack`
- [x] `PriorityQueue`: Unbounded priority heap backed by binary min-heap array
- [x] `PriorityQueue` sift-up and sift-down operations ($O(\log N)$ insert/remove, $O(1)$ peek)
- [x] `PriorityQueue` ordering ties and non-stable sorting behavior

### 33. Comparable, Comparator & Iterators
- [x] `Comparable<T>` interface: Natural ordering, `compareTo(T o)`
- [x] `Comparator<T>` interface: Custom ordering strategies, lambda syntax, default methods
- [x] Comparator composition: `thenComparing`, `reversed`, `nullsFirst`, `nullsLast`
- [x] Consistency between `compareTo` / `compare` and `equals` (Mandatory for sorted collections)
- [x] Sorting algorithms in Java: Dual-Pivot Quicksort (for primitives) vs TimSort (for objects)
- [x] TimSort mechanics: Adaptive merge sort, identifying runs, minimum run length, stability guarantees
- [x] `Iterator`: `hasNext()`, `next()`, `remove()`
- [x] `ListIterator`: Bidirectional iteration, element replacement, index tracking
- [x] `Spliterator` (Java 8): Parallel decomposition, characteristics (`ORDERED`, `DISTINCT`, `SORTED`, `SIZED`, etc.)
- [x] `ConcurrentModificationException`: Why it happens during iteration and how to fix it cleanly

### 34. Immutable, Unmodifiable, Utility & Sequenced Collections
- [x] `Collections.unmodifiableList()`: Read-only wrapper view around a mutable underlying list
- [x] True Immutable Collections (Java 9+): `List.of()`, `Set.of()`, `Map.of()`, `Map.ofEntries()`
- [x] `List.copyOf()`, `Set.copyOf()`, `Map.copyOf()` defensive copy behavior
- [x] Unmodifiable wrapper vs True Immutable collection comparison
- [x] Null policy differences: JCF allows nulls; Java 9+ factory methods throw `NullPointerException`
- [x] Utility methods: `Collections.sort()`, `Collections.binarySearch()`, `Collections.synchronizedList()`
- [x] The Sequenced Collections API (Java 21, JEP 431): Solving the missing first/last element interface gap
- [x] `SequencedCollection`: `addFirst()`, `addLast()`, `getFirst()`, `getLast()`, `reversed()`
- [x] `SequencedSet` and `SequencedMap` interfaces and operations

### 35. Custom Collections & Custom Hash Keys
- [x] Extending `AbstractList`, `AbstractSet`, and `AbstractMap` base classes
- [x] Implementing a custom Resizable Circular Dynamic Array
- [x] Implementing a custom Hash Table with open addressing and linear probing
- [x] Implementing a custom thread-safe LRU Cache with node pointers
- [x] Implementing a custom `Iterator` and `Spliterator`
- [x] Designing bulletproof hash keys: Immutability, cached hashcode calculation, composite keys
- [x] Common hash key bugs: Mutable fields modified after map insertion
- [x] Testing custom collections: Stress tests, edge conditions, mutation detection

---

## Module 04: Functional & Modern Java (Files 36–40)

### 36. Lambdas, Functional Interfaces & Method References
- [x] Lambda expression syntax and type inference
- [x] Anonymous Inner Class vs Lambda compilation: Bytecode inspection
- [x] `invokedynamic` (INDY) instruction and `LambdaMetafactory` call site linkage
- [x] Capturing lambdas (closures capturing variables) vs Non-capturing lambdas (zero allocation singleton)
- [x] The Effectively Final variable capture restriction and why it exists
- [x] Meaning of `this` inside a lambda (lexical scoping) vs anonymous class (inner class instance)
- [x] Core Functional Interfaces: `Function<T, R>`, `Predicate<T>`, `Supplier<T>`, `Consumer<T>`
- [x] Primitive functional specializations: `IntFunction`, `LongPredicate`, `DoubleConsumer`, `ToIntFunction`
- [x] Two-arity interfaces: `BiFunction`, `BiPredicate`, `BiConsumer`
- [x] Method Reference categories: Static methods (`Class::staticMethod`), Bound instance (`instance::method`), Unbound instance (`Class::instanceMethod`), Constructor (`Class::new`)
- [x] Function composition: `andThen()`, `compose()`, `Predicate.and()`, `Predicate.or()`, `Predicate.negate()`

### 37. Streams Pipeline & Intermediate Operations
- [x] Stream execution model: Stream source → Intermediate operations → Terminal operation
- [x] Lazy evaluation: Intermediate operations do not execute until terminal operation is invoked
- [x] Stream pipeline fusion: Loop fusion combining multiple operations into a single traversal pass
- [x] Stateless operations (`map`, `filter`, `flatMap`, `mapMulti`)
- [x] Stateful operations (`sorted`, `distinct`, `limit`, `skip`) and memory buffers
- [x] Short-circuiting operations (`findFirst`, `findAny`, `anyMatch`, `allMatch`, `noneMatch`)
- [x] `flatMap` transformation mechanics vs `map`
- [x] `takeWhile` and `dropWhile` operations (Java 9)
- [x] Primitive Streams: `IntStream`, `LongStream`, `DoubleStream` (avoiding boxing overhead, `summaryStatistics()`)
- [x] Infinite Streams: `Stream.iterate()` and `Stream.generate()` with bounds
- [x] Stream reuse error: `IllegalStateException: stream has already been operated upon or closed`
- [x] Stream Spliterators: Pipeline splitting, characteristics propagation

### 38. Collectors, Terminal Operations & Parallel Streams
- [x] Standard Collectors: `toList()`, `toSet()`, `toCollection()`, `toMap()` with merge functions
- [x] Grouping and Partitioning: `groupingBy(classifier, downstreamCollector)`, `partitioningBy()`
- [x] Downstream reduction collectors: `mapping()`, `filtering()`, `flatMapping()`, `counting()`, `summarizingInt()`
- [x] `Collectors.teeing()` (Java 12): Merging results of two downstream collectors
- [x] Custom Collector implementation via `Collector.of()`: Supplier, Accumulator, Combiner, Finisher, Characteristics
- [x] `Stream.reduce()` rules: Identity, Accumulator, Combiner associative requirements
- [x] `Stream.toList()` (Java 16, unmodifiable list) vs `Collectors.toList()` (mutable `ArrayList`)
- [x] Parallel Streams architecture: Splitting data and processing on `ForkJoinPool.commonPool()`
- [x] When Parallel Streams hurt performance: Small dataset overhead, expensive splitting, cache misses
- [x] Common Pool Starvation: Blocking IO tasks inside parallel streams stalling the JVM
- [x] Stateful lambda hazards in parallel pipelines: Concurrency race conditions
- [x] Stream Gatherers (Java 22 preview, JEP 461/473/485) custom intermediate operations

### 39. Optional & Functional Style
- [x] `java.util.Optional<T>` design intent: Return type for methods that may not yield a value
- [x] `Optional.of()` vs `Optional.ofNullable()` vs `Optional.empty()`
- [x] Transformation methods: `map()`, `flatMap()`, `filter()`, `or()`, `stream()`
- [x] `orElse()` (eager evaluation) vs `orElseGet()` (lazy supplier evaluation) trap
- [x] `orElseThrow()` idiomatic usage
- [x] Top Optional Anti-patterns: `Optional.get()` without checking, Optional as class fields, Optional as method parameters
- [x] Optional in collections anti-pattern (`List<Optional<User>>`)
- [x] `Objects.requireNonNull()` and defensive parameter validation
- [x] Null Object Pattern vs Optional
- [x] Designing clean, null-safe enterprise domain models

### 40. Java Time API
- [x] Legacy date problems: `java.util.Date` and `Calendar` mutability, zero-indexed months, lack of thread-safety
- [x] Java 8 Date-Time Architecture (`java.time`, JSR 310): Immutability, thread-safety, clarity
- [x] Machine time vs Human time: `Instant` (UTC epoch timestamp) vs `LocalDateTime`
- [x] Timezone-aware date models: `ZonedDateTime` and `OffsetDateTime` (ZoneId vs ZoneOffset)
- [x] Date-only and Time-only models: `LocalDate`, `LocalTime`
- [x] Intervals: `Duration` (time-based, seconds/nanos) vs `Period` (date-based, years/months/days)
- [x] Daylight Saving Time (DST) spring-forward and fall-back transition gaps and overlaps
- [x] Formatting and parsing: Thread-safe `DateTimeFormatter`
- [x] `java.time.Clock` abstraction for deterministic unit testing of time-dependent logic
- [x] Interoperability and migration from legacy `Date`/`Calendar` to `java.time`

---

## Module 05: Concurrency (Files 41–54)

### 41. Threads Lifecycle & ThreadLocal
- [x] OS Native Threads (Kernel threads) vs Java Platform Threads (1:1 mapping)
- [x] `Thread` vs `Runnable` vs `Callable<V>` contracts
- [x] Java Thread Lifecycle States: `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, `TERMINATED`
- [x] User threads vs Daemon threads (`setDaemon(true)`): JVM shutdown conditions
- [x] Thread Interruption Protocol: `interrupt()`, `isInterrupted()`, and static `Thread.interrupted()` (clears status)
- [x] Proper handling of `InterruptedException` (Restore interrupted status or propagate)
- [x] `Thread.join()` mechanics and coordination
- [x] Thread priorities and why they cannot be relied upon
- [x] `ThreadLocal` internal architecture: `Thread` instance holding `ThreadLocalMap`
- [x] `ThreadLocalMap` WeakReference keys and strong reference values
- [x] The silent ThreadLocal Memory Leak in thread pools (reused threads keeping values forever)
- [x] Proper cleanup: `try ... finally { threadLocal.remove(); }`
- [x] `InheritableThreadLocal` and its limitations
- [x] `ScopedValue` (Project Loom, Java 21+): Immutable, bounded lifetime thread-local replacement

### 42. Synchronization & Monitors
- [x] Intrinsic Locks (Monitors): Every Java object as a monitor
- [x] `synchronized` method (locking on `this` or `Class` object) vs `synchronized` block (locking on explicit object)
- [x] Bytecode mechanics: `monitorenter` and `monitorexit` instructions (with exception handling table)
- [x] Object Header Mark Word: 2-bit lock state tags (01 unlocked, 00 thin/lightweight, 10 fat/heavyweight, 11 marked for GC)
- [x] Biased Locking: History, deprecation in Java 15 (JEP 374), and removal rationale
- [x] Lightweight Locking: CAS on the Mark Word, stack-allocated BasicObjectLock
- [x] Heavyweight Locking (Lock Inflation): Allocating native OS mutex `ObjectMonitor`
- [x] Lock Contention: Adaptive spinning before parking the thread
- [x] Lock Coarsening: JIT merging adjacent synchronization blocks on the same monitor
- [x] Lock Elision: JIT eliminating synchronization on non-escaping objects
- [x] Monitor Reentrancy: Recursion counter in monitor structure
- [x] Condition synchronization: `wait()`, `notify()`, `notifyAll()`
- [x] Why `wait()` must be called in a loop checking the predicate (Spurious Wakeups)
- [x] Building a thread-safe Producer-Consumer queue with raw monitors

### 43. Java Memory Model, Volatile & Happens-Before
- [x] Shared memory concurrency problems: Visibility, Atomicity, Instruction Reordering
- [x] Hardware CPU Cache architectures (L1, L2, L3 caches, Store Buffers, Invalid Queues)
- [x] Compiler and CPU out-of-order execution optimizations
- [x] Java Memory Model (JMM, JSR 133) formal specification
- [x] Happens-Before Relationship rules: Program order rule, Monitor lock rule, Volatile variable rule, Thread start/join rules, Transitivity rule
- [x] The `volatile` keyword semantics: Guaranteed visibility, prevention of instruction reordering
- [x] Hardware Memory Barriers: LoadLoad, StoreStore, LoadStore, StoreLoad barriers
- [x] `volatile` limits: Guarantees visibility, but does NOT guarantee atomicity (e.g., `count++` race)
- [x] Double-Checked Locking (DCL) Singleton pattern: Why `volatile` is mandatory (half-initialized object publication)
- [x] Safe Publication idioms: Static initializers, final fields, volatile references, locks
- [x] `final` field semantics in the JMM: Freeze action guaranteeing visibility without synchronization
- [x] `VarHandle` access modes (Plain, Opaque, Release/Acquire, Volatile)

### 44. Locks & Conditions
- [x] `java.util.concurrent.locks.Lock` interface vs intrinsic `synchronized` monitors
- [x] `ReentrantLock`: Explicit lock acquisition (`lock()`), unlocking in `finally`
- [x] Non-blocking lock acquisition: `tryLock()` and timed `tryLock(timeout, unit)`
- [x] Interruptible lock acquisition: `lockInterruptibly()`
- [x] Fairness policies: Fair locks (FIFO queue) vs Non-fair locks (higher throughput, starvation risk)
- [x] AbstractQueuedSynchronizer (AQS) architecture: FIFO wait queue, atomic `state` integer, Node states
- [x] `Condition` interface: Multiple condition wait-sets per lock (`notFull`, `notEmpty`)
- [x] `Condition.await()` and `Condition.signal()` / `signalAll()`
- [x] `ReentrantReadWriteLock`: Shared read lock, exclusive write lock, writer starvation issues
- [x] `StampedLock` (Java 8): Optimistic read validation (`tryOptimisticRead()`, `validate()`), upgrade locks
- [x] Lock Striping technique for high-concurrency data structures
- [x] Comprehensive Decision Guide: When to use `synchronized` vs `ReentrantLock` vs `StampedLock`

### 45. Atomics, CAS & Lock-Free Programming
- [x] Hardware Compare-And-Swap (CAS) primitive instruction (`CMPXCHG` on x86)
- [x] Optimistic concurrency: Loop with CAS until success
- [x] The ABA Problem in CAS and resolution using version stamps
- [x] `AtomicInteger`, `AtomicLong`, `AtomicBoolean`, `AtomicReference`
- [x] `AtomicStampedReference` and `AtomicMarkableReference` for ABA prevention
- [x] High-contention scaling: Why `AtomicLong` bottlenecks on memory bus sync
- [x] `LongAdder` and `LongAccumulator`: Cell-striping, dynamic expansion under contention
- [x] Theoretical concurrency guarantees: Lock-Free vs Wait-Free vs Obstruction-Free
- [x] Implementing a lock-free Stack (Treiber Stack) using `AtomicReference`
- [x] CPU Cache Line False Sharing: 64-byte cache line invalidation
- [x] Mitigation of false sharing: Manual padding and `@jdk.internal.vm.annotation.Contended`

### 46. Executors & Thread Pools
- [x] Executor Framework hierarchy: `Executor` → `ExecutorService` → `ThreadPoolExecutor`
- [x] `ThreadPoolExecutor` core parameters: `corePoolSize`, `maximumPoolSize`, `keepAliveTime`, `unit`, `workQueue`, `threadFactory`, `handler`
- [x] Worker thread allocation algorithm: Core pool → Work Queue → Max pool → Rejection Handler
- [x] Work Queue options: `LinkedBlockingQueue` (unbounded OOM risk), `ArrayBlockingQueue` (bounded), `SynchronousQueue` (direct handoff)
- [x] Rejection Policies: `AbortPolicy` (throws exception), `CallerRunsPolicy` (backpressure), `DiscardPolicy`, `DiscardOldestPolicy`
- [x] Thread pool sizing formulas: CPU-bound tasks ($N_{\text{cpu}} + 1$) vs IO-bound tasks ($N_{\text{cpu}} \times (1 + W/C)$)
- [x] `ScheduledExecutorService`: Delayed and periodic task execution (`scheduleAtFixedRate` vs `scheduleWithFixedDelay`)
- [x] `Future<V>` interface: `get()`, cancellation, limitations (blocking, no composition)
- [x] Graceful shutdown protocol: `shutdown()`, `awaitTermination()`, `shutdownNow()`
- [x] Production misconfigurations: Unbounded queues, default thread names, unhandled exceptions

### 47. CompletableFuture & Async Programming
- [x] `CompletableFuture<T>`: Asynchronous programming, manual completion (`complete()`, `completeExceptionally()`)
- [x] Transforming futures: `thenApply()` (sync) vs `thenApplyAsync()` (async on executor)
- [x] Chaining dependent futures: `thenCompose()` (monadic flatMap)
- [x] Combining independent futures: `thenCombine()`, `thenAcceptBoth()`
- [x] Multi-future aggregation: `CompletableFuture.allOf()` and `CompletableFuture.anyOf()`
- [x] Asynchronous exception handling: `exceptionally()`, `handle()`, `whenComplete()`
- [x] Thread pool assignment: Default `ForkJoinPool.commonPool()` vs dedicated custom executors
- [x] Timeout handling in CompletableFuture: `orTimeout()` and `completeOnTimeout()` (Java 9)
- [x] Anti-pattern: Blocking with `.join()` or `.get()` inside async pipelines
- [x] Architectural comparison: CompletableFuture vs Reactive Streams (Project Reactor) vs Virtual Threads

### 48. Concurrent Collections & Blocking Queues
- [x] `ConcurrentLinkedQueue`: Lock-free unbounded thread-safe FIFO queue based on Michael-Scott algorithm
- [x] `BlockingQueue` interface: Blocking operations (`put()`, `take()`) with thread suspension
- [x] `ArrayBlockingQueue`: Bounded array, single lock for put and take, lock contention under load
- [x] `LinkedBlockingQueue`: Bounded or unbounded nodes, separate `putLock` and `takeLock` (two-lock queue algorithm)
- [x] `SynchronousQueue`: Zero-capacity rendezvous queue, direct thread-to-thread handoff
- [x] `DelayQueue`: Unbounded blocking queue of `Delayed` elements, priority heap backed
- [x] `PriorityBlockingQueue`: Unbounded thread-safe priority queue
- [x] `LinkedTransferQueue`: Producer waits for consumer to receive message (`transfer()`)
- [x] `ConcurrentSkipListSet` and `CopyOnWriteArraySet`
- [x] Architecture of high-throughput Producer-Consumer systems using bounded blocking queues

### 49. Synchronizers
- [x] `CountDownLatch`: One-shot latch, countdown to zero, thread barrier
- [x] Production use cases for `CountDownLatch`: Service initialization gates, testing concurrent benchmarks
- [x] `CyclicBarrier`: Reusable barrier for fixed number of parties, barrier actions, reset capability
- [x] `CountDownLatch` vs `CyclicBarrier` architectural differences
- [x] `Semaphore`: Counting permits, fair vs non-fair acquisition
- [x] Production use cases for `Semaphore`: Resource pools, concurrency throttles, rate limiters
- [x] `Phaser`: Reusable, flexible synchronization barrier supporting dynamic participant registration
- [x] `Exchanger`: Bi-directional data rendezvous point between two threads

### 50. Fork-Join & Work-Stealing
- [x] Fork/Join Framework architecture: Divide-and-conquer parallelism
- [x] Work-Stealing algorithm: Deque per worker thread, LIFO push/pop for owner, FIFO steal for idle workers
- [x] `ForkJoinPool` vs standard `ThreadPoolExecutor` differences
- [x] `RecursiveTask<V>` (returns result) vs `RecursiveAction` (void task)
- [x] Fork and Join idioms: `left.fork(); right.compute(); left.join();`
- [x] Tuning parallelism threshold: Mitigating task creation overhead
- [x] The global `ForkJoinPool.commonPool()` and JVM-wide contention
- [x] Amdahl's Law: Theoretical limits of parallel speedup based on sequential code percentage

### 51. Virtual Threads, Structured Concurrency & Scoped Values
- [x] Project Loom architecture: Decoupling Java threads from OS threads (M:N scheduling)
- [x] Platform Threads (heavyweight, OS scheduled) vs Virtual Threads (lightweight, JVM scheduled)
- [x] Carrier Threads: Pool of ForkJoin worker platform threads hosting virtual threads
- [x] Continuation suspension and resumption: Offloading call stack to JVM heap on blocking IO
- [x] Virtual Thread creation: `Thread.ofVirtual().start()`, `Executors.newVirtualThreadPerTaskExecutor()`
- [x] Carrier Thread Pinning: When a virtual thread cannot yield its carrier thread
- [x] Pinning causes: Inside `synchronized` blocks/methods (resolved in recent JDKs) and native calls/FFM
- [x] Migration from `synchronized` to `ReentrantLock` for virtual thread safety
- [x] Diagnosing pinning: `-Djdk.tracePinnedThreads=full`
- [x] Structured Concurrency (Preview): `StructuredTaskScope`, coordinating subtasks as a single unit of work
- [x] `ShutdownOnFailure` vs `ShutdownOnSuccess` policies
- [x] Scoped Values (Preview): Clean, immutable data sharing across threads without `ThreadLocal` leak risks
- [x] Workloads where Virtual Threads do NOT help: CPU-intensive computation

### 52. Deadlock, Livelock, Starvation & Race Conditions
- [x] The 4 Coffman Deadlock Conditions: Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait
- [x] Deadlock prevention strategy: Enforcing strict global lock ordering
- [x] Dynamic lock ordering using object identity hashcodes
- [x] Deadlock detection: Generating thread dumps via `jstack`, JVM automated deadlock detector
- [x] Livelock: Active state changing without progress (e.g., repeated back-off collision)
- [x] Starvation: Threads permanently denied CPU or lock access due to greediness or unfair locks
- [x] Race Condition taxonomy: Data races (violating JMM) vs Race conditions (check-then-act logic bugs)
- [x] Check-Then-Act anti-pattern (`if (!map.containsKey(k)) map.put(k, v);`)
- [x] Read-Modify-Write anti-pattern (`count++`)
- [x] Testing concurrent code: Stress tests, `jcstress` (Java Concurrency Stress testing tool)

### 53. Concurrency Design Patterns & Thread-Safe Class Checklist
- [x] Concurrency Pattern: Producer-Consumer with bounded backpressure
- [x] Concurrency Pattern: Thread-Per-Request vs Event Loop (Reactor) architectural models
- [x] Concurrency Pattern: Thread Confinement (Ad-hoc confinement, ThreadLocal confinement)
- [x] Concurrency Pattern: Immutable Object Sharing
- [x] Concurrency Pattern: Actor-like single-threaded mailbox queues
- [x] Concurrency Pattern: Pipeline and Fan-Out / Fan-In patterns
- [x] Concurrency Pattern: Read-Mostly Data Structures (ReadWriteLock, StampedLock, CopyOnWrite)
- [x] The 12-Point Senior Thread-Safety Audit Checklist:
  - Invariant identification across related fields
  - Mutability audit
  - Synchronization boundaries
  - Safe publication of state
  - Escape analysis of references
  - Documentation of thread-safety levels (Immutable, Thread-safe, Conditionally thread-safe, Thread-hostile)

### 54. Concurrency Interview Scenarios
- [x] Scenario 1: Bounded Blocking Queue implementation with Locks & Conditions
- [x] Scenario 2: Token Bucket Rate Limiter with burst capacity and refill mechanics
- [x] Scenario 3: Sliding Window Log Rate Limiter using atomic timestamps
- [x] Scenario 4: High-throughput Thread-Safe LRU Cache with locks/concurrent maps
- [x] Scenario 5: Print in Order / FooBar alternation between multiple threads
- [x] Scenario 6: Zero-Even-Odd thread coordination
- [x] Scenario 7: Dining Philosophers Problem: Deadlock reproduction and 3 deadlock-free solutions
- [x] Scenario 8: Multi-threaded Reader-Writer coordination
- [x] Scenario 9: Thread-Safe Singleton implementations (Holder idiom, DCL, Enum)
- [x] Scenario 10: Building a Custom Thread Pool from scratch with worker queues

---

## Module 06: IO, Security, Platform (Files 55–60)

### 55. IO, NIO, NIO.2 & Networking
- [x] Traditional IO: Byte streams (`InputStream`/`OutputStream`) vs Character streams (`Reader`/`Writer`)
- [x] Buffering mechanics: `BufferedInputStream`, buffer sizes, flushing
- [x] NIO (New IO) Architecture: Channels, Buffers, Selectors
- [x] `Buffer` anatomy: `capacity`, `position`, `limit`, `mark`, and `flip()` mechanics
- [x] Direct ByteBuffers vs Non-Direct Heap ByteBuffers
- [x] Memory-Mapped Files (`FileChannel.map`): Direct kernel page cache mapping
- [x] Zero-Copy file transfers using `FileChannel.transferTo()` / `transferFrom()`
- [x] Non-blocking IO multiplexing with `Selector` and `SelectionKey` (OP_READ, OP_WRITE, OP_ACCEPT)
- [x] NIO.2 (`java.nio.file`): `Path`, `Files`, `FileSystem`
- [x] Recursive directory walking and streaming: `Files.walk()`, `Files.lines()`
- [x] Modern HTTP Client (`java.net.http.HttpClient`): HTTP/2 support, WebSocket, async calls via CompletableFuture

### 56. Serialization
- [x] Java Serialization protocol: `Serializable` marker interface
- [x] The role of `serialVersionUID`: Class evolution, verifying class compatibility
- [x] `transient` fields: Excluding sensitive or non-serializable fields
- [x] Custom serialization logic: `writeObject(ObjectOutputStream)` and `readObject(ObjectInputStream)`
- [x] `Externalizable` interface: Manual full-control serialization (`writeExternal`, `readExternal`)
- [x] Serialization security vulnerabilities: Remote Code Execution (RCE) via gadget chains
- [x] JVM Serialization Filters (JEP 290): Pattern-based whitelist/blacklist filtering of object graphs
- [x] Serialization Proxy Pattern (Effective Java Item 90): Enforcing constructor validation
- [x] Modern serialization alternatives: Protocol Buffers, JSON (Jackson), Avro

### 57. JDBC Fundamentals
- [x] JDBC Architecture: `DriverManager`, `DataSource`, `Connection`
- [x] `Statement` vs `PreparedStatement` vs `CallableStatement`
- [x] SQL Injection mechanics and prevention through parameter placeholder binding
- [x] PreparedStatement caching in drivers and database servers
- [x] Transaction boundaries: `setAutoCommit(false)`, `commit()`, `rollback()`
- [x] ACID properties in database operations
- [x] ANSI SQL Transaction Isolation Levels: Read Uncommitted, Read Committed, Repeatable Read, Serializable
- [x] Concurrency anomalies: Dirty Reads, Non-Repeatable Reads, Phantom Reads
- [x] Batch processing: `addBatch()` and `executeBatch()` for bulk mutations
- [x] Database Connection Pool architecture (HikariCP): Pool sizing, leak detection, connection testing
- [x] Clean resource disposal using try-with-resources for `Connection`, `Statement`, `ResultSet`

### 58. Security Fundamentals
- [x] Secure Coding Guidelines for Java SE (Oracle official standards)
- [x] Cryptographic Randomness: `java.security.SecureRandom` vs pseudo-random `java.util.Random`
- [x] Hashing vs Encryption vs Encoding differences
- [x] Message Digests (`MessageDigest`): SHA-256, SHA-3, collision resistance
- [x] Secure password storage: Salting, slow hashing functions (PBKDF2, BCrypt, Argon2)
- [x] Java Cryptography Architecture (JCA): Providers, Ciphers (`AES/GCM/NoPadding`)
- [x] Public Key Infrastructure (PKI): KeyStore, TrustStore, certificates, TLS/SSL handshakes
- [x] Input validation and output encoding to prevent Injection attacks
- [x] Safe deserialization practices
- [x] The deprecation and removal of `SecurityManager` (JEP 411)
- [x] Software Supply Chain security: Dependency vulnerabilities (CVEs), OWASP Dependency-Check

### 59. Classpath, JARs, Build Tools & jlink
- [x] Classpath (`-cp`) mechanics: Directory and JAR lookup resolution order
- [x] Modulepath (`--module-path`) vs Classpath differences
- [x] JAR file anatomy: ZIP format, `META-INF/MANIFEST.MF`, `Main-Class`
- [x] Multi-Release JAR files (MRJARs, Java 9): Version-specific class bytecode in single JAR
- [x] Maven and Gradle core concepts: Build lifecycle, dependency scopes (compile, runtime, test, provided)
- [x] Dependency Mediation rules: Nearest-wins (Maven) vs Latest-wins (Gradle)
- [x] Diagnosing dependency conflicts: `NoSuchMethodError`, `ClassNotFoundException`, dependency trees
- [x] `jlink` (Java Linker): Assembling custom, minimal JRE runtime images stripped of unused modules
- [x] Packaging native application installers with `jpackage`
- [x] Reproducible Builds in Java

### 60. Java Version Evolution (Java 8 to 25)
- [x] Release-by-release feature ledger:
  - Java 8: Lambdas, Streams, java.time, CompletableFuture, Metaspace
  - Java 9: JPMS Modules, JShell, Compact Strings, Process API, Reactive Streams
  - Java 10: Local Variable Type Inference (`var`), G1 parallel full GC
  - Java 11 (LTS): `HttpClient`, `String` methods, lambda var, flight recorder open-sourced
  - Java 12–16: Switch expressions, Text Blocks, Records, instanceof pattern matching, jpackage
  - Java 17 (LTS): Sealed classes, pattern matching switch preview, remove RMI Activation
  - Java 18–20: Simple web server, Vector API incubators, Structured Concurrency previews
  - Java 21 (LTS): Virtual Threads (Project Loom), Sequenced Collections, Record Patterns, Generational ZGC
  - Java 22–25: FFM API final, Unnamed variables, Stream Gatherers, Classfile API, Compact Object Headers, Value Objects preview
- [x] Oracle Java LTS (Long Term Support) release cadence (2-year cycle)
- [x] Deprecated and removed features history (Applets, SecurityManager, Nashorn, Finalization)
- [x] Enterprise Migration Playbooks: Migrating Java 8 → 11 → 17 → 21 → 25
- [x] Framing conversational interview answers: "What is your favorite modern Java feature and why?"

---

## Module 07: Engineering Practices (Files 61–63)

### 61. Design Patterns in Java
- [x] Creational Pattern: Singleton (Thread-safe Double-Checked Locking, Initialization-on-demand Holder, Enum)
- [x] Creational Pattern: Factory Method & Abstract Factory in JDK (e.g., `BorderFactory`, `XMLInputFactory`)
- [x] Creational Pattern: Builder Pattern (Fluent API, step builders, immutable object construction)
- [x] Creational Pattern: Prototype Pattern (`clone` vs copy constructors)
- [x] Structural Pattern: Adapter Pattern (`Arrays.asList`, `InputStreamReader`)
- [x] Structural Pattern: Decorator Pattern (`java.io` stream wrappers: `BufferedInputStream`, `GZIPInputStream`)
- [x] Structural Pattern: Proxy Pattern (Static compile-time proxy vs JDK Dynamic Proxy)
- [x] Structural Pattern: Composite Pattern (AWT/Swing components, AST nodes)
- [x] Structural Pattern: Facade Pattern
- [x] Behavioral Pattern: Strategy Pattern (Comparator, functional strategy passing)
- [x] Behavioral Pattern: Observer Pattern (Listeners, Reactive Streams, `Flow.Publisher`)
- [x] Behavioral Pattern: Template Method Pattern (`AbstractList`, hook methods)
- [x] Behavioral Pattern: Chain of Responsibility Pattern (Servlet Filters)
- [x] Behavioral Pattern: Command Pattern (`Runnable`, tasks)
- [x] Thread-safety analysis and locking requirements for each pattern

### 62. SOLID, Clean Code & Effective Java
- [x] Single Responsibility Principle (SRP): Cohesion, single reason to change
- [x] Open/Closed Principle (OCP): Extension via interfaces without modifying existing code
- [x] Liskov Substitution Principle (LSP): Subtypes preserving supertype behavioral contracts
- [x] Interface Segregation Principle (ISP): Role interfaces vs fat monolithic interfaces
- [x] Dependency Inversion Principle (DIP): High-level modules depending on abstractions
- [x] Clean Code heuristics: Small functions, intentional naming, low cognitive complexity
- [x] Distilled Joshua Bloch *Effective Java* Rules:
  - Item 1: Static factories over constructors
  - Item 2: Builders for many constructor parameters
  - Item 3: Enforce singleton with enum
  - Item 10–12: Obey `equals`, `hashCode`, `toString` contracts
  - Item 17: Minimize mutability
  - Item 18: Favor composition over inheritance
  - Item 26: Don't use raw types
  - Item 31: Use bounded wildcards (PECS)
  - Item 34: Use enums instead of int constants
  - Item 42: Prefer lambdas to anonymous classes
  - Item 54: Return empty collections/arrays, not null
  - Item 78: Synchronize access to shared mutable data
- [x] Code Smell Catalog: God classes, Feature Envy, Long Method, Primitive Obsession
- [x] Refactoring recipes for production codebases

### 63. Testing, Logging, Assertions & Microbenchmarking
- [x] Designing code for testability: Constructor dependency injection, avoiding static state
- [x] Time and randomness abstraction: Passing `Clock` and RNG interfaces
- [x] JUnit 5 architecture: `@Test`, `@ParameterizedTest`, `@TestInstance`, lifecycle callbacks
- [x] Mockito best practices: What to mock vs what to test with real instances
- [x] Testing concurrent code: Latches for synchronization, testing for race conditions
- [x] Logging Frameworks: SLF4J facade, Logback, Log4j 2 architecture
- [x] Logging levels: ERROR, WARN, INFO, DEBUG, TRACE guidelines
- [x] Structured logging and Mapped Diagnostic Context (MDC) for distributed request tracing
- [x] Cost of logging: String concatenation vs parameterized placeholders (`log.debug("...", val)`)
- [x] Data security in logs: PII redaction, preventing log injection vulnerabilities
- [x] Java Assertions: `assert` keyword, enabling assertions (`-ea`), production risks
- [x] Java Microbenchmark Harness (JMH): Benchmark modes (Throughput, AverageTime)
- [x] JMH Pitfalls: Dead-code elimination mitigation (`Blackhole`)
- [x] JMH Pitfalls: Constant folding mitigation (State objects)
- [x] JMH Warmup iterations and JIT profiling stability

---

## Module 08: Interview Drills (Files 64–72)

### 64. Data Structures & Algorithms in Java Idioms
- [x] Avoiding autoboxing in algorithmic hot paths: `Trove` / primitive array idioms
- [x] Two-pointer and Sliding Window implementations using array indices
- [x] Fast IO and custom scanners for Java competitive problems
- [x] Stack and Monotonic Queue patterns using `ArrayDeque`
- [x] Top-K elements and streaming medians using dual `PriorityQueue`
- [x] Range lookups and nearest neighbors using `TreeMap` / `TreeSet` (`floor`, `ceiling`)
- [x] Bit manipulation techniques using `java.util.BitSet`
- [x] Graph representation: Adjacency lists with `ArrayList` vs array of linked heads
- [x] Disjoint Set Union (Union-Find) with path compression and union by rank
- [x] Trie (Prefix Tree) implementation for dictionary lookups
- [x] Dynamic Programming memoization using `HashMap` and primitive multidimensional arrays
- [x] Streams vs Traditional Loops in algorithms: Performance benchmark reality
- [x] 30 Fully Worked Representative Algorithm Problems:
  - 1–5: Array manipulation & two-pointers
  - 6–10: Sliding window & hash tables
  - 11–15: Monotonic stacks, queues & heaps
  - 16–20: Trees, BST & range queries
  - 21–25: Graph BFS/DFS, topological sort & Union-Find
  - 26–30: Dynamic programming, bitmasking & intervals

### 65. System Design with Core Java Constraints
- [x] System 1: In-Memory Multi-Tier Cache with Least Recently Used (LRU) eviction and TTL expiry
- [x] System 2: Distributed-Ready Token Bucket Rate Limiter with sub-millisecond precision
- [x] System 3: High-Throughput Task Scheduler supporting delayed tasks and recurring cron triggers
- [x] System 4: Thread-Safe Generic Object / Database Connection Pool with health verification
- [x] System 5: High-Performance Pub/Sub Event Bus supporting topic wildcards and thread isolation
- [x] System 6: Lightweight In-Memory Key-Value Database with transaction rollback support
- [x] System 7: Exponential Backoff and Jitter Retry Utility
- [x] Architectural trade-offs: Memory boundaries, lock granularity, garbage collection impact

### 66. Machine-Coding Round Templates
- [x] The 90-Minute Machine-Coding Execution Blueprint:
  - 00–15m: Requirement clarification, scope bounding, entity identification
  - 15–30m: Interface definition, model hierarchy, contract design
  - 30–70m: Core service implementation, validation, thread-safety
  - 70–80m: Unit test suite, concurrent stress test, demo runner
  - 80–90m: Refactoring, code standards review, extension discussion
- [x] Machine-Coding Problem 1: Multi-Floor Parking Lot System (Vehicles, spots, ticket pricing strategies)
- [x] Machine-Coding Problem 2: Smart Elevator Controller System (Dispatching algorithms, multi-car coordination)
- [x] Machine-Coding Problem 3: In-Memory File System (Directories, files, paths, permissions)
- [x] Machine-Coding Problem 4: Digital Library Management System (Books, patrons, reservations, fine calculation)
- [x] Machine-Coding Problem 5: Ride-Booking Matching Engine (Drivers, riders, location radius, ride lifecycle)
- [x] Complete runnable code, unit tests, and design diagrams for all 5 problems

### 67. Output-Based Tricky Questions Bank
- [x] Puzzles 1–15: Autoboxing, wrapper cache bounds, numeric promotions, floating-point traps
- [x] Puzzles 16–30: String pool interning, compact strings, concatenation evaluation order
- [x] Puzzles 31–45: Class and static initialization sequence, inheritance constructor order
- [x] Puzzles 46–60: Overloading 3-phase resolution, varargs precedence, method hiding
- [x] Puzzles 61–75: Try-catch-finally control flow, return in finally, suppressed exceptions
- [x] Puzzles 76–85: Generics type erasure, bridge methods, wildcard bounds
- [x] Puzzles 86–95: Collection mutations, fail-fast iterators, broken hashCode
- [x] Puzzles 96–105: Thread synchronization, volatile visibility, thread local leaks
- [x] Step-by-step JVM execution trace for every puzzle

### 68. Scenario-Based & Production Questions
- [x] Incident 1: Microservice experiencing intermittent 5-second latency spikes (GC pause investigation)
- [x] Incident 2: Heap memory climbs 2% per day until OOM (Static cache / ClassLoader leak diagnosis)
- [x] Incident 3: Thread pool exhaustion: HTTP threads blocked waiting for database connections
- [x] Incident 4: Production CPU spikes to 100% on a single core (HashMap infinite loop / spinning thread)
- [x] Incident 5: Metaspace OutOfMemoryError after multiple hot deployments in Tomcat/container
- [x] Incident 6: Intermittent data corruption in financial balance calculation (Non-atomic operation)
- [x] Incident 7: Deadlock occurring only during high-volume midnight batch jobs
- [x] Incident 8: Java 8 to 21 migration: Application crashes with `InaccessibleObjectException`
- [x] Incident 9: Sudden latency increase after switching to Parallel Streams in production
- [x] Incident 10: Virtual threads stalling on carrier thread pinning due to database driver `synchronized` calls
- [x] Incidents 11–40: Structured 5-step diagnostic approach for production failures

### 69. Behavioral & Technical Leadership Questions
- [x] STAR (Situation, Task, Action, Result) response model tailored for senior engineers
- [x] Leadership Q1: Disagreeing with a Principal Architect on technology choice or system design
- [x] Leadership Q2: Leading a major production outage postmortem and building preventative guardrails
- [x] Leadership Q3: Mentoring a struggling junior developer and improving engineering quality
- [x] Leadership Q4: Negotiating technical debt payoff with product managers and business stakeholders
- [x] Leadership Q5: Refactoring a massive mission-critical legacy Java monolith safely
- [x] Leadership Q6: Designing and enforcing code review standards across a distributed team
- [x] Leadership Q7: Owning a catastrophic bug that reached production and communicating impact
- [x] Leadership Q8: Evaluating technology adoption (e.g. migrating to Java 21 Virtual Threads)
- [x] What Senior Interviewers Listen For: Red flags vs Green flags in candidate answers

### 70. Rapid-Fire 300 Questions
- [x] JVM & Memory Areas (Questions 1–40)
- [x] Garbage Collection & Performance (Questions 41–75)
- [x] Java Language Nuances & Types (Questions 76–115)
- [x] OOP, Interfaces & Generics (Questions 116–155)
- [x] Collections Framework (Questions 156–195)
- [x] Lambdas, Streams & Modern APIs (Questions 196–230)
- [x] Concurrency & Multithreading (Questions 231–275)
- [x] IO, Security, Design Patterns & Architecture (Questions 276–300)

### 71. Mock Interview Rounds
- [x] Mock Round 1: Core Java Language & Memory Internals (45 mins)
- [x] Mock Round 2: Deep Concurrency & Multithreading (60 mins)
- [x] Mock Round 3: Machine Coding: Real-Time Rate Limiter & Cache (60 mins)
- [x] Mock Round 4: Collections Internals & Custom Data Structures (45 mins)
- [x] Mock Round 5: Production Incident Forensics & Troubleshooting (45 mins)
- [x] Mock Round 6: Machine Coding: Multi-Floor Elevator Controller (60 mins)
- [x] Mock Round 7: Low-Level System Design: Event-Driven Pub/Sub Bus (60 mins)
- [x] Mock Round 8: Engineering Leadership, Architecture & Behavioral (45 mins)
- [x] Full transcripts, evaluation rubrics, scoring criteria, and follow-up ladders

### 72. Cheat Sheets & Last-Minute Revision
- [x] Cheat Sheet 1: Big-O Complexity & Memory Overhead of all Collections
- [x] Cheat Sheet 2: Garbage Collector Selection & Flag Matrix
- [x] Cheat Sheet 3: Java Memory Model Memory Barriers & Happens-Before Rules
- [x] Cheat Sheet 4: Concurrency Synchronization Decision Tree
- [x] Cheat Sheet 5: Java 8 to 25 Feature Evolution Matrix
- [x] Cheat Sheet 6: Stream Operations Taxonomy (Stateless, Stateful, Intermediate, Terminal)
- [x] Cheat Sheet 7: Core JVM Flags Reference Guide
- [x] Cheat Sheet 8: Class Initialization Sequence Flowchart
- [x] Cheat Sheet 9: `equals` and `hashCode` Implementation Checklist
- [x] 7-Day and 30-Day Revision Schedules
- [x] 10 Things to Say to Sound Like an 8+ Year Principal Engineer in an Interview
