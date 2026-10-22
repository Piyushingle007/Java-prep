# 66: Machine Coding Round Templates & Blueprints

## 1. Title and Metadata Block
- **Topic**: 90-Minute Machine Coding Playbook and Battle-Tested Domain Blueprints
- **Module**: `08-interview-drills`
- **Difficulty**: Staff / Lead Engineer
- **Estimated Study Time**: 90 minutes
- **Java Versions Covered**: `[Java 8]`, `[Java 17]`, `[Java 21]`, `[Java 25]`

---

## 2. Why Interviewers Ask This
Machine Coding rounds (popularized by Flipkart, Uber, Swiggy, Cred, PhonePe, Grab) are the ultimate test of a senior engineer's craftsmanship. You are given an ambiguous problem statement and **90 minutes** to produce a fully functioning, cleanly architected, object-oriented, thread-safe Java application:
1. **Speed & Structure**: Can you set up domain models, services, strategies, and in-memory stores without getting bogged down in boilerplate?
2. **SOLID & Extensibility**: Can you add a new business requirement (e.g., dynamic pricing, VIP parking spots, percentage expense splits) in 5 minutes by adding a new class without modifying existing code?
3. **Concurrency & Thread Safety**: Does your system handle concurrent bookings or spot allocations without double-booking?
4. **Demonstrable Code**: Does it compile cleanly, execute with clear console output, and handle edge cases gracefully?

---

## 3. The 90-Minute Machine Coding Playbook

```
+---------------------------------------------------------------------------------+
| 00:00 - 00:15 | Step 1: Requirements Clarification, Edge Cases, Domain Schema   |
| 00:15 - 00:30 | Step 2: Core Domain Entities & In-Memory Data Store             |
| 00:30 - 01:05 | Step 3: Service Layer & Pluggable Strategy Pattern              |
| 01:05 - 01:20 | Step 4: Concurrency Hardening (Locks, Atomic State, Validations)|
| 01:20 - 01:30 | Step 5: Main Driver Execution & Unit Tests Demo                 |
+---------------------------------------------------------------------------------+
```

### Golden Rules of Machine Coding:
1. **Single Package / Clean Hierarchy**: Do not over-complicate with 10 Gradle sub-projects. Keep code organized in intuitive layers: `model`, `strategy`, `service`, `repository`.
2. **Never Hardcode Strategies**: Always define interfaces for business rules (`FeeStrategy`, `ParkingStrategy`, `SplitStrategy`, `SeatLockStrategy`).
3. **Fail Fast with Exceptions**: Validate inputs at service boundaries; throw `IllegalArgumentException` or domain-specific exceptions.
4. **Keep Main Driver Working Throughout**: Add features incrementally so you always have working runnable code if time runs out.

---

### The 4-Layer Machine Coding Architecture Pattern

Under tight 60–90 minute constraints, do not over-engineer with full CQRS or external Spring frameworks. Adhere strictly to the lean, idiomatic 4-layer in-memory pattern:

```
┌────────────────────────────────────────────────────────┐
│                   Driver / CLI / Main                  │
│       (Parses input, orchestrates commands, logs)      │
└──────────────────────────┬─────────────────────────────┘
                           │ calls
┌──────────────────────────▼─────────────────────────────┐
│                     Service Layer                      │
│   (Business workflows, transaction orchestration)      │
└──────────────┬──────────────────────────┬──────────────┘
               │ uses                     │ delegates to
┌──────────────▼──────────────┐ ┌─────────▼──────────────┐
│     In-Memory Repository    │ │    Strategy / Engine   │
│ (Concurrent data structures)│ │ (Polymorphic algorithms│
└──────────────┬──────────────┘ └────────────────────────┘
               │ stores
┌──────────────▼──────────────┐
│         Domain Models       │
│(Entities, Enums, Value Types)
└─────────────────────────────┘
```

