# Core Java Mastery: Study Plan and Curriculum Paths

This document outlines the architectural learning sequence, concept dependency graph, and three structured study schedules (60-Day Deep Mastery, 30-Day Targeted Prep, and 14-Day Crash Cram) tailored for senior engineers (8+ years of experience), technical leads, and engineering architects.

---

## 1. Concept Dependency Graph

Core Java concepts build upon foundational runtime and memory semantics. Jumping directly into complex topics (such as `StampedLock` or `ConcurrentHashMap` internals) without understanding memory layouts or the Java Memory Model often leads to superficial rote-learning.

Below is the recommended dependency graph:

```
[01. JVM Architecture & Runtime]
       │
       ▼
[02. Classloading & Linking]
       │
       ▼
[03. JVM Memory Areas & Object Layout] ──────────────┐
       │                                            │
       ├───────────────────────────────┐            │
       ▼                               ▼            ▼
[04. GC Algorithms]          [10. Primitives & Ops] [42. Synchronization & Monitors]
       │                               │            │
       ▼                               ▼            ▼
[05. GC Collectors & Tuning] [13. Init Order]       [43. Java Memory Model & Volatile]
       │                               │            │
       ▼                               ▼            ▼
[07. Tools & Dumps]          [15. Overload/Override][44. Locks & Conditions]
                                       │            │
                                       ▼            ▼
                             [21. Object Contracts] [45. Atomics, CAS & Lock-Free]
                                       │            │
                                       ▼            ▼
                             [22-23. Generics]      [46. ThreadPoolExecutor]
                                       │            │
                                       ▼            ▼
                             [28-31. Collections]   [48. Concurrent Collections]
                                       │            │
                                       ├────────────┴────────────────┐
                                       ▼                             ▼
                             [36-38. Lambdas & Streams]    [51. Virtual Threads & Loom]
                                       │                             │
                                       ├─────────────────────────────┘
                                       ▼
                             [53-54. Concurrency Patterns & Scenarios]
                                       │
                                       ▼
                             [64-66. Machine Coding & LLD Systems]
                                       │
                                       ▼
                             [67-72. Puzzles, Production Forensics & Mocks]
```

### Critical Foundation Paths
1. **The Memory & Locking Pipeline**:
   - `03. Object Layout` (Mark Word, Klass Word, padding) → `42. Synchronization & Monitors` (Biased/Thin/Fat lock inflation using Mark Word bits) → `43. JMM & Volatile` (CPU caches, store buffers, memory barriers).
2. **The Collections & Equality Pipeline**:
   - `10. Primitives & Cache` → `21. Object Class Contract` (`equals` & `hashCode` invariants) → `28-30. Collections & HashMap Internals` → `35. Custom Hash Keys & Collections`.
3. **The Concurrency to System Design Pipeline**:
   - `43. JMM` → `44. Locks` → `46. Thread Pools` → `48. Concurrent Collections` → `54. Concurrency Scenarios` → `65. In-Memory System Design` → `66. Machine Coding`.

---

## 2. Interview Round Mapping

Top-tier engineering interviews for 8+ YoE candidates typically split into four distinct evaluation rounds. The table below maps each interview round to its primary focus files.

| Interview Round | Primary Objective | Key Files to Master |
|---|---|---|
| **Round 1: Machine Coding (90 mins)** | Clean OOP, SOLID principles, extensible design, thread-safety, working test suite, zero boilerplate. | [66-machine-coding-round-templates.md](../08-interview-drills/66-machine-coding-round-templates.md)<br>[65-system-design-with-core-java-constraints.md](../08-interview-drills/65-system-design-with-core-java-constraints.md)<br>[54-concurrency-interview-scenarios.md](../08-interview-drills/54-concurrency-interview-scenarios.md)<br>[62-solid-clean-code-and-effective-java.md](../07-engineering-practices/62-solid-clean-code-and-effective-java.md) |
| **Round 2: Deep Core Java & Concurrency** | Internals, trade-offs, lock-free algorithms, Java Memory Model, garbage collection mechanics, modern APIs. | [30-hashmap-internals.md](../03-collections/30-hashmap-internals.md)<br>[42-synchronization-and-monitors.md](../05-concurrency/42-synchronization-and-monitors.md)<br>[43-java-memory-model-volatile-and-happens-before.md](../05-concurrency/43-java-memory-model-volatile-and-happens-before.md)<br>[45-atomics-cas-and-lock-free-programming.md](../05-concurrency/45-atomics-cas-and-lock-free-programming.md)<br>[51-virtual-threads-structured-concurrency-and-scoped-values.md](../05-concurrency/51-virtual-threads-structured-concurrency-and-scoped-values.md) |
| **Round 3: Production Diagnostics & Architecture** | Troubleshooting real outages: memory leaks, GC pauses, deadlock resolution, CPU spikes, classloader isolation. | [05-gc-collectors-and-tuning.md](../01-jvm-internals/05-gc-collectors-and-tuning.md)<br>[07-jvm-tools-monitoring-and-troubleshooting.md](../01-jvm-internals/07-jvm-tools-monitoring-and-troubleshooting.md)<br>[08-performance-tuning-playbook.md](../01-jvm-internals/08-performance-tuning-playbook.md)<br>[52-deadlock-livelock-starvation-and-race-conditions.md](../05-concurrency/52-deadlock-livelock-starvation-and-race-conditions.md)<br>[68-scenario-based-and-production-questions.md](../08-interview-drills/68-scenario-based-and-production-questions.md) |
| **Round 4: Technical Leadership & Behavioral** | Engineering judgment, technology migrations, architectural trade-offs, mentoring, handling critical failures. | [60-java-version-evolution-8-to-25.md](../06-io-security-platform/60-java-version-evolution-8-to-25.md)<br>[69-behavioral-and-technical-leadership-questions.md](../08-interview-drills/69-behavioral-and-technical-leadership-questions.md)<br>[71-mock-interview-rounds.md](../08-interview-drills/71-mock-interview-rounds.md) |

