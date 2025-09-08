class ValidationService {
    static validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    static validatePassword(password) {
        if (!password || password.length < 6) {
            return { valid: false, message: 'Password must be at least 6 characters long' };
        }
        
        if (!/(?=.*[a-z])/.test(password)) {
            return { valid: false, message: 'Password must contain at least one lowercase letter' };
        }
        
        if (!/(?=.*[A-Z])/.test(password)) {
            return { valid: false, message: 'Password must contain at least one uppercase letter' };
        }
        
        if (!/(?=.*\d)/.test(password)) {
            return { valid: false, message: 'Password must contain at least one number' };
        }
        
        return { valid: true };
    }

    static validateName(name) {
        if (!name || name.trim().length < 2) {
            return { valid: false, message: 'Name must be at least 2 characters long' };
        }
        
        if (name.trim().length > 50) {
            return { valid: false, message: 'Name must be less than 50 characters' };
        }
        
        return { valid: true };
    }

    static validateUserRegistrationData(userData) {
        const errors = [];

        if (!userData.email) {
            errors.push('Email is required');
        } else if (!this.validateEmail(userData.email)) {
            errors.push('Invalid email format');
        }

        if (!userData.password) {
            errors.push('Password is required');
        } else {
            const passwordValidation = this.validatePassword(userData.password);
            if (!passwordValidation.valid) {
                errors.push(passwordValidation.message);
            }
        }

        if (!userData.name) {
            errors.push('Name is required');
        } else {
            const nameValidation = this.validateName(userData.name);
            if (!nameValidation.valid) {
                errors.push(nameValidation.message);
            }
        }

        return {
            valid: errors.length === 0,
            errors: errors
        };
    }

    static validateLoginData(loginData) {
        const errors = [];

        if (!loginData.email) {
            errors.push('Email is required');
        } else if (!this.validateEmail(loginData.email)) {
            errors.push('Invalid email format');
        }

        if (!loginData.password) {
            errors.push('Password is required');
        }

        return {
            valid: errors.length === 0,
            errors: errors
        };
    }

    static validateProfileUpdateData(updateData) {
        const errors = [];

        if (updateData.email && !this.validateEmail(updateData.email)) {
            errors.push('Invalid email format');
        }

        if (updateData.name) {
            const nameValidation = this.validateName(updateData.name);
            if (!nameValidation.valid) {
                errors.push(nameValidation.message);
            }
        }

        if (updateData.password) {
            const passwordValidation = this.validatePassword(updateData.password);
            if (!passwordValidation.valid) {
                errors.push(passwordValidation.message);
            }
        }

        return {
            valid: errors.length === 0,
            errors: errors
        };
    }

    static sanitizeInput(input) {
        if (typeof input !== 'string') {
            return input;
        }
        
        return input.trim().replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    }

    static extractUserDataFromRequest(req) {
        return {
            email: this.sanitizeInput(req.body.email),
            password: req.body.password,
            name: this.sanitizeInput(req.body.name)
        };
    }

    static extractLoginDataFromRequest(req) {
        return {
            email: this.sanitizeInput(req.body.email),
            password: req.body.password
        };
    }

    static extractProfileUpdateDataFromRequest(req) {
        const updateData = {};
        
        if (req.body.email) {
            updateData.email = this.sanitizeInput(req.body.email);
        }
        
        if (req.body.name) {
            updateData.name = this.sanitizeInput(req.body.name);
        }
        
        if (req.body.password) {
            updateData.password = req.body.password;
        }
        
        return updateData;
    }
}

module.exports = ValidationService;