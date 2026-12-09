# HOSTEL MANAGEMENT SYSTEM (Spring Boot + MySQL + Bootstrap 5)
1.Technologies Used:

Backend: Java 17, Spring Boot 3.2.5

Frontend: HTML5, CSS3, JavaScript, Bootstrap 5

Database: MySQL

ORM: Spring Data JPA, Hibernate

Build Tool: Maven

API Testing: Postman

Database Tool: MySQL Workbench

Deployment: Docker, Railway

Version Control: Git, GitHub
## 1. Architecture
```
Browser (index.html + css/style.css + js/app.js, served by Spring Boot from /static)
   |  fetch() JSON over HTTP
   v
Layer 1  Presentation   controller/HostelController      REST endpoints, HTTP status codes only
Layer 2  Business       service/HostelService(+Impl)     validation, PendingFees, room capacity, duplicates
Layer 3  Persistence    repository/HostelRepository      JpaRepository<HostelStudent,Integer>
Layer 4  Database       MySQL  hostel_management.HostelStudents
Cross-cutting: dto/, entity/, exception/GlobalExceptionHandler (@RestControllerAdvice, JSON errors)
```
Dependencies (pom.xml): spring-boot-starter-web, spring-boot-starter-data-jpa, mysql-connector-j, spring-boot-starter-test. Java 17, Spring Boot 3.2.5.

## 2. Database setup
1. Open MySQL Workbench, connect to your local server.
2. Open `database/hostel_management.sql` and run it (creates `hostel_management` and `HostelStudents`, including the added `TotalFees` column).
(The app can also create the table itself: `spring.jpa.hibernate.ddl-auto=update`.)

## 3. Configuration (`src/main/resources/application.properties`)
- URL: `jdbc:mysql://localhost:3306/hostel_management`
- Database settings are read from environment variables: `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USERNAME`/`DB_PASSWORD`, or Railway's `MYSQLHOST`/`MYSQLPORT`/`MYSQLDATABASE`/`MYSQLUSER`/`MYSQLPASSWORD`. If none are set, it uses `localhost:3306`, database `hostel_management`, user `root`, password `your_mysql_password` (edit that default or set `DB_PASSWORD`). Never push a real password to GitHub.
- `PORT` (set by Railway) is used as the server port; default 8080.
- `CORS_ALLOWED_ORIGINS` (default `*`) lists browser origins allowed to call `/api/**`.
- `hostel.room.capacity=3` : max students per room (change freely).
- `hostel.room.min=101` / `hostel.room.max=500` : allowed rooms 101 to 500 (the frontend dropdowns are loaded from the backend).
- Port 8080.


'''text
Hostel-Management-System/
│
├── pom.xml
├── Dockerfile
├── railway.json
├── .dockerignore
├── .gitignore
├── README.md
│
├── database/
│   └── hostel_management.sql
│
└── src/
    └── main/
        ├── java/
        │   └── [your-package-name]/
        │       ├── HostelManagementApplication.java
        │       │
        │       ├── entity/
        │       │   └── HostelStudent.java
        │       │
        │       ├── dto/
        │       │   └── HostelStudentDTO.java
        │       │
        │       ├── repository/
        │       │   └── HostelRepository.java
        │       │
        │       ├── service/
        │       │   ├── HostelService.java
        │       │   └── HostelServiceImpl.java
        │       │
        │       ├── controller/
        │       │   └── HostelController.java
        │       │
        │       └── exception/
        │           └── GlobalExceptionHandler.java
        │
        └── resources/
            ├── application.properties
            │
            └── static/
                ├── index.html
                ├── api.html
                ├── css/
                │   └── style.css
                │
                └── js/
                    └── app.js
'''

