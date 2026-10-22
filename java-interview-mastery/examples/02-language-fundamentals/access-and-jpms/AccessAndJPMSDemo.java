package com.interview.mastery.access;

import java.lang.reflect.Field;
import java.lang.reflect.InaccessibleObjectException;

/**
 * Demonstrates Java access levels (public, protected, package-private, private),
 * protected access boundaries across packages, and JPMS strong encapsulation checks.
 */
public class AccessAndJPMSDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Access Level Hierarchy ===");
        SampleEntity entity = new SampleEntity();
        entity.testWithinClass();

        System.out.println("\n=== 2. Package-Private vs Protected Scope ===");
        System.out.println("Accessing publicField: " + entity.publicField);
        System.out.println("Accessing packageField (same package): " + entity.packageField);
        System.out.println("Accessing protectedField (same package): " + entity.protectedField);
        // entity.privateField is NOT accessible directly!

        System.out.println("\n=== 3. JPMS Strong Encapsulation Reflection Guard ===");
        testJPMSReflectionGuard();
    }

    private static void testJPMSReflectionGuard() {
        // Attempting deep reflection into encapsulated JDK internal module (java.base):
        try {
            Field valueField = String.class.getDeclaredField("value");
            valueField.setAccessible(true); // Fails under Java 9+ JPMS strong encapsulation!
            System.out.println("WARNING: Reflection succeeded (unexpected without --add-opens)");
        } catch (InaccessibleObjectException ioe) {
            System.out.println("Caught expected InaccessibleObjectException: " + ioe.getMessage());
            System.out.println("Explanation: JPMS strongly encapsulates java.base/java.lang against illegal deep reflection!");
        } catch (NoSuchFieldException e) {
            System.out.println("Field not found: " + e);
        }
    }
}

class SampleEntity {
    public String publicField = "PUBLIC: Accessible everywhere";
    protected String protectedField = "PROTECTED: Same package or via inheritance";
    String packageField = "PACKAGE-PRIVATE: Same package only";
    private String privateField = "PRIVATE: Enclosing class only";

    public void testWithinClass() {
        System.out.println("Inside class: Can access all 4 fields including " + privateField);
    }
}
