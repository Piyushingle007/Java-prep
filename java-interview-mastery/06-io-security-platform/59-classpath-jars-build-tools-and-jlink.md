# 59. Classpath, JARs, Build Tools, and jlink

```text
Module: 06-io-security-platform
Difficulty: Advanced
Estimated Study Time: 50–65 minutes
Java Versions Covered: Java 8, Java 9, Java 11, Java 17, Java 21 (LTS), Java 25
```

---

## 1. Title and Metadata Block
- **Topic**: Classpath vs Modulepath Resolution, Multi-Release JARs, Dependency Mediation Conflicts, and Custom Runtimes with jlink
- **Module**: `06-io-security-platform`
- **Target Audience**: Senior Engineers, Technical Leads, Architects (8+ Years Experience)
- **Primary OpenJDK Tools**: `javac`, `jar`, `jlink`, `jdeps`, `java --module-path`

---

## 2. Why Interviewers Ask This
Interviewers ask about packaging and dependency resolution to evaluate whether a candidate can **troubleshoot complex production build pipelines and resolve classpath conflicts ("JAR hell")**.
Junior developers treat build tools like magic boxes. When a `NoSuchMethodError` crashes a microservice on startup, they randomly upgrade dependencies or shuffle lines in `pom.xml`.
Senior engineers understand the fundamental difference between **Maven's "Nearest Definition Wins"** rule and **Gradle's "Highest Version Wins"** rule. They know why fat JARs cause split-package collisions, how **Multi-Release JARs (`META-INF/versions/N`)** bundle modern Java 21 bytecode alongside Java 8 fallbacks, how to trace class conflicts using `mvn dependency:tree` and `jdeps`, and how to strip the JVM down to a **custom 40 MB minimal runtime image using `jlink`** for ultra-lean Docker containers.

Interviewers probe:
1. Classpath (linear scan, shadowed classes) vs Modulepath (deterministic module graph, explicit encapsulation).
2. The exact root causes of `NoSuchMethodError` vs `NoClassDefFoundError`.
3. Dependency mediation: Maven's nearest-definition rule vs Gradle's conflict resolution.
4. Multi-Release JAR architecture and runtime dispatch.
5. Building minimal, self-contained microservice container images with `jlink`.

---

## 3. Prerequisites and Links
- **Prerequisites**:
  - [01-jvm-internals/02-classloading-and-linking.md](../01-jvm-internals/02-classloading-and-linking.md): Classloader hierarchy and parent delegation.
  - [02-language-fundamentals/20-access-control-packages-and-jpms.md](../02-language-fundamentals/20-access-control-packages-and-jpms.md): Java Platform Module System (JPMS).
- **Related Guides**:
  - [01-jvm-internals/07-diagnostics-tools-and-profiling.md](../01-jvm-internals/07-diagnostics-tools-and-profiling.md): JVM diagnostics and startup flags.
  - [06-io-security-platform/60-java-version-evolution-8-to-25.md](60-java-version-evolution-8-to-25.md): Platform migration from Java 8 to modern LTS.

---

## 4. Key Terms in Simple Words
- **Classpath**: The flat list of directories and JAR files searched sequentially by the JVM when loading classes.
- **Modulepath**: The list of modules and modular JARs validated by the JVM before startup to enforce explicit dependencies and encapsulation.
- **Multi-Release JAR (MRJAR)**: A single JAR file containing different bytecode versions of the same class for different Java runtimes.
- **Dependency Mediation**: The algorithmic rule used by a build tool to select a single version when multiple versions of the same transitive dependency appear in a project.
- **Fat JAR (Uber JAR)**: A monolithic JAR file created by unpacking all dependency JARs and repackaging them into a single archive.
- **jlink**: A tool that assembles a set of modules into a custom, stripped-down JVM runtime image containing only the JDK modules your application actually uses.
- **Named Module**: A module located on `--module-path` containing a `module-info.class` defining explicit boundaries, exports, and dependencies.
- **Automatic Module**: A non-modular legacy JAR placed on `--module-path`; the JVM assigns a name derived from `Automatic-Module-Name` or the JAR filename, exports all packages, and reads all modules.
- **Unnamed Module**: The synthetic catch-all module for classes on `--class-path`; it exports all packages and reads all modules, providing backward compatibility with zero encapsulation.
- **Split Package**: An illegal JPMS configuration where two distinct modules on the module path contain classes within the identical package name, triggering a fatal startup `LayerInstantiationException`.
- **Implied Readability (`requires transitive`)**: A module dependency directive declaring that any downstream module depending on the current module automatically reads the specified transitive module.
- **Qualified Exports (`exports ... to ...`)**: A directive restricting public access to a package strictly to specified named modules, keeping it concealed from all other consumers.

