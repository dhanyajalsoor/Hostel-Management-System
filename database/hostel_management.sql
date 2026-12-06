-- ==========================================================
-- Hostel Management System - MySQL script (MySQL 8.0.16+)
-- Run in MySQL Workbench before starting the application.
-- (Spring Boot with ddl-auto=update can also create this.)
-- ==========================================================
CREATE DATABASE IF NOT EXISTS hostel_management
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE hostel_management;

CREATE TABLE IF NOT EXISTS HostelStudents (
    StudentID     INT            NOT NULL AUTO_INCREMENT,
    StudentName   VARCHAR(100)   NOT NULL,
    RoomNumber    VARCHAR(10)    NOT NULL,
    AdmissionDate DATE           NOT NULL,
    TotalFees     DECIMAL(10,2)  NOT NULL,  -- added: needed for PendingFees = TotalFees - FeesPaid
    FeesPaid      DECIMAL(10,2)  NOT NULL,
    PendingFees   DECIMAL(10,2)  NOT NULL,
    PRIMARY KEY (StudentID),
    CONSTRAINT chk_total_positive  CHECK (TotalFees > 0),
    CONSTRAINT chk_paid_nonneg     CHECK (FeesPaid >= 0),
    CONSTRAINT chk_paid_le_total   CHECK (FeesPaid <= TotalFees),
    CONSTRAINT chk_pending_nonneg  CHECK (PendingFees >= 0)
);

-- Optional sample data
-- INSERT INTO HostelStudents (StudentName, RoomNumber, AdmissionDate, TotalFees, FeesPaid, PendingFees)
-- VALUES ('keerti magar', '101', '2026-07-01', 50000.00, 20000.00, 30000.00);
