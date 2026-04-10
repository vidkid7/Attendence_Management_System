# Requirements Document

## Introduction

The Automatic Attendance System is a full-stack web application designed for educational institutions in Nepal. The system integrates fingerprint biometric devices to automate attendance tracking across multiple organizational levels (Municipality, School, Teacher). It provides role-based access control, real-time data processing, and advanced analytics dashboards tailored to the Nepalese education system structure.

## Glossary

- **System**: The Automatic Attendance System application (frontend and backend combined)
- **Frontend**: The React-based user interface application
- **Backend**: The Node.js server application with REST API
- **Database**: The persistent data storage system
- **Fingerprint_Device**: The biometric hardware device used to capture fingerprint data
- **Municipality_Admin**: The highest-level user role managing multiple schools
- **School_Admin**: The user role managing a single school and its teachers
- **Teacher_Admin**: The user role managing subject-specific classes and sections
- **Attendance_Record**: A single record of attendance status for a person at a specific time
- **Dashboard**: The role-specific analytics and visualization interface
- **Environment_Config**: The .env configuration file containing system settings
- **API**: The RESTful interface between Frontend and Backend
- **Session**: An authenticated user's active connection to the System
- **Audit_Log**: A record of system actions for tracking and compliance
- **Class**: A grade level in the Nepalese education system (e.g., Class 1-12)
- **Section**: A division within a Class (e.g., Section A, B, C)
- **Subject**: An academic subject taught by a Teacher_Admin
- **Attendance_Status**: The state of attendance (Present, Late, Absent)
- **Real_Time_Data**: Data that updates immediately upon database changes
- **Job_Queue**: The asynchronous task processing system using Bull and Redis
- **Worker_Service**: The background service that processes jobs from Job_Queue
- **Offline_Storage**: Local storage on Fingerprint_Device when network is unavailable
- **Sync_Operation**: The process of reconciling Offline_Storage with Database
- **Tenant**: A municipality instance with isolated data and configuration
- **Cache_Layer**: The Redis-based caching system for performance optimization
- **Archive**: Historical data moved from active Database to long-term storage
- **Device_Registry**: The system component managing Fingerprint_Device registration and status
- **Conflict_Resolution**: The algorithm for handling duplicate or conflicting attendance records
- **Rate_Limiter**: The component preventing API abuse through request throttling
- **Token**: The authentication credential issued to authenticated users
- **Biometric_Template**: The encrypted fingerprint data stored in Database
- **Log_Level**: The severity classification for system logs (DEBUG, INFO, WARN, ERROR, FATAL)
- **Monitoring_Service**: External tools for system health tracking (Prometheus, Grafana)
- **Migration_Script**: Database schema change automation for version upgrades
- **Integration_Point**: External system connection interface for third-party services
- **Platform_Admin**: The system-level super-admin role responsible for provisioning Tenants and managing Municipality_Admin accounts; operates above the multi-tenant hierarchy
- **Bikram_Sambat**: The Vikram Samvat (BS) lunisolar calendar used in Nepal, approximately 56.7 years ahead of the Gregorian (AD) calendar
- **MFA**: Multi-Factor Authentication using a Time-based One-Time Password (TOTP) as a second authentication factor
- **RTO**: Recovery Time Objective — the maximum acceptable duration of system downtime following a failure before restoration must be complete
- **RPO**: Recovery Point Objective — the maximum acceptable amount of data loss measured in time following a failure
- **Correction_Window**: The configurable time period (default 24 hours) after an Attendance_Record is created during which authorized users may modify the Attendance_Status
- **PWA**: Progressive Web App — a web application that uses service workers and manifests to provide offline capability and installability

## Requirements

### Requirement 1: User Authentication and Authorization

**User Story:** As a system administrator, I want secure role-based authentication, so that only authorized users can access appropriate system features.

#### Acceptance Criteria

1. WHEN a user submits valid credentials, THE Backend SHALL authenticate the user and create a Session
2. WHEN a user submits invalid credentials, THE Backend SHALL reject authentication and return an error message
3. THE Backend SHALL assign exactly one role (Platform_Admin, Municipality_Admin, School_Admin, or Teacher_Admin) to each authenticated user
4. WHEN a Session expires, THE System SHALL require re-authentication
5. THE Backend SHALL enforce role-based access control for all API endpoints
6. WHEN an unauthorized user attempts to access a restricted resource, THE Backend SHALL return an authorization error
7. WHEN a user fails authentication 5 times within 15 minutes, THE Backend SHALL lock the account for 30 minutes
8. THE Backend SHALL issue Token with 24-hour expiration and refresh Token with 7-day expiration
9. WHEN a Token expires, THE Backend SHALL allow Session renewal using valid refresh Token
10. THE Backend SHALL prevent role escalation by validating role assignments against Database on each request
11. THE Backend SHALL implement CSRF protection using double-submit cookie pattern for all state-changing operations (see also Req 26.7)
12. THE System SHALL support optional TOTP-based MFA for Municipality_Admin and Platform_Admin accounts; WHEN MFA is enabled, THE Backend SHALL require a valid TOTP code after password verification before issuing a Token
13. THE Backend SHALL limit each user to a maximum of 5 concurrent active Sessions; WHEN the limit is exceeded, THE Backend SHALL invalidate the oldest Session before creating a new one

### Requirement 2: Municipality Admin Role Management

**User Story:** As a Municipality Admin, I want to manage multiple schools and view aggregated attendance data, so that I can oversee the entire municipality's educational attendance.

#### Acceptance Criteria

1. THE System SHALL allow Municipality_Admin to view attendance data from all schools within their municipality
2. THE System SHALL allow Municipality_Admin to create, update, and deactivate School_Admin accounts
3. THE System SHALL allow Municipality_Admin to view school-wise attendance aggregations
4. WHEN Municipality_Admin accesses the Dashboard, THE Frontend SHALL display municipality-level analytics
5. THE Backend SHALL restrict Municipality_Admin from accessing individual student records directly
6. THE System SHALL allow Municipality_Admin to generate municipality-wide attendance reports

### Requirement 3: School Admin Role Management

**User Story:** As a School Admin, I want to manage teachers and view school-wide attendance, so that I can monitor my school's attendance performance.

#### Acceptance Criteria

1. THE System SHALL allow School_Admin to view attendance data only from their assigned school
2. THE System SHALL allow School_Admin to create, update, and deactivate Teacher_Admin accounts
3. THE System SHALL allow School_Admin to view class-wise and section-wise attendance aggregations
4. WHEN School_Admin accesses the Dashboard, THE Frontend SHALL display school-level analytics
5. THE Backend SHALL restrict School_Admin from accessing data from other schools
6. THE System SHALL allow School_Admin to assign teachers to subjects, classes, and sections

### Requirement 4: Teacher Admin Role Management

**User Story:** As a Teacher Admin, I want to view and manage attendance for my assigned classes, so that I can track student participation in my subjects.

#### Acceptance Criteria

1. THE System SHALL allow Teacher_Admin to view attendance data only for their assigned subjects, classes, and sections
2. THE System SHALL allow Teacher_Admin to manually mark or correct attendance records
3. WHEN Teacher_Admin accesses the Dashboard, THE Frontend SHALL display subject-wise and section-wise analytics
4. THE Backend SHALL restrict Teacher_Admin from accessing data outside their assignments
5. THE System SHALL allow Teacher_Admin to view individual student attendance history
6. THE System SHALL allow Teacher_Admin to generate attendance reports for their classes

### Requirement 5: Fingerprint Device Integration

**User Story:** As a student or staff member, I want to mark my attendance using a fingerprint device, so that attendance is recorded automatically and accurately.

#### Acceptance Criteria

