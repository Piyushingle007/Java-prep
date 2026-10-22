# 15. Method Semantics: Overloading, Overriding, and Hiding

## 1. Title and Metadata
- **Topic**: Method Overloading, Virtual Method Overriding, Static Method Hiding, and Bridge Methods
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 75–90 minutes
- **Java Versions Covered**: Java 8, 11, 17 (LTS), 21 (LTS), and 25

---

## 2. Why Interviewers Ask This

Method invocation is the fundamental unit of execution in Java. Yet many experienced developers confuse compile-time static binding with runtime dynamic dispatch.

Senior interviewers (8+ years experience) evaluate:
- **3-Phase Overload Resolution**: Do you understand why primitive widening takes precedence over autoboxing, and autoboxing takes precedence over varargs?
- **Ambiguity Pitfalls**: Can you predict compile-time ambiguous method call errors when `null` or multiple matching types are passed?
- **Static Method Hiding**: Why `@Override` causes a compiler error on static methods, and why static calls bind to reference types rather than heap objects.
- **Covariant Returns & Bridge Methods**: How the compiler enables covariant return types by generating synthetic bridge methods in bytecode to satisfy JVM vtable contracts.
- **Checked Exception Narrowing**: Why overriding methods cannot throw broader or new checked exceptions (Liskov Substitution Principle).

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md) (Bytecode dispatch: `invokestatic`, `invokevirtual`, `invokespecial`).
  - [10-primitives-wrappers-operators-and-control-flow.md](10-primitives-wrappers-operators-and-control-flow.md) (Numeric promotion and autoboxing rules).
  - [14-oop-pillars-and-class-relationships.md](14-oop-pillars-and-class-relationships.md) (Polymorphism and `vtable`).
- **Related Topics**:
  - [16-interfaces-and-abstract-classes.md](16-interfaces-and-abstract-classes.md) (Default method overrides and diamond conflicts).
  - [22-generics-fundamentals.md](22-generics-fundamentals.md) (Type erasure and bridge method mechanics).

---

## 4. Key Terms in Simple Words

- **Method Overloading**: Multiple methods in the same class sharing the same name but having different parameter signatures.
- **Method Overriding**: A subclass providing its own specific implementation of an inherited non-static superclass method.
- **Method Hiding**: A subclass declaring a static method with the exact same signature as a superclass static method.
- **Dynamic Dispatch**: Resolving which overridden method to execute at runtime based on the actual object on the heap.
- **Static Binding**: Resolving which method to execute at compile-time based on the declared reference type.
- **Covariant Return Type**: An overriding method returning a more specific subtype than the return type declared in the parent method.
- **Bridge Method**: A synthetic method generated automatically by the compiler to maintain binary compatibility when covariant returns or generic overrides are used.
- **Vtable (Virtual Method Table)**: An array of function pointers stored in a class's Metaspace metadata, enabling constant $O(1)$ time dynamic dispatch for virtual methods.
- **Itable (Interface Method Table)**: A lookup structure pairing interface definitions and method offsets to resolve method invocations across multiple interfaces.
- **Class Hierarchy Analysis (CHA)**: A HotSpot JIT compiler optimization that inspects all currently loaded classes in Metaspace to determine if a virtual call site has only one target, enabling speculative devirtualization.
- **Inline Caching**: A CPU-level JIT optimization that caches the target method address of recent call sites, categorizing them as Monomorphic, Bimorphic, or Megamorphic.
- **Deoptimization Guard (Uncommon Trap)**: A safety check embedded into JIT-compiled native code that safely reverts execution back to the interpreter if new class loading invalidates an inlining assumption.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Imagine dialing a business telephone system:
- **Method Overloading** is like an automated phone tree with different options based on what information you enter:
  - Dialing with a 10-digit number calls Customer Service (`call(long number)`).
  - Dialing with a 4-digit code calls an Internal Department (`call(int code)`).
  - The switchboard decides which route to take before dialing commences (**compile-time**).
- **Method Overriding** is like asking for the *Chief Executive Officer*:
  - The corporate directory says: "Call the CEO".
  - Whoever is physically sitting in the CEO chair today answers the phone, whether they are the founder, an interim CEO, or an AI assistant (**runtime dynamic dispatch**).
- **Static Method Hiding** is like calling the company's publicly listed headquarters phone number:
  - Even if you are standing inside a regional branch building, calling the fixed HQ number connects you straight to headquarters (**static reference binding**).

```
       METHOD OVERLOADING (Compile-Time)       METHOD OVERRIDING (Run-Time)
       Resolved by COMPILER                    Resolved by JVM (vtable)
       Based on Reference & Arguments          Based on Heap Object Instance

       Parent p = new Child();                 Parent p = new Child();
       p.calculate(10);                        p.render();
              |                                       |
              v                                       v
       Compiles to:                            Bytecode: invokevirtual
       p.calculate:(I)V (Parent signature)     Executes Child.render() at runtime
```

