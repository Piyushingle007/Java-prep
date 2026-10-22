# 20. Access Control, Packages, and JPMS

## 1. Title and Metadata
- **Topic**: Java Access Modifiers, Package Scoping, and the Java Platform Module System (JPMS)
- **Module**: Module 02 — Language Fundamentals
- **Difficulty**: Core to Advanced
- **Estimated Study Time**: 75–90 minutes
- **Java Versions Covered**: Java 8, 9 (Project Jigsaw / JPMS JEP 261), 11, 17 (Strong Encapsulation JEP 403), 21 (LTS), and 25

---

## 2. Why Interviewers Ask This

Before Java 9, access control was limited to four keywords (`public`, `protected`, package-private, `private`). Any class on the classpath marked `public` was exposed to every other JAR in the JVM.

Senior interviewers (8+ years experience) evaluate:
- **Protected Access Subtleties**: Can you explain why a subclass in another package can only access protected members through instances of *itself or its own subclasses*, not through a direct superclass reference?
- **Classpath Hell**: How duplicate classes, shadow JARs, and missing transitive dependencies plagued enterprise applications.
- **JPMS Strong Encapsulation**: Why `setAccessible(true)` now fails with `InaccessibleObjectException` in Java 17+, and how the module system enforces boundaries at the JVM level.
- **Module Directives**: The precise difference between `requires`, `requires transitive`, `exports`, and `opens`.
- **Migration Escape Hatches**: When and why production flags like `--add-opens` and `--add-exports` are needed during legacy migrations.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-architecture-and-runtime.md](../01-jvm-internals/01-jvm-architecture-and-runtime.md) (JVM classloaders and runtime data areas).
  - [02-classloading-and-linking.md](../01-jvm-internals/02-classloading-and-linking.md) (Delegation and classloader boundaries).
  - [14-oop-pillars-and-class-relationships.md](14-oop-pillars-and-class-relationships.md) (Encapsulation invariants).
- **Related Topics**:
  - [27-reflection-proxies-and-method-handles.md](27-reflection-proxies-and-method-handles.md) (Deep reflection and MethodHandles).
  - [59-classpath-jar-and-modular-runtime.md](../06-io-security-platform/59-classpath-jar-and-modular-runtime.md) (`jlink` and creating minimal runtimes).

---

## 4. Key Terms in Simple Words

- **Access Modifier**: A keyword determining which classes can see and invoke a class, method, or field.
- **Package-Private**: The default access level in Java when no modifier is written; accessible only by classes in the same package.
- **Classpath**: The flat, legacy list of directories and JAR files searched by the JVM to load classes.
- **JPMS (Java Platform Module System)**: The modular system introduced in Java 9 (Project Jigsaw) that groups packages into named modules with explicit dependency rules.
- **module-info.java**: The module descriptor file located at the root of a modular source tree declaring dependencies and exported packages.
- **InaccessibleObjectException**: A runtime exception thrown when reflection attempts to access non-public members of a package that is not `open`ed.
- **Split Package**: A dangerous conflict where two different JARs or modules define classes in the exact same package name.
- **Automatic Module**: A traditional, non-modular JAR placed onto `--module-path`; the JVM assigns it a synthetic module name, exports all its packages, and grants it readability to all other modules.
- **Unnamed Module**: The catch-all module enclosing all classes and JARs placed on the legacy `--class-path`; reads all loaded modules and exports all its packages, preserving backwards compatibility.
- **`ModuleLayer` & Boot Layer**: The runtime in-memory graph of module definitions, classloaders, and package-to-module mappings managed in Metaspace.
- **Implied Readability (`requires transitive`)**: A directive stating that any downstream consumer depending on this module automatically reads the transitive dependency as well.
- **SPI Directives (`uses` & `provides ... with`)**: Module-level service contracts allowing decoupled discovery via `java.util.ServiceLoader` without leaking concrete implementation classes to consumers.

---

## 5. Concept Explanation, Layered

### A Real-Life Analogy
Imagine corporate office security:
- **Private**: Kept inside your personal desk drawer. Only you can open it.
- **Package-Private**: Shared in your immediate project room. Only colleagues working in that room can read the whiteboard.
- **Protected**: Shared with family members. Your children (subclasses) can inherit it, even if they move to a different city.
- **Public (Pre-Java 9)**: Displayed on a massive billboard outside the office building. Any stranger walking past can see and touch it.
- **JPMS (Java 9+)**: A gated office park with armed perimeter security:
  - Even if a document inside Building A is labeled "Public", an external visitor cannot see it unless Building A explicitly registers that wing at the visitor gate (`exports`).
  - Nobody is allowed to point a telephoto spy camera through the window to read private papers (`opens`), or the security guard arrests them (`InaccessibleObjectException`).

