'use strict';

/* =====================================================================
   HOSTEL MANAGEMENT SYSTEM - frontend logic (Vanilla JS, fetch API)
   Backend base URL must match HostelController: /api/v1/hostel-students
   ===================================================================== */

const API_BASE = ((window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) || '').replace(/\/+$/, '') + '/api/v1/hostel-students';

const state = {
    allStudents: [],      // every student from the backend (used for dashboard + edit)
    displayed: [],        // what the table is showing (all students or a report)
    rooms: [],            // [{roomNumber, capacity, occupied}] from GET /rooms
    editingId: null,      // null = add mode, number = edit mode
    deleteId: null,       // student waiting for delete confirmation
    searchTerm: ''
};

const dom = {};
let deleteModal = null;
let listenersAttached = false;

/* ------------------------------ helpers ------------------------------ */

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function formatMoney(value) {
    const number = Number(value) || 0;
    return number.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function todayISO() {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
}

async function apiRequest(url, options = {}) {
    let response;
    try {
        response = await fetch(url, {
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            ...options
        });
    } catch (networkError) {
        throw new Error('Cannot reach the server. Make sure the Spring Boot application is running' + (location.protocol === 'file:' ? ' and open the page via http://localhost:8080 (not as a file).' : '.'));
    }

    if (response.status === 204) {
        return null;
    }

    let body = null;
    const text = await response.text();
    if (text) {
        try { body = JSON.parse(text); } catch (e) { body = null; }
    }

    if (!response.ok) {
        throw new Error((body && body.message) || `Request failed (HTTP ${response.status}).`);
    }
    return body;
}

/* ------------------------------ alerts ------------------------------- */

function showAlert(message, type) {
    const wrapper = document.createElement('div');
    wrapper.className = `alert alert-${type} alert-dismissible fade show shadow-sm`;
    wrapper.setAttribute('role', 'alert');

    const text = document.createElement('span');
    text.textContent = message;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn-close';
    close.setAttribute('data-bs-dismiss', 'alert');
    close.setAttribute('aria-label', 'Close');

    wrapper.append(text, close);
    dom.alertContainer.prepend(wrapper);

    setTimeout(() => {
        if (wrapper.isConnected) {
            bootstrap.Alert.getOrCreateInstance(wrapper).close();
        }
    }, 6000);
}

function displayError(message) {
    showAlert(message, 'danger');
}

function displaySuccess(message) {
    showAlert(message, 'success');
}

/* --------------------------- name validation ------------------------- */

/* Student name: only English letters (a-z, A-Z) and single spaces. */

/** Pure function: removes anything that is not a letter or space (used for paste / drop / autofill). */
function sanitizeStudentName(value) {
    return value
        .replace(/[^A-Za-z ]/g, '')        // letters and spaces only
        .replace(/^ +/, '')                // no leading space
        .replace(/ {2,}/g, ' ');           // no double spaces
}

/** Final validation (used before submit). Same rule as the backend. */
function validateStudentName(value) {
    const name = (value || '').trim().replace(/\s+/g, ' ');
    if (!name) {
        return { valid: false, message: 'Student name is required.' };
    }
    if (!/^[A-Za-z]+( [A-Za-z]+)*$/.test(name)) {
        return { valid: false, message: 'Name can contain only letters (a-z, A-Z) and spaces.' };
    }
    return { valid: true, message: '' };
}

/** keydown listener: an invalid key is blocked BEFORE it reaches the field. */
function handleNameKeydown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;   // Ctrl+V, Ctrl+A, ...
    if (event.key.length !== 1) return;                          // Backspace, arrows, Tab, ...
    const input = event.target;
    const isLetter = /^[A-Za-z]$/.test(event.key);
    const isSpace = event.key === ' ';
    const atStart = (input.selectionStart ?? 0) === 0;
    const prevIsSpace = input.value.charAt((input.selectionStart ?? 0) - 1) === ' ';
    if (!isLetter && !(isSpace && !atStart && !prevIsSpace)) {
        event.preventDefault();
        flashNameWarning();
    }
}