1. WHEN a fingerprint is scanned on Fingerprint_Device, THE Backend SHALL receive the biometric data
2. WHEN valid biometric data is received, THE Backend SHALL identify the person and create an Attendance_Record
3. WHEN biometric data cannot be matched, THE Backend SHALL log an unrecognized attempt
4. THE Backend SHALL determine Attendance_Status (Present, Late, Absent) based on timestamp and configured time windows
5. WHEN an Attendance_Record is created, THE System SHALL update Real_Time_Data in the Database
6. THE Backend SHALL handle multiple concurrent fingerprint scans from different devices
7. WHEN Fingerprint_Device connection fails, THE Backend SHALL log the error and alert administrators

### Requirement 6: Nepalese Education System Structure

**User Story:** As a system user in Nepal, I want the system to reflect the Nepalese education structure, so that it aligns with local educational standards.

#### Acceptance Criteria

1. THE System SHALL support Class levels from 1 to 12 following the Nepalese education system
2. THE System SHALL support Early Childhood Development (ECD) levels (Nursery, LKG, UKG)
3. THE System SHALL categorize classes into Basic Level (1-8), Secondary Level (9-10), and Higher Secondary Level (11-12)
4. THE System SHALL support multiple sections per class
5. THE System SHALL support the Nepalese grading system and academic calendar
6. THE Database SHALL store school affiliation information (government, community, private, institutional)
7. THE System SHALL display all dates in both Bikram_Sambat (BS) and Gregorian (AD) formats; users SHALL be able to toggle their preferred calendar display in profile settings
8. THE Backend SHALL accept date inputs in both BS and AD formats and convert to UTC for storage

### Requirement 7: Dynamic System Configuration

**User Story:** As a system deployer, I want to configure system settings via environment variables, so that the system can be deployed across different institutions without code changes.

#### Acceptance Criteria

1. THE Backend SHALL read configuration from Environment_Config file on startup
2. THE Environment_Config SHALL include school name, contact information, database credentials, and API keys
3. WHEN Environment_Config is missing required variables, THE Backend SHALL fail to start and log descriptive errors
4. THE Backend SHALL support configuration for fingerprint device connection parameters
5. THE Backend SHALL support configuration for attendance time windows (late threshold, absent threshold)
6. THE System SHALL support configuration for session timeout duration
7. THE Backend SHALL validate all configuration values on startup

### Requirement 8: Real-Time Dashboard for Municipality Admin

**User Story:** As a Municipality Admin, I want a real-time dashboard with municipality-wide analytics, so that I can monitor attendance trends across all schools.

#### Acceptance Criteria

1. WHEN Municipality_Admin accesses the Dashboard, THE Frontend SHALL display Real_Time_Data from all schools
2. THE Dashboard SHALL display total attendance percentage across the municipality
3. THE Dashboard SHALL display school-wise attendance comparison charts
4. THE Dashboard SHALL display attendance trends over time (daily, weekly, monthly)
5. WHEN Database updates occur, THE Frontend SHALL refresh Dashboard data within 5 seconds
6. THE Dashboard SHALL display the count of Present, Late, and Absent statuses aggregated by school
7. THE Dashboard SHALL provide filtering options by date range, school, and class level

### Requirement 9: Real-Time Dashboard for School Admin

**User Story:** As a School Admin, I want a real-time dashboard with school-level analytics, so that I can monitor attendance patterns in my school.

#### Acceptance Criteria

1. WHEN School_Admin accesses the Dashboard, THE Frontend SHALL display Real_Time_Data from their school only
2. THE Dashboard SHALL display class-wise and section-wise attendance breakdowns
3. THE Dashboard SHALL display teacher-wise attendance statistics
4. THE Dashboard SHALL display daily attendance summary with Present, Late, and Absent counts
5. WHEN Database updates occur, THE Frontend SHALL refresh Dashboard data within 5 seconds
6. THE Dashboard SHALL display attendance trends with visual charts and graphs
7. THE Dashboard SHALL highlight classes or sections with attendance below configured thresholds

### Requirement 10: Real-Time Dashboard for Teacher Admin

**User Story:** As a Teacher Admin, I want a real-time dashboard showing my subject and class attendance, so that I can track student participation.

#### Acceptance Criteria

1. WHEN Teacher_Admin accesses the Dashboard, THE Frontend SHALL display Real_Time_Data for their assigned subjects and sections
2. THE Dashboard SHALL display individual student attendance records with names and statuses
3. THE Dashboard SHALL display subject-wise attendance percentages
4. THE Dashboard SHALL display section-wise attendance comparison
5. WHEN Database updates occur, THE Frontend SHALL refresh Dashboard data within 5 seconds
6. THE Dashboard SHALL display attendance history for each student over a selected time period
7. THE Dashboard SHALL allow filtering by date, section, and attendance status

### Requirement 11: Database Schema and Relationships

**User Story:** As a system architect, I want a well-designed database schema with proper relationships, so that data integrity is maintained and queries are efficient.

#### Acceptance Criteria

1. THE Database SHALL enforce foreign key relationships between users, schools, classes, sections, and subjects
2. THE Database SHALL enforce referential integrity for all Attendance_Record entries
3. THE Database SHALL use indexes on frequently queried fields (user_id, school_id, class_id, timestamp)
4. THE Database SHALL store user role assignments with proper constraints
5. THE Database SHALL maintain cascade delete rules to prevent orphaned records
6. THE Database SHALL enforce unique constraints on fingerprint biometric identifiers
7. THE Database SHALL support transactions for multi-step operations

### Requirement 12: API Architecture

**User Story:** As a frontend developer, I want a well-structured REST API, so that I can build responsive user interfaces efficiently.

#### Acceptance Criteria

1. THE Backend SHALL expose RESTful API endpoints following standard HTTP methods (GET, POST, PUT, DELETE)
2. THE API SHALL return responses in JSON format with consistent structure
3. WHEN an API request succeeds, THE Backend SHALL return appropriate success status codes (200, 201)
4. WHEN an API request fails, THE Backend SHALL return appropriate error status codes (400, 401, 403, 404, 500) with descriptive messages
5. THE API SHALL implement request validation and return validation errors before processing
6. THE API SHALL support pagination for endpoints returning large datasets
7. THE API SHALL include API versioning in the endpoint paths
8. THE Backend SHALL implement rate limiting to prevent API abuse
9. THE Backend SHALL expose auto-generated OpenAPI 3.0 documentation at /api/docs with request/response schemas, authentication requirements, and example payloads for all endpoints

### Requirement 13: Attendance Record Management

**User Story:** As a teacher or administrator, I want to view and manage attendance records, so that I can ensure accuracy and make corrections when needed.

#### Acceptance Criteria

1. THE System SHALL allow authorized users to view Attendance_Record history based on their role permissions
2. THE System SHALL allow Teacher_Admin and School_Admin to manually create Attendance_Record entries
3. THE System SHALL allow authorized users to update Attendance_Status within the Correction_Window (default 24 hours, configurable per school by School_Admin); this time window supersedes and is the normative definition referenced in Business Rule "Attendance Overwrite"
4. WHEN an Attendance_Record is modified, THE System SHALL create an Audit_Log entry
5. THE System SHALL prevent deletion of Attendance_Record entries
6. THE System SHALL display the creation timestamp and last modification timestamp for each Attendance_Record
7. THE Backend SHALL validate that attendance dates are not in the future

### Requirement 14: Error Handling and Logging

**User Story:** As a system administrator, I want comprehensive error handling and logging, so that I can troubleshoot issues and maintain system reliability.

#### Acceptance Criteria

1. WHEN an error occurs in the Backend, THE System SHALL log the error with timestamp, severity level, and context
2. WHEN an error occurs in the Frontend, THE System SHALL display user-friendly error messages
3. THE Backend SHALL log all API requests with timestamp, endpoint, user, and response status
4. WHEN a database operation fails, THE Backend SHALL log the error and return a generic error message to the client
5. THE System SHALL implement centralized error handling middleware in the Backend
6. THE Backend SHALL log Fingerprint_Device connection errors with device identifiers
7. THE System SHALL rotate log files when they exceed a configured size limit
8. THE Backend SHALL support Log_Level configuration (DEBUG, INFO, WARN, ERROR, FATAL)
9. THE Backend SHALL send ERROR and FATAL logs to Monitoring_Service for alerting
10. THE Backend SHALL aggregate logs in centralized logging system for analysis
11. WHEN system errors exceed 10 per minute, THE Backend SHALL trigger alert to administrators