---

## 5. Concept Explanation, Layered

### 5.1 Real-Life Analogy
Imagine stocking books in a massive library:
- **The Classpath**: You throw 5,000 books into a giant unorganized cardboard box. When someone asks for "Calculus Chapter 3", the librarian digs through the box from front to back. If two different editions of Calculus are in the box, the librarian grabs whichever one happens to sit on top (**Classpath order dependency**). If Chapter 3 was deleted in the second edition, the reader gets confused and crashes (**`NoSuchMethodError`**).
- **The Modulepath**: Every book has an explicit barcode, a registered table of contents, and a declared list of prerequisites. The librarian checks every barcode before opening the doors. If a book is missing or duplicated, the library refuses to open (**Fail-fast validation**).
- **`jlink`**: Instead of wheeling a 400-ton encyclopedia cart into every classroom, the teacher rips out the exact 5 chapters needed for today's lesson and binds them into a pocket-sized 40-page booklet.

### 5.2 Plain-Language Idea
When you run `java -cp app.jar:lib/* com.mycompany.Main`, the JVM searches classpath entries in the exact order they are specified. The first JAR that contains a class matching the requested package and class name wins.
If two different libraries bundle different versions of the same third-party class (like Guava or Jackson), whichever version appears earlier on the classpath is loaded; the other version is silently shadowed. If the application calls a method introduced in the newer version, the JVM throws `NoSuchMethodError`.

### 5.3 Technical Definition
`jlink` (Java Linker) operates at link time (between compile time and run time).
It takes the application modules and the JDK runtime modules (`java.base`, `java.sql`, `java.net.http`), resolves their transitive module graph via `module-info.java`, strips away unused modules (like Swing, AWT, CORBA, XML tools), compresses bytecode, and generates a self-contained runtime directory containing its own custom `bin/java` executable.

```
+-----------------------------------------------------------------------------------+
|                        jlink Custom Runtime Assembly Flow                         |
+-----------------------------------------------------------------------------------+
| Full Standard JDK 21 (~350 MB)                                                    |
| [java.base] [java.sql] [java.desktop] [java.compiler] [jdk.jconsole] ...          |
+-----------------------------------------------------------------------------------+
                                         |
                                         | jlink --add-modules com.mycompany.app,java.sql
                                         |       --strip-debug --compress 2
                                         v
+-----------------------------------------------------------------------------------+
| Custom Minimal Runtime Image (~35 MB - 45 MB)                                     |
| [bin/java] [lib/modules] (Contains ONLY java.base, java.sql, and your app!)       |
+-----------------------------------------------------------------------------------+
```

### 5.4 Under-the-Hood Internals

#### Dependency Mediation: Maven vs Gradle
When your project depends on Library A (which needs `log4j 2.14`) and Library B (which needs `log4j 2.17`):

1. **Maven's "Nearest Definition Wins" Rule**:
   Maven resolves conflicts based on the **shortest distance in the dependency tree**:
   - `App -> Library A -> log4j 2.14` (Depth 2)
   - `App -> Library B -> SubModule C -> log4j 2.17` (Depth 3)
   **Maven picks 2.14!** Even though 2.17 is newer and contains security patches, 2.14 is closer to the root! If depths are identical, the **first declared** dependency in `pom.xml` wins.
2. **Gradle's "Highest Version Wins" Rule**:
   Gradle inspects all requested versions and selects the **highest semantic version** (`2.17`) by default.

#### Troubleshooting Dependency Hell: The Diagnostic Playbook
When an application throws `NoSuchMethodError: com.google.common.base.Preconditions.checkState(...)`:
1. **Identify the duplicate class**: Run `mvn dependency:tree -Dverbose -Dincludes=com.google.guava:guava` or `./gradlew dependencies`.
2. **Inspect the runtime class origin**: Print the exact JAR file the JVM loaded the class from at runtime:
   ```java
   System.out.println(Preconditions.class.getProtectionDomain().getCodeSource().getLocation());
   ```
3. **Exclusion Fix**: Exclude the older transitive dependency in `pom.xml`:
   ```xml
   <exclusion>
       <groupId>com.google.guava</groupId>
       <artifactId>guava</artifactId>
   </exclusion>
   ```

