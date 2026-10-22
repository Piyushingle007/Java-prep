# 02. Class Loading, Linking, and Initialization

---

## 1. Metadata Block

- **Topic**: Class Loading Lifecycle, ClassLoader Hierarchy, Parent Delegation, and Linkage Errors
- **Module**: 01 — JVM Internals
- **Difficulty**: Advanced
- **Estimated Study Time**: 50 minutes
- **Java Versions Covered**: [Java 8], [Java 9], [Java 11], [Java 17], [Java 21], [Java 25]

---

## 2. Why Interviewers Ask This

Every Java engineer encounters classloading bugs in production: `ClassNotFoundException`, `NoClassDefFoundError`, and strange `ClassCastException` where the types appear identical. Senior interviewers ask this topic to test:

- Do you understand the 3-phase loading pipeline (Loading, Linking, Initialization) and when each phase executes?
- Can you explain why `ClassNotFoundException` is completely different from `NoClassDefFoundError`?
- How class isolation works in application servers, OSGi, and plugin architectures.
- How the Java Platform Module System (JPMS) changed classloaders in Java 9.
- Why class metadata leaks cause Metaspace OutOfMemoryErrors when classloaders fail to unload.

---

## 3. Prerequisites and Links

- **Prerequisites**: [01-jvm-architecture-and-runtime.md](01-jvm-architecture-and-runtime.md) — Runtime data areas and execution engine overview.
- **Related Guides**:
  - [03-jvm-memory-areas-and-object-layout.md](03-jvm-memory-areas-and-object-layout.md) — Metaspace mechanics and class metadata storage.
  - [20-access-control-packages-and-jpms.md](../02-language-fundamentals/20-access-control-packages-and-jpms.md) — Modular encapsulation and ServiceLoader.
  - [24-exceptions-fundamentals.md](../02-language-fundamentals/24-exceptions-fundamentals.md) — Checked vs unchecked exception hierarchies.

---

## 4. Key Terms in Simple Words

- **Class Loading**: The process of reading class bytecode bytes from disk, network, or memory into the JVM.
- **Linking**: The process of verifying bytecodes, allocating static storage, and resolving symbolic references into direct memory pointers.
- **Verification**: A security check ensuring the bytecode obeys Java language rules and will not crash the JVM.
- **Preparation**: A step where the JVM allocates native memory for static fields and sets them to their default zero values.
- **Resolution**: A step where symbolic names in the constant pool (e.g., `"java/lang/String"`) are replaced with direct memory addresses.
- **Initialization**: The step where static initializers (`static { ... }`) and static field assignments execute.
- **Parent Delegation**: A rule where a classloader asks its parent to find a class before trying to load it itself.
- **TCCL (Thread Context ClassLoader)**: A classloader attached to the current thread to let core libraries load application classes.
- **Class Unloading**: The reclamation of class metadata from Metaspace by the Garbage Collector.

### Quick Terms Glossary

| Term | Simple Meaning |
|:---|:---|
| **Class Loading** | Bringing the compiled `.class` file byte sequence from disk, network, or memory into the JVM. |
| **Verification** | Safety and security scan ensuring the bytecode obeys Java rules and cannot crash the JVM. |
| **Preparation** | Allocating native Metaspace memory for static fields and filling them with initial zero defaults (`0`, `null`). |
| **Resolution** | Swapping out symbolic text names (like `"java/lang/String"`) for direct native memory pointers. |
| **`<clinit>`** | The JVM-generated method containing all static variable initializers and `static { ... }` blocks. |
| **Parent Delegation** | Forwarding class-load requests to the parent loader first before attempting to load locally. |
| **TCCL** | A context loader pinned to a thread so core JDK libraries can find user-provided SPI implementations. |
| **Parallel-Capable** | Class loaders that synchronize on a per-class-name lock instead of locking the entire loader object. |
| **Metaspace** | The off-heap native memory area where the JVM stores class structures, method bytecodes, and constant pools. |

---

## 5. Concept Explanation, Layered

### The Real-Life Analogy

Think of ordering a custom machine part for your car:
1. **The Warehouse Search (Loading)**: You ask your manager (parent delegation) if the part is already in the central depot. If not, you find the raw blueprint on disk and bring it into your shop.
2. **Quality Inspection (Verification)**: Before touching the machine, safety inspectors verify that the blueprint does not contain dangerous instructions that could destroy the factory.
3. **Clearing the Workbench (Preparation)**: The mechanics prepare a clean bench and reserve spaces for components, setting all dials to zero.
4. **Connecting the Hoses (Resolution)**: The crew replaces blueprint labels like "Attach to Engine" with actual physical pipes connected directly to the engine in front of them.
5. **Turning the Key (Initialization)**: The fuel pump starts, the ignition turns on, and the engine starts running (`<clinit>`).

```
+---------------------------------------------------------------------------------+
|                            CLASS LOADING LIFECYCLE                              |
+---------------------------------------------------------------------------------+
|                                                                                 |
|  1. LOADING                                                                     |
|     Read binary .class data -> Create java.lang.Class instance in Heap          |
|                                                                                 |
|  2. LINKING                                                                     |
|     a. Verification : Validate bytecode format, stack map, type safety          |
|     b. Preparation  : Allocate static fields, assign default zeroes             |
|     c. Resolution   : Map symbolic constant pool references to memory pointers  |
|                                                                                 |
|  3. INITIALIZATION                                                              |
|     Execute <clinit>() -> Run static field initializers & static {} blocks       |
|                                                                                 |
+---------------------------------------------------------------------------------+
```

---

### The Plain-Language Idea

The JVM does not load all application classes at once when it boots. It loads classes **lazily**, only when code references them for the first time.

When a class is requested, three distinct steps happen:
1. **Loading**: Finds the `.class` file and turns it into a `Class` object.
2. **Linking**: Checks that the bytecode is valid, prepares memory for static variables, and connects method calls to memory addresses.
3. **Initialization**: Runs static blocks and assigns actual values to static variables.

If any step fails, the JVM throws an error. Knowing which step failed tells you exactly how to fix the problem.

---

### The Precise Definition

The Java Virtual Machine Specification (JVMS §5) defines the dynamic loading, linking, and initialization of classes and interfaces:
- **Class Identity**: A class in the JVM is uniquely identified by the tuple:
  $$\text{Identity} = \langle \text{Binary Name}, \text{Defining ClassLoader Instance} \rangle$$
  Two classes with the exact same package and class name loaded by two different classloaders are treated as completely different types by the JVM.
