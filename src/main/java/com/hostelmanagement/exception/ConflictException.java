package com.hostelmanagement.exception;

/** Thrown for duplicate records or when a room is full (HTTP 409). */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
