const DatabaseService = require('../stage2/services/DatabaseService');
const AuthService = require('../stage2/services/AuthService');
const EmailService = require('../stage2/services/EmailService');
const ValidationService = require('../stage2/services/ValidationService');
const AppError = require('./errors/AppError');
const ErrorFactory = require('./errors/ErrorFactory');
const ErrorHandler = require('./middleware/errorHandler');

class UserController {
    constructor(databaseService, authService, emailService, logger = console) {
        this.databaseService = databaseService;
        this.authService = authService;
        this.emailService = emailService;
        this.logger = logger;
    }

    // Factory method for creating UserController with default services
    static create(config) {
        const databaseService = new DatabaseService(config.database);
        const authService = new AuthService(config.jwtSecret);
        const emailService = new EmailService(config.email);
        
        return new UserController(databaseService, authService, emailService);
    }

    registerUser = ErrorHandler.asyncHandler(async (req, res, next) => {
        try {
            // Extract and validate user data
            const userData = ValidationService.extractUserDataFromRequest(req);
            const validation = ValidationService.validateUserRegistrationData(userData);
            
            if (!validation.valid) {
                throw ErrorFactory.validationFailed('Registration validation failed', validation.errors);
            }

            // Check email duplication with proper error handling
            await this.checkEmailDuplication(userData.email);
            
            // Hash password with error handling
            const hashedPassword = await this.hashPasswordSafely(userData.password);
            const userDataWithHashedPassword = {
                ...userData,
                password: hashedPassword
            };

            // Create user with proper error handling
            const userId = await this.createUserSafely(userDataWithHashedPassword);
            
            // Generate token with error handling
            const token = this.generateTokenSafely(userId);

            // Send welcome email asynchronously (non-blocking)
            this.sendWelcomeEmailSafely(userData.email, userData.name);

            // Log successful registration
            this.logger.info('User registered successfully', {
                userId,
                email: userData.email,
                timestamp: new Date().toISOString()
            });

            return this.buildSuccessResponse(res, {
                message: 'User registered successfully',
                userId: userId,
                token: token
            });

        } catch (error) {
            this.logger.error('Registration error', {
                email: req.body.email,
                error: error.message,
                timestamp: new Date().toISOString()
            });
            
            next(error);
        }
    });

    loginUser = ErrorHandler.asyncHandler(async (req, res, next) => {
        try {
            // Extract and validate login data
            const loginData = ValidationService.extractLoginDataFromRequest(req);
            const validation = ValidationService.validateLoginData(loginData);
            
            if (!validation.valid) {
                throw ErrorFactory.validationFailed('Login validation failed', validation.errors);
            }

            // Find user with proper error handling
            const user = await this.findUserByEmailSafely(loginData.email);
            if (!user) {
                throw ErrorFactory.invalidCredentials();
            }

            // Verify password with proper error handling
            const isPasswordValid = await this.verifyPasswordSafely(loginData.password, user.password);
            if (!isPasswordValid) {
                throw ErrorFactory.invalidCredentials();
            }

            // Generate token with error handling
            const token = this.generateTokenSafely(user.id);

            // Log successful login
            this.logger.info('User logged in successfully', {
                userId: user.id,
                email: user.email,
                timestamp: new Date().toISOString()
            });

            return this.buildSuccessResponse(res, {
                message: 'Login successful',
                token: token,
                user: this.buildUserResponse(user)
            });

        } catch (error) {
            this.logger.error('Login error', {
                email: req.body.email,
                error: error.message,
                timestamp: new Date().toISOString()
            });
            
            next(error);
        }
    });

    viewProfile = ErrorHandler.asyncHandler(async (req, res, next) => {
        try {
            // Authenticate user with proper error handling
            const userId = await this.authenticateRequestSafely(req);
            
            // Find user with proper error handling
            const user = await this.findUserByIdSafely(userId);
            if (!user) {
                throw ErrorFactory.userNotFound();
            }

            return this.buildSuccessResponse(res, {
                user: this.buildUserResponse(user)
            });

        } catch (error) {
            this.logger.error('View profile error', {
                error: error.message,
                timestamp: new Date().toISOString()
            });
            
            next(error);
        }
    });