- **Parent Delegation Hierarchy**:
  - **Bootstrap ClassLoader**: Native C++ loader. Loads `java.base` and core runtime classes. Represented as `null` in Java.
  - **Platform ClassLoader** (formerly Extension ClassLoader): Loads non-base platform modules (such as `java.sql`).
  - **Application (System) ClassLoader**: Loads classes from the application classpath (`-cp`) and module path.

```
       +------------------------------------+
       |       Bootstrap ClassLoader        |  (Native C++ / java.base)
       +------------------------------------+
                         ^
                         | (parent delegation)
       +------------------------------------+
       |       Platform ClassLoader         |  (Formerly Extension Loader)
       +------------------------------------+
                         ^
                         | (parent delegation)
       +------------------------------------+
       |      Application ClassLoader       |  (Classpath / Application Code)
       +------------------------------------+
            ^                          ^
            | (delegation)             | (delegation)
+-----------------------+  +-----------------------+
|  Custom Plugin Loader |  |  Web Container Loader |
+-----------------------+  +-----------------------+
```

---

### Under-The-Hood Internals

#### 1. Linking Phase 1: Verification
Verification protects the JVM from malicious or corrupt bytecode. It runs in four passes:
- **Pass 1**: Checks class file structure (Magic number `0xCAFEBABE`, valid constant pool tags).
- **Pass 2**: Checks semantic rules (final classes are not subclassed, final methods are not overridden, every class except `Object` has a superclass).
- **Pass 3**: Bytecode verification. Analyzes method code using StackMapTable attributes to verify type safety without executing the instructions. Checks that the operand stack never overflows or underflows and that local variable types match instruction opcodes.
- **Pass 4**: Structural verification during symbolic resolution (verifies that referenced fields and methods exist and access modifiers allow access).

#### 2. Linking Phase 2: Preparation
In this phase, the JVM allocates native memory in Metaspace for all static fields.
- **Crucial Rule**: Fields are initialized to **default primitive zero values** (`0`, `0.0`, `false`, `null`), NOT their programmed initial values!
- *Example*: `public static int count = 42;`
  During Preparation, `count` is initialized to `0`. The assignment to `42` happens later during Initialization (`<clinit>`).
- *Constant Exception*: For `static final` primitive or string constants (compile-time constants), the programmed value is stored in the constant pool and applied during Preparation.

#### 3. Linking Phase 3: Resolution
The JVM converts symbolic references in the runtime constant pool into direct memory addresses:
- **Symbolic Reference**: A string-based symbolic description, e.g., `Class: "java/lang/String"`, `Method: "length()I"`.
- **Direct Reference**: A direct native memory pointer or method table offset (vtable offset).
- Resolution can be **lazy** (resolved only when an instruction actually uses the reference) or **eager** (resolved when the class is verified).

#### 4. The Initialization Phase (`<clinit>`)
Initialization executes the generated `<clinit>` method:
- The compiler collects all static variable initializers and `static { ... }` blocks into `<clinit>` in textual order.
- **Triggers for Initialization**:
  1. Executing a `new` instruction.
  2. Invoking a static method.
  3. Reading or writing a non-constant static field.
  4. Reflective calls: `Class.forName("com.example.MyClass")`.
  5. Initializing a subclass triggers superclass initialization first.
- **Thread Safety**: The JVM synchronizes class initialization with an internal initialization lock. Only one thread can execute `<clinit>` for a class at any time. If `<clinit>` deadlocks, other threads waiting to load the class hang permanently.

#### 5. Custom ClassLoaders: `findClass()` vs `loadClass()`
When extending `java.lang.ClassLoader`:
- **Override `findClass(String name)`**: The recommended approach. It preserves the Parent Delegation Model. `loadClass()` calls the parent first; if the parent throws `ClassNotFoundException`, your `findClass()` is called.
- **Override `loadClass(String name)`**: Used only when you intentionally want to **break** parent delegation (e.g., child-first loading in web containers or OSGi bundles).

#### 6. Parallel-Capable ClassLoaders (`ClassLoader.registerAsParallelCapable()`)
In older JVM versions (Java 1.0 to 6), every call to `ClassLoader.loadClass()` synchronized on the entire class loader instance (`synchronized (this)`).
- **The Bottleneck**: When dozens of worker threads tried to load different classes concurrently, they all queued behind one single lock. Worse, if Class A in Thread 1 requested Class B while Thread 2 loading Class B requested Class A, the JVM could deadlock on the class loader locks!
- **The Modern Solution (Java 7+)**: Class loaders call `ClassLoader.registerAsParallelCapable()` in their static initializer.
- **How It Works**: Instead of locking the whole loader instance, the JVM calls `getClassLoadingLock(className)` to retrieve a lock object dedicated solely to that specific class name. Multiple threads can now load different classes through the same class loader at the exact same millisecond with zero lock contention!

#### 7. Metaspace Deallocation & The 3 Strict Rules of Class Unloading
Can classes loaded into Metaspace ever be thrown away by the Garbage Collector? Yes, but only under extremely strict conditions.
A class can be unloaded **only during a full GC cycle** and **only when ALL three of these conditions hold simultaneously**:
1. **Zero Instances on Heap**: Every single object created from this `Class<?>` has been garbage collected.
2. **Unreachable ClassLoader**: The `java.lang.ClassLoader` instance that defined the class is completely unreachable from any GC root.
3. **Unreachable Class Object**: The `java.lang.Class` instance is unreachable (no static variables, no active stack frames, and no reflection caches holding it).

> [!IMPORTANT]
> **Permanent Residency**: Classes loaded by the **Bootstrap ClassLoader** or **Application ClassLoader** are **NEVER unloaded**. Why? Because those class loaders stay alive as GC roots for the entire duration of your JVM process. Only classes loaded by discardable custom class loaders (such as temporary `URLClassLoader` instances in plugin systems or hot-reloading servlet engines) can ever be unloaded.

---

## 6. Code Examples

### Example 1: Inspecting the ClassLoader Hierarchy

File: `examples/01-jvm-internals/classloading/ClassLoaderHierarchyDemo.java`

