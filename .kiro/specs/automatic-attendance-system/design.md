# Design Document: Automatic Attendance System

## Overview

The Automatic Attendance System is a full-stack web application designed for educational institutions in Nepal. The system provides automated attendance tracking through fingerprint biometric devices, role-based dashboards, and comprehensive analytics across a multi-tenant architecture supporting Municipality, School, and Teacher administrative levels.

### System Architecture

The system follows a three-tier architecture:

1. **Presentation Layer**: React-based Progressive Web App (PWA) with responsive design
2. **Application Layer**: Node.js/Express REST API with WebSocket support for real-time updates
3. **Data Layer**: PostgreSQL database with Redis for caching and job queue management

### Key Design Principles

- **Multi-tenancy**: Complete data isolation per municipality using schema-based separation
- **Real-time Updates**: WebSocket-based push notifications for dashboard updates within 5 seconds
- **Offline Resilience**: Fingerprint devices store up to 1000 scans locally during network outages
- **Security-First**: Role-based access control, biometric data encryption (AES-256), and comprehensive audit logging
- **Scalability**: Horizontal scaling support through stateless API design and distributed job processing

### Technology Stack

**Frontend**:
- React 18+ with TypeScript
- Redux Toolkit for state management
- Socket.io-client for WebSocket connections
- Chart.js for analytics visualization
- Service Worker for PWA offline capability

**Backend**:
- Node.js 18+ with Express
- TypeScript for type safety
- Socket.io for real-time communication
- Bull for job queue management
- Passport.js for authentication
- Helmet for security headers

**Data Storage**:
- PostgreSQL 14+ for primary database
- Redis 7+ for caching and job queue
- AWS S3 or local storage for report files and archives

**DevOps**:
- Docker for containerization
- Prometheus for metrics collection
- Grafana for monitoring dashboards
- PM2 for process management

## Architecture

### System Components

```mermaid
graph TB
    subgraph "Client Layer"
        PWA[React PWA Frontend]
        Mobile[Mobile Browser]
    end
    
    subgraph "API Gateway Layer"
        LB[Load Balancer]
        API1[API Server 1]
        API2[API Server N]
    end
    
    subgraph "Application Layer"
        Auth[Authentication Service]
        Attendance[Attendance Service]
        Analytics[Analytics Service]
        Device[Device Management Service]
        Notification[Notification Service]
    end
    
    subgraph "Background Processing"
        Worker1[Worker Service 1]
        Worker2[Worker Service N]
        Queue[Bull Job Queue]
    end
    
    subgraph "Data Layer"
        PG[(PostgreSQL)]
        Redis[(Redis Cache)]
        S3[File Storage]
    end
    
    subgraph "External Systems"
        FP[Fingerprint Devices]
        Email[Email Gateway]
        SMS[SMS Gateway]
    end
    
    PWA --> LB
    Mobile --> LB
    LB --> API1
    LB --> API2
    
    API1 --> Auth
    API1 --> Attendance
    API1 --> Analytics
    API1 --> Device
    API1 --> Notification
    
    API2 --> Auth
    API2 --> Attendance
    API2 --> Analytics
    API2 --> Device
    API2 --> Notification
    
    Auth --> PG
    Attendance --> PG
    Analytics --> Redis
    Device --> PG
    Notification --> Queue
    
    Queue --> Worker1
    Queue --> Worker2
    
    Worker1 --> PG
    Worker1 --> S3
    Worker1 --> Email
    Worker1 --> SMS
    
    Worker2 --> PG
    Worker2 --> S3
    
    FP --> API1
    FP --> API2
    
    Analytics --> PG
```

### Multi-Tenant Architecture

The system implements schema-based multi-tenancy where each municipality (tenant) has:
- Isolated database schema with complete data separation
- Tenant-specific configuration (time windows, thresholds, branding)
- Shared connection pool with schema-switching for efficiency
- Tenant-scoped cache namespaces to prevent collision

**Tenant Resolution Flow**:
1. User authenticates with credentials
2. Backend queries user table to determine tenant association
3. Session token includes encrypted tenant identifier
4. All subsequent requests validate tenant from token
5. Database queries automatically scope to tenant schema

### Real-Time Data Flow

```mermaid
sequenceDiagram
    participant FP as Fingerprint Device
    participant API as API Server
    participant DB as PostgreSQL
    participant Redis as Redis Cache
    participant WS as WebSocket Server
    participant Client as Dashboard Client
    
    FP->>API: POST /api/v1/attendance/scan
    API->>DB: Match biometric template
    DB-->>API: User identified
    API->>DB: Create attendance record
    API->>Redis: Invalidate cache
    API->>WS: Broadcast update event
    WS->>Client: Push attendance update
    Client->>Client: Refresh dashboard
    API-->>FP: 201 Created
```

### Offline Sync Architecture

```mermaid
sequenceDiagram
    participant FP as Fingerprint Device
    participant API as API Server
    participant DB as PostgreSQL
    
    Note over FP: Network disconnected
    FP->>FP: Store scan in local storage (max 1000)
    FP->>FP: Continue collecting scans
    
    Note over FP: Network restored
    FP->>API: POST /api/v1/device/sync (batch)
    API->>API: Validate timestamps
    API->>DB: BEGIN TRANSACTION
    loop For each scan
        API->>DB: Check for conflicts
        alt No conflict
            API->>DB: Insert attendance record
        else Conflict exists
            API->>API: Apply conflict resolution (keep earliest)
        end
    end
    API->>DB: COMMIT TRANSACTION
    API-->>FP: Sync result with success/failure counts
    FP->>FP: Clear synced records from local storage
```

## Components and Interfaces

### Frontend Components

#### 1. Authentication Module
- **LoginPage**: Handles username/password authentication with optional TOTP MFA
- **PasswordResetFlow**: Implements forgot password with email token verification
- **SessionManager**: Manages token refresh and session expiration

#### 2. Dashboard Module
- **MunicipalityDashboard**: Aggregated view across all schools
- **SchoolDashboard**: School-level analytics with class/section breakdowns
- **TeacherDashboard**: Subject and section-specific attendance views
- **PlatformAdminDashboard**: Cross-tenant administration interface

#### 3. Attendance Management Module
- **AttendanceHistory**: Displays attendance records with filtering
- **ManualAttendanceEntry**: Allows authorized users to create/correct records
- **AttendanceCorrection**: Validates correction window and creates audit logs

