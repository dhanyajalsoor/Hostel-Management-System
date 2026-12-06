package com.hostelmanagement.service;

import com.hostelmanagement.dto.HostelStudentDTO;
import com.hostelmanagement.dto.RoomInfoDTO;
import com.hostelmanagement.entity.HostelStudent;
import com.hostelmanagement.exception.ConflictException;
import com.hostelmanagement.exception.InvalidInputException;
import com.hostelmanagement.exception.ResourceNotFoundException;
import com.hostelmanagement.repository.HostelRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@Transactional
public class HostelServiceImpl implements HostelService {

    /** Only English letters (a-z, A-Z), words separated by single spaces. */
    private static final Pattern NAME_PATTERN = Pattern.compile("^[A-Za-z]+( [A-Za-z]+)*$");

    /** DECIMAL(10,2) upper limit. */
    private static final BigDecimal MAX_FEE = new BigDecimal("99999999.99");

    private final HostelRepository repository;
    private final int roomCapacity;
    private final ZoneId zone;
    private final Set<String> validRooms = new LinkedHashSet<>();

    public HostelServiceImpl(HostelRepository repository,
                             @Value("${hostel.room.capacity:3}") int roomCapacity,
                             @Value("${hostel.room.min:101}") int minRoom,
                             @Value("${hostel.room.max:500}") int maxRoom,
                             @Value("${hostel.timezone:Asia/Kolkata}") String timezone) {
        this.repository = repository;
        this.roomCapacity = roomCapacity;
        this.zone = ZoneId.of(timezone);
        for (int room = minRoom; room <= maxRoom; room++) {
            validRooms.add(String.valueOf(room));
        }
    }

    // ------------------------------------------------------------------ CRUD