```java
package com.interview.mastery.classloading;

import java.sql.Driver;

/**
 * Demonstrates the built-in ClassLoader hierarchy, parent delegation,
 * and the difference between Bootstrap, Platform, and Application loaders.
 */
public final class ClassLoaderHierarchyDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. ClassLoader Hierarchy Inspection ===");

        // Application (System) ClassLoader loads our application classes
        ClassLoader appClassLoader = ClassLoaderHierarchyDemo.class.getClassLoader();
        System.out.println("App ClassLoader: " + appClassLoader);

        // Platform (formerly Extension) ClassLoader loads platform/SQL extensions
        ClassLoader platformClassLoader = appClassLoader.getParent();
        System.out.println("Platform ClassLoader (Parent): " + platformClassLoader);

        // Bootstrap ClassLoader (Parent of Platform) is implemented in native C++
        // Represented as null in the Java API
        ClassLoader bootstrapClassLoader = platformClassLoader.getParent();
        System.out.println("Bootstrap ClassLoader (Grandparent): " + bootstrapClassLoader);

        // Core JDK classes (java.base) are loaded by Bootstrap ClassLoader
        ClassLoader stringClassLoader = String.class.getClassLoader();
        System.out.println("String ClassLoader (Bootstrap): " + stringClassLoader);

        // Java SQL Driver interface is loaded by Platform ClassLoader
        ClassLoader driverClassLoader = Driver.class.getClassLoader();
        System.out.println("Driver ClassLoader (Platform): " + driverClassLoader);

        // Thread Context ClassLoader
        ClassLoader contextClassLoader = Thread.currentThread().getContextClassLoader();
        System.out.println("Thread Context ClassLoader: " + contextClassLoader);
    }
}
```

#### Actual Verified Output:
```text
=== 1. ClassLoader Hierarchy Inspection ===
App ClassLoader: jdk.internal.loader.ClassLoaders$AppClassLoader@7a8c5397
Platform ClassLoader (Parent): jdk.internal.loader.ClassLoaders$PlatformClassLoader@251a69d7
Bootstrap ClassLoader (Grandparent): null
String ClassLoader (Bootstrap): null
Driver ClassLoader (Platform): jdk.internal.loader.ClassLoaders$PlatformClassLoader@251a69d7
Thread Context ClassLoader: jdk.internal.loader.ClassLoaders$AppClassLoader@7a8c5397
```

#### Line-by-Line Explanation:
- `AppClassLoader` loads our application classes from the classpath.
- `appClassLoader.getParent()` returns `PlatformClassLoader` (since Java 9).
- `platformClassLoader.getParent()` returns `null`. In the HotSpot JVM, the Bootstrap ClassLoader is written in native C++, so its reference in Java code is always `null`.
- `String.class.getClassLoader()` returns `null` because `java.lang.String` lives in `java.base` and is loaded by the Bootstrap loader.

---

### Example 2: Custom ClassLoader, Class Identity, and Linkage Errors

File: `examples/01-jvm-internals/classloading/CustomClassLoaderDemo.java`

```java
package com.interview.mastery.classloading;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * Demonstrates:
 * 1. How to write a Custom ClassLoader overriding findClass().
 * 2. Class Identity: Same bytecode loaded by two different classloaders creates
 *    two distinct Class objects in JVM memory, causing ClassCastException.
 * 3. ClassNotFoundException vs NoClassDefFoundError triggers.
 */
public final class CustomClassLoaderDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 2. Custom ClassLoader & Class Identity ===");

        CustomDiskClassLoader loader1 = new CustomDiskClassLoader();
        CustomDiskClassLoader loader2 = new CustomDiskClassLoader();

        String targetClassName = "com.interview.mastery.classloading.SamplePlugin";

        // Load through Loader 1
        Class<?> classFromLoader1 = loader1.loadClass(targetClassName);
        // Load through Loader 2
        Class<?> classFromLoader2 = loader2.loadClass(targetClassName);

        System.out.println("Class 1 Loader: " + classFromLoader1.getClassLoader());
        System.out.println("Class 2 Loader: " + classFromLoader2.getClassLoader());

        // Are the two Class<?> instances equal?
        boolean areClassesEqual = (classFromLoader1 == classFromLoader2);
        System.out.println("classFromLoader1 == classFromLoader2: " + areClassesEqual);

        // Instantiate objects
        Object instance1 = classFromLoader1.getDeclaredConstructor().newInstance();
        System.out.println("Instance 1 created: " + instance1);

        // Verify ClassCastException across different loaders
        try {
            // Trying to cast instance1 (from loader1) to the type loaded by loader2
            classFromLoader2.cast(instance1);
            System.out.println("Cast succeeded!");
        } catch (ClassCastException cce) {
            System.out.println("Caught Expected ClassCastException: " + cce.getMessage());
        }

        System.out.println("\n=== 3. ClassNotFoundException vs NoClassDefFoundError ===");
        demonstrateClassNotFound();
        demonstrateNoClassDefFound();
    }

    private static void demonstrateClassNotFound() {
        try {
            Class.forName("com.interview.nonexistent.FakeService");
        } catch (ClassNotFoundException e) {
            System.out.println("Caught ClassNotFoundException (dynamic lookup failed): " + e);
        }
    }

    private static void demonstrateNoClassDefFound() {
        try {
            // First attempt to initialize BadInitClass fails inside static initializer
            BadInitClass.execute();
        } catch (Throwable t) {
            System.out.println("First call threw: " + t.getClass().getSimpleName() + ": " + t.getMessage());
        }

        try {
            // Second attempt throws NoClassDefFoundError because initialization previously failed
            BadInitClass.execute();
        } catch (NoClassDefFoundError ncdfe) {
            System.out.println("Second call threw NoClassDefFoundError: " + ncdfe.getMessage());
        }
    }

    static class BadInitClass {
        static {
            // Simulate an unhandled exception during class initialization phase
            if (true) {
                throw new RuntimeException("Static init catastrophic failure!");
            }
        }

        public static void execute() {
            System.out.println("Executing BadInitClass");
        }
    }

    static class CustomDiskClassLoader extends ClassLoader {
        @Override
        public Class<?> loadClass(String name) throws ClassNotFoundException {
            // Break parent delegation ONLY for our custom plugin package
            if (name.startsWith("com.interview.mastery.classloading.SamplePlugin")) {
                return findClass(name);
            }
            return super.loadClass(name);
        }

        @Override
        protected Class<?> findClass(String name) throws ClassNotFoundException {
            String path = name.replace('.', '/') + ".class";
            try (InputStream is = getClass().getClassLoader().getResourceAsStream(path)) {
                if (is == null) {
                    throw new ClassNotFoundException("Could not find bytecode: " + path);
                }
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                byte[] buffer = new byte[1024];
                int bytesRead;
                while ((bytesRead = is.read(buffer)) != -1) {
                    baos.write(buffer, 0, bytesRead);
                }
                byte[] byteCode = baos.toByteArray();
                return defineClass(name, byteCode, 0, byteCode.length);
            } catch (IOException e) {
                throw new ClassNotFoundException("Failed reading class: " + name, e);
            }
        }
    }
}
```

