# UserController 단계별 리팩토링 계획

## 현재 상태 분석

### 발견된 레거시 패턴들

#### 1. Single Responsibility Principle 위반
- 하나의 클래스에 인증, 권한, 데이터베이스 접근, 이메일 발송 등 모든 책임이 집중
- 각 메서드가 너무 많은 일을 수행 (회원가입 메서드가 200+ 라인)

#### 2. 하드코딩된 의존성
- 데이터베이스 연결 정보 하드코딩
- 이메일 설정 하드코딩  
- JWT 비밀키 하드코딩
- 권한 시스템 하드코딩

#### 3. 불충분한 에러 핸들링
- 일관성 없는 에러 응답 형식
- 예외 상황별 적절한 처리 부족
- 구체적이지 않은 에러 메시지

#### 4. 복잡한 메서드 구조
- 긴 메서드들 (100+ 라인)
- 중첩된 조건문과 반복문
- 여러 책임이 혼재된 로직

#### 5. 보안 취약점
- SQL Injection 가능성
- 민감한 정보 노출
- 불충분한 입력 검증

---

## 3단계 리팩토링 계획

### Stage 1: 메서드 추출 (Method Extraction)
**목표**: 큰 메서드들을 작은 단위로 분해하여 가독성과 재사용성 향상

#### 1.1 registerUser 메서드 분해

**Before**: 하나의 거대한 메서드 (200+ 라인)

**After**: 여러 개의 작은 메서드들로 분해
```javascript
// 리팩토링 후 구조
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

// 추출된 메서드들
extractUserDataFromRequest(req) { /* ... */ }
validateUserRegistrationData(userData) { /* ... */ }
async checkEmailDuplication(email) { /* ... */ }
async hashPassword(password) { /* ... */ }
async createUserInDatabase(userData, hashedPassword) { /* ... */ }
async createEmailVerificationToken(userId) { /* ... */ }
async sendWelcomeEmail(email, name, token) { /* ... */ }
async createDefaultUserSettings(userId, userData) { /* ... */ }
buildRegistrationResponse(userId, userData) { /* ... */ }
handleRegistrationError(res, error) { /* ... */ }
```

#### 1.2 loginUser 메서드 분해

**Before**: 복잡한 로그인 로직이 하나의 메서드에 집중

**After**: 로그인 프로세스를 단계별로 분리
```javascript
async loginUser(req, res) {
    try {
        const { email, password, rememberMe } = this.extractLoginData(req);
        this.validateLoginInput(email, password);
        
        const user = await this.getUserByEmail(email);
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
```

#### 1.3 공통 유틸리티 메서드 추출

```javascript
// 검증 관련 메서드들
validateEmail(email) { /* ... */ }
validatePassword(password) { /* ... */ }
validatePhoneNumber(phoneNumber) { /* ... */ }
validateAge(birthDate) { /* ... */ }

// 데이터베이스 관련 메서드들  
async executeQuery(query, params) { /* ... */ }
async getUserById(userId) { /* ... */ }
async getUserByEmail(email) { /* ... */ }

// 응답 관련 메서드들
buildSuccessResponse(message, data) { /* ... */ }
buildErrorResponse(message, error) { /* ... */ }

// 보안 관련 메서드들
async hashPassword(password) { /* ... */ }
async verifyPassword(password, hash) { /* ... */ }
generateToken(payload, options) { /* ... */ }
```

#### Stage 1 테스트 작성

```javascript
// tests/UserController.stage1.test.js
describe('UserController - Stage 1 (Method Extraction)', () => {
    describe('extractUserDataFromRequest', () => {
        test('should extract user data correctly', () => {
            const req = { body: { email: 'test@example.com', name: 'Test User' } };
            const userData = userController.extractUserDataFromRequest(req);
            expect(userData).toEqual(expect.objectContaining({
                email: 'test@example.com',
                name: 'Test User'
            }));
        });
    });
    
    describe('validateUserRegistrationData', () => {
        test('should validate required fields', () => {
            expect(() => {
                userController.validateUserRegistrationData({ email: '', password: '', name: '' });
            }).toThrow('필수 정보를 입력해주세요');
        });
        
        test('should validate email format', () => {
            expect(() => {
                userController.validateUserRegistrationData({ 
                    email: 'invalid-email', 
                    password: 'password123', 
                    name: 'Test User' 
                });
            }).toThrow('유효하지 않은 이메일 형식입니다');
        });
    });
    
    // ... 더 많은 테스트들
});
```