### Requirement 15: Data Validation and Integrity

**User Story:** As a system user, I want the system to validate all input data, so that data integrity is maintained and errors are prevented.

#### Acceptance Criteria

1. WHEN a user submits form data, THE Frontend SHALL validate input fields before sending to the Backend
2. WHEN the Backend receives a request, THE Backend SHALL validate all input parameters
3. THE Backend SHALL reject requests with invalid data types, formats, or ranges
4. THE System SHALL validate email addresses, phone numbers, and other formatted fields
5. THE Backend SHALL sanitize all user input to prevent SQL injection and XSS attacks
6. WHEN validation fails, THE System SHALL return specific error messages indicating which fields are invalid
7. THE Database SHALL enforce data type constraints and NOT NULL constraints
8. THE Backend SHALL use parameterized queries for all Database operations to prevent SQL injection
9. THE Frontend SHALL encode all user-generated content before rendering to prevent XSS attacks
10. THE Backend SHALL validate Content-Type headers and reject unexpected content types

### Requirement 16: Audit Trail and Compliance

**User Story:** As a system administrator, I want an audit trail of all system actions, so that I can track changes and ensure compliance.

#### Acceptance Criteria

1. WHEN a user creates, updates, or deletes a record, THE Backend SHALL create an Audit_Log entry
2. THE Audit_Log SHALL include user identifier, action type, timestamp, affected record, and old/new values
3. THE System SHALL allow authorized users to view Audit_Log entries scoped to their access level: Platform_Admin may view all logs system-wide; Municipality_Admin may view logs for their municipality only; School_Admin may view logs for their school only; Teacher_Admin has no access to Audit_Log entries
4. THE Backend SHALL prevent modification or deletion of Audit_Log entries
5. THE System SHALL log all authentication attempts (successful and failed)
6. THE System SHALL log all role and permission changes
7. THE Backend SHALL retain Audit_Log entries for a configured retention period

### Requirement 17: Performance and Scalability

**User Story:** As a system administrator, I want the system to handle high load efficiently, so that it remains responsive during peak usage times.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE Frontend SHALL display initial data within 2 seconds
2. WHEN an API request is made, THE Backend SHALL respond within 500 milliseconds for simple queries
3. THE Backend SHALL support at least 100 concurrent user sessions
4. THE Backend SHALL handle at least 50 fingerprint scans per minute per device
5. THE Database SHALL execute complex aggregation queries within 3 seconds
6. THE System SHALL implement caching for frequently accessed data
7. THE Backend SHALL implement database connection pooling
8. THE Backend SHALL cache Dashboard aggregation data in Cache_Layer with 60-second TTL
9. THE Database SHALL use indexes on user_id, school_id, class_id, section_id, and timestamp fields
10. THE Backend SHALL implement connection pool with minimum 10 and maximum 50 connections
11. THE Frontend SHALL serve static assets through CDN for reduced latency
12. THE Frontend SHALL implement lazy loading for Dashboard charts and large data tables
13. THE Backend SHALL optimize queries using EXPLAIN analysis and add indexes for slow queries

### Requirement 18: Report Generation

**User Story:** As an administrator or teacher, I want to generate attendance reports, so that I can analyze attendance patterns and share data with stakeholders.

#### Acceptance Criteria

1. THE System SHALL allow authorized users to generate attendance reports based on their role permissions
2. THE System SHALL support report generation for custom date ranges
3. THE System SHALL support report filtering by school, class, section, subject, and student
4. THE System SHALL generate reports in PDF and CSV formats
5. WHEN a report is generated, THE Backend SHALL include summary statistics (total present, late, absent, percentages)
6. THE System SHALL allow users to download generated reports
7. THE Backend SHALL generate reports asynchronously for large datasets and notify users when complete
8. THE Worker_Service SHALL delete generated report files 7 days after generation or after the user's first download, whichever is later, to prevent unbounded storage growth
9. THE System SHALL support scheduled recurring reports (daily, weekly, monthly) configurable by School_Admin and Municipality_Admin; THE Worker_Service SHALL generate and deliver these reports automatically at the configured schedule

### Requirement 19: User Profile Management

**User Story:** As a system user, I want to manage my profile information, so that my contact details and preferences are up to date.

#### Acceptance Criteria

1. THE System SHALL allow users to view their profile information
2. THE System SHALL allow users to update their contact information (email, phone number)
3. THE System SHALL allow users to change their password
4. WHEN a user changes their password, THE Backend SHALL require the current password for verification
5. THE Backend SHALL enforce password complexity requirements (minimum length, character types)
6. THE System SHALL allow users to upload a profile photo; uploaded files SHALL be limited to JPEG, PNG, or WebP formats with a maximum size of 2 MB; THE Backend SHALL validate file type via content inspection (not extension alone) before storing
7. WHEN profile information is updated, THE Backend SHALL create an Audit_Log entry
8. THE System SHALL provide a password reset flow for unauthenticated users: THE Backend SHALL accept the user's registered email address, issue a single-use password reset token with 15-minute expiration, send the token via email as a secure link, and invalidate the token after use or expiry
9. WHEN a password reset token is used, THE Backend SHALL invalidate all active Sessions for that account

### Requirement 20: Notification System

**User Story:** As a system user, I want to receive notifications about important events, so that I stay informed about attendance issues and system updates.

#### Acceptance Criteria

1. WHEN attendance falls below a configured threshold, THE System SHALL notify the relevant School_Admin
2. WHEN a Fingerprint_Device fails or disconnects, THE System SHALL notify Municipality_Admin and School_Admin
3. THE System SHALL allow users to configure their notification preferences
4. THE Frontend SHALL display in-app notifications in real-time
5. THE Backend SHALL support email notifications for critical events
6. WHEN a Teacher_Admin manually corrects attendance, THE System SHALL notify the School_Admin
7. THE System SHALL maintain a notification history viewable by users

### Requirement 21: Backup and Recovery

**User Story:** As a system administrator, I want automated backup and recovery capabilities, so that data is protected against loss.

#### Acceptance Criteria

1. THE Backend SHALL perform automated Database backups at configured intervals
2. THE Backend SHALL store backup files in a secure location separate from the primary Database
3. THE System SHALL retain backups for a configured retention period
4. THE Backend SHALL verify backup integrity after each backup operation
5. THE System SHALL provide a recovery procedure to restore from backups
6. WHEN a backup fails, THE Backend SHALL log the error and alert administrators
7. THE Backend SHALL support point-in-time recovery for the Database
8. THE System SHALL define and document a Recovery Time Objective (RTO) of 30 minutes and a Recovery Point Objective (RPO) of 1 hour; backup intervals and replication strategy SHALL be configured to meet these objectives
9. THE Backend SHALL perform a backup integrity test monthly by restoring to a staging environment and verifying data consistency

### Requirement 22: Multi-Device Support

**User Story:** As a system user, I want to access the system from various devices, so that I can work from desktop, tablet, or mobile.

#### Acceptance Criteria

1. THE Frontend SHALL implement responsive design for desktop, tablet, and mobile screen sizes
2. THE Frontend SHALL maintain functionality across different screen sizes
3. THE Frontend SHALL optimize Dashboard layouts for mobile viewing
4. THE Frontend SHALL support touch interactions for mobile devices
5. THE Frontend SHALL be compatible with modern web browsers (Chrome, Firefox, Safari, Edge)
6. THE Frontend SHALL maintain consistent user experience across devices
7. THE Frontend SHALL optimize image and asset loading for mobile networks
8. THE Frontend SHALL be implemented as a Progressive Web App (PWA) with a service worker, providing installability on mobile home screens and offline fallback pages for low-bandwidth Nepal deployments
9. WHEN the PWA is offline, THE Frontend SHALL display cached Dashboard data with an offline indicator and queue user actions for submission when connectivity is restored