#### 4. User Management Module
- **UserList**: Role-scoped user listing and management
- **UserForm**: Create/update users with role assignment
- **ProfileSettings**: User profile editing with calendar preference (BS/AD)

#### 5. Device Management Module
- **DeviceRegistry**: Lists all fingerprint devices with status
- **DeviceConfiguration**: Device-specific settings management
- **DeviceHealthMonitor**: Real-time device status dashboard

#### 6. Report Generation Module
- **ReportBuilder**: Configure report parameters and filters
- **ReportQueue**: View pending and completed report jobs
- **ReportDownload**: Download generated PDF/CSV reports

### Backend Services

#### 1. Authentication Service

**Responsibilities**:
- User authentication with password hashing (bcrypt)
- JWT token generation and validation
- TOTP-based MFA verification
- Session management with Redis storage
- Role-based access control enforcement

**Key Interfaces**:
```typescript
interface AuthService {
  authenticate(credentials: Credentials): Promise<AuthResult>;
  verifyMFA(userId: string, totpCode: string): Promise<boolean>;
  refreshToken(refreshToken: string): Promise<TokenPair>;
  validateSession(token: string): Promise<Session>;
  revokeAllSessions(userId: string): Promise<void>;
}

interface Credentials {
  username: string;
  password: string;
  tenantId?: string; // Not required for Platform_Admin
}

interface AuthResult {
  requiresMFA: boolean;
  token?: string;
  refreshToken?: string;
  user?: UserProfile;
}
```

#### 2. Attendance Service

**Responsibilities**:
- Process fingerprint scans and create attendance records
- Determine attendance status based on time windows
- Handle manual attendance entry and corrections
- Implement conflict resolution for offline syncs
- Validate correction window constraints

**Key Interfaces**:
```typescript
interface AttendanceService {
  processScan(scan: BiometricScan): Promise<AttendanceRecord>;
  createManualRecord(record: ManualAttendanceInput): Promise<AttendanceRecord>;
  updateRecord(recordId: string, update: AttendanceUpdate): Promise<AttendanceRecord>;
  syncOfflineScans(deviceId: string, scans: BiometricScan[]): Promise<SyncResult>;
  getAttendanceHistory(filters: AttendanceFilters): Promise<AttendanceRecord[]>;
}

interface BiometricScan {
  deviceId: string;
  biometricData: string; // Encrypted
  timestamp: Date;
  sessionId?: string;
}

interface AttendanceRecord {
  id: string;
  userId: string;
  sessionId: string;
  status: 'Present' | 'Late' | 'Absent';
  timestamp: Date;
  source: 'Biometric' | 'Manual' | 'OfflineSync';
  createdBy?: string;
  modifiedAt?: Date;
}
```

#### 3. Analytics Service

**Responsibilities**:
- Calculate attendance percentages with configurable formulas
- Aggregate data across student/section/class/school/municipality levels
- Compute attendance trends (daily, weekly, monthly)
- Manage cache invalidation for real-time updates
- Generate dashboard data scoped to user role

**Key Interfaces**:
```typescript
interface AnalyticsService {
  calculateAttendancePercentage(params: AttendanceCalcParams): Promise<number>;
  getAggregatedStats(scope: AggregationScope): Promise<AttendanceStats>;
  getTrends(scope: TrendScope, period: TimePeriod): Promise<TrendData>;
  getDashboardData(userId: string, role: UserRole): Promise<DashboardData>;
}

interface AttendanceCalcParams {
  userId: string;
  startDate: Date;
  endDate: Date;
  excludeHolidays: boolean;
  excludeApprovedLeaves: boolean;
}

interface AttendanceStats {
  presentCount: number;
  lateCount: number;
  absentCount: number;
  totalSessions: number;
  percentage: number;
  scope: string; // student/section/class/school/municipality
}
```

#### 4. Device Management Service

**Responsibilities**:
- Register and configure fingerprint devices
- Track device status and last-seen timestamps
- Monitor device health and trigger alerts
- Manage device-specific settings
- Coordinate multiple devices at same location

**Key Interfaces**:
```typescript
interface DeviceManagementService {
  registerDevice(device: DeviceRegistration): Promise<Device>;
  updateDeviceStatus(deviceId: string, status: DeviceStatus): Promise<void>;
  getDeviceHealth(deviceId: string): Promise<DeviceHealth>;
  configureDevice(deviceId: string, config: DeviceConfig): Promise<void>;
  listDevices(schoolId: string): Promise<Device[]>;
}

interface Device {
  id: string;
  schoolId: string;
  location: string;
  status: 'Online' | 'Offline' | 'Maintenance' | 'Decommissioned';
  firmwareVersion: string;
  lastSeen: Date;
  installationDate: Date;
}
```

#### 5. Notification Service

**Responsibilities**:
- Send in-app notifications via WebSocket
- Queue email notifications for background processing
- Queue SMS notifications for background processing
- Manage user notification preferences
- Maintain notification history

**Key Interfaces**:
```typescript
interface NotificationService {
  sendInAppNotification(userId: string, notification: Notification): Promise<void>;
  queueEmailNotification(email: EmailNotification): Promise<string>; // Returns job ID
  queueSMSNotification(sms: SMSNotification): Promise<string>;
  getUserNotifications(userId: string, filters: NotificationFilters): Promise<Notification[]>;
  updatePreferences(userId: string, prefs: NotificationPreferences): Promise<void>;
}

interface Notification {
  type: 'LowAttendance' | 'DeviceOffline' | 'AttendanceCorrection' | 'SystemAlert';
  title: string;
  message: string;
  severity: 'Info' | 'Warning' | 'Error';
  timestamp: Date;
  actionUrl?: string;
}
```

#### 6. Report Generation Service

**Responsibilities**:
- Generate attendance reports in PDF and CSV formats
- Queue report generation jobs for async processing
- Apply role-based data filtering
- Store generated reports with expiration
- Support scheduled recurring reports