---

### Stage 2: 의존성 주입 (Dependency Injection)
**목표**: 하드코딩된 의존성을 제거하고 테스트 가능한 구조로 개선

#### 2.1 생성자 개선

**Before**: 하드코딩된 의존성들
```javascript
constructor() {
    this.dbConnection = mysql.createConnection({ /* 하드코딩 */ });
    this.emailTransporter = nodemailer.createTransporter({ /* 하드코딩 */ });
    this.jwtSecret = 'super_secret_key_123'; // 하드코딩
}
```

**After**: 의존성 주입
```javascript
constructor(dependencies) {
    this.dbConnection = dependencies.dbConnection;
    this.emailService = dependencies.emailService;
    this.authService = dependencies.authService;
    this.validationService = dependencies.validationService;
    this.configService = dependencies.configService;
    
    // 설정값들도 주입받음
    this.jwtSecret = this.configService.get('JWT_SECRET');
    this.saltRounds = this.configService.get('BCRYPT_SALT_ROUNDS', 10);
}
```

#### 2.2 서비스 레이어 분리

**데이터베이스 서비스 추출**
```javascript
// services/DatabaseService.js
class DatabaseService {
    constructor(connection) {
        this.connection = connection;
    }
    
    async executeQuery(query, params = []) {
        return new Promise((resolve, reject) => {
            this.connection.query(query, params, (error, results) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(results);
                }
            });
        });
    }
    
    async getUserByEmail(email) {
        const query = 'SELECT * FROM users WHERE email = ?';
        const results = await this.executeQuery(query, [email]);
        return results[0] || null;
    }
    
    async createUser(userData) {
        const query = `INSERT INTO users (email, password, name, phone_number, address, birth_date, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;
        const result = await this.executeQuery(query, [
            userData.email,
            userData.password,
            userData.name,
            userData.phoneNumber,
            userData.address,
            userData.birthDate,
            userData.role
        ]);
        return result.insertId;
    }
}
```

**인증 서비스 추출**
```javascript
// services/AuthService.js
class AuthService {
    constructor(configService) {
        this.jwtSecret = configService.get('JWT_SECRET');
        this.saltRounds = configService.get('BCRYPT_SALT_ROUNDS', 10);
    }
    
    async hashPassword(password) {
        return bcrypt.hash(password, this.saltRounds);
    }
    
    async verifyPassword(password, hash) {
        return bcrypt.compare(password, hash);
    }
    
    generateAccessToken(payload) {
        return jwt.sign(payload, this.jwtSecret, {
            expiresIn: '24h',
            issuer: 'shopping-mall-api',
            audience: 'shopping-mall-client'
        });
    }
    
    generateRefreshToken(payload) {
        return jwt.sign(payload, this.jwtSecret, {
            expiresIn: '90d'
        });
    }
    
    verifyToken(token) {
        return jwt.verify(token, this.jwtSecret);
    }
}
```

**이메일 서비스 추출**
```javascript
// services/EmailService.js
class EmailService {
    constructor(transporter) {
        this.transporter = transporter;
    }
    
    async sendWelcomeEmail(email, name, verificationToken) {
        const mailOptions = {
            from: process.env.EMAIL_FROM,
            to: email,
            subject: '회원가입을 환영합니다!',
            html: this.generateWelcomeEmailTemplate(name, verificationToken)
        };
        
        return this.transporter.sendMail(mailOptions);
    }
    
