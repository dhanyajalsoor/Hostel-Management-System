package com.hostelmanagement.exception;

/** Thrown when request data fails a business validation rule (HTTP 400). */
public class InvalidInputException extends RuntimeException {

    public InvalidInputException(String message) {
        super(message);
    }
}
