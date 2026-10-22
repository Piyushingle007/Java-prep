package com.interview.mastery.platform;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.security.spec.InvalidKeySpecException;
import java.security.spec.KeySpec;
import java.util.Base64;

/**
 * Demonstrates Java Security: SecureRandom vs Random, PBKDF2 Password Hashing,
 * constant-time array comparison (MessageDigest.isEqual), and SecurityManager removal context.
 */
public class CryptoAndRandomDemo {

    public static void main(String[] args) throws NoSuchAlgorithmException, InvalidKeySpecException {
        System.out.println("=== 1. Cryptographically Secure Randomness (SecureRandom) ===");
        SecureRandom secRandom = new SecureRandom();
        byte[] salt = new byte[16];
        secRandom.nextBytes(salt);
        System.out.println("Generated 128-bit cryptographically secure salt: "
                + Base64.getEncoder().encodeToString(salt));

        System.out.println("\n=== 2. PBKDF2 Password Hashing with Salt ===");
        char[] password = "MasterSeniorJavaPassword#2026".toCharArray();
        int iterations = 65_536; // High work factor to slow brute-force attacks
        int keyLength = 256;

        KeySpec spec = new PBEKeySpec(password, salt, iterations, keyLength);
        SecretKeyFactory factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
        byte[] hash = factory.generateSecret(spec).getEncoded();
        System.out.println("PBKDF2 Hash: " + Base64.getEncoder().encodeToString(hash));

        System.out.println("\n=== 3. Constant-Time Verification (Preventing Timing Attacks) ===");
        byte[] hashCopy = hash.clone();
        // MessageDigest.isEqual executes in constant time, preventing timing side-channel attacks
        boolean matches = MessageDigest.isEqual(hash, hashCopy);
        System.out.println("Hashes match via MessageDigest.isEqual? " + matches);

        System.out.println("\n=== 4. SecurityManager Deprecation (JEP 411) ===");
        System.out.println("System.getSecurityManager() is deprecated for removal in modern Java;");
        System.out.println("Container isolation (Docker/K8s/cgroups) and OS sandbox models replace in-process SecurityManager.");
    }
}