/** input listener: safety net for paste, drag-drop, autofill and mobile keyboards. */
function handleNameInput(event) {
    const input = event.target;
    const original = input.value;
    const cursor = input.selectionStart ?? original.length;
    const cleaned = sanitizeStudentName(original);

    if (cleaned !== original) {
        input.value = cleaned;
        const removed = original.length - cleaned.length;
        const newCursor = Math.max(0, cursor - removed);
        input.setSelectionRange(newCursor, newCursor);
        flashNameWarning();
    }
    input.classList.remove('is-invalid');
}

function flashNameWarning() {
    dom.studentName.classList.add('is-invalid');
    dom.studentNameFeedback.textContent = 'Only letters (a-z, A-Z) and spaces are allowed.';
    clearTimeout(flashNameWarning.timer);
    flashNameWarning.timer = setTimeout(() => dom.studentName.classList.remove('is-invalid'), 1500);
}

/* --------------------------- fee calculation ------------------------- */

function calculatePendingFees() {
    const total = parseFloat(dom.totalFees.value);
    const paid = parseFloat(dom.feesPaid.value);

    if (Number.isNaN(total) || Number.isNaN(paid)) {
        dom.pendingFees.value = '';
        dom.pendingFees.classList.remove('is-invalid');
        return null;
    }
    const cents = Math.round(total * 100) - Math.round(paid * 100);   // avoids float errors
    dom.pendingFees.value = (cents / 100).toFixed(2);
    dom.pendingFees.classList.toggle('is-invalid', cents < 0);
    return cents / 100;
}

/* ----------------------------- form helpers -------------------------- */

function readFormData() {
    return {
        studentName: dom.studentName.value.trim().replace(/\s+/g, ' '),
        roomNumber: dom.roomNumber.value,
        admissionDate: dom.admissionDate.value,
        totalFees: dom.totalFees.value === '' ? null : Number(dom.totalFees.value),
        feesPaid: dom.feesPaid.value === '' ? null : Number(dom.feesPaid.value)
        // pendingFees is deliberately NOT sent - the backend calculates it
    };
}

/** Returns an error message, or null when the data is valid. */
function validateFormData(data) {
    const nameResult = validateStudentName(data.studentName);
    if (!nameResult.valid) {
        dom.studentName.classList.add('is-invalid');
        dom.studentNameFeedback.textContent = nameResult.message;
        return nameResult.message;
    }
    if (!data.roomNumber) return 'Please select a room number.';
    if (!data.admissionDate) return 'Admission date is required.';
    if (data.admissionDate > todayISO()) return 'Admission date must not be in the future.';
    if (data.totalFees === null || data.totalFees <= 0) return 'Total fees must be greater than zero.';
    if (data.feesPaid === null || data.feesPaid < 0) return 'Fees paid must be zero or greater.';
    if (data.feesPaid > data.totalFees) return 'Fees paid must not exceed total fees.';
    return null;
}

function setMode(editingId) {
    state.editingId = editingId;
    const editing = editingId !== null;
    dom.formTitle.textContent = editing ? `Edit Student (ID ${editingId})` : 'Add Student';
    dom.btnAdd.disabled = editing;
    dom.btnUpdate.disabled = !editing;
    refreshRoomOptions();
}

function clearForm() {
    dom.studentFormEl.reset();
    dom.studentId.value = '';
    dom.pendingFees.value = '';
    dom.pendingFees.classList.remove('is-invalid');
    dom.studentName.classList.remove('is-invalid');
    dom.roomHint.textContent = 'Select a room to see its occupancy.';
    dom.admissionDate.max = todayISO();
    setMode(null);
}

/* ------------------------------- rooms ------------------------------- */

async function loadRooms() {
    try {
        state.rooms = await apiRequest(`${API_BASE}/rooms`);
    } catch (e) {
        // fallback so the dropdown is never empty: rooms 101..500
        state.rooms = Array.from({ length: 400 }, (_, i) => ({ roomNumber: String(101 + i), capacity: 3, occupied: 0 }));
    }

    if (dom.reportRoom.options.length <= 1) {
        state.rooms.forEach((room) => {
            dom.reportRoom.add(new Option(room.roomNumber, room.roomNumber));
        });
    }
    refreshRoomOptions();
}

