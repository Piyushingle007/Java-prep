# 36. Lambdas, Functional Interfaces, and Method References

```text
Module: 04-functional-and-modern-java
Difficulty: Advanced
Estimated Study Time: 45–60 minutes
Java Versions Covered: Java 8, Java 9, Java 11, Java 17, Java 21, Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Lambdas, Functional Interfaces, and Method References
- **Module**: `04-functional-and-modern-java`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Classes**: `java.lang.invoke.LambdaMetafactory`, `java.lang.invoke.CallSite`, `java.util.function.Function`, `java.util.function.Predicate`, `java.util.function.Consumer`, `java.util.function.Supplier`

---

## 2. Why Interviewers Ask This
Interviewers ask about lambdas to separate developers who merely use syntax sugar from engineers who understand the JVM compilation model.
Junior developers say: *"A lambda is an anonymous inner class with shorter syntax."*
Senior engineers know that statement is completely wrong. Lambdas do **not** compile into inner class files (`Outer$1.class`). Instead, the javac compiler emits an `invokedynamic` instruction pointing to `LambdaMetafactory`. The JVM spins bytecode at runtime, saving disk I/O, reducing Metaspace bloat, and allowing the JVM to optimize object allocation.

Interviewers probe:
1. The exact bytecode mechanism (`invokedynamic` vs `invokespecial` for anonymous classes).
2. Capturing vs non-capturing lambda allocations and their garbage collection impact.
3. Variable scope rules (`effectively final`, why local variables must be final, but instance variables do not).
4. The 4 distinct forms of method references and how their bytecode descriptors differ.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-internals/01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md): Bytecode execution engine and class loading.
  - [02-language-fundamentals/27-reflection-proxies-and-method-handles.md](../02-language-fundamentals/27-reflection-proxies-and-method-handles.md): `MethodHandle`, `MethodType`, and dynamic invocation.
- **Related Guides**:
  - [04-functional-and-modern-java/37-streams-pipeline-and-intermediate-operations.md](37-streams-pipeline-and-intermediate-operations.md): How lambdas power stream execution.
  - [05-concurrency/43-java-memory-model-volatile-and-happens-before.md](../05-concurrency/43-java-memory-model-volatile-and-happens-before.md): Concurrency hazards of captured mutable state.

---

## 4. Key Terms in Simple Words
- **SAM (Single Abstract Method)**: An interface that has exactly one abstract method (default and static methods do not count).
- **Lambda Expression**: An anonymous block of executable code passed around as data.
- **invokedynamic (indy)**: A bytecode instruction that defers call target resolution until runtime using dynamic bootstrap methods.
- **LambdaMetafactory**: The standard JDK bootstrap class that dynamically creates the lambda call site and class.
- **Capturing Lambda**: A lambda that uses variables from its outside enclosing scope. It must allocate memory to store those values.
- **Non-capturing Lambda**: A lambda that only uses its own parameters and constants. It allocates no enclosing state and can be cached as a singleton.
- **Effectively Final**: A local variable whose value is never changed after its first assignment, even if it lacks the `final` keyword.
- **Target Typing**: Lambdas have no standalone intrinsic type in Java; their type is inferred entirely by the compiler from the target assignment or method parameter context.
- **Lexical Scoping**: A lambda does not introduce a separate variable scope or its own `this`; `this` refers to the outer enclosing class instance, and local variables cannot be shadowed.
- **Synthetic Method (`lambda$method$0`)**: The private static (or instance) method synthesized by `javac` inside the host class to house the lambda expression's body.
- **InnerClassLambdaMetafactory**: The internal OpenJDK generator that dynamically produces spinning hidden classes in memory to implement the functional interface at runtime.
- **SAM Object Method Exemption**: Abstract method declarations in an interface that match public methods of `java.lang.Object` (e.g. `equals(Object)`) do not count against the SAM rule because every implementation inherits them from `Object`.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Think of an anonymous inner class like hiring a full-time private contractor who sets up a physical desk and prints business cards every time you need a single calculation. It takes time, fills up office space, and creates paper waste.
A lambda expression is like sending a quick text message to an automated cloud service. The service inspects your request once, reuses existing workers, and does not waste physical office space.

### 5.2 Plain-Language Idea
Before Java 8, passing behavior required creating a class:
```java
// Java 7: Anonymous inner class creates MyClass$1.class on disk and Metaspace
button.addActionListener(new ActionListener() {
    @Override
    public void actionPerformed(ActionEvent e) {
        System.out.println("Clicked");
    }
});
```
Java 8 introduced lambdas:
```java
// Java 8+: Lambda expression
button.addActionListener(e -> System.out.println("Clicked"));
```
It looks like simple syntax sugar. Under the hood, the runtime machinery is completely different.

### 5.3 Technical Definition
A lambda expression implements a **Functional Interface** (annotated with `@FunctionalInterface`). The compiler turns the lambda body into a private synthetic method inside the enclosing class. It replaces the call site with an `invokedynamic` bytecode instruction. At runtime, the first execution invokes `LambdaMetafactory.metafactory`, which uses `java.lang.invoke.MethodHandle` to dynamically generate a lightweight class implementing the functional interface.

### 5.4 Under-the-Hood Internals & Bytecode

#### Why Anonymous Inner Classes Were Problematic
1. **Class-file proliferation**: Every anonymous inner class generates an extra `.class` file on disk (`OuterClass$1.class`).
2. **Classloader overhead**: Loading hundreds of tiny classes consumes permanent JVM Metaspace and slows class verification.
3. **Eager object allocation**: Every execution of `new ActionListener() { ... }` forces a `new` object allocation on the heap with its object header and outer class `this` reference.

#### How Lambda Compilation Works (`invokedynamic`)
When javac compiles:
```java
public class LambdaHost {
    public void test() {
        Runnable r = () -> System.out.println("Hello");
        r.run();
    }
}
```
`javac` does two things:
1. It creates a private synthetic method containing the lambda body:
   ```text
   private static void lambda$test$0();
     descriptor: ()V
     flags: (0x100a) ACC_PRIVATE, ACC_STATIC, ACC_SYNTHETIC
     Code:
        0: getstatic     #7  // Field java/lang/System.out:Ljava/io/PrintStream;
        3: ldc           #13 // String Hello
        5: invokevirtual #15 // Method java/io/PrintStream.println:(Ljava/lang/String;)V
        8: return
   ```
2. In place of the lambda expression, it generates an `invokedynamic` bytecode instruction pointing to a bootstrap entry in the constant pool:
   ```text
   0: invokedynamic #18, 0 // InvokeDynamic #0:run:()Ljava/lang/Runnable;
   5: astore_1
   6: aload_1
   7: invokeinterface #19, 1 // InterfaceMethod java/lang/Runnable.run:()V
   ```
3. The bootstrap table points to `LambdaMetafactory`:
   ```text
   BootstrapMethods:
     0: #27 REF_invokeStatic java/lang/invoke/LambdaMetafactory.metafactory:...
   ```
4. On first execution, the JVM invokes the bootstrap method. `LambdaMetafactory` generates an implementation class using the internal `InnerClassLambdaMetafactory` generator via `jdk.internal.misc.Unsafe` or `MethodHandles.Lookup.defineHiddenClass` (Java 15+).
5. Subsequent calls reuse the linked `CallSite`, resulting in zero bootstrap overhead and near direct method invocation speed.

```mermaid
sequenceDiagram
    autonumber
    participant Bytecode as invokedynamic Instruction
    participant BSM as LambdaMetafactory.metafactory
    participant Hidden as Generated Hidden Class
    participant CallSite as CallSite
    participant Host as Host Class (lambda$test$0)

    Note over Bytecode: First Invocation at Runtime
    Bytecode->>BSM: Bootstrap call with MethodHandle & SAM signature
    BSM->>Hidden: Generates hidden class in memory (InnerClassLambdaMetafactory)
    Hidden-->>BSM: Returns Constructor/Instance MethodHandle
    BSM-->>CallSite: Return ConstantCallSite linked to target
    Bytecode->>CallSite: Execute linkage
    CallSite->>Host: Dispatches to synthetic private method lambda$test$0
    Note over Bytecode: Subsequent Invocations (Fast-path)
    Bytecode->>CallSite: Direct invocation without bootstrap overhead (JIT inlined!)