```
       PRE-JAVA 9: FLAT CLASSPATH             JAVA 9+: JPMS MODULES
       (Total Exposure, No Isolation)          (Explicit Contracts & Strong Encapsulation)

       +---------------------------+          +---------------------------+
       | Flat Classpath            |          | Module: com.app.order     |
       |  - Public API             |          |  exports com.app.order.api| (Only API visible)
       |  - Internal Helpers       |          |  requires com.app.db      | (Explicit dependency)
       |  - Dangerous Unsafe calls |          |  opens com.app.dto to json| (Reflective access)
       |  (All Public is Exposed!) |          +---------------------------+
       +---------------------------+                       | (Blocked!)
                                              +------------v--------------+
                                              | Internal packages HIDDEN  |
                                              +---------------------------+
```

### The Plain-Language Idea
For 20 years, Java suffered from "Classpath Hell". If an application included two different versions of a library on the classpath, the JVM loaded whichever class file it encountered first, leading to unpredictable runtime `NoSuchMethodError` bugs. Furthermore, any library developer had to mark internal helper classes `public` just to share them between packages, inadvertently exposing them to the entire world.

JPMS (Java 9) introduced **Modules** to solve this. A module declares:
1. What it needs (`requires`).
2. What public packages it deliberately exposes (`exports`).
3. What packages it allows frameworks to inspect via reflection (`opens`).
Everything else is completely invisible and unreachable, even with reflection.

### The Precise Definition
Under JLS §6.6 and §7.7:
- The four access levels are: `public` (accessible everywhere), `protected` (accessible within package and by subclasses), package-private (accessible within package), and `private` (accessible within top-level class).
- Under JPMS, a type is accessible across module boundaries if and only if: (1) its module is readable by the consumer module, (2) its package is exported by its module, and (3) the type itself is declared `public`.

### Under-the-Hood Internals

#### 1. The Subtlety of `protected` Access Across Packages
A common interview trap involves how subclasses in another package access `protected` members:
```java
// In package a:
package a;
public class Parent {
    protected int x = 10;
}

// In package b:
package b;
import a.Parent;
public class Child extends Parent {
    public void test() {
        System.out.println(this.x); // OK! Accessing through own inheritance
        Child c = new Child();
        System.out.println(c.x);    // OK! Accessing through Child reference
        
        Parent p = new Parent();
        // System.out.println(p.x); // COMPILE ERROR! Cannot access protected via Parent!
    }
}
```
**Why?** JLS §6.6.2 dictates that a subclass in another package can only access a protected member of a superclass through an expression whose type is the subclass itself (or one of its own subclasses). It prevents `Child` from meddling with other unrelated instances of `Parent` or sibling subclasses.

#### 2. Module Descriptors: `module-info.java`
A module descriptor declares boundaries:
```java
module com.ecommerce.order {
    // 1. Explicit Dependencies
    requires com.ecommerce.payment;
    
    // 2. Transitive Dependency: Anyone who requires order also gets user automatically!
    requires transitive com.ecommerce.user;

    // 3. Exported Packages: Public classes here are accessible to outside modules
    exports com.ecommerce.order.api;
    
    // 4. Qualified Export: Only accessible to inventory module
    exports com.ecommerce.order.internal to com.ecommerce.inventory;

    // 5. Open for Deep Reflection (Spring, Jackson, Hibernate)
    opens com.ecommerce.order.dto to com.fasterxml.jackson.databind;

    // 6. Service Provider Interface (SPI)
    uses com.ecommerce.spi.PaymentGateway;
    provides com.ecommerce.spi.PaymentGateway with com.ecommerce.order.StripeGateway;
}
```

#### 3. Strong Encapsulation (Java 17 JEP 403)
In Java 8, libraries like Spring and Hibernate routinely accessed private JDK internals via:
```java
Field f = String.class.getDeclaredField("value");
f.setAccessible(true); // Worked in Java 8!
```
In Java 9–16, this issued illegal reflective access warnings. In **Java 17 (LTS)**, JEP 403 permanently strongly encapsulated all JDK internal elements. Executing `setAccessible(true)` on non-public members of non-exported packages throws `InaccessibleObjectException`.

#### 4. The Three Module Categories

```
┌────────────────────────────────────────────────────────────────────────┐
│                        JPMS Module Classification                      │
├──────────────────────┬─────────────────────────┬───────────────────────┤
│ Module Type          │ Location                │ Characteristics       │
├──────────────────────┼─────────────────────────┼───────────────────────┤
│ **Named Module**     │ On `--module-path`      │ Has `module-info.java`. Explicit exports &   │
│                      │                         │ requirements; enforces strong encapsulation.  │
├──────────────────────┼─────────────────────────┼───────────────────────┤
│ **Automatic Module** │ Legacy JAR placed on    │ Name derived from JAR/manifest. Exports all   │
│                      │ `--module-path`         │ packages; reads all modules. Bridges migration│
├──────────────────────┼─────────────────────────┼───────────────────────┤
│ **Unnamed Module**   │ Legacy JARs / classes   │ All classes on `--class-path`. Reads all;     │
│                      │ on `--class-path`       │ exported to all. Zero encapsulation.          │
└──────────────────────┴─────────────────────────┴───────────────────────┘
```