**Key Interfaces**:
```typescript
interface ReportService {
  generateReport(request: ReportRequest): Promise<string>; // Returns job ID
  getReportStatus(jobId: string): Promise<ReportJobStatus>;
  downloadReport(jobId: string, userId: string): Promise<ReportFile>;
  scheduleRecurringReport(schedule: ReportSchedule): Promise<string>;
  cancelScheduledReport(scheduleId: string): Promise<void>;
}

interface ReportRequest {
  type: 'Attendance' | 'LowAttendance' | 'TeacherSummary' | 'SchoolSummary';
  format: 'PDF' | 'CSV';
  filters: ReportFilters;
  requestedBy: string;
}

interface ReportFilters {
  startDate: Date;
  endDate: Date;
  schoolId?: string;
  classId?: string;
  sectionId?: string;
  subjectId?: string;
  studentId?: string;
}
```

### API Endpoints

#### Authentication Endpoints
- `POST /api/v1/auth/login` - Authenticate user
- `POST /api/v1/auth/mfa/verify` - Verify TOTP code
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - Invalidate session
- `POST /api/v1/auth/password/forgot` - Initiate password reset
- `POST /api/v1/auth/password/reset` - Complete password reset with token

#### Attendance Endpoints
- `POST /api/v1/attendance/scan` - Process fingerprint scan
- `POST /api/v1/attendance/manual` - Create manual attendance record
- `PUT /api/v1/attendance/:id` - Update attendance record (within correction window)
- `GET /api/v1/attendance/history` - Get attendance history with filters
- `POST /api/v1/attendance/sync` - Sync offline device scans

#### Analytics Endpoints
- `GET /api/v1/analytics/dashboard` - Get role-specific dashboard data
- `GET /api/v1/analytics/stats` - Get aggregated statistics
- `GET /api/v1/analytics/trends` - Get attendance trends
- `GET /api/v1/analytics/low-attendance` - Get low attendance alerts

#### User Management Endpoints
- `GET /api/v1/users` - List users (role-scoped)
- `POST /api/v1/users` - Create user
- `PUT /api/v1/users/:id` - Update user
- `DELETE /api/v1/users/:id` - Deactivate user
- `GET /api/v1/users/profile` - Get current user profile
- `PUT /api/v1/users/profile` - Update current user profile

#### Device Management Endpoints
- `POST /api/v1/devices` - Register device
- `GET /api/v1/devices` - List devices
- `GET /api/v1/devices/:id` - Get device details
- `PUT /api/v1/devices/:id/config` - Update device configuration
- `GET /api/v1/devices/:id/health` - Get device health status

#### Report Endpoints
- `POST /api/v1/reports/generate` - Queue report generation
- `GET /api/v1/reports/:jobId/status` - Get report job status
- `GET /api/v1/reports/:jobId/download` - Download generated report
- `POST /api/v1/reports/schedule` - Schedule recurring report
- `DELETE /api/v1/reports/schedule/:id` - Cancel scheduled report

#### Platform Admin Endpoints
- `POST /api/v1/platform/tenants` - Provision new tenant
- `GET /api/v1/platform/tenants` - List all tenants
- `PUT /api/v1/platform/tenants/:id` - Update tenant configuration
- `GET /api/v1/platform/health` - Get cross-tenant health metrics
- `GET /api/v1/platform/audit-log` - Get global audit log

### WebSocket Events

**Client → Server**:
- `subscribe:dashboard` - Subscribe to dashboard updates
- `unsubscribe:dashboard` - Unsubscribe from updates

**Server → Client**:
- `attendance:created` - New attendance record created
- `attendance:updated` - Attendance record modified
- `device:status` - Device status changed
- `notification:new` - New notification for user
- `dashboard:refresh` - Dashboard data invalidated, refresh required

## Data Models

### Core Entities