```

#### Functional Interface SAM Rule and Object Methods Exemption
A Functional Interface must have exactly one abstract method. However, abstract methods overriding public methods of `java.lang.Object` (such as `boolean equals(Object)`) do **not** count toward the SAM limit because every concrete implementation automatically inherits them from `Object` (JLS §9.8):

```mermaid
classDiagram
    class FunctionalInterfaceAnnotation {
        <<annotation>>
        @FunctionalInterface
    }
    class Comparator {
        <<interface>>
        +compare(T, T)* int
        +equals(Object) boolean
        +reversed() Comparator
        +naturalOrder()$ Comparator
    }
    FunctionalInterfaceAnnotation ..> Comparator : Single Abstract Method (SAM)
```
- `compare(T, T)` is the **single abstract method**.
- `equals(Object)` matches `Object.equals()` and is exempt.
- `reversed()` is a `default` method (exempt).
- `naturalOrder()` is a `static` method (exempt).

---

#### Capturing vs Non-Capturing Lambdas
- **Non-Capturing Lambda**: The lambda does not reference any local variables from the surrounding method. The JVM evaluates the lambda once and caches the instance in a static field of the generated class. Subsequent executions return the identical cached singleton instance with **zero heap allocation**.
- **Capturing Lambda**: The lambda reads local variables from the enclosing method. To preserve those values when the enclosing method stack frame pops, the generated class includes fields to store the captured variables. Every execution of a capturing lambda requires a `new` allocation on the heap.

#### Why Local Variables Must Be Effectively Final: Stack vs Heap Lifecycles
Local variables live on the **thread stack frame**.
A lambda object lives on the **JVM heap**.

```mermaid
flowchart TD
    subgraph StackFrame["Method Execution Stack Frame"]
        LocalVar["int threshold = 42 (Pushed to Stack)"]
        Pop["Method Exits -> Stack Frame Popped & Erased!"]
    end

    subgraph HeapMemory["JVM Heap (Long-Lived)"]
        LambdaObj["Synthesized Lambda Instance"]
        Copy["Copied Field: val$threshold = 42"]
        LambdaObj --> Copy
    end

    LocalVar -->|"By-Value Copy at Construction"| Copy
    StackFrame -.-> Pop
    LambdaObj -.->|"Survives on Heap for Worker Threads"| Worker["ExecutorService Thread"]