### The Plain-Language Idea
When you call a method in Java, two questions must be answered:
1. *Which method signature was called?* (Decided by the compiler at compile time using static types).
2. *Which class's version of that method runs?* (Decided at runtime based on the actual object in memory, unless the method is `static`, `private`, or `final`).

Overloading happens entirely at compile time. Overriding happens at runtime.

### The Precise Definition
Under JLS §8.4.8 and §8.4.9:
- **Overloading**: If two methods in a class have the same name but different signatures, they are overloaded. Return types, thrown exceptions, and access modifiers play zero role in distinguishing overloads.
- **Overriding**: An instance method $m_1$ declared in class $C$ overrides another method $m_2$ declared in class $A$ if $C$ is a subclass of $A$, $m_1$ has the same signature as $m_2$, and $m_1$ is accessible to $C$.
- **Hiding**: If a class declares a `static` method with the same signature as a superclass `static` method, it hides the superclass method. It does not override it.

### Under-the-Hood Internals

#### 1. The 3-Phase Overload Resolution Algorithm (JLS §15.12.2)
When resolving overloaded method calls, the Java compiler processes candidates through three strict sequential phases:
- **Phase 1: Subtyping Without Boxing/Unboxing or Varargs**
  The compiler checks for matches using primitive widening (e.g. `short` $\rightarrow$ `int` $\rightarrow$ `long` $\rightarrow$ `float` $\rightarrow$ `double`) or reference widening (`String` $\rightarrow$ `Object`). No boxing or varargs are permitted.
- **Phase 2: Subtyping With Boxing/Unboxing, No Varargs**
  If Phase 1 finds no match, the compiler retries allowing autoboxing/unboxing (e.g. `int` $\rightarrow$ `Integer`), followed by reference widening (`Integer` $\rightarrow$ `Number` $\rightarrow$ `Object`). Varargs are still forbidden.
- **Phase 3: Varargs Allowed**
  If Phase 2 fails, the compiler retries allowing variable arity (`Type...`).

**Crucial Rule**: Primitive widening ALWAYS beats autoboxing. If you pass an `int` and have overloads `foo(long)` and `foo(Integer)`, `foo(long)` is ALWAYS selected!

#### 2. The Ambiguous Overload Trap
If two methods in the same phase match with equal specificity, the compiler fails with an "ambiguous method call" error:
```java
void print(String s, Object o) {}
void print(Object o, String s) {}

// print("A", "B"); // COMPILE ERROR: Ambiguous method call!
```
Passing `null` can also cause ambiguity:
```java
void test(String s) {}
void test(Integer i) {}

// test(null); // COMPILE ERROR: Ambiguous! Both String and Integer accept null.
```

#### 3. Covariant Returns and Synthetic Bridge Methods
Since Java 5, an overriding method can return a subtype:
```java
interface Producer { Object get(); }
class StringProducer implements Producer {
    @Override public String get() { return "hello"; }
}
```
In the JVM specification, a method is identified by both its name AND its descriptor (which includes parameter types AND return type). 
In JVM bytecode, `get()Ljava/lang/String;` does NOT match `get()Ljava/lang/Object;`!
To solve this, `javac` automatically generates a **synthetic bridge method** in `StringProducer`:
```bytecode
// Synthetic Bridge Method generated by javac:
public java.lang.Object get();
  Code:
    aload_0
    invokevirtual #2 // Method get:()Ljava/lang/String;
    areturn
```
The bridge method overrides the parent's `get()Ljava/lang/Object;` and delegates directly to the developer's specialized `String` method!

#### 4. Checked Exception Narrowing Rules
An overriding method:
- Can throw **fewer** or **no** checked exceptions.
- Can throw **subtypes** of the declared checked exceptions.
- Can throw **any** unchecked exceptions (`RuntimeException` or `Error`).
- **CANNOT throw new or broader checked exceptions!**
*Reason*: If `Service.run()` declares `throws IOException`, a client calling it catches `IOException`. If a subclass could throw `SQLException`, the caller's `catch (IOException)` block would fail to handle it, breaking the type safety of the exception system.

#### 5. Dynamic Dispatch Internals: The Vtable Speed-Dial Architecture
When the JVM encounters `invokevirtual`, it does not crawl up the inheritance tree searching for methods. That would be far too slow for low-latency systems. Instead, HotSpot uses **Virtual Method Tables (vtables)** in Metaspace:

```mermaid
flowchart TD
    subgraph SuperMetadata["SuperClass Klass Metadata (Metaspace)"]
        v0["vtable[0]: Object.toString()"]
        v1["vtable[1]: Object.hashCode()"]
        v2["vtable[2]: SuperClass.execute() -> 0xAAAA"]
        v0 --> v1 --> v2
    end

    subgraph SubMetadata["SubClass Klass Metadata (Metaspace)"]
        s0["vtable[0]: Object.toString()"]
        s1["vtable[1]: Object.hashCode()"]
        s2["vtable[2]: SubClass.execute() -> 0xBBBB (Overridden!)"]
        s3["vtable[3]: SubClass.customTask() -> 0xCCCC (Appended)"]
        s0 --> s1 --> s2 --> s3
    end

    Caller["Caller: obj.execute()"] --> Index["Reads Fixed Slot vtable[2]"]
    Index -->|If obj is SubClass| s2
```

- When `SuperClass` loads, the JVM assigns `execute()` to **vtable Index 2**.
- When `SubClass` extends `SuperClass`, it inherits the exact same slot array. Overriding `execute()` simply overwrites the function pointer at **Index 2** with `SubClass`'s compiled native address `0xBBBB`.
- Any new method added by `SubClass` is appended at **Index 3**.
- Because `execute()` is guaranteed to reside at Index 2 for both classes, `invokevirtual` executes as a single, constant-time **$O(1)$ pointer dereference**: `vtable[2]()`.

#### 6. HotSpot Inline Caching & Class Hierarchy Analysis (CHA)
Even an $O(1)$ vtable indirection incurs CPU branch target misses on hot loops. HotSpot's C2 compiler eliminates vtable dispatch completely via **Inline Caching**:

```mermaid
flowchart TD
    Site["Virtual Call Site: service.process()"] --> Profile{"Profiling Feedback:<br/>How many receiver types observed?"}
    
    Profile -->|1 Class| Mono["Monomorphic Call Site<br/>Direct inlined code. Zero vtable lookup!<br/>Peak hardware throughput (0 ns overhead)"]
    Profile -->|2 Classes| Bi["Bimorphic Call Site<br/>Generates fast if-else type check.<br/>Both targets can be inlined."]
    Profile -->|3+ Classes| Mega["Megamorphic Call Site<br/>JIT gives up inlining.<br/>Falls back to full vtable/itable lookup.<br/>Slowest (CPU branch misses)"]
```

- **Class Hierarchy Analysis (CHA)**: If the JIT scans Metaspace and detects that only *one* class in the entire running JVM implements an interface or overrides a method, CHA devirtualizes the call site and inlines it directly.
- **Deoptimization Guards (Uncommon Traps)**: If a dynamic classloader subsequently loads a second subclass at runtime, the JVM triggers a deoptimization guard, safely un-inlining the native code and reverting to vtable dispatch without crashing.

#### 7. Why Fields and Static Methods Are Never Virtual
In Java, there is **no such thing as a virtual field table**. 
- Field access compiles directly to the `getfield` or `putfield` bytecode instruction, which hardcodes the exact field offset based on the **compile-time reference type**.
- Static method calls compile to `invokestatic`, binding directly to the class name specified in the bytecode constant pool.
- If a subclass declares a field or static method with the same name as its parent, it **hides** it, meaning the accessed member depends entirely on whether your reference is typed as `Parent` or `Child`.

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/method-semantics/MethodSemanticsDemo.java`

```java
package com.interview.mastery.methods;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.lang.reflect.Method;

public class MethodSemanticsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Overload Resolution: Widening vs Boxing vs Varargs ===");
        testOverloadPrecedence();

        System.out.println("\n=== 2. Static Method Hiding vs Virtual Overriding ===");
        testStaticHiding();

        System.out.println("\n=== 3. Covariant Returns & Synthetic Bridge Methods ===");
        testCovariantReturns();

        System.out.println("\n=== 4. Checked Exception Narrowing in Overriding ===");
        testExceptionNarrowing();
    }

    private static void testOverloadPrecedence() {
        short s = 5;
        int i = 10;

        System.out.print("probe(short s=5) -> ");
        probe(s);

        System.out.print("probe(int i=10) -> ");
        probe(i);

        System.out.print("probe(1, 2, 3) -> ");
        probe(1, 2, 3);
    }

    static void probe(int x) { System.out.println("Invoked probe(int): Primitive Widening"); }
    static void probe(long x) { System.out.println("Invoked probe(long): Primitive Widening"); }
    static void probe(Integer x) { System.out.println("Invoked probe(Integer): Autoboxing"); }
    static void probe(int... x) { System.out.println("Invoked probe(int...): Varargs fallback"); }

    private static void testStaticHiding() {
        BaseParent parentRef = new SubChild();

        System.out.print("parentRef.virtualMethod() -> ");
        parentRef.virtualMethod();

        System.out.print("parentRef.staticMethod() -> ");
        parentRef.staticMethod();
    }

    private static void testCovariantReturns() {
        Producer producer = new StringProducer();
        CharSequence result = producer.produce();
        System.out.println("producer.produce() returned: " + result + " (" + result.getClass().getSimpleName() + ")");

        System.out.println("Methods declared in StringProducer class:");
        for (Method m : StringProducer.class.getDeclaredMethods()) {
            System.out.println(" - " + m.getName() + "() returning " + m.getReturnType().getSimpleName() 
                    + " [isBridge: " + m.isBridge() + ", isSynthetic: " + m.isSynthetic() + "]");
        }
    }

    private static void testExceptionNarrowing() {
        Service service = new FileService();
        try {
            service.execute();
            System.out.println("FileService executed cleanly.");
        } catch (IOException e) {
            System.out.println("Caught IOException: " + e);
        }
    }
}

