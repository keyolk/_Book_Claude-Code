const DatabaseService = require('./services/DatabaseService');
const AuthService = require('./services/AuthService');
const EmailService = require('./services/EmailService');
const ValidationService = require('./services/ValidationService');

class UserController {
    constructor(databaseService, authService, emailService) {
        this.databaseService = databaseService;
        this.authService = authService;
        this.emailService = emailService;
    }

    // Factory method for creating UserController with default services
    static create(config) {
        const databaseService = new DatabaseService(config.database);
        const authService = new AuthService(config.jwtSecret);
        const emailService = new EmailService(config.email);
        
        return new UserController(databaseService, authService, emailService);
    }

    async registerUser(req, res) {
        try {
            const userData = ValidationService.extractUserDataFromRequest(req);
            const validation = ValidationService.validateUserRegistrationData(userData);
            
            if (!validation.valid) {
                return this.buildErrorResponse(res, 400, 'Validation failed', validation.errors);
            }

            await this.checkEmailDuplication(userData.email);
            
            const hashedPassword = await this.authService.hashPassword(userData.password);
            const userDataWithHashedPassword = {
                ...userData,
                password: hashedPassword
            };

            const userId = await this.databaseService.createUser(userDataWithHashedPassword);
            const token = this.authService.generateToken(userId);

            // Send welcome email asynchronously
            this.emailService.sendWelcomeEmail(userData.email, userData.name)
                .catch(err => console.error('Failed to send welcome email:', err));

            return this.buildSuccessResponse(res, {
                message: 'User registered successfully',
                userId: userId,
                token: token
            });

        } catch (error) {
            console.error('Registration error:', error);
            return this.buildErrorResponse(res, 500, 'Registration failed', [error.message]);
        }
    }

    async loginUser(req, res) {
        try {
            const loginData = ValidationService.extractLoginDataFromRequest(req);
            const validation = ValidationService.validateLoginData(loginData);
            
            if (!validation.valid) {
                return this.buildErrorResponse(res, 400, 'Validation failed', validation.errors);
            }

            const user = await this.databaseService.findUserByEmail(loginData.email);
            if (!user) {
                return this.buildErrorResponse(res, 401, 'Invalid credentials', ['Email or password is incorrect']);
            }

            const isPasswordValid = await this.authService.verifyPassword(loginData.password, user.password);
            if (!isPasswordValid) {
                return this.buildErrorResponse(res, 401, 'Invalid credentials', ['Email or password is incorrect']);
            }

            const token = this.authService.generateToken(user.id);

            return this.buildSuccessResponse(res, {
                message: 'Login successful',
                token: token,
                user: this.buildUserResponse(user)
            });

        } catch (error) {
            console.error('Login error:', error);
            return this.buildErrorResponse(res, 500, 'Login failed', [error.message]);
        }
    }

    async viewProfile(req, res) {
        try {
            const userId = await this.authService.authenticateRequest(req);
            const user = await this.databaseService.findUserById(userId);
            
            if (!user) {
                return this.buildErrorResponse(res, 404, 'User not found', ['User does not exist']);
            }

            return this.buildSuccessResponse(res, {
                user: this.buildUserResponse(user)
            });

        } catch (error) {
            console.error('View profile error:', error);
            if (error.message.includes('token')) {
                return this.buildErrorResponse(res, 401, 'Authentication failed', [error.message]);
            }
            return this.buildErrorResponse(res, 500, 'Failed to retrieve profile', [error.message]);
        }
    }

    async updateProfile(req, res) {
        try {
            const userId = await this.authService.authenticateRequest(req);
            const updateData = ValidationService.extractProfileUpdateDataFromRequest(req);
            
            if (Object.keys(updateData).length === 0) {
                return this.buildErrorResponse(res, 400, 'No update data provided', ['At least one field must be updated']);
            }

            const validation = ValidationService.validateProfileUpdateData(updateData);
            if (!validation.valid) {
                return this.buildErrorResponse(res, 400, 'Validation failed', validation.errors);
            }

            if (updateData.email) {
                const existingUser = await this.databaseService.findUserByEmail(updateData.email);
                if (existingUser && existingUser.id !== userId) {
                    return this.buildErrorResponse(res, 409, 'Email already exists', ['Another user is already using this email']);
                }
            }

            if (updateData.password) {
                updateData.password = await this.authService.hashPassword(updateData.password);
            }

            const success = await this.databaseService.updateUser(userId, updateData);
            if (!success) {
                return this.buildErrorResponse(res, 500, 'Update failed', ['Failed to update user profile']);
            }

            const updatedUser = await this.databaseService.findUserById(userId);
            
            return this.buildSuccessResponse(res, {
                message: 'Profile updated successfully',
                user: this.buildUserResponse(updatedUser)
            });

        } catch (error) {
            console.error('Update profile error:', error);
            if (error.message.includes('token')) {
                return this.buildErrorResponse(res, 401, 'Authentication failed', [error.message]);
            }
            return this.buildErrorResponse(res, 500, 'Failed to update profile', [error.message]);
        }
    }

    // Private helper methods
    async checkEmailDuplication(email) {
        const existingUser = await this.databaseService.findUserByEmail(email);
        if (existingUser) {
            throw new Error('Email already exists');
        }
    }

    buildUserResponse(user) {
        return {
            id: user.id,
            email: user.email,
            name: user.name,
            created_at: user.created_at
        };
    }

    buildSuccessResponse(res, data) {
        return res.status(200).json({
            success: true,
            ...data
        });
    }

    buildErrorResponse(res, statusCode, message, errors = []) {
        return res.status(statusCode).json({
            success: false,
            message: message,
            errors: errors
        });
    }
}

module.exports = UserController;