```

If a lambda could capture a mutable local variable:
1. The method could finish, popping its stack frame.
2. The lambda could execute later on a background worker thread.
3. The local variable on the original stack would no longer exist.
Java solves this by **copying the value** into a private field in the synthesized lambda object. If the language allowed mutations to the local variable after capturing, the local stack variable and the copied heap variable would diverge, creating data corruption and concurrency race conditions.

---

#### The Four Types of Method References

| Category | Syntax | Lambda Equivalent | Parameter Dispatch Mapping |
|---|---|---|---|
| **1. Static Method Reference** | `Math::max` | `(a, b) -> Math.max(a, b)` | Arguments match static method parameters directly. |
| **2. Bound Instance Method** | `str::toUpperCase` | `() -> str.toUpperCase()` | Target instance `str` is pre-bound at definition time. |
| **3. Unbound Instance Method** | `String::toUpperCase` | `(s) -> s.toUpperCase()` | **First argument** becomes the target instance on which the method is called! |
| **4. Constructor Reference** | `ArrayList::new` | `() -> new ArrayList<>()` | Arguments match constructor parameters. |

---

#### Ambiguous Overload Resolution
When a method is overloaded with multiple functional interfaces that have matching argument and return types (such as `Callable<T>` and `Supplier<T>`), passing a lambda produces a compilation error:
```java
public void execute(Callable<String> c) {}
public void execute(Supplier<String> s) {}

// Compilation error: reference to execute is ambiguous!
// execute(() -> "result");

// Resolution: Explicit cast to disambiguate target type
execute((Supplier<String>) () -> "result");
```

---

---

## 6. Code Examples

### Standalone Verified Example: Lambda Internals & Method References
Source: `examples/04-functional-and-modern-java/lambdas/LambdaInternalsDemo.java`

```java
package com.interview.mastery.functional;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;

