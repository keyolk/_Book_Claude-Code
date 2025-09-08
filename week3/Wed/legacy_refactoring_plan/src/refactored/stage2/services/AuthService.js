const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

class AuthService {
    constructor(jwtSecret, saltRounds = 10) {
        this.jwtSecret = jwtSecret;
        this.saltRounds = saltRounds;
    }

    async hashPassword(password) {
        return await bcrypt.hash(password, this.saltRounds);
    }

    async verifyPassword(password, hash) {
        return await bcrypt.compare(password, hash);
    }

    generateToken(userId) {
        return jwt.sign({ userId }, this.jwtSecret, { expiresIn: '24h' });
    }

    verifyToken(token) {
        try {
            return jwt.verify(token, this.jwtSecret);
        } catch (error) {
            throw new Error('Invalid or expired token');
        }
    }

    extractTokenFromRequest(req) {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return null;
        }
        return authHeader.substring(7);
    }

    async authenticateRequest(req) {
        const token = this.extractTokenFromRequest(req);
        if (!token) {
            throw new Error('No token provided');
        }

        const decoded = this.verifyToken(token);
        return decoded.userId;
    }
}

module.exports = AuthService;