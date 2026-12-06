package com.hostelmanagement.controller;

import com.hostelmanagement.dto.HostelStudentDTO;
import com.hostelmanagement.dto.RoomInfoDTO;
import com.hostelmanagement.service.HostelService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/hostel-students")
public class HostelController {

    private final HostelService hostelService;

    public HostelController(HostelService hostelService) {
        this.hostelService = hostelService;
    }

    @PostMapping
    public ResponseEntity<HostelStudentDTO> addStudent(@RequestBody HostelStudentDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(hostelService.addStudent(dto));
    }

    @GetMapping
    public ResponseEntity<List<HostelStudentDTO>> getAllStudents() {
        return ResponseEntity.ok(hostelService.getAllStudents());
    }

    @GetMapping("/{id}")
    public ResponseEntity<HostelStudentDTO> getStudentById(@PathVariable("id") Integer id) {
        return ResponseEntity.ok(hostelService.getStudentById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<HostelStudentDTO> updateStudent(@PathVariable("id") Integer id,
                                                          @RequestBody HostelStudentDTO dto) {
        return ResponseEntity.ok(hostelService.updateStudent(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteStudent(@PathVariable("id") Integer id) {
        hostelService.deleteStudent(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/reports/pending-fees")
    public ResponseEntity<List<HostelStudentDTO>> pendingFeesReport() {
        return ResponseEntity.ok(hostelService.getPendingFeesReport());
    }

    @GetMapping("/reports/room")
    public ResponseEntity<List<HostelStudentDTO>> roomReport(@RequestParam("roomNo") String roomNo) {
        return ResponseEntity.ok(hostelService.getRoomReport(roomNo));
    }

    @GetMapping("/reports/admissions")
    public ResponseEntity<List<HostelStudentDTO>> admissionsReport(
            @RequestParam("start") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam("end") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ResponseEntity.ok(hostelService.getAdmissionsReport(start, end));
    }

    /** Extra helper endpoint: room list with capacity and occupancy for the dropdowns. */
    @GetMapping("/rooms")
    public ResponseEntity<List<RoomInfoDTO>> rooms() {
        return ResponseEntity.ok(hostelService.getRoomOccupancy());
    }
}