public class LambdaInternalsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Lambda Synthetic Class & ClassLoader Inspection ===");
        // Non-capturing lambda (stateless)
        Function<String, Integer> nonCapturing = s -> s.length();
        System.out.println("Non-capturing class: " + nonCapturing.getClass().getName());
        System.out.println("Is synthetic: " + nonCapturing.getClass().isSynthetic());

        // Capturing lambda (captures local variable from enclosing scope)
        int minLength = 3;
        Predicate<String> capturing = s -> s.length() > minLength;
        System.out.println("Capturing class: " + capturing.getClass().getName());

        System.out.println("\n=== 2. Allocation & Identity Benchmark ===");
        Function<String, Integer> nc1 = s -> s.length();
        Function<String, Integer> nc2 = s -> s.length();
        System.out.println("Same lambda expression evaluates to identical class? "
                + (nc1.getClass() == nc2.getClass()));

        // Capturing lambdas allocate a new object on each evaluation to hold captured state
        List<Predicate<String>> capturingList = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            int threshold = i; // captured variable
            capturingList.add(s -> s.length() > threshold);
        }
        System.out.println("Capturing instances are distinct references: "
                + (capturingList.get(0) != capturingList.get(1)));

        System.out.println("\n=== 3. Four Types of Method References ===");
        // Type 1: Reference to a static method -> ContainingClass::staticMethodName
        Function<String, Integer> staticRef = Integer::parseInt;
        System.out.println("1. Static ref (Integer::parseInt): " + staticRef.apply("42"));

        // Type 2: Reference to an instance method of a particular object -> containingObject::instanceMethodName
        String prefix = "Java21";
        Predicate<String> boundInstanceRef = prefix::startsWith;
        System.out.println("2. Bound instance ref (prefix::startsWith): " + boundInstanceRef.test("Java"));

        // Type 3: Reference to an instance method of an arbitrary object -> ContainingType::methodName
        Function<String, String> unboundInstanceRef = String::toLowerCase;
        System.out.println("3. Unbound instance ref (String::toLowerCase): " + unboundInstanceRef.apply("HELLO"));

        // Type 4: Reference to a constructor -> ClassName::new
        Function<char[], String> ctorRef = String::new;
        System.out.println("4. Constructor ref (String::new): " + ctorRef.apply(new char[]{'J', 'A', 'V', 'A'}));

        System.out.println("\n=== 4. Effectively Final & Mutation Trap ===");
        int[] counter = new int[]{0}; // array container hack
        Consumer<String> mutator = str -> {
            counter[0]++; // allowed because counter reference is effectively final
        };
        mutator.accept("first");
        mutator.accept("second");
        System.out.println("Counter array mutated inside lambda: " + counter[0]);
    }
}
```

### Verified Real Output
```text
=== 1. Lambda Synthetic Class & ClassLoader Inspection ===
Non-capturing class: com.interview.mastery.functional.LambdaInternalsDemo$$Lambda/0x00003fff01040210
Is synthetic: true
Capturing class: com.interview.mastery.functional.LambdaInternalsDemo$$Lambda/0x00003fff01040458

=== 2. Allocation & Identity Benchmark ===
Same lambda expression evaluates to identical class? false
Capturing instances are distinct references: true

=== 3. Four Types of Method References ===
1. Static ref (Integer::parseInt): 42
2. Bound instance ref (prefix::startsWith): true
3. Unbound instance ref (String::toLowerCase): hello
4. Constructor ref (String::new): JAVA