1. **Domain Models**: Immutable value objects (`record`), stateful entities with private fields, and well-defined enums. Entities encapsulate their own internal state validations (e.g., `ParkingSpot.park()`, `ParkingSpot.vacate()`).
2. **Repositories**: Thread-safe in-memory collections (`ConcurrentHashMap`, `CopyOnWriteArrayList`, `PriorityBlockingQueue`) simulating persistence with clear CRUD semantics (`findById`, `save`, `findAll`).
3. **Strategies / Policies**: Polymorphic interfaces representing business rules that are likely to change (e.g., `ParkingFeeStrategy`, `RateLimitStrategy`, `SlotAssignmentStrategy`).
4. **Service Facade**: Orchestrates interactions between repositories and strategies, enforcing transaction invariants and business error handling.

---

### Architectural Sequence: Multi-Strategy Machine Coding Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant Service as ParkingLotService
    participant Registry as StrategyRegistry
    participant Strategy as ParkingStrategy (e.g. NearestFloor)
    participant Repo as SpotRepository (ConcurrentHashMap)

    Client->>Service: parkVehicle(licensePlate, CAR)
    Service->>Registry: getStrategy("NEAREST_FIRST")
    Registry-->>Service: NearestSpotStrategy instance
    Service->>Repo: findAvailableSpots(SpotType.COMPACT)
    Repo-->>Service: List<ParkingSpot>
    Service->>Strategy: selectSpot(availableSpots, CAR)
    Strategy-->>Service: Selected Spot (F1-C1)
    Service->>Repo: lockAndAssign(spotId, vehicle)
    Note over Repo: Thread-safe atomic assignment
    Service-->>Client: Ticket[ticketId="TCK-101", spot="F1-C1"]
```

---

### Clean Architecture Object Class Diagram

```mermaid
classDiagram
    class ParkingLotService {
        -SpotRepository spotRepository
        -TicketRepository ticketRepository
        -ParkingStrategy parkingStrategy
        -FeeStrategy feeStrategy
        +Ticket park(Vehicle vehicle)
        +double unpark(String ticketId)
    }

    class ParkingStrategy {
        <<interface>>
        +Optional~ParkingSpot~ findSpot(List~ParkingSpot~ spots, VehicleType type)
    }

    class FeeStrategy {
        <<interface>>
        +double calculateFee(Ticket ticket, Instant exitTime)
    }

    class ParkingSpot {
        -String spotId
        -int floor
        -SpotType type
        -boolean occupied
        -ReentrantLock lock
        +boolean tryOccupy(Vehicle vehicle)
        +void vacate()
    }

    ParkingLotService --> ParkingStrategy : delegates allocation
    ParkingLotService --> FeeStrategy : delegates calculation
    ParkingLotService --> ParkingSpot : manages state
