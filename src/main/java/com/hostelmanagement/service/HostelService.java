package com.hostelmanagement.service;

import com.hostelmanagement.dto.HostelStudentDTO;
import com.hostelmanagement.dto.RoomInfoDTO;

import java.time.LocalDate;
import java.util.List;

public interface HostelService {

    HostelStudentDTO addStudent(HostelStudentDTO dto);

    List<HostelStudentDTO> getAllStudents();

    HostelStudentDTO getStudentById(Integer id);

    HostelStudentDTO updateStudent(Integer id, HostelStudentDTO dto);

    void deleteStudent(Integer id);

    List<HostelStudentDTO> getPendingFeesReport();

    List<HostelStudentDTO> getRoomReport(String roomNo);

    List<HostelStudentDTO> getAdmissionsReport(LocalDate start, LocalDate end);

    List<RoomInfoDTO> getRoomOccupancy();
}
