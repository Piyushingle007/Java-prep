package com.interview.mastery.platform;

/**
 * Demonstrates Java Version Evolution: Runtime.version() API,
 * Pattern matching for switch with Record Patterns (Java 21 LTS),
 * and Platform Architecture progression from Java 8 to 25.
 */
public class VersionEvolutionDemo {

    sealed interface Shape permits Circle, Rectangle {}
    record Circle(double radius) implements Shape {}
    record Rectangle(double width, double height) implements Shape {}

    public static void main(String[] args) {
        System.out.println("=== 1. Modern Runtime Version Inspection (Java 9+) ===");
        Runtime.Version version = Runtime.version();
        System.out.println("Running on Java Feature Version: " + version.feature());
        System.out.println("Full JVM Version Descriptor:    " + version);

        System.out.println("\n=== 2. Pattern Matching with Record Deconstruction (Java 21 LTS) ===");
        Shape shape1 = new Circle(5.0);
        Shape shape2 = new Rectangle(4.0, 6.0);

        System.out.println("Shape 1: " + describeShape(shape1));
        System.out.println("Shape 2: " + describeShape(shape2));

        System.out.println("\n=== 3. Java LTS Milestone Summary ===");
        System.out.println("Java 8:  Lambdas, Streams, java.time, CompletableFuture");
        System.out.println("Java 11: JPMS modules mature, HTTP Client, var in lambdas, ZGC preview");
        System.out.println("Java 17: Sealed classes, Records, Pattern matching, Mac M1 native port");
        System.out.println("Java 21: Virtual Threads (Loom), Generational ZGC, Sequenced Collections");
        System.out.println("Java 25: Value Objects (Valhalla), Structured Concurrency, Stream Gatherers");
    }

    private static String describeShape(Shape shape) {
        // Pattern matching for switch with record deconstruction (Java 21)
        return switch (shape) {
            case Circle(double r) -> String.format("Circle with radius %.1f (Area: %.2f)", r, Math.PI * r * r);
            case Rectangle(double w, double h) -> String.format("Rectangle with %dx%d (Area: %.2f)", (int)w, (int)h, w * h);
        };
    }
}
