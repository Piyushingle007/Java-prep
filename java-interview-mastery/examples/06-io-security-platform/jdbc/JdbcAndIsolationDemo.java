package com.interview.mastery.platform;

import java.sql.Connection;
import java.util.Map;

/**
 * Demonstrates JDBC Fundamentals: Transaction Isolation Levels, SQL Injection defense
 * via PreparedStatement, Batch Processing mechanics, and Connection Pooling architecture.
 */
public class JdbcAndIsolationDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. JDBC Transaction Isolation Level Hierarchy ===");
        Map<Integer, String> isolationLevels = Map.of(
                Connection.TRANSACTION_READ_UNCOMMITTED, "READ_UNCOMMITTED (Allows Dirty Reads, Non-Repeatable Reads, Phantoms)",
                Connection.TRANSACTION_READ_COMMITTED,   "READ_COMMITTED (Prevents Dirty Reads; Default for Oracle/PostgreSQL)",
                Connection.TRANSACTION_REPEATABLE_READ, "REPEATABLE_READ (Prevents Non-Repeatable Reads; Default for MySQL InnoDB)",
                Connection.TRANSACTION_SERIALIZABLE,    "SERIALIZABLE (Complete Strict Isolation; Prevents all anomalies)"
        );

        isolationLevels.forEach((level, desc) ->
                System.out.printf("Level %d: %s%n", level, desc));

        System.out.println("\n=== 2. PreparedStatement Pre-compilation & SQLi Defense ===");
        String rawInput = "' OR '1'='1"; // Malicious injection payload
        String vulnerableQuery = "SELECT * FROM users WHERE username = '" + rawInput + "'";
        System.out.println("Vulnerable Dynamic String: " + vulnerableQuery + " (Bypasses authentication!)");

        String secureQuery = "SELECT * FROM users WHERE username = ?";
        System.out.println("Secure Parameterized SQL:  " + secureQuery);
        System.out.println("PreparedStatement treats ? as literal data, completely neutralizing injection.");

        System.out.println("\n=== 3. Batch Processing Mechanics ===");
        System.out.println("addBatch() buffers multiple INSERT/UPDATE operations in memory;");
        System.out.println("executeBatch() sends all buffered statements to DB in a single network round-trip.");
        System.out.println("Result: Reduces network latency by 10x to 50x for bulk operations.");

        System.out.println("\n=== 4. HikariCP High-Performance Connection Pool Architecture ===");
        System.out.println("1. FastList: Custom ArrayList replacement eliminating range checking.");
        System.out.println("2. ConcurrentBag: Lock-free lockless item-borrowing queue utilizing ThreadLocal caching.");
        System.out.println("3. Bytecode generation: Javassist compiles ultra-lean delegate wrappers directly to bytecode.");
    }
}