### Requirement 23: Data Export and Import

**User Story:** As a system administrator, I want to export and import data, so that I can migrate data or integrate with other systems.

#### Acceptance Criteria

1. THE System SHALL allow Municipality_Admin to export attendance data in CSV format
2. THE System SHALL allow School_Admin to export school-specific data in CSV format
3. THE System SHALL allow bulk import of student and teacher data via CSV files
4. WHEN importing data, THE Backend SHALL validate all records before committing to the Database
5. WHEN import validation fails, THE Backend SHALL return a detailed error report indicating invalid records
6. THE System SHALL support export of user lists with role assignments
7. THE Backend SHALL log all import and export operations in the Audit_Log

### Requirement 24: Fingerprint Enrollment

**User Story:** As a system administrator, I want to enroll users' fingerprints, so that they can use the biometric attendance system.

#### Acceptance Criteria

1. THE System SHALL allow authorized users to initiate fingerprint enrollment for students and staff
2. WHEN a fingerprint is captured during enrollment, THE Backend SHALL store the biometric template in the Database
3. THE Backend SHALL associate each biometric template with exactly one user account
4. THE Backend SHALL prevent duplicate fingerprint enrollments
5. WHEN fingerprint enrollment fails, THE System SHALL provide guidance for re-enrollment
6. THE System SHALL allow re-enrollment to update existing fingerprint templates
7. THE Backend SHALL validate fingerprint quality during enrollment
8. THE Backend SHALL encrypt Biometric_Template using AES-256 before storing in Database
9. THE Backend SHALL encrypt Biometric_Template during transmission using TLS 1.3
10. THE Backend SHALL never log or expose raw biometric data in API responses or logs
11. THE System SHALL support a bulk enrollment session mode allowing School_Admin to initiate sequential enrollment for multiple students on a single Fingerprint_Device without re-authenticating for each student; THE Backend SHALL log each individual enrollment in the Audit_Log

### Requirement 25: Attendance Time Window Configuration

**User Story:** As a School Admin, I want to configure attendance time windows, so that the system correctly categorizes Present, Late, and Absent statuses.

#### Acceptance Criteria

1. THE System SHALL allow School_Admin to configure the start time for each class period
2. THE System SHALL allow School_Admin to configure the late threshold (minutes after start time)
3. THE System SHALL allow School_Admin to configure the absent threshold (time after which attendance cannot be marked)
4. WHEN a fingerprint is scanned, THE Backend SHALL determine Attendance_Status based on configured time windows
5. THE System SHALL support different time windows for different classes or sections
6. THE Backend SHALL validate that time window configurations are logically consistent
7. THE System SHALL apply time window changes to future attendance records only

### Requirement 26: Session Management

**User Story:** As a system user, I want secure session management, so that my account remains protected while I use the system.

#### Acceptance Criteria

1. WHEN a user authenticates successfully, THE Backend SHALL create a Session with a unique token
2. THE Backend SHALL set Session expiration based on configured timeout duration
3. WHEN a Session expires, THE Frontend SHALL redirect the user to the login page
4. THE System SHALL allow users to manually log out and invalidate their Session
5. THE Backend SHALL invalidate all Sessions when a user changes their password
6. THE Backend SHALL store Session tokens securely using encryption
7. THE Backend SHALL enforce CSRF protection for all state-changing operations via the double-submit cookie pattern as defined in Req 1.11
8. THE Backend SHALL enforce the concurrent Session limit defined in Req 1.13
9. THE Backend SHALL authenticate WebSocket upgrade requests using the same Token as the REST API; WHEN the Token expires, THE Backend SHALL close the WebSocket connection and require re-authentication

### Requirement 27: Department and Subject Management

**User Story:** As a School Admin, I want to manage departments and subjects, so that teachers can be properly assigned to their teaching areas.

#### Acceptance Criteria

1. THE System SHALL allow School_Admin to create, update, and deactivate departments
2. THE System SHALL allow School_Admin to create, update, and deactivate subjects
3. THE System SHALL associate each subject with exactly one department
4. THE System SHALL allow School_Admin to assign teachers to subjects
5. THE Database SHALL enforce referential integrity between departments, subjects, and teacher assignments
6. THE System SHALL display department-wise and subject-wise attendance analytics
7. THE System SHALL prevent deletion of departments or subjects with active assignments

### Requirement 28: Student and Staff Management

**User Story:** As a School Admin, I want to manage student and staff records, so that the system has accurate information for attendance tracking.

#### Acceptance Criteria

1. THE System SHALL allow School_Admin to create, update, and deactivate student records
2. THE System SHALL allow School_Admin to create, update, and deactivate staff records
3. THE System SHALL store student information including name, roll number, class, section, and contact details
4. THE System SHALL store staff information including name, employee ID, department, and contact details
5. THE System SHALL enforce unique constraints on roll numbers and employee IDs within a school
6. THE System SHALL allow School_Admin to assign students to classes and sections
7. THE System SHALL maintain historical records when students change classes or sections
8. THE System SHALL support a student transfer workflow: WHEN a student is transferred to a different school, THE Backend SHALL preserve all historical Attendance_Record entries under the originating school, create a new enrollment record at the destination school, and log the transfer in the Audit_Log; attendance calculations at each school SHALL use only records from the respective enrollment period

### Requirement 29: Holiday and Leave Management

**User Story:** As a School Admin, I want to manage holidays and leave records, so that attendance calculations account for non-working days.

#### Acceptance Criteria

1. THE System SHALL allow School_Admin to configure school holidays and non-working days
2. THE System SHALL allow authorized users to record leave requests for students and staff
3. THE System SHALL exclude holidays from attendance percentage calculations
4. THE System SHALL mark leave days differently from absent days in reports
5. THE System SHALL support different leave types (sick leave, casual leave, authorized absence)
6. THE Backend SHALL validate that leave dates do not conflict with existing attendance records
7. THE System SHALL display leave balances for staff members
8. THE System SHALL implement a leave approval workflow: leave requests by students or staff SHALL be submitted to the assigned School_Admin for approval; WHEN a leave request is approved or rejected, THE System SHALL notify the requester and the relevant Teacher_Admin
9. WHEN a leave request is approved, THE Backend SHALL automatically exclude the approved leave days from attendance percentage calculations effective from the approval timestamp

### Requirement 30: System Health Monitoring

**User Story:** As a system administrator, I want to monitor system health, so that I can proactively address issues before they impact users.

#### Acceptance Criteria

1. THE Backend SHALL expose health check endpoints for monitoring services
2. THE Backend SHALL monitor Database connection status and report failures
3. THE Backend SHALL monitor Fingerprint_Device connection status for all registered devices
4. THE System SHALL track API response times and log slow queries
5. THE Backend SHALL monitor system resource usage (CPU, memory, disk space)
6. WHEN system resources exceed configured thresholds, THE Backend SHALL alert administrators
7. THE System SHALL provide a status dashboard showing overall system health


## User Flows

### Login to Dashboard Flow

**Flow:** User → Login Page → Authentication → Role Detection → Dashboard

1. User navigates to System login page
2. User enters credentials and submits
3. Backend validates credentials and creates Session with Token
4. Backend determines user role (Municipality_Admin, School_Admin, Teacher_Admin)
5. Frontend redirects to role-specific Dashboard
6. Dashboard loads Real_Time_Data based on role permissions

### Fingerprint Scan Flow

**Flow:** Student → Fingerprint_Device → Backend → Database → Attendance_Record → Dashboard Update

