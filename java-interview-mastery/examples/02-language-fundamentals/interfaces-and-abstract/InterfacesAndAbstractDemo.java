package com.interview.mastery.interfaces;

/**
 * Demonstrates modern Java interface capabilities: default methods, diamond
 * resolution, private helper methods, and abstract class comparisons.
 */
public class InterfacesAndAbstractDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Interface Default Methods & Diamond Resolution ===");
        DiamondWorker worker = new DiamondWorker();
        worker.log("Application started");

        System.out.println("\n=== 2. Java 9 Private Interface Methods ===");
        PaymentProcessor processor = new SecurePaymentProcessor();
        processor.processCreditCard(150.00);
        processor.processDebitCard(50.00);

        System.out.println("\n=== 3. Abstract Class Template Method Pattern ===");
        DataPipeline pipeline = new JsonDataPipeline();
        pipeline.runPipeline();
    }
}

// 1. Diamond Resolution
interface LoggerA {
    default void log(String message) {
        System.out.println("[LoggerA Default]: " + message);
    }
}

interface LoggerB {
    default void log(String message) {
        System.out.println("[LoggerB Default]: " + message);
    }
}

// Class implementing both must explicitly disambiguate or provide its own override!
class DiamondWorker implements LoggerA, LoggerB {
    @Override
    public void log(String message) {
        System.out.println("DiamondWorker resolving conflict explicitly:");
        LoggerA.super.log(message);
        LoggerB.super.log(message);
    }
}

// 2. Private Interface Methods (Java 9+)
interface PaymentProcessor {
    default void processCreditCard(double amount) {
        validate(amount);
        System.out.printf("Credit card charged: $%.2f%n", amount);
        recordAudit("CREDIT_CARD", amount);
    }

    default void processDebitCard(double amount) {
        validate(amount);
        System.out.printf("Debit card charged: $%.2f%n", amount);
        recordAudit("DEBIT_CARD", amount);
    }

    // Java 9 private helper method: reduces code duplication in default methods!
    private void validate(double amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Amount must be positive");
        }
    }

    private void recordAudit(String type, double amount) {
        System.out.printf(" [Audit Trail] Transaction type=%s, amt=%.2f logged securely%n", type, amount);
    }
}

class SecurePaymentProcessor implements PaymentProcessor {}

// 3. Abstract Class Template Method Pattern
abstract class DataPipeline {
    // Template method: defines the skeleton algorithm (final to prevent tampering)
    public final void runPipeline() {
        extract();
        transform();
        load();
    }

    protected abstract void extract();
    protected abstract void transform();

    // Hook method with default behavior
    protected void load() {
        System.out.println("Default: Loading data into persistent operational database.");
    }
}

class JsonDataPipeline extends DataPipeline {
    @Override
    protected void extract() {
        System.out.println("Extracting raw JSON records from message broker.");
    }

    @Override
    protected void transform() {
        System.out.println("Sanitizing and validating JSON schema fields.");
    }
}