    generateWelcomeEmailTemplate(name, token) {
        return `
            <h2>환영합니다, ${name}님!</h2>
            <p>회원가입이 완료되었습니다.</p>
            <p>아래 링크를 클릭하여 이메일 인증을 완료해주세요:</p>
            <a href="${process.env.FRONTEND_URL}/verify-email?token=${token}">이메일 인증하기</a>
            <p>이 링크는 24시간 동안 유효합니다.</p>
        `;
    }
}
```

**검증 서비스 추출**
```javascript
// services/ValidationService.js
class ValidationService {
    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new ValidationError('유효하지 않은 이메일 형식입니다.');
        }
        return true;
    }
    
    validatePassword(password) {
        if (password.length < 8) {
            throw new ValidationError('비밀번호는 최소 8자 이상이어야 합니다.');
        }
        
        if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
            throw new ValidationError('비밀번호는 대소문자, 숫자를 포함해야 합니다.');
        }
        
        return true;
    }
    
    validatePhoneNumber(phoneNumber) {
        if (!phoneNumber) return true;
        
        const phoneRegex = /^[0-9-+\s()]+$/;
        if (!phoneRegex.test(phoneNumber)) {
            throw new ValidationError('유효하지 않은 전화번호 형식입니다.');
        }
        
        return true;
    }
    
    validateAge(birthDate) {
        if (!birthDate) return true;
        
        const birth = new Date(birthDate);
        const now = new Date();
        const age = now.getFullYear() - birth.getFullYear();
        
        if (age < 14) {
            throw new ValidationError('14세 이상만 가입할 수 있습니다.');
        }
        
        return true;
    }
}
```

#### 2.3 리팩토링된 UserController

```javascript
// UserController - Stage 2
class UserController {
    constructor({
        databaseService,
        authService, 
        emailService,
        validationService,
        configService
    }) {
        this.databaseService = databaseService;
        this.authService = authService;
        this.emailService = emailService;
        this.validationService = validationService;
        this.configService = configService;
        
        this.USER_ROLES = {
            ADMIN: 'admin',
            USER: 'user',
            MODERATOR: 'moderator'
        };
    }
    
    async registerUser(req, res) {
        try {
            const userData = this.extractUserDataFromRequest(req);
            this.validateUserRegistrationData(userData);
            
            await this.checkEmailDuplication(userData.email);
            
            userData.password = await this.authService.hashPassword(userData.password);
            const userId = await this.databaseService.createUser(userData);
            
            const verificationToken = await this.createEmailVerificationToken(userId);
            await this.emailService.sendWelcomeEmail(userData.email, userData.name, verificationToken);
            await this.createDefaultUserSettings(userId, userData);
            
            const response = this.buildRegistrationResponse(userId, userData);
            res.status(201).json(response);
            
        } catch (error) {
            this.handleRegistrationError(res, error);
        }
    }
    
    validateUserRegistrationData(userData) {
        if (!userData.email || !userData.password || !userData.name) {
            throw new ValidationError('필수 정보를 입력해주세요.');
        }
        
        this.validationService.validateEmail(userData.email);
        this.validationService.validatePassword(userData.password);
        this.validationService.validatePhoneNumber(userData.phoneNumber);
        this.validationService.validateAge(userData.birthDate);
        
        if (!userData.agreeTerms) {
            throw new ValidationError('이용약관에 동의해주세요.');
        }
    }
    
