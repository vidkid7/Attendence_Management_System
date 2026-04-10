import * as nodemailer from 'nodemailer';

interface NotificationJobData {
  type: 'email' | 'push' | 'in-app';
  userId: string;
  title: string;
  message: string;
  email?: string;
  metadata?: Record<string, any>;
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'localhost',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',
  auth: process.env.SMTP_USER ? {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  } : undefined,
});

export async function processNotificationJob(data: NotificationJobData): Promise<void> {
  const { type, userId, title, message, email, metadata } = data;

  switch (type) {
    case 'email':
      if (!email) throw new Error('Email address required for email notifications');
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'noreply@attendance.local',
        to: email,
        subject: title,
        text: message,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #3b82f6;">${title}</h2>
            <p>${message}</p>
            <hr style="border: 1px solid #e5e7eb; margin: 20px 0;" />
            <p style="color: #9ca3af; font-size: 12px;">Automatic Attendance System</p>
          </div>
        `
      });
      break;

    case 'push':
      // Push notification logic (FCM/APNs) - placeholder for future implementation
      console.log(`Push notification to user ${userId}: ${title}`);
      break;

    case 'in-app':
      // In-app notifications are handled via WebSocket from the backend
      // This is for retry/fallback delivery
      console.log(`In-app notification to user ${userId}: ${title}`);
      break;
  }
}