1. Student places finger on Fingerprint_Device
2. Fingerprint_Device captures biometric data and sends to Backend
3. Backend matches Biometric_Template against Database
4. Backend determines Attendance_Status based on timestamp and configured time windows
5. Backend creates Attendance_Record in Database
6. Backend triggers Real_Time_Data update
7. Dashboard refreshes within 5 seconds showing new attendance

### Municipality Admin Workflow

**Flow:** Login → Municipality Dashboard → School Selection → Analytics → Report Generation

1. Municipality_Admin logs in and accesses Dashboard
2. Dashboard displays aggregated data from all schools in municipality
3. Municipality_Admin filters by school, date range, or class level
4. Municipality_Admin views attendance trends and comparisons
5. Municipality_Admin generates municipality-wide reports
6. Municipality_Admin manages School_Admin accounts

### School Admin Workflow

**Flow:** Login → School Dashboard → Class/Section Management → Teacher Assignment → Attendance Review

1. School_Admin logs in and accesses Dashboard
2. Dashboard displays school-level attendance data
3. School_Admin manages students, teachers, classes, and sections
4. School_Admin assigns teachers to subjects and sections
5. School_Admin reviews attendance records and identifies issues
6. School_Admin generates school-level reports
7. School_Admin configures attendance time windows

### Teacher Admin Workflow

**Flow:** Login → Teacher Dashboard → Section Selection → Student Attendance → Manual Correction

1. Teacher_Admin logs in and accesses Dashboard
2. Dashboard displays attendance for assigned subjects and sections
3. Teacher_Admin selects specific section and date
4. Teacher_Admin reviews individual student attendance
5. Teacher_Admin manually corrects attendance if needed
6. Teacher_Admin generates class-specific reports

### Report Generation Flow

**Flow:** User → Report Configuration → Job_Queue → Worker_Service → Report Generation → Download

1. User selects report type and configures parameters (date range, filters)
2. User submits report request
3. Backend creates job in Job_Queue
4. Worker_Service picks up job and generates report
5. Worker_Service stores report file and updates job status
6. System notifies user when report is ready
7. User downloads report in PDF or CSV format

### Manual Attendance Correction Flow

**Flow:** Teacher_Admin → Attendance Record Selection → Modification → Validation → Audit_Log

1. Teacher_Admin navigates to attendance history
2. Teacher_Admin selects Attendance_Record to modify
3. System validates modification is within configured time window
4. Teacher_Admin updates Attendance_Status with reason
5. Backend creates Audit_Log entry with old and new values
6. System notifies School_Admin of manual correction
7. Dashboard updates to reflect corrected attendance

## Business Rules

### Attendance Recording Rules

1. **One Attendance Per Session**: THE System SHALL record exactly one Attendance_Record per student per class session
2. **Duplicate Scan Handling**: WHEN a student scans fingerprint within 5 minutes of previous scan for same session, THE Backend SHALL ignore the duplicate scan
3. **Attendance Overwrite**: WHEN a manual attendance correction is made within the Correction_Window (default 24 hours, configurable per school — see Req 13.3), THE Backend SHALL update the Attendance_Record and create Audit_Log entry
4. **Late Threshold**: WHEN a fingerprint scan occurs between 0-15 minutes after session start time, THE Backend SHALL mark Attendance_Status as Late
5. **Absent Threshold**: WHEN no fingerprint scan occurs within 30 minutes of session start time, THE Backend SHALL mark Attendance_Status as Absent
6. **Session Boundaries**: THE Backend SHALL define session boundaries based on configured class schedule with start time, end time, and grace periods

### Offline Device Behavior

1. **Offline Detection**: WHEN Fingerprint_Device loses network connectivity, THE Device SHALL store scans in Offline_Storage
2. **Offline Capacity**: THE Fingerprint_Device SHALL store up to 1000 attendance scans in Offline_Storage
3. **Automatic Sync**: WHEN network connectivity is restored, THE Fingerprint_Device SHALL automatically initiate Sync_Operation
4. **Sync Priority**: THE Backend SHALL process offline scans in chronological order during Sync_Operation
5. **Conflict Resolution**: WHEN offline scan conflicts with existing Attendance_Record, THE Backend SHALL apply Conflict_Resolution algorithm (keep earliest scan for same session)
6. **Sync Failure Handling**: WHEN Sync_Operation fails, THE Fingerprint_Device SHALL retry every 5 minutes for up to 24 hours
7. **Data Integrity**: THE Backend SHALL validate all offline scans against current Database state before committing

### Attendance Calculation Rules

1. **Percentage Formula**: THE Backend SHALL calculate attendance percentage as (Present + Late) / (Total Sessions - Holidays - Approved Leaves) × 100
2. **Low Attendance Threshold**: THE System SHALL flag students with attendance below 75% as low attendance
3. **Trend Calculation**: THE Backend SHALL calculate attendance trends using 7-day moving average for daily trends and 4-week moving average for monthly trends
4. **Aggregation Levels**: THE Backend SHALL aggregate attendance at student, section, class, subject, teacher, school, and municipality levels
5. **Real-Time Refresh**: THE Backend SHALL invalidate Cache_Layer entries immediately when new Attendance_Record is created

### Time and Schedule Rules

1. **Time Synchronization**: THE Fingerprint_Device SHALL synchronize time with Backend every 6 hours
2. **Time Zone Handling**: THE System SHALL store all timestamps in UTC and convert to Nepal Time (UTC+5:45) for display
3. **Daylight Saving**: THE System SHALL not apply daylight saving time adjustments (Nepal does not observe DST)
4. **Schedule Conflicts**: WHEN a teacher is assigned to overlapping class schedules, THE Backend SHALL reject the assignment and return error
5. **Future Date Validation**: THE Backend SHALL reject attendance records with timestamps in the future

## Security Threat Model

### Authentication Security

1. **Brute Force Protection**: WHEN a user fails authentication 5 times within 15 minutes, THE Backend SHALL lock the account for 30 minutes and log the event
2. **Token Expiration**: THE Backend SHALL issue access Token with 24-hour expiration and refresh Token with 7-day expiration
3. **Token Refresh**: WHEN access Token expires, THE Backend SHALL allow Session renewal using valid refresh Token without re-authentication
4. **Token Revocation**: WHEN a user changes password or logs out, THE Backend SHALL revoke all active Tokens for that user
5. **Session Hijacking Prevention**: THE Backend SHALL detect anomalous Session usage by monitoring for significant geographical location changes (based on IP geolocation) or user-agent changes within a Session; WHEN an anomaly is detected, THE Backend SHALL invalidate the Session and require re-authentication; IP-address binding SHALL NOT be used as a hard constraint to avoid invalidating Sessions for mobile users on cellular networks or users behind NAT

### Authorization Security

1. **Role Escalation Prevention**: THE Backend SHALL validate user role against Database on every API request and reject requests if role mismatch detected
2. **Horizontal Access Control**: THE Backend SHALL verify user has permission to access requested resource based on organizational hierarchy (municipality → school → class)
3. **Vertical Access Control**: THE Backend SHALL enforce role-based permissions and prevent lower-privileged roles from accessing higher-privileged functions

### Data Security

1. **Biometric Encryption at Rest**: THE Backend SHALL encrypt all Biometric_Template data using AES-256 encryption before storing in Database
2. **Biometric Encryption in Transit**: THE System SHALL transmit all biometric data using TLS 1.3 with certificate pinning
3. **Sensitive Data Logging**: THE Backend SHALL never log passwords, tokens, or biometric data in application logs
4. **Database Encryption**: THE Database SHALL encrypt sensitive columns (passwords, biometric templates) at rest

### Input Security

1. **SQL Injection Prevention**: THE Backend SHALL use parameterized queries or ORM for all Database operations
2. **XSS Prevention**: THE Frontend SHALL encode all user-generated content before rendering in HTML
3. **CSRF Protection**: THE Backend SHALL implement double-submit cookie pattern for all state-changing operations
4. **File Upload Security**: WHEN users upload files, THE Backend SHALL validate file type, size, and scan for malware before storing