    updateProfile = ErrorHandler.asyncHandler(async (req, res, next) => {
        try {
            // Authenticate user with proper error handling
            const userId = await this.authenticateRequestSafely(req);
            
            // Extract and validate update data
            const updateData = ValidationService.extractProfileUpdateDataFromRequest(req);
            
            if (Object.keys(updateData).length === 0) {
                throw ErrorFactory.validationFailed('No update data provided', ['At least one field must be updated']);
            }

            const validation = ValidationService.validateProfileUpdateData(updateData);
            if (!validation.valid) {
                throw ErrorFactory.validationFailed('Profile update validation failed', validation.errors);
            }

            // Check email duplication if email is being updated
            if (updateData.email) {
                await this.checkEmailDuplicationForUpdate(updateData.email, userId);
            }

            // Hash password if being updated
            if (updateData.password) {
                updateData.password = await this.hashPasswordSafely(updateData.password);
            }

            // Update user with proper error handling
            const success = await this.updateUserSafely(userId, updateData);
            if (!success) {
                throw ErrorFactory.userUpdateFailed();
            }

            // Get updated user data
            const updatedUser = await this.findUserByIdSafely(userId);

            // Log successful update
            this.logger.info('Profile updated successfully', {
                userId,
                fieldsUpdated: Object.keys(updateData),
                timestamp: new Date().toISOString()
            });
            
            return this.buildSuccessResponse(res, {
                message: 'Profile updated successfully',
                user: this.buildUserResponse(updatedUser)
            });

        } catch (error) {
            this.logger.error('Update profile error', {
                error: error.message,
                timestamp: new Date().toISOString()
            });
            
            next(error);
        }
    });

    // Safe wrapper methods with proper error handling
    async checkEmailDuplication(email) {
        try {
            const existingUser = await this.databaseService.findUserByEmail(email);
            if (existingUser) {
                throw ErrorFactory.emailExists();
            }
        } catch (error) {
            if (error instanceof AppError) {
                throw error;
            }
            throw ErrorFactory.databaseError('Failed to check email duplication', error);
        }
    }

    async checkEmailDuplicationForUpdate(email, currentUserId) {
        try {
            const existingUser = await this.databaseService.findUserByEmail(email);
            if (existingUser && existingUser.id !== currentUserId) {
                throw ErrorFactory.emailExists('Another user is already using this email');
            }
        } catch (error) {
            if (error instanceof AppError) {
                throw error;
            }
            throw ErrorFactory.databaseError('Failed to check email duplication', error);
        }
    }

    async findUserByEmailSafely(email) {
        try {
            return await this.databaseService.findUserByEmail(email);
        } catch (error) {
            throw ErrorFactory.databaseError('Failed to find user by email', error);
        }
    }

    async findUserByIdSafely(id) {
        try {
            return await this.databaseService.findUserById(id);
        } catch (error) {
            throw ErrorFactory.databaseError('Failed to find user by ID', error);
        }
    }

    async createUserSafely(userData) {
        try {
            const userId = await this.databaseService.createUser(userData);
            if (!userId) {
                throw ErrorFactory.userCreationFailed();
            }
            return userId;
        } catch (error) {
            if (error instanceof AppError) {
                throw error;
            }
            throw ErrorFactory.userCreationFailed('Database error during user creation');
        }
    }

    async updateUserSafely(userId, updateData) {
        try {
            return await this.databaseService.updateUser(userId, updateData);
        } catch (error) {
            throw ErrorFactory.databaseError('Failed to update user', error);
        }
    }

    async hashPasswordSafely(password) {
        try {
            return await this.authService.hashPassword(password);
        } catch (error) {
            throw ErrorFactory.hashServiceFailed('Failed to hash password');
        }
    }

    async verifyPasswordSafely(password, hash) {
        try {
            return await this.authService.verifyPassword(password, hash);
        } catch (error) {
            throw ErrorFactory.hashServiceFailed('Failed to verify password');
        }
    }

    generateTokenSafely(userId) {
        try {
            return this.authService.generateToken(userId);
        } catch (error) {
            throw ErrorFactory.internalError('Failed to generate authentication token', error);
        }
    }

    async authenticateRequestSafely(req) {
        try {
            return await this.authService.authenticateRequest(req);
        } catch (error) {
            // Map auth service errors to appropriate AppErrors
            if (error.message.includes('No token')) {
                throw ErrorFactory.tokenMissing();
            }
            if (error.message.includes('Invalid') || error.message.includes('expired')) {
                throw ErrorFactory.tokenInvalid();
            }
            throw ErrorFactory.unauthorized('Authentication failed');
        }
    }

    async sendWelcomeEmailSafely(email, name) {
        try {
            await this.emailService.sendWelcomeEmail(email, name);
            this.logger.info('Welcome email sent successfully', { email });
        } catch (error) {
            // Log error but don't fail the registration process
            this.logger.error('Failed to send welcome email', {
                email,
                error: error.message,
                timestamp: new Date().toISOString()
            });
        }
    }

    // Helper methods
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
            timestamp: new Date().toISOString(),
            ...data
        });
    }

    buildErrorResponse(res, statusCode, message, errors = []) {
        return res.status(statusCode).json({
            success: false,
            message: message,
            errors: errors,
            timestamp: new Date().toISOString()
        });
    }
}

module.exports = UserController;