#### 5. Module Readability & Reflection Architecture
```mermaid
flowchart TD
    subgraph AppModule["Consumer Module: com.company.app"]
        Req["requires com.company.billing;"]
    end

    subgraph BillingModule["Provider Module: com.company.billing"]
        Exp["exports com.company.billing.api;"]
        Opn["opens com.company.billing.model to com.fasterxml.jackson.databind;"]
        Int["package com.company.billing.internal (HIDDEN)"]
    end

    subgraph Framework["Reflection Consumer: Jackson / Hibernate"]
        Refl["Jackson ObjectReader"]
    end

    subgraph JavaBase["JDK Root Module: java.base"]
        Core["java.lang, java.util (Always readable)"]
    end

    AppModule -->|1. Direct compile & runtime API access| Exp
    AppModule -.->|2. BLOCKED: Not exported!| Int
    Refl -->|3. ALLOWED: Deep reflection via opens| Opn
    Refl -.->|4. BLOCKED: Throws InaccessibleObjectException| Int
    BillingModule --> JavaBase
    AppModule --> JavaBase
```

#### 6. The Split-Package Fatal Collision Under JPMS
In legacy Java, if two JARs both declared `package com.corp.util`, the JVM merged them on the classpath, leading to non-deterministic runtime classloading depending on which JAR appeared first.
Under JPMS, **split packages are strictly forbidden**. If two modules on the module path define the same package name, the boot layer instantiation fails immediately at JVM launch:

```mermaid
graph TD
    M1["Module A: billing.core<br/>package com.corp.util"] --> RES["JPMS Module Layer Boot Resolver"]
    M2["Module B: payment.stripe<br/>package com.corp.util"] --> RES
    RES -->|SPLIT PACKAGE DETECTED| ERR["LayerInstantiationException: Package com.corp.util in both module A and module B"]
    ERR --> ABORT["JVM Boot Aborted (Fail-Fast)"]
```

#### 7. The Concentric Rings of Java Access Control

| Scope Level | `private` | `[package-private]` | `protected` | `public` (Unexported) | `public` (Exported Module) |
|:---|:---|:---|:---|:---|:---|
| **Same Class** | Allowed | Allowed | Allowed | Allowed | Allowed |
| **Same Package** | Blocked | Allowed | Allowed | Allowed | Allowed |
| **Subclass (Foreign Package)** | Blocked | Blocked | **Allowed (via Subtype Reference)** | Blocked (if unexported) | Allowed |
| **Foreign Class (Same Module)** | Blocked | Blocked | Blocked | Allowed | Allowed |
| **Foreign Class (Other Module)** | Blocked | Blocked | Blocked | **Blocked by JPMS** | Allowed |
| **Deep Reflection (`setAccessible`)** | Allowed (Same module or `opens`) | Allowed (Same module or `opens`) | Allowed (Same module or `opens`) | **Blocked in Java 17+ unless `opens`** | Allowed (if `opens`) |

#### 8. Featherweight Container Runtimes with `jlink`
Prior to Java 9, deploying a minimal Java application required shipping an entire 300MB+ JDK/JRE in every Docker container. With JPMS, `jlink` allows assembling a stripped-down, custom runtime image containing **only** the exact modules required by your application:

```bash
jlink --module-path $JAVA_HOME/jmods:mods \
      --add-modules com.ecommerce.order \
      --output custom-micro-runtime \
      --strip-debug \
      --compress 2 \
      --no-header-files \
      --no-man-pages
```
- **Size Reduction**: Standard JRE (~300MB+) $\to$ Custom micro-runtime (**35MB–50MB**).
- **Security Hardening**: Attack surface is drastically minimized because unused modules (such as `java.desktop`, `java.corba`, `jdk.compiler`) are physically absent from the container filesystem.

---

## 6. Code Examples with Verified Output

Source file: `examples/02-language-fundamentals/access-and-jpms/AccessAndJPMSDemo.java`

