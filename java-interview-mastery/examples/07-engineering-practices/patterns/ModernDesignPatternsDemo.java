package com.interview.mastery.practices;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * Demonstrates Classical GoF Design Patterns in Modern Java Idiom:
 * Builder with validation, Observer via functional callbacks,
 * Strategy via Method References, and Decorator via Function.andThen.
 */
public class ModernDesignPatternsDemo {

    // 1. Immutable Builder Pattern with Invariant Validation
    static class DatabaseConfig {
        private final String host;
        private final int port;
        private final String database;
        private final int poolSize;

        private DatabaseConfig(Builder b) {
            this.host = Objects.requireNonNull(b.host, "Host cannot be null");
            if (b.port <= 0 || b.port > 65535) throw new IllegalArgumentException("Invalid port: " + b.port);
            this.port = b.port;
            this.database = Objects.requireNonNull(b.database, "Database name cannot be null");
            this.poolSize = b.poolSize > 0 ? b.poolSize : 10;
        }

        public static class Builder {
            private String host;
            private int port = 5432;
            private String database;
            private int poolSize = 10;

            public Builder host(String host) { this.host = host; return this; }
            public Builder port(int port) { this.port = port; return this; }
            public Builder database(String db) { this.database = db; return this; }
            public Builder poolSize(int size) { this.poolSize = size; return this; }
            public DatabaseConfig build() { return new DatabaseConfig(this); }
        }

        @Override
        public String toString() {
            return String.format("DatabaseConfig[%s:%d/%s, pool=%d]", host, port, database, poolSize);
        }
    }

    // 2. Modern Observer Pattern using Functional Listeners
    static class EventBus<T> {
        private final List<Consumer<T>> listeners = new ArrayList<>();

        public synchronized void register(Consumer<T> listener) {
            listeners.add(listener);
        }

        public void publish(T event) {
            List<Consumer<T>> snapshot;
            synchronized (this) {
                snapshot = List.copyOf(listeners); // Open Call snapshot to avoid alien method deadlocks!
            }
            snapshot.forEach(listener -> listener.accept(event));
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 1. Modern Immutable Builder with Validation ===");
        DatabaseConfig config = new DatabaseConfig.Builder()
                .host("db.production.internal")
                .port(5432)
                .database("orders_db")
                .poolSize(20)
                .build();
        System.out.println("Constructed config: " + config);

        System.out.println("\n=== 2. Functional Observer Pattern with Open Calls ===");
        EventBus<String> bus = new EventBus<>();
        bus.register(event -> System.out.println("  [AuditListener] Logged: " + event));
        bus.register(event -> System.out.println("  [MetricsListener] Increment counter for: " + event));
        bus.publish("User-Login-Event");

        System.out.println("\n=== 3. Functional Decorator via Function.andThen ===");
        Function<String, String> baseSanitizer = String::trim;
        Function<String, String> upperCaseDecorator = baseSanitizer.andThen(String::toUpperCase);
        Function<String, String> htmlEscapeDecorator = upperCaseDecorator.andThen(s -> s.replace("<", "&lt;"));

        String raw = "   <script>alert('xss')</script>   ";
        System.out.println("Decorated output: " + htmlEscapeDecorator.apply(raw));
    }
}