    async checkEmailDuplication(email) {
        const existingUser = await this.databaseService.getUserByEmail(email);
        if (existingUser) {
            throw new ConflictError('이미 존재하는 이메일입니다.');
        }
    }
}
```

#### Stage 2 테스트 작성

```javascript
// tests/UserController.stage2.test.js
describe('UserController - Stage 2 (Dependency Injection)', () => {
    let userController;
    let mockDatabaseService;
    let mockAuthService;
    let mockEmailService;
    let mockValidationService;
    let mockConfigService;
    
    beforeEach(() => {
        mockDatabaseService = {
            getUserByEmail: jest.fn(),
            createUser: jest.fn(),
            executeQuery: jest.fn()
        };
        
        mockAuthService = {
            hashPassword: jest.fn(),
            verifyPassword: jest.fn(),
            generateAccessToken: jest.fn(),
            generateRefreshToken: jest.fn()
        };
        
        mockEmailService = {
            sendWelcomeEmail: jest.fn()
        };
        
        mockValidationService = {
            validateEmail: jest.fn(),
            validatePassword: jest.fn(),
            validatePhoneNumber: jest.fn(),
            validateAge: jest.fn()
        };
        
        mockConfigService = {
            get: jest.fn().mockReturnValue('test-value')
        };
        
        userController = new UserController({
            databaseService: mockDatabaseService,
            authService: mockAuthService,
            emailService: mockEmailService,
            validationService: mockValidationService,
            configService: mockConfigService
        });
    });
    
    describe('registerUser', () => {
        test('should register user successfully with all dependencies', async () => {
            const req = {
                body: {
                    email: 'test@example.com',
                    password: 'Password123',
                    name: 'Test User',
                    agreeTerms: true
                }
            };
            const res = mockResponse();
            
            mockDatabaseService.getUserByEmail.mockResolvedValue(null);
            mockAuthService.hashPassword.mockResolvedValue('hashed_password');
            mockDatabaseService.createUser.mockResolvedValue(123);
            mockEmailService.sendWelcomeEmail.mockResolvedValue(true);
            
            await userController.registerUser(req, res);
            
            expect(mockValidationService.validateEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockValidationService.validatePassword).toHaveBeenCalledWith('Password123');
            expect(mockAuthService.hashPassword).toHaveBeenCalledWith('Password123');
            expect(mockDatabaseService.createUser).toHaveBeenCalled();
            expect(mockEmailService.sendWelcomeEmail).toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(201);
        });
    });
});
```

---

### Stage 3: 에러 핸들링 개선 (Error Handling Enhancement)
**목표**: 일관성 있는 에러 처리와 적절한 HTTP 상태 코드 반환

#### 3.1 커스텀 에러 클래스 정의

```javascript
// errors/CustomErrors.js
class BaseError extends Error {
    constructor(message, statusCode, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.timestamp = new Date().toISOString();
        
        Error.captureStackTrace(this, this.constructor);
    }
}

class ValidationError extends BaseError {
    constructor(message) {
        super(message, 400);
        this.name = 'ValidationError';
    }
}

class AuthenticationError extends BaseError {
    constructor(message = '인증이 필요합니다.') {
        super(message, 401);
        this.name = 'AuthenticationError';
    }
}

class AuthorizationError extends BaseError {
    constructor(message = '접근 권한이 없습니다.') {
        super(message, 403);
        this.name = 'AuthorizationError';
    }
}

class NotFoundError extends BaseError {
    constructor(message = '요청한 리소스를 찾을 수 없습니다.') {
        super(message, 404);
        this.name = 'NotFoundError';
    }
}

class ConflictError extends BaseError {
    constructor(message) {
        super(message, 409);
        this.name = 'ConflictError';
    }
}

class RateLimitError extends BaseError {
    constructor(message = '요청 한도를 초과했습니다.') {
        super(message, 429);
        this.name = 'RateLimitError';
    }
}

class InternalServerError extends BaseError {
    constructor(message = '서버 내부 오류가 발생했습니다.') {
        super(message, 500);
        this.name = 'InternalServerError';
    }
}

module.exports = {
    BaseError,
    ValidationError,
    AuthenticationError,
    AuthorizationError,
    NotFoundError,
    ConflictError,
    RateLimitError,
    InternalServerError
};
```

#### 3.2 에러 핸들링 미들웨어

```javascript
// middleware/errorHandler.js
const { BaseError } = require('../errors/CustomErrors');

class ErrorHandler {
    handleError(error, req, res, next) {
        // 에러 로깅
        this.logError(error, req);
        
        // 운영 환경에서는 상세한 에러 정보 숨김
        const isProduction = process.env.NODE_ENV === 'production';
        
        if (error instanceof BaseError) {
            return this.handleKnownError(error, res, isProduction);
        }
        
        // 예상하지 못한 에러들
        return this.handleUnknownError(error, res, isProduction);
    }
    
