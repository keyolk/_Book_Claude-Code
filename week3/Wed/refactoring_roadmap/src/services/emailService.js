// Mock EmailService for dependency analysis
class EmailService {
    constructor() {
        this.templates = new Map();
    }

    async sendWelcomeEmail(email, firstName) {
        console.log(`Sending welcome email to ${email} for ${firstName}`);
        return true;
    }

    async sendEmailChangeNotification(oldEmail, newEmail) {
        console.log(`Notifying email change from ${oldEmail} to ${newEmail}`);
        return true;
    }

    async sendPasswordResetEmail(email, resetToken) {
        console.log(`Sending password reset to ${email}`);
        return true;
    }
}

module.exports = { EmailService };