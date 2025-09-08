// Mock ValidationService for dependency analysis
class ValidationService {
    validateUserData(userData) {
        const errors = [];

        if (!userData.email || !this.isValidEmail(userData.email)) {
            errors.push('Invalid email format');
        }

        if (!userData.password || userData.password.length < 8) {
            errors.push('Password must be at least 8 characters');
        }

        if (!userData.firstName || userData.firstName.trim().length === 0) {
            errors.push('First name is required');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    validateUserUpdateData(updateData) {
        const errors = [];

        if (updateData.email && !this.isValidEmail(updateData.email)) {
            errors.push('Invalid email format');
        }

        if (updateData.password && updateData.password.length < 8) {
            errors.push('Password must be at least 8 characters');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
}

module.exports = { ValidationService };