package com.interview.mastery.drills;

/**
 * Demonstrates Classic Java Output Puzzles and JVM Runtime Edge Cases:
 * 1. Integer cache [-128, 127] and String literal interning.
 * 2. Overload resolution priority: Widening beats Boxing, Boxing beats Varargs.
 * 3. Finally block return masking.
 * 4. Static vs Instance initialization order.
 */
public class TrickyOutputPuzzlesDemo {

    // 1. Overload Resolution Rules (JLS §15.12.2)
    static class OverloadDemo {
        static String test(long l) { return "Widening (long)"; }
        static String test(Integer i) { return "Boxing (Integer)"; }
        static String test(int... v) { return "Varargs (int...)"; }
    }

    // 2. Finally block masking
    public static int finallyTrap() {
        try {
            return 10;
        } finally {
            return 20; // Silently masks try block return and discards exceptions!
        }
    }

    // 3. Static and Instance Initialization Hierarchy
    static class Parent {
        static { System.out.println("  1. Parent static block"); }
        { System.out.println("  3. Parent instance init block"); }
        Parent() { System.out.println("  4. Parent constructor"); }
    }

    static class Child extends Parent {
        static { System.out.println("  2. Child static block"); }
        { System.out.println("  5. Child instance init block"); }
        Child() { System.out.println("  6. Child constructor"); }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Integer Cache and String Pool ===");
        Integer a = 127, b = 127;
        Integer c = 128, d = 128;
        System.out.println("127 == 127 (cached): " + (a == b));
        System.out.println("128 == 128 (heap new): " + (c == d));

        String s1 = "Java";
        String s2 = new String("Java");
        String s3 = s2.intern();
        System.out.println("s1 == s2: " + (s1 == s2));
        System.out.println("s1 == s3 (interned): " + (s1 == s3));

        System.out.println("\n=== 2. Overload Resolution Priority ===");
        int val = 42;
        // JLS 15.12.2: Phase 1 (no boxing/varargs) prefers widening int -> long over boxing int -> Integer
        System.out.println("test(42): " + OverloadDemo.test(val));

        System.out.println("\n=== 3. Finally Block Return Value Masking ===");
        System.out.println("finallyTrap() returned: " + finallyTrap());

        System.out.println("\n=== 4. Static vs Instance Initialization Order ===");
        new Child();
    }
}
