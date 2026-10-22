package com.interview.mastery.strings;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;

/**
 * Demonstrates String pool mechanics, compact strings, intern(), compile-time
 * constant folding, and StringBuilder vs StringBuffer performance.
 */
public class StringsDeepDiveDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. String Pool & Reference Identity ===");
        testStringPool();

        System.out.println("\n=== 2. Compile-Time Constant Folding vs Runtime Variables ===");
        testConstantFolding();

        System.out.println("\n=== 3. Compact Strings (Latin1 vs UTF16) ===");
        testCompactStrings();

        System.out.println("\n=== 4. Performance: String Concatenation vs StringBuilder ===");
        benchmarkConcatenation();

        System.out.println("\n=== 5. Modern Java Text Blocks (Java 15+) ===");
        testTextBlocks();
    }

    private static void testStringPool() {
        String s1 = "JavaInterview";
        String s2 = "JavaInterview";
        String s3 = new String("JavaInterview");
        String s4 = s3.intern();

        System.out.println("Literal s1 == Literal s2: " + (s1 == s2)); // true (same pool reference)
        System.out.println("Literal s1 == new String s3: " + (s1 == s3)); // false (distinct heap object)
        System.out.println("Literal s1.equals(s3): " + s1.equals(s3)); // true (same character content)
        System.out.println("Literal s1 == s3.intern(): " + (s1 == s4)); // true (intern returns pool ref)
    }

    private static void testConstantFolding() {
        String base = "Java";
        final String finalBase = "Java";

        String combinedVar = base + "21"; // Evaluated at runtime via invokedynamic / makeConcatWithConstants
        String combinedFinal = finalBase + "21"; // Folded at compile-time by javac into "Java21"
        String literal = "Java21";

        System.out.println("runtime concat == literal: " + (combinedVar == literal)); // false
        System.out.println("compile-time final fold == literal: " + (combinedFinal == literal)); // true
    }

    private static void testCompactStrings() {
        String latin1 = "Hello"; // Pure ISO-8859-1 (1 byte per char)
        String utf16 = "Hello\uD83D\uDE00"; // Contains Emoji (coder switches to UTF-16, 2 bytes per char)

        System.out.println("latin1 length: " + latin1.length() + ", UTF-8 bytes: " + latin1.getBytes(StandardCharsets.UTF_8).length);
        System.out.println("utf16 length (char count): " + utf16.length() 
                + ", code points: " + utf16.codePointCount(0, utf16.length())
                + ", UTF-8 bytes: " + utf16.getBytes(StandardCharsets.UTF_8).length);
    }

    private static void benchmarkConcatenation() {
        int iterations = 10_000;

        // 1. String loop concatenation (O(N^2) allocations)
        long start = System.nanoTime();
        String str = "";
        for (int i = 0; i < iterations; i++) {
            str += "x";
        }
        long durationConcat = System.nanoTime() - start;

        // 2. StringBuilder (O(N) amortized dynamic array)
        start = System.nanoTime();
        StringBuilder sb = new StringBuilder(iterations);
        for (int i = 0; i < iterations; i++) {
            sb.append("x");
        }
        String sbResult = sb.toString();
        long durationBuilder = System.nanoTime() - start;

        // 3. StringBuffer (Thread-safe synchronized overhead)
        start = System.nanoTime();
        StringBuffer sbuf = new StringBuffer(iterations);
        for (int i = 0; i < iterations; i++) {
            sbuf.append("x");
        }
        String sbufResult = sbuf.toString();
        long durationBuffer = System.nanoTime() - start;

        System.out.printf("String + loop:     %8.2f ms (final len: %d)%n", durationConcat / 1_000_000.0, str.length());
        System.out.printf("StringBuilder:     %8.2f ms (final len: %d)%n", durationBuilder / 1_000_000.0, sbResult.length());
        System.out.printf("StringBuffer:      %8.2f ms (final len: %d)%n", durationBuffer / 1_000_000.0, sbufResult.length());
        System.out.printf("StringBuilder is ~%.1fx faster than String +%n", (double) durationConcat / durationBuilder);
    }

    private static void testTextBlocks() {
        String json = """
                {
                    "title": "Core Java Mastery",
                    "level": "Senior",
                    "year": 2026
                }
                """;
        System.out.println("Parsed text block:\n" + json.stripTrailing());
    }
}