```java
package com.interview.mastery.access;

import java.lang.reflect.Field;
import java.lang.reflect.InaccessibleObjectException;

public class AccessAndJPMSDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Access Level Hierarchy ===");
        SampleEntity entity = new SampleEntity();
        entity.testWithinClass();

        System.out.println("\n=== 2. Package-Private vs Protected Scope ===");
        System.out.println("Accessing publicField: " + entity.publicField);
        System.out.println("Accessing packageField (same package): " + entity.packageField);
        System.out.println("Accessing protectedField (same package): " + entity.protectedField);

        System.out.println("\n=== 3. JPMS Strong Encapsulation Reflection Guard ===");
        testJPMSReflectionGuard();
    }

    private static void testJPMSReflectionGuard() {
        try {
            Field valueField = String.class.getDeclaredField("value");
            valueField.setAccessible(true);
            System.out.println("WARNING: Reflection succeeded (unexpected without --add-opens)");
        } catch (InaccessibleObjectException ioe) {
            System.out.println("Caught expected InaccessibleObjectException: " + ioe.getMessage());
            System.out.println("Explanation: JPMS strongly encapsulates java.base/java.lang against illegal deep reflection!");
        } catch (NoSuchFieldException e) {
            System.out.println("Field not found: " + e);
        }
    }
}

class SampleEntity {
    public String publicField = "PUBLIC: Accessible everywhere";
    protected String protectedField = "PROTECTED: Same package or via inheritance";
    String packageField = "PACKAGE-PRIVATE: Same package only";
    private String privateField = "PRIVATE: Enclosing class only";

    public void testWithinClass() {
        System.out.println("Inside class: Can access all 4 fields including " + privateField);
    }
}
```

### Verified Real Output:
```text
=== 1. Access Level Hierarchy ===
Inside class: Can access all 4 fields including PRIVATE: Enclosing class only

=== 2. Package-Private vs Protected Scope ===
Accessing publicField: PUBLIC: Accessible everywhere
Accessing packageField (same package): PACKAGE-PRIVATE: Same package only
Accessing protectedField (same package): PROTECTED: Same package or via inheritance

=== 3. JPMS Strong Encapsulation Reflection Guard ===
Caught expected InaccessibleObjectException: Unable to make field private final byte[] java.lang.String.value accessible: module java.base does not "opens java.lang" to unnamed module @7344699f
Explanation: JPMS strongly encapsulates java.base/java.lang against illegal deep reflection!
```

---

## 7. Gotchas and Traps

1. **The Split Package Trap**:
   In JPMS, **no two modules can export or contain the same package name**. If JAR A and JAR B both contain classes in `com.company.util`, the JVM immediately aborts startup with a fatal `LayerInstantiationException: Package com.company.util in both module A and module B`.
2. **`open` Module vs `opens` Directive**:
   - `open module com.app` opens all packages in the module to reflection for all callers.
   - `opens com.app.dto to com.fasterxml.jackson.databind` opens only that specific package to a specific authorized consumer. Prefer targeted `opens` to maintain encapsulation.
3. **The Unnamed Module**:
   Classes placed on the legacy classpath (outside any `module-info.java`) live in the **unnamed module**. The unnamed module reads all other modules and exports all its packages. However, named modules CANNOT read the unnamed module!

---

## 8. Version Evolution (Java 8 to 25)

| Version | Feature | Impact |
|---|---|---|
| **Java 8** | Flat Classpath Only | No concept of modules; all public classes fully visible and reflectively accessible. |
| **Java 9** | JPMS / Project Jigsaw (JEP 261) | Introduced modular JDK, `module-info.java`, and module path (`--module-path`). |
| **Java 11 (LTS)** | Default Reflection Warnings | Illegal reflective access to JDK internals produced runtime console warnings. |
| **Java 17 (LTS)** | Strongly Encapsulated Internals (JEP 403) | Removed `--illegal-access=permit`; reflection into internal JDK packages throws `InaccessibleObjectException`. |
| **Java 21 (LTS)** | Native Image & ServiceLoader Alignment | Further aligned modular service loading with GraalVM static compilation and AOT. |

---

## 9. Production Reality

- **Legacy Migration Escape Hatches**:
  When migrating older Spring 4 / Hibernate 4 applications to Java 17+, startup often crashes due to illegal reflection into JDK internals. The emergency production flags are:
  ```bash
  # Opens java.lang package to reflective frameworks:
  --add-opens java.base/java.lang=ALL-UNNAMED
  # Exports an internal package at compile/run time:
  --add-exports java.base/sun.security.x509=ALL-UNNAMED
  ```
  *Note*: These are temporary migration crutches; production code should be upgraded to use standard public APIs.
- **Micro-Container Runtimes with `jlink`**:
  With modularity, you no longer need to ship an entire 300 MB JDK inside a Docker image. Using `jlink --add-modules com.app.order --strip-debug --compress 2 --output custom-jre`, you can build a custom, stripped JVM runtime that is only **35 to 45 MB**, drastically reducing container image pull times and CVE surface area.

---

## 10. Trade-Offs and Decision Guide

| Design Requirement | Recommended Approach | Do NOT Use | Reason |
|---|---|---|---|
| **Class Library Boundary** | Package-private classes | `public` classes with "internal" naming | Enforces encapsulation at compile time without relying on developer discipline. |
| **Framework Reflection Access** | Targeted `opens ... to` | `open module` | Restricts reflection access strictly to trusted frameworks (e.g. Jackson, Hibernate). |
| **Transitive Library Exposure** | `requires transitive` | Chained consumer `requires` | Consumers automatically receive the transitive API without duplicate declarations. |
| **Pluggable Architecture** | `uses` and `provides ... with` (SPI) | Hardcoded `Class.forName()` | Native JVM type-safe service loading validated at module resolution time. |