---

## 3. Study Tracks

### Track A: 60-Day Deep Mastery (Architect & Staff Engineer Track)
*Recommended for candidates targeting Principal, Staff, or Tech Lead roles at top product companies. Covers all 72 guides in thorough detail with full code replication.*

- **Weeks 1–2 (Days 1–14): JVM Internals & Memory Architecture**
  - Days 1–3: Files 01–03 (JVM Architecture, Classloading, Memory Layout & Object Headers)
  - Days 4–7: Files 04–05 (GC Algorithms, Card Tables, G1 vs ZGC vs Shenandoah, Tuning Flags)
  - Days 8–10: Files 06–07 (JIT Compilation, Tiered Compiling, Intrinsics, JFR, `jcmd`, Memory Leaks)
  - Days 11–14: Files 08–09 (Performance Playbook, Top 10 Anti-patterns, FFM API, `Unsafe` migration)
- **Weeks 3–4 (Days 15–28): Language Nuances & Advanced Generics**
  - Days 15–18: Files 10–13 (Numeric Promotion, Strings & Deduplication, Arrays, Initialization Order)
  - Days 19–22: Files 14–18 (Polymorphism, Overload Resolution 3 Phases, Interfaces, Enums)
  - Days 23–25: Files 19–21 (Records, Sealed Types, Pattern Matching, JPMS Modules, Object Contracts)
  - Days 26–28: Files 22–27 (Generics Type Erasure, Bridge Methods, PECS, Exceptions, Annotations, Proxies)
- **Weeks 5–6 (Days 29–42): Collections, Functional APIs & Modern Java**
  - Days 29–32: Files 28–31 (Collections Complexity, `ArrayList` vs `LinkedList`, `HashMap` Bit-Spreading, `ConcurrentHashMap`)
  - Days 33–35: Files 32–35 (PriorityQueue, Deques, Sequenced Collections, Custom Collections & Hash Keys)
  - Days 36–39: Files 36–38 (Lambdas Compilation via `invokedynamic`, Streams Pipeline Fusion, Custom Collectors)
  - Days 40–42: Files 39–40 (Optional Anti-patterns, `java.time` Pitfalls & DST)
- **Weeks 7–8 (Days 43–56): Deep Concurrency & Multithreading**
  - Days 43–45: Files 41–43 (Thread Lifecycles, Object Monitors & Lock Inflation, JMM, Memory Barriers & Happens-Before)
  - Days 46–48: Files 44–46 (Locks & Conditions, AQS, Atomics & CAS, Lock-Free Stacks, `ThreadPoolExecutor` Sizing)
  - Days 49–51: Files 47–49 (CompletableFuture Pipelines, BlockingQueues, Synchronizers)
  - Days 52–54: Files 50–52 (ForkJoin Work-Stealing, Virtual Threads & Continuation Pinning, Deadlocks Forensics)
  - Days 55–56: Files 53–54 (Concurrency Patterns & Worked Scenarios: Rate Limiters, Blocking Queue, LRU)
- **Weeks 9–10 (Days 57–60): IO, Security, Engineering Practices & Drills**
  - Days 57–58: Files 55–60 (NIO Channels, Zero-Copy, Serialization Filters, JDBC Isolation, Java 8-25 Evolution)
  - Days 59–60: Files 61–63 (Design Patterns & Thread-Safety, Effective Java, JMH Rigor)
  - Days 61–64: Files 64–66 (DSA Collection Idioms, LLD Systems, 5 Worked Machine-Coding Solutions)
  - Days 65–67: Files 67–68 (100+ Tricky Output Puzzles, 40+ Production Incident Scenarios)
  - Days 68–70: Files 69–72 (Leadership STAR Stories, 300 Rapid-Fire, 8 Mock Rounds, One-Page Cheat Sheets)

---

### Track B: 30-Day Targeted Prep (Senior Java Engineer Track)
*Focused on high-frequency interview topics, deep concurrency, collections internals, and machine-coding drills.*