#### Multi-Release JARs (MRJARs)
An MRJAR allows a library author to deliver one artifact that supports multiple Java versions:
```text
my-library.jar
├── com/mycompany/FastMath.class         (Java 8 baseline bytecode)
├── META-INF
│   ├── MANIFEST.MF
│   │   Multi-Release: true
│   └── versions
│       ├── 11
│       │   └── com/mycompany/FastMath.class (Uses Java 11 APIs)
│       └── 21
│           └── com/mycompany/FastMath.class (Uses Java 21 SIMD Vector API)
```
#### JPMS Module Graph & Directive Accessibility Architecture
```mermaid
graph TD
    subgraph ClientModule["Consumer: com.enterprise.app"]
        App["App Service"]
    end

    subgraph CoreModule["Module: com.enterprise.billing (Named Module)"]
        direction TB
        ModInfo["module-info.java:\nrequires com.enterprise.common;\nrequires transitive java.sql;\nexports com.enterprise.billing.api;\nopens com.enterprise.billing.model to com.fasterxml.jackson.databind;\nuses com.enterprise.billing.spi.PaymentGateway;\nprovides PaymentGateway with StripeGateway;"]
        PubAPI["Exported API:\ncom.enterprise.billing.api (Public access)"]
        InternalModel["Open Model:\ncom.enterprise.billing.model (Deep reflection)"]
        SecretInternal["Hidden Internals:\ncom.enterprise.billing.internal (Encapsulated)"]
    end

    subgraph External["Frameworks & Downstream Consumers"]
        Jackson["Jackson Databind (Reflection)"]
        DB["java.sql (Implied Readability)"]
        Consumer["Downstream Consumer Module"]
    end

    App -->|requires com.enterprise.billing| PubAPI
    App -.->|BLOCKED! InaccessibleObjectException| SecretInternal
    Jackson -->|Reflective readObject/write| InternalModel
    Consumer -->|Inherits readability without requires java.sql!| DB
```

#### Split Package Collision at Startup vs Classpath Shadowing
```mermaid
flowchart TD
    subgraph ClasspathRoute["Legacy Classpath (-cp) Resolution (Non-Deterministic)"]
        direction TB
        CP1["java -cp lib/libA.jar:lib/libB.jar App"]
        CP1 --> CP2["Both JARs contain: com.corp.util.StringUtils"]
        CP2 --> CP3["ClassLoader scans libA.jar first: Loads StringUtils from libA"]
        CP3 --> CP4["StringUtils in libB.jar is SILENTLY SHADOWED!"]
        CP4 --> CP5["If App calls method only in libB:\nCRASH: java.lang.NoSuchMethodError at runtime!"]
    end

    subgraph ModulepathRoute["JPMS Modulepath (--module-path) Resolution (Fail-Fast)"]
        direction TB
        MP1["java --module-path mods -m app/com.corp.App"]
        MP1 --> MP2["Both Module A and Module B export: com.corp.util"]
        MP2 --> MP3["JPMS Boot Layer Resolver detects Split Package!"]
        MP3 --> MP4["FAILS IMMEDIATELY AT JVM STARTUP:\njava.lang.LayerInstantiationException:\nPackage com.corp.util in both moduleA and moduleB"]
        MP4 --> MP5["Zero production runtime crashes or dirty partial execution!"]
    end

    classDef danger fill:#fee2e2,stroke:#ef4444,stroke-width:2px;
    classDef safe fill:#dcfce7,stroke:#22c55e,stroke-width:2px;
    class ClasspathRoute,CP5 danger;
    class ModulepathRoute,MP4,MP5 safe;
```

#### Master Comparison Matrix: JPMS Module Kinds & Classpath vs Modulepath

| Dimension | Named Module | Automatic Module | Unnamed Module | Open Module (`open module`) |
| :--- | :--- | :--- | :--- | :--- |
| **Location** | `--module-path` | `--module-path` | `--class-path` (`-cp`) | `--module-path` |
| **Has `module-info.class`?** | **Yes** | No | No | **Yes** |
| **Module Name Origin** | Declared in `module-info` | `Automatic-Module-Name` or JAR name | Synthetic `ALL-UNNAMED` | Declared in `module-info` |
| **Packages Exported** | Only explicitly declared `exports` | **All packages** | **All packages** | **All packages** (compile-time) |
| **Reflection Allowed (`opens`)** | Only explicitly declared `opens` | **All packages** | **All packages** | **All packages** (deep reflection) |
| **Reads** | Declared `requires` + `java.base` | All modules | All modules | Declared `requires` + `java.base` |
| **Split Package Permitted?** | **Strictly Forbidden (Fail-fast)** | Forbidden against other modules | **Allowed (Shadowing hazard)** | **Strictly Forbidden** |
| **`jlink` Compatible?** | **Yes (100% supported)** | **No (Error: automatic module)**| **No** | **Yes** |

