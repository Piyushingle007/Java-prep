package com.interview.mastery.exceptions;

/**
 * Demonstrates Core Java Exception Fundamentals:
 * 1. Finally block swallowing exceptions and overriding return values
 * 2. Exception chaining and root cause extraction
 * 3. Performance benchmark: Standard Exception with fillInStackTrace() vs
 *    Lightweight Exception with writableStackTrace = false
 */
public class ExceptionsFundamentalsDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Finally Block Swallowing Exception Trap ===");
        try {
            int result = demonstrateFinallyReturnTrap();
            System.out.println("Result returned: " + result);
        } catch (Exception e) {
            System.out.println("Caught exception: " + e.getMessage());
        }

        System.out.println("\n=== 2. Finally Block Swallowing Exception with New Throw ===");
        try {
            demonstrateFinallyThrowTrap();
        } catch (Exception e) {
            System.out.println("Caught exception: " + e.getMessage());
            // Notice the original ArithmeticException is completely lost (not even in suppressed)!
        }

        System.out.println("\n=== 3. Exception Chaining and Root Cause Propagation ===");
        try {
            serviceLayer();
        } catch (AppServiceException e) {
            System.out.println("Caught high-level exception: " + e.getMessage());
            System.out.println("Direct cause: " + e.getCause().getClass().getSimpleName() + " - " + e.getCause().getMessage());
            Throwable root = getRootCause(e);
            System.out.println("Root cause: " + root.getClass().getSimpleName() + " - " + root.getMessage());
        }

        System.out.println("\n=== 4. Performance: fillInStackTrace() vs Lightweight Exception ===");
        benchmarkExceptionCreation();
    }

    // Gotcha: return in finally overrides any return or throw in try block!
    @SuppressWarnings("finally")
    static int demonstrateFinallyReturnTrap() {
        try {
            throw new RuntimeException("Original error in try block!");
        } finally {
            // This return silently discards the RuntimeException!
            return 42;
        }
    }

    // Gotcha: throw in finally discards any exception from try block!
    @SuppressWarnings("finally")
    static void demonstrateFinallyThrowTrap() {
        try {
            int divideByZero = 10 / 0; // ArithmeticException
            System.out.println("Calculated: " + divideByZero);
        } finally {
            // Throwing here overwrites the ArithmeticException completely!
            throw new IllegalStateException("Error thrown from finally block!");
        }
    }

    static void serviceLayer() throws AppServiceException {
        try {
            daoLayer();
        } catch (DaoException e) {
            // Chaining: wrap low-level DaoException into domain AppServiceException
            throw new AppServiceException("Order processing failed at service layer", e);
        }
    }

    static void daoLayer() throws DaoException {
        try {
            databaseDriver();
        } catch (java.sql.SQLException e) {
            throw new DaoException("Failed to query order database", e);
        }
    }

    static void databaseDriver() throws java.sql.SQLException {
        throw new java.sql.SQLException("Connection timed out to 192.168.1.50:5432", "08001");
    }

    static Throwable getRootCause(Throwable throwable) {
        Throwable cause = throwable;
        while (cause.getCause() != null) {
            cause = cause.getCause();
        }
        return cause;
    }

    static void benchmarkExceptionCreation() {
        int iterations = 100_000;

        // 1. Standard exception: walks call stack, allocates StackTraceElement array
        long start1 = System.nanoTime();
        for (int i = 0; i < iterations; i++) {
            new StandardException("Error " + i);
        }
        long duration1 = System.nanoTime() - start1;

        // 2. Lightweight exception: writableStackTrace = false (skips stack walk)
        long start2 = System.nanoTime();
        for (int i = 0; i < iterations; i++) {
            new LightweightException("Error " + i);
        }
        long duration2 = System.nanoTime() - start2;

        System.out.printf("Creating %,d Standard Exceptions (with stack trace):    %6.2f ms%n",
                iterations, duration1 / 1_000_000.0);
        System.out.printf("Creating %,d Lightweight Exceptions (no stack trace):    %6.2f ms%n",
                iterations, duration2 / 1_000_000.0);
        System.out.printf("Speedup factor: %.1fx faster%n", (double) duration1 / duration2);
    }

    static class StandardException extends Exception {
        StandardException(String msg) {
            super(msg);
        }
    }

    // High-performance exception: disables stack walk and suppression
    static class LightweightException extends Exception {
        LightweightException(String msg) {
            super(msg, null, false, false);
        }
    }

    static class AppServiceException extends Exception {
        AppServiceException(String msg, Throwable cause) {
            super(msg, cause);
        }
    }

    static class DaoException extends Exception {
        DaoException(String msg, Throwable cause) {
            super(msg, cause);
        }
    }
}