#### Actual Verified Output:
```text
=== 2. Custom ClassLoader & Class Identity ===
Class 1 Loader: com.interview.mastery.classloading.CustomClassLoaderDemo$CustomDiskClassLoader@251a69d7
Class 2 Loader: com.interview.mastery.classloading.CustomClassLoaderDemo$CustomDiskClassLoader@7344699f
classFromLoader1 == classFromLoader2: false
Instance 1 created: SamplePlugin[version=1.0.0, loader=com.interview.mastery.classloading.CustomClassLoaderDemo$CustomDiskClassLoader@251a69d7]
Caught Expected ClassCastException: Cannot cast com.interview.mastery.classloading.SamplePlugin to com.interview.mastery.classloading.SamplePlugin

=== 3. ClassNotFoundException vs NoClassDefFoundError ===
Caught ClassNotFoundException (dynamic lookup failed): java.lang.ClassNotFoundException: com.interview.nonexistent.FakeService
First call threw: ExceptionInInitializerError: null
Second call threw NoClassDefFoundError: Could not initialize class com.interview.mastery.classloading.CustomClassLoaderDemo$BadInitClass
```

#### Line-by-Line Explanation:
- Even though `SamplePlugin` has identical bytecode, `classFromLoader1 == classFromLoader2` evaluates to `false`.
- Attempting to cast an instance from `loader1` to the type from `loader2` throws:
  `Cannot cast com.interview.mastery.classloading.SamplePlugin to com.interview.mastery.classloading.SamplePlugin`. This is the classic "same class name, different classloader" bug.
- When `BadInitClass` fails to initialize on line 64, it throws `ExceptionInInitializerError`.
- On line 71, when code references `BadInitClass` again, the JVM remembers that the class failed to initialize and immediately throws `NoClassDefFoundError` without re-running the static block.

---

## 7. Gotchas and Traps

1. **`ClassNotFoundException` vs `NoClassDefFoundError`**:
   - `ClassNotFoundException`: An explicit, **checked exception**. It occurs when code asks to load a class by name as a String (via `Class.forName()`, `ClassLoader.loadClass()`), and no matching `.class` file exists.
   - `NoClassDefFoundError`: An unchecked **linkage error**. The class existed at compile time (compilation succeeded), but at runtime, either the `.class` file is missing from the classpath, OR a previous attempt to initialize the class threw an unhandled exception inside a `static { ... }` block!

2. **The "Duplicate Class" ClassCastException**:
   - *Trap*: Two different JARs or classloaders load the same interface (e.g. `UserContext`). Code passes an instance from one module to another. The cast fails with:
     `ClassCastException: UserContext cannot be cast to UserContext`.
   - *Fix*: Ensure shared contracts and interfaces are loaded by a common parent classloader.

3. **Breaking Parent Delegation Unintentionally**:
   - *Trap*: Overriding `loadClass()` without delegating to `super.loadClass()` can accidentally intercept standard classes like `java.lang.Object`, resulting in `SecurityException: Prohibited package name: java.lang`.

4. **Metaspace Leak on Hot Reloading**:
   - *Trap*: Creating custom classloaders without releasing all references to loaded classes prevents the classloader from being garbage collected. This leaks class metadata in Metaspace until an OutOfMemoryError occurs.

---

## 8. Version Evolution (Java 8 to 25)

- **[Java 8]**: PermGen was removed; class metadata moved to Metaspace. Extension ClassLoader loaded JARs from `jre/lib/ext`.
- **[Java 9]**:
  - The Extension ClassLoader was removed and replaced by the **Platform ClassLoader**.
  - The `jre/lib/ext` extension mechanism was removed.
  - The Bootstrap ClassLoader and Platform ClassLoader were rewritten as Java classes (`jdk.internal.loader.ClassLoaders`).
  - ClassLoader URL resolution was updated to support modular runtimes (`jrt:/` protocol).
- **[Java 11 to 21]**:
  - Deprecation of classloader finalizers.
  - Improved parallel class loading and reduced lock contention on concurrent class registration.
- **[Java 24 / 25]**:
  - Project Leyden introduces AOT Class Loading and linking optimizations, pre-computing resolution states to eliminate runtime classloading overhead.

---

## 9. Production Reality

### Real-World Failure Modes
1. **The Static Initializer Outage**:
   - A static field in a critical service class calls an external configuration service during class initialization (`static { readConfig(); }`).
   - If the network hiccups during the first request, `<clinit>` fails with `ExceptionInInitializerError`.
   - Every subsequent request for that class fails instantly with `NoClassDefFoundError: Could not initialize class ...`, rendering the service dead until the entire JVM process is restarted.
   - *Best Practice*: Never perform network IO, database queries, or complex logic inside static initialization blocks.

2. **SPI (Service Provider Interface) ClassLoading Failure**:
   - A framework loaded by the Bootstrap or Platform loader (e.g., `java.sql.DriverManager`) needs to load a database driver implemented by an application dependency (e.g., `org.postgresql.Driver`) on the application classpath.
   - Standard parent delegation fails because parent loaders cannot see classes in child loaders.
   - *Fix*: Use the **Thread Context ClassLoader (TCCL)** via `Thread.currentThread().getContextClassLoader()`.

---

## 10. Trade-Offs and Decision Guide

### When to Implement a Custom ClassLoader

| Use Case | Recommended Approach | Trade-Off |
|---|---|---|
| **Plugin Isolation (e.g., Jenkins, IntelliJ plugins)** | Custom child-first ClassLoader | Isolates dependencies between plugins, but requires careful shared interface management to avoid `ClassCastException`. |
| **Hot Reloading / Script Engines** | Ephemeral ClassLoader per script compilation | Enables dynamic reloading, but requires aggressive garbage collection of old loaders to prevent Metaspace leaks. |
| **Encrypted / Remote Bytecode Loading** | Custom ClassLoader overriding `findClass()` | Decrypts bytecode in memory before calling `defineClass()`, but introduces overhead during class loading. |
| **Standard Enterprise Applications** | Built-in Application ClassLoader | Simple, predictable, standard parent delegation. No classloader leaks. |

### Delegation Strategies Matrix

