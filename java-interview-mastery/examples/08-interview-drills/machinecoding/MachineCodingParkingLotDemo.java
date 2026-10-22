package com.interview.mastery.drills;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Production-Grade Machine Coding Solution: Multi-Floor Parking Lot System.
 * Features:
 * - Domain modeling: Vehicle types, Spot types, Floors, Tickets.
 * - Thread-safe slot allocation and release.
 * - Pluggable Spot Allocation Strategy and Fee Calculation Strategy.
 */
public class MachineCodingParkingLotDemo {

    public enum VehicleType { MOTORCYCLE, CAR, TRUCK }
    public enum SpotType {
        SMALL, COMPACT, LARGE;

        public boolean canFit(VehicleType vehicle) {
            return switch (vehicle) {
                case MOTORCYCLE -> true;
                case CAR -> this == COMPACT || this == LARGE;
                case TRUCK -> this == LARGE;
            };
        }
    }

    public record Vehicle(String licensePlate, VehicleType type) {}

    public static class ParkingSpot {
        private final String spotId;
        private final int floor;
        private final SpotType spotType;
        private volatile Vehicle currentVehicle;
        private final ReentrantLock lock = new ReentrantLock();

        public ParkingSpot(String spotId, int floor, SpotType spotType) {
            this.spotId = spotId;
            this.floor = floor;
            this.spotType = spotType;
        }

        public boolean isAvailable() { return currentVehicle == null; }
        public SpotType getSpotType() { return spotType; }
        public String getSpotId() { return spotId; }
        public int getFloor() { return floor; }

        public boolean assignVehicle(Vehicle vehicle) {
            lock.lock();
            try {
                if (currentVehicle == null && spotType.canFit(vehicle.type())) {
                    currentVehicle = vehicle;
                    return true;
                }
                return false;
            } finally {
                lock.unlock();
            }
        }

        public void vacate() {
            lock.lock();
            try {
                currentVehicle = null;
            } finally {
                lock.unlock();
            }
        }
    }

    public record Ticket(String ticketId, String licensePlate, ParkingSpot spot, Instant issuedAt) {}

    public interface ParkingStrategy {
        Optional<ParkingSpot> findSpot(List<ParkingSpot> spots, Vehicle vehicle);
    }

    public static class NaturalOrderParkingStrategy implements ParkingStrategy {
        @Override
        public Optional<ParkingSpot> findSpot(List<ParkingSpot> spots, Vehicle vehicle) {
            return spots.stream()
                    .filter(ParkingSpot::isAvailable)
                    .filter(s -> s.getSpotType().canFit(vehicle.type()))
                    .findFirst();
        }
    }

    public interface FeeStrategy {
        double calculateFee(Ticket ticket, Instant exitTime);
    }

    public static class HourlyFeeStrategy implements FeeStrategy {
        @Override
        public double calculateFee(Ticket ticket, Instant exitTime) {
            long hours = Math.max(1, Duration.between(ticket.issuedAt(), exitTime).toHours());
            return switch (ticket.spot().getSpotType()) {
                case SMALL -> hours * 10.0;
                case COMPACT -> hours * 20.0;
                case LARGE -> hours * 50.0;
            };
        }
    }

    public static class ParkingLot {
        private final List<ParkingSpot> spots = new ArrayList<>();
        private final Map<String, Ticket> activeTickets = new ConcurrentHashMap<>();
        private final ParkingStrategy parkingStrategy;
        private final FeeStrategy feeStrategy;

        public ParkingLot(ParkingStrategy parkingStrategy, FeeStrategy feeStrategy) {
            this.parkingStrategy = Objects.requireNonNull(parkingStrategy);
            this.feeStrategy = Objects.requireNonNull(feeStrategy);
        }

        public void addSpot(ParkingSpot spot) {
            spots.add(spot);
        }

        public Ticket park(Vehicle vehicle) {
            Optional<ParkingSpot> spotOpt = parkingStrategy.findSpot(spots, vehicle);
            if (spotOpt.isEmpty()) {
                throw new IllegalStateException("Parking lot full for vehicle type: " + vehicle.type());
            }
            ParkingSpot spot = spotOpt.get();
            if (spot.assignVehicle(vehicle)) {
                String ticketId = "TKT-" + System.nanoTime();
                Ticket ticket = new Ticket(ticketId, vehicle.licensePlate(), spot, Instant.now());
                activeTickets.put(ticketId, ticket);
                return ticket;
            }
            throw new IllegalStateException("Failed to acquire spot due to concurrent lock");
        }

        public double unpark(String ticketId) {
            Ticket ticket = activeTickets.remove(ticketId);
            if (ticket == null) {
                throw new IllegalArgumentException("Invalid ticket ID: " + ticketId);
            }
            ticket.spot().vacate();
            return feeStrategy.calculateFee(ticket, Instant.now().plus(Duration.ofHours(2))); // Simulate 2 hr stay
        }
    }

    public static void main(String[] args) {
        System.out.println("=== 90-Minute Machine Coding: Parking Lot System ===");
        ParkingLot lot = new ParkingLot(new NaturalOrderParkingStrategy(), new HourlyFeeStrategy());

        // Initialize 3 spots
        lot.addSpot(new ParkingSpot("F1-S1", 1, SpotType.SMALL));
        lot.addSpot(new ParkingSpot("F1-C1", 1, SpotType.COMPACT));
        lot.addSpot(new ParkingSpot("F1-L1", 1, SpotType.LARGE));

        // Park Motorcycle
        Vehicle bike = new Vehicle("KA-01-BK-9999", VehicleType.MOTORCYCLE);
        Ticket bikeTicket = lot.park(bike);
        System.out.println("Parked Motorcycle: " + bike.licensePlate() + " at spot " + bikeTicket.spot().getSpotId());

        // Park Car
        Vehicle car = new Vehicle("KA-02-CR-1234", VehicleType.CAR);
        Ticket carTicket = lot.park(car);
        System.out.println("Parked Car: " + car.licensePlate() + " at spot " + carTicket.spot().getSpotId());

        // Unpark Car
        double fee = lot.unpark(carTicket.ticketId());
        System.out.printf("Unparked Car: %s. Total Fee Charged: $%.2f%n", car.licensePlate(), fee);

        // Spot F1-C1 is now available again for another car
        Vehicle car2 = new Vehicle("DL-03-XY-5678", VehicleType.CAR);
        Ticket carTicket2 = lot.park(car2);
        System.out.println("Parked Second Car: " + car2.licensePlate() + " at reassigned spot " + carTicket2.spot().getSpotId());
    }
}