```

---

### 90-Minute Time-Boxing Execution Matrix

| Time Window | Phase | Senior Focus & Deliverables | Trap to Avoid |
|---|---|---|---|
| **00:00 - 00:15** | **Requirements & Modeling** | Clarify scope, define enums, records, entities, and strategy interfaces. | Starting to code business logic before models are agreed. |
| **00:15 - 00:35** | **Data Store & Strategy** | Implement thread-safe repositories (`ConcurrentHashMap`) and primary strategy. | Writing mock databases or premature microservices. |
| **00:35 - 01:10** | **Service Layer & Orchestration** | Implement happy path in service facade, wire strategies via constructor DI. | Getting stuck on corner-case algorithms; finish happy path first! |
| **01:10 - 01:25** | **Driver & Verification** | Build rich `main()` driver demonstrating all requirements and printing clean outputs. | Having code that compiles but cannot be demoed. |
| **01:25 - 01:30** | **Concurrency & Polish** | Add validation, check thread safety edge cases, explain extension points. | Rewriting architecture in the last 5 minutes. |

---

## 4. Top 5 Classic Machine Coding Blueprints

### Blueprint 1: Multi-Floor Parking Lot
- **Entities**: `Vehicle`, `VehicleType`, `ParkingSpot`, `SpotType`, `Floor`, `Ticket`.
- **Strategies**: `ParkingStrategy` (Nearest spot, Random, VIP), `FeeStrategy` (Flat, Hourly, Vehicle-based).
- **Concurrency**: Thread-safe spot assignment with `ReentrantLock` per spot.

### Blueprint 2: Splitwise / Expense Sharing App
- **Entities**: `User`, `Expense`, `ExpenseType` (`EQUAL`, `EXACT`, `PERCENT`), `Split`.
- **Core Algorithm**: Balance Sheet (`Map<User, Map<User, Double>>`).
- **Debt Simplification**: Greedy minimum cash flow algorithm using min/max net-balance heaps.

### Blueprint 3: Snake & Ladder Game
- **Entities**: `Board`, `Snake`, `Ladder`, `Player`, `Dice`.
- **Game Loop**: `Queue<Player>` round-robin turns, roll dice, calculate target square, check snake/ladder jumps, declare winner on exact 100.

### Blueprint 4: Movie Ticket Booking System (BookMyShow)
- **Entities**: `Cinema`, `Screen`, `Seat`, `Show`, `Booking`, `Payment`.
- **Concurrency Critical**: Temporary seat locking with timeout (e.g., 5-minute lock). Use a `DelayQueue` or timestamp check to prevent double-booking.

### Blueprint 5: In-Memory Message Queue (Kafka Clone)
- **Entities**: `Topic`, `Message`, `ConsumerGroup`, `Consumer`, `Subscription`.
- **Concurrency**: Offsets tracked per consumer group. Ring-buffer or `List<Message>` storage.

---

## 5. Code Examples and Verified Output

Source mirrored in [MachineCodingParkingLotDemo.java](file:///Volumes/SSD%20SN770/piyush/Documents/GitHub/Java%20prep/java-interview-mastery/examples/08-interview-drills/machinecoding/MachineCodingParkingLotDemo.java).

```java
package com.interview.mastery.drills;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

public class MachineCodingParkingLotDemo {

    public enum VehicleType { MOTORCYCLE, CAR, TRUCK }
    public enum SpotType {
        SMALL, COMPACT, LARGE;

        public boolean canFit(VehicleType vehicle) {
            return switch (vehicle) {
                case MOTORCYCLE -> true;
                case CAR -> this == COMPACT || this == LARGE;
                case TRUCK -> this == LARGE;
            };
        }
    }

    public record Vehicle(String licensePlate, VehicleType type) {}

    public static class ParkingSpot {
        private final String spotId;
        private final int floor;
        private final SpotType spotType;
        private volatile Vehicle currentVehicle;
        private final ReentrantLock lock = new ReentrantLock();

        public ParkingSpot(String spotId, int floor, SpotType spotType) {
            this.spotId = spotId;
            this.floor = floor;
            this.spotType = spotType;
        }

        public boolean isAvailable() { return currentVehicle == null; }
        public SpotType getSpotType() { return spotType; }
        public String getSpotId() { return spotId; }

        public boolean assignVehicle(Vehicle vehicle) {
            lock.lock();
            try {
                if (currentVehicle == null && spotType.canFit(vehicle.type())) {
                    currentVehicle = vehicle;
                    return true;
                }
                return false;
            } finally {
                lock.unlock();
            }
        }

        public void vacate() {
            lock.lock();
            try {
                currentVehicle = null;
            } finally {
                lock.unlock();
            }
        }
    }

    public record Ticket(String ticketId, String licensePlate, ParkingSpot spot, Instant issuedAt) {}

    public interface ParkingStrategy {
        Optional<ParkingSpot> findSpot(List<ParkingSpot> spots, Vehicle vehicle);
    }

    public static class NaturalOrderParkingStrategy implements ParkingStrategy {
        @Override
        public Optional<ParkingSpot> findSpot(List<ParkingSpot> spots, Vehicle vehicle) {
            return spots.stream()
                    .filter(ParkingSpot::isAvailable)
                    .filter(s -> s.getSpotType().canFit(vehicle.type()))
                    .findFirst();
        }
    }

    public interface FeeStrategy {
        double calculateFee(Ticket ticket, Instant exitTime);
    }

    public static class HourlyFeeStrategy implements FeeStrategy {
        @Override
        public double calculateFee(Ticket ticket, Instant exitTime) {
            long hours = Math.max(1, Duration.between(ticket.issuedAt(), exitTime).toHours());
            return switch (ticket.spot().getSpotType()) {
                case SMALL -> hours * 10.0;
                case COMPACT -> hours * 20.0;
                case LARGE -> hours * 50.0;
            };
        }
    }

