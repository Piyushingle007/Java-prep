package com.interview.mastery.annotations;

import java.lang.annotation.*;
import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.List;

/**
 * Demonstrates Java Annotations Internals & Reflection:
 * 1. Retention policies: RUNTIME vs CLASS visibility at runtime
 * 2. Repeatable annotations (@Repeatable) and reading repeatable containers
 * 3. A lightweight reflection-based validation framework using custom annotations
 */
public class AnnotationsDemo {

    public static void main(String[] args) throws Exception {
        System.out.println("=== 1. Retention Policy Reflection Test ===");
        testRetentionPolicy();

        System.out.println("\n=== 2. Repeatable Annotations (@Repeatable) ===");
        testRepeatableAnnotations();

        System.out.println("\n=== 3. Mini Validation Engine via Reflection ===");
        UserRegistration invalidUser = new UserRegistration(null, "invalid-email", -5);
        List<String> errors = Validator.validate(invalidUser);
        System.out.println("Validation errors for invalidUser (" + errors.size() + "):");
        errors.forEach(err -> System.out.println(" - " + err));

        UserRegistration validUser = new UserRegistration("Alice Smith", "alice@example.com", 28);
        List<String> noErrors = Validator.validate(validUser);
        System.out.println("Validation errors for validUser: " + (noErrors.isEmpty() ? "None! Object is valid." : noErrors));
    }

    static void testRetentionPolicy() {
        Class<?> clazz = SampleAnnotatedClass.class;

        // RuntimeVisibleAnnotation: Retained in bytecode and loaded by JVM
        boolean hasRuntime = clazz.isAnnotationPresent(RuntimeVisible.class);
        System.out.println("Is @RuntimeVisible present at runtime? " + hasRuntime);

        // RuntimeInvisibleAnnotation: Retained in .class file, but discarded by ClassLoader!
        boolean hasClassRetention = clazz.isAnnotationPresent(ClassRetentionOnly.class);
        System.out.println("Is @ClassRetentionOnly present at runtime? " + hasClassRetention);
    }

    static void testRepeatableAnnotations() {
        Class<?> clazz = ServiceEndpoint.class;

        // Reading directly through repeatable container or getAnnotationsByType
        RoleAllowed[] roles = clazz.getAnnotationsByType(RoleAllowed.class);
        System.out.println("Roles allowed on ServiceEndpoint (count = " + roles.length + "):");
        for (RoleAllowed role : roles) {
            System.out.println(" - Role: " + role.value());
        }

        // The JVM synthesizes the container annotation behind the scenes:
        RolesContainer container = clazz.getAnnotation(RolesContainer.class);
        System.out.println("Container @RolesContainer found directly: " + (container != null));
    }

    // --- Custom Annotations ---

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.TYPE)
    @interface RuntimeVisible {
        String description() default "Visible at runtime";
    }

    @Retention(RetentionPolicy.CLASS)
    @Target(ElementType.TYPE)
    @interface ClassRetentionOnly {
        String description() default "Compiled into bytecode, discarded by JVM classloader";
    }

    // Repeatable setup
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.TYPE)
    @Repeatable(RolesContainer.class)
    @interface RoleAllowed {
        String value();
    }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.TYPE)
    @interface RolesContainer {
        RoleAllowed[] value();
    }

    // Validation Annotations
    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.FIELD)
    @interface NotBlank {
        String message() default "Field must not be null or blank";
    }

    @Retention(RetentionPolicy.RUNTIME)
    @Target(ElementType.FIELD)
    @interface Range {
        int min() default 0;
        int max() default Integer.MAX_VALUE;
        String message() default "Field value is out of range";
    }

    // --- Annotated Target Classes ---

    @RuntimeVisible
    @ClassRetentionOnly
    static class SampleAnnotatedClass {}

    @RoleAllowed("ADMIN")
    @RoleAllowed("OPERATOR")
    @RoleAllowed("AUDITOR")
    static class ServiceEndpoint {}

    static class UserRegistration {
        @NotBlank(message = "Username cannot be blank")
        private final String username;

        @NotBlank(message = "Email address cannot be blank")
        private final String email;

        @Range(min = 18, max = 120, message = "Age must be between 18 and 120")
        private final int age;

        UserRegistration(String username, String email, int age) {
            this.username = username;
            this.email = email;
            this.age = age;
        }
    }

    // --- Mini Validator ---

    static class Validator {
        public static List<String> validate(Object obj) throws IllegalAccessException {
            List<String> errors = new ArrayList<>();
            Class<?> clazz = obj.getClass();

            for (Field field : clazz.getDeclaredFields()) {
                field.setAccessible(true);
                Object value = field.get(obj);

                if (field.isAnnotationPresent(NotBlank.class)) {
                    NotBlank ann = field.getAnnotation(NotBlank.class);
                    if (value == null || value.toString().trim().isEmpty()) {
                        errors.add(field.getName() + ": " + ann.message());
                    }
                }

                if (field.isAnnotationPresent(Range.class)) {
                    Range ann = field.getAnnotation(Range.class);
                    if (value instanceof Number num) {
                        int intVal = num.intValue();
                        if (intVal < ann.min() || intVal > ann.max()) {
                            errors.add(field.getName() + " (" + intVal + "): " + ann.message()
                                    + " [" + ann.min() + " - " + ann.max() + "]");
                        }
                    }
                }
            }
            return errors;
        }
    }
}
