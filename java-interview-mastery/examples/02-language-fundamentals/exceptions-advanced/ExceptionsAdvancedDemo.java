package com.interview.mastery.exceptions;

import java.time.Instant;
import java.util.Arrays;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * Demonstrates Advanced Java Exception Patterns:
 * 1. Try-with-resources closing order and AutoCloseable contract
 * 2. Suppressed exceptions extraction (e.getSuppressed())
 * 3. Domain exception hierarchy with error codes and contextual metadata
 * 4. Functional Result<T, E> type as a zero-exception alternative
 */
public class ExceptionsAdvancedDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Try-With-Resources Closing Order & Suppressed Exceptions ===");
        tryWithResourcesDemo();

        System.out.println("\n=== 2. Production Domain Exception Hierarchy ===");
        try {
            withdrawFunds("ACC-9812", 1500.0, 1000.0);
        } catch (InsufficientFundsException e) {
            System.out.println("Caught Domain Exception: " + e.getMessage());
            System.out.println("Error Code: " + e.getErrorCode());
            System.out.println("Account ID: " + e.getAccountId());
            System.out.println("Deficit: $" + (e.getRequestedAmount() - e.getAvailableBalance()));
            System.out.println("Timestamp: " + e.getTimestamp());
        }

        System.out.println("\n=== 3. Functional Result<T, E> Error Handling Pattern ===");
        Result<Double, String> success = divide(100.0, 4.0);
        success.ifSuccess(val -> System.out.println("Division success: " + val))
               .ifFailure(err -> System.out.println("Division failed: " + err));

        Result<Double, String> failure = divide(100.0, 0.0);
        failure.ifSuccess(val -> System.out.println("Division success: " + val))
               .ifFailure(err -> System.out.println("Division failed: " + err));

        // Result transformation via map & flatMap without throwing exceptions
        String transformed = divide(50.0, 2.0)
                .map(res -> "Result is: $" + res)
                .orElse("Computation failed");
        System.out.println("Chained Result: " + transformed);
    }

    static void tryWithResourcesDemo() {
        try (AuditLogger logger = new AuditLogger("PrimaryLogger");
             DatabaseConnection db = new DatabaseConnection("ProdPostgres")) {

            System.out.println("Executing business logic inside try block...");
            throw new IllegalStateException("Database query failed with timeout!");

        } catch (Exception e) {
            System.out.println("Primary caught exception: " + e.getMessage());
            Throwable[] suppressed = e.getSuppressed();
            System.out.println("Suppressed exceptions count: " + suppressed.length);
            for (int i = 0; i < suppressed.length; i++) {
                System.out.println(" - Suppressed [" + i + "]: " + suppressed[i].getMessage());
            }
        }
    }

    static void withdrawFunds(String accountId, double requested, double available)
            throws InsufficientFundsException {
        if (requested > available) {
            throw new InsufficientFundsException(
                    "Insufficient balance to complete withdrawal",
                    ErrorCode.INSUFFICIENT_FUNDS,
                    accountId,
                    requested,
                    available
            );
        }
    }

    static Result<Double, String> divide(double numerator, double denominator) {
        if (denominator == 0.0) {
            return Result.failure("Cannot divide " + numerator + " by zero!");
        }
        return Result.success(numerator / denominator);
    }

    // AutoCloseable 1
    static class DatabaseConnection implements AutoCloseable {
        private final String name;
        DatabaseConnection(String name) { this.name = name; }

        @Override
        public void close() throws Exception {
            System.out.println("Closing DatabaseConnection: " + name);
            // Simulate error during close
            throw new RuntimeException("Socket error while closing " + name);
        }
    }

    // AutoCloseable 2
    static class AuditLogger implements AutoCloseable {
        private final String name;
        AuditLogger(String name) { this.name = name; }

        @Override
        public void close() throws Exception {
            System.out.println("Closing AuditLogger: " + name);
            // Simulate error during close
            throw new RuntimeException("Disk full while flushing " + name);
        }
    }

    // Standardized Error Codes
    public enum ErrorCode {
        INSUFFICIENT_FUNDS(400, "ERR_ACC_001"),
        ACCOUNT_NOT_FOUND(404, "ERR_ACC_002"),
        SERVICE_UNAVAILABLE(503, "ERR_SYS_001");

        private final int httpStatus;
        private final String code;

        ErrorCode(int httpStatus, String code) {
            this.httpStatus = httpStatus;
            this.code = code;
        }

        public int getHttpStatus() { return httpStatus; }
        public String getCode() { return code; }
    }

    // Base domain exception
    public static abstract class BaseDomainException extends Exception {
        private final ErrorCode errorCode;
        private final Instant timestamp;

        public BaseDomainException(String message, ErrorCode errorCode) {
            super(message);
            this.errorCode = Objects.requireNonNull(errorCode);
            this.timestamp = Instant.now();
        }

        public ErrorCode getErrorCode() { return errorCode; }
        public Instant getTimestamp() { return timestamp; }
    }

    // Specific domain business exception
    public static class InsufficientFundsException extends BaseDomainException {
        private final String accountId;
        private final double requestedAmount;
        private final double availableBalance;

        public InsufficientFundsException(String message, ErrorCode errorCode,
                                          String accountId, double requestedAmount, double availableBalance) {
            super(message, errorCode);
            this.accountId = accountId;
            this.requestedAmount = requestedAmount;
            this.availableBalance = availableBalance;
        }

        public String getAccountId() { return accountId; }
        public double getRequestedAmount() { return requestedAmount; }
        public double getAvailableBalance() { return availableBalance; }
    }

    // Lightweight Result / Either container
    public static final class Result<T, E> {
        private final T value;
        private final E error;
        private final boolean isSuccess;

        private Result(T value, E error, boolean isSuccess) {
            this.value = value;
            this.error = error;
            this.isSuccess = isSuccess;
        }

        public static <T, E> Result<T, E> success(T value) {
            return new Result<>(value, null, true);
        }

        public static <T, E> Result<T, E> failure(E error) {
            return new Result<>(null, error, false);
        }

        public boolean isSuccess() { return isSuccess; }
        public T getValue() { return value; }
        public E getError() { return error; }

        public Result<T, E> ifSuccess(Consumer<T> consumer) {
            if (isSuccess) consumer.accept(value);
            return this;
        }

        public Result<T, E> ifFailure(Consumer<E> consumer) {
            if (!isSuccess) consumer.accept(error);
            return this;
        }

        public <U> Result<U, E> map(Function<T, U> mapper) {
            if (isSuccess) {
                return Result.success(mapper.apply(value));
            }
            return Result.failure(error);
        }

        public T orElse(T defaultValue) {
            return isSuccess ? value : defaultValue;
        }
    }
}
