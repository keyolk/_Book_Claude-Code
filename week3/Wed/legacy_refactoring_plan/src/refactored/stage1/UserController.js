/**
 * UserController - Stage 1: Method Extraction Refactoring
 * 
 * 개선사항:
 * - 대형 메서드들을 작은 단위로 분해
 * - 공통 로직을 유틸리티 메서드로 추출
 * - 단일 책임 원칙 적용
 * - 가독성 및 테스트 용이성 향상
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

class UserController {
    constructor() {
        // TODO: Stage 2에서 의존성 주입으로 개선 예정
        this.dbConnection = mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'password123',
            database: 'shopping_mall'
        });
        
        this.emailTransporter = nodemailer.createTransporter({
            service: 'gmail',
            auth: {
                user: 'system@company.com',
                pass: 'hardcoded_password'
            }
        });
        
        this.jwtSecret = 'super_secret_key_123';
        this.saltRounds = 10;
        
        this.USER_ROLES = {
            ADMIN: 'admin',
            USER: 'user',
            MODERATOR: 'moderator'
        };
    }

    /**
     * 사용자 회원가입 - Stage 1: 메서드 추출로 개선
     */
    async registerUser(req, res) {
        try {
            const userData = this.extractUserDataFromRequest(req);
            this.validateUserRegistrationData(userData);
            
            await this.checkEmailDuplication(userData.email);
            
            const hashedPassword = await this.hashPassword(userData.password);
            const userId = await this.createUserInDatabase(userData, hashedPassword);
            
            const verificationToken = await this.createEmailVerificationToken(userId);
            await this.sendWelcomeEmail(userData.email, userData.name, verificationToken);
            await this.createDefaultUserSettings(userId, userData);
            
            const response = this.buildRegistrationResponse(userId, userData);
            res.status(201).json(response);
            
        } catch (error) {
            this.handleRegistrationError(res, error);
        }
    }

    /**
     * 사용자 로그인 - Stage 1: 메서드 추출로 개선
     */
    async loginUser(req, res) {
        try {
            const { email, password, rememberMe } = this.extractLoginData(req);
            this.validateLoginInput(email, password);
            
            const user = await this.getUserByEmailWithFailedAttempts(email);
            this.checkUserExists(user, email);
            this.checkAccountLockStatus(user);
            
            const isValidPassword = await this.verifyPassword(password, user.password);
            if (!isValidPassword) {
                await this.recordFailedLoginAttempt(user.id, req);
                throw new Error('Invalid credentials');
            }
            
            this.validateAccountStatus(user);
            const tokens = await this.generateTokens(user, rememberMe);
            await this.updateLoginInfo(user.id, req);
            await this.clearFailedLoginAttempts(user.id);
            
            this.setTokenCookies(res, tokens, rememberMe);
            const response = this.buildLoginResponse(user, tokens);
            res.status(200).json(response);
            
        } catch (error) {
            this.handleLoginError(res, error);
        }
    }

    /**
     * 사용자 프로필 조회 - Stage 1: 메서드 추출로 개선
     */
    async getUserProfile(req, res) {
        try {
            const userId = this.extractUserId(req);
            this.validateProfileAccessPermission(req, userId);
            
            const userProfile = await this.fetchUserProfileData(userId);
            if (!userProfile) {
                return this.sendNotFoundResponse(res, '사용자를 찾을 수 없습니다.');
            }
            
            const recentOrders = await this.fetchRecentOrders(userId);
            const wishlistCount = await this.fetchWishlistCount(userId);
            
            const responseData = this.buildProfileResponse(userProfile, recentOrders, wishlistCount, req);
            res.status(200).json({ success: true, data: responseData });
            
        } catch (error) {
            this.handleProfileError(res, error);
        }
    }

    /**
     * 사용자 프로필 업데이트 - Stage 1: 메서드 추출로 개선
     */
    async updateUserProfile(req, res) {
        try {
            const userId = req.user.userId;
            const updateData = this.extractUpdateData(req);
            
            const currentUser = await this.getCurrentUser(userId);
            if (!currentUser) {
                return this.sendNotFoundResponse(res, '사용자를 찾을 수 없습니다.');
            }
            
            const { updateFields, updateValues } = await this.prepareUpdateData(updateData, currentUser, userId);
            
            if (updateFields.length === 0) {
                return this.sendBadRequestResponse(res, '업데이트할 정보가 없습니다.');
            }
            
            await this.executeUserUpdate(updateFields, updateValues, userId);
            const updatedUser = await this.fetchUpdatedUserData(userId);
            
            const response = this.buildUpdateResponse(updatedUser);
            res.status(200).json(response);
            
        } catch (error) {
            this.handleUpdateError(res, error);
        }
    }

    // ===== 추출된 유틸리티 메서드들 =====

    /**
     * 요청에서 사용자 데이터 추출
     */
    extractUserDataFromRequest(req) {
        const { email, password, name, phoneNumber, address, birthDate, agreeTerms, agreeMarketing } = req.body;
        
        return {
            email: email?.trim(),
            password,
            name: name?.trim(),
            phoneNumber: phoneNumber?.trim(),
            address: address?.trim(),
            birthDate,
            agreeTerms: Boolean(agreeTerms),
            agreeMarketing: Boolean(agreeMarketing)
        };
    }

    /**
     * 회원가입 데이터 유효성 검증
     */
    validateUserRegistrationData(userData) {
        if (!userData.email || !userData.password || !userData.name) {
            throw new Error('필수 정보를 입력해주세요.');
        }
        
        this.validateEmail(userData.email);
        this.validatePassword(userData.password);
        this.validatePhoneNumber(userData.phoneNumber);
        this.validateAge(userData.birthDate);
        
        if (!userData.agreeTerms) {
            throw new Error('이용약관에 동의해주세요.');
        }
    }

    /**
     * 이메일 중복 확인
     */
    async checkEmailDuplication(email) {
        const existingUser = await this.executeQuery(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );
        
        if (existingUser.length > 0) {
            throw new Error('이미 존재하는 이메일입니다.');
        }
    }

    /**
     * 비밀번호 해싱
     */
    async hashPassword(password) {
        return bcrypt.hash(password, this.saltRounds);
    }

    /**
     * 데이터베이스에 사용자 생성
     */
    async createUserInDatabase(userData, hashedPassword) {
        const insertUserQuery = `
            INSERT INTO users (email, password, name, phone_number, address, birth_date, role, 
                             email_verified, agree_terms, agree_privacy, agree_marketing, 
                             created_at, updated_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
        `;
        
        const result = await this.executeQuery(insertUserQuery, [
            userData.email,
            hashedPassword,
            userData.name,
            userData.phoneNumber || null,
            userData.address || null,
            userData.birthDate || null,
            this.USER_ROLES.USER,
            false,
            userData.agreeTerms,
            true,
            userData.agreeMarketing
        ]);
        
        return result.insertId;
    }

    /**
     * 이메일 인증 토큰 생성
     */
    async createEmailVerificationToken(userId) {
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
        
        const insertTokenQuery = `
            INSERT INTO email_verification_tokens (user_id, token, expires_at, created_at) 
            VALUES (?, ?, ?, NOW())
        `;
        
        await this.executeQuery(insertTokenQuery, [userId, verificationToken, tokenExpiry]);
        return verificationToken;
    }

    /**
     * 환영 이메일 발송
     */
    async sendWelcomeEmail(email, name, verificationToken) {
        try {
            const emailTemplate = this.generateWelcomeEmailTemplate(name, verificationToken);
            
            await this.emailTransporter.sendMail({
                from: 'system@company.com',
                to: email,
                subject: '회원가입을 환영합니다!',
                html: emailTemplate
            });
        } catch (emailError) {
            console.error('환영 이메일 발송 실패:', emailError);
            // 이메일 실패는 회원가입 성공에 영향을 주지 않음
        }
    }

    /**
     * 환영 이메일 템플릿 생성
     */
    generateWelcomeEmailTemplate(name, verificationToken) {
        return `
            <h2>환영합니다, ${name}님!</h2>
            <p>회원가입이 완료되었습니다.</p>
            <p>아래 링크를 클릭하여 이메일 인증을 완료해주세요:</p>
            <a href="http://localhost:3000/verify-email?token=${verificationToken}">이메일 인증하기</a>
            <p>이 링크는 24시간 동안 유효합니다.</p>
        `;
    }

    /**
     * 기본 사용자 설정 생성
     */
    async createDefaultUserSettings(userId, userData) {
        const insertUserSettingsQuery = `
            INSERT INTO user_settings (user_id, notification_email, notification_sms, 
                                     newsletter_subscription, created_at) 
            VALUES (?, ?, ?, ?, NOW())
        `;
        
        await this.executeQuery(insertUserSettingsQuery, [
            userId,
            true,
            false,
            userData.agreeMarketing
        ]);
    }

    /**
     * 회원가입 응답 생성
     */
    buildRegistrationResponse(userId, userData) {
        return {
            success: true,
            message: '회원가입이 완료되었습니다. 이메일을 확인해주세요.',
            data: {
                userId: userId,
                email: userData.email,
                name: userData.name,
                role: this.USER_ROLES.USER,
                emailVerified: false
            }
        };
    }

    /**
     * 로그인 데이터 추출
     */
    extractLoginData(req) {
        const { email, password, rememberMe } = req.body;
        return {
            email: email?.trim(),
            password,
            rememberMe: Boolean(rememberMe)
        };
    }

    /**
     * 로그인 입력 검증
     */
    validateLoginInput(email, password) {
        if (!email || !password) {
            throw new Error('이메일과 비밀번호를 입력해주세요.');
        }
    }

    /**
     * 실패한 로그인 시도와 함께 사용자 조회
     */
    async getUserByEmailWithFailedAttempts(email) {
        const query = `
            SELECT u.*, us.notification_email, us.notification_sms, us.newsletter_subscription,
                   COUNT(CASE WHEN fl.created_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR) THEN 1 END) as recent_failed_attempts
            FROM users u
            LEFT JOIN user_settings us ON u.id = us.user_id
            LEFT JOIN failed_login_attempts fl ON u.id = fl.user_id
            WHERE u.email = ?
            GROUP BY u.id
        `;
        
        const results = await this.executeQuery(query, [email]);
        return results[0] || null;
    }

    /**
     * 사용자 존재 확인
     */
    checkUserExists(user, email) {
        if (!user) {
            // 타이밍 공격 방지
            bcrypt.hash('dummy_password', this.saltRounds);
            throw new Error('이메일 또는 비밀번호가 잘못되었습니다.');
        }
    }

    /**
     * 계정 잠금 상태 확인
     */
    checkAccountLockStatus(user) {
        if (user.recent_failed_attempts >= 5) {
            throw new Error('계정이 일시적으로 잠겼습니다. 1시간 후 다시 시도해주세요.');
        }
    }

    /**
     * 비밀번호 검증
     */
    async verifyPassword(password, hashedPassword) {
        return bcrypt.compare(password, hashedPassword);
    }

    /**
     * 로그인 실패 시도 기록
     */
    async recordFailedLoginAttempt(userId, req) {
        const query = `
            INSERT INTO failed_login_attempts (user_id, ip_address, user_agent, created_at) 
            VALUES (?, ?, ?, NOW())
        `;
        
        await this.executeQuery(query, [
            userId,
            req.ip || req.connection.remoteAddress,
            req.get('User-Agent')
        ]);
    }

    /**
     * 계정 상태 검증
     */
    validateAccountStatus(user) {
        if (user.status === 'suspended') {
            throw new Error('정지된 계정입니다. 고객센터로 문의해주세요.');
        }
        
        if (user.status === 'deleted') {
            throw new Error('삭제된 계정입니다.');
        }
    }

    /**
     * 토큰 생성
     */
    async generateTokens(user, rememberMe) {
        const tokenPayload = {
            userId: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            emailVerified: user.email_verified,
            lastLoginAt: new Date(),
            permissions: this.getUserPermissions(user.role)
        };
        
        const tokenOptions = {
            expiresIn: rememberMe ? '30d' : '24h',
            issuer: 'shopping-mall-api',
            audience: 'shopping-mall-client'
        };
        
        const accessToken = jwt.sign(tokenPayload, this.jwtSecret, tokenOptions);
        
        let refreshToken = null;
        if (rememberMe) {
            const refreshTokenPayload = {
                userId: user.id,
                type: 'refresh'
            };
            
            refreshToken = jwt.sign(refreshTokenPayload, this.jwtSecret, { expiresIn: '90d' });
            await this.saveRefreshToken(user.id, refreshToken);
        }
        
        return { accessToken, refreshToken };
    }

    /**
     * 리프레시 토큰 저장
     */
    async saveRefreshToken(userId, refreshToken) {
        const query = `
            INSERT INTO refresh_tokens (user_id, token, expires_at, created_at) 
            VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 90 DAY), NOW())
            ON DUPLICATE KEY UPDATE token = VALUES(token), expires_at = VALUES(expires_at), updated_at = NOW()
        `;
        
        await this.executeQuery(query, [userId, refreshToken]);
    }

    /**
     * 로그인 정보 업데이트
     */
    async updateLoginInfo(userId, req) {
        const updateLoginQuery = `
            UPDATE users 
            SET last_login_at = NOW(), login_count = IFNULL(login_count, 0) + 1 
            WHERE id = ?
        `;
        
        await this.executeQuery(updateLoginQuery, [userId]);
        
        // 로그인 히스토리 기록
        const insertLoginHistoryQuery = `
            INSERT INTO login_history (user_id, ip_address, user_agent, login_at) 
            VALUES (?, ?, ?, NOW())
        `;
        
        await this.executeQuery(insertLoginHistoryQuery, [
            userId,
            req.ip || req.connection.remoteAddress,
            req.get('User-Agent')
        ]);
    }

    /**
     * 실패한 로그인 시도 기록 삭제
     */
    async clearFailedLoginAttempts(userId) {
        await this.executeQuery('DELETE FROM failed_login_attempts WHERE user_id = ?', [userId]);
    }

    /**
     * 토큰 쿠키 설정
     */
    setTokenCookies(res, tokens, rememberMe) {
        const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
        
        res.cookie('accessToken', tokens.accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge
        });
        
        if (tokens.refreshToken) {
            res.cookie('refreshToken', tokens.refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 90 * 24 * 60 * 60 * 1000
            });
        }
    }

    /**
     * 로그인 응답 생성
     */
    buildLoginResponse(user, tokens) {
        return {
            success: true,
            message: '로그인이 완료되었습니다.',
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    emailVerified: user.email_verified,
                    profileImage: user.profile_image,
                    lastLoginAt: user.last_login_at,
                    createdAt: user.created_at,
                    settings: {
                        notificationEmail: user.notification_email,
                        notificationSms: user.notification_sms,
                        newsletterSubscription: user.newsletter_subscription
                    }
                },
                tokens: {
                    accessToken: tokens.accessToken,
                    refreshToken: tokens.refreshToken,
                    expiresIn: tokens.refreshToken ? '30 days' : '24 hours'
                }
            }
        };
    }

    // ===== 검증 메서드들 =====

    /**
     * 이메일 형식 검증
     */
    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new Error('유효하지 않은 이메일 형식입니다.');
        }
    }

    /**
     * 비밀번호 강도 검증
     */
    validatePassword(password) {
        if (password.length < 6) {
            throw new Error('비밀번호는 최소 6자 이상이어야 합니다.');
        }
    }

    /**
     * 전화번호 형식 검증
     */
    validatePhoneNumber(phoneNumber) {
        if (phoneNumber) {
            const phoneRegex = /^[0-9-+\s()]+$/;
            if (!phoneRegex.test(phoneNumber)) {
                throw new Error('유효하지 않은 전화번호 형식입니다.');
            }
        }
    }

    /**
     * 연령 검증
     */
    validateAge(birthDate) {
        if (birthDate) {
            const birth = new Date(birthDate);
            const now = new Date();
            const age = now.getFullYear() - birth.getFullYear();
            
            if (age < 14) {
                throw new Error('14세 이상만 가입할 수 있습니다.');
            }
        }
    }

    // ===== 프로필 관련 메서드들 =====

    /**
     * 사용자 ID 추출
     */
    extractUserId(req) {
        return req.user ? req.user.userId : req.params.userId;
    }

    /**
     * 프로필 접근 권한 검증
     */
    validateProfileAccessPermission(req, userId) {
        if (!req.user && req.params.userId) {
            throw new Error('로그인이 필요합니다.');
        }
        
        if (req.user && req.params.userId && 
            req.user.userId !== parseInt(req.params.userId) && 
            req.user.role !== 'admin') {
            throw new Error('접근 권한이 없습니다.');
        }
    }

    /**
     * 사용자 프로필 데이터 조회
     */
    async fetchUserProfileData(userId) {
        const query = `
            SELECT 
                u.id, u.email, u.name, u.phone_number, u.address, u.birth_date,
                u.role, u.email_verified, u.profile_image, u.bio, u.website,
                u.last_login_at, u.created_at, u.updated_at,
                us.notification_email, us.notification_sms, us.newsletter_subscription,
                COUNT(DISTINCT o.id) as total_orders,
                COALESCE(SUM(o.total), 0) as total_spent,
                COUNT(DISTINCT r.id) as total_reviews,
                AVG(r.rating) as average_rating_given,
                u.login_count, u.status
            FROM users u
            LEFT JOIN user_settings us ON u.id = us.user_id
            LEFT JOIN orders o ON u.id = o.user_id AND o.status != 'cancelled'
            LEFT JOIN reviews r ON u.id = r.user_id
            WHERE u.id = ? AND u.status != 'deleted'
            GROUP BY u.id
        `;
        
        const results = await this.executeQuery(query, [userId]);
        return results[0] || null;
    }

    /**
     * 최근 주문 내역 조회
     */
    async fetchRecentOrders(userId) {
        const query = `
            SELECT id, status, total, created_at 
            FROM orders 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT 5
        `;
        
        return this.executeQuery(query, [userId]);
    }

    /**
     * 위시리스트 개수 조회
     */
    async fetchWishlistCount(userId) {
        const query = 'SELECT COUNT(*) as count FROM wishlists WHERE user_id = ?';
        const results = await this.executeQuery(query, [userId]);
        return results[0].count;
    }

    /**
     * 프로필 응답 데이터 구성
     */
    buildProfileResponse(userProfile, recentOrders, wishlistCount, req) {
        const responseData = {
            id: userProfile.id,
            email: userProfile.email,
            name: userProfile.name,
            phoneNumber: userProfile.phone_number,
            address: userProfile.address,
            birthDate: userProfile.birth_date,
            role: userProfile.role,
            emailVerified: userProfile.email_verified,
            profileImage: userProfile.profile_image || '/images/default-profile.png',
            bio: userProfile.bio,
            website: userProfile.website,
            lastLoginAt: userProfile.last_login_at,
            createdAt: userProfile.created_at,
            updatedAt: userProfile.updated_at,
            settings: {
                notificationEmail: userProfile.notification_email,
                notificationSms: userProfile.notification_sms,
                newsletterSubscription: userProfile.newsletter_subscription
            },
            statistics: {
                totalOrders: userProfile.total_orders,
                totalSpent: parseFloat(userProfile.total_spent),
                totalReviews: userProfile.total_reviews,
                averageRatingGiven: userProfile.average_rating_given ? 
                    parseFloat(userProfile.average_rating_given).toFixed(1) : null,
                loginCount: userProfile.login_count,
                wishlistCount: wishlistCount
            },
            recentOrders: recentOrders.map(order => ({
                id: order.id,
                status: order.status,
                total: parseFloat(order.total),
                createdAt: order.created_at
            }))
        };
        
        // 민감한 정보는 본인 또는 관리자만
        if (req.user && (req.user.userId === parseInt(userProfile.id) || req.user.role === 'admin')) {
            responseData.sensitiveInfo = {
                status: userProfile.status,
                loginCount: userProfile.login_count
            };
        }
        
        return responseData;
    }

    // ===== 업데이트 관련 메서드들 =====

    /**
     * 업데이트 데이터 추출
     */
    extractUpdateData(req) {
        const { name, phoneNumber, address, bio, website, currentPassword, newPassword } = req.body;
        
        return {
            name: name?.trim(),
            phoneNumber: phoneNumber?.trim(),
            address: address?.trim(),
            bio: bio?.trim(),
            website: website?.trim(),
            currentPassword,
            newPassword
        };
    }

    /**
     * 현재 사용자 정보 조회
     */
    async getCurrentUser(userId) {
        const results = await this.executeQuery('SELECT * FROM users WHERE id = ?', [userId]);
        return results[0] || null;
    }

    /**
     * 업데이트 데이터 준비
     */
    async prepareUpdateData(updateData, currentUser, userId) {
        let updateFields = [];
        let updateValues = [];
        
        // 이름 업데이트
        if (updateData.name && updateData.name !== currentUser.name) {
            this.validateName(updateData.name);
            updateFields.push('name = ?');
            updateValues.push(updateData.name);
        }
        
        // 전화번호 업데이트
        if (updateData.phoneNumber !== undefined) {
            await this.validateAndPreparePhoneNumber(updateData.phoneNumber, userId, updateFields, updateValues);
        }
        
        // 주소 업데이트
        if (updateData.address !== undefined) {
            this.validateAddress(updateData.address);
            updateFields.push('address = ?');
            updateValues.push(updateData.address || null);
        }
        
        // 소개글 업데이트
        if (updateData.bio !== undefined) {
            this.validateBio(updateData.bio);
            updateFields.push('bio = ?');
            updateValues.push(updateData.bio || null);
        }
        
        // 웹사이트 업데이트
        if (updateData.website !== undefined) {
            this.validateWebsite(updateData.website);
            updateFields.push('website = ?');
            updateValues.push(updateData.website || null);
        }
        
        // 비밀번호 업데이트
        if (updateData.newPassword) {
            const hashedPassword = await this.validateAndHashNewPassword(
                updateData.currentPassword, 
                updateData.newPassword, 
                currentUser
            );
            updateFields.push('password = ?');
            updateValues.push(hashedPassword);
            
            await this.recordPasswordChange(userId, currentUser.password);
        }
        
        return { updateFields, updateValues };
    }

    /**
     * 이름 검증
     */
    validateName(name) {
        if (name.length < 2 || name.length > 50) {
            throw new Error('이름은 2자 이상 50자 이하여야 합니다.');
        }
    }

    /**
     * 전화번호 검증 및 준비
     */
    async validateAndPreparePhoneNumber(phoneNumber, userId, updateFields, updateValues) {
        if (phoneNumber) {
            this.validatePhoneNumber(phoneNumber);
            
            // 중복 체크
            const existingPhone = await this.executeQuery(
                'SELECT id FROM users WHERE phone_number = ? AND id != ?',
                [phoneNumber, userId]
            );
            
            if (existingPhone.length > 0) {
                throw new Error('이미 사용 중인 전화번호입니다.');
            }
        }
        
        updateFields.push('phone_number = ?');
        updateValues.push(phoneNumber || null);
    }

    /**
     * 주소 검증
     */
    validateAddress(address) {
        if (address && address.length > 200) {
            throw new Error('주소는 200자 이하여야 합니다.');
        }
    }

    /**
     * 소개글 검증
     */
    validateBio(bio) {
        if (bio && bio.length > 500) {
            throw new Error('소개글은 500자 이하여야 합니다.');
        }
    }

    /**
     * 웹사이트 URL 검증
     */
    validateWebsite(website) {
        if (website) {
            const urlRegex = /^https?:\/\/.+\..+/;
            if (!urlRegex.test(website)) {
                throw new Error('유효하지 않은 웹사이트 URL입니다.');
            }
        }
    }

    /**
     * 새 비밀번호 검증 및 해싱
     */
    async validateAndHashNewPassword(currentPassword, newPassword, currentUser) {
        if (!currentPassword) {
            throw new Error('현재 비밀번호를 입력해주세요.');
        }
        
        // 현재 비밀번호 확인
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, currentUser.password);
        if (!isCurrentPasswordValid) {
            throw new Error('현재 비밀번호가 일치하지 않습니다.');
        }
        
        // 새 비밀번호 강도 검증
        if (newPassword.length < 8) {
            throw new Error('새 비밀번호는 최소 8자 이상이어야 합니다.');
        }
        
        if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
            throw new Error('새 비밀번호는 대소문자, 숫자를 포함해야 합니다.');
        }
        
        // 이전 비밀번호와 동일한지 확인
        const isSameAsOld = await bcrypt.compare(newPassword, currentUser.password);
        if (isSameAsOld) {
            throw new Error('새 비밀번호는 현재 비밀번호와 달라야 합니다.');
        }
        
        return this.hashPassword(newPassword);
    }

    /**
     * 비밀번호 변경 기록
     */
    async recordPasswordChange(userId, oldPasswordHash) {
        const query = `
            INSERT INTO password_history (user_id, old_password_hash, changed_at) 
            VALUES (?, ?, NOW())
        `;
        
        await this.executeQuery(query, [userId, oldPasswordHash]);
    }

    /**
     * 사용자 업데이트 실행
     */
    async executeUserUpdate(updateFields, updateValues, userId) {
        updateFields.push('updated_at = NOW()');
        updateValues.push(userId);
        
        const updateQuery = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
        await this.executeQuery(updateQuery, updateValues);
    }

    /**
     * 업데이트된 사용자 데이터 조회
     */
    async fetchUpdatedUserData(userId) {
        const query = `
            SELECT id, email, name, phone_number, address, bio, website, 
                   profile_image, updated_at 
            FROM users 
            WHERE id = ?
        `;
        
        const results = await this.executeQuery(query, [userId]);
        return results[0];
    }

    /**
     * 업데이트 응답 생성
     */
    buildUpdateResponse(updatedUser) {
        return {
            success: true,
            message: '프로필이 업데이트되었습니다.',
            data: {
                id: updatedUser.id,
                email: updatedUser.email,
                name: updatedUser.name,
                phoneNumber: updatedUser.phone_number,
                address: updatedUser.address,
                bio: updatedUser.bio,
                website: updatedUser.website,
                profileImage: updatedUser.profile_image,
                updatedAt: updatedUser.updated_at
            }
        };
    }

    // ===== 공통 유틸리티 메서드들 =====

    /**
     * 데이터베이스 쿼리 실행
     */
    async executeQuery(query, params = []) {
        return new Promise((resolve, reject) => {
            this.dbConnection.query(query, params, (error, results) => {
                if (error) {
                    console.error('데이터베이스 쿼리 오류:', error);
                    reject(error);
                } else {
                    resolve(results);
                }
            });
        });
    }

    /**
     * 사용자 권한 조회
     */
    getUserPermissions(role) {
        const permissions = {
            admin: [
                'users:read', 'users:write', 'users:delete',
                'products:read', 'products:write', 'products:delete',
                'orders:read', 'orders:write', 'orders:delete',
                'system:read', 'system:write'
            ],
            moderator: [
                'users:read', 'users:write',
                'products:read', 'products:write',
                'orders:read', 'orders:write'
            ],
            user: [
                'profile:read', 'profile:write',
                'orders:read'
            ]
        };
        
        return permissions[role] || permissions.user;
    }

    // ===== 에러 핸들링 메서드들 =====

    /**
     * 회원가입 에러 처리
     */
    handleRegistrationError(res, error) {
        console.error('회원가입 처리 중 오류:', error);
        
        let statusCode = 500;
        let message = '서버 내부 오류가 발생했습니다.';
        
        if (error.message.includes('필수 정보') || 
            error.message.includes('형식') ||
            error.message.includes('약관')) {
            statusCode = 400;
            message = error.message;
        } else if (error.message.includes('이미 존재하는')) {
            statusCode = 409;
            message = error.message;
        }
        
        res.status(statusCode).json({
            success: false,
            message: message,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }

    /**
     * 로그인 에러 처리
     */
    handleLoginError(res, error) {
        console.error('로그인 처리 중 오류:', error);
        
        let statusCode = 500;
        let message = '서버 내부 오류가 발생했습니다.';
        
        if (error.message.includes('입력해주세요') || 
            error.message.includes('잘못되었습니다')) {
            statusCode = 401;
            message = error.message;
        } else if (error.message.includes('잠겼습니다')) {
            statusCode = 423;
            message = error.message;
        } else if (error.message.includes('정지된') ||
                   error.message.includes('삭제된')) {
            statusCode = 403;
            message = error.message;
        }
        
        res.status(statusCode).json({
            success: false,
            message: message,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }

    /**
     * 프로필 에러 처리
     */
    handleProfileError(res, error) {
        console.error('프로필 조회 중 오류:', error);
        
        let statusCode = 500;
        let message = '서버 내부 오류가 발생했습니다.';
        
        if (error.message.includes('로그인이 필요')) {
            statusCode = 401;
            message = error.message;
        } else if (error.message.includes('접근 권한')) {
            statusCode = 403;
            message = error.message;
        }
        
        res.status(statusCode).json({
            success: false,
            message: message,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }

    /**
     * 업데이트 에러 처리
     */
    handleUpdateError(res, error) {
        console.error('프로필 업데이트 중 오류:', error);
        
        let statusCode = 500;
        let message = '서버 내부 오류가 발생했습니다.';
        
        if (error.message.includes('자 이상') ||
            error.message.includes('형식') ||
            error.message.includes('포함해야') ||
            error.message.includes('달라야')) {
            statusCode = 400;
            message = error.message;
        } else if (error.message.includes('일치하지 않습니다')) {
            statusCode = 401;
            message = error.message;
        } else if (error.message.includes('이미 사용 중인')) {
            statusCode = 409;
            message = error.message;
        }
        
        res.status(statusCode).json({
            success: false,
            message: message,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }

    /**
     * 404 응답 전송
     */
    sendNotFoundResponse(res, message) {
        return res.status(404).json({
            success: false,
            message: message
        });
    }

    /**
     * 400 응답 전송
     */
    sendBadRequestResponse(res, message) {
        return res.status(400).json({
            success: false,
            message: message
        });
    }
}

module.exports = UserController;