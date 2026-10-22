package com.interview.mastery.primitives;

import java.math.BigDecimal;

/**
 * Demonstrates Core Java primitives, wrapper caches, floating-point pitfalls,
 * arithmetic overflow, and ternary unboxing traps.
 */
public class PrimitivesAndWrappersDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. IntegerCache Boundaries ===");
        testIntegerCache();

        System.out.println("\n=== 2. Floating-Point Precision & BigDecimal ===");
        testFloatingPoint();

        System.out.println("\n=== 3. Integer Overflow vs Math.addExact ===");
        testOverflow();

        System.out.println("\n=== 4. Ternary Unboxing Traps ===");
        testTernaryUnboxing();

        System.out.println("\n=== 5. Modern Switch Expression with Yield ===");
        testSwitchExpression("PREMIUM");
        testSwitchExpression("UNKNOWN");
    }

    private static void testIntegerCache() {
        Integer a = 127;
        Integer b = 127;
        System.out.println("127 == 127 (cached): " + (a == b)); // true

        Integer c = 128;
        Integer d = 128;
        System.out.println("128 == 128 (outside cache): " + (c == d)); // false
        System.out.println("128.equals(128): " + c.equals(d)); // true
    }

    private static void testFloatingPoint() {
        double d1 = 0.1;
        double d2 = 0.2;
        double sum = d1 + d2;
        System.out.println("0.1 + 0.2 == 0.3: " + (sum == 0.3));
        System.out.printf("Exact double 0.1 + 0.2 = %.17f%n", sum);

        // Trap: new BigDecimal(double) preserves binary approximation!
        BigDecimal badDecimal = new BigDecimal(0.1);
        System.out.println("new BigDecimal(0.1): " + badDecimal);

        // Correct: BigDecimal.valueOf(double) or new BigDecimal(String)
        BigDecimal goodDecimal1 = BigDecimal.valueOf(0.1);
        BigDecimal goodDecimal2 = BigDecimal.valueOf(0.2);
        BigDecimal accurateSum = goodDecimal1.add(goodDecimal2);
        System.out.println("BigDecimal.valueOf(0.1) + BigDecimal.valueOf(0.2): " + accurateSum);
        System.out.println("accurateSum.compareTo(new BigDecimal(\"0.3\")) == 0: " 
                + (accurateSum.compareTo(new BigDecimal("0.3")) == 0));
    }

    private static void testOverflow() {
        int max = Integer.MAX_VALUE;
        int overflowed = max + 1;
        System.out.println("Integer.MAX_VALUE + 1 (silent wrap): " + overflowed);

        try {
            Math.addExact(max, 1);
        } catch (ArithmeticException ex) {
            System.out.println("Math.addExact caught expected overflow: " + ex.getMessage());
        }
    }

    private static void testTernaryUnboxing() {
        boolean condition = true;
        Integer boxedInt = 100;
        Double boxedDouble = 200.5;

        // Common interview trap: If one operand is Double and the other Integer,
        // numeric promotion forces unboxing and widening to double!
        Number result = condition ? boxedInt : boxedDouble;
        System.out.println("Ternary result type: " + result.getClass().getSimpleName() + ", value: " + result);

        // NullPointerException trap in ternary unboxing:
        Integer nullInteger = null;
        try {
            // Evaluates condition ? nullInteger.intValue() : 0.0 -> throws NPE!
            double unboxedValue = false ? 1.0 : nullInteger;
            System.out.println("Value: " + unboxedValue);
        } catch (NullPointerException npe) {
            System.out.println("Ternary produced unexpected NPE due to unboxing: " + npe);
        }
    }

    private static void testSwitchExpression(String tier) {
        int discountPercent = switch (tier) {
            case "STANDARD" -> 5;
            case "SILVER" -> 10;
            case "GOLD", "PREMIUM" -> {
                int bonus = 5;
                yield 15 + bonus; // 20%
            }
            default -> {
                System.out.println("Unrecognized tier: " + tier + ", defaulting to 0");
                yield 0;
            }
        };
        System.out.println("Tier: " + tier + " -> Discount: " + discountPercent + "%");
    }
}