    public static class ParkingLot {
        private final List<ParkingSpot> spots = new ArrayList<>();
        private final Map<String, Ticket> activeTickets = new ConcurrentHashMap<>();
        private final ParkingStrategy parkingStrategy;
        private final FeeStrategy feeStrategy;

        public ParkingLot(ParkingStrategy parkingStrategy, FeeStrategy feeStrategy) {
            this.parkingStrategy = Objects.requireNonNull(parkingStrategy);
            this.feeStrategy = Objects.requireNonNull(feeStrategy);
        }

        public void addSpot(ParkingSpot spot) {
            spots.add(spot);
        }

        public Ticket park(Vehicle vehicle) {
            Optional<ParkingSpot> spotOpt = parkingStrategy.findSpot(spots, vehicle);
            if (spotOpt.isEmpty()) {
                throw new IllegalStateException("Parking lot full for vehicle type: " + vehicle.type());
            }
            ParkingSpot spot = spotOpt.get();
            if (spot.assignVehicle(vehicle)) {
                String ticketId = "TKT-" + System.nanoTime();
                Ticket ticket = new Ticket(ticketId, vehicle.licensePlate(), spot, Instant.now());
                activeTickets.put(ticketId, ticket);
                return ticket;
            }
            throw new IllegalStateException("Failed to acquire spot due to concurrent lock");
        }