class BaseParent {
    public void virtualMethod() {
        System.out.println("BaseParent.virtualMethod (Dynamic Dispatch)");
    }

    public static void staticMethod() {
        System.out.println("BaseParent.staticMethod (Compile-Time Binding)");
    }
}

class SubChild extends BaseParent {
    @Override
    public void virtualMethod() {
        System.out.println("SubChild.virtualMethod (Overridden)");
    }

    public static void staticMethod() {
        System.out.println("SubChild.staticMethod (Hidden)");
    }
}

interface Producer {
    CharSequence produce();
}

class StringProducer implements Producer {
    @Override
    public String produce() {
        return "Specialized String Payload";
    }
}

class Service {
    public void execute() throws IOException {
        System.out.println("Service.execute() throws IOException");
    }
}

class FileService extends Service {
    @Override
    public void execute() throws FileNotFoundException {
        System.out.println("FileService.execute() throws FileNotFoundException (subtype of IOException)");
    }
}
```

### Verified Real Output:
```text
=== 1. Overload Resolution: Widening vs Boxing vs Varargs ===
probe(short s=5) -> Invoked probe(int): Primitive Widening
probe(int i=10) -> Invoked probe(int): Primitive Widening
probe(1, 2, 3) -> Invoked probe(int...): Varargs fallback

=== 2. Static Method Hiding vs Virtual Overriding ===
parentRef.virtualMethod() -> SubChild.virtualMethod (Overridden)
parentRef.staticMethod() -> BaseParent.staticMethod (Compile-Time Binding)

=== 3. Covariant Returns & Synthetic Bridge Methods ===
producer.produce() returned: Specialized String Payload (String)
Methods declared in StringProducer class:
 - produce() returning String [isBridge: false, isSynthetic: false]
 - produce() returning CharSequence [isBridge: true, isSynthetic: true]