---

## 6. Code Examples

### Practical Script: Minimal Runtime Generation with jlink & jdeps
Source: `java-interview-mastery/examples/06-io-security-platform/platform/`

```bash
# 1. Analyze application dependencies using jdeps
jdeps --print-module-deps --ignore-missing-deps app.jar
# Output: java.base,java.sql,java.net.http

# 2. Build minimal custom runtime image using jlink
jlink \
  --module-path "$JAVA_HOME/jmods" \
  --add-modules java.base,java.sql,java.net.http \
  --strip-debug \
  --no-man-pages \
  --no-header-files \
  --compress=2 \
  --output custom-runtime

# 3. Verify size reduction:
# Standard JDK: ~350 MB
# Custom Runtime: ~38 MB!
du -sh custom-runtime/

# 4. Execute application using custom stripped runtime:
./custom-runtime/bin/java -jar app.jar
```

---

## 7. Gotchas and Traps

### Trap 1: Fat JAR Split Package and Resource Collisions
When building an Uber/Fat JAR using the Maven Shade plugin or Spring Boot repackage:
If two dependency JARs contain a file with the exact same path (e.g. `META-INF/services/javax.annotation.processing.Processor` or `reference.conf` in Akka), one file silently overwrites the other!
**Fix**: Configure transformer append rules in Maven Shade:
```xml
<transformer implementation="org.apache.maven.plugins.shade.resource.ServicesResourceTransformer"/>
<transformer implementation="org.apache.maven.plugins.shade.resource.AppendingTransformer">
    <resource>reference.conf</resource>
</transformer>
```

### Trap 2: `jlink` Fails on Non-Modularized Dependencies (Automatic Modules)
`jlink` strictly requires fully modular JARs with a `module-info.class`.
If any third-party library in your dependency graph is a legacy non-modular JAR, `jlink` halts with an error: `Error: automatic module cannot be used with jlink`.
**Fix**: Use the Moditect plugin to generate synthetic `module-info` descriptors, or use a tool like Badass-JLink to bundle legacy libraries into modular boundaries.

### Trap 3: Classpath Wildcard Resolution Order
Running `java -cp "lib/*"` does not sort JAR files alphabetically!
On Linux/UNIX, the wildcard expansion order of `lib/*` is determined by the underlying file system's directory inode order. A class conflict that works fine on developer macOS may fail with `NoSuchMethodError` when deployed to a Linux production container!

---

## 8. Version Evolution (Java 8 to 25)
- **Java 9**: JPMS (Java Platform Module System) introduced; `jlink` and `jdeps` added; Multi-Release JARs standardized.
- **Java 10 / 11 (LTS)**: `jlink` optimizations, standardized removal of Java EE and CORBA modules from the base JDK.
- **Java 17 (LTS)**: Strong encapsulation of internal JDK APIs by default (`--illegal-access=deny`); `--add-opens` required to reflect into internals.
- **Java 21 (LTS)**: Modern container-aware jlink enhancements and reduced direct footprint of `java.base`.
- **Java 25 (LTS)**: Hermetic Java packaging and Project Leyden pre-computed native runtime images.

---

## 9. Production Reality
1. **Container Image Optimization (Alpine vs Debian + jlink)**:
   A standard Spring Boot Docker image based on full JDK 21 weighs ~500 MB. In Kubernetes, deploying 50 pods of a 500 MB image causes slow scale-out times and high network pull costs. By pairing `jlink` with a minimal Linux base image (like Distroless or Alpine), the container drops to **~65 MB**, accelerating Kubernetes pod startup and reducing attack surface.
2. **Diagnosing Classpath Shadowing via `-verbose:class`**:
   When diagnosing erratic startup failures in production, pass the JVM flag `-verbose:class`. The JVM logs the exact source location of every loaded class:
   `[0.082s][info][class,load] org.slf4j.Logger source: file:/app/lib/slf4j-api-2.0.7.jar`.
   Search the log to instantly detect if an older JAR was loaded first.

---

## 10. Trade-Offs and Decision Guide

| Deployment Strategy | Package Size | Complexity | JVM Compatibility | Container Startup |
| :--- | :--- | :--- | :--- | :--- |
| **Fat / Uber JAR** | ~80 MB – 150 MB | Low (Single file) | Full (Java 8+) | Moderate |
| **Modular jlink Runtime** | ~35 MB – 55 MB | Moderate (Requires modules)| Java 9+ | Ultra-fast (Minimal filesystem scan) |
| **GraalVM Native Image** | ~20 MB – 40 MB | High (Closed-world assumption)| Ahead-of-Time (AOT)| Instant (<10ms) |