    handleKnownError(error, res, isProduction) {
        const response = {
            success: false,
            message: error.message,
            timestamp: error.timestamp,
            ...(isProduction ? {} : { stack: error.stack })
        };
        
        return res.status(error.statusCode).json(response);
    }
    
    handleUnknownError(error, res, isProduction) {
        const response = {
            success: false,
            message: isProduction 
                ? '서버 내부 오류가 발생했습니다.' 
                : error.message,
            timestamp: new Date().toISOString(),
            ...(isProduction ? {} : { 
                stack: error.stack,
                type: error.constructor.name 
            })
        };
        
        return res.status(500).json(response);
    }
    
    logError(error, req) {
        const errorInfo = {
            timestamp: new Date().toISOString(),
            message: error.message,
            stack: error.stack,
            url: req.originalUrl,
            method: req.method,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            userId: req.user?.userId || 'anonymous'
        };
        
        console.error('Error occurred:', JSON.stringify(errorInfo, null, 2));
        
        // 프로덕션에서는 실제 로깅 서비스로 전송
        if (process.env.NODE_ENV === 'production') {
            this.sendToLoggingService(errorInfo);
        }
    }
    
    sendToLoggingService(errorInfo) {
        // 실제 로깅 서비스 (예: Winston, Sentry 등)로 전송
        // 구현 생략
    }
}

module.exports = new ErrorHandler();
```

#### 3.3 응답 포맷터 서비스

```javascript
// services/ResponseService.js
class ResponseService {
    success(res, data = null, message = '요청이 성공적으로 처리되었습니다.', statusCode = 200) {
        const response = {
            success: true,
            message,
            timestamp: new Date().toISOString(),
            ...(data && { data })
        };
        
        return res.status(statusCode).json(response);
    }
    
    created(res, data = null, message = '리소스가 성공적으로 생성되었습니다.') {
        return this.success(res, data, message, 201);
    }
    
    validationError(res, errors) {
        const response = {
            success: false,
            message: '입력 데이터 검증에 실패했습니다.',
            errors: Array.isArray(errors) ? errors : [errors],
            timestamp: new Date().toISOString()
        };
        
        return res.status(400).json(response);
    }
    
    notFound(res, message = '요청한 리소스를 찾을 수 없습니다.') {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };
        
        return res.status(404).json(response);
    }
    
    conflict(res, message) {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };
        
        return res.status(409).json(response);
    }
    
    unauthorized(res, message = '인증이 필요합니다.') {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };
        
        return res.status(401).json(response);
    }
    
    forbidden(res, message = '접근 권한이 없습니다.') {
        const response = {
            success: false,
            message,
            timestamp: new Date().toISOString()
        };
        
        return res.status(403).json(response);
    }
}

module.exports = ResponseService;
```

#### 3.4 최종 리팩토링된 UserController

```javascript
// UserController - Stage 3 (Final)
const { 
    ValidationError, 
    AuthenticationError, 
    ConflictError, 
    NotFoundError 
} = require('../errors/CustomErrors');

class UserController {
    constructor({
        databaseService,
        authService,
        emailService,
        validationService,
        responseService,
        configService
    }) {
        this.databaseService = databaseService;
        this.authService = authService;
        this.emailService = emailService;
        this.validationService = validationService;
        this.responseService = responseService;
        this.configService = configService;
        
        this.USER_ROLES = {
            ADMIN: 'admin',
            USER: 'user',
            MODERATOR: 'moderator'
        };
    }
    