| Strategy | Delegation Order | Pros | Cons / Hazards | Typical Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **Parent-First (Default)** | Parent $\to$ Child | Prevents class duplication; enforces JVM core security | Cannot override container-provided libraries | Standard Java applications, core libraries |
| **Child-First (Parent-Last)** | Child $\to$ Parent | Allows application/plugin to bundle newer library versions than container | High risk of `LinkageError` and `ClassCastException` | Tomcat/Jetty webapps, Jenkins plugins |
| **Context ClassLoader (TCCL)** | Pinned Thread Lookup | Allows core JDK APIs (e.g. `DriverManager`) to discover SPI implementations | Confusing debugging; breaks clean encapsulation | JDBC `DriverManager`, JNDI, JAXB, SLF4J |
| **OSGi / Module Graph** | Peer-to-Peer Resolution | Fine-grained package export/import; true multi-version co-existence | Complex metadata configuration; high runtime overhead | Eclipse RCP, Apache Karaf, OSGi containers |

---

## 11. Interview Q&A Bank

### Warm-Up (4 Questions)

#### Q1: What is the Parent Delegation Model in Java classloading?
- **60-Second Spoken Answer**:
  "The Parent Delegation Model is a rule where a classloader delegates class-loading requests to its parent loader before searching for the class itself. When a loader receives a request to load a class, it first forwards the request up the chain: AppClassLoader delegates to PlatformClassLoader, which delegates to BootstrapClassLoader. If the parent cannot find the class, the child classloader's `findClass()` method is invoked. This model prevents core JDK classes like `java.lang.Object` or `String` from being overridden by untrusted user code."
- **Follow-Up**: What exception is thrown if no loader in the hierarchy can find the class?
  - *Answer*: `java.lang.ClassNotFoundException`.

#### Q2: What are the three phases of the Class Loading process?
- **60-Second Spoken Answer**:
  "The three phases are Loading, Linking, and Initialization. First, **Loading** reads the binary bytecode from disk or network and creates a `java.lang.Class` instance in memory. Second, **Linking** connects the class to the JVM runtime through three sub-steps: Verification (validating bytecode safety), Preparation (allocating memory for static fields and assigning default zeroes), and Resolution (replacing symbolic constant pool references with direct pointers). Third, **Initialization** executes static initializers and static assignment statements."
- **Follow-Up**: In which phase do static variables get their programmed values?
  - *Answer*: During the Initialization phase (`<clinit>`).

#### Q3: Why is the Bootstrap ClassLoader represented as `null` in Java?
- **60-Second Spoken Answer**:
  "In the HotSpot JVM, the Bootstrap ClassLoader is written in native C/C++, not in Java. Because it is not a Java object, calling `.getClassLoader()` on any core class loaded by the Bootstrap loader (such as `java.lang.String.class.getClassLoader()`) returns `null`. A return value of `null` explicitly signifies the Bootstrap ClassLoader."
- **Follow-Up**: How did Java 9 change the Bootstrap and Platform classloaders?
  - *Answer*: Java 9 modularized the JVM and created Java-level wrapper definitions for `BootClassLoader` and `PlatformClassLoader` inside `jdk.internal.loader.ClassLoaders`, although `getClassLoader()` on base classes still returns `null` for backward compatibility.

#### Q4: What is the difference between `findClass()` and `loadClass()`?
- **60-Second Spoken Answer**:
  "`loadClass()` orchestrates the loading algorithm. It implements the Parent Delegation Model: checks if the class is already cached, delegates to the parent classloader, and if the parent fails, calls `findClass()`. `findClass()` is responsible strictly for locating and reading the raw byte array of the `.class` file and passing it to `defineClass()`. When creating a custom classloader, you should override `findClass()` to preserve parent delegation, and only override `loadClass()` if you intentionally want to break delegation."
- **Follow-Up**: What does `defineClass()` do?
  - *Answer*: `defineClass()` is a `final` native method in `java.lang.ClassLoader` that converts a raw `byte[]` array into a live `java.lang.Class` object in the JVM.

---

### Intermediate (6 Questions)

#### Q5: Explain the exact differences between `ClassNotFoundException` and `NoClassDefFoundError`.
- **60-Second Spoken Answer**:
  "`ClassNotFoundException` is a checked exception that occurs at runtime when code explicitly asks to load a class dynamically using a string name—such as `Class.forName("com.example.Foo")`—and the file cannot be located on the classpath. `NoClassDefFoundError` is an unchecked Error. It occurs when a class was successfully present and verified at **compile time**, but at **runtime**, the JVM cannot find or load the class definition when executing code that references it. This often happens because a dependency JAR was omitted from the deployment, or because the class previously failed to initialize in a static initializer block."
- **Deep Dive Answer**:
  As demonstrated in our code example, if class `A` contains a `static { ... }` block that throws an unhandled runtime exception, the first attempt to load `A` throws `ExceptionInInitializerError`. The JVM marks class `A` as broken. Every subsequent attempt to invoke methods on `A` throws `NoClassDefFoundError: Could not initialize class A` because the class definition could not be completed.
- **Follow-Up**: Why does the second attempt throw `NoClassDefFoundError` instead of re-running the static block?
  - *Answer*: The JVM specification forbids running `<clinit>` more than once per class. Once initialization fails, the class remains permanently in an error state for that classloader.

#### Q6: How does the Thread Context ClassLoader (TCCL) solve the SPI (Service Provider Interface) problem?
- **60-Second Spoken Answer**:
  "Standard parent delegation works from child to parent, meaning parent loaders cannot see classes in child loaders. In Java SPI frameworks like JDBC or JAXP, core interfaces like `java.sql.DriverManager` live in the base/platform runtime, but the database driver implementations (e.g., PostgreSQL or MySQL drivers) live in the application classpath loaded by the Application ClassLoader. The **Thread Context ClassLoader (TCCL)** solves this inversion problem. The thread holds a reference to the application classloader via `Thread.currentThread().getContextClassLoader()`. The core library retrieves this loader to load the vendor implementation classes, bypassing standard parent delegation."
- **Follow-Up**: Who sets the Thread Context ClassLoader?
  - *Answer*: The creator of the thread sets it. By default, child threads inherit their parent thread's context classloader. The main application thread is assigned the Application ClassLoader on startup.

#### Q7: What causes a classloader memory leak in Metaspace, and how do you prevent it?
- **60-Second Spoken Answer**:
  "A classloader memory leak occurs when a custom classloader cannot be garbage collected because a strong reference to it or any of its loaded classes remains alive in the application. In the JVM, a `Class` object strongly references its defining `ClassLoader`, and the loader strongly references all classes it has loaded. If an application server or plugin framework reloads a module, but a static collection, thread pool, or `ThreadLocal` retains even a single object reference from the old module, the entire ClassLoader and all its class metadata remain pinned in Metaspace. Over repeated reloads, Metaspace fills up, causing `OutOfMemoryError: Metaspace`."
