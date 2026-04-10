import knex from 'knex';
import PDFDocument from 'pdfkit';
import { stringify } from 'csv-stringify/sync';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';

const db = knex({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'attendance_system',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },
});

const REPORTS_DIR = process.env.REPORTS_DIR || '/tmp/reports';
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

interface ReportJobData {
  jobId: string;
  reportType: string;
  format: 'PDF' | 'CSV';
  parameters: Record<string, any>;
  tenantId: string;
  schoolId?: string;
}

export async function processReportJob(data: ReportJobData): Promise<void> {
  const { jobId, reportType, format, parameters, tenantId, schoolId } = data;

  try {
    // Update job status to Processing
    await db('report_jobs').where('id', jobId).update({ status: 'Processing', started_at: new Date() });

    // Fetch report data based on type
    let reportData: any[];
    const schemaPrefix = `tenant_${tenantId}`;

    switch (reportType) {
      case 'daily_attendance': {
        const date = parameters.date || new Date().toISOString().split('T')[0];
        reportData = await db.raw(`
          SELECT ar.*, u.full_name, cs.session_date
          FROM "${schemaPrefix}".attendance_records ar
          JOIN public.users u ON ar.user_id = u.id
          JOIN "${schemaPrefix}".class_sessions cs ON ar.session_id = cs.id
          WHERE cs.session_date = ? ${schoolId ? `AND cs.school_id = '${schoolId}'` : ''}
          ORDER BY ar.recorded_at
        `, [date]).then((r: any) => r.rows);
        break;
      }
      case 'student_summary': {
        const { startDate, endDate, studentId } = parameters;
        reportData = await db.raw(`
          SELECT ar.status, cs.session_date, cs.subject_id
          FROM "${schemaPrefix}".attendance_records ar
          JOIN "${schemaPrefix}".class_sessions cs ON ar.session_id = cs.id
          WHERE ar.user_id = ? AND cs.session_date BETWEEN ? AND ?
          ORDER BY cs.session_date
        `, [studentId, startDate, endDate]).then((r: any) => r.rows);
        break;
      }
      default: {
        const { startDate, endDate } = parameters;
        reportData = await db.raw(`
          SELECT ar.*, u.full_name, cs.session_date
          FROM "${schemaPrefix}".attendance_records ar
          JOIN public.users u ON ar.user_id = u.id
          JOIN "${schemaPrefix}".class_sessions cs ON ar.session_id = cs.id
          WHERE cs.session_date BETWEEN ? AND ? ${schoolId ? `AND cs.school_id = '${schoolId}'` : ''}
          ORDER BY cs.session_date, ar.recorded_at
        `, [startDate || '2020-01-01', endDate || new Date().toISOString().split('T')[0]]).then((r: any) => r.rows);
      }
    }

    // Generate file
    const filename = `${reportType}_${uuidv4()}`;
    let filePath: string;

    if (format === 'CSV') {
      const csvContent = stringify(reportData, { header: true });
      filePath = path.join(REPORTS_DIR, `${filename}.csv`);
      fs.writeFileSync(filePath, csvContent);
    } else {
      filePath = path.join(REPORTS_DIR, `${filename}.pdf`);
      await generatePDF(filePath, reportType, reportData, parameters);
    }

    // Update job as completed
    await db('report_jobs').where('id', jobId).update({
      status: 'Completed',
      file_path: filePath,
      completed_at: new Date(),
      record_count: reportData.length,
    });
  } catch (error: any) {
    await db('report_jobs').where('id', jobId).update({
      status: 'Failed',
      error_message: error.message,
      completed_at: new Date(),
    });
    throw error;
  }
}

function generatePDF(filePath: string, reportType: string, data: any[], params: Record<string, any>): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Title
    doc.fontSize(18).text(`Attendance Report: ${reportType.replace(/_/g, ' ')}`, { align: 'center' });
    doc.moveDown();
    doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown(2);

    // Summary
    doc.fontSize(12).text(`Total Records: ${data.length}`);
    if (data.length > 0) {
      const present = data.filter((r) => r.status === 'Present').length;
      const absent = data.filter((r) => r.status === 'Absent').length;
      const late = data.filter((r) => r.status === 'Late').length;
      doc.text(`Present: ${present} | Absent: ${absent} | Late: ${late}`);
    }
    doc.moveDown();

    // Table
    const headers = ['Name', 'Date', 'Status', 'Recorded At'];
    let y = doc.y;
    headers.forEach((h, i) => doc.fontSize(9).text(h, 50 + i * 130, y, { width: 120 }));
    doc.moveDown();

    data.slice(0, 100).forEach((row) => {
      y = doc.y;
      if (y > 700) { doc.addPage(); y = 50; }
      doc.fontSize(8)
        .text(row.full_name || '-', 50, y, { width: 120 })
        .text(row.session_date || '-', 180, y, { width: 120 })
        .text(row.status || '-', 310, y, { width: 120 })
        .text(row.recorded_at ? new Date(row.recorded_at).toLocaleTimeString() : '-', 440, y, { width: 120 });
      doc.moveDown(0.5);
    });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}