### API Security

1. **Rate Limiting**: THE Backend SHALL implement Rate_Limiter allowing maximum 100 requests per minute per user
2. **API Abuse Detection**: WHEN a user exceeds rate limit 3 times within 1 hour, THE Backend SHALL temporarily block the user for 1 hour
3. **CORS Configuration**: THE Backend SHALL configure CORS to allow requests only from whitelisted Frontend domains
4. **Security Headers**: THE Backend SHALL set security headers (X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security)

## Data Analytics Logic

### Attendance Percentage Calculation

1. **Formula**: Attendance Percentage = (Present Count + Late Count) / (Total Sessions - Holiday Count - Approved Leave Count) × 100
2. **Rounding**: THE Backend SHALL round attendance percentages to 2 decimal places
3. **Minimum Sessions**: WHEN total sessions is less than 5, THE Backend SHALL display "Insufficient Data" instead of percentage

### Low Attendance Thresholds

1. **Student Level**: THE System SHALL flag students with attendance below 75% as "Low Attendance"
2. **Class Level**: THE System SHALL flag classes with average attendance below 80% as "Needs Attention"
3. **School Level**: THE System SHALL flag schools with average attendance below 85% as "Critical"

### Trend Calculation Methods

1. **Daily Trends**: THE Backend SHALL calculate daily trends using 7-day moving average of attendance percentages
2. **Weekly Trends**: THE Backend SHALL calculate weekly trends by aggregating Monday-Friday attendance for each week
3. **Monthly Trends**: THE Backend SHALL calculate monthly trends using 4-week moving average
4. **Trend Direction**: THE Backend SHALL classify trends as "Improving" (>2% increase), "Declining" (>2% decrease), or "Stable"

### Aggregation Logic

1. **Student Aggregation**: THE Backend SHALL aggregate by counting Present, Late, Absent for each student across all sessions
2. **Section Aggregation**: THE Backend SHALL aggregate by averaging student attendance percentages within section
3. **Class Aggregation**: THE Backend SHALL aggregate by averaging section attendance percentages within class
4. **Subject Aggregation**: THE Backend SHALL aggregate by averaging student attendance for specific subject across all sections
5. **Teacher Aggregation**: THE Backend SHALL aggregate by averaging attendance for all sections taught by teacher
6. **School Aggregation**: THE Backend SHALL aggregate by averaging class attendance percentages within school
7. **Municipality Aggregation**: THE Backend SHALL aggregate by averaging school attendance percentages within municipality

### Real-Time Data Refresh

1. **Cache Invalidation**: WHEN new Attendance_Record is created, THE Backend SHALL invalidate relevant Cache_Layer entries immediately
2. **WebSocket Push**: THE Backend SHALL push Dashboard updates to connected clients via WebSocket within 5 seconds
3. **Polling Fallback**: WHEN WebSocket is unavailable, THE Frontend SHALL poll for updates every 30 seconds

### Requirement 31: Background Job Processing

**User Story:** As a system administrator, I want asynchronous job processing, so that long-running tasks don't block user requests.

#### Acceptance Criteria

1. THE Backend SHALL implement Job_Queue using Bull and Redis for asynchronous task processing
2. THE Worker_Service SHALL process jobs from Job_Queue independently from API server
3. WHEN a report generation request is received, THE Backend SHALL create a job in Job_Queue and return job ID immediately
4. THE Worker_Service SHALL process report generation jobs and store results in file storage
5. WHEN a job completes, THE Worker_Service SHALL update job status and notify requesting user
6. THE System SHALL support job types: report generation, notification dispatch, data backup, data archiving
7. WHEN a job fails, THE Worker_Service SHALL retry up to 3 times with exponential backoff
8. THE Backend SHALL provide API endpoint to query job status by job ID
9. THE Worker_Service SHALL process high-priority jobs (real-time notifications) before low-priority jobs (reports)
10. THE System SHALL maintain job history for 30 days for audit purposes

### Requirement 32: Offline Mode Strategy

**User Story:** As a system user, I want the system to handle network failures gracefully, so that attendance recording continues during connectivity issues.

#### Acceptance Criteria

1. WHEN Fingerprint_Device loses network connectivity, THE Device SHALL store scans in Offline_Storage with timestamp and biometric data
2. THE Fingerprint_Device SHALL store up to 1000 scans in Offline_Storage before rejecting new scans
3. WHEN network connectivity is restored, THE Fingerprint_Device SHALL automatically initiate Sync_Operation
4. THE Backend SHALL process offline scans in chronological order during Sync_Operation
5. WHEN offline scan conflicts with existing Attendance_Record for same session, THE Backend SHALL apply Conflict_Resolution (keep earliest scan)
6. WHEN offline scan is for past session beyond correction window, THE Backend SHALL create Attendance_Record with flag indicating offline sync
7. THE Backend SHALL validate offline scan timestamps are not in future before committing
8. WHEN Sync_Operation fails, THE Fingerprint_Device SHALL retry every 5 minutes for up to 24 hours
9. THE Fingerprint_Device SHALL display offline indicator LED when network is unavailable
10. THE Backend SHALL log all Sync_Operation results in Audit_Log with sync timestamp and record count
11. WHEN Offline_Storage reaches 90% capacity, THE Fingerprint_Device SHALL alert administrators
12. THE Backend SHALL ensure data integrity by wrapping Sync_Operation in Database transaction

### Requirement 33: Multi-Tenancy Architecture

**User Story:** As a system architect, I want multi-tenant data isolation, so that each municipality's data is completely separated.

#### Acceptance Criteria

1. THE Backend SHALL implement Tenant isolation with separate database schema per municipality
2. THE Backend SHALL identify Tenant from user Session and enforce data access boundaries
3. THE Backend SHALL prevent cross-tenant data access by validating all queries include Tenant identifier
4. THE Database SHALL enforce foreign key constraints within Tenant boundaries only
5. THE Backend SHALL support Tenant-specific configuration (time windows, thresholds, branding)
6. WHEN a user authenticates, THE Backend SHALL determine Tenant from user account and bind to Session
7. THE Backend SHALL log all cross-tenant access attempts as security violations
8. THE System SHALL support adding new Tenants without code changes through configuration
9. THE Backend SHALL implement Tenant-specific Cache_Layer namespaces to prevent cache collision
10. THE Backend SHALL manage cross-tenant Database connections using a shared connection pool with schema-switching, ensuring total active connections do not exceed the maximum pool size defined in Req 17.10 regardless of the number of active Tenants

### Requirement 34: API Versioning Strategy

**User Story:** As a system maintainer, I want API versioning, so that I can evolve the API without breaking existing clients.

#### Acceptance Criteria

1. THE Backend SHALL include API version in endpoint paths (e.g., /api/v1/attendance)
2. THE Backend SHALL support multiple API versions simultaneously during transition periods
3. WHEN a new API version is released, THE Backend SHALL maintain previous version for at least 6 months
4. THE Backend SHALL document API changes and deprecation timeline in API documentation
5. WHEN a deprecated API endpoint is called, THE Backend SHALL return deprecation warning in response headers
6. THE Backend SHALL log usage of deprecated endpoints for migration tracking
7. THE System SHALL provide migration guide when introducing breaking changes

### Requirement 35: Database Migration Management

**User Story:** As a system administrator, I want automated database migrations, so that schema changes are applied consistently across environments.

#### Acceptance Criteria

1. THE Backend SHALL use Migration_Script framework (e.g., Knex.js migrations) for schema changes
2. THE Backend SHALL execute pending Migration_Script automatically on application startup
3. EACH Migration_Script SHALL include both upgrade and rollback procedures
4. THE Backend SHALL maintain migration history table tracking applied migrations with timestamps
5. WHEN a Migration_Script fails, THE Backend SHALL rollback the migration and prevent application startup
6. THE Backend SHALL validate Database schema matches expected version before processing requests
7. THE System SHALL support manual migration rollback for emergency recovery
8. THE Backend SHALL backup Database before applying migrations in production