---

## 11. Interview Q&A Bank

### Warm-up Questions
1. **What is the difference between Classpath and Modulepath?**
   - *60-Second Spoken Answer*: "The Classpath is a flat list of JARs and directories searched linearly; it does not enforce encapsulation or declare explicit dependencies. The Modulepath is used by the Java Platform Module System (JPMS): it validates the entire dependency graph before startup, enforces strong encapsulation, and prevents duplicate packages and split-package collisions."

2. **What causes a `NoSuchMethodError` at runtime?**
   - *60-Second Spoken Answer*: "`NoSuchMethodError` occurs when code was compiled against one version of a class containing a specific method, but at runtime, the ClassLoader loaded an older or incompatible version of that class from the classpath that does not contain that method signature. It is the hallmark symptom of dependency conflict."

3. **What is `jlink` in modern Java?**
   - *60-Second Spoken Answer*: "`jlink` is a command-line tool introduced in Java 9 that builds a custom, stripped-down Java runtime image containing only the specific JDK modules required by your application. It reduces the runtime footprint from 350 MB down to 40 MB, ideal for lightweight Docker microservices."

### Intermediate Questions
4. **Explain how Maven's dependency mediation rule differs from Gradle's.**
   - *60-Second Spoken Answer*: "Maven uses the 'Nearest Definition Wins' rule: when multiple versions of a transitive dependency exist, Maven picks the one with the shortest path in the dependency tree, falling back to first-declared if depths are equal. Gradle uses the 'Highest Version Wins' rule: it analyzes all requested versions across the entire tree and defaults to the newest semantic version."
   - *Deep Dive*: Explain how Maven's rule can unintentionally downgrade a critical library.

5. **What is a Multi-Release JAR (MRJAR)?**
   - *60-Second Spoken Answer*: "An MRJAR is a single JAR archive that contains multiple version-specific implementations of the same class under `META-INF/versions/N`. When run on an older JVM like Java 8, it loads the baseline bytecode. When run on a newer JVM like Java 21, the runtime automatically loads the optimized Java 21 class, allowing library authors to adopt modern APIs without breaking backward compatibility."

6. **How does `NoClassDefFoundError` differ from `ClassNotFoundException`?**
   - *60-Second Spoken Answer*: "`ClassNotFoundException` is a checked exception thrown at runtime when an application attempts to load a class by name using dynamic reflection (`Class.forName()`) and the class is missing. `NoClassDefFoundError` is an unchecked Error thrown when a class was present during compilation, but when another class attempts to link or instantiate it at runtime, the class file is missing or failed static initialization."

### Senior/Staff Questions
7. **What is a 'split package' in JPMS and why does the JVM forbid it?**
   - *60-Second Spoken Answer*: "A split package occurs when two different modules or JARs define classes within the exact same package name (e.g. both `moduleA` and `moduleB` define classes in `com.mycompany.util`). JPMS strictly forbids split packages because it breaks deterministic class loading and encapsulation: the module system cannot determine which module owns the package. The JVM halts on startup with a `LayerInstantiationException`."

8. **How would you troubleshoot a classloader conflict where two versions of the same library exist in a legacy enterprise WAR?**
   - *60-Second Spoken Answer*: "First, run `-verbose:class` on startup to trace which JAR supplied the conflicting class. Second, print `Class.getProtectionDomain().getCodeSource().getLocation()` to log the file origin. Third, run `mvn dependency:tree -Dverbose` to identify the transitive tree paths bringing in the duplicate versions. Finally, add `<exclusion>` blocks to the pom or use a modular assembly to enforce a single consistent version."

9. **How does Ahead-of-Time Class Data Sharing (AppCDS) complement `jlink` for microservice cold starts?**
   - *60-Second Spoken Answer*: "While `jlink` minimizes disk footprint by stripping unused modules, AppCDS (Application Class Data Sharing) minimizes CPU startup time. During the build, we dump an archive (`-Xshare:dump`) of pre-processed JVM class metadata into a shared archive file. When the container starts in production (`-Xshare:on`), HotSpot maps the archive directly into memory via `mmap`, bypassing classfile parsing and verification, cutting startup time by 30% to 50%."

