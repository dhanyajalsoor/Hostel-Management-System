package com.hostelmanagement.repository;

import com.hostelmanagement.entity.HostelStudent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface HostelRepository extends JpaRepository<HostelStudent, Integer> {

    List<HostelStudent> findByPendingFeesGreaterThan(BigDecimal amount);

    List<HostelStudent> findByRoomNumber(String roomNumber);

    List<HostelStudent> findByAdmissionDateBetween(LocalDate start, LocalDate end);

    // Helper queries used by the business layer (occupancy + duplicate detection)
    long countByRoomNumber(String roomNumber);

    /** One query for all rooms: [roomNumber, studentCount]. */
    @Query("select s.roomNumber, count(s) from HostelStudent s group by s.roomNumber")
    List<Object[]> countStudentsPerRoom();

    Optional<HostelStudent> findFirstByStudentNameIgnoreCaseAndRoomNumberAndAdmissionDate(
            String studentName, String roomNumber, LocalDate admissionDate);
}