### Requirement 36: System Monitoring and Alerting

**User Story:** As a system administrator, I want comprehensive monitoring and alerting, so that I can proactively address issues.

#### Acceptance Criteria

1. THE Backend SHALL expose metrics endpoint for Monitoring_Service (Prometheus) scraping
2. THE Backend SHALL track metrics: API response times, error rates, active sessions, database connection pool usage
3. THE Backend SHALL integrate with Monitoring_Service (Grafana) for visualization dashboards
4. WHEN API error rate exceeds 5% over 5 minutes, THE Backend SHALL trigger alert to administrators
5. WHEN Database connection pool utilization exceeds 80%, THE Backend SHALL trigger alert
6. WHEN Fingerprint_Device is offline for more than 10 minutes, THE Backend SHALL trigger alert
7. THE Backend SHALL track and alert on disk space usage when exceeding 85%
8. THE Backend SHALL track and alert on memory usage when exceeding 90%
9. THE Monitoring_Service SHALL retain metrics data for 90 days
10. THE Backend SHALL support custom alert thresholds configurable per Tenant

### Requirement 37: Data Lifecycle Management

**User Story:** As a system administrator, I want automated data lifecycle management, so that old data is archived and storage is optimized.

#### Acceptance Criteria

1. THE Backend SHALL archive Attendance_Record older than 2 years to Archive storage
2. THE Worker_Service SHALL run archival jobs monthly on first day of month at 2 AM
3. THE Backend SHALL compress archived data before storing in Archive
4. THE System SHALL retain archived data for 7 years for compliance
5. THE Backend SHALL provide API to retrieve archived data with performance warning
6. THE Backend SHALL delete Audit_Log entries older than 3 years
7. THE Worker_Service SHALL run cleanup jobs weekly to remove expired Session tokens and temporary files
8. WHEN archival job completes, THE Backend SHALL verify Archive integrity and log results
9. THE Backend SHALL maintain Archive index for efficient retrieval
10. THE System SHALL support manual data restoration from Archive for specific date ranges

### Requirement 38: Device Management Module

**User Story:** As a system administrator, I want comprehensive device management, so that I can monitor and maintain all fingerprint devices.

#### Acceptance Criteria

1. THE System SHALL maintain Device_Registry with device ID, location, school, installation date, and status
2. THE Backend SHALL allow School_Admin to register new Fingerprint_Device with unique device ID
3. THE Backend SHALL track Fingerprint_Device status (Online, Offline, Maintenance, Decommissioned)
4. WHEN Fingerprint_Device connects, THE Backend SHALL update last_seen timestamp in Device_Registry
5. WHEN Fingerprint_Device is offline for more than 10 minutes, THE Backend SHALL update status to Offline and alert administrators
6. THE System SHALL track Fingerprint_Device firmware version and alert when updates are available
7. THE Backend SHALL allow School_Admin to configure device-specific settings (scan timeout, quality threshold)
8. THE System SHALL support device replacement workflow preserving historical data association
9. THE Backend SHALL log all device configuration changes in Audit_Log
10. THE System SHALL display device health dashboard showing status, uptime, and scan count for all devices
11. WHEN multiple Fingerprint_Device are at same location, THE Backend SHALL coordinate to prevent duplicate scans

### Requirement 39: Integration Points Architecture

**User Story:** As a system architect, I want defined integration points, so that the system can connect with external services.

#### Acceptance Criteria

1. THE Backend SHALL provide Integration_Point interface for government education system APIs
2. THE Backend SHALL support SMS gateway integration for sending attendance notifications
3. THE Backend SHALL support email service integration (SMTP) for reports and alerts
4. THE Backend SHALL implement webhook support for third-party system notifications
5. THE Backend SHALL provide data export API for third-party reporting tools
6. THE Backend SHALL authenticate external integrations using API keys with rate limiting
7. THE Backend SHALL log all external integration requests and responses in Audit_Log
8. THE Backend SHALL implement circuit breaker pattern for external service calls to prevent cascading failures
9. WHEN external service is unavailable, THE Backend SHALL queue requests for retry
10. THE Backend SHALL support integration configuration per Tenant

### Requirement 40: UX Design Guidelines

**User Story:** As a user, I want consistent and accessible user experience, so that the system is easy to use across devices.

#### Acceptance Criteria

1. THE Frontend SHALL display loading skeleton screens while fetching Dashboard data
2. THE Frontend SHALL display user-friendly error messages with suggested actions when errors occur
3. THE Frontend SHALL implement mobile-first responsive design with breakpoints at 640px, 768px, 1024px, 1280px
4. THE Frontend SHALL support touch gestures (swipe, pinch-to-zoom) on mobile devices
5. THE Frontend SHALL meet WCAG 2.1 Level AA accessibility guidelines for keyboard navigation and screen readers
6. THE Frontend SHALL display confirmation dialogs before destructive actions (delete, deactivate)
7. THE Frontend SHALL provide visual feedback for all user actions (button clicks, form submissions)
8. THE Frontend SHALL implement optimistic UI updates for better perceived performance
9. THE Frontend SHALL display empty states with helpful guidance when no data is available
10. THE Frontend SHALL support dark mode based on user preference or system setting

### Requirement 41: Load Testing and Performance Benchmarks

**User Story:** As a system administrator, I want defined performance benchmarks, so that I can validate system performance under load.

#### Acceptance Criteria

1. THE System SHALL support 100 concurrent users with average API response time under 500ms
2. THE System SHALL handle 50 fingerprint scans per minute per device without degradation
3. THE System SHALL handle attendance spike scenario of 500 students scanning within 10 minutes
4. THE Dashboard SHALL load initial data within 2 seconds for datasets up to 10,000 students
5. THE Backend SHALL generate reports for up to 1 year of data within 30 seconds
6. THE Database SHALL execute complex aggregation queries across 100,000 attendance records within 3 seconds
7. THE System SHALL maintain 99.5% uptime during business hours (6 AM - 6 PM Nepal Time)
8. THE Backend SHALL recover from Database connection loss within 30 seconds
9. THE System SHALL support horizontal scaling by adding Worker_Service instances for job processing
10. THE Backend SHALL implement health check endpoint responding within 100ms

### Requirement 42: Edge Case Handling

**User Story:** As a system user, I want the system to handle edge cases gracefully, so that unexpected situations don't cause failures.

#### Acceptance Criteria

1. WHEN a student is enrolled but has no fingerprint registered, THE System SHALL display warning and allow manual attendance marking
2. WHEN a teacher is assigned to multiple schools, THE Backend SHALL enforce single school assignment and reject multi-school assignments
3. WHEN class schedules overlap, THE Backend SHALL reject the schedule and return conflict details
4. WHEN Fingerprint_Device time drifts more than 5 minutes from Backend time, THE Backend SHALL reject scans and alert administrators
5. WHEN network partition occurs during Sync_Operation, THE Backend SHALL rollback partial sync and retry
6. WHEN concurrent attendance modifications occur for same record, THE Backend SHALL use optimistic locking and reject conflicting update
7. WHEN Fingerprint_Device hardware fails, THE System SHALL allow manual attendance entry with elevated permissions
8. WHEN Database connection is lost during fingerprint scan, THE Backend SHALL queue scan in Cache_Layer and retry for 5 minutes
9. WHEN duplicate student records are detected, THE System SHALL flag for administrator review and prevent attendance recording
10. WHEN biometric data quality is below threshold, THE Fingerprint_Device SHALL reject scan and prompt for rescan
11. WHEN power outage occurs, THE Fingerprint_Device SHALL preserve Offline_Storage using battery backup
12. WHEN Session expires during form submission, THE Frontend SHALL save form data and prompt re-authentication
13. WHEN attendance is marked for non-existent class session, THE Backend SHALL reject and return schedule error
14. WHEN user attempts to generate report with no data, THE Backend SHALL return empty report with explanation
15. WHEN time zone configuration is incorrect, THE Backend SHALL validate against Nepal Time (UTC+5:45) and alert if mismatch