=== 4. Checked Exception Narrowing in Overriding ===
FileService.execute() throws FileNotFoundException (subtype of IOException)
FileService executed cleanly.
```

---

## 7. Gotchas and Traps

1. **Attempting `@Override` on Static Methods**:
   Adding `@Override` to a static method fails to compile with `method does not override or implement a method from a supertype`. Static methods are hidden, never overridden.
2. **Accessing Static Methods via Object References**:
   Writing `instance.staticMethod()` compiles, but is an anti-pattern. The compiler replaces `instance` with the declared type of the reference at compile-time (`Parent.staticMethod()`), ignoring the runtime heap object completely.
3. **Overloading with `List<String>` vs `List<Integer>`**:
   ```java
   void process(List<String> list) {}
   void process(List<Integer> list) {} // COMPILE ERROR!
   ```
   Due to type erasure, both methods have the same raw erasure signature `process(List)`. The compiler forbids this overload.
4. **Widening and Then Autoboxing Does NOT Exist**:
   An `int` cannot widen to `long` and then box to `Long` in a single step (`int` cannot be passed to a method expecting `Long`). Widening and boxing can only happen in separate steps or in reverse order (boxing then reference widening: `int` $\rightarrow$ `Integer` $\rightarrow$ `Object`).

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 5** | Covariant Return Types | Subclasses can return more specific types without breaking parent contracts. |
| **Java 8** | Default Methods in Interfaces | Introduced virtual method dispatch to interfaces, creating diamond inheritance scenarios. |
| **Java 9** | Private Interface Methods | Allowed helper methods inside interfaces without exposing them to implementing classes. |
| **Java 21 (LTS)** | Virtual Threads & Method Execution | `invokevirtual` dispatch remains identical, but stack frames are mounted/unmounted dynamically on carrier threads. |

---

## 9. Production Reality

- **Unintentional Overload Call in Production**: Passing an `Integer` to an overloaded method expecting `Object` vs `int` can silently switch behavior after refactoring. For example, `collection.remove(int index)` removes by index, while `collection.remove(Object o)` removes by value. Passing a boxed `Integer` where primitive `int` was intended has caused critical data loss bugs in production databases.
- **Breaking API Changes via Exception Widening**: Adding a new checked exception to a public interface method breaks binary backward compatibility for all downstream enterprise clients. Always use unchecked exceptions (`RuntimeException`) or wrap checked exceptions.

---

## 10. Trade-Offs and Decision Guide

| Scenario | Recommended Approach | Do NOT Use | Reason |
|---|---|---|---|
| **Polymorphic Behavior** | Instance methods with `@Override` | Static methods with hiding | Dynamic dispatch provides runtime polymorphism; static methods bind at compile time. |
| **Specialized Return Type** | Covariant return types | Generic casts at caller sites | Provides compile-time type safety to consumers of the derived class. |
| **Parameter Disambiguation** | Explicit naming (`removeByIndex` vs `removeByElement`) | Overloading with `int` vs `Object` | Prevents subtle autoboxing/widening resolution mistakes by callers. |
| **Interface Helpers** | `private` interface methods (Java 9+) | `default` package-private methods | Keeps helper implementation details internal and encapsulated. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What is the difference between method overloading and method overriding?
- **60-Second Answer**: Method overloading occurs within the same class when methods share the same name but have different parameter lists; it is resolved at compile time (static binding). Method overriding occurs when a subclass redefines an instance method inherited from a superclass with the exact same signature; it is resolved at runtime (dynamic binding) based on the actual object on the heap.
- **Follow-up**: Can you overload a method by changing only the return type?
  - *Answer*: No. The compiler differentiates overloaded methods strictly by method name and parameter types. Return types and thrown exceptions are ignored.

#### Q2: Can you override a private or static method?
- **60-Second Answer**: No. Private methods are not visible to subclasses, so a subclass declaring a method with the same name is simply creating an independent method. Static methods belong to the class, not an instance; declaring a matching static method in a subclass hides the superclass method at compile time rather than overriding it at runtime.
- **Follow-up**: What happens if you put `@Override` on a static method in a subclass?
  - *Answer*: The code will fail to compile with an error stating that the method does not override a superclass method.

#### Q3: What is the `@Override` annotation and why is it important?
- **60-Second Answer**: `@Override` is a compile-time check that instructs the compiler to verify that the annotated method actually overrides or implements a method in a superclass or interface. If the method signature changes in the parent, or if the developer makes a typo in the method name, the compiler raises an immediate error rather than silently treating it as an overload.
- **Follow-up**: Is `@Override` mandatory for method overriding to work?
  - *Answer*: No. Overriding works without the annotation, but omitting it is an anti-pattern because it leaves code vulnerable to silent breakage during refactoring.

#### Q4: What are the access modifier rules when overriding a method?
- **60-Second Answer**: An overriding method cannot reduce the visibility of the superclass method; it can only maintain or expand it. For example, a `protected` method in a parent class can be overridden as `protected` or `public`, but cannot be made package-private or `private`.
- **Follow-up**: Why does Java forbid reducing visibility in subclasses?
  - *Answer*: It violates the Liskov Substitution Principle. A client holding a superclass reference expects to call a `public` or `protected` method; hiding it in a subclass would cause runtime access violations.

#### Q5: Can an overriding method throw different exceptions than the parent method?
- **60-Second Answer**: Yes, but with strict rules: for checked exceptions, the overriding method can only throw the same checked exceptions, their subclasses, or fewer/no checked exceptions. It cannot throw new or broader checked exceptions. For unchecked exceptions (`RuntimeException`), it can throw anything without restriction.
- **Follow-up**: Why can an overriding method throw fewer checked exceptions?
  - *Answer*: Because a client calling the method through the superclass reference is already prepared to catch the broader checked exception.

---

### Intermediate Tier (Questions 6–10)
#### Q6: Explain the 3 phases of overload resolution in the Java compiler.
- **60-Second Answer**: When resolving overloaded methods, the compiler executes three sequential passes:
  1. **Phase 1**: Matches methods using primitive widening and reference subtyping without autoboxing or varargs.
  2. **Phase 2**: Matches methods allowing autoboxing/unboxing and reference widening, but still forbidding varargs.
  3. **Phase 3**: Matches methods allowing varargs (`...`).
  The compiler terminates at the earliest phase that yields valid candidates.
- **Follow-up**: If a class has `m(long)` and `m(Integer)`, which one is called for `m(5)`?
  - *Answer*: `m(long)` is called because primitive widening occurs in Phase 1, whereas autoboxing (`int` to `Integer`) only occurs in Phase 2.

#### Q7: What are covariant return types and when were they introduced?
- **60-Second Answer**: Introduced in Java 5, covariant return types allow an overriding subclass method to declare a return type that is a subtype of the return type declared in the parent method. For example, if `Parent.create()` returns `Object`, `Child.create()` can return `String`. This eliminates the need for callers holding a `Child` reference to manually cast the return value.
- **Follow-up**: Can covariant return types be used with primitive types?
  - *Answer*: No. Primitive types do not have a subtyping relationship; an overriding method returning `int` cannot override a method returning `long`.

#### Q8: What is a synthetic bridge method?
- **60-Second Answer**: A bridge method is a synthetic method generated automatically by `javac` in bytecode to preserve polymorphic method dispatch when covariant return types or generic type erasure are involved. Because the JVM requires exact matching of parameter and return types in bytecode descriptors, the compiler generates a bridge method with the superclass's original descriptor that forwards calls to the specialized method.
- **Follow-up**: Can you see bridge methods in Java code?
  - *Answer*: They are invisible in source code, but can be inspected via reflection using `Method.isBridge()`.

#### Q9: What is method hiding and how does it behave differently from overriding?
- **60-Second Answer**: Method hiding occurs when a subclass defines a `static` method with the same signature as a superclass `static` method. Unlike overriding, hiding uses static binding: the method executed is determined entirely at compile time based on the declared type of the reference, not the runtime object on the heap.
- **Follow-up**: If `Base b = new Derived(); b.staticMethod();` is called, whose method runs?
  - *Answer*: `Base.staticMethod()` runs, because static calls resolve to the reference type `Base`.

#### Q10: Why does `void print(Object o)` and `void print(String s)` cause ambiguity or selection issues with `null`?
- **60-Second Answer**: Both `Object` and `String` are reference types that accept `null`. When `print(null)` is called, the compiler applies the "most specific method" rule. Because `String` is a subtype of `Object`, `String` is strictly more specific, so `print(String)` is chosen without error. However, if the overloads were `print(String)` and `print(Integer)`, neither is a subtype of the other, resulting in an ambiguous method call compilation error.
- **Follow-up**: How can a caller resolve the ambiguity when passing `null`?
  - *Answer*: Pass an explicit cast, such as `print((String) null)`.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: Walk through what happens at the bytecode level during `invokevirtual` vs `invokestatic`.
- **60-Second Answer**: `invokestatic` specifies the exact class and method signature in the constant pool. The JVM jumps directly to the pre-resolved method offset without inspecting any object header or pointer. `invokevirtual` expects an object reference on top of the operand stack. It reads the object's `Klass` pointer, looks up the method index in the class's `vtable`, and dispatches dynamically to the target address.
- **Follow-up**: What bytecode instruction is used to invoke private methods and constructors?
  - *Answer*: `invokespecial` (which does not use virtual method table dispatch).

#### Q12: How can method overloading lead to serious bugs when refactoring APIs with Collections?
- **60-Second Answer**: The classic example is `List.remove(int index)` versus `List.remove(Object o)`. If a `List<Integer>` contains `[10, 20, 30]`, calling `list.remove(1)` removes index 1 (the number 20). Calling `list.remove(Integer.valueOf(1))` attempts to remove the object 1. If an API is refactored from primitive `int` to boxed `Integer`, code that previously removed elements by index silently switches to removing by object value, leading to data corruption without compilation warnings.
- **Follow-up**: How should APIs be designed to prevent this trap?
  - *Answer*: Use distinct, unambiguous method names (e.g. `removeAt(int index)` and `removeElement(E element)`).

#### Q13: Can a subclass method override a package-private method declared in a superclass in a different package?
- **60-Second Answer**: No. A method declared with package-private (default) access is only visible to classes within the exact same package. A subclass in a different package cannot inherit or see that method. If the subclass declares a method with the exact same name and signature, it is an entirely new, unrelated method. Adding `@Override` will produce a compilation error.
- **Follow-up**: What if the subclass is later moved into the same package as the superclass?
  - *Answer*: It suddenly becomes an override, which can alter runtime dispatch and introduce subtle behavioral bugs.

#### Q14: How does the JIT compiler optimize virtual method dispatch for monomorphic call sites?
- **60-Second Answer**: When the JIT compiler profiles a virtual method call site and observes that 100% of invocations use the exact same concrete class (**monomorphic**), it eliminates the `vtable` lookup entirely. It devirtualizes the call into a direct branch or inlines the method body directly into the caller. It adds an "uncommon trap" guard check; if a different subclass is ever loaded later, the JIT deoptimizes and falls back to interpreter mode.
- **Follow-up**: What happens if the call site observes two different subclasses?
  - *Answer*: It becomes bimorphic; the JIT generates a conditional branch (`if-else`) checking object types.

#### Q15: Explain how generic method signatures are affected by type erasure during overriding.
- **60-Second Answer**: Generic type parameters are erased to their bounds (or `Object`) during compilation. If a superclass defines `public void set(T val)` where `T extends Number`, its erased signature in bytecode is `set(Ljava/lang/Number;)V`. If a subclass extends `Super<Integer>`, its overridden method in source code is `public void set(Integer val)`. To bridge the gap, the compiler generates a synthetic bridge method `public void set(Number val)` in the subclass that casts the argument to `Integer` and delegates to the specialized method.
- **Follow-up**: What happens if an incompatible object is passed to that bridge method via raw types?
  - *Answer*: The bridge method's checkcast instruction throws a `ClassCastException` inside the subclass.

#### Q16: An enterprise reflection framework inspects service beans and fails with `IllegalArgumentException: argument type mismatch` or executes duplicate methods when upgrading to Java 17 with covariant returns. What is the root cause and how do you resolve it?
- **60-Second Answer**: When a class overrides a method with a covariant return type or generic specialization, `javac` generates a synthetic bridge method in bytecode. As a result, calling `Class.getDeclaredMethods()` returns **two distinct methods** with the same name: the developer's specialized method and the compiler's synthetic bridge method. Frameworks that scan methods without inspecting metadata will find both, causing duplicate event registrations or argument binding failures.
- **Follow-up**: How do you fix reflection code to be immune to bridge methods?
  - *Answer*: Filter all reflective lookups using `!method.isBridge() && !method.isSynthetic()`.

#### Q17: How does Class Hierarchy Analysis (CHA) interact with dynamic class loading (e.g. plugins or Byte-Buddy agents), and what is a deoptimization guard?
- **60-Second Answer**: Under Class Hierarchy Analysis (CHA), HotSpot inspects all currently loaded classes in Metaspace. If an interface currently has only one loaded implementation across the entire JVM, C2 devirtualizes the call site and inlines the method directly into compiled machine code. However, the JIT embeds a **deoptimization guard (uncommon trap)**. If an OSGi module, plugin, or Byte-Buddy agent dynamically loads a second implementation into the JVM later, the JVM invalidates the compiled code at a safepoint, discarding the inlined machine code and falling back safely to interpreted vtable dispatch.
- **Follow-up**: What performance impact does massive dynamic class loading have on warmed-up services?
  - *Answer*: Loading classes dynamically triggers safepoint deoptimizations (JIT de-opt storms), temporarily degrading CPU throughput while methods fall back to Tier 1 interpreted execution before re-compiling.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
class Test {
    public static void main(String[] args) {
        calc(10, 20);
    }
    static void calc(int a, long b) { System.out.println("int, long"); }
    static void calc(long a, int b) { System.out.println("long, int"); }
}
```
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error!
**Explanation:** Both `10` and `20` are integer literals (`int`). Both methods require widening exactly one argument to `long`. Neither method is strictly more specific than the other, so the compiler rejects the call with an "ambiguous method call" error.
</details>