/** Rebuilds the form dropdown with plain room numbers 101..500; full rooms are disabled. */
function refreshRoomOptions() {
    const select = dom.roomNumber;
    const selected = select.value;
    const editedStudent = state.editingId !== null
        ? state.allStudents.find((s) => s.studentId === state.editingId)
        : null;
    const ownRoom = editedStudent ? editedStudent.roomNumber : null;

    select.innerHTML = '';
    select.add(new Option('-- Select Room --', ''));
    state.rooms.forEach((room) => {
        const full = room.occupied >= room.capacity && room.roomNumber !== ownRoom;
        const option = new Option(
            full ? `${room.roomNumber} (Full)` : room.roomNumber,
            room.roomNumber
        );
        option.disabled = full;
        select.add(option);
    });
    select.value = selected;
    updateRoomHint();
}

function updateRoomHint() {
    const room = state.rooms.find((r) => r.roomNumber === dom.roomNumber.value);
    dom.roomHint.textContent = room
        ? `Room ${room.roomNumber}: ${room.occupied} of ${room.capacity} beds occupied.`
        : 'Select a room to see its occupancy.';
}

/* ----------------------------- rendering ----------------------------- */

function renderDashboard() {
    const students = state.allStudents;
    const occupiedRooms = new Set(students.map((s) => s.roomNumber)).size;
    const collected = students.reduce((sum, s) => sum + Number(s.feesPaid || 0), 0);
    const pending = students.reduce((sum, s) => sum + Number(s.pendingFees || 0), 0);

    dom.statTotalStudents.textContent = students.length;
    dom.statRoomsOccupied.textContent = state.rooms.length
        ? `${occupiedRooms} / ${state.rooms.length}` : String(occupiedRooms);
    dom.statFeesCollected.textContent = '\u20B9 ' + formatMoney(collected);
    dom.statPendingFees.textContent = '\u20B9 ' + formatMoney(pending);
}

function renderTable() {
    const term = state.searchTerm.trim().toLowerCase();
    const rows = state.displayed.filter((s) => s.studentName.toLowerCase().includes(term));

    if (rows.length === 0) {
        dom.tableBody.innerHTML =
            '<tr><td colspan="8" class="text-center text-muted py-4">No records found.</td></tr>';
        return;
    }

    dom.tableBody.innerHTML = rows.map((s) => {
        const pending = Number(s.pendingFees);
        const badge = pending > 0 ? 'text-bg-warning' : 'text-bg-success';
        return `<tr>
            <td>${escapeHtml(s.studentId)}</td>
            <td>${escapeHtml(s.studentName)}</td>
            <td>${escapeHtml(s.roomNumber)}</td>
            <td>${escapeHtml(s.admissionDate)}</td>
            <td class="text-end">${formatMoney(s.totalFees)}</td>
            <td class="text-end">${formatMoney(s.feesPaid)}</td>
            <td class="text-end"><span class="badge ${badge}">${formatMoney(s.pendingFees)}</span></td>
            <td class="text-center text-nowrap">
                <button type="button" class="btn btn-outline-primary btn-sm action-btn"
                        data-action="edit" data-id="${escapeHtml(s.studentId)}" title="Edit">
                    <i class="bi bi-pencil-square"></i><span class="d-none d-md-inline ms-1">Edit</span>
                </button>
                <button type="button" class="btn btn-outline-danger btn-sm action-btn"
                        data-action="delete" data-id="${escapeHtml(s.studentId)}" title="Delete">
                    <i class="bi bi-trash"></i><span class="d-none d-md-inline ms-1">Delete</span>
                </button>
            </td>
        </tr>`;
    }).join('');
}

function showView(students, label, isReport) {
    state.displayed = students;
    dom.viewLabel.textContent = label;
    dom.btnShowAll.classList.toggle('d-none', !isReport);
    renderTable();
}

