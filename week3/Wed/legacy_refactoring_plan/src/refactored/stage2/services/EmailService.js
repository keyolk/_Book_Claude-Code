const nodemailer = require('nodemailer');

class EmailService {
    constructor(emailConfig) {
        this.transporter = nodemailer.createTransporter({
            host: emailConfig.host,
            port: emailConfig.port,
            secure: emailConfig.secure || false,
            auth: {
                user: emailConfig.user,
                pass: emailConfig.password
            }
        });
        this.fromEmail = emailConfig.fromEmail;
    }

    async sendEmail(to, subject, text, html = null) {
        const mailOptions = {
            from: this.fromEmail,
            to: to,
            subject: subject,
            text: text
        };

        if (html) {
            mailOptions.html = html;
        }

        try {
            const result = await this.transporter.sendMail(mailOptions);
            return { success: true, messageId: result.messageId };
        } catch (error) {
            throw new Error(`Failed to send email: ${error.message}`);
        }
    }

    async sendWelcomeEmail(userEmail, userName) {
        const subject = 'Welcome to our platform!';
        const text = `Hello ${userName},\n\nWelcome to our platform! We're excited to have you on board.\n\nBest regards,\nThe Team`;
        const html = `
            <h2>Welcome to our platform!</h2>
            <p>Hello ${userName},</p>
            <p>Welcome to our platform! We're excited to have you on board.</p>
            <p>Best regards,<br/>The Team</p>
        `;

        return await this.sendEmail(userEmail, subject, text, html);
    }

    async sendPasswordResetEmail(userEmail, resetToken) {
        const subject = 'Password Reset Request';
        const text = `Hello,\n\nYou requested a password reset. Use this token: ${resetToken}\n\nIf you didn't request this, please ignore this email.\n\nBest regards,\nThe Team`;
        const html = `
            <h2>Password Reset Request</h2>
            <p>Hello,</p>
            <p>You requested a password reset. Use this token: <strong>${resetToken}</strong></p>
            <p>If you didn't request this, please ignore this email.</p>
            <p>Best regards,<br/>The Team</p>
        `;

        return await this.sendEmail(userEmail, subject, text, html);
    }
}

module.exports = EmailService;