10. **What is the exact difference between `exports` and `opens` in `module-info.java`, and why does Jackson fail with `InaccessibleObjectException` without `opens`?**
    - *60-Second Spoken Answer*: "`exports com.pkg` grants compile-time and runtime access to *public and protected types* in that package; however, private fields and methods remain strictly encapsulated and hidden from deep reflection (`setAccessible(true)`). `opens com.pkg` (or `opens com.pkg to framework`) grants runtime reflective access to *all* members (including private fields) without exposing them for normal compile-time compilation. Without `opens`, frameworks like Jackson or Hibernate crash with `InaccessibleObjectException` when attempting to serialize private fields."
    - *Follow-up*: Declare `open module my.module` if all packages require reflective framework binding.

11. **What is the purpose of `requires transitive` (Implied Readability), and when should library designers use it?**
    - *60-Second Spoken Answer*: "`requires transitive <module>` declares that any downstream module depending on *this* module automatically reads `<module>` as well. This is mandatory when a module exposes types from another module in its own public API method signatures or return types. For example, if module `billing` returns `java.sql.Connection` from a public factory method, it must declare `requires transitive java.sql;`, sparing downstream callers from having to manually declare `requires java.sql`."
    - *Follow-up*: Avoid transitive dependencies for purely internal implementation details.

12. **How do `uses` and `provides ... with ...` modernize Java's Service Provider Interface (`ServiceLoader`), and how does it prevent leaking implementation packages?**
    - *60-Second Spoken Answer*: "In legacy Java, `ServiceLoader` relied on text files in `META-INF/services/` and required implementation classes to be public on the classpath. In JPMS, the service contract is declared via `uses <ServiceInterface>` in the consumer module, and `provides <ServiceInterface> with <ServiceImpl>` in the provider module. Crucially, the package containing `<ServiceImpl>` does **not** need to be exported! JPMS instantiates the hidden implementation via `ServiceLoader` while keeping its package 100% private and inaccessible to consumer code."
    - *Follow-up*: Prevents tight coupling to vendor-specific implementation classes.

13. **What happens when an Automatic Module has no `Automatic-Module-Name` in its manifest, and why does renaming a JAR break downstream modules?**
    - *60-Second Spoken Answer*: "When a legacy JAR lacks an `Automatic-Module-Name` header in its manifest, the JVM dynamically synthesizes a module name from the JAR file's filename (stripping `.jar`, version digits, and replacing hyphens with dots). If an engineer or build tool renames `commons-lang3-3.12.0.jar` to `commons-lang.jar`, the inferred module name silently changes from `commons.lang3` to `commons.lang`! All downstream modules containing `requires commons.lang3` immediately fail to compile or start."
    - *Follow-up*: Library maintainers should always publish an explicit `Automatic-Module-Name` before fully modularizing.

14. **How do `--add-opens` and `--add-exports` work as runtime escape hatches, and why should production applications avoid them?**
    - *60-Second Spoken Answer*: "`--add-exports module/pkg=targetModule` punches a hole in compile-time/runtime encapsulation to allow access to public types of a non-exported package. `--add-opens module/pkg=targetModule` opens a package for deep reflection (`setAccessible(true)`). While essential for running legacy libraries on modern Java runtimes, they are fragile command-line escape hatches that violate modular security guarantees, clutter deployment scripts, and should be replaced by official modular refactoring."
    - *Follow-up*: Strongly encapsulated JDK internals reject unauthorized reflection by default (`--illegal-access=deny` since Java 17).

15. **Why can't `jlink` bundle Automatic Modules by default, and how do tools like ModiTect or Badass-JLink resolve this?**
    - *60-Second Spoken Answer*: "`jlink` constructs an immutable, hermetic module graph at link time. Because an Automatic Module can read the Unnamed Module and all other modules dynamically, its dependency boundaries are unbounded and cannot be statically computed. Hence, `jlink` halts with an error. Tools like ModiTect or Badass-JLink inspect the bytecode of legacy JARs, auto-generate explicit synthetic `module-info.class` descriptors, and inject them into the JARs before invoking `jlink`."
    - *Follow-up*: This allows microservice developers to create minimal 40MB container images even with legacy third-party dependencies.

16. **How does the JVM module system enforce strong encapsulation across different ClassLoaders (Boot, Platform, App)?**
    - *60-Second Spoken Answer*: "JPMS binds modules directly to `ModuleLayer` and `ClassLoader` instances. The JVM boot layer contains the Platform and Boot classloaders holding core JDK modules (`java.base`, `java.sql`). Each module is assigned an explicit ClassLoader. At runtime, the JVM checks both class accessibility (`public`) and module accessibility (`reads` and `exports`). Even if a class is loaded by the same parent ClassLoader, if its owning module has not exported the package to the calling module, the JVM throws an `IllegalAccessError`."
    - *Follow-up*: Defeats traditional reflection and classloader-casting hacks.

