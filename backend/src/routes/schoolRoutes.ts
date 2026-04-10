import { Router, Request, Response } from 'express';
import { SchoolService } from '../services/schoolService';
import { authorize } from '../middleware/authorize';
import { csrfProtection } from '../middleware/csrf';
import { validate } from '../middleware/validate';
import { z } from 'zod';

const router = Router();
const schoolService = new SchoolService();

const createSchoolSchema = z.object({
  tenantId: z.string().uuid(),
  name: z.string().min(1),
  address: z.string().optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().optional(),
});

// School CRUD
router.post(
  '/',
  csrfProtection,
  authorize('Municipality_Admin', 'Platform_Admin'),
  validate(createSchoolSchema),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const school = await schoolService.createSchool(req.body, user.id);
    res.status(201).json(school);
  },
);

router.get(
  '/',
  authorize('Municipality_Admin', 'Platform_Admin', 'School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const schools = await schoolService.getSchools(req.query.tenantId as string || user.tenantId);
    res.json(schools);
  },
);

router.get('/:schoolId', async (req: Request, res: Response) => {
  const school = await schoolService.getSchool(req.params.schoolId);
  res.json(school);
});

router.put(
  '/:schoolId',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const school = await schoolService.updateSchool(req.params.schoolId, req.body, user.id);
    res.json(school);
  },
);

// Departments
router.post(
  '/:schoolId/departments',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const dept = await schoolService.createDepartment(req.params.schoolId, req.body.name, user.id);
    res.status(201).json(dept);
  },
);

router.get('/:schoolId/departments', async (req: Request, res: Response) => {
  const depts = await schoolService.getDepartments(req.params.schoolId);
  res.json(depts);
});

// Classes
router.post(
  '/:schoolId/classes',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const cls = await schoolService.createClass({ ...req.body, schoolId: req.params.schoolId });
    res.status(201).json(cls);
  },
);

router.get('/:schoolId/classes', async (req: Request, res: Response) => {
  const classes = await schoolService.getClasses(req.params.schoolId);
  res.json(classes);
});

// Sections
router.post(
  '/classes/:classId/sections',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const section = await schoolService.createSection({ classId: req.params.classId, name: req.body.name });
    res.status(201).json(section);
  },
);

router.get('/classes/:classId/sections', async (req: Request, res: Response) => {
  const sections = await schoolService.getSections(req.params.classId);
  res.json(sections);
});

// Subjects
router.post(
  '/:schoolId/subjects',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const subject = await schoolService.createSubject({ ...req.body, schoolId: req.params.schoolId });
    res.status(201).json(subject);
  },
);

router.get('/:schoolId/subjects', async (req: Request, res: Response) => {
  const subjects = await schoolService.getSubjects(req.params.schoolId);
  res.json(subjects);
});

// Teacher assignments
router.post(
  '/teacher-assignments',
  csrfProtection,
  authorize('School_Admin'),
  async (req: Request, res: Response) => {
    const assignment = await schoolService.assignTeacher(req.body);
    res.status(201).json(assignment);
  },
);

router.get('/teacher-assignments', async (req: Request, res: Response) => {
  const assignments = await schoolService.getTeacherAssignments({
    staffId: req.query.staffId as string,
    sectionId: req.query.sectionId as string,
  });
  res.json(assignments);
});

// Student transfer
router.post(
  '/students/transfer',
  csrfProtection,
  authorize('School_Admin', 'Municipality_Admin'),
  async (req: Request, res: Response) => {
    const user = (req as any).user;
    const transfer = await schoolService.transferStudent(req.body, user.id);
    res.json(transfer);
  },
);

// Students list
router.get(
  '/:schoolId/students',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin', 'Teacher'),
  async (req: Request, res: Response) => {
    const students = await schoolService.getStudents({
      schoolId: req.params.schoolId,
      classId: req.query.classId as string,
      sectionId: req.query.sectionId as string,
      search: req.query.search as string,
    });
    res.json(students);
  },
);

// Staff list
router.get(
  '/:schoolId/staff',
  authorize('School_Admin', 'Municipality_Admin', 'Platform_Admin'),
  async (req: Request, res: Response) => {
    const staff = await schoolService.getStaff({
      schoolId: req.params.schoolId,
      departmentId: req.query.departmentId as string,
      search: req.query.search as string,
    });
    res.json(staff);
  },
);

export default router;