        public double unpark(String ticketId) {
            Ticket ticket = activeTickets.remove(ticketId);
            if (ticket == null) {
                throw new IllegalArgumentException("Invalid ticket ID: " + ticketId);
            }
            ticket.spot().vacate();
            return feeStrategy.calculateFee(ticket, Instant.now().plus(Duration.ofHours(2)));
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 90-Minute Machine Coding: Parking Lot System ===");
        ParkingLot lot = new ParkingLot(new NaturalOrderParkingStrategy(), new HourlyFeeStrategy());

        lot.addSpot(new ParkingSpot("F1-S1", 1, SpotType.SMALL));
        lot.addSpot(new ParkingSpot("F1-C1", 1, SpotType.COMPACT));
        lot.addSpot(new ParkingSpot("F1-L1", 1, SpotType.LARGE));

        Vehicle bike = new Vehicle("KA-01-BK-9999", VehicleType.MOTORCYCLE);
        Ticket bikeTicket = lot.park(bike);
        System.out.println("Parked Motorcycle: " + bike.licensePlate() + " at spot " + bikeTicket.spot().getSpotId());

        Vehicle car = new Vehicle("KA-02-CR-1234", VehicleType.CAR);
        Ticket carTicket = lot.park(car);
        System.out.println("Parked Car: " + car.licensePlate() + " at spot " + carTicket.spot().getSpotId());

        double fee = lot.unpark(carTicket.ticketId());
        System.out.printf("Unparked Car: %s. Total Fee Charged: $%.2f%n", car.licensePlate(), fee);

        Vehicle car2 = new Vehicle("DL-03-XY-5678", VehicleType.CAR);
        Ticket carTicket2 = lot.park(car2);
        System.out.println("Parked Second Car: " + car2.licensePlate() + " at reassigned spot " + carTicket2.spot().getSpotId());
    }
}
```

### Verified Real Output
```text
=== 90-Minute Machine Coding: Parking Lot System ===
Parked Motorcycle: KA-01-BK-9999 at spot F1-S1
Parked Car: KA-02-CR-1234 at spot F1-C1
Unparked Car: KA-02-CR-1234. Total Fee Charged: $40.00
Parked Second Car: DL-03-XY-5678 at reassigned spot F1-C1
```

---

## 6. Interview Q&A Bank (15 Questions)

### Warm-Up (Questions 1–4)
1. **What is the primary evaluation criteria in a 90-minute machine-coding interview?**
   - *Spoken Answer (60s)*: "Interviewers evaluate clean object-oriented domain modeling, adherence to SOLID principles, proper separation of concerns (entities, services, strategies), code readability, error handling, thread safety, and whether you deliver a working, demo-able end-to-end implementation within the time limit."

2. **Why should you use the Strategy pattern for fee calculations or slot allocations?**
   - *Spoken Answer (60s)*: "Interviewers almost always introduce a curveball requirement in the last 15 minutes, such as 'Now add peak-hour surge pricing' or 'Allocate the spot closest to the elevator'. With the Strategy pattern, you satisfy the requirement by creating one new class implementing the interface without touching any existing code."

3. **How do you manage in-memory state without a database?**
   - *Spoken Answer (60s)*: "Use an in-memory repository layer backed by thread-safe collections like `ConcurrentHashMap`. Use atomic counters (`AtomicLong` or `UUID`) to generate unique entity IDs."

4. **What is the danger of writing business logic inside domain entities?**
   - *Spoken Answer (60s)*: "Entities should hold state and invariant validations. Putting orchestration, multi-entity coordination, or payment processing inside entities leads to God Classes and tightly coupled code that violates the Single Responsibility Principle."

### Intermediate (Questions 5–10)
5. **How do you prevent race conditions when two users try to book the exact same movie seat concurrently?**
   - *Spoken Answer (60s)*: "Use fine-grained locking on the seat object or an atomic state transition using CAS. A `Seat` can maintain a state machine (`AVAILABLE -> LOCKED -> BOOKED`). When a user selects a seat, attempt an atomic CAS operation to transition state from `AVAILABLE` to `LOCKED` with an expiration timestamp."

6. **How would you implement temporary seat locks that expire after 10 minutes if payment is not completed?**
   - *Spoken Answer (60s)*: "Maintain a `DelayQueue<SeatLock>` containing locked seat references and expiration timestamps. A background worker drains expired items and resets the seat status to `AVAILABLE`. Alternatively, check the lock timestamp lazily whenever another user attempts to inspect or lock the seat."

7. **How do you design the Splitwise balance sheet to track debts between users?**
   - *Spoken Answer (60s)*: "Maintain a nested map: `Map<String, Map<String, Double>> balances`, representing `balances.get(userA).get(userB) = amount` (User A owes User B). When User A pays for User B, update the reciprocal balance `userB -> userA`."

8. **How does the debt simplification algorithm work in an expense-sharing system?**
   - *Spoken Answer (60s)*: "First, compute the net balance for each user (total credited minus total debited). Separate users into net creditors and net debtors. Greedily match the largest debtor with the largest creditor, settling the minimum of the two amounts. This reduces an $O(N^2)$ debt graph to at most $N - 1$ transactions."

9. **In the Snake and Ladder game, how do you handle rolling a 6?**
   - *Spoken Answer (60s)*: "Encapsulate the turn logic in the game service. If the player rolls a 6, they get another roll. Maintain a consecutive sixes counter; if they roll three consecutive sixes, cancel the turn."

10. **How do you handle pagination and filtering in an in-memory repository?**
    - *Spoken Answer (60s)*: "Use the Java Streams API: `stream().filter(predicate).skip(offset).limit(limit).toList()`. For sorted results, pass a `Comparator`."

### Senior/Staff (Questions 11–15)
11. **How do you structure your code during a machine coding round to ensure you finish on time?**
    - *Spoken Answer (60s)*: "Spend the first 15 minutes drafting interfaces, enums, and domain entities on paper or in comments. Spend the next 45 minutes implementing the core happy-path flow end-to-end with a runnable `main()` driver. Spend the remaining 30 minutes adding concurrency controls, input validation, edge cases, and unit tests."

12. **What design pattern is best for implementing undo/redo in a collaborative editor machine coding problem?**
    - *Spoken Answer (60s)*: "The Command pattern. Encapsulate each edit operation as a `Command` object with `execute()` and `undo()` methods. Store executed commands in an `ArrayDeque` undo stack and undone commands in a redo stack."

13. **How do you handle graceful degradation when an in-memory queue reaches maximum capacity?**
    - *Spoken Answer (60s)*: "Implement explicit saturation policies: Reject (throw exception), CallerRuns (execute on calling thread), DropOldest (evict head), or SilentDrop. Document the trade-offs to the interviewer."

14. **How do you make an in-memory cache observable during a machine coding interview?**
    - *Spoken Answer (60s)*: "Expose atomic counters for cache hits, misses, evictions, and request counts (`LongAdder`). Provide a `getStats()` method that returns a `CacheStats` record."

15. **How should exceptions be handled across layers in a machine-coding problem?**
    - *Spoken Answer (60s)*: "Define a clean domain exception hierarchy (`ParkingLotException` with subclasses `SpotNotFoundException`, `InvalidTicketException`). Validate inputs early in services and let the `main` driver catch exceptions and print clean error messages."

16. **How do you handle currency splits in Splitwise without floating-point precision loss and penny rounding anomalies?**
    - *Spoken Answer (60s)*: "Never use `float` or `double` for monetary computations. Use `BigDecimal` with 2 decimal places and `RoundingMode.HALF_EVEN` or scale in integer cents (`long amountInCents`). When dividing an uneven bill (e.g., \$100 divided equally among 3 users: \$33.33 each), there is a 1-cent rounding residue (\$0.01). Calculate base share via integer division, compute the remainder `total - (share * count)`, and allocate the 1-cent residue to the payer or the first participant in the split list to ensure the sum of splits equals the exact bill total."

17. **Why does mutating an object's sorting field while it resides in a `PriorityQueue` corrupt heap ordering, and how do you design immutable keys for machine coding?**
    - *Spoken Answer (60s)*: "`PriorityQueue` maintains its binary min-heap property only when elements are inserted (`offer`) or removed (`poll`). If you insert an object and subsequently modify a mutable field used in its `compareTo()` or comparator, the queue has no notification or listener mechanism to re-heapify its internal array. The heap structure becomes corrupted, causing `.poll()` to return elements in an invalid order. In machine coding, always make entity sorting keys and record identifiers immutable (`final` fields or Java `record`), or remove the element from the queue before mutating and re-insert it."

---

## 7. Spot the Bug / Predict the Output

### Snippet 1
```java
public class MachineCodingAtomicComputePuzzle {
    public static void main(String[] args) throws InterruptedException {
        ConcurrentHashMap<String, Integer> cache = new ConcurrentHashMap<>();
        AtomicInteger computeCount = new AtomicInteger(0);

        ExecutorService executor = Executors.newFixedThreadPool(4);
        for (int i = 0; i < 4; i++) {
            executor.submit(() -> {
                cache.computeIfAbsent("rate_limit_bucket", k -> computeCount.incrementAndGet());
            });
        }

        executor.shutdown();
        executor.awaitTermination(3, TimeUnit.SECONDS);

        System.out.println("Compute Count: " + computeCount.get());
        System.out.println("Stored Value: " + cache.get("rate_limit_bucket"));
    }
}
```
**Question**: What is printed, and why is `computeIfAbsent()` preferred over `if (!map.containsKey())` in machine coding?
<details><summary>Solution</summary>
**Output**:
```text
Compute Count: 1
Stored Value: 1
```
**Explanation**: `ConcurrentHashMap.computeIfAbsent()` guarantees that the computation lambda runs atomically per key. Even with 4 concurrent threads hitting an uninitialized key simultaneously, the mapping function is executed exactly once. In contrast, `if (!map.containsKey()) map.put(...)` is a compound check-then-act anti-pattern that creates race conditions.
</details>

---

### Snippet 2
```java
public class RecordRepositoryKeyPuzzle {
    public record VehiclePlate(String state, String number) {}