---

## 11. Interview Q&A Bank (15 Questions)

### Warm-Up Tier (Questions 1–5)
#### Q1: What are the four access levels in Java and their visibility scopes?
- **60-Second Answer**:
  1. `private`: Accessible only within the declaring top-level class.
  2. Package-private (default, no modifier): Accessible only within classes in the same package.
  3. `protected`: Accessible within the same package, and by subclasses in other packages through inheritance.
  4. `public`: Accessible from any class (subject to module export rules in Java 9+).
- **Follow-up**: Which access level should fields and methods have by default in good object-oriented design?
  - *Answer*: `private` for fields, and the most restrictive possible access level (package-private or protected) for methods to maximize encapsulation.

#### Q2: What is the Java Platform Module System (JPMS) and when was it introduced?
- **60-Second Answer**: Introduced in Java 9 as Project Jigsaw, JPMS is a language and runtime mechanism that introduces a higher-level aggregation above packages called a **module**. A module contains a `module-info.java` file that explicitly declares which other modules it depends on (`requires`) and which packages it exports to outside consumers (`exports`), eliminating classpath ambiguities.
- **Follow-up**: What is the root module of the entire modular Java runtime?
  - *Answer*: `java.base`, which contains core packages like `java.lang`, `java.util`, and `java.io`, and is implicitly required by all modules.

#### Q3: What is the difference between `exports` and `opens` in a `module-info.java`?
- **60-Second Answer**: `exports` makes public classes and public members in a package accessible at both compile time and runtime for normal code invocation. `opens` allows deep reflection (access to private fields and methods via `setAccessible(true)`) at runtime, typically used by serialization and dependency injection frameworks like Jackson, Spring, and Hibernate.
- **Follow-up**: Does `opens` allow compile-time access?
  - *Answer*: No. `opens` applies strictly to runtime reflection; it does not export the package for compile-time compilation.

#### Q4: What is an "unnamed module"?
- **60-Second Answer**: When legacy JARs or classes are loaded from the traditional classpath rather than the module path, the JVM places them in the **unnamed module**. The unnamed module reads all other modules and exports all its packages, providing backward compatibility for applications not yet migrated to JPMS.
- **Follow-up**: Can a named module depend on the unnamed module?
  - *Answer*: No. A named module cannot declare `requires` on the unnamed module, ensuring named modules depend only on explicit contracts.

#### Q5: What is the default access modifier of an interface member?
- **60-Second Answer**: In an interface, fields are implicitly `public static final`, and methods are implicitly `public abstract` (or `public default` / `public static`). Since Java 9, methods can also be explicitly declared `private`.
- **Follow-up**: Can an interface be declared `protected`?
  - *Answer*: Only if it is a member interface declared inside a class. Top-level interfaces can only be `public` or package-private.

---

### Intermediate Tier (Questions 6–10)
#### Q6: Explain the difference between `requires` and `requires transitive`.
- **60-Second Answer**: `requires A` means the current module needs module `A` for its own internal implementation, but does not expose `A` in its public API. `requires transitive B` (implied readability) means the current module returns types from module `B` in its public methods. Any third module that requires the current module automatically gains readability to module `B` without needing to declare `requires B` explicitly.
- **Follow-up**: Give an example from the JDK where `requires transitive` is used.
  - *Answer*: The `java.sql` module transitively requires `java.logging` and `java.transaction.xa` because JDBC interfaces return types from those modules.

#### Q7: What is the Split Package problem in JPMS and why is it strictly forbidden?
- **60-Second Answer**: A split package occurs when two different modules declare classes in the exact same package name (e.g. both Module A and Module B contain classes in `com.company.util`). JPMS strictly forbids this because package-to-module mapping is deterministic; if split packages were allowed, the JVM classloader could not unambiguously determine which module owns a package, re-introducing Classpath Hell.
- **Follow-up**: What exception is thrown if a split package is detected?
  - *Answer*: A fatal `LayerInstantiationException` during module layer resolution at JVM startup.

#### Q8: How does a subclass in a different package access a `protected` member of a superclass?
- **60-Second Answer**: A subclass in another package can only access a `protected` member through inheritance using `this` or through a reference whose compile-time type is the subclass itself (or a derived type). It cannot access the protected member through a reference to the superclass or a reference to a sibling subclass, as enforced by JLS §6.6.2.
- **Follow-up**: What error occurs if it tries to access `protected` via a superclass reference?
  - *Answer*: A compile-time error stating that the field or method has protected access in the superclass.

#### Q9: What is `InaccessibleObjectException` and why was it introduced in Java 17?
- **60-Second Answer**: `InaccessibleObjectException` is thrown when reflective code calls `AccessibleObject.setAccessible(true)` on a private or package-private member of a class residing in a module that does not explicitly `opens` the package to the calling module. In Java 17, JEP 403 permanently strongly encapsulated all JDK internal APIs (like `sun.misc.Unsafe` and `String.value`), throwing this exception to block unauthorized reflection.
- **Follow-up**: What JVM flag temporarily bypasses this check for migration?
  - *Answer*: `--add-opens <module>/<package>=<target-module>`.