---

### Exercise 2:
```java
class Parent {
    public static void display() {
        System.out.println("Parent Static");
    }
}
class Child extends Parent {
    public static void display() {
        System.out.println("Child Static");
    }
}
public class Runner {
    public static void main(String[] args) {
        Parent p = new Child();
        p.display();
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
Parent Static
```
**Explanation:** Static methods are hidden, not overridden. Calling a static method on an object reference evaluates to the compile-time type of the reference (`Parent`), not the runtime instance (`Child`).
</details>

---

### Exercise 3:
```java
class A {
    void process(Object obj) {
        System.out.println("A Object");
    }
}
class B extends A {
    void process(String str) {
        System.out.println("B String");
    }
}
public class App {
    public static void main(String[] args) {
        A a = new B();
        a.process("Hello");
    }
}
```
<details>
<summary>Solution</summary>

**Output:**
```text
A Object
```
**Explanation:** `B.process(String)` does NOT override `A.process(Object)`; it is an overload! When calling `a.process("Hello")`, the compiler checks reference type `A`, which only possesses `process(Object)`. At runtime, `B` has not overridden `process(Object)`, so `A.process(Object)` executes.
</details>

---

### Exercise 4:
```java
public class OverloadResolutionPriorityPuzzle {
    public static void evaluate(long n) { System.out.println("widened to long"); }
    public static void evaluate(Integer n) { System.out.println("boxed to Integer"); }
    public static void evaluate(int... n) { System.out.println("varargs int"); }

    public static void main(String[] args) {
        int target = 42;
        evaluate(target);
    }
}
```
What is printed when `main` runs?
<details>
<summary>Solution</summary>

