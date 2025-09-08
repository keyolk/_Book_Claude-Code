// Legacy UserService - Before Refactoring
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User, Role, Permission, UserSession, AuditLog } = require('../models');
const { EmailService } = require('./emailService');
const { CacheService } = require('./cacheService');
const { ValidationService } = require('./validationService');
const { LoggingService } = require('./loggingService');
const config = require('../config');

class UserService {
    constructor() {
        this.emailService = new EmailService();
        this.cacheService = new CacheService();
        this.validationService = new ValidationService();
        this.loggingService = new LoggingService();
        this.saltRounds = 10;
        this.jwtSecret = config.JWT_SECRET;
    }

    // User Creation & Authentication - Tightly coupled with multiple concerns
    async createUser(userData) {
        try {
            // Input validation
            const validation = this.validationService.validateUserData(userData);
            if (!validation.isValid) {
                throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
            }

            // Check if user exists
            const existingUser = await User.findOne({ 
                where: { email: userData.email } 
            });
            if (existingUser) {
                throw new Error('User already exists');
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(userData.password, this.saltRounds);

            // Create user with transaction
            const user = await User.create({
                ...userData,
                password: hashedPassword,
                createdAt: new Date(),
                isActive: true,
                emailVerified: false
            });

            // Assign default role
            const defaultRole = await Role.findOne({ where: { name: 'user' } });
            if (defaultRole) {
                await user.addRole(defaultRole);
            }

            // Send welcome email
            await this.emailService.sendWelcomeEmail(user.email, user.firstName);

            // Cache user data
            await this.cacheService.set(`user:${user.id}`, user, 3600);

            // Log creation
            await this.loggingService.logUserAction(user.id, 'USER_CREATED', {
                email: user.email,
                timestamp: new Date()
            });

            // Create audit log
            await AuditLog.create({
                userId: user.id,
                action: 'USER_CREATED',
                details: JSON.stringify({ email: user.email }),
                ipAddress: userData.ipAddress || 'unknown'
            });

            return {
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName
            };
        } catch (error) {
            this.loggingService.logError('USER_CREATION_ERROR', error);
            throw error;
        }
    }

    // Authentication with multiple responsibilities
    async authenticateUser(email, password, ipAddress, userAgent) {
        try {
            // Find user
            let user = await this.cacheService.get(`user:email:${email}`);
            if (!user) {
                user = await User.findOne({ 
                    where: { email },
                    include: [{ model: Role, include: [Permission] }]
                });
                if (user) {
                    await this.cacheService.set(`user:email:${email}`, user, 1800);
                }
            }

            if (!user) {
                throw new Error('Invalid credentials');
            }

            if (!user.isActive) {
                throw new Error('Account is deactivated');
            }

            // Verify password
            const isPasswordValid = await bcrypt.compare(password, user.password);
            if (!isPasswordValid) {
                // Log failed attempt
                await this.loggingService.logSecurityEvent(user.id, 'LOGIN_FAILED', {
                    ipAddress,
                    userAgent,
                    timestamp: new Date()
                });
                throw new Error('Invalid credentials');
            }

            // Update last login
            await User.update(
                { lastLoginAt: new Date() },
                { where: { id: user.id } }
            );

            // Generate tokens
            const accessToken = jwt.sign(
                { 
                    userId: user.id,
                    email: user.email,
                    roles: user.Roles?.map(role => role.name) || []
                },
                this.jwtSecret,
                { expiresIn: '15m' }
            );

            const refreshToken = jwt.sign(
                { userId: user.id },
                this.jwtSecret,
                { expiresIn: '7d' }
            );

            // Create session
            await UserSession.create({
                userId: user.id,
                refreshToken,
                ipAddress,
                userAgent,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            });

            // Log successful login
            await this.loggingService.logUserAction(user.id, 'LOGIN_SUCCESS', {
                ipAddress,
                userAgent,
                timestamp: new Date()
            });

            // Create audit log
            await AuditLog.create({
                userId: user.id,
                action: 'LOGIN_SUCCESS',
                details: JSON.stringify({ ipAddress, userAgent }),
                ipAddress
            });

            return {
                user: {
                    id: user.id,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    roles: user.Roles?.map(role => role.name) || []
                },
                accessToken,
                refreshToken
            };
        } catch (error) {
            this.loggingService.logError('AUTHENTICATION_ERROR', error);
            throw error;
        }
    }

    // Complex user update method with multiple concerns
    async updateUser(userId, updateData, currentUserId) {
        try {
            const user = await User.findByPk(userId);
            if (!user) {
                throw new Error('User not found');
            }

            // Permission check
            if (userId !== currentUserId) {
                const currentUser = await this.getUserWithPermissions(currentUserId);
                const hasPermission = currentUser.Roles.some(role => 
                    role.Permissions.some(perm => perm.name === 'UPDATE_USERS')
                );
                if (!hasPermission) {
                    throw new Error('Insufficient permissions');
                }
            }

            // Validate update data
            const validation = this.validationService.validateUserUpdateData(updateData);
            if (!validation.isValid) {
                throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
            }

            // Handle password change
            if (updateData.password) {
                updateData.password = await bcrypt.hash(updateData.password, this.saltRounds);
                // Invalidate all sessions except current
                await UserSession.destroy({
                    where: { userId, id: { [Op.ne]: updateData.currentSessionId } }
                });
            }

            // Update user
            await User.update(updateData, { where: { id: userId } });
            const updatedUser = await User.findByPk(userId);

            // Clear cache
            await this.cacheService.delete(`user:${userId}`);
            await this.cacheService.delete(`user:email:${user.email}`);

            // Send notification if email changed
            if (updateData.email && updateData.email !== user.email) {
                await this.emailService.sendEmailChangeNotification(
                    user.email,
                    updateData.email
                );
            }

            // Log update
            await this.loggingService.logUserAction(userId, 'USER_UPDATED', {
                updatedBy: currentUserId,
                changes: Object.keys(updateData),
                timestamp: new Date()
            });

            // Create audit log
            await AuditLog.create({
                userId: currentUserId,
                action: 'USER_UPDATED',
                targetUserId: userId,
                details: JSON.stringify({ changes: Object.keys(updateData) }),
                ipAddress: updateData.ipAddress || 'unknown'
            });

            return updatedUser;
        } catch (error) {
            this.loggingService.logError('USER_UPDATE_ERROR', error);
            throw error;
        }
    }

    // Role and permission management mixed with user logic
    async assignRole(userId, roleName, assignedBy) {
        try {
            const user = await User.findByPk(userId);
            const role = await Role.findOne({ where: { name: roleName } });
            
            if (!user || !role) {
                throw new Error('User or role not found');
            }

            await user.addRole(role);
            
            // Clear cache
            await this.cacheService.delete(`user:${userId}`);
            
            // Log assignment
            await this.loggingService.logUserAction(userId, 'ROLE_ASSIGNED', {
                role: roleName,
                assignedBy,
                timestamp: new Date()
            });

            return true;
        } catch (error) {
            this.loggingService.logError('ROLE_ASSIGNMENT_ERROR', error);
            throw error;
        }
    }

    // Session management embedded in user service
    async refreshToken(refreshToken) {
        try {
            const session = await UserSession.findOne({
                where: { refreshToken, expiresAt: { [Op.gt]: new Date() } }
            });

            if (!session) {
                throw new Error('Invalid refresh token');
            }

            const user = await User.findByPk(session.userId, {
                include: [{ model: Role }]
            });

            const newAccessToken = jwt.sign(
                {
                    userId: user.id,
                    email: user.email,
                    roles: user.Roles?.map(role => role.name) || []
                },
                this.jwtSecret,
                { expiresIn: '15m' }
            );

            return { accessToken: newAccessToken };
        } catch (error) {
            this.loggingService.logError('TOKEN_REFRESH_ERROR', error);
            throw error;
        }
    }

    // Utility methods mixed with business logic
    async getUserWithPermissions(userId) {
        let user = await this.cacheService.get(`user:${userId}`);
        if (!user) {
            user = await User.findByPk(userId, {
                include: [{ 
                    model: Role, 
                    include: [Permission] 
                }]
            });
            if (user) {
                await this.cacheService.set(`user:${userId}`, user, 1800);
            }
        }
        return user;
    }

    async deactivateUser(userId, deactivatedBy, reason) {
        try {
            await User.update(
                { isActive: false, deactivatedAt: new Date(), deactivatedBy },
                { where: { id: userId } }
            );

            // Clear all sessions
            await UserSession.destroy({ where: { userId } });

            // Clear cache
            await this.cacheService.delete(`user:${userId}`);

            // Log deactivation
            await this.loggingService.logUserAction(userId, 'USER_DEACTIVATED', {
                deactivatedBy,
                reason,
                timestamp: new Date()
            });

            return true;
        } catch (error) {
            this.loggingService.logError('USER_DEACTIVATION_ERROR', error);
            throw error;
        }
    }
}

module.exports = UserService;