### Requirement 43: Security Testing Requirements

**User Story:** As a security engineer, I want comprehensive security testing, so that vulnerabilities are identified before production.

#### Acceptance Criteria

1. THE System SHALL undergo penetration testing for authentication bypass vulnerabilities
2. THE System SHALL undergo SQL injection testing on all API endpoints accepting user input
3. THE System SHALL undergo XSS testing on all Frontend forms and display fields
4. THE System SHALL undergo CSRF testing on all state-changing operations
5. THE System SHALL undergo session hijacking testing with token manipulation
6. THE System SHALL undergo brute force testing on authentication endpoints
7. THE System SHALL undergo authorization testing for horizontal and vertical privilege escalation
8. THE System SHALL undergo biometric data encryption testing for at-rest and in-transit security
9. THE System SHALL undergo rate limiting testing to verify API abuse prevention
10. THE System SHALL maintain security test results documentation and remediation tracking

### Requirement 44: Integration Testing Strategy

**User Story:** As a quality engineer, I want comprehensive integration testing, so that component interactions are validated.

#### Acceptance Criteria

1. THE System SHALL include integration tests for all API endpoints with authentication and authorization
2. THE System SHALL include integration tests for fingerprint scan flow from device to database
3. THE System SHALL include integration tests for report generation job flow through Job_Queue
4. THE System SHALL include integration tests for offline sync flow with conflict resolution
5. THE System SHALL include integration tests for real-time Dashboard updates via WebSocket
6. THE System SHALL include integration tests for multi-tenant data isolation
7. THE System SHALL include integration tests for Database migration scripts
8. THE System SHALL include integration tests for external Integration_Point connections
9. THE System SHALL run integration tests in CI/CD pipeline before deployment
10. THE System SHALL maintain integration test coverage above 80% for critical paths

### Requirement 45: Deployment Architecture Documentation

**User Story:** As a DevOps engineer, I want deployment architecture documentation, so that I can deploy and maintain the system.

#### Acceptance Criteria

1. THE System SHALL document deployment architecture diagram showing all components and connections
2. THE System SHALL document data flow diagrams for fingerprint scan, authentication, and reporting flows
3. THE System SHALL document component interaction diagrams showing Frontend, Backend, Database, Cache_Layer, Job_Queue relationships
4. THE System SHALL document network architecture including firewall rules and port requirements
5. THE System SHALL document infrastructure requirements (CPU, memory, disk, network bandwidth)
6. THE System SHALL document backup and disaster recovery procedures
7. THE System SHALL document scaling strategy for horizontal and vertical scaling
8. THE System SHALL document monitoring and alerting configuration
9. THE System SHALL document security hardening checklist for production deployment
10. THE System SHALL document rollback procedures for failed deployments

### Requirement 46: Platform Admin Role Management

**User Story:** As a platform operator, I want a super-admin role above the municipality level, so that I can provision new tenants and manage Municipality_Admin accounts without requiring code changes.

#### Acceptance Criteria

1. THE System SHALL reserve the Platform_Admin role for system-level operations; Platform_Admin accounts SHALL NOT be associated with any specific Tenant
2. THE System SHALL allow Platform_Admin to create, update, and deactivate Municipality_Admin accounts and Tenant configurations
3. THE System SHALL allow Platform_Admin to provision new Tenants (municipalities) through the system interface without code deployment
4. THE Backend SHALL restrict Platform_Admin from reading individual school or student records within any Tenant's data
5. WHEN Platform_Admin accesses the system, THE Frontend SHALL display a cross-tenant administration interface showing all Tenant statuses, health metrics, and Municipality_Admin accounts
6. THE Backend SHALL log all Platform_Admin actions in a global Audit_Log separate from Tenant-scoped logs
7. THE System SHALL allow only Platform_Admin to assign or revoke the Municipality_Admin role
8. THE System SHALL require MFA to be enabled for all Platform_Admin accounts; THE Backend SHALL reject login for Platform_Admin accounts without MFA configured
9. THE Backend SHALL support a maximum of 10 concurrent Platform_Admin Sessions to limit exposure

### Requirement 47: Password Recovery

**User Story:** As a user who has forgotten their password, I want a secure self-service password reset flow, so that I can regain access without administrator intervention.

#### Acceptance Criteria

1. THE System SHALL provide a "Forgot Password" option on the login page accessible by unauthenticated users
2. WHEN a user submits their registered email address, THE Backend SHALL generate a single-use password reset token, store its hash in the Database with a 15-minute expiration, and send the plain token to the user's email as a secure link
3. THE Backend SHALL return the same generic success message whether or not the email address exists in the Database, to prevent user enumeration
4. WHEN a valid, unexpired reset token is submitted with a new password, THE Backend SHALL update the password hash, invalidate all active Sessions for that user, invalidate the used token, and create an Audit_Log entry
5. WHEN an expired or already-used token is submitted, THE Backend SHALL return an error requiring the user to initiate a new password reset request
6. THE Backend SHALL enforce the same password complexity requirements as Req 19.5 when setting a new password via reset
7. THE Backend SHALL rate-limit password reset requests to a maximum of 3 requests per email address per hour to prevent email flooding

## Additional User Flows

### Password Reset Flow

**Flow:** User → Forgot Password → Email Token → Reset Form → Session Invalidation → Login

1. User clicks "Forgot Password" on login page
2. User enters registered email address and submits
3. Backend generates single-use reset token (15-minute expiry), stores hash, sends email
4. Backend returns generic success message regardless of email existence
5. User clicks secure link in email, navigates to reset form
6. User enters and confirms new password meeting complexity requirements
7. Backend validates token, updates password, invalidates all active Sessions
8. Backend creates Audit_Log entry for password reset action
9. Frontend redirects user to login page with success message

### Platform Admin Workflow

**Flow:** Login (with MFA) → Tenant Dashboard → Tenant Provisioning → Municipality Admin Management → Global Audit Log

1. Platform_Admin logs in with username, password, and TOTP code
2. Frontend displays cross-tenant administration interface showing all Tenant statuses
3. Platform_Admin provisions new Tenant by entering municipality details
4. Platform_Admin creates Municipality_Admin account and associates with Tenant
5. Platform_Admin reviews global health metrics and error rates across all Tenants
6. Platform_Admin reviews global Audit_Log for security incidents

### Student Transfer Flow

**Flow:** School_Admin → Transfer Request → Destination School Selection → Approval → Data Migration

1. School_Admin initiates transfer for a student record
2. System validates student has no pending unresolved attendance corrections at current school
3. School_Admin selects destination school and effective transfer date
4. Backend preserves all historical Attendance_Record entries under the originating school
5. Backend creates new enrollment record at destination school effective from transfer date
6. Backend creates Audit_Log entry recording the transfer, originating school, destination school, and acting admin
7. System notifies destination School_Admin of incoming student

### Leave Approval Flow

**Flow:** Teacher_Admin/Student → Leave Request → School_Admin Review → Approval/Rejection → Attendance Recalculation

1. Teacher_Admin submits leave request on behalf of student or staff member, specifying leave type and date range
2. System validates requested dates do not conflict with existing approved attendance records
3. Backend creates leave request record in pending state and notifies School_Admin
4. School_Admin reviews request and approves or rejects with optional reason
5. Backend updates leave request status and notifies the requester and Teacher_Admin
6. WHEN approved, Backend excludes the leave days from attendance percentage calculations immediately
7. Dashboard updates to reflect revised attendance percentages