- **Follow-Up**: What conditions must be met for a class to be unloaded from Metaspace?
  - *Answer*: Three conditions: 1) Zero instances of that class exist on the heap, 2) The `java.lang.Class` object is unreachable, and 3) The defining `ClassLoader` instance is completely unreachable and eligible for GC.

#### Q8: What is the difference between static field Preparation and Initialization?
- **60-Second Spoken Answer**:
  "During the **Preparation** phase of linking, the JVM allocates memory in Metaspace for static fields and assigns them their default language zeros: `0` for numbers, `false` for booleans, and `null` for references. No user Java code runs during Preparation. During the **Initialization** phase, the JVM executes the compiled `<clinit>` method, which evaluates your actual assignment statements (e.g. `public static int x = 100;`) and executes static initializer blocks in textual order."
- **Follow-Up**: What is the exception to this rule for `static final` constants?
  - *Answer*: Compile-time constants (`static final int x = 100;` or `static final String s = "abc";`) have their values embedded directly in the classfile constant pool attributes and receive their real values during the Preparation phase.

#### Q9: What happens if two threads attempt to initialize the same class simultaneously?
- **60-Second Spoken Answer**:
  "The JVM guarantees thread-safe class initialization. When a thread initiates class initialization, the JVM acquires a unique initialization lock associated with that `Class` object. If Thread A is currently executing `<clinit>`, Thread B will block and wait on the initialization lock. Once Thread A completes `<clinit>`, the class state changes to `initialized`, the lock is released, and Thread B immediately continues without re-executing `<clinit>`. However, if Thread A's static initializer depends on a class being initialized by Thread B, a **class initialization deadlock** occurs."
- **Follow-Up**: How does a class initialization deadlock present itself in a thread dump?
  - *Answer*: Both threads will be in `RUNNABLE` or `WAITING` state inside the JVM runtime at `<clinit>`, waiting on HotSpot internal monitor locks.

#### Q10: How can you break the Parent Delegation Model, and when is that justified?
- **60-Second Spoken Answer**:
  "You break parent delegation by overriding the `loadClass(String name, boolean resolve)` method in a custom `ClassLoader`. Instead of delegating to `parent.loadClass()` first, your custom implementation searches its own local repository/JAR first, and only delegates to the parent if the class is not found locally. This is called **Child-First (or Web-First) classloading**. It is justified in servlet containers (like Tomcat) and modular plugin systems (like OSGi), where different web applications or plugins need to use conflicting versions of the same third-party library without interfering with each other or the host container."
- **Follow-Up**: Which package must you NEVER load child-first?
  - *Answer*: Core `java.*` packages. The JVM enforces security checks in `defineClass()`: any attempt to define a class in packages starting with `java.` from a non-bootstrap loader throws a `SecurityException`.

---

### Senior / Staff / Architect (5 Questions)

#### Q11: Explain the concept of Class Identity in the JVM. How can two identical class files cause a `ClassCastException`?
- **60-Second Spoken Answer**:
  "In the JVM, a class's runtime identity is determined by two factors: its fully qualified binary name, and the specific `ClassLoader` instance that defined it. Two classes with the exact same bytecode and package name (`com.example.Order`) that are loaded by two different classloader instances are considered completely distinct, incompatible types by the JVM. If code loads an instance of `Order` from Loader A and attempts to cast it to `Order` loaded by Loader B, the JVM throws: `ClassCastException: Cannot cast com.example.Order to com.example.Order`. In production, this happens in modular architectures when common model classes are packaged into both a plugin and the main host application."
- **Deep Dive Answer**:
  To prevent this, modular systems use a shared 'API' or 'Common' loader. Only interfaces and DTOs are loaded by the common parent loader, while plugin implementations are loaded by isolated child loaders.
- **Follow-Up**: What does `Class.equals()` check?
  - *Answer*: `Class.equals()` performs reference identity (`==`). Since the JVM creates separate `Class<?>` instances in the heap for different loaders, `classA == classB` returns `false`.

#### Q12: Walk me through diagnosing and fixing a production incident where Metaspace memory continuously grows until OOM.
- **60-Second Spoken Answer**:
  "First, verify whether the leak is caused by class metadata or classloader retention using `jcmd <pid> VM.metaspace`. Second, capture classloader statistics using `jcmd <pid> VM.classloaders show-classes` and trigger a heap dump using `jcmd <pid> GC.heap_dump /tmp/dump.hprof`. Third, open the dump in Eclipse MAT and inspect the **Class Loader Dominator Tree**. Look for duplicate class definitions or thousands of generated dynamic proxy classes (e.g. CGLIB or ByteBuddy). Fourth, trace the incoming strong GC roots of the leaking `ClassLoader` instances. In my experience, the root cause is usually a static `ThreadLocal` that was never cleared, an unclosed thread pool, or an uncancelled framework shutdown hook holding onto a plugin class."
- **Follow-Up**: What flag should you enable in production to monitor class loading and unloading?
  - *Answer*: `-Xlog:class+load=info,class+unload=info:file=/var/log/classload.log:time,uptime,pid:filecount=5,filesize=50M`.

#### Q13: Why did Java 9 replace the Extension ClassLoader with the Platform ClassLoader, and what broke during migrations?
- **60-Second Spoken Answer**:
  "Java 9 introduced the Java Platform Module System (JPMS). Previously, the Extension ClassLoader loaded any loose JAR placed in the `jre/lib/ext` directory, which was a notorious source of classpath pollution, classpath order bugs, and security vulnerabilities. In Java 9, the extension directory was eliminated, and the Extension Loader was replaced by the Platform ClassLoader, which loads standard non-core platform modules (such as `java.sql` or `java.xml`). Applications that relied on dropping JARs into `lib/ext` or that cast `ClassLoader.getSystemClassLoader().getParent()` to `URLClassLoader` broke immediately with `ClassCastException`, because the new classloaders are internal built-in modules, not `URLClassLoader`."
- **Follow-Up**: How does `AppClassLoader` find classes in Java 9+ if it is no longer a `URLClassLoader`?
  - *Answer*: It delegates to an internal module and classpath reader (`BuiltinClassLoader`) that reads classes from modular runtime images (`jrt:/`) and classpath paths.