=== 4. Effectively Final & Mutation Trap ===
Counter array mutated inside lambda: 2
```

---

## 7. Gotchas and Traps

### Trap 1: The 1-Element Array Hack for Mutation in Concurrency
To bypass the "effectively final" rule, developers often wrap variables in single-element arrays:
```java
int[] total = new int[]{0};
items.forEach(item -> total[0] += item.price()); // Anti-pattern!
```
**Why it bites**: In a parallel stream or multi-threaded context, `total[0] += item.price()` causes lost updates and data races because array element writes are not atomic and lack memory barriers. Use an accumulator, `LongAdder`, or `Stream.reduce` instead.

### Trap 2: Variable Shadowing Rules
Unlike anonymous inner classes, lambdas do **not** introduce a new scope for variable names. They share the scope of the enclosing method:
```java
int x = 10;
Consumer<Integer> c = x -> System.out.println(x); // COMPILE ERROR: Variable 'x' is already defined in scope
```
In an anonymous class, declaring `int x` shadows the outer `x`. In a lambda, it is a compiler error.

### Trap 3: `this` Keyword Resolution
In an anonymous inner class, `this` refers to the anonymous class instance.
In a lambda expression, `this` refers to the **enclosing class instance**:
```java
public class Host {
    public void execute() {
        Runnable r1 = new Runnable() {
            public void run() { System.out.println(this.getClass()); } // Prints Host$1
        };
        Runnable r2 = () -> System.out.println(this.getClass()); // Prints Host!
    }
}
```

---

## 8. Version Evolution (Java 8 to 25)
- **Java 8**: Introduction of lambdas, default/static methods in interfaces, `java.util.function`, and `LambdaMetafactory`.
- **Java 9**: Private methods allowed in interfaces to share code between default methods.
- **Java 10**: `var` keyword introduced for local variable type inference, but not yet allowed in lambda parameters.
- **Java 11 (LTS)**: `var` allowed in lambda parameters (`(var x, var y) -> x + y`), enabling type annotations on lambda arguments: `(@Nonnull var x) -> x.trim()`.
- **Java 15**: Hidden Classes (JEP 371) introduced. `LambdaMetafactory` switches to generating hidden classes instead of anonymous VM classes.
- **Java 21 (LTS)**: Full maturity of lambda runtime optimizations in JIT compiler (C2 scalar replacement of non-escaping capturing lambdas).
- **Java 22 / 23 / 24 / 25 (LTS)**: String templates (preview iterations) and unnamed variables (`_ -> System.out.println("ignored")`) in lambdas (JEP 456).

---

## 9. Production Reality
1. **Garbage Collection Pressure in High-Frequency Loops**:
   If a capturing lambda is created inside an event loop processing 500,000 transactions per second, it allocates 500,000 small objects per second on the young generation. Even with generational GC, this increases young GC frequency. Convert capturing lambdas to static method references or pass context explicitly to eliminate allocations.
2. **Obfuscated Stack Traces**:
   When an exception occurs inside a lambda, older JVMs produced stack traces like `Host$$Lambda$14/0x0000000800066040.run(Unknown Source)`. In modern Java (17+), stack traces are clearer, but diagnosing deeply nested stream lambda failures still requires reading method names carefully.

---

## 10. Trade-Offs and Decision Guide

| Criterion | Lambda Expression | Method Reference | Anonymous Inner Class |
| :--- | :--- | :--- | :--- |
| **Readability** | High for 1–2 line expressions | Highest when naming is clean | Low (verbose boilerplate) |
| **Bytecode footprint** | Minimal (`invokedynamic`) | Minimal (`invokedynamic`) | High (extra `.class` file) |
| **Object allocation** | Cached if non-capturing | Cached if non-capturing static/unbound | New heap allocation every time |
| **State holding** | Captures effectively final vars | Captures receiver if bound | Holds full outer `this` reference |
| **Interface requirement**| Strict SAM interface only | Strict SAM interface only | Can implement multiple methods or abstract classes |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is a functional interface in Java?**
   - *60-Second Spoken Answer*: "A functional interface is any interface that has exactly one abstract method. It can have any number of default or static methods, as well as declarations matching public methods of `java.lang.Object`. We annotate it with `@FunctionalInterface` so the compiler verifies the single abstract method rule."
   - *Follow-up*: Does an interface without `@FunctionalInterface` qualify? Yes, any interface with a single abstract method is functional; the annotation is only for compiler validation.

2. **What does the `effectively final` requirement mean?**
   - *60-Second Spoken Answer*: "An effectively final variable is a local variable that is not declared with the `final` keyword, but whose value never changes after initialization. Lambdas can capture local variables only if they are final or effectively final to avoid concurrency and stack-lifetime synchronization bugs."

3. **Name the four core functional interface families in `java.util.function`.**
   - *60-Second Spoken Answer*: "The four core families are: `Function<T, R>` which accepts a T and returns an R; `Predicate<T>` which accepts a T and returns a boolean; `Consumer<T>` which accepts a T and returns void; and `Supplier<T>` which takes no arguments and returns a T."

### Intermediate Questions
4. **How do lambdas differ from anonymous inner classes under the hood?**
   - *60-Second Spoken Answer*: "Anonymous classes generate an extra `.class` file on disk at compile time and always allocate a new object using `invokespecial`. Lambdas do not create extra class files at compile time. Instead, javac emits an `invokedynamic` instruction pointing to `LambdaMetafactory`. At runtime, the JVM generates a lightweight class dynamically, and non-capturing lambdas are cached as singletons."
   - *Deep Dive*: Explain `LambdaMetafactory.metafactory` parameters and call site linkage.

5. **Explain the difference between capturing and non-capturing lambdas.**
   - *60-Second Spoken Answer*: "A non-capturing lambda accesses only its own parameters. The JVM caches this instance so zero heap allocations occur on subsequent executions. A capturing lambda accesses variables from the enclosing scope. The JVM must allocate a new instance on each execution to store those captured variables as fields."

6. **What are the four types of method references?**
   - *60-Second Spoken Answer*: "The four types are: First, static method references like `Integer::parseInt`. Second, bound instance method references on an existing object like `myString::startsWith`. Third, unbound instance method references on an arbitrary object of a particular type like `String::toLowerCase`. Fourth, constructor references like `ArrayList::new`."

### Senior/Staff Questions
7. **Why does Java forbid mutating captured local variables inside a lambda?**
   - *60-Second Spoken Answer*: "Because local variables live on the method stack frame, while lambdas live on the heap and can execute on other threads after the method returns. To allow access, Java copies the value into the lambda object. If mutation were allowed, the copied value and the stack value would diverge, creating impossible-to-debug concurrency races."

8. **How does `invokedynamic` enable future performance optimizations without recompiling application bytecode?**
   - *60-Second Spoken Answer*: "`invokedynamic` decouples bytecode generation from runtime execution. The compiler emits a recipe rather than a hardcoded byte instruction. If the JVM team improves `LambdaMetafactory`—for example, switching from generated inner classes to hidden classes or Project Valhalla value types—existing compiled JAR files automatically benefit without needing a recompile."

9. **Can a lambda throw checked exceptions? How do you handle them in Stream pipelines?**
   - *60-Second Spoken Answer*: "A lambda can throw checked exceptions only if the functional interface's abstract method declares them. Standard JDK functional interfaces like `Function` or `Predicate` do not declare checked exceptions. In production, we either catch and wrap them in unchecked `RuntimeException`, or write a generic functional interface wrapper utility."

10. **Why do public methods from `java.lang.Object` (such as `equals(Object)`) not count against the SAM rule in `@FunctionalInterface`?**
    - *60-Second Spoken Answer*: "Under JLS §9.8, any public method from `java.lang.Object` declared in an interface does not count toward the SAM limit because every concrete Java class implementing the interface automatically inherits an implementation from `Object`. For example, `java.util.Comparator` declares abstract `int compare(T, T)` and abstract `boolean equals(Object)`. Because `equals` is already satisfied by `Object`, `Comparator` remains a valid functional interface with `compare` as its single abstract method."

11. **How does variable shadowing differ between a lambda expression and an anonymous inner class?**
    - *60-Second Spoken Answer*: "An anonymous inner class introduces a new, independent lexical scope. You can declare a local variable inside an anonymous inner class with the exact same name as an outer variable, shadowing it. A lambda expression, however, is lexically scoped to the enclosing block; it shares the outer scope and does NOT introduce a new scope. Declaring a parameter or variable inside a lambda with the name of an existing local variable causes a compile-time error: `Variable is already defined in scope`."

12. **How does the compiler resolve ambiguous overloads when a method is overloaded with `Callable<T>` and `Supplier<T>`?**
    - *60-Second Spoken Answer*: "Both `Callable<T>` and `Supplier<T>` take zero arguments and return a value (`() -> T`), but `Callable` declares `throws Exception` while `Supplier` does not. When passing an un-annotated lambda `() -> "value"` to an overloaded method `submit(Callable)` and `submit(Supplier)`, the compiler cannot decide which SAM to bind to and throws an ambiguous method call error. To resolve it, you must explicitly cast the lambda expression to the target type, e.g., `(Supplier<String>) () -> "value"`."

13. **In high-scale microservices dynamically generating event lambdas via `LambdaMetafactory`, why might an `OutOfMemoryError: Metaspace` occur?**
    - *60-Second Spoken Answer*: "Each unique invocation of `LambdaMetafactory` generates a new hidden class spun in memory by the JVM. If an application programmatically invokes `LambdaMetafactory` to create unique functional signatures dynamically on the fly without caching the resulting `CallSite` or `MethodHandle` instances, new classes are continuously defined in Metaspace. Once `-XX:MaxMetaspaceSize` is reached, the JVM throws `OutOfMemoryError: Metaspace`."

14. **What is the mechanical difference between a bound instance method reference and an unbound instance method reference?**
    - *60-Second Spoken Answer*: "In a bound instance method reference (`instance::method`), the target receiver instance is evaluated and bound when the reference is created; the resulting functional interface accepts only the method's explicit arguments. In an unbound instance method reference (`ClassName::method`), no receiver is captured; the first argument of the functional interface is automatically dispatched as the target object on which the method is called (e.g., `String::compareToIgnoreCase` maps to `BiFunction<String, String, Integer>`)."

15. **How can a capturing lambda cause unintended memory leaks when referencing outer instance fields?**
    - *60-Second Spoken Answer*: "If a lambda references any instance field or instance method—even implicitly without typing `this`—the synthesized lambda class captures a strong reference to the outer enclosing class (`this`). If that lambda is submitted to a long-lived thread pool, singleton event bus, or cache, the outer object cannot be garbage collected, pinning large buffers and dependencies in memory indefinitely."

16. **How did Hidden Classes (JEP 371 in Java 15+) improve `LambdaMetafactory` over VM anonymous classes?**
    - *60-Second Spoken Answer*: "Prior to Java 15, `LambdaMetafactory` generated VM-anonymous classes using internal `Unsafe.defineAnonymousClass()`. These classes bypassed standard classloading rules, were difficult to debug with standard tooling, and could not be loaded into specific module layers. Java 15 introduced Hidden Classes via `MethodHandles.Lookup.defineHiddenClass()`, providing a standard, secure JVM mechanism for creating dynamic classes that cannot be discovered or linked from outside, and can be unloaded independently as soon as their instances are collected."

17. **What HotSpot C2 compiler optimization is applied to non-capturing lambdas and static method references?**
    - *60-Second Spoken Answer*: "For non-capturing lambdas and static method references, `LambdaMetafactory` creates a static singleton instance. When the C2 JIT compiler compiles the call site, it performs aggressive devirtualization and escape analysis. Because the target synthetic method (`lambda$main$0`) is private and static with a known invariant call target, C2 inlines the lambda's body directly into the caller's machine code, completely eliminating call dispatch overhead and achieving zero runtime abstraction cost."

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Re-assigning Local Variable
```java
int factor = 2;
List<Integer> numbers = List.of(1, 2, 3);
if (numbers.size() > 2) {
    factor = 3;
}
numbers.forEach(n -> System.out.println(n * factor));
```
**Question**: Will this compile?
<details><summary>Solution</summary>
No. It fails with a compiler error: <code>local variables referenced from a lambda expression must be final or effectively final</code>. Because <code>factor</code> was reassigned on line 5, it is no longer effectively final.
</details>

### Exercise 2: `this` Reference in Lambda vs Inner Class
```java
public class ScopeTest {
    String name = "OUTER";
    public void print() {
        Runnable r = () -> {
            String name = "INNER";
            System.out.println(this.name);
        };
        r.run();
    }
    public static void main(String[] args) { new ScopeTest().print(); }
}
```
**Question**: What is the output?
<details><summary>Solution</summary>
Output is <code>OUTER</code>. In a lambda, <code>this</code> refers to the enclosing instance of <code>ScopeTest</code>, not the lambda itself.
</details>

---

### Exercise 3: Variable Shadowing Conflict
```java
public class ShadowTest {
    public static void main(String[] args) {
        int count = 10;

        // Snippet A: Anonymous inner class
        Consumer<Integer> c1 = new Consumer<Integer>() {
            @Override
            public void accept(Integer count) {
                System.out.print(count + " ");
            }
        };

        // Snippet B: Lambda expression
        Consumer<Integer> c2 = (count) -> {
            System.out.print(count);
        };

        c1.accept(20);
        c2.accept(30);
    }
}
```

#### Solution
- **Compile-Time Status**: Compilation fails on Snippet B!
- **Compiler Error**: `Variable 'count' is already defined in the scope`.
- **Explanation**: An anonymous inner class introduces an independent scope; parameter `count` legally shadows outer local `count`. A lambda expression, however, is lexically scoped to the enclosing block; declaring a lambda parameter with the same name as an existing outer local variable is an illegal duplicate declaration.

---

### Exercise 4: Spot the Multi-Threaded Data Race in Captured Array Hack
```java
public class ConcurrentCaptureHack {
    public static void main(String[] args) throws InterruptedException {
        int[] counter = new int[]{0}; // Effectively final array reference
        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch latch = new CountDownLatch(1_000);

        for (int i = 0; i < 1_000; i++) {
            pool.submit(() -> {
                counter[0]++; // Mutating captured array element
                latch.countDown();
            });
        }

        latch.await();
        pool.shutdown();
        System.out.println("Final Counter: " + counter[0]);
    }
}
```

#### Solution
- **Observed Behavior**: The program prints a count **less than 1,000** (e.g. 962, 978).
- **Explanation**: While `counter` (the array reference) is effectively final and compiles without error, `counter[0]++` is a compound read-modify-write operation (`temp = counter[0]; temp = temp + 1; counter[0] = temp`). Without synchronization or volatile semantics on array elements, concurrent threads overwrite each other's increments.
- **Architectural Fix**: Replace `int[]` with `AtomicInteger` (`counter.incrementAndGet()`) or `LongAdder` for thread-safe lock-free accumulation.

---

### Exercise 5: Ambiguous Overload Compilation Error
```java
public class OverloadPuzzle {
    public static void execute(Callable<String> task) {
        System.out.println("Executing Callable");
    }

