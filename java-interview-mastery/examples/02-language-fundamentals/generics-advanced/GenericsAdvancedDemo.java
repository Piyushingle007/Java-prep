package com.interview.mastery.generics;

import java.util.*;

/**
 * Demonstrates advanced Java Generics: PECS (Producer Extends, Consumer Super),
 * wildcard capture helpers, recursive type bounds, fluent builders, and typesafe
 * heterogeneous containers (Bloch Item 33).
 */
public class GenericsAdvancedDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. PECS Principle (Producer Extends, Consumer Super) ===");
        testPECS();

        System.out.println("\n=== 2. Recursive Type Bound Maximum Finder ===");
        List<String> words = Arrays.asList("Apple", "Zebra", "Mango");
        System.out.println("Max word: " + findMaxElement(words));

        System.out.println("\n=== 3. Self-Referential Generics (Fluent Builder) ===");
        Employee emp = new Employee.Builder()
                .withName("Alice")
                .withDepartment("Engineering")
                .withSalary(125000)
                .build();
        System.out.println("Constructed employee: " + emp);

        System.out.println("\n=== 4. Typesafe Heterogeneous Container (Bloch Item 33) ===");
        testFavoritesContainer();
    }

    private static void testPECS() {
        List<Integer> integers = Arrays.asList(1, 2, 3);
        List<Number> numbers = new ArrayList<>(Arrays.asList(0.0, 0.0, 0.0));

        // src is Producer (? extends T); dest is Consumer (? super T)
        copyList(numbers, integers);
        System.out.println("Copied numbers: " + numbers);

        // PECS demonstration rules:
        List<? extends Number> producer = integers;
        // producer.add(4); // COMPILE ERROR! Cannot add anything to ? extends producer!
        Number val = producer.get(0); // Valid: Can safely READ from producer

        List<? super Integer> consumer = numbers;
        consumer.add(99); // Valid: Can safely WRITE to consumer
        // Integer readVal = consumer.get(0); // COMPILE ERROR! Can only read as Object!
        Object objVal = consumer.get(0);
        System.out.println("Producer read: " + val + ", Consumer read: " + objVal);
    }

    // Classic Collections.copy implementation
    public static <T> void copyList(List<? super T> dest, List<? extends T> src) {
        for (int i = 0; i < src.size(); i++) {
            dest.set(i, src.get(i));
        }
    }

    // 2. Recursive Type Bound
    public static <T extends Comparable<T>> T findMaxElement(List<T> list) {
        if (list.isEmpty()) throw new NoSuchElementException();
        Iterator<T> it = list.iterator();
        T max = it.next();
        while (it.hasNext()) {
            T item = it.next();
            if (item.compareTo(max) > 0) {
                max = item;
            }
        }
        return max;
    }

    // 4. Typesafe Heterogeneous Container (Bloch Item 33)
    private static void testFavoritesContainer() {
        Favorites f = new Favorites();
        f.putFavorite(String.class, "Java 21 LTS");
        f.putFavorite(Integer.class, 0xcafebabe);
        f.putFavorite(Class.class, Favorites.class);

        String favoriteString = f.getFavorite(String.class);
        Integer favoriteInt = f.getFavorite(Integer.class);
        Class<?> favoriteClass = f.getFavorite(Class.class);

        System.out.printf("Favorites: string=%s, hex=%x, class=%s%n",
                favoriteString, favoriteInt, favoriteClass.getSimpleName());
    }
}

// 3. Self-Referential Generic Builder Pattern
abstract class Person {
    final String name;

    abstract static class Builder<B extends Builder<B>> {
        String name;

        // Returns specialized subtype 'B' rather than base Builder!
        public B withName(String name) {
            this.name = name;
            return self();
        }

        protected abstract B self();
        abstract Person build();
    }

    Person(Builder<?> builder) {
        this.name = builder.name;
    }
}

class Employee extends Person {
    final String department;
    final double salary;

    static class Builder extends Person.Builder<Builder> {
        String department;
        double salary;

        public Builder withDepartment(String dept) {
            this.department = dept;
            return this;
        }

        public Builder withSalary(double salary) {
            this.salary = salary;
            return this;
        }

        @Override
        protected Builder self() {
            return this;
        }

        @Override
        public Employee build() {
            return new Employee(this);
        }
    }

    private Employee(Builder builder) {
        super(builder);
        this.department = builder.department;
        this.salary = builder.salary;
    }

    @Override
    public String toString() {
        return "Employee[name=" + name + ", dept=" + department + ", salary=" + salary + "]";
    }
}

// 4. Typesafe Heterogeneous Container implementation
class Favorites {
    private final Map<Class<?>, Object> favorites = new HashMap<>();

    public <T> void putFavorite(Class<T> type, T instance) {
        favorites.put(Objects.requireNonNull(type), type.cast(instance));
    }

    public <T> T getFavorite(Class<T> type) {
        return type.cast(favorites.get(type));
    }
}