/* ---------------------------- CRUD functions ------------------------- */

async function loadStudents() {
    try {
        const [students] = await Promise.all([apiRequest(API_BASE), loadRooms()]);
        state.allStudents = students;
        showView(students, 'All students', false);
        renderDashboard();
        refreshRoomOptions();
    } catch (error) {
        displayError(error.message);
        dom.tableBody.innerHTML =
            '<tr><td colspan="8" class="text-center text-danger py-4">Could not load students.</td></tr>';
    }
}

async function addStudent() {
    const data = readFormData();
    const problem = validateFormData(data);
    if (problem) { displayError(problem); return; }

    try {
        const created = await apiRequest(API_BASE, { method: 'POST', body: JSON.stringify(data) });
        displaySuccess(`Student "${created.studentName}" added with ID ${created.studentId}.`);
        clearForm();
        await loadStudents();
    } catch (error) {
        displayError(error.message);
        await loadRoomsSafely();
    }
}

async function updateStudent() {
    if (state.editingId === null) { displayError('Select a student to edit first.'); return; }

    const data = readFormData();
    const problem = validateFormData(data);
    if (problem) { displayError(problem); return; }

    try {
        const updated = await apiRequest(`${API_BASE}/${state.editingId}`, {
            method: 'PUT', body: JSON.stringify(data)
        });
        displaySuccess(`Student ID ${updated.studentId} updated successfully.`);
        clearForm();
        await loadStudents();
    } catch (error) {
        displayError(error.message);
        await loadRoomsSafely();
    }
}

async function deleteStudent(id) {
    try {
        await apiRequest(`${API_BASE}/${id}`, { method: 'DELETE' });
        displaySuccess(`Student ID ${id} deleted.`);
        if (state.editingId === id) { clearForm(); }
        await loadStudents();
    } catch (error) {
        displayError(error.message);
    }
}

function editStudent(id) {
    const student = state.allStudents.find((s) => s.studentId === id)
        || state.displayed.find((s) => s.studentId === id);
    if (!student) { displayError(`Student with ID ${id} was not found.`); return; }

    dom.studentId.value = student.studentId;
    dom.studentName.value = student.studentName;
    dom.admissionDate.value = student.admissionDate;
    dom.totalFees.value = student.totalFees;
    dom.feesPaid.value = student.feesPaid;
    dom.studentName.classList.remove('is-invalid');

    setMode(student.studentId);          // rebuilds dropdown so the student's own room stays selectable
    dom.roomNumber.value = student.roomNumber;
    updateRoomHint();
    calculatePendingFees();
    document.getElementById('studentForm').scrollIntoView({ behavior: 'smooth' });
    dom.studentName.focus();
}

async function loadRoomsSafely() {
    try { await loadRooms(); } catch (e) { /* ignore - error already shown */ }
}

/* ------------------------------ reports ------------------------------ */

async function loadPendingFeesReport() {
    try {
        const data = await apiRequest(`${API_BASE}/reports/pending-fees`);
        showView(data, `Pending fees report (${data.length})`, true);
        displaySuccess(`Pending fees report loaded: ${data.length} student(s).`);
    } catch (error) {
        displayError(error.message);
    }
}

async function loadRoomReport() {
    const room = dom.reportRoom.value;
    if (!room) { displayError('Please select a room for the room report.'); return; }
    try {
        const data = await apiRequest(`${API_BASE}/reports/room?roomNo=${encodeURIComponent(room)}`);
        showView(data, `Room ${room} report (${data.length})`, true);
        displaySuccess(`Room ${room} report loaded: ${data.length} student(s).`);
    } catch (error) {
        displayError(error.message);
    }
}