    public static void execute(Supplier<String> task) {
        System.out.println("Executing Supplier");
    }

    public static void main(String[] args) {
        execute(() -> "Hello Modern Java");
    }
}
```

#### Solution
- **Compile-Time Status**: Fails compilation with an ambiguous method call error.
- **Compiler Error**: `reference to execute is ambiguous, both method execute(java.util.concurrent.Callable<java.lang.String>) and method execute(java.util.function.Supplier<java.lang.String>) match`.
- **Explanation**: Both `Callable<String>` and `Supplier<String>` declare functional methods with zero arguments returning a `String` (`() -> String`). Because `() -> "Hello Modern Java"` does not throw checked exceptions, it satisfies both SAM signatures equally. The compiler cannot prefer one over the other.
- **Fix**: Disambiguate using an explicit cast: `execute((Supplier<String>) () -> "Hello Modern Java");` or give the overloaded methods distinct names.

---

## 13. Common Wrong Answers
- **Wrong**: *"Lambdas are just syntactic sugar for anonymous inner classes."*
  **Correction**: Lambdas use `invokedynamic` and `LambdaMetafactory`, creating no compile-time `.class` files, whereas anonymous inner classes always generate disk `.class` files and allocate every time.
- **Wrong**: *"Method references are faster than lambdas."*
  **Correction**: Both compile down to the same `invokedynamic` instruction and `LambdaMetafactory` call site. They have identical execution performance.

---

## 14. Revision Box
- A functional interface has exactly one abstract method (SAM).
- Lambdas compile to a synthetic method plus an `invokedynamic` instruction; no `.class` file is created at compile time.
- `LambdaMetafactory` creates a hidden class at runtime to link the call site.
- Non-capturing lambdas allocate once and are cached; capturing lambdas allocate a new object per evaluation.
- Local variables must be effectively final because the JVM copies their values to the heap.
- `this` inside a lambda points to the enclosing class, not the lambda.

### 10-Item Rapid Recall Checklist
1. **SAM Rule & Object Exemption**: A functional interface has exactly one abstract method; abstract methods overriding public methods of `java.lang.Object` (e.g. `equals`) are exempt and do not count.
2. **`invokedynamic` vs Anonymous Class**: Lambdas do not emit `.class` files on disk; `javac` emits an `invokedynamic` instruction pointing to `LambdaMetafactory.metafactory`.
3. **Synthetic Method Desugaring**: The lambda body is extracted into a private synthetic method (e.g. `private static void lambda$main$0()`) inside the host class.
4. **Non-Capturing Singleton**: Non-capturing lambdas allocate zero memory on repeated invocations because `LambdaMetafactory` caches and returns a reusable singleton instance.
5. **Capturing Allocation Cost**: Capturing local variables or `this` forces the JVM to allocate a new object on every evaluation to store the captured state.
6. **Stack-to-Heap Variable Copying**: Local variables must be effectively final because the JVM copies their primitive/reference values from the ephemeral stack frame into heap-allocated lambda fields.
7. **Lexical Scoping & No Shadowing**: In a lambda, `this` refers to the outer enclosing class instance; declaring a lambda parameter with the same name as an outer local variable is an illegal duplicate declaration.
8. **Four Method Reference Types**: Static (`Math::max`), Bound Instance (`obj::method`), Unbound Instance (`Class::method` where first arg is receiver), and Constructor (`Class::new`).
9. **Ambiguous Overloads**: Overloaded methods taking distinct functional interfaces with identical argument/return shapes (`Callable` vs `Supplier`) require an explicit cast to compile.
10. **Hidden Classes (JEP 371)**: Java 15+ spins dynamic lambda classes via `MethodHandles.Lookup.defineHiddenClass()`, providing standard JVM isolation, unfindability by external bytecode, and independent unloading.

---

## 15. Sources
- OpenJDK JSR-335: *Lambda Expressions for the Java Programming Language*
- JLS Chapter 15.27: *Lambda Expressions*
- Oracle JVM Specification: `invokedynamic` instruction mechanics
- JEP 371: *Hidden Classes*