**Output:**
```text
widened to long
```
**Explanation:** 
JLS §15.12.2 mandates a strict 3-phase overload resolution process:
1. **Phase 1**: Subtyping and primitive widening without autoboxing or varargs. `int` widens to `long`.
2. The compiler finds a valid candidate (`evaluate(long)`) in Phase 1 and **terminates immediately**.
3. Phase 2 (autoboxing to `Integer`) and Phase 3 (varargs `int...`) are never even evaluated. Primitive widening always wins over boxing!
</details>

---

### Exercise 5:
```java
public class CovariantFieldShadowingPuzzle {
    public static class Component {
        public String label = "GENERIC_COMPONENT";
        public Component self() { return this; }
    }

    public static class Button extends Component {
        public String label = "CLICK_BUTTON"; // Field hiding!
        @Override
        public Button self() { return this; }
    }

    public static void main(String[] args) {
        Component c = new Button();
        System.out.println(c.self().label);
        System.out.println(((Button) c).self().label);
    }
}
```
What is printed when `main` runs?
<details>
<summary>Solution</summary>

**Output:**
```text
GENERIC_COMPONENT
CLICK_BUTTON
```
**Explanation:** 
1. `c.self()` executes dynamically and returns the runtime `Button` instance. However, the static return type declared in `Component.self()` is `Component`. Field access is bound statically at compile time based on the declared type. Therefore, `.label` resolves to `Component.label` (`"GENERIC_COMPONENT"`).
2. In `((Button) c).self().label`, the reference is cast to `Button`. The compiler observes `Button.self()`, which covariantly returns `Button`. The compile-time type is `Button`, so `.label` resolves to `Button.label` (`"CLICK_BUTTON"`). Fields are never virtual!
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"Static methods can be overridden as long as the method signature matches."*
  - **Correction**: Completely wrong. Static methods belong to the class, not the instance. They are resolved at compile time using static binding (method hiding). Runtime virtual dispatch (`vtable`) is never involved.
