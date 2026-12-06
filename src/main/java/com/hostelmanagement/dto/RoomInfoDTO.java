package com.hostelmanagement.dto;

/** Room number with its configured capacity and current occupancy (used by the room dropdown). */
public class RoomInfoDTO {

    private String roomNumber;
    private int capacity;
    private int occupied;

    public RoomInfoDTO() {
    }

    public RoomInfoDTO(String roomNumber, int capacity, int occupied) {
        this.roomNumber = roomNumber;
        this.capacity = capacity;
        this.occupied = occupied;
    }

    public String getRoomNumber() { return roomNumber; }
    public void setRoomNumber(String roomNumber) { this.roomNumber = roomNumber; }

    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }

    public int getOccupied() { return occupied; }
    public void setOccupied(int occupied) { this.occupied = occupied; }
}