17. **How do you migrate a large multi-module legacy Maven application to JPMS incrementally using 'bottom-up' vs 'top-down' migration?**
    - *60-Second Spoken Answer*: "In Bottom-Up Migration: You start with low-level leaf utility modules, adding `module-info.java` to them first while upstream services stay as non-modular JARs on the classpath or modulepath. In Top-Down Migration: The main application module is modularized first (`--module-path`), treating all unmigrated dependencies as Automatic Modules. Bottom-Up is vastly cleaner because it avoids naming instability and allows gradual, verified adoption of strong encapsulation across team boundaries."
    - *Follow-up*: Bottom-up migration prevents downstream modules from depending on fragile auto-generated module names.

---

## 12. Spot the Bug / Predict the Output

### Exercise 1: Silent Classpath Collision
```bash
# Developer runs:
java -cp "lib/guava-20.0.jar:lib/guava-32.0.jar" com.mycompany.App
```
**Question**: If `com.mycompany.App` calls a method added in Guava 32.0, what happens?
<details><summary>Solution</summary>
It throws <code>java.lang.NoSuchMethodError</code>! Because <code>guava-20.0.jar</code> appears first on the classpath, the JVM loads classes from version 20.0 and ignores version 32.0. Classpath order matters; earlier entries shadow later entries.
</details>

### Exercise 2: Maven Nearest Definition Downgrade
```xml
<!-- pom.xml -->
<dependencies>
    <dependency>
        <groupId>com.company</groupId>
        <artifactId>service-a</artifactId> <!-- Pulls jackson 2.15 at depth 2 -->
    </dependency>
    <dependency>
        <groupId>com.company</groupId>
        <artifactId>service-b</artifactId> <!-- Direct dependency on jackson 2.11 at depth 1 -->
        <version>1.0</version>
    </dependency>
</dependencies>
```
**Question**: Which version of Jackson does Maven choose?
<details><summary>Solution</summary>
Maven chooses <strong>2.11</strong>! Because service-b's dependency is at Depth 1 (direct) while service-a's is at Depth 2 (transitive), Maven's "Nearest Definition Wins" rule selects the older version 2.11.
</details>

### Exercise 3: The Jackson Reflection `InaccessibleObjectException` Trap
```java
// module-info.java
module com.enterprise.userservice {
    requires com.fasterxml.jackson.databind;
    exports com.enterprise.userservice.model; // Exported for compile time!
}

// User.java in package com.enterprise.userservice.model
public class User {
    private String id;
    private String email;
    public User() {}
    // Getters and setters omitted
}
```
**Question**: When Jackson deserializes JSON into `User` at runtime, what happens?
<details><summary>Solution</summary>
<strong>Throws <code>java.lang.reflect.InaccessibleObjectException</code>!</strong>
<br>
Even though <code>com.enterprise.userservice.model</code> is <em>exported</em>, <code>exports</code> only grants access to <strong>public members at compile time</strong>. Jackson uses deep reflection (<code>field.setAccessible(true)</code>) to populate private fields <code>id</code> and <code>email</code>. Under JPMS, deep reflection into non-open packages is strictly blocked.
<br><br>
<strong>Correction</strong>: Add an <code>opens</code> directive:
<pre><code class="language-java">module com.enterprise.userservice {
    requires com.fasterxml.jackson.databind;
    exports com.enterprise.userservice.model;
    opens com.enterprise.userservice.model to com.fasterxml.jackson.databind;
}
</code></pre>
</details>

### Exercise 4: Split Package Crash in JPMS Boot Layer
```text
Project Structure:
module-common.jar (Named Module: com.enterprise.common)
  └── package com.enterprise.util
        └── StringUtils.class

module-crypto.jar (Named Module: com.enterprise.crypto)
  └── package com.enterprise.util  <-- Identical package name!
        └── CryptoUtils.class

Command:
java --module-path mods -m com.enterprise.app/com.enterprise.app.Main
```
**Question**: What happens when the JVM boots with these two modules on `--module-path`?
<details><summary>Solution</summary>
<strong>The JVM fails fast immediately during boot layer initialization:</strong>
<pre><code class="language-text">Error occurred during initialization of boot layer
java.lang.LayerInstantiationException: Package com.enterprise.util in both module com.enterprise.common and module com.enterprise.crypto
</code></pre>
JPMS strictly forbids split packages. Unlike the classpath (which silently shadows one and causes runtime <code>NoSuchMethodError</code>), the module system guarantees determinism by aborting startup before executing a single line of user bytecode.
<br><br>
<strong>Correction</strong>: Refactor package names to enforce strict single-module ownership:
<code>com.enterprise.common.util</code> and <code>com.enterprise.crypto.util</code>.
</details>

