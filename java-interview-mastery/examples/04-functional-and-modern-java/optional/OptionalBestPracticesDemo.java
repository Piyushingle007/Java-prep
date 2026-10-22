package com.interview.mastery.functional;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Demonstrates Optional internals, orElse eager evaluation trap vs orElseGet lazy supplier,
 * monadic transformation (map, flatMap, filter, or), and API design best practices.
 */
public class OptionalBestPracticesDemo {

    record Address(String street, Optional<String> apartment) {}
    record User(String id, String name, Optional<Address> address) {}

    public static void main(String[] args) {
        System.out.println("=== 1. orElse Eager Evaluation vs orElseGet Lazy Supplier ===");
        AtomicInteger computeCount = new AtomicInteger(0);

        Optional<String> presentOptional = Optional.of("Existing Cached Value");

        // orElse ALWAYS executes the expression, even if the Optional is non-empty!
        String val1 = presentOptional.orElse(computeDefault(computeCount, "orElse"));
        // orElseGet executes the supplier ONLY if the Optional is empty
        String val2 = presentOptional.orElseGet(() -> computeDefault(computeCount, "orElseGet"));

        System.out.println("Result 1: " + val1);
        System.out.println("Result 2: " + val2);
        System.out.println("Side effects executed count: " + computeCount.get() + " (Only orElse triggered redundant computation!)");

        System.out.println("\n=== 2. Monadic Chaining with flatMap, filter, and or (Java 9) ===");
        User userWithApt = new User("101", "Alice", Optional.of(new Address("Market St", Optional.of("4B"))));
        User userNoApt = new User("102", "Bob", Optional.of(new Address("Mission St", Optional.empty())));
        User userNoAddress = new User("103", "Charlie", Optional.empty());

        System.out.println("Alice apt: " + extractApartment(userWithApt));
        System.out.println("Bob apt: " + extractApartment(userNoApt));
        System.out.println("Charlie apt: " + extractApartment(userNoAddress));

        // Java 9 Optional.or() provides fallback Optional without unwrapping
        Optional<String> primaryConfig = Optional.empty();
        Optional<String> secondaryConfig = Optional.of("Fallback Config");
        Optional<String> resolved = primaryConfig.or(() -> secondaryConfig);
        System.out.println("Resolved config via .or(): " + resolved.orElse("None"));

        System.out.println("\n=== 3. Stream Integration (Java 9 Optional.stream()) ===");
        List<Optional<String>> optionalList = List.of(
                Optional.of("Java"),
                Optional.empty(),
                Optional.of("Virtual Threads"),
                Optional.empty(),
                Optional.of("ZGC")
        );

        // Filter and unwrap in a single clean stream pipeline using .flatMap(Optional::stream)
        List<String> presentValues = optionalList.stream()
                .flatMap(Optional::stream)
                .toList();
        System.out.println("Unwrapped non-empty values: " + presentValues);
    }

    private static String extractApartment(User user) {
        return Optional.ofNullable(user)
                .flatMap(User::address)
                .flatMap(Address::apartment)
                .filter(apt -> !apt.isBlank())
                .orElse("No apartment specified");
    }

    private static String computeDefault(AtomicInteger counter, String caller) {
        counter.incrementAndGet();
        return "Computed Default via " + caller;
    }
}
