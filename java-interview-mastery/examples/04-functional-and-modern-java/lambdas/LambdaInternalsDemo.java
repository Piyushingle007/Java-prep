package com.interview.mastery.functional;

import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;

/**
 * Demonstrates Lambda internals, invokedynamic compilation,
 * capturing vs non-capturing lambda allocations, and method reference types.
 */
public class LambdaInternalsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Lambda Synthetic Class & ClassLoader Inspection ===");
        // Non-capturing lambda (stateless)
        Function<String, Integer> nonCapturing = s -> s.length();
        System.out.println("Non-capturing class: " + nonCapturing.getClass().getName());
        System.out.println("Is synthetic: " + nonCapturing.getClass().isSynthetic());

        // Capturing lambda (captures local variable from enclosing scope)
        int minLength = 3;
        Predicate<String> capturing = s -> s.length() > minLength;
        System.out.println("Capturing class: " + capturing.getClass().getName());

        System.out.println("\n=== 2. Allocation & Identity Benchmark ===");
        // Non-capturing lambdas are cached by the JVM runtime / LambdaMetafactory
        Function<String, Integer> nc1 = s -> s.length();
        Function<String, Integer> nc2 = s -> s.length();
        // In OpenJDK, non-capturing lambda instances are singletons or cached
        System.out.println("Same lambda expression evaluates to identical class? "
                + (nc1.getClass() == nc2.getClass()));

        // Capturing lambdas allocate a new object on each evaluation to hold captured state
        List<Predicate<String>> capturingList = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            int threshold = i; // captured variable
            capturingList.add(s -> s.length() > threshold);
        }
        System.out.println("Capturing instances are distinct references: "
                + (capturingList.get(0) != capturingList.get(1)));

        System.out.println("\n=== 3. Four Types of Method References ===");
        // Type 1: Reference to a static method -> ContainingClass::staticMethodName
        Function<String, Integer> staticRef = Integer::parseInt;
        System.out.println("1. Static ref (Integer::parseInt): " + staticRef.apply("42"));

        // Type 2: Reference to an instance method of a particular object -> containingObject::instanceMethodName
        String prefix = "Java21";
        Predicate<String> boundInstanceRef = prefix::startsWith;
        System.out.println("2. Bound instance ref (prefix::startsWith): " + boundInstanceRef.test("Java"));

        // Type 3: Reference to an instance method of an arbitrary object -> ContainingType::methodName
        Function<String, String> unboundInstanceRef = String::toLowerCase;
        System.out.println("3. Unbound instance ref (String::toLowerCase): " + unboundInstanceRef.apply("HELLO"));

        // Type 4: Reference to a constructor -> ClassName::new
        Function<char[], String> ctorRef = String::new;
        System.out.println("4. Constructor ref (String::new): " + ctorRef.apply(new char[]{'J', 'A', 'V', 'A'}));

        System.out.println("\n=== 4. Effectively Final & Mutation Trap ===");
        int[] counter = new int[]{0}; // array container hack
        Consumer<String> mutator = str -> {
            counter[0]++; // allowed because counter reference is effectively final, though array content mutates
        };
        mutator.accept("first");
        mutator.accept("second");
        System.out.println("Counter array mutated inside lambda: " + counter[0]);
    }
}
