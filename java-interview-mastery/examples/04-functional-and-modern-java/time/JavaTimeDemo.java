package com.interview.mastery.functional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

/**
 * Demonstrates java.time API: Instant vs LocalDateTime vs ZonedDateTime,
 * Daylight Saving Time (DST) edge cases, DateTimeFormatter thread safety,
 * Period vs Duration, and testable Clock abstractions.
 */
public class JavaTimeDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Instant vs LocalDateTime vs ZonedDateTime ===");
        Instant nowUtc = Instant.now();
        System.out.println("Machine UTC Instant:       " + nowUtc);

        ZoneId nyZone = ZoneId.of("America/New_York");
        ZonedDateTime nyTime = nowUtc.atZone(nyZone);
        System.out.println("New York ZonedDateTime:    " + nyTime);

        LocalDateTime localWallClock = nyTime.toLocalDateTime();
        System.out.println("Wall-clock LocalDateTime:  " + localWallClock);

        System.out.println("\n=== 2. Daylight Saving Time (DST) Spring Forward Gap ===");
        // In New York on March 10, 2024, at 2:00 AM, clocks jump forward to 3:00 AM. 2:30 AM does not exist!
        LocalDate dstDate = LocalDate.of(2024, 3, 10);
        LocalTime nonExistentTime = LocalTime.of(2, 30);
        ZonedDateTime resolvedDst = ZonedDateTime.of(dstDate, nonExistentTime, nyZone);
        System.out.println("Requested non-existent 2:30 AM in NY -> JVM automatically adjusted to: " + resolvedDst);

        System.out.println("\n=== 3. Period (Date-based) vs Duration (Time-based) ===");
        // Period respects calendar days; Duration counts exact physical seconds
        LocalDate dayBeforeDst = LocalDate.of(2024, 3, 9);
        ZonedDateTime zdtBeforeDst = dayBeforeDst.atTime(1, 0).atZone(nyZone);

        ZonedDateTime plusOnePeriod = zdtBeforeDst.plus(Period.ofDays(1));
        ZonedDateTime plusOneDuration = zdtBeforeDst.plus(Duration.ofDays(1));

        System.out.println("Start time:                   " + zdtBeforeDst);
        System.out.println("plus Period.ofDays(1) (date): " + plusOnePeriod + " (same wall clock 1:00 AM)");
        System.out.println("plus Duration.ofDays(1) (24h):" + plusOneDuration + " (advances 24 physical hours -> 2:00 AM becomes 3:00 AM!)");

        System.out.println("\n=== 4. DateTimeFormatter Thread-Safety & Immutability ===");
        DateTimeFormatter customFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss z", Locale.US);
        String formatted = nyTime.format(customFormatter);
        System.out.println("Thread-safe formatted string: " + formatted);

        System.out.println("\n=== 5. Deterministic Unit Testing with Clock Abstraction ===");
        Instant fixedInstant = Instant.parse("2026-01-01T12:00:00Z");
        Clock mockClock = Clock.fixed(fixedInstant, ZoneOffset.UTC);

        OrderService service = new OrderService(mockClock);
        System.out.println("Order created with mock clock: " + service.createOrder().createdAt());
    }

    record Order(String id, Instant createdAt) {}

    static class OrderService {
        private final Clock clock;
        OrderService(Clock clock) { this.clock = clock; }
        Order createOrder() {
            return new Order("ORD-999", Instant.now(clock));
        }
    }
}