    @Override
    public HostelStudentDTO addStudent(HostelStudentDTO dto) {
        validate(dto);
        checkDuplicate(dto, null);
        checkCapacity(dto.getRoomNumber());

        HostelStudent student = new HostelStudent();
        applyToEntity(dto, student);
        return toDto(repository.save(student));
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getAllStudents() {
        return toDtoList(repository.findAll());
    }

    @Override
    @Transactional(readOnly = true)
    public HostelStudentDTO getStudentById(Integer id) {
        return toDto(findOrThrow(id));
    }

    @Override
    public HostelStudentDTO updateStudent(Integer id, HostelStudentDTO dto) {
        HostelStudent existing = findOrThrow(id);
        validate(dto);
        checkDuplicate(dto, id);
        if (!existing.getRoomNumber().equals(dto.getRoomNumber())) {
            checkCapacity(dto.getRoomNumber());
        }
        applyToEntity(dto, existing);
        return toDto(repository.save(existing));
    }

    @Override
    public void deleteStudent(Integer id) {
        repository.delete(findOrThrow(id));
    }

    // --------------------------------------------------------------- Reports

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getPendingFeesReport() {
        return toDtoList(repository.findByPendingFeesGreaterThan(BigDecimal.ZERO));
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getRoomReport(String roomNo) {
        if (roomNo == null || roomNo.isBlank()) {
            throw new InvalidInputException("Room number is required.");
        }
        String room = roomNo.trim();
        checkRoomExists(room);
        return toDtoList(repository.findByRoomNumber(room));
    }

    @Override
    @Transactional(readOnly = true)
    public List<HostelStudentDTO> getAdmissionsReport(LocalDate start, LocalDate end) {
        if (start == null || end == null) {
            throw new InvalidInputException("Both start and end dates are required.");
        }
        if (start.isAfter(end)) {
            throw new InvalidInputException("Start date must not be after end date.");
        }
        return toDtoList(repository.findByAdmissionDateBetween(start, end));
    }

    @Override
    @Transactional(readOnly = true)
    public List<RoomInfoDTO> getRoomOccupancy() {
        java.util.Map<String, Integer> counts = new java.util.HashMap<>();
        for (Object[] row : repository.countStudentsPerRoom()) {
            counts.put((String) row[0], ((Number) row[1]).intValue());
        }
        List<RoomInfoDTO> rooms = new ArrayList<>();
        for (String room : validRooms) {
            rooms.add(new RoomInfoDTO(room, roomCapacity, counts.getOrDefault(room, 0)));
        }
        return rooms;
    }

    // ------------------------------------------------------------ Validation

    /** Validates the DTO and normalises its values (trimmed name, 2-decimal money). */
    private void validate(HostelStudentDTO dto) {
        if (dto == null) {
            throw new InvalidInputException("Request body is required.");
        }

        // Student name
        if (dto.getStudentName() == null || dto.getStudentName().isBlank()) {
            throw new InvalidInputException("Student name is required.");
        }
        String name = dto.getStudentName().trim().replaceAll("\\s+", " ");
        if (name.length() > 100) {
            throw new InvalidInputException("Student name must not exceed 100 characters.");
        }
        if (!NAME_PATTERN.matcher(name).matches()) {
            throw new InvalidInputException(
                    "Student name can contain only English letters (a-z, A-Z) and spaces (no digits or special characters).");
        }
        dto.setStudentName(name);

        // Room number
        if (dto.getRoomNumber() == null || dto.getRoomNumber().isBlank()) {
            throw new InvalidInputException("Room number is required.");
        }
        String room = dto.getRoomNumber().trim();
        checkRoomExists(room);
        dto.setRoomNumber(room);

        // Admission date
        if (dto.getAdmissionDate() == null) {
            throw new InvalidInputException("Admission date is required.");
        }
        if (dto.getAdmissionDate().isAfter(LocalDate.now(zone))) {
            throw new InvalidInputException("Admission date must not be in the future.");
        }

        // Fees
        BigDecimal total = dto.getTotalFees();
        BigDecimal paid = dto.getFeesPaid();
        if (total == null) {
            throw new InvalidInputException("Total fees is required.");
        }
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidInputException("Total fees must be greater than zero.");
        }
        if (paid == null) {
            throw new InvalidInputException("Fees paid is required.");
        }
        if (paid.compareTo(BigDecimal.ZERO) < 0) {
            throw new InvalidInputException("Fees paid must not be negative.");
        }
        if (paid.compareTo(total) > 0) {
            throw new InvalidInputException("Fees paid must not exceed total fees.");
        }
        dto.setTotalFees(normaliseMoney(total, "Total fees"));
        dto.setFeesPaid(normaliseMoney(paid, "Fees paid"));
    }

    private BigDecimal normaliseMoney(BigDecimal value, String label) {
        if (value.stripTrailingZeros().scale() > 2) {
            throw new InvalidInputException(label + " can have at most 2 decimal places.");
        }
        if (value.compareTo(MAX_FEE) > 0) {
            throw new InvalidInputException(label + " must not exceed " + MAX_FEE.toPlainString() + ".");
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private void checkRoomExists(String room) {
        if (!validRooms.contains(room)) {
            throw new InvalidInputException("Invalid room number '" + room + "'. Allowed rooms: "
                    + validRooms.iterator().next() + " to " + lastRoom() + ".");
        }
    }

    private String lastRoom() {
        String last = "";
        for (String r : validRooms) { last = r; }
        return last;
    }

    private void checkCapacity(String room) {
        long occupied = repository.countByRoomNumber(room);
        if (occupied >= roomCapacity) {
            throw new ConflictException("Room " + room + " is full (capacity " + roomCapacity
                    + "). Please choose another room.");
        }
    }

    private void checkDuplicate(HostelStudentDTO dto, Integer currentId) {
        Optional<HostelStudent> duplicate = repository
                .findFirstByStudentNameIgnoreCaseAndRoomNumberAndAdmissionDate(
                        dto.getStudentName(), dto.getRoomNumber(), dto.getAdmissionDate());
        if (duplicate.isPresent() && !duplicate.get().getStudentId().equals(currentId)) {
            throw new ConflictException("A student with the same name, room and admission date already exists.");
        }
    }

    // --------------------------------------------------------------- Mapping

    private HostelStudent findOrThrow(Integer id) {
        if (id == null) {
            throw new InvalidInputException("Student ID is required.");
        }
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with ID: " + id));
    }

    /** Copies validated fields and ALWAYS recalculates PendingFees = TotalFees - FeesPaid. */
    private void applyToEntity(HostelStudentDTO dto, HostelStudent entity) {
        entity.setStudentName(dto.getStudentName());
        entity.setRoomNumber(dto.getRoomNumber());
        entity.setAdmissionDate(dto.getAdmissionDate());
        entity.setTotalFees(dto.getTotalFees());
        entity.setFeesPaid(dto.getFeesPaid());
        entity.setPendingFees(dto.getTotalFees().subtract(dto.getFeesPaid()).setScale(2, RoundingMode.HALF_UP));
    }

    private HostelStudentDTO toDto(HostelStudent s) {
        HostelStudentDTO dto = new HostelStudentDTO();
        dto.setStudentId(s.getStudentId());
        dto.setStudentName(s.getStudentName());
        dto.setRoomNumber(s.getRoomNumber());
        dto.setAdmissionDate(s.getAdmissionDate());
        dto.setTotalFees(s.getTotalFees());
        dto.setFeesPaid(s.getFeesPaid());
        dto.setPendingFees(s.getPendingFees());
        return dto;
    }

    private List<HostelStudentDTO> toDtoList(List<HostelStudent> students) {
        List<HostelStudentDTO> result = new ArrayList<>();
        for (HostelStudent s : students) {
            result.add(toDto(s));
        }
        return result;
    }
}