    public static void main(String[] args) {
        Map<VehiclePlate, String> registry = new HashMap<>();

        VehiclePlate p1 = new VehiclePlate("KA", "01-1234");
        VehiclePlate p2 = new VehiclePlate("KA", "01-1234");

        registry.put(p1, "SPOT-1");
        registry.put(p2, "SPOT-2");

        System.out.println("Registry size: " + registry.size());
        System.out.println("Assigned spot: " + registry.get(new VehiclePlate("KA", "01-1234")));
    }
}
```
**Question**: What is printed, and why are Java `record`s ideal for repository keys in machine coding?
<details><summary>Solution</summary>
**Output**:
```text
Registry size: 1
Assigned spot: SPOT-2
```
**Explanation**: Java records automatically generate value-based implementations for `equals()` and `hashCode()` based on their components. Because `p1` and `p2` have identical state, `p1.equals(p2)` is `true` and their hash codes match. Inserting `p2` safely updates the existing key rather than creating a duplicate entry, eliminating 40 lines of manual `equals`/`hashCode` boilerplate under timed interview pressure.
</details>

---

### Snippet 3
```java
public class PriorityQueueMutationTrap {
    static class Slot implements Comparable<Slot> {
        int id;
        Slot(int id) { this.id = id; }
        @Override public int compareTo(Slot o) { return Integer.compare(this.id, o.id); }
    }