#### Q14: How does Class Data Sharing (CDS) interact with class verification and resolution?
- **60-Second Spoken Answer**:
  "Standard class loading spends substantial CPU time verifying bytecode in Pass 2 and Pass 3 and allocating internal metadata. When an AppCDS archive is created, the JVM performs full verification and preparation during the dump process. It writes the pre-verified metadata, constant pool, and resolved references into an optimized memory-mapped format on disk. When the application launches with `-XX:SharedArchiveFile`, the JVM maps the archive directly into read-only memory pages. Because the classes are already verified, the JVM skips bytecode verification for shared classes, reducing startup latency."
- **Follow-Up**: Can dynamic class bytecode modifications (e.g. Java agents like JaCoCo or OpenTelemetry) break AppCDS?
  - *Answer*: Yes. If a Java agent transforms the bytecode of a class loaded from the CDS archive, the JVM cannot use the pre-computed archive metadata and must fall back to standard dynamic loading and verification for that class.

#### Q15: Explain how a class initialization deadlock happens and how you would extract it from a thread dump.
- **60-Second Spoken Answer**:
  "A class initialization deadlock occurs when Class A's static initializer references Class B, and Class B's static initializer references Class A, executed concurrently by two different threads. Thread 1 loads A, locks A's initialization monitor, and attempts to initialize B. Meanwhile, Thread 2 loads B, locks B's initialization monitor, and attempts to initialize A. Both threads block waiting on each other's initialization lock. In a thread dump, standard JVM deadlock detectors often miss this because the threads are waiting on HotSpot internal initialization locks rather than Java-level synchronized monitors. To diagnose it, search `jstack` output for threads in `RUNNABLE` or `WAITING` state with `<clinit>` in their call stacks."
- **Follow-Up**: How do you fix class initialization circular dependencies?
  - *Answer*: Refactor the design: extract common initialization logic into a separate factory, or convert static blocks into lazy instance methods called after startup.

#### Q16: You are architecting a hot-reloadable plugin platform where third-party JARs can be loaded, executed, and completely unloaded at runtime without restarting the JVM. How do you design the class loading architecture to prevent Metaspace OOM leaks?
- **60-Second Spoken Answer**:
  "To architect an unloadable plugin framework:
  1. **Isolated Loader Instance**: For each plugin JAR, create a dedicated instance of `URLClassLoader` whose parent is set to the Application ClassLoader.
  2. **Shared Interface Boundary**: Define a clean `Plugin` interface loaded by the host Application ClassLoader. Plugins implement this interface, allowing the host to interact via polymorphic calls (`plugin.execute()`) without needing the plugin's defining class loader.
  3. **Strict Teardown on Unload**: To allow Metaspace chunks to be collected by GC:
     - Invoke `urlClassLoader.close()` to release the open JAR file descriptors.
     - Terminate all worker threads spawned by the plugin (a running thread is a GC root that anchors its context class loader).
     - Clear any `ThreadLocal` entries holding plugin objects.
     - Deregister any JDBC drivers, MBeans, or static shutdown hooks registered by the plugin.
     - Set all host references to the `Plugin` instance and the `URLClassLoader` to `null`.
  4. **Verification**: Run `jcmd <pid> VM.classloader_stats` and trigger a full GC to verify that the loader count returns to baseline."
- **Follow-Up**: Why is calling `URLClassLoader.close()` necessary if we null out the reference?
  - *Answer*: Open file locks on the underlying JAR prevent deleting or updating the JAR file on disk, and native zip cache structures in the JVM retain native memory buffers until explicitly closed.

#### Q17: What is the difference between `ClassLoader.loadClass(name)` and `Class.forName(name)` regarding class initialization (`<clinit>`)?
- **60-Second Spoken Answer**:
  "`ClassLoader.loadClass(name)` only performs the **Loading** and partial **Linking** phases; it does **not** execute the class initialization phase (`<clinit>`). Therefore, static blocks and static variable assignments do not run. In contrast, `Class.forName(name)` by default executes with `initialize = true`, immediately running `<clinit>` and executing static initializers. If you want `Class.forName()` to load without initializing, you must call the 3-argument overload: `Class.forName(name, false, classLoader)`."
- **Follow-Up**: How does this affect JDBC driver registration?
  - *Answer*: Historically, JDBC drivers registered themselves inside a `static { DriverManager.registerDriver(new Driver()); }` block. Calling `Class.forName("com.mysql.cj.jdbc.Driver")` triggered this static block, whereas `ClassLoader.loadClass(...)` would fail to register the driver because `<clinit>` never ran.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Static Field Initialization Sequence

```java
public class InitOrderPuzzle {
    public static void main(String[] args) {
        System.out.println("Result: " + SubClass.counter);
    }
}

class SuperClass {
    static {
        System.out.print("SuperStatic ");
    }
    public static int counter = 10;
}

class SubClass extends SuperClass {
    static {
        System.out.print("SubStatic ");
    }
}
```

#### What is the exact output?
<details>
<summary><b>Solution</b></summary>

**Output**: `SuperStatic Result: 10`

**Explanation**:
Notice that `SubStatic` is **never printed**!
Under JVMS rules (§5.5), referencing a static field through a subclass (`SubClass.counter`) only triggers initialization of the class that actually declares the field (`SuperClass`). Because `SubClass` does not declare `counter`, and no static fields or methods of `SubClass` were accessed, `SubClass` is never initialized!
</details>

---

### Exercise 2: Compile-Time Constant Inlining

```java
public class ConstantInliningPuzzle {
    public static void main(String[] args) {
        System.out.println(Config.API_URL);
    }
}

class Config {
    static {
        System.out.print("ConfigInit ");
    }
    public static final String API_URL = "https://api.mastery.io";
}
```

#### What is the output?
<details>
<summary><b>Solution</b></summary>

**Output**: `https://api.mastery.io`

**Explanation**:
`ConfigInit` is **never printed**!
Because `API_URL` is a `static final` compile-time constant primitive/String, the `javac` compiler copies its literal value directly into the calling method's (`main`) bytecode constant pool. At runtime, `main` does not reference `Config` at all. Therefore, `Config` is never loaded or initialized!
</details>

---

### Exercise 3: The Broken Static Block

```java
public class BrokenStaticTest {
    public static void main(String[] args) {
        for (int i = 0; i < 2; i++) {
            try {
                FaultyService.perform();
            } catch (Throwable t) {
                System.out.println("Iteration " + i + ": " + t.getClass().getSimpleName());
            }
        }
    }
}

class FaultyService {
    static {
        int x = 10 / 0; // ArithmeticException
    }
    public static void perform() {
        System.out.println("Performed");
    }
}
```