    async registerUser(req, res, next) {
        try {
            const userData = this.extractUserDataFromRequest(req);
            this.validateUserRegistrationData(userData);
            
            await this.checkEmailDuplication(userData.email);
            
            userData.password = await this.authService.hashPassword(userData.password);
            const userId = await this.databaseService.createUser(userData);
            
            const verificationToken = await this.createEmailVerificationToken(userId);
            
            // 이메일 발송은 실패해도 회원가입은 성공으로 처리
            try {
                await this.emailService.sendWelcomeEmail(
                    userData.email, 
                    userData.name, 
                    verificationToken
                );
            } catch (emailError) {
                console.warn('Welcome email sending failed:', emailError.message);
                // 이메일 실패는 무시하고 계속 진행
            }
            
            await this.createDefaultUserSettings(userId, userData);
            
            const responseData = this.buildRegistrationResponse(userId, userData);
            return this.responseService.created(
                res, 
                responseData, 
                '회원가입이 완료되었습니다. 이메일을 확인해주세요.'
            );
            
        } catch (error) {
            next(error);
        }
    }
    
    async loginUser(req, res, next) {
        try {
            const { email, password, rememberMe } = this.extractLoginData(req);
            this.validateLoginInput(email, password);
            
            const user = await this.databaseService.getUserByEmail(email);
            if (!user) {
                // 타이밍 공격 방지를 위해 동일한 시간 소요
                await this.authService.hashPassword('dummy_password');
                throw new AuthenticationError('이메일 또는 비밀번호가 잘못되었습니다.');
            }
            
            this.checkAccountLockStatus(user);
            this.validateAccountStatus(user);
            
            const isValidPassword = await this.authService.verifyPassword(password, user.password);
            if (!isValidPassword) {
                await this.recordFailedLoginAttempt(user.id, req);
                throw new AuthenticationError('이메일 또는 비밀번호가 잘못되었습니다.');
            }
            
            const tokens = await this.generateTokens(user, rememberMe);
            await this.updateLoginInfo(user.id, req);
            await this.clearFailedLoginAttempts(user.id);
            
            this.setTokenCookies(res, tokens, rememberMe);
            const responseData = this.buildLoginResponse(user, tokens);
            
            return this.responseService.success(
                res, 
                responseData, 
                '로그인이 완료되었습니다.'
            );
            
        } catch (error) {
            next(error);
        }
    }
    
    validateUserRegistrationData(userData) {
        const errors = [];
        
        try {
            if (!userData.email || !userData.password || !userData.name) {
                errors.push('필수 정보를 입력해주세요.');
            }
            
            if (userData.email) {
                this.validationService.validateEmail(userData.email);
            }
            
            if (userData.password) {
                this.validationService.validatePassword(userData.password);
            }
            
            if (userData.phoneNumber) {
                this.validationService.validatePhoneNumber(userData.phoneNumber);
            }
            
            if (userData.birthDate) {
                this.validationService.validateAge(userData.birthDate);
            }
            
            if (!userData.agreeTerms) {
                errors.push('이용약관에 동의해주세요.');
            }
            
        } catch (validationError) {
            errors.push(validationError.message);
        }
        
        if (errors.length > 0) {
            throw new ValidationError(errors.join(' '));
        }
    }
    
    async checkEmailDuplication(email) {
        const existingUser = await this.databaseService.getUserByEmail(email);
        if (existingUser) {
            throw new ConflictError('이미 존재하는 이메일입니다.');
        }
    }
    
    checkAccountLockStatus(user) {
        if (user.recent_failed_attempts >= 5) {
            throw new RateLimitError('계정이 일시적으로 잠겼습니다. 1시간 후 다시 시도해주세요.');
        }
    }
    
    validateAccountStatus(user) {
        if (user.status === 'suspended') {
            throw new AuthorizationError('정지된 계정입니다. 고객센터로 문의해주세요.');
        }
        
        if (user.status === 'deleted') {
            throw new NotFoundError('삭제된 계정입니다.');
        }
    }
    
    validateLoginInput(email, password) {
        if (!email || !password) {
            throw new ValidationError('이메일과 비밀번호를 입력해주세요.');
        }
    }
    
    // ... 기타 메서드들
}