- **Candidate Claim**: *"Primitive widening and autoboxing have the same priority in method overloading."*
  - **Correction**: False. The JLS defines 3 strict phases. Primitive widening happens in Phase 1; autoboxing happens in Phase 2. Widening always wins.
- **Candidate Claim**: *"An overriding method can return any type as long as it has the same method name."*
  - **Correction**: No. The return type must be identical or a covariant subtype of the superclass method's return type.

---

## 14. Revision Box

1. Overloading is compile-time static binding; overriding is runtime dynamic dispatch (`invokevirtual`).
2. Overload resolution: Phase 1 (Widening) $\rightarrow$ Phase 2 (Autoboxing) $\rightarrow$ Phase 3 (Varargs). Widening always beats boxing.
3. Static methods cannot be overridden; they are hidden and bound to reference types at compile time.
4. Overriding methods can use covariant returns (subtypes of the parent return type).
5. The compiler generates synthetic bridge methods in bytecode to support covariant returns and generic type erasure.
6. Overriding methods cannot reduce visibility and cannot throw new or broader checked exceptions.
7. Always use `@Override` to catch accidental overloading and signature mismatch bugs at compile time.
8. Ambiguous method errors occur when multiple overloads in the same phase match with equal specificity.

### 10-Item Rapid Recall Checklist
1. [ ] Overloading is static binding (compile-time); Overriding is dynamic dispatch (`invokevirtual` via vtable).
2. [ ] 3-phase overload resolution: Phase 1 (Widening) $\to$ Phase 2 (Boxing) $\to$ Phase 3 (Varargs). Widening always beats autoboxing.
3. [ ] Overriding methods allow covariant returns (subtypes of the parent return type).
4. [ ] The compiler generates synthetic bridge methods in bytecode to satisfy JVM vtable descriptor contracts for covariant returns.
5. [ ] Reflection `Class.getDeclaredMethods()` returns synthetic bridge methods; always filter using `!m.isBridge()`.
6. [ ] Static methods and fields are NEVER polymorphic; they are hidden and bound to reference types at compile time.
7. [ ] Vtable provides $O(1)$ constant-time virtual dispatch using fixed slot offsets shared across hierarchies in Metaspace.
8. [ ] Itables resolve interface dispatch; HotSpot optimizes hot calls using inline caching (monomorphic, bimorphic, megamorphic).
9. [ ] Class Hierarchy Analysis (CHA) devirtualizes single-implementation interface calls; uncommon traps deoptimize safely if new classes load.
10. [ ] Overriding methods cannot reduce visibility or throw new/broader checked exceptions (Liskov Substitution Principle).

---

## 15. Sources
- **JLS Chapter 8 (§8.4.8, §8.4.9)**: Method Overriding, Hiding, and Overloading.
- **JLS Chapter 15 (§15.12)**: Method Invocation Expressions (3-phase resolution algorithm).
- **Joshua Bloch**: *Effective Java (3rd Edition)*, Item 52 ("Use overloading judiciously") and Item 40 ("Consistently use the Override annotation").