#### What is the exact output?
<details>
<summary><b>Solution</b></summary>

**Output**:
```text
    Iteration 0: ExceptionInInitializerError
    Iteration 1: NoClassDefFoundError
    ```

    **Explanation**:
    1. During iteration 0, the first reference to `FaultyService.perform()` triggers class initialization. The static block executes and throws `ArithmeticException`. The JVM wraps this in an `ExceptionInInitializerError` and marks the class as failed.
    2. During iteration 1, the code attempts to call `FaultyService.perform()` again. The JVM remembers that the class failed initialization and immediately throws `NoClassDefFoundError` without attempting to run the static block again.
    </details>

    ---

    ### Exercise 4: Lexical Static Initialization Order Trap

    ```java
    public class LexicalInitOrderPuzzle {
        public static void main(String[] args) {
            System.out.println("Counter: " + OrderProcessor.counter);
            System.out.println("Total:   " + OrderProcessor.total);
        }
    }

    class OrderProcessor {
        public static int counter = 10;
        static {
            counter = 20;
        }
        public static int total = initTotal();

        public static int initTotal() {
            return counter + 5;
        }
    }
    ```

    #### What is the exact output?
    <details>
    <summary><b>Solution</b></summary>

    **Output**:
    ```text
    Counter: 20
    Total:   25
    ```

    **Explanation**:
    1. **Preparation Phase**: Memory is allocated in Metaspace for all static fields and initialized to default primitive zeroes: `counter = 0`, `total = 0`.
    2. **Initialization Phase (`<clinit>`)**: The JVM evaluates static variable assignments and `static { ... }` blocks strictly in **lexical top-to-bottom textual order**:
       - `counter = 10`: assigns 10 to `counter`.
       - `static { counter = 20; }`: updates `counter` to 20.
       - `total = initTotal()`: calls `initTotal()`. At this exact moment, `counter` is already 20, returning $20 + 5 = 25$.
       - Final initialized values: `counter = 20`, `total = 25`.
    </details>

    ---

## 13. Common Wrong Answers

1. **"The JVM loads all classes on the classpath as soon as the application starts."**
   - *Correction*: Class loading is strictly **lazy**. A class is loaded only when it is actively used for the first time.
2. **"`ClassNotFoundException` and `NoClassDefFoundError` are the same error."**
   - *Correction*: `ClassNotFoundException` is a checked exception from explicit string-based dynamic lookups (`Class.forName()`). `NoClassDefFoundError` is an unchecked Error when a class present at compile time is missing or failed initialization at runtime.
3. **"In `public static int count = 10;`, `count` is assigned 10 during the Preparation phase."**
   - *Correction*: During Preparation, `count` is initialized to the default zero value (`0`). The value `10` is assigned during the **Initialization** phase when `<clinit>` runs.
4. **"If two classes have the same package and class name, they are the same class in the JVM."**
   - *Correction*: A class is identified by both its binary name and its specific **defining `ClassLoader` instance**. The same class loaded by two different loaders results in two incompatible types.
5. **"Extending `ClassLoader` requires overriding `loadClass()`."**
   - *Correction*: You should override `findClass()` to preserve the Parent Delegation Model. Override `loadClass()` only if you intentionally want to break delegation.

---

## 14. Revision Box

```text
================================================================================
                    CLASS LOADING & LINKING SUMMARY
================================================================================
1. THREE PHASES:
   - LOADING: Binary bytes read -> java.lang.Class instance created in Heap.
   - LINKING:
     a. Verification : Bytecode checks, type safety, StackMapTable validation.
     b. Preparation  : Allocate static fields in Metaspace, assign default zeroes.
     c. Resolution   : Replace symbolic names with direct memory pointers.
   - INITIALIZATION: Execute <clinit>() -> Static blocks & assignments in order.
2. CLASS IDENTITY:
   - Unique Tuple: (Binary Name, Defining ClassLoader Instance).
   - Same bytecode loaded by Loader A and Loader B = Incompatible Classes!
3. HIERARCHY:
   - Bootstrap (Native C++ / null) -> Platform (Java 9+) -> Application (Classpath).
4. ERRORS:
   - ClassNotFoundException: Checked, dynamic lookup failure via Class.forName().
   - NoClassDefFoundError: Unchecked, compile-time class missing or static init failed.
5. SPI / TCCL:
   - Thread Context ClassLoader enables parent loaders to access child classes.
================================================================================
```

### Rapid-Fire 10-Item Recall Checklist

1. **Lazy Loading**: The JVM never loads classes upfront; class loading is strictly lazy on first active reference.
2. **Three Steps**: Loading (reads bytes into `Class<?>`) $\to$ Linking (Verification + Preparation + Resolution) $\to$ Initialization (`<clinit>`).
3. **Preparation Default**: Static fields receive primitive zero defaults (`0`, `null`) during Preparation, NOT programmed values.
4. **Compile-Time Folding**: `static final` compile-time constants do not trigger class loading or `<clinit>` execution.
5. **Class Identity**: A runtime type is uniquely identified by `(Binary Name, Defining ClassLoader)`.
6. **Parallel-Capable**: Java 7+ `ClassLoader.registerAsParallelCapable()` locks on `getClassLoadingLock(className)` to avoid contention.
7. **Class Unloading**: Classes in Metaspace can only be unloaded during full GC if all instances, their ClassLoader, and their Class object are unreachable.
8. **Permanent Residency**: Classes loaded by Bootstrap or AppClassLoader are never unloaded because those loaders are permanent GC roots.
9. **TCCL Pattern**: Context ClassLoader solves the SPI dilemma by allowing core JDK loaders to reach application classes.
10. **Exception In Initializer**: If `<clinit>` throws an unchecked exception, the JVM marks the class failed; subsequent references immediately fail with `NoClassDefFoundError`.

---

## 15. Sources

- **JVMS (Java Virtual Machine Specification)**:
  - [Chapter 5: Loading, Linking, and Initializing](https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-5.html)
- **JLS (Java Language Specification)**:
  - [Chapter 12: Execution](https://docs.oracle.com/javase/specs/jls/se21/html/jls-12.html)
- **OpenJDK JEPs**:
  - [JEP 261: Module System (ClassLoader changes in Java 9)](https://openjdk.org/jeps/261)
  - [JEP 310: Application Class-Data Sharing](https://openjdk.org/jeps/310)
- **Official Documentation**:
  - Oracle Java SE `java.lang.ClassLoader` API specification.