| Day | Modules & Topics | Files to Study |
|---|---|---|
| **Days 1–3** | JVM Architecture, Memory Layout, Compressed OOPs, GC Algorithms & Collectors | Files 01, 03, 04, 05 |
| **Days 4–5** | Diagnostics, Thread Dumps, Heap Forensics, High CPU & OOM Playbooks | Files 07, 08 |
| **Days 6–7** | Numeric Promotions, String Deduplication & Pool, Initialization Sequence | Files 10, 11, 13 |
| **Days 8–9** | Overload Resolution, Records, Sealed Hierarchies, Pattern Matching | Files 15, 19 |
| **Days 10–11** | Object Class Contracts (`equals`/`hashCode`), Generics Type Erasure & PECS | Files 21, 23 |
| **Days 12–14** | `HashMap` Internals (Treeification, Resizing), `ConcurrentHashMap`, Sequenced Collections | Files 30, 31, 34, 35 |
| **Days 15–16** | Streams Pipeline Mechanics, Custom Collectors, Parallel Streams Hazards | Files 36, 37, 38 |
| **Days 17–19** | Monitors & Lock Inflation, JMM Memory Barriers, `volatile`, Happens-Before | Files 42, 43 |
| **Days 20–22** | Locks, StampedLock, CAS & Atomics, `ThreadPoolExecutor` Sizing & Pitfalls | Files 44, 45, 46 |
| **Days 23–24** | Virtual Threads (Project Loom), Carrier Pinning, Scoped Values, Deadlocks | Files 51, 52 |
| **Days 25–26** | Concurrency Drills (Rate Limiter, Bounded Queue, LRU Cache, Coordinated Printing) | Files 54, 65 |
| **Days 27–28** | Machine-Coding Templates (Parking Lot, Elevator, File System) & Clean OOP | Files 62, 66 |
| **Days 29–30** | 100+ Tricky Output Puzzles, 40+ Incident Scenarios, Rapid-Fire 300 & Cheat Sheets | Files 67, 68, 70, 72 |

---

### Track C: 14-Day Crash Cram (Immediate Interview Track)
*High-yield topics only. Designed for candidates who have an interview in 1–2 weeks and need to maximize their score on senior core questions.*

- **Day 1: Object Layout & JVM Internals** → Files 03, 05 (Mark Word, Compressed OOPs, G1 vs ZGC differences).
- **Day 2: Production Diagnostics** → Files 07, 68 (`jstack` analysis, thread dump states, OOM types).
- **Day 3: Language Traps & Modern Features** → Files 10, 19, 21 (Autoboxing caches, Records, Pattern Matching, `equals`/`hashCode`).
- **Day 4: Advanced Generics** → File 23 (Type erasure, bridge methods, PECS).
- **Day 5: Map Internals** → Files 30, 31 (`HashMap` bit-spreading, treeification, resize race conditions, `ConcurrentHashMap`).
- **Day 6: Streams & Collectors** → Files 37, 38 (Pipeline laziness, downstream grouping, parallel stream common pool traps).
- **Day 7: JMM & Volatile** → File 43 (Visibility, instruction reordering, memory barriers, happens-before rules).
- **Day 8: Locks, Atomics & Thread Pools** → Files 44, 45, 46 (`ReentrantLock`, `StampedLock`, CAS, `ThreadPoolExecutor` parameters).
- **Day 9: Virtual Threads & Loom** → File 51 (Virtual threads, carrier scheduling, pinning on `synchronized` vs locks).
- **Day 10: Concurrency Coding Drills** → File 54 (Bounded blocking queue, token bucket rate limiter, alternate odd-even printing).
- **Day 11: Machine Coding Blueprint** → File 66 (Review the 90-minute design execution framework and the Parking Lot/Elevator code).
- **Day 12: In-Memory System Design** → File 65 (Multi-level LRU cache with TTL, In-Memory DB).
- **Day 13: 100+ Output Puzzles** → File 67 (Practice tricky evaluation order, overload precedence, exception flows).
- **Day 14: Rapid-Fire & Final Cheat Sheets** → Files 70, 72 (300 rapid-fire questions and one-page revision summaries).

---

## 4. How to Read Each Guide for Maximum Retention

1. **Read Section 4 (Key Terms in Simple Words)** first to calibrate the vocabulary.
2. **Examine Section 5 (Layered Explanation)**: Study the real-life analogy, followed by the exact JDK source mechanisms (class names, methods, bit operations).
3. **Execute the Code Examples in Section 6**: Do not merely read the code. Run the mirrored code in `examples/` and observe the exact outputs.
4. **Internalize Section 9 (Production Reality)** and **Section 10 (Trade-offs)**: This is where senior candidates differentiate themselves from mid-level engineers.
5. **Practice Section 11 (Interview Q&A Bank) Aloud**: Speak the 60-second answers aloud without looking at the text. Ensure natural, conversational delivery.
6. **Solve Section 12 (Spot the Bug)** before revealing the solutions.
