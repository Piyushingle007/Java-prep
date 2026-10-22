package com.interview.mastery.nested;

import java.lang.reflect.Field;

/**
 * Demonstrates static nested classes vs non-static inner classes, the hidden
 * outer this$0 reference memory leak, and local/anonymous classes.
 */
public class NestedClassesDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Static Nested Class (Independent) ===");
        OuterClass.StaticNested nested = new OuterClass.StaticNested();
        nested.display();

        System.out.println("\n=== 2. Non-Static Inner Class (Holds Outer Reference) ===");
        OuterClass outer = new OuterClass("OUTER_PAYLOAD_100MB");
        OuterClass.InnerClass inner = outer.new InnerClass();
        inner.display();

        System.out.println("\n=== 3. Reflection Proof of Hidden this$0 Pointer ===");
        inspectHiddenOuterReference(inner);

        System.out.println("\n=== 4. Local Class Capturing Effectively Final Variable ===");
        outer.demonstrateLocalClass(42);
    }

    private static void inspectHiddenOuterReference(Object innerInstance) {
        Class<?> clazz = innerInstance.getClass();
        System.out.println("Fields inside inner class " + clazz.getSimpleName() + ":");
        for (Field f : clazz.getDeclaredFields()) {
            f.setAccessible(true);
            try {
                System.out.println(" - Field name: " + f.getName() 
                        + ", type: " + f.getType().getSimpleName() 
                        + ", value: " + f.get(innerInstance));
            } catch (IllegalAccessException e) {
                System.out.println("Could not access: " + f.getName());
            }
        }
        System.out.println("Memory Leak Trap: As long as InnerClass is referenced, OuterClass cannot be GC-ed!");
    }
}

class OuterClass {
    private final String outerSecret;

    public OuterClass(String secret) {
        this.outerSecret = secret;
    }

    // 1. Static Nested Class: NO reference to OuterClass instance
    public static class StaticNested {
        public void display() {
            System.out.println("StaticNested: Can only access outer static members. Does NOT retain outer instance.");
        }
    }

    // 2. Non-Static Inner Class: Retains hidden 'this$0' pointer to OuterClass
    public class InnerClass {
        public void display() {
            // Direct access to outer private field:
            System.out.println("InnerClass accessing outerSecret: " + outerSecret);
        }

        @Override
        public String toString() {
            return "InnerClassInstance[outerSecret=" + outerSecret + "]";
        }
    }

    // 4. Local Class inside a method
    public void demonstrateLocalClass(final int baseValue) {
        int effectivelyFinalMultiplier = 10; // Not explicitly final, but effectively final

        class LocalCalculator {
            int compute() {
                // Captures method parameters and local variables:
                return baseValue * effectivelyFinalMultiplier;
            }
        }

        LocalCalculator calc = new LocalCalculator();
        System.out.println("LocalCalculator computed result: " + calc.compute());
    }
}