async function loadAdmissionReport() {
    const start = dom.reportStart.value;
    const end = dom.reportEnd.value;
    if (!start || !end) { displayError('Please select both start and end dates.'); return; }
    if (start > end) { displayError('Start date must not be after end date.'); return; }
    try {
        const url = `${API_BASE}/reports/admissions?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`;
        const data = await apiRequest(url);
        showView(data, `Admissions ${start} to ${end} (${data.length})`, true);
        displaySuccess(`Admission report loaded: ${data.length} student(s).`);
    } catch (error) {
        displayError(error.message);
    }
}

/* ------------------------------ listeners ---------------------------- */

function attachEventListeners() {
    if (listenersAttached) return;      // guarantees no duplicate listeners
    listenersAttached = true;

    // Student name: block invalid keys while typing + clean paste/drop/autofill
    dom.studentName.addEventListener('keydown', handleNameKeydown);
    dom.studentName.addEventListener('input', handleNameInput);

    // Pending fee calculation
    dom.totalFees.addEventListener('input', calculatePendingFees);
    dom.feesPaid.addEventListener('input', calculatePendingFees);

    // Block characters that make no sense in money fields (negative sign, exponent)
    [dom.totalFees, dom.feesPaid].forEach((input) => {
        input.addEventListener('keydown', (event) => {
            if (['-', '+', 'e', 'E'].includes(event.key)) event.preventDefault();
        });
    });

    // Room dropdown
    dom.roomNumber.addEventListener('change', updateRoomHint);

    // Form submission (Add mode)
    dom.studentFormEl.addEventListener('submit', (event) => {
        event.preventDefault();
        if (state.editingId !== null) { updateStudent(); } else { addStudent(); }
    });
    dom.btnUpdate.addEventListener('click', updateStudent);
    dom.btnClear.addEventListener('click', clearForm);

    // Edit / Delete buttons (event delegation - one listener for the whole table)
    dom.tableBody.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const id = Number(button.dataset.id);

        if (button.dataset.action === 'edit') {
            editStudent(id);
        } else if (button.dataset.action === 'delete') {
            const student = state.allStudents.find((s) => s.studentId === id);
            state.deleteId = id;
            dom.deleteModalBody.textContent =
                `Are you sure you want to delete ${student ? student.studentName : 'student ' + id} (ID ${id})? This cannot be undone.`;
            deleteModal.show();
        }
    });

    dom.btnConfirmDelete.addEventListener('click', async () => {
        const id = state.deleteId;
        deleteModal.hide();
        state.deleteId = null;
        if (id !== null) { await deleteStudent(id); }
    });

    // Reports
    dom.btnPendingReport.addEventListener('click', loadPendingFeesReport);
    dom.btnRoomReport.addEventListener('click', loadRoomReport);
    dom.btnAdmissionReport.addEventListener('click', loadAdmissionReport);
    dom.btnShowAll.addEventListener('click', loadStudents);

    // Search by student name
    dom.searchInput.addEventListener('input', (event) => {
        state.searchTerm = event.target.value;
        renderTable();
    });
}

/* -------------------------------- init -------------------------------- */

function cacheDom() {
    const ids = [
        'alertContainer', 'studentFormEl', 'studentId', 'studentName', 'studentNameFeedback', 'roomNumber',
        'roomHint', 'admissionDate', 'totalFees', 'feesPaid', 'pendingFees', 'formTitle',
        'btnAdd', 'btnUpdate', 'btnClear', 'reportRoom', 'reportStart', 'reportEnd',
        'btnPendingReport', 'btnRoomReport', 'btnAdmissionReport', 'btnShowAll', 'viewLabel',
        'searchInput', 'deleteModalBody', 'btnConfirmDelete',
        'statTotalStudents', 'statRoomsOccupied', 'statFeesCollected', 'statPendingFees'
    ];
    ids.forEach((id) => { dom[id] = document.getElementById(id); });
    dom.tableBody = document.getElementById('studentTableBody');
}

async function init() {
    cacheDom();
    deleteModal = new bootstrap.Modal(document.getElementById('deleteModal'));
    dom.admissionDate.max = todayISO();
    dom.reportEnd.max = todayISO();
    attachEventListeners();
    await loadStudents();
}

document.addEventListener('DOMContentLoaded', init);