    public static void main(String[] args) {
        PriorityQueue<Slot> pq = new PriorityQueue<>();
        Slot s1 = new Slot(10);
        Slot s2 = new Slot(5);
        pq.add(s1);
        pq.add(s2);

        // Mutating key while inside the heap!
        s1.id = 1;

        System.out.println("First polled ID: " + pq.poll().id);
    }
}
```
**Question**: What is printed, and why does mutating `s1.id = 1` fail to make it the top element?
<details><summary>Solution</summary>
**Output**: `First polled ID: 5`
**Explanation**: When `s1` (10) and `s2` (5) were added, the min-heap placed `s2` (5) at root position `queue[0]`. Modifying `s1.id = 1` afterwards does **not** trigger any re-heapify operation. The root remains `s2` (5), so `.poll()` erroneously returns 5 instead of 1! Sorting properties of objects inside priority queues must remain strictly immutable.
</details>

---

## 8. Revision Box

### Core Principles Summary
- Follow the 90-minute rule: 15m domain design -> 30m core entities & stores -> 20m services & strategies -> 15m concurrency -> 10m tests.
- Always use the Strategy pattern for fee rules, allocation algorithms, and split logic.
- Domain models store data and invariants; Services coordinate workflows.
- Back in-memory storage with `ConcurrentHashMap` and use `ReentrantLock` for fine-grained resource locks.
- Always keep a runnable `main()` method working at all stages of the interview.

### 10-Item Rapid Recall Checklist

1. [ ] **4-Layer Separation**: Structure code as `model`, `repository`, `strategy`, and `service` to ensure clean separation of concerns.
2. [ ] **Strategy Pattern**: Define interfaces for all business policies (`FeeStrategy`, `AllocationStrategy`, `SplitStrategy`) to satisfy the Open-Closed Principle.
3. [ ] **Immutable Records**: Use Java `record`s for value objects, commands, events, and repository keys to get automatic `equals`/`hashCode` and immutability.
4. [ ] **Atomic Map Operations**: Never use `if (!map.containsKey()) map.put()`; always use `computeIfAbsent()` or `putIfAbsent()` for thread-safe in-memory caching.
5. [ ] **Fine-Grained Spot Locking**: Lock individual resources (e.g. `spot.tryLock()`) rather than synchronizing the entire parking lot or cinema hall service.
6. [ ] **Money Precision**: Use `BigDecimal` with explicit rounding or integer cents (`long`) for financial splits; never use `float` or `double`.
7. [ ] **Heap Immutability**: Never mutate fields used by `compareTo()` while an object resides inside a `PriorityQueue` or `TreeSet`.
8. [ ] **Defensive Return**: Return `List.copyOf()` or unmodifiable views from repository queries to prevent callers from corrupting internal store state.
9. [ ] **Domain Exceptions**: Define custom exception classes (`InvalidTicketException`, `SpotExhaustedException`) and validate inputs at service boundaries.
10. [ ] **End-to-End Demo**: Always reserve the final 15 minutes to run a rich `main()` driver with clean, verified console output demonstrating all requirements.

---

## 9. Sources
- Martin Fowler: *Patterns of Enterprise Application Architecture*.
- Joshua Bloch: *Effective Java* 3rd Ed. — Items 17, 18, 50, 79.
- Erich Gamma et al.: *Design Patterns (GoF)*.