#### User
```typescript
interface User {
  id: string;
  tenantId: string | null; // null for Platform_Admin
  username: string;
  email: string;
  passwordHash: string;
  role: 'Platform_Admin' | 'Municipality_Admin' | 'School_Admin' | 'Teacher_Admin';
  schoolId: string | null; // null for Platform_Admin and Municipality_Admin
  mfaEnabled: boolean;
  mfaSecret: string | null;
  profilePhotoUrl: string | null;
  calendarPreference: 'BS' | 'AD';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Tenant
```typescript
interface Tenant {
  id: string;
  municipalityName: string;
  contactEmail: string;
  contactPhone: string;
  schemaName: string; // PostgreSQL schema name
  configuration: TenantConfig;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface TenantConfig {
  correctionWindowHours: number; // Default 24
  lateThresholdMinutes: number; // Default 15
  absentThresholdMinutes: number; // Default 30
  lowAttendanceThreshold: number; // Default 75%
  branding: {
    logoUrl: string;
    primaryColor: string;
  };
}
```

#### School
```typescript
interface School {
  id: string;
  tenantId: string;
  name: string;
  affiliation: 'Government' | 'Community' | 'Private' | 'Institutional';
  address: string;
  contactEmail: string;
  contactPhone: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Student
```typescript
interface Student {
  id: string;
  schoolId: string;
  rollNumber: string; // Unique within school
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string | null;
  currentClassId: string;
  currentSectionId: string;
  enrollmentDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Staff
```typescript
interface Staff {
  id: string;
  schoolId: string;
  employeeId: string; // Unique within school
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: string | null;
  position: string;
  hireDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Class
```typescript
interface Class {
  id: string;
  schoolId: string;
  level: number; // 1-12, or special codes for ECD (e.g., -1 for Nursery)
  name: string; // "Class 1", "Class 10", "Nursery", etc.
  category: 'ECD' | 'Basic' | 'Secondary' | 'HigherSecondary';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Section
```typescript
interface Section {
  id: string;
  classId: string;
  name: string; // "A", "B", "C", etc.
  capacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Subject
```typescript
interface Subject {
  id: string;
  schoolId: string;
  departmentId: string;
  name: string;
  code: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### TeacherAssignment
```typescript
interface TeacherAssignment {
  id: string;
  teacherId: string; // References User with Teacher_Admin role
  subjectId: string;
  classId: string;
  sectionId: string;
  academicYear: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### ClassSession
```typescript
interface ClassSession {
  id: string;
  sectionId: string;
  subjectId: string;
  teacherId: string;
  startTime: Date;
  endTime: Date;
  lateThresholdMinutes: number; // Can override tenant default
  absentThresholdMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### AttendanceRecord
```typescript
interface AttendanceRecord {
  id: string;
  userId: string; // Student or Staff
  userType: 'Student' | 'Staff';
  sessionId: string;
  status: 'Present' | 'Late' | 'Absent';
  timestamp: Date;
  source: 'Biometric' | 'Manual' | 'OfflineSync';
  deviceId: string | null;
  createdBy: string | null; // User ID if manual entry
  modifiedAt: Date | null;
  modifiedBy: string | null;
  modificationReason: string | null;
  isOfflineSync: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### BiometricTemplate
```typescript
interface BiometricTemplate {
  id: string;
  userId: string;
  encryptedTemplate: string; // AES-256 encrypted
  quality: number; // 0-100
  enrolledBy: string; // User ID
  enrolledAt: Date;
  updatedAt: Date;
}
```

#### Device
```typescript
interface Device {
  id: string;
  schoolId: string;
  deviceIdentifier: string; // Hardware device ID
  location: string;
  status: 'Online' | 'Offline' | 'Maintenance' | 'Decommissioned';
  firmwareVersion: string;
  lastSeen: Date;
  installationDate: Date;
  configuration: DeviceConfig;
  createdAt: Date;
  updatedAt: Date;
}

interface DeviceConfig {
  scanTimeoutSeconds: number;
  qualityThreshold: number;
  offlineStorageCapacity: number;
}
```

#### Holiday
```typescript
interface Holiday {
  id: string;
  schoolId: string;
  name: string;
  date: Date;
  isRecurring: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### LeaveRequest
```typescript
interface LeaveRequest {
  id: string;
  userId: string;
  userType: 'Student' | 'Staff';
  leaveType: 'Sick' | 'Casual' | 'Authorized';
  startDate: Date;
  endDate: Date;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedBy: string; // User ID
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

#### AuditLog
```typescript
interface AuditLog {
  id: string;
  tenantId: string | null; // null for Platform_Admin actions
  userId: string;
  action: string; // 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', etc.
  entityType: string; // 'User', 'AttendanceRecord', 'Device', etc.
  entityId: string;
  oldValues: Record<string, any> | null;
  newValues: Record<string, any> | null;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
}
```

#### Session
```typescript
interface Session {
  id: string;
  userId: string;
  tenantId: string | null;
  accessToken: string; // Hashed
  refreshToken: string; // Hashed
  expiresAt: Date;
  refreshExpiresAt: Date;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  lastActivityAt: Date;
}
```

#### ReportJob
```typescript
interface ReportJob {
  id: string;
  type: string;
  format: 'PDF' | 'CSV';
  filters: Record<string, any>;
  requestedBy: string;
  status: 'Queued' | 'Processing' | 'Completed' | 'Failed';
  fileUrl: string | null;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
  expiresAt: Date | null; // 7 days after completion or first download
}
```

#### ReportSchedule
```typescript
interface ReportSchedule {
  id: string;
  type: string;
  format: 'PDF' | 'CSV';
  filters: Record<string, any>;
  schedule: string; // Cron expression
  recipients: string[]; // Email addresses
  createdBy: string;
  isActive: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

### Database Schema Relationships

```mermaid
erDiagram
    Tenant ||--o{ School : contains
    Tenant ||--o{ User : has
    School ||--o{ Student : enrolls
    School ||--o{ Staff : employs
    School ||--o{ Class : offers
    School ||--o{ Subject : teaches
    School ||--o{ Device : uses
    School ||--o{ Holiday : observes
    Class ||--o{ Section : divides
    Section ||--o{ ClassSession : schedules
    Subject ||--o{ ClassSession : includes
    User ||--o{ TeacherAssignment : assigned
    Subject ||--o{ TeacherAssignment : includes
    Section ||--o{ TeacherAssignment : includes
    User ||--o{ AttendanceRecord : records
    ClassSession ||--o{ AttendanceRecord : tracks
    Device ||--o{ AttendanceRecord : captures
    User ||--o{ BiometricTemplate : has
    User ||--o{ LeaveRequest : submits
    User ||--o{ AuditLog : performs
    User ||--o{ Session : maintains
    User ||--o{ ReportJob : requests
```

### Database Indexes

For optimal query performance, the following indexes are required:

**User Table**:
- `idx_user_username` on `username` (unique)
- `idx_user_email` on `email` (unique)
- `idx_user_tenant_role` on `(tenantId, role)`
- `idx_user_school` on `schoolId`

**AttendanceRecord Table**:
- `idx_attendance_user_timestamp` on `(userId, timestamp DESC)`
- `idx_attendance_session` on `sessionId`
- `idx_attendance_device` on `deviceId`
- `idx_attendance_created` on `createdAt DESC`
- `idx_attendance_user_session` on `(userId, sessionId)` (unique)

**ClassSession Table**:
- `idx_session_section_time` on `(sectionId, startTime)`
- `idx_session_teacher` on `teacherId`
- `idx_session_subject` on `subjectId`

**Device Table**:
- `idx_device_school_status` on `(schoolId, status)`
- `idx_device_identifier` on `deviceIdentifier` (unique)

**AuditLog Table**:
- `idx_audit_tenant_timestamp` on `(tenantId, timestamp DESC)`
- `idx_audit_user` on `userId`
- `idx_audit_entity` on `(entityType, entityId)`

**Session Table**:
- `idx_session_user` on `userId`
- `idx_session_access_token` on `accessToken` (hashed, unique)
- `idx_session_expires` on `expiresAt`



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Role Assignment Uniqueness

*For any* authenticated user in the system, the user SHALL have exactly one role assigned (Platform_Admin, Municipality_Admin, School_Admin, or Teacher_Admin), and no user SHALL have zero roles or multiple roles simultaneously.

**Validates: Requirements 1.3**

### Property 2: Attendance Record Creation

*For any* valid biometric scan received by the backend with matching biometric template in the database, the system SHALL create exactly one attendance record with the correct user identifier, session identifier, and timestamp.

**Validates: Requirements 5.2**

### Property 3: Attendance Status Determination

*For any* fingerprint scan timestamp and configured time window (session start time, late threshold, absent threshold), the backend SHALL determine attendance status as:
- Present: if timestamp is within [start_time, start_time + late_threshold)
- Late: if timestamp is within [start_time + late_threshold, start_time + absent_threshold)
- Absent: if no scan occurs within [start_time, start_time + absent_threshold)

**Validates: Requirements 5.4, 25.4, Business Rules: Late Threshold**

### Property 4: Correction Window Enforcement

*For any* attendance record and modification attempt, the system SHALL allow updates if and only if the modification timestamp is within the configured correction window (default 24 hours) from the record creation timestamp; attempts outside this window SHALL be rejected.

**Validates: Requirements 13.3**

### Property 5: Audit Trail Completeness

*For any* modification to an attendance record (status change, timestamp adjustment, or manual correction), the system SHALL create exactly one audit log entry containing the user identifier of the modifier, timestamp of modification, old values, and new values.

**Validates: Requirements 13.4**

### Property 6: Biometric Template Storage

*For any* valid fingerprint enrollment operation, the backend SHALL store the encrypted biometric template in the database associated with exactly one user identifier, and the template SHALL be retrievable for future matching operations.

**Validates: Requirements 24.2**

### Property 7: Biometric Uniqueness Constraint

*For any* biometric template, the system SHALL prevent enrollment of the same template for multiple user accounts; attempting to enroll a duplicate template SHALL result in rejection with an appropriate error.

**Validates: Requirements 24.4**

### Property 8: Holiday Exclusion in Calculations

*For any* attendance percentage calculation for a user over a date range, the system SHALL exclude all configured holiday dates from the total session count in the denominator, such that: Percentage = (Present + Late) / (Total Sessions - Holidays - Approved Leaves) × 100.

**Validates: Requirements 29.3, Data Analytics: Attendance Percentage Calculation**

### Property 9: Conflict Resolution Consistency

*For any* pair of conflicting attendance records for the same student and session (one from offline sync, one from online recording), the backend SHALL preserve the record with the earliest timestamp and discard the later record.

**Validates: Requirements 32.5, Business Rules: Conflict Resolution**

### Property 10: Attendance Percentage Calculation Correctness

*For any* set of attendance records with counts of Present (P), Late (L), Absent (A), Holidays (H), and Approved Leaves (V), the calculated attendance percentage SHALL equal ((P + L) / (P + L + A - H - V)) × 100, rounded to 2 decimal places.

**Validates: Data Analytics: Attendance Percentage Calculation**

### Property 11: Hierarchical Aggregation Consistency

*For any* hierarchical attendance data structure (municipality → schools → classes → sections → students), the aggregated attendance percentage at each level SHALL be the arithmetic mean of the percentages at the immediate child level, maintaining mathematical consistency across the hierarchy.

**Validates: Data Analytics: Aggregation Logic**

### Property 12: Session Attendance Uniqueness

*For any* student and class session combination, the system SHALL maintain at most one attendance record; attempts to create duplicate records for the same student-session pair SHALL be rejected or deduplicated.

**Validates: Business Rules: One Attendance Per Session**

### Property 13: Duplicate Scan Deduplication

*For any* pair of fingerprint scans for the same student and session where the second scan occurs within 5 minutes of the first scan, the backend SHALL ignore the duplicate scan and SHALL NOT create a second attendance record or modify the existing record.

**Validates: Business Rules: Duplicate Scan Handling**

## Error Handling

### Error Classification

The system implements a hierarchical error classification system:

1. **Client Errors (4xx)**: Errors caused by invalid client requests
   - 400 Bad Request: Malformed request, validation failures
   - 401 Unauthorized: Missing or invalid authentication token
   - 403 Forbidden: Valid authentication but insufficient permissions
   - 404 Not Found: Requested resource does not exist
   - 409 Conflict: Request conflicts with current state (e.g., duplicate enrollment)
   - 429 Too Many Requests: Rate limit exceeded

2. **Server Errors (5xx)**: Errors caused by server-side failures
   - 500 Internal Server Error: Unexpected server error
   - 502 Bad Gateway: Upstream service failure (fingerprint device, external API)
   - 503 Service Unavailable: Temporary service unavailability (maintenance, overload)
   - 504 Gateway Timeout: Upstream service timeout

### Error Response Format

All API errors SHALL return a consistent JSON structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "User-friendly error message",
    "details": [
      {
        "field": "email",
        "issue": "Invalid email format"
      }
    ],
    "requestId": "uuid-for-tracing",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### Error Handling Strategies

#### 1. Authentication Errors

**Scenario**: Invalid credentials, expired tokens, missing authentication
**Handling**:
- Return 401 Unauthorized with generic message to prevent user enumeration
- Log failed authentication attempts with IP address and timestamp
- Implement account lockout after 5 failed attempts within 15 minutes
- Clear any client-side cached credentials

**Example**:
```json
{
  "error": {
    "code": "AUTHENTICATION_FAILED",
    "message": "Invalid credentials. Please try again.",
    "requestId": "req-123"
  }
}
```

#### 2. Authorization Errors

**Scenario**: User attempts to access resources outside their permission scope
**Handling**:
- Return 403 Forbidden with specific permission requirement
- Log authorization violations in audit log with user, resource, and attempted action
- Do not reveal existence of resources user cannot access (return 404 instead of 403 when appropriate)

**Example**:
```json
{
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "You do not have permission to access this school's data.",
    "requiredRole": "School_Admin",
    "requestId": "req-456"
  }
}
```

#### 3. Validation Errors

**Scenario**: Invalid input data (format, type, range violations)
**Handling**:
- Return 400 Bad Request with detailed field-level validation errors
- Validate on both frontend (immediate feedback) and backend (security)
- Sanitize all error messages to prevent information leakage
- Provide actionable guidance for correction

**Example**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "startTime",
        "issue": "Start time must be before end time"
      },
      {
        "field": "lateThreshold",
        "issue": "Late threshold must be between 1 and 60 minutes"
      }
    ],
    "requestId": "req-789"
  }
}
```

#### 4. Database Errors

**Scenario**: Connection failures, query timeouts, constraint violations
**Handling**:
- Return 500 Internal Server Error with generic message (do not expose database details)
- Log full error details including stack trace for debugging
- Implement automatic retry with exponential backoff for transient failures
- Trigger alerts for persistent database issues
- Use database connection pooling to prevent connection exhaustion

**Example**:
```json
{
  "error": {
    "code": "DATABASE_ERROR",
    "message": "An error occurred while processing your request. Please try again.",
    "requestId": "req-101"
  }
}
```

#### 5. Fingerprint Device Errors

**Scenario**: Device offline, scan timeout, poor biometric quality, unrecognized template
**Handling**:
- Return 502 Bad Gateway for device connectivity issues
- Return 400 Bad Request for poor quality scans with guidance to retry
- Return 404 Not Found for unrecognized biometric templates
- Store failed scans in device offline storage if network is unavailable
- Alert administrators when device is offline for more than 10 minutes
- Provide fallback to manual attendance entry for authorized users

**Example**:
```json
{
  "error": {
    "code": "DEVICE_OFFLINE",
    "message": "Fingerprint device is currently offline. Scan has been stored locally and will sync when connection is restored.",
    "deviceId": "FP-001",
    "requestId": "req-202"
  }
}
```

#### 6. Conflict Errors

**Scenario**: Duplicate records, concurrent modifications, constraint violations
**Handling**:
- Return 409 Conflict with details about the conflicting state
- Use optimistic locking for concurrent modification detection
- Provide conflict resolution guidance in error message
- For offline sync conflicts, automatically apply conflict resolution rules (keep earliest)

**Example**:
```json
{
  "error": {
    "code": "ATTENDANCE_CONFLICT",
    "message": "Attendance record already exists for this session.",
    "existingRecord": {
      "id": "att-123",
      "status": "Present",
      "timestamp": "2024-01-15T08:05:00Z"
    },
    "requestId": "req-303"
  }
}
```

#### 7. Rate Limiting Errors

**Scenario**: User exceeds API rate limits
**Handling**:
- Return 429 Too Many Requests with retry-after header
- Implement sliding window rate limiting per user
- Temporarily block users who repeatedly exceed limits
- Log rate limit violations for abuse detection

**Example**:
```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please try again in 60 seconds.",
    "retryAfter": 60,
    "requestId": "req-404"
  }
}
```

#### 8. External Service Errors

**Scenario**: Email gateway, SMS gateway, or external API failures
**Handling**:
- Implement circuit breaker pattern to prevent cascading failures
- Queue failed requests for retry with exponential backoff
- Return 202 Accepted for asynchronous operations (email, SMS) and provide job ID for status tracking
- Degrade gracefully (e.g., skip non-critical notifications if gateway is down)
- Alert administrators for persistent external service failures

**Example**:
```json
{
  "error": {
    "code": "EXTERNAL_SERVICE_UNAVAILABLE",
    "message": "Email notification could not be sent. The notification has been queued for retry.",
    "service": "email-gateway",
    "jobId": "job-505",
    "requestId": "req-505"
  }
}
```

#### 9. Timeout Errors

**Scenario**: Long-running operations exceed timeout thresholds
**Handling**:
- Return 504 Gateway Timeout for operations exceeding configured timeout
- Move long-running operations (report generation, bulk imports) to background job queue
- Provide job status endpoint for clients to poll progress
- Implement request timeout middleware at API gateway level

**Example**:
```json
{
  "error": {
    "code": "OPERATION_TIMEOUT",
    "message": "Report generation is taking longer than expected. Your report has been queued and you will be notified when it's ready.",
    "jobId": "job-606",
    "estimatedCompletion": "2024-01-15T10:45:00Z",
    "requestId": "req-606"
  }
}
```

#### 10. Data Integrity Errors

**Scenario**: Orphaned records, referential integrity violations, corrupted data
**Handling**:
- Prevent through database foreign key constraints and transactions
- Return 500 Internal Server Error if integrity violation is detected
- Log data integrity errors with full context for investigation
- Trigger critical alerts for data integrity issues
- Implement automated data integrity checks in background jobs

### Error Logging Strategy

**Log Levels**:
- **DEBUG**: Detailed diagnostic information for development
- **INFO**: General informational messages (successful operations, state changes)
- **WARN**: Warning messages for recoverable issues (retry attempts, degraded performance)
- **ERROR**: Error messages for failed operations requiring attention
- **FATAL**: Critical errors causing system failure

**Logging Requirements**:
- All errors SHALL be logged with severity level, timestamp, request ID, user ID (if authenticated), and stack trace
- Sensitive data (passwords, tokens, biometric data) SHALL NEVER be logged
- Logs SHALL be structured in JSON format for machine parsing
- Logs SHALL be aggregated in centralized logging system (e.g., ELK stack)
- ERROR and FATAL logs SHALL trigger alerts to administrators
- Log retention: 90 days for application logs, 3 years for audit logs

**Example Log Entry**:
```json
{
  "level": "ERROR",
  "timestamp": "2024-01-15T10:30:00Z",
  "requestId": "req-123",
  "userId": "user-456",
  "tenantId": "tenant-789",
  "error": {
    "code": "DATABASE_CONNECTION_FAILED",
    "message": "Failed to acquire database connection from pool",
    "stack": "Error: Connection timeout\n  at Pool.acquire..."
  },
  "context": {
    "endpoint": "/api/v1/attendance/scan",
    "method": "POST",
    "ipAddress": "192.168.1.100",
    "userAgent": "Mozilla/5.0..."
  }
}
```

### Frontend Error Handling

**User-Facing Error Messages**:
- Display user-friendly error messages without technical jargon
- Provide actionable guidance for error resolution
- Use toast notifications for transient errors
- Use modal dialogs for critical errors requiring user action
- Maintain error message consistency across the application

**Error Recovery**:
- Implement automatic retry for transient network errors
- Save form data before session expiration and restore after re-authentication
- Provide "Retry" button for failed operations
- Implement optimistic UI updates with rollback on error
- Cache dashboard data for offline viewing with staleness indicator

**Error Boundaries**:
- Implement React error boundaries to catch rendering errors
- Display fallback UI when component crashes
- Log frontend errors to backend for monitoring
- Provide "Reload" option to recover from error state

## Testing Strategy

### Testing Approach Overview

The Automatic Attendance System requires a comprehensive multi-layered testing strategy combining property-based testing for core business logic, example-based unit tests for specific scenarios, integration tests for component interactions, and end-to-end tests for critical user flows.

### 1. Property-Based Testing

**Scope**: Core business logic with universal properties that should hold across all valid inputs

**Library**: fast-check (JavaScript/TypeScript property-based testing library)

**Configuration**:
- Minimum 100 iterations per property test
- Each property test MUST reference its design document property in a comment
- Tag format: `// Feature: automatic-attendance-system, Property {number}: {property_text}`

**Property Tests to Implement**:

#### Property 1: Role Assignment Uniqueness
```typescript
// Feature: automatic-attendance-system, Property 1: For any authenticated user, exactly one role is assigned
test('authenticated users have exactly one role', () => {
  fc.assert(
    fc.property(
      fc.record({
        userId: fc.uuid(),
        roles: fc.array(fc.constantFrom('Platform_Admin', 'Municipality_Admin', 'School_Admin', 'Teacher_Admin'))
      }),
      (user) => {
        const assignedRoles = getUserRoles(user.userId);
        return assignedRoles.length === 1;
      }
    ),
    { numRuns: 100 }
  );
});
```

#### Property 3: Attendance Status Determination
```typescript
// Feature: automatic-attendance-system, Property 3: Status is correctly determined based on timestamp and time windows
test('attendance status determination is correct for all timestamps', () => {
  fc.assert(
    fc.property(
      fc.record({
        sessionStartTime: fc.date(),
        scanTimestamp: fc.date(),
        lateThresholdMinutes: fc.integer({ min: 1, max: 60 }),
        absentThresholdMinutes: fc.integer({ min: 1, max: 120 })
      }),
      (data) => {
        const minutesAfterStart = (data.scanTimestamp - data.sessionStartTime) / (1000 * 60);
        const status = determineAttendanceStatus(data.scanTimestamp, data.sessionStartTime, data.lateThresholdMinutes, data.absentThresholdMinutes);
        
        if (minutesAfterStart < 0) {
          return status === 'Invalid'; // Scan before session start
        } else if (minutesAfterStart < data.lateThresholdMinutes) {
          return status === 'Present';
        } else if (minutesAfterStart < data.absentThresholdMinutes) {
          return status === 'Late';
        } else {
          return status === 'Absent';
        }
      }
    ),
    { numRuns: 100 }
  );
});
```

#### Property 8: Holiday Exclusion in Calculations
```typescript
// Feature: automatic-attendance-system, Property 8: Holidays are excluded from attendance percentage calculations
test('attendance percentage excludes holidays', () => {
  fc.assert(
    fc.property(
      fc.record({
        presentCount: fc.integer({ min: 0, max: 100 }),
        lateCount: fc.integer({ min: 0, max: 100 }),
        absentCount: fc.integer({ min: 0, max: 100 }),
        holidayCount: fc.integer({ min: 0, max: 20 }),
        approvedLeaveCount: fc.integer({ min: 0, max: 20 })
      }),
      (data) => {
        const totalSessions = data.presentCount + data.lateCount + data.absentCount;
        const expectedPercentage = ((data.presentCount + data.lateCount) / (totalSessions - data.holidayCount - data.approvedLeaveCount)) * 100;
        const calculatedPercentage = calculateAttendancePercentage(data);
        
        return Math.abs(calculatedPercentage - expectedPercentage) < 0.01; // Allow for rounding
      }
    ),
    { numRuns: 100 }
  );
});
```

#### Property 9: Conflict Resolution Consistency
```typescript
// Feature: automatic-attendance-system, Property 9: Earliest timestamp is preserved in conflict resolution
test('conflict resolution keeps earliest scan', () => {
  fc.assert(
    fc.property(
      fc.record({
        studentId: fc.uuid(),
        sessionId: fc.uuid(),
        onlineTimestamp: fc.date(),
        offlineTimestamp: fc.date()
      }),
      (data) => {
        const resolvedRecord = resolveAttendanceConflict(
          { studentId: data.studentId, sessionId: data.sessionId, timestamp: data.onlineTimestamp, source: 'Biometric' },
          { studentId: data.studentId, sessionId: data.sessionId, timestamp: data.offlineTimestamp, source: 'OfflineSync' }
        );
        
        const earliestTimestamp = data.onlineTimestamp < data.offlineTimestamp ? data.onlineTimestamp : data.offlineTimestamp;
        return resolvedRecord.timestamp.getTime() === earliestTimestamp.getTime();
      }
    ),
    { numRuns: 100 }
  );
});
```

#### Property 12: Session Attendance Uniqueness
```typescript
// Feature: automatic-attendance-system, Property 12: At most one attendance record per student-session pair
test('no duplicate attendance records for same student-session', () => {
  fc.assert(
    fc.property(
      fc.record({
        studentId: fc.uuid(),
        sessionId: fc.uuid(),
        scans: fc.array(fc.date(), { minLength: 1, maxLength: 10 })
      }),
      async (data) => {
        // Attempt to create multiple attendance records
        for (const scanTime of data.scans) {
          await createAttendanceRecord(data.studentId, data.sessionId, scanTime);
        }
        
        const records = await getAttendanceRecords(data.studentId, data.sessionId);
        return records.length === 1; // Only one record should exist
      }
    ),
    { numRuns: 100 }
  );
});
```

### 2. Unit Testing

**Scope**: Specific scenarios, edge cases, and error conditions

**Library**: Jest (JavaScript/TypeScript testing framework)

**Coverage Target**: Minimum 80% code coverage for business logic

**Unit Test Categories**:

#### Authentication and Authorization
- Valid credential authentication creates session with correct token expiration
- Invalid credentials return 401 with generic error message
- Account lockout after 5 failed attempts within 15 minutes
- MFA verification for Platform_Admin and Municipality_Admin
- Token refresh with valid refresh token
- Session invalidation on password change
- Role-based access control enforcement for each endpoint

#### Attendance Recording
- Biometric scan creates attendance record with correct status
- Duplicate scan within 5 minutes is ignored
- Unrecognized biometric template returns 404
- Poor quality scan returns 400 with retry guidance
- Attendance record creation triggers real-time dashboard update
- Manual attendance entry by authorized user creates audit log

#### Attendance Correction
- Correction within correction window succeeds and creates audit log
- Correction outside correction window is rejected with 403
- Correction by unauthorized user is rejected with 403
- Concurrent modification uses optimistic locking

#### Time Window Configuration
- Valid time window configuration is saved
- Invalid time window (late threshold > absent threshold) is rejected
- Time window changes apply to future attendance records only

#### Report Generation
- Report generation request creates job in queue and returns job ID
- Report job status endpoint returns correct status
- Generated report includes correct data based on filters
- Report file is deleted 7 days after generation or first download

#### Offline Sync
- Offline scans are processed in chronological order
- Conflict resolution keeps earliest scan
- Offline sync creates audit log entries
- Sync failure triggers retry with exponential backoff

### 3. Integration Testing

**Scope**: Component interactions, external service integrations, database operations

**Tools**: Jest + Supertest (API testing) + Testcontainers (database)

**Integration Test Categories**:

#### API Endpoint Integration
- Full authentication flow from login to token issuance
- Full attendance recording flow from device scan to database storage
- Full report generation flow from request to file download
- WebSocket connection and real-time update delivery
- Rate limiting enforcement across multiple requests

#### Database Integration
- Multi-tenant data isolation (queries scoped to correct tenant schema)
- Foreign key constraint enforcement
- Transaction rollback on error
- Database migration execution
- Connection pool management under load

#### External Service Integration
- Fingerprint device communication (with mock device)
- Email gateway integration (with mock SMTP server)
- SMS gateway integration (with mock SMS service)
- Circuit breaker activation on external service failure

#### Cache Integration
- Cache hit/miss behavior
- Cache invalidation on data update
- Cache namespace isolation per tenant
- Redis connection failure handling

#### Job Queue Integration
- Job creation and worker processing
- Job retry on failure with exponential backoff
- Job priority ordering (high-priority notifications before low-priority reports)
- Job history retention for 30 days

### 4. End-to-End Testing

**Scope**: Critical user flows from frontend to backend to database

**Tools**: Playwright (browser automation)

**E2E Test Scenarios**:

#### User Authentication Flow
1. User navigates to login page
2. User enters valid credentials
3. User completes MFA (if enabled)
4. User is redirected to role-specific dashboard
5. Dashboard displays real-time data

#### Fingerprint Attendance Flow
1. Student scans fingerprint on device
2. Backend receives biometric data
3. Backend matches template and creates attendance record
4. Dashboard updates within 5 seconds showing new attendance
5. Teacher views updated attendance in their dashboard

#### Manual Attendance Correction Flow
1. Teacher navigates to attendance history
2. Teacher selects attendance record to correct
3. Teacher updates status with reason
4. System creates audit log entry
5. School Admin receives notification of correction

#### Report Generation Flow
1. User configures report parameters
2. User submits report request
3. System queues report job
4. User receives notification when report is ready
5. User downloads generated report

#### Offline Sync Flow
1. Fingerprint device loses network connectivity
2. Device stores scans in offline storage
3. Network connectivity is restored
4. Device automatically syncs offline scans
5. Backend resolves conflicts and creates attendance records
6. Dashboard updates with synced attendance

### 5. Performance Testing

**Scope**: Load testing, stress testing, scalability validation

**Tools**: k6 (load testing)

**Performance Test Scenarios**:

#### Load Testing
- 100 concurrent users accessing dashboards
- 50 fingerprint scans per minute per device
- 500 students scanning within 10 minutes (attendance spike)
- Report generation for 1 year of data

**Performance Benchmarks**:
- Dashboard initial load: < 2 seconds
- API response time: < 500ms for simple queries
- Complex aggregation queries: < 3 seconds
- Report generation: < 30 seconds for 1 year of data
- WebSocket update delivery: < 5 seconds

#### Stress Testing
- Gradual increase in concurrent users until system degradation
- Database connection pool exhaustion testing
- Memory leak detection under sustained load
- Recovery time after database connection loss

### 6. Security Testing

**Scope**: Vulnerability assessment, penetration testing, security compliance

**Security Test Categories**:

#### Authentication Security
- Brute force attack prevention (account lockout)
- Token expiration and refresh validation
- Session hijacking prevention (anomaly detection)
- MFA bypass attempts

#### Authorization Security
- Horizontal privilege escalation (accessing other tenant's data)
- Vertical privilege escalation (lower role accessing higher role functions)
- Role validation on every API request

#### Input Security
- SQL injection testing on all input fields
- XSS testing on all user-generated content
- CSRF testing on state-changing operations
- File upload security (malware scanning, type validation)

#### Data Security
- Biometric data encryption at rest (AES-256)
- Biometric data encryption in transit (TLS 1.3)
- Sensitive data logging prevention
- Database column encryption validation

#### API Security
- Rate limiting enforcement
- API abuse detection and blocking
- CORS configuration validation
- Security headers validation

### 7. Accessibility Testing

**Scope**: WCAG 2.1 Level AA compliance

**Tools**: axe-core (automated accessibility testing) + manual testing

**Accessibility Test Categories**:
- Keyboard navigation for all interactive elements
- Screen reader compatibility
- Color contrast ratios
- Focus indicators
- Form labels and error messages
- Alternative text for images

### 8. Regression Testing

**Scope**: Automated test suite execution on every code change

**CI/CD Integration**:
- Unit tests run on every commit
- Integration tests run on every pull request
- E2E tests run on every merge to main branch
- Performance tests run nightly
- Security tests run weekly

**Test Execution Pipeline**:
1. Lint and type checking
2. Unit tests (parallel execution)
3. Integration tests (with test database)
4. E2E tests (with test environment)
5. Code coverage report generation
6. Test result aggregation and reporting

### 9. Test Data Management

**Test Data Strategy**:
- Use factories and builders for test data generation
- Seed test database with realistic data for integration tests
- Use anonymized production data for performance testing (with PII removed)
- Implement test data cleanup after each test run

**Test Data Generators**:
- User generator (with different roles)
- School generator (with classes, sections, subjects)
- Student generator (with enrollment data)
- Attendance record generator (with various statuses and timestamps)
- Biometric template generator (mock templates for testing)

### 10. Monitoring and Observability in Testing

**Test Observability**:
- Collect test execution metrics (duration, pass/fail rate, flakiness)
- Track test coverage trends over time
- Monitor test environment health
- Alert on test failures in CI/CD pipeline

**Test Reporting**:
- Generate HTML test reports with screenshots for E2E tests
- Publish code coverage reports to dashboard
- Track test execution time trends
- Identify and fix flaky tests

### Testing Best Practices

1. **Test Isolation**: Each test should be independent and not rely on other tests
2. **Test Naming**: Use descriptive test names following "should [expected behavior] when [condition]" pattern
3. **Arrange-Act-Assert**: Structure tests with clear setup, execution, and verification phases
4. **Mock External Dependencies**: Use mocks for external services to ensure test reliability
5. **Test Maintenance**: Regularly review and update tests as requirements evolve
6. **Continuous Improvement**: Analyze test failures to improve test coverage and quality