## 4. Run in Eclipse
1. File > Import > Maven > Existing Maven Projects > select this folder > Finish.
2. Use a JDK 17 or newer (Window > Preferences > Java > Installed JREs). Right-click project > Maven > Update Project (Force Update).
3. Set credentials: Run > Run Configurations > Java Application > HostelManagementApplication > Environment tab > add `DB_USERNAME` and `DB_PASSWORD`.
4. Right-click `HostelManagementApplication.java` > Run As > Java Application.
5. Open http://localhost:8080 . (Command line alternative: `mvn spring-boot:run`.)
The Bootstrap CSS/JS/icons are loaded from the jsDelivr CDN, so the browser needs internet access.

## 5. Postman tests (base URL `http://localhost:8080/api/v1/hostel-students`)
Header for POST/PUT: `Content-Type: application/json`

| # | Test | Request | Expected |
|---|------|---------|----------|
| 1 | Add student | POST `/` body below | 201, JSON with `studentId` and `pendingFees: 30000.00` |
| 2 | All students | GET `/` | 200, array |
| 3 | By ID | GET `/1` | 200, one student |
| 4 | Update | PUT `/1` (change `feesPaid` to 50000) | 200, `pendingFees: 0.00` |
| 5 | Delete | DELETE `/1` | 204, empty body |
| 6 | Pending report | GET `/reports/pending-fees` | 200, only students with PendingFees > 0 |
| 7 | Room report | GET `/reports/room?roomNo=101` | 200 |
| 8 | Admissions report | GET `/reports/admissions?start=2026-01-01&end=2026-12-31` | 200 |
| 9 | Invalid name | `"studentName":"keerti123"` (also `keerti@magar`, `Keerti_Magar`) | 400, name message |
| 10 | Negative fees | `"feesPaid": -100` or `"totalFees": 0` | 400 |
| 11 | Paid > total | `"totalFees":1000,"feesPaid":2000` | 400 "Fees paid must not exceed total fees." |
| 12 | Invalid room | `"roomNumber":"999"` | 400 "Invalid room number..." |
| 13 | Future date | `"admissionDate":"2030-01-01"` | 400 "must not be in the future" |
| 14 | Missing ID | GET `/9999` | 404 "Student not found with ID: 9999" |
| 15 | Room full | POST 4 different valid students into `101` (default capacity 3) | 4th returns 409 "Room 101 is full" |
| 16 | Bad query param | `/reports/admissions?start=abc&end=2026-12-31` | 400 |
| 17 | Fake pending fee | add `"pendingFees": 1` to a POST | ignored; backend returns the calculated value |

Sample valid body:
```json
{
  "studentName": "keerti magar",
  "roomNumber": "101",
  "admissionDate": "2026-07-01",
  "totalFees": 50000.00,
  "feesPaid": 20000.00
}
```
Sample 201 response:
```json
{
  "studentId": 1,
  "studentName": "keerti magar",
  "roomNumber": "101",
  "admissionDate": "2026-07-01",
  "totalFees": 50000.00,
  "feesPaid": 20000.00,
  "pendingFees": 30000.00
}
```
Sample error response (400):
```json
{
  "timestamp": "2026-12-06T10:15:30.123",
  "status": 400,
  "error": "Bad Request",
  "message": "Fees paid must not exceed total fees.",
  "path": "/api/v1/hostel-students"
}
```
Extra helper endpoint used by the dropdowns: `GET /rooms` returns `[{"roomNumber":"101","capacity":3,"occupied":1}, ...]`.

## 6. Verify data in MySQL Workbench
```sql
USE hostel_management;
SELECT * FROM HostelStudents;
SELECT * FROM HostelStudents WHERE PendingFees > 0;
SELECT RoomNumber, COUNT(*) AS occupied FROM HostelStudents GROUP BY RoomNumber;
SELECT StudentID, TotalFees - FeesPaid AS expected, PendingFees FROM HostelStudents;  -- the two columns must match
```
Add/update/delete in the browser or Postman, then re-run the query (Ctrl+Enter).

## 7. Push to GitHub
```bash
cd hostel-management-system
git init
git add .
git commit -m "Hostel Management System - Spring Boot mini project"
git branch -M main
git remote add origin https://github.com/<your-username>/hostel-management-system.git
git push -u origin main
```
Create the empty repository on github.com first. `.gitignore` already excludes `target/` and IDE files. Check `application.properties` contains no real password before committing.