### Exercise 5: Circular Dependency Rejection
```java
// Module A
module com.enterprise.billing {
    requires com.enterprise.invoice;
}

// Module B
module com.enterprise.invoice {
    requires com.enterprise.billing;
}
```
**Question**: How does `javac` and the JVM runtime handle this mutual dependency?
<details><summary>Solution</summary>
<strong>Both the compiler (<code>javac</code>) and JVM module resolver reject this configuration with a fatal error:</strong>
<pre><code class="language-text">java.lang.module.ResolutionException: Cycle detected: com.enterprise.billing -> com.enterprise.invoice -> com.enterprise.billing
</code></pre>
JPMS mandates that the module dependency graph must be a <strong>Directed Acyclic Graph (DAG)</strong>. Circular dependencies between named modules are prohibited.
<br><br>
<strong>Correction</strong>: Break the cycle using Dependency Inversion:
Extract shared interfaces or data structures into an independent module (e.g. <code>com.enterprise.billing.api</code>) that both modules can depend on without cycles.
</details>

---

## 13. Common Wrong Answers
- **Wrong**: *"Gradle uses the same dependency mediation rules as Maven."*
  **Correction**: Maven selects the nearest dependency in the tree. Gradle selects the highest semantic version across the entire dependency graph.
- **Wrong**: *"jlink can bundle any standard Maven JAR file."*
  **Correction**: Standard `jlink` only works with fully modularized JARs that include a valid `module-info.class`. Automatic modules from legacy non-modular JARs are rejected by `jlink`.

---

## 14. Revision Box
- Classpath is flat and order-dependent; earlier entries shadow later ones.
- Modulepath is deterministic, graph-validated, and strongly encapsulated.
- Maven chooses the nearest dependency in tree; Gradle chooses the highest version.
- `NoSuchMethodError` indicates runtime classpath mismatch with compile-time assumptions.
- Multi-Release JARs deliver version-specific classes in `META-INF/versions/N`.
- `jlink` creates stripped minimal custom JVM runtime images (350 MB -> 40 MB).
- Always use `try-with-resources` and enforce single-version dependencies.

### 10-Item Rapid Recall Checklist
1. **Classpath vs Modulepath**: Classpath is flat and linear (first JAR wins, shadowing occurs); Modulepath enforces an explicit DAG module graph validated at boot time.
2. **exports vs opens Directives**: `exports` permits public API compilation and execution; `opens` grants runtime deep reflection (`setAccessible(true)`) required by frameworks like Jackson and Hibernate.
3. **Implied Readability (`requires transitive`)**: Forces downstream consumers to automatically read the transitive module, mandatory when exposed in public method signatures.
4. **Split Package Prohibition**: JPMS forbids two modules from sharing the same package namespace; triggers fail-fast `LayerInstantiationException` on startup.
5. **SPI Modernization**: `uses` and `provides ... with ...` decouple interfaces from implementation classes, allowing implementations to remain completely concealed in non-exported packages.
6. **Automatic Module Naming Hazard**: A non-modular JAR without `Automatic-Module-Name` derives its module name from the JAR filename; renaming the JAR breaks all downstream `requires` statements.
7. **Maven vs Gradle Dependency Mediation**: Maven uses Nearest Definition Wins (closest in tree wins, risking unintended downgrades); Gradle uses Highest Version Wins.
8. **Custom Runtimes via `jlink`**: Assembles a minimal custom JDK containing only required modules (`--strip-debug`, `--compress=2`), shrinking container sizes from 350MB to 40MB.
9. **`jlink` Automatic Module Limitation**: `jlink` cannot bundle Automatic Modules due to unbounded dependency boundaries; use ModiTect to inject synthetic `module-info.class`.
10. **Multi-Release JARs (MRJAR)**: Serves version-specific classes under `META-INF/versions/N` while maintaining Java 8 baseline compatibility without reflection or multiple artifacts.

---

## 15. Sources
- OpenJDK JEP 261: *Module System (JPMS)*
- JEP 282: *jlink: The Java Linker*
- JEP 238: *Multi-Release JAR Files*
- Apache Maven Documentation: *Introduction to the Dependency Mechanism*
- Gradle User Manual: *Dependency Resolution Rules*
