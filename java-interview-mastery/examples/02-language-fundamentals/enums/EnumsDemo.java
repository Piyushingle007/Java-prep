package com.interview.mastery.enums;

import java.util.EnumMap;
import java.util.EnumSet;

/**
 * Demonstrates advanced Java Enums: constant-specific methods, strategy enum
 * pattern, EnumSet bitmask performance, and the values() array clone pitfall.
 */
public class EnumsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Constant-Specific Method Bodies ===");
        double x = 20.0;
        double y = 4.0;
        for (Operation op : Operation.values()) {
            System.out.printf("%.1f %s %.1f = %.1f%n", x, op.getSymbol(), y, op.apply(x, y));
        }

        System.out.println("\n=== 2. Strategy Enum Pattern (Bloch Item 34) ===");
        double payWeekday = PayrollDay.MONDAY.pay(8.0, 25.0);
        double payWeekend = PayrollDay.SATURDAY.pay(8.0, 25.0);
        System.out.printf("Weekday 8 hrs @ $25/hr: $%.2f%n", payWeekday);
        System.out.printf("Weekend 8 hrs @ $25/hr: $%.2f (includes overtime multiplier)%n", payWeekend);

        System.out.println("\n=== 3. High-Performance EnumSet & EnumMap ===");
        testEnumCollections();

        System.out.println("\n=== 4. Performance Trap: Enum.values() Clones Array ===");
        testValuesAllocation();
    }

    private static void testEnumCollections() {
        // EnumSet is backed by a single primitive 'long' bitmask if <= 64 elements (RegularEnumSet)
        EnumSet<DayOfWeek> workdays = EnumSet.range(DayOfWeek.MONDAY, DayOfWeek.FRIDAY);
        System.out.println("Workdays EnumSet: " + workdays);
        System.out.println("Is SUNDAY a workday? " + workdays.contains(DayOfWeek.SUNDAY));

        // EnumMap is backed by a compact, flat array indexed directly by enum.ordinal()!
        EnumMap<Operation, String> opDescriptions = new EnumMap<>(Operation.class);
        opDescriptions.put(Operation.PLUS, "Arithmetic Addition");
        opDescriptions.put(Operation.MULTIPLY, "Arithmetic Multiplication");
        System.out.println("EnumMap lookup PLUS: " + opDescriptions.get(Operation.PLUS));
    }

    private static void testValuesAllocation() {
        // Every call to Enum.values() creates a FRESH clone of the underlying array to prevent callers from modifying it!
        DayOfWeek[] v1 = DayOfWeek.values();
        DayOfWeek[] v2 = DayOfWeek.values();
        System.out.println("v1 == v2 (Identical Array Identity): " + (v1 == v2)); // false!
        System.out.println("Explanation: Enum.values() allocates a new array on EVERY single invocation!");
    }
}

// 1. Constant-Specific Method Bodies
enum Operation {
    PLUS("+") {
        @Override double apply(double x, double y) { return x + y; }
    },
    MINUS("-") {
        @Override double apply(double x, double y) { return x - y; }
    },
    MULTIPLY("*") {
        @Override double apply(double x, double y) { return x * y; }
    },
    DIVIDE("/") {
        @Override double apply(double x, double y) { return x / y; }
    };

    private final String symbol;

    Operation(String symbol) {
        this.symbol = symbol;
    }

    public String getSymbol() { return symbol; }
    abstract double apply(double x, double y);
}

// 2. Strategy Enum Pattern: decouples overtime calculation from the day
enum PayrollDay {
    MONDAY(PayType.WEEKDAY),
    TUESDAY(PayType.WEEKDAY),
    WEDNESDAY(PayType.WEEKDAY),
    THURSDAY(PayType.WEEKDAY),
    FRIDAY(PayType.WEEKDAY),
    SATURDAY(PayType.WEEKEND),
    SUNDAY(PayType.WEEKEND);

    private final PayType payType;

    PayrollDay(PayType payType) {
        this.payType = payType;
    }

    public double pay(double hoursWorked, double payRate) {
        return payType.pay(hoursWorked, payRate);
    }

    // Nested Strategy Enum
    private enum PayType {
        WEEKDAY {
            @Override double overtimePay(double hours, double rate) {
                return hours <= 8.0 ? 0.0 : (hours - 8.0) * rate * 0.5;
            }
        },
        WEEKEND {
            @Override double overtimePay(double hours, double rate) {
                return hours * rate * 0.5; // Overtime on all weekend hours
            }
        };

        abstract double overtimePay(double hours, double rate);

        double pay(double hoursWorked, double payRate) {
            double basePay = hoursWorked * payRate;
            return basePay + overtimePay(hoursWorked, payRate);
        }
    }
}

enum DayOfWeek {
    MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY
}
