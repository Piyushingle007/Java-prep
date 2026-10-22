package com.interview.mastery.init;

/**
 * Demonstrates the exact order of class and instance initialization in Java,
 * and reproduces the dangerous anti-pattern of invoking virtual methods
 * inside a constructor.
 */
public class InitializationOrderDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. First Access: Triggers Static Class Loading & Linking ===");
        System.out.println("Main method running. Accessing Child.STATIC_CONSTANT: " + Child.STATIC_CONSTANT);

        System.out.println("\n=== 2. Creating First Instance of Child ===");
        Child c1 = new Child();

        System.out.println("\n=== 3. Creating Second Instance of Child (Static blocks won't run again) ===");
        Child c2 = new Child();

        System.out.println("\n=== 4. Virtual Method Invocation in Constructor Bug Demonstration ===");
        DangerousBase dangerous = new BrokenChild("CRITICAL_CONFIGURATION_TOKEN");
        dangerous.displayStatus();
    }
}

class Parent {
    static int parentStatic = initParentStatic();
    int parentInstance = initParentInstance();

    static {
        System.out.println("[1] Parent static block executed");
    }

    {
        System.out.println("[3] Parent instance initializer block executed");
    }

    public Parent() {
        System.out.println("[4] Parent constructor executed. parentInstance = " + parentInstance);
    }

    private static int initParentStatic() {
        System.out.println("[0] Parent static field initialized");
        return 10;
    }

    private int initParentInstance() {
        System.out.println("[2] Parent instance field initialized");
        return 20;
    }
}

class Child extends Parent {
    public static final String STATIC_CONSTANT = "COMPILE_TIME_LITERAL";
    static int childStatic = initChildStatic();
    int childInstance = initChildInstance();

    static {
        System.out.println("[1b] Child static block executed");
    }

    {
        System.out.println("[5] Child instance initializer block executed");
    }

    public Child() {
        super();
        System.out.println("[6] Child constructor executed. childInstance = " + childInstance);
    }

    private static int initChildStatic() {
        System.out.println("[0b] Child static field initialized");
        return 30;
    }

    private int initChildInstance() {
        System.out.println("[4b] Child instance field initialized");
        return 40;
    }
}

// Trap Demonstration: Calling Overridden Methods from Superclass Constructor
abstract class DangerousBase {
    public DangerousBase() {
        System.out.println("DangerousBase constructor called. Invoking virtual initConfig()...");
        initConfig(); // Virtual dispatch invokes subclass method before subclass fields initialize!
    }

    public abstract void initConfig();
    public abstract void displayStatus();
}

class BrokenChild extends DangerousBase {
    private final String configToken; // Declared final, but will be observed as null during super()!

    public BrokenChild(String token) {
        super(); // Calls DangerousBase constructor first!
        this.configToken = token;
        System.out.println("BrokenChild constructor finished. configToken assigned to: " + this.configToken);
    }

    @Override
    public void initConfig() {
        // At this moment, configToken has NOT been assigned yet! It is still null!
        System.out.println("BrokenChild.initConfig() running! configToken value: " + configToken);
        if (configToken != null) {
            System.out.println("Token length: " + configToken.length());
        } else {
            System.out.println("WARNING: Observed uninitialized final field as NULL during construction!");
        }
    }

    @Override
    public void displayStatus() {
        System.out.println("displayStatus() - Final token value: " + configToken);
    }
}