## 8. Verification checklist
- [ ] `HOSTEL MANAGEMENT SYSTEM` visible in navbar and browser tab.
- [ ] Table `HostelStudents` has 7 columns incl. TotalFees.
- [ ] Typing digits or symbols in Student Name is blocked as you type; `keerti123` becomes `keerti`; `Keerti Magar`, `KEERTI MAGAR` and `keerti magar` are accepted.
- [ ] Room is a dropdown; full rooms show FULL and are disabled.
- [ ] Pending Fees field is read-only and updates while typing.
- [ ] Add, edit (same form), delete (confirmation modal) work and survive a page refresh.
- [ ] Dashboard cards change after add/delete.
- [ ] Three reports fill the table; "Show all" returns to the full list; search filters by name.
- [ ] Postman cases 1-17 return the expected status codes.

URL mapping check (frontend `API_BASE = /api/v1/hostel-students`):
POST `API_BASE`, GET `API_BASE`, PUT/DELETE `API_BASE/{id}`, GET `API_BASE/reports/pending-fees`, `API_BASE/reports/room?roomNo=`, `API_BASE/reports/admissions?start=&end=`, `API_BASE/rooms` (all match `HostelController`).
JSON fields (`studentId, studentName, roomNumber, admissionDate, totalFees, feesPaid, pendingFees`) match `HostelStudentDTO`, `HostelStudent` fields, and the columns `StudentID ... PendingFees`.


## API guide page
Open http://localhost:8080/api.html : a table of every endpoint (like the Lumen Box Office guide). Click a method button (POST / GET / PUT / DELETE) to send that request live and see the JSON response.


## Deploy on Railway
1. Push this folder to a GitHub repository (the `Dockerfile` and `railway.json` must be in the repo root).
2. Railway > New Project > **Deploy from GitHub repo** > pick the repository. Railway builds it with the `Dockerfile`.
3. In the same project click **+ New > Database > Add MySQL**.
4. Open your app service > **Variables** and add these (Railway reference variables, so the values always match the MySQL service; replace `MySQL` with your MySQL service's name if different):
   - `MYSQLHOST` = `${{MySQL.MYSQLHOST}}`
   - `MYSQLPORT` = `${{MySQL.MYSQLPORT}}`
   - `MYSQLDATABASE` = `${{MySQL.MYSQLDATABASE}}`
   - `MYSQLUSER` = `${{MySQL.MYSQLUSER}}`
   - `MYSQLPASSWORD` = `${{MySQL.MYSQLPASSWORD}}`
   - (optional) `CORS_ALLOWED_ORIGINS` = your frontend URL if the frontend is hosted separately.
   `PORT` is set by Railway automatically; do not set it yourself.
5. App service > **Settings > Networking > Generate Domain**. Open `https://<your-domain>/` (dashboard), `/api.html` (API guide) and `/health`.
6. The `HostelStudents` table is created automatically on first start (`ddl-auto=update`). If the deploy fails, check **Deployments > View logs**: "Communications link failure" or "Access denied" means a MYSQL* variable is missing or wrong.

7. https://hostel-management-system-production-d27cccb6.up.railway.app/

<img width="1886" height="865" alt="Screenshot 2026-12-06 232122" src="https://github.com/user-attachments/assets/2fba0b6e-162c-43aa-b7cf-62a1863d6fad" />

<img width="1779" height="871" alt="Screenshot 2026-12-06 232138" src="https://github.com/user-attachments/assets/c72a11d2-1e22-437a-821a-5dbe96088411" />
<img width="1795" height="731" alt="Screenshot 2026-12-06 232204" src="https://github.com/user-attachments/assets/ee09e50d-219b-4755-907e-4171934d2bad" />


<img width="1102" height="262" alt="Screenshot 2026-12-08 150016" src="https://github.com/user-attachments/assets/df3700cc-8d04-4021-8beb-29aeb07af3f4" />
