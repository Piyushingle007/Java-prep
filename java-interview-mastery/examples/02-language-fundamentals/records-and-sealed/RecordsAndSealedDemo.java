package com.interview.mastery.records;

/**
 * Demonstrates modern Java Records (Java 16+), Sealed Classes & Interfaces
 * (Java 17+), and Pattern Matching for switch with record deconstruction (Java 21+).
 */
public class RecordsAndSealedDemo {

    public static void main(String[] args) {
        System.out.println("=== 1. Modern Java Records with Compact Constructors ===");
        Order order = new Order("ORD-98712", 250.75, "alice@example.com");
        System.out.println("Order record toString: " + order);
        System.out.println("Accessing component order.orderId(): " + order.orderId());

        try {
            new Order("", -10.0, "invalid-email");
        } catch (IllegalArgumentException ex) {
            System.out.println("Compact constructor caught invalid arguments: " + ex.getMessage());
        }

        System.out.println("\n=== 2. Sealed Classes & Exhaustive Pattern Matching ===");
        PaymentMethod credit = new CreditCard("4111-2222-3333-4444", "12/28");
        PaymentMethod crypto = new CryptoWallet("0x71C...aB9", "Ethereum");
        PaymentMethod cash = new CashPayment();

        processPayment(credit, 100.0);
        processPayment(crypto, 50.0);
        processPayment(cash, 20.0);
    }

    // Modern switch expression pattern matching with record deconstruction (Java 21+)
    private static void processPayment(PaymentMethod payment, double amount) {
        String result = switch (payment) {
            case CreditCard(String cardNumber, String expiry) when amount > 5000 ->
                "High-value Credit Card transaction: Requiring 2FA authorization for card ending in " 
                + cardNumber.substring(cardNumber.length() - 4);

            case CreditCard(String cardNumber, String expiry) ->
                "Processing standard Credit Card payment of $" + amount + " for card " + cardNumber;

            case CryptoWallet(String address, String network) ->
                "Broadcasting $" + amount + " transaction to " + network + " blockchain network (" + address + ")";

            case CashPayment c ->
                "Processing physical cash counter payment of $" + amount;
        };
        System.out.println("Payment Result: " + result);
    }
}

// 1. Records: Immutable data carrier
record Order(String orderId, double totalAmount, String customerEmail) {
    // Compact constructor: no parameter list, no explicit this.x = x assignments!
    public Order {
        if (orderId == null || orderId.isBlank()) {
            throw new IllegalArgumentException("orderId cannot be blank");
        }
        if (totalAmount <= 0) {
            throw new IllegalArgumentException("totalAmount must be greater than 0");
        }
        orderId = orderId.trim();
        customerEmail = customerEmail.toLowerCase().trim();
    }
}

// 2. Sealed Hierarchy (Java 17+)
sealed interface PaymentMethod permits CreditCard, CryptoWallet, CashPayment {}

// Permitted subtype 1: Record automatically qualifies as final
record CreditCard(String cardNumber, String expiry) implements PaymentMethod {}

// Permitted subtype 2: Record
record CryptoWallet(String walletAddress, String blockchain) implements PaymentMethod {}

// Permitted subtype 3: Final class
final class CashPayment implements PaymentMethod {}
