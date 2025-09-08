/**
 * UserController - 사용자 관련 HTTP 요청을 처리하는 컨트롤러
 * 
 * 레거시 패턴들:
 * - 하나의 클래스에 모든 로직 집중 (Single Responsibility Principle 위반)
 * - 직접적인 데이터베이스 접근 (의존성 주입 부재)
 * - 불충분한 에러 핸들링
 * - 하드코딩된 의존성
 * - 메서드 내 복잡한 로직 (메서드 추출 필요)
 * - 일관성 없는 응답 형식
 * - 보안 취약점 (입력 검증 부족)
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

class UserController {
    constructor() {
        // 하드코딩된 데이터베이스 연결 - 의존성 주입 부재
        this.dbConnection = mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'password123',
            database: 'shopping_mall'
        });
        
        // 하드코딩된 이메일 설정
        this.emailTransporter = nodemailer.createTransporter({
            service: 'gmail',
            auth: {
                user: 'system@company.com',
                pass: 'hardcoded_password'
            }
        });
        
        // 하드코딩된 JWT 비밀키 - 보안 위험
        this.jwtSecret = 'super_secret_key_123';
        this.saltRounds = 10;
        
        // 사용자 권한 상수
        this.USER_ROLES = {
            ADMIN: 'admin',
            USER: 'user',
            MODERATOR: 'moderator'
        };
    }

    /**
     * 사용자 회원가입
     * 문제점: 너무 많은 책임을 가진 메서드, 에러 핸들링 부족
     */
    async registerUser(req, res) {
        try {
            const { email, password, name, phoneNumber, address, birthDate, agreeTerms } = req.body;
            
            // 기본적인 유효성 검증 - 불충분함
            if (!email || !password || !name) {
                return res.status(400).json({
                    success: false,
                    message: '필수 정보를 입력해주세요.'
                });
            }
            
            // 이메일 중복 체크 - SQL 직접 사용
            const checkEmailQuery = 'SELECT id FROM users WHERE email = ?';
            const existingUser = await new Promise((resolve, reject) => {
                this.dbConnection.query(checkEmailQuery, [email], (error, results) => {
                    if (error) {
                        console.error('이메일 중복 체크 오류:', error);
                        reject(error);
                    }
                    resolve(results[0]);
                });
            });
            
            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    message: '이미 존재하는 이메일입니다.'
                });
            }
            
            // 이메일 형식 검증 - 단순한 정규식
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                return res.status(400).json({
                    success: false,
                    message: '유효하지 않은 이메일 형식입니다.'
                });
            }
            
            // 비밀번호 강도 검증 - 단순함
            if (password.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: '비밀번호는 최소 6자 이상이어야 합니다.'
                });
            }
            
            // 전화번호 형식 검증
            if (phoneNumber) {
                const phoneRegex = /^[0-9-+\s()]+$/;
                if (!phoneRegex.test(phoneNumber)) {
                    return res.status(400).json({
                        success: false,
                        message: '유효하지 않은 전화번호 형식입니다.'
                    });
                }
            }
            
            // 생년월일 검증
            if (birthDate) {
                const birth = new Date(birthDate);
                const now = new Date();
                const age = now.getFullYear() - birth.getFullYear();
                
                if (age < 14) {
                    return res.status(400).json({
                        success: false,
                        message: '14세 이상만 가입할 수 있습니다.'
                    });
                }
            }
            
            // 약관 동의 확인
            if (!agreeTerms) {
                return res.status(400).json({
                    success: false,
                    message: '이용약관에 동의해주세요.'
                });
            }
            
            // 비밀번호 해싱 - bcrypt 사용
            const hashedPassword = await bcrypt.hash(password, this.saltRounds);
            
            // 사용자 생성 - 복잡한 SQL 쿼리
            const insertUserQuery = `
                INSERT INTO users (email, password, name, phone_number, address, birth_date, role, 
                                 email_verified, agree_terms, agree_privacy, agree_marketing, 
                                 created_at, updated_at) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
            `;
            
            const userResult = await new Promise((resolve, reject) => {
                this.dbConnection.query(insertUserQuery, [
                    email,
                    hashedPassword,
                    name,
                    phoneNumber || null,
                    address || null,
                    birthDate || null,
                    this.USER_ROLES.USER,
                    false,
                    agreeTerms,
                    true, // 개인정보 처리방침 동의 (기본값)
                    req.body.agreeMarketing || false
                ], (error, results) => {
                    if (error) {
                        console.error('사용자 생성 오류:', error);
                        reject(error);
                    }
                    resolve(results);
                });
            });
            
            const userId = userResult.insertId;
            
            // 이메일 인증 토큰 생성
            const verificationToken = crypto.randomBytes(32).toString('hex');
            const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24시간
            
            // 인증 토큰 저장
            const insertTokenQuery = `
                INSERT INTO email_verification_tokens (user_id, token, expires_at, created_at) 
                VALUES (?, ?, ?, NOW())
            `;
            
            await new Promise((resolve, reject) => {
                this.dbConnection.query(insertTokenQuery, [userId, verificationToken, tokenExpiry], (error) => {
                    if (error) {
                        console.error('인증 토큰 저장 오류:', error);
                        reject(error);
                    }
                    resolve();
                });
            });
            
            // 환영 이메일 발송 - 에러 처리 부족
            try {
                await this.emailTransporter.sendMail({
                    from: 'system@company.com',
                    to: email,
                    subject: '회원가입을 환영합니다!',
                    html: `
                        <h2>환영합니다, ${name}님!</h2>
                        <p>회원가입이 완료되었습니다.</p>
                        <p>아래 링크를 클릭하여 이메일 인증을 완료해주세요:</p>
                        <a href="http://localhost:3000/verify-email?token=${verificationToken}">이메일 인증하기</a>
                        <p>이 링크는 24시간 동안 유효합니다.</p>
                    `
                });
            } catch (emailError) {
                console.error('환영 이메일 발송 실패:', emailError);
                // 이메일 실패해도 회원가입은 성공으로 처리 - 일관성 부족
            }
            
            // 기본 사용자 설정 생성
            const insertUserSettingsQuery = `
                INSERT INTO user_settings (user_id, notification_email, notification_sms, 
                                         newsletter_subscription, created_at) 
                VALUES (?, ?, ?, ?, NOW())
            `;
            
            await new Promise((resolve, reject) => {
                this.dbConnection.query(insertUserSettingsQuery, [
                    userId,
                    true, // 기본적으로 이메일 알림 활성화
                    false, // SMS 알림 비활성화
                    req.body.agreeMarketing || false
                ], (error) => {
                    if (error) {
                        console.error('사용자 설정 생성 오류:', error);
                        reject(error);
                    }
                    resolve();
                });
            });
            
            // 성공 응답 - 민감한 정보 노출 위험
            res.status(201).json({
                success: true,
                message: '회원가입이 완료되었습니다. 이메일을 확인해주세요.',
                data: {
                    userId: userId,
                    email: email,
                    name: name,
                    role: this.USER_ROLES.USER,
                    emailVerified: false
                }
            });
            
        } catch (error) {
            console.error('회원가입 처리 중 오류:', error);
            
            // 구체적이지 않은 에러 응답
            res.status(500).json({
                success: false,
                message: '서버 내부 오류가 발생했습니다.',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    /**
     * 사용자 로그인
     * 문제점: 복잡한 로직, 보안 이슈, 에러 처리 부족
     */
    async loginUser(req, res) {
        try {
            const { email, password, rememberMe } = req.body;
            
            // 기본 유효성 검증
            if (!email || !password) {
                return res.status(400).json({
                    success: false,
                    message: '이메일과 비밀번호를 입력해주세요.'
                });
            }
            
            // 사용자 조회 - 민감한 정보까지 모두 조회
            const getUserQuery = `
                SELECT u.*, us.notification_email, us.notification_sms, us.newsletter_subscription,
                       COUNT(CASE WHEN fl.created_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR) THEN 1 END) as recent_failed_attempts
                FROM users u
                LEFT JOIN user_settings us ON u.id = us.user_id
                LEFT JOIN failed_login_attempts fl ON u.id = fl.user_id
                WHERE u.email = ?
                GROUP BY u.id
            `;
            
            const userResult = await new Promise((resolve, reject) => {
                this.dbConnection.query(getUserQuery, [email], (error, results) => {
                    if (error) {
                        console.error('사용자 조회 오류:', error);
                        reject(error);
                    }
                    resolve(results[0]);
                });
            });
            
            if (!userResult) {
                // 계정이 없어도 동일한 응답 시간 유지 (타이밍 공격 방지 시도)
                await bcrypt.hash('dummy_password', this.saltRounds);
                
                return res.status(401).json({
                    success: false,
                    message: '이메일 또는 비밀번호가 잘못되었습니다.'
                });
            }
            
            // 계정 잠금 확인 - 단순한 로직
            if (userResult.recent_failed_attempts >= 5) {
                return res.status(423).json({
                    success: false,
                    message: '계정이 일시적으로 잠겼습니다. 1시간 후 다시 시도해주세요.'
                });
            }
            
            // 비밀번호 검증
            const isPasswordValid = await bcrypt.compare(password, userResult.password);
            
            if (!isPasswordValid) {
                // 로그인 실패 기록
                const logFailedAttemptQuery = `
                    INSERT INTO failed_login_attempts (user_id, ip_address, user_agent, created_at) 
                    VALUES (?, ?, ?, NOW())
                `;
                
                await new Promise((resolve, reject) => {
                    this.dbConnection.query(logFailedAttemptQuery, [
                        userResult.id,
                        req.ip || req.connection.remoteAddress,
                        req.get('User-Agent')
                    ], (error) => {
                        if (error) {
                            console.error('실패 시도 로깅 오류:', error);
                        }
                        resolve();
                    });
                });
                
                return res.status(401).json({
                    success: false,
                    message: '이메일 또는 비밀번호가 잘못되었습니다.'
                });
            }
            
            // 계정 상태 확인
            if (userResult.status === 'suspended') {
                return res.status(403).json({
                    success: false,
                    message: '정지된 계정입니다. 고객센터로 문의해주세요.'
                });
            }
            
            if (userResult.status === 'deleted') {
                return res.status(410).json({
                    success: false,
                    message: '삭제된 계정입니다.'
                });
            }
            
            // JWT 토큰 생성 - 너무 많은 정보 포함
            const tokenPayload = {
                userId: userResult.id,
                email: userResult.email,
                name: userResult.name,
                role: userResult.role,
                emailVerified: userResult.email_verified,
                lastLoginAt: new Date(),
                permissions: this.getUserPermissions(userResult.role) // 동기 메서드 호출
            };
            
            const tokenOptions = {
                expiresIn: rememberMe ? '30d' : '24h',
                issuer: 'shopping-mall-api',
                audience: 'shopping-mall-client'
            };
            
            const accessToken = jwt.sign(tokenPayload, this.jwtSecret, tokenOptions);
            
            // 리프레시 토큰 생성 (rememberMe일 때만)
            let refreshToken = null;
            if (rememberMe) {
                const refreshTokenPayload = {
                    userId: userResult.id,
                    type: 'refresh'
                };
                
                refreshToken = jwt.sign(refreshTokenPayload, this.jwtSecret, { expiresIn: '90d' });
                
                // 리프레시 토큰 DB 저장
                const saveRefreshTokenQuery = `
                    INSERT INTO refresh_tokens (user_id, token, expires_at, created_at) 
                    VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 90 DAY), NOW())
                    ON DUPLICATE KEY UPDATE token = VALUES(token), expires_at = VALUES(expires_at), updated_at = NOW()
                `;
                
                await new Promise((resolve, reject) => {
                    this.dbConnection.query(saveRefreshTokenQuery, [userResult.id, refreshToken], (error) => {
                        if (error) {
                            console.error('리프레시 토큰 저장 오류:', error);
                        }
                        resolve();
                    });
                });
            }
            
            // 로그인 성공 기록
            const updateLoginQuery = `
                UPDATE users 
                SET last_login_at = NOW(), login_count = IFNULL(login_count, 0) + 1 
                WHERE id = ?
            `;
            
            await new Promise((resolve, reject) => {
                this.dbConnection.query(updateLoginQuery, [userResult.id], (error) => {
                    if (error) {
                        console.error('로그인 기록 업데이트 오류:', error);
                    }
                    resolve();
                });
            });
            
            // 로그인 히스토리 기록
            const insertLoginHistoryQuery = `
                INSERT INTO login_history (user_id, ip_address, user_agent, login_at) 
                VALUES (?, ?, ?, NOW())
            `;
            
            await new Promise((resolve, reject) => {
                this.dbConnection.query(insertLoginHistoryQuery, [
                    userResult.id,
                    req.ip || req.connection.remoteAddress,
                    req.get('User-Agent')
                ], (error) => {
                    if (error) {
                        console.error('로그인 히스토리 기록 오류:', error);
                    }
                    resolve();
                });
            });
            
            // 실패한 로그인 시도 기록 삭제 (성공했으므로)
            const clearFailedAttemptsQuery = 'DELETE FROM failed_login_attempts WHERE user_id = ?';
            await new Promise((resolve, reject) => {
                this.dbConnection.query(clearFailedAttemptsQuery, [userResult.id], (error) => {
                    if (error) {
                        console.error('실패 시도 기록 삭제 오류:', error);
                    }
                    resolve();
                });
            });
            
            // 쿠키 설정 - 설정이 하드코딩됨
            res.cookie('accessToken', accessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000
            });
            
            if (refreshToken) {
                res.cookie('refreshToken', refreshToken, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'strict',
                    maxAge: 90 * 24 * 60 * 60 * 1000
                });
            }
            
            // 성공 응답 - 너무 많은 정보 노출
            res.status(200).json({
                success: true,
                message: '로그인이 완료되었습니다.',
                data: {
                    user: {
                        id: userResult.id,
                        email: userResult.email,
                        name: userResult.name,
                        role: userResult.role,
                        emailVerified: userResult.email_verified,
                        profileImage: userResult.profile_image,
                        lastLoginAt: userResult.last_login_at,
                        createdAt: userResult.created_at,
                        settings: {
                            notificationEmail: userResult.notification_email,
                            notificationSms: userResult.notification_sms,
                            newsletterSubscription: userResult.newsletter_subscription
                        }
                    },
                    tokens: {
                        accessToken: accessToken,
                        refreshToken: refreshToken,
                        expiresIn: rememberMe ? '30 days' : '24 hours'
                    }
                }
            });
            
        } catch (error) {
            console.error('로그인 처리 중 오류:', error);
            
            res.status(500).json({
                success: false,
                message: '서버 내부 오류가 발생했습니다.',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    /**
     * 사용자 프로필 조회
     * 문제점: 불필요한 정보까지 모두 반환, 권한 확인 부족
     */
    async getUserProfile(req, res) {
        try {
            const userId = req.user ? req.user.userId : req.params.userId;
            
            // 권한 확인이 미흡함
            if (!req.user && req.params.userId) {
                return res.status(401).json({
                    success: false,
                    message: '로그인이 필요합니다.'
                });
            }
            
            if (req.user && req.params.userId && req.user.userId !== parseInt(req.params.userId) && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: '접근 권한이 없습니다.'
                });
            }
            
            // 복잡한 JOIN 쿼리
            const getUserProfileQuery = `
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
            
            const userProfile = await new Promise((resolve, reject) => {
                this.dbConnection.query(getUserProfileQuery, [userId], (error, results) => {
                    if (error) {
                        console.error('사용자 프로필 조회 오류:', error);
                        reject(error);
                    }
                    resolve(results[0]);
                });
            });
            
            if (!userProfile) {
                return res.status(404).json({
                    success: false,
                    message: '사용자를 찾을 수 없습니다.'
                });
            }
            
            // 최근 주문 내역 조회 - 별도 쿼리로 N+1 문제
            const getRecentOrdersQuery = `
                SELECT id, status, total, created_at 
                FROM orders 
                WHERE user_id = ? 
                ORDER BY created_at DESC 
                LIMIT 5
            `;
            
            const recentOrders = await new Promise((resolve, reject) => {
                this.dbConnection.query(getRecentOrdersQuery, [userId], (error, results) => {
                    if (error) {
                        console.error('최근 주문 조회 오류:', error);
                        reject(error);
                    }
                    resolve(results);
                });
            });
            
            // 위시리스트 개수 조회 - 또 다른 쿼리
            const getWishlistCountQuery = 'SELECT COUNT(*) as count FROM wishlists WHERE user_id = ?';
            const wishlistCount = await new Promise((resolve, reject) => {
                this.dbConnection.query(getWishlistCountQuery, [userId], (error, results) => {
                    if (error) {
                        console.error('위시리스트 개수 조회 오류:', error);
                        reject(error);
                    }
                    resolve(results[0].count);
                });
            });
            
            // 응답 데이터 가공 - 복잡한 로직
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
                    averageRatingGiven: userProfile.average_rating_given ? parseFloat(userProfile.average_rating_given).toFixed(1) : null,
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
            
            // 민감한 정보는 본인 또는 관리자만 볼 수 있도록
            if (req.user && (req.user.userId === userId || req.user.role === 'admin')) {
                responseData.sensitiveInfo = {
                    status: userProfile.status,
                    loginCount: userProfile.login_count
                };
            }
            
            res.status(200).json({
                success: true,
                data: responseData
            });
            
        } catch (error) {
            console.error('프로필 조회 중 오류:', error);
            
            res.status(500).json({
                success: false,
                message: '서버 내부 오류가 발생했습니다.',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    /**
     * 사용자 프로필 업데이트
     * 문제점: 복잡한 검증 로직, 부분 업데이트 처리 미흡
     */
    async updateUserProfile(req, res) {
        try {
            const userId = req.user.userId;
            const { name, phoneNumber, address, bio, website, currentPassword, newPassword } = req.body;
            
            // 현재 사용자 정보 조회
            const getCurrentUserQuery = 'SELECT * FROM users WHERE id = ?';
            const currentUser = await new Promise((resolve, reject) => {
                this.dbConnection.query(getCurrentUserQuery, [userId], (error, results) => {
                    if (error) {
                        console.error('현재 사용자 조회 오류:', error);
                        reject(error);
                    }
                    resolve(results[0]);
                });
            });
            
            if (!currentUser) {
                return res.status(404).json({
                    success: false,
                    message: '사용자를 찾을 수 없습니다.'
                });
            }
            
            // 업데이트할 필드들을 동적으로 구성 - 복잡한 로직
            let updateFields = [];
            let updateValues = [];
            
            if (name && name !== currentUser.name) {
                if (name.length < 2 || name.length > 50) {
                    return res.status(400).json({
                        success: false,
                        message: '이름은 2자 이상 50자 이하여야 합니다.'
                    });
                }
                updateFields.push('name = ?');
                updateValues.push(name);
            }
            
            if (phoneNumber !== undefined) {
                if (phoneNumber && phoneNumber !== currentUser.phone_number) {
                    // 전화번호 중복 체크
                    const checkPhoneQuery = 'SELECT id FROM users WHERE phone_number = ? AND id != ?';
                    const existingPhone = await new Promise((resolve, reject) => {
                        this.dbConnection.query(checkPhoneQuery, [phoneNumber, userId], (error, results) => {
                            if (error) {
                                console.error('전화번호 중복 체크 오류:', error);
                                reject(error);
                            }
                            resolve(results[0]);
                        });
                    });
                    
                    if (existingPhone) {
                        return res.status(409).json({
                            success: false,
                            message: '이미 사용 중인 전화번호입니다.'
                        });
                    }
                    
                    // 전화번호 형식 검증
                    const phoneRegex = /^[0-9-+\s()]+$/;
                    if (!phoneRegex.test(phoneNumber)) {
                        return res.status(400).json({
                            success: false,
                            message: '유효하지 않은 전화번호 형식입니다.'
                        });
                    }
                }
                updateFields.push('phone_number = ?');
                updateValues.push(phoneNumber || null);
            }
            
            if (address !== undefined) {
                if (address && address.length > 200) {
                    return res.status(400).json({
                        success: false,
                        message: '주소는 200자 이하여야 합니다.'
                    });
                }
                updateFields.push('address = ?');
                updateValues.push(address || null);
            }
            
            if (bio !== undefined) {
                if (bio && bio.length > 500) {
                    return res.status(400).json({
                        success: false,
                        message: '소개글은 500자 이하여야 합니다.'
                    });
                }
                updateFields.push('bio = ?');
                updateValues.push(bio || null);
            }
            
            if (website !== undefined) {
                if (website) {
                    // 웹사이트 URL 형식 검증 - 단순한 검증
                    const urlRegex = /^https?:\/\/.+\..+/;
                    if (!urlRegex.test(website)) {
                        return res.status(400).json({
                            success: false,
                            message: '유효하지 않은 웹사이트 URL입니다.'
                        });
                    }
                }
                updateFields.push('website = ?');
                updateValues.push(website || null);
            }
            
            // 비밀번호 변경 처리 - 복잡한 검증
            if (newPassword) {
                if (!currentPassword) {
                    return res.status(400).json({
                        success: false,
                        message: '현재 비밀번호를 입력해주세요.'
                    });
                }
                
                // 현재 비밀번호 확인
                const isCurrentPasswordValid = await bcrypt.compare(currentPassword, currentUser.password);
                if (!isCurrentPasswordValid) {
                    return res.status(401).json({
                        success: false,
                        message: '현재 비밀번호가 일치하지 않습니다.'
                    });
                }
                
                // 새 비밀번호 강도 검증
                if (newPassword.length < 8) {
                    return res.status(400).json({
                        success: false,
                        message: '새 비밀번호는 최소 8자 이상이어야 합니다.'
                    });
                }
                
                if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
                    return res.status(400).json({
                        success: false,
                        message: '새 비밀번호는 대소문자, 숫자를 포함해야 합니다.'
                    });
                }
                
                // 이전 비밀번호와 동일한지 확인
                const isSameAsOld = await bcrypt.compare(newPassword, currentUser.password);
                if (isSameAsOld) {
                    return res.status(400).json({
                        success: false,
                        message: '새 비밀번호는 현재 비밀번호와 달라야 합니다.'
                    });
                }
                
                const hashedNewPassword = await bcrypt.hash(newPassword, this.saltRounds);
                updateFields.push('password = ?');
                updateValues.push(hashedNewPassword);
                
                // 비밀번호 변경 히스토리 기록
                const insertPasswordHistoryQuery = `
                    INSERT INTO password_history (user_id, old_password_hash, changed_at) 
                    VALUES (?, ?, NOW())
                `;
                
                await new Promise((resolve, reject) => {
                    this.dbConnection.query(insertPasswordHistoryQuery, [userId, currentUser.password], (error) => {
                        if (error) {
                            console.error('비밀번호 히스토리 기록 오류:', error);
                        }
                        resolve();
                    });
                });
            }
            
            if (updateFields.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: '업데이트할 정보가 없습니다.'
                });
            }
            
            // 업데이트 쿼리 실행
            updateFields.push('updated_at = NOW()');
            updateValues.push(userId);
            
            const updateQuery = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
            
            await new Promise((resolve, reject) => {
                this.dbConnection.query(updateQuery, updateValues, (error, results) => {
                    if (error) {
                        console.error('프로필 업데이트 오류:', error);
                        reject(error);
                    }
                    resolve(results);
                });
            });
            
            // 업데이트된 사용자 정보 조회
            const getUpdatedUserQuery = `
                SELECT id, email, name, phone_number, address, bio, website, 
                       profile_image, updated_at 
                FROM users 
                WHERE id = ?
            `;
            
            const updatedUser = await new Promise((resolve, reject) => {
                this.dbConnection.query(getUpdatedUserQuery, [userId], (error, results) => {
                    if (error) {
                        console.error('업데이트된 사용자 조회 오류:', error);
                        reject(error);
                    }
                    resolve(results[0]);
                });
            });
            
            res.status(200).json({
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
            });
            
        } catch (error) {
            console.error('프로필 업데이트 중 오류:', error);
            
            res.status(500).json({
                success: false,
                message: '서버 내부 오류가 발생했습니다.',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    /**
     * 사용자 권한 조회 (동기 메서드)
     * 문제점: 하드코딩된 권한 시스템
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
}

module.exports = UserController;