module.exports = UserController;
```

#### Stage 3 테스트 작성

```javascript
// tests/UserController.stage3.test.js
describe('UserController - Stage 3 (Error Handling)', () => {
    // ... setup code
    
    describe('error handling', () => {
        test('should throw ValidationError for missing required fields', async () => {
            const req = { body: { email: '', password: '', name: '' } };
            const res = mockResponse();
            
            await expect(userController.registerUser(req, res, jest.fn()))
                .rejects.toThrow(ValidationError);
        });
        
        test('should throw ConflictError for duplicate email', async () => {
            const req = { body: { email: 'existing@example.com', password: 'Password123', name: 'Test' } };
            const res = mockResponse();
            
            mockDatabaseService.getUserByEmail.mockResolvedValue({ id: 1 });
            
            await expect(userController.registerUser(req, res, jest.fn()))
                .rejects.toThrow(ConflictError);
        });
        
        test('should throw AuthenticationError for invalid credentials', async () => {
            const req = { body: { email: 'test@example.com', password: 'wrong' } };
            const res = mockResponse();
            
            mockDatabaseService.getUserByEmail.mockResolvedValue({ 
                id: 1, 
                password: 'hashedpass',
                recent_failed_attempts: 0,
                status: 'active'
            });
            mockAuthService.verifyPassword.mockResolvedValue(false);
            
            await expect(userController.loginUser(req, res, jest.fn()))
                .rejects.toThrow(AuthenticationError);
        });
    });
    
    describe('response formatting', () => {
        test('should return consistent success response format', async () => {
            const req = { body: { email: 'test@example.com', password: 'Password123', name: 'Test', agreeTerms: true } };
            const res = mockResponse();
            
            // Mock successful flow
            mockDatabaseService.getUserByEmail.mockResolvedValue(null);
            mockAuthService.hashPassword.mockResolvedValue('hashed');
            mockDatabaseService.createUser.mockResolvedValue(123);
            
            await userController.registerUser(req, res, jest.fn());
            
            expect(mockResponseService.created).toHaveBeenCalledWith(
                res,
                expect.any(Object),
                '회원가입이 완료되었습니다. 이메일을 확인해주세요.'
            );
        });
    });
});
```

---

## 마이그레이션 후 기대 효과

### 1. 코드 품질 개선
- **가독성**: 메서드당 평균 라인 수 50% 감소
- **재사용성**: 공통 로직 추출로 중복 코드 70% 감소
- **테스트 용이성**: 의존성 주입으로 모든 컴포넌트 개별 테스트 가능

### 2. 유지보수성 향상
- **단일 책임**: 각 클래스와 메서드가 하나의 책임만 수행
- **느슨한 결합**: 의존성 주입으로 컴포넌트 간 결합도 최소화
- **설정 관리**: 하드코딩 제거로 환경별 설정 분리

### 3. 에러 처리 일관성
- **표준화된 에러 응답**: 모든 API가 동일한 형식의 에러 반환
- **적절한 HTTP 상태 코드**: 상황별 정확한 상태 코드 사용
- **디버깅 지원**: 개발 환경에서 상세한 에러 정보 제공

### 4. 보안 강화
- **입력 검증**: 체계적인 데이터 검증 로직
- **에러 정보 노출 방지**: 운영 환경에서 민감한 정보 숨김
- **설정 보안**: 하드코딩된 비밀값들을 환경변수로 이동

## 단계별 진행 일정

### Week 1-2: Stage 1 (Method Extraction)
- 대형 메서드들을 작은 단위로 분해
- 공통 유틸리티 메서드 추출
- 단위 테스트 작성

### Week 3-4: Stage 2 (Dependency Injection)  
- 서비스 레이어 분리
- 의존성 주입 구조 구현
- 설정 관리 시스템 도입
- 통합 테스트 작성

### Week 5-6: Stage 3 (Error Handling)
- 커스텀 에러 클래스 구현
- 에러 핸들링 미들웨어 적용
- 응답 포맷 표준화
- 엣지 케이스 테스트 강화

### Week 7: 최종 검증 및 배포
- 전체 테스트 스위트 실행
- 성능 테스트
- 문서화 업데이트
- 프로덕션 배포

이 단계별 리팩토링을 통해 UserController는 유지보수하기 쉽고, 테스트 가능하며, 확장 가능한 구조로 개선됩니다.