#### Q10: How does the ServiceLoader pattern work with JPMS directives?
- **60-Second Answer**: JPMS provides native module-level support for Service Provider Interfaces (SPI) using `uses` and `provides ... with`. A consumer module declares `uses com.example.CodecService;`. A provider module declares `provides com.example.CodecService with com.example.impl.Mp3Codec;`. At runtime, `ServiceLoader.load(CodecService.class)` discovers and instantiates the provider without requiring the consumer to depend directly on the provider's implementation class.
- **Follow-up**: Does the provider module need to export its implementation package?
  - *Answer*: No! The provider only exports the interface package; the implementation package remains completely hidden and encapsulated.

---

### Senior / Staff Tier (Questions 11–15)
#### Q11: Walk through the command-line flags `--add-exports`, `--add-opens`, and `--add-reads`.
- **60-Second Answer**:
  - `--add-exports <module>/<package>=<target>`: Exposes public types in an unexported package at compile-time and runtime for standard code access.
  - `--add-opens <module>/<package>=<target>`: Opens an unexported package for deep reflection (`setAccessible(true)` on non-public members) at runtime.
  - `--add-reads <module>=<target>`: Adds a dynamic readability edge from one module to another when not declared via `requires`.
- **Follow-up**: Why should these flags never be used as a permanent production architecture?
  - *Answer*: They break modular encapsulation guarantees, prevent clean `jlink` image generation, and introduce brittle deployment dependencies.

#### Q12: How does `jlink` create custom modular runtimes and what are its operational benefits?
- **60-Second Answer**: `jlink` (Java Linker) is a tool that analyzes the explicit `requires` graph of a modular application and packages *only* the specific JDK modules required by the application into a custom, self-contained runtime image. It discards unused JDK modules (e.g. GUI/AWT, CORBA, flight recorder if unneeded). This reduces runtime image size from 300+ MB to under 45 MB, lowers memory footprint, and dramatically decreases the security attack surface.
- **Follow-up**: Can `jlink` be used with non-modular legacy JARs on the classpath?
  - *Answer*: No. `jlink` requires all application dependencies to be fully modularized with `module-info.java`.

#### Q13: How does classloader lookup order change in a modular JVM versus the legacy classpath?
- **60-Second Answer**: In the legacy classpath, classloaders use parent-delegation: they delegate to the parent classloader, and if not found, perform a linear disk search across the flat classpath list, loading the first matching class name. In JPMS, modules are mapped to specific classloaders (Boot, Platform, or Application) at startup. When a class is requested, the JVM inspects the module graph and directs the request immediately to the exact module that owns the package in $O(1)$ time, eliminating linear classpath scanning.
- **Follow-up**: What performance advantage does this provide during application startup?
  - *Answer*: Class verification and loading are significantly faster because there is zero classpath searching or duplicate scanning.

#### Q14: Explain Qualified Exports (`exports ... to`) and give an enterprise use case.
- **60-Second Answer**: A qualified export (`exports com.app.internal to com.app.billing`) exports a package exclusively to one or more explicitly named modules, while keeping it completely hidden from all other modules in the application. In enterprise financial or payment systems, this allows sharing proprietary calculation engines between authorized internal accounting modules without exposing internal algorithms to external plugins or web tiers.
- **Follow-up**: Can an unauthorized module spoof the target module name to gain access?
  - *Answer*: No, because the module layer resolver enforces module uniqueness and integrity at startup.

#### Q15: What happens when an application running on Java 21 uses a third-party library that relies on `sun.misc.Unsafe`?
- **60-Second Answer**: In Java 21, `sun.misc.Unsafe` is still accessible on the module path for memory operations, but emits warnings because JEP 471 begins the phased deprecation and encapsulation of its memory-access methods in favor of the Foreign Function & Memory (FFM) API (`java.lang.foreign`). If the library attempts reflection on private JDK classes, it fails with `InaccessibleObjectException` unless `--add-opens` is passed.
- **Follow-up**: What is the long-term solution for such libraries?
  - *Answer*: Migrate to the standardized FFM API (`Arena`, `MemorySegment`, and `VarHandle`).

#### Q16: How does JPMS handle Service Provider Interfaces (SPI) using `uses` and `provides ... with`, and how does it prevent leaking implementation classes?
- **60-Second Answer**: In legacy Java, `java.util.ServiceLoader` required creating configuration files under `META-INF/services/` and forced provider implementation classes to be declared `public`. Under JPMS, the consumer module declares `uses com.pkg.spi.Gateway;` and the provider module declares `provides com.pkg.spi.Gateway with com.pkg.internal.StripeGateway;`. Critically, `com.pkg.internal` does NOT need to be exported! The implementation class can remain in a completely unexported, hidden package. The JVM runtime service loader is granted privileged access to instantiate the provider class without exposing it to the consumer module's compile-time classpath.
- **Follow-up**: What constructor or factory requirements must a provider class fulfill under JPMS?
  - *Answer*: It must have a public zero-argument constructor, OR declare a `public static Provider provider()` factory method returning the service instance.

#### Q17: What are the primary JVM command-line migration flags for JPMS (`--add-opens`, `--add-exports`, `--add-reads`, `--patch-module`), and when should each be used?
- **60-Second Answer**:
  1. `--add-opens <module>/<pkg>=<target>`: Allows runtime deep reflection (`setAccessible(true)`) into private members of an un-opened package (essential for legacy frameworks like Jackson, Spring, or CGLIB).
  2. `--add-exports <module>/<pkg>=<target>`: Grants compile-time and runtime access to `public` types in an unexported package, but does NOT grant deep reflection to private members.
  3. `--add-reads <module>=<target>`: Adds a dynamic readability edge between two modules when a `requires` directive is missing.
  4. `--patch-module <module>=<path>`: Merges classes or resource files into an existing module, commonly used in testing to put unit test classes into the application module namespace.
- **Follow-up**: Which of these flags specifically resolves `InaccessibleObjectException`?
  - *Answer*: `--add-opens` specifically resolves `InaccessibleObjectException` caused by reflection; `--add-exports` resolves compile-time/runtime linkage access errors (`IllegalAccessError`).

---

## 12. Spot the Bug / Predict the Output

### Exercise 1:
```java
package com.library;
public class Config {
    protected void apply() { System.out.println("Applied"); }
}

package com.client;
import com.library.Config;
public class App {
    public static void main(String[] args) {
        Config c = new Config();
        c.apply();
    }
}
```
Will this compile?
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error!
**Explanation:** `apply()` is declared `protected` in package `com.library`. Class `App` is in package `com.client` and does NOT extend `Config`. `protected` members are accessible only within the same package or by subclasses.
</details>

---

### Exercise 2:
```java
module com.ecommerce.store {
    requires com.ecommerce.inventory;
}
```
If `com.ecommerce.inventory` does not contain an `exports` directive for its package `com.ecommerce.inventory.service`, can `com.ecommerce.store` import and use classes from that package?
<details>
<summary>Solution</summary>

**Verdict:** No! Compilation Error!
**Explanation:** Even though `store` declared `requires com.ecommerce.inventory`, the inventory module did not `export` the package. In JPMS, public classes in unexported packages are completely encapsulated and cannot be accessed.
</details>

---

### Exercise 3:
```java
public class Runner {
    public static void main(String[] args) throws Exception {
        var field = String.class.getDeclaredField("value");
        field.setAccessible(true);
    }
}
```
What happens when running this on standard Java 17+ without VM flags?
<details>
<summary>Solution</summary>

**Output:**
```text
Exception in thread "main" java.lang.reflect.InaccessibleObjectException: Unable to make field private final byte[] java.lang.String.value accessible: module java.base does not "opens java.lang" to unnamed module
```
**Explanation:** Java 17 (JEP 403) strongly encapsulates JDK internal packages. Reflective access to non-public fields in `java.base` throws `InaccessibleObjectException`.
</details>

---

### Exercise 4:
```java
// In package net.storage:
package net.storage;
public class StorageNode {
    protected int capacity = 1024;
}

// In package net.cloud:
package net.cloud;
import net.storage.StorageNode;

public class CloudVolume extends StorageNode {
    public void cloneCapacity(StorageNode node, CloudVolume volume) {
        System.out.println(this.capacity);   // Line 1
        System.out.println(volume.capacity); // Line 2
        System.out.println(node.capacity);   // Line 3
    }
}
```
Will this compile? If not, identify the failing line and explain the underlying JLS rule.
<details>
<summary>Solution</summary>

**Verdict:** Compilation Error at Line 3!
**Compiler Message:** `capacity has protected access in net.storage.StorageNode`
**Explanation:**
Under JLS §6.6.2, when a subclass accesses a `protected` member declared in a different package:
1. **Line 1 (`this.capacity`)**: Valid. Accesses the inherited protected field through the current subclass instance.
2. **Line 2 (`volume.capacity`)**: Valid. Accesses the protected field through an expression whose type is the subclass (`CloudVolume`).
3. **Line 3 (`node.capacity`)**: **Compile Error!** The expression is typed as `StorageNode` (the superclass). The JVM forbids a subclass in a foreign package from reaching into the protected fields of an arbitrary superclass or sibling instance.
</details>

---

### Exercise 5:
```java
public class InterfaceModifiersQuiz {
    interface Protocol {
        int TIMEOUT_MS = 5000;
        void connect();
        default void reset() {}
    }

    public static void main(String[] args) throws Exception {
        var field = Protocol.class.getField("TIMEOUT_MS");
        var connect = Protocol.class.getMethod("connect");
        var reset = Protocol.class.getMethod("reset");

        System.out.println("Field Public & Final: " + 
            (java.lang.reflect.Modifier.isPublic(field.getModifiers()) && 
             java.lang.reflect.Modifier.isFinal(field.getModifiers())));
        System.out.println("Method connect Abstract: " + 
            java.lang.reflect.Modifier.isAbstract(connect.getModifiers()));
        System.out.println("Method reset Abstract: " + 
            java.lang.reflect.Modifier.isAbstract(reset.getModifiers()));
    }
}
```
Predict the exact output.
<details>
<summary>Solution</summary>

**Output:**
```text
Field Public & Final: true
Method connect Abstract: true
Method reset Abstract: false
```
**Explanation:**
1. Under JLS §9.3, all fields declared in an interface are implicitly `public static final` regardless of whether modifiers are written.
2. Under JLS §9.4, instance methods in an interface without a body are implicitly `public abstract`.
3. An interface `default` method has an implementation body; its bytecode access flag is `ACC_PUBLIC` and lacks `ACC_ABSTRACT`.
</details>

---

## 13. Common Wrong Answers

- **Candidate Claim**: *"Protected members can be accessed by any subclass anywhere using any reference."*
  - **Correction**: False. A subclass in another package can only access protected members through an expression whose type is the subclass itself. It cannot access protected members through a superclass reference.
- **Candidate Claim**: *"JPMS replaces build tools like Maven or Gradle."*
  - **Correction**: Completely wrong. Maven and Gradle handle compile-time artifact resolution, version conflicts, and build lifecycle. JPMS handles **runtime and in-JVM architectural boundaries**. They complement each other.
- **Candidate Claim**: *"Declaring a class `public` means it is always visible to all other classes in the JVM."*
  - **Correction**: Not since Java 9. A `public` class in a named module is invisible to outside modules unless its enclosing package is explicitly exported via `exports`.

---

## 14. Revision Box

1. Four access levels: `public`, `protected`, package-private (default), `private`.
2. Across packages, `protected` members can only be accessed through subclass references, not superclass references.
3. JPMS (Java 9) encapsulates packages inside named modules declared in `module-info.java`.
4. `requires` declares dependencies; `requires transitive` passes dependencies to downstream consumers.
5. `exports` provides compile-time and runtime access to public APIs; `opens` allows runtime deep reflection.
6. Java 17+ strongly encapsulates JDK internals; illegal reflection throws `InaccessibleObjectException`.
7. Emergency migration flags: `--add-opens` and `--add-exports`.
8. `jlink` creates stripped, micro-custom JREs (35–45 MB) by packaging only required modules.

### 10-Item Rapid Recall Checklist
1. **The Four Access Modifiers**: `private` (class-only), `package-private` (package-only, default), `protected` (package + cross-package subclasses), `public` (open, subject to module export).
2. **JLS §6.6.2 Protected Subclass Constraint**: A subclass in a foreign package can only access protected superclass members via expressions typed as the subclass or its subtypes, never via generic superclass or sibling references.
3. **Packages Are Non-Hierarchical**: `com.app` and `com.app.util` are independent flat namespaces; package-private members are never visible across them.
4. **Package Facade Architecture**: Keep helper classes, validators, and mappers package-private; expose only interfaces and factory methods to prevent external coupling.
5. **JPMS Readability & Exports**: Code in Module B can only invoke public types in Module A if Module B `requires A` AND Module A `exports` that package.
6. **`exports` vs. `opens`**: `exports` permits compile-time and runtime API calls but blocks deep reflection; `opens` permits runtime deep reflection (`setAccessible(true)`) for frameworks (e.g., Jackson, Hibernate) without compile-time exposure.
7. **Strong Encapsulation (Java 17 JEP 403)**: Reflective access into non-opened JDK internal packages throws `InaccessibleObjectException`.
8. **Split Package Invariant**: JPMS strictly forbids multiple modules on the module path from defining the same package name; boot layer resolution fails fast with `LayerInstantiationException`.
9. **Emergency Migration Flags**: `--add-opens` unblocks deep reflection; `--add-exports` unblocks compile-time/runtime linkage; `--add-reads` creates missing readability edges.
10. **`jlink` Runtime Stripping**: Assembles micro-runtimes (35MB–50MB) by bundling only transitively required modules, shrinking cloud container images and hardening security.

---

## 15. Sources
- **JLS Chapter 6 (§6.6)**: Access Control.
- **JLS Chapter 7 (§7.7)**: Modular Compilation Units.
- **JEP 261**: Module System (Java 9).
- **JEP 403**: Strongly Encapsulate JDK Internals by Default (Java 17).
- **Joshua Bloch**: *Effective Java (3rd Edition)*, Item 15 ("Minimize the accessibility of classes and members").
