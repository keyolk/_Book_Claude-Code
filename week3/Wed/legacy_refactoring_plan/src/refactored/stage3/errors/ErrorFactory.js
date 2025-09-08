const AppError = require('./AppError');
const ERROR_CODES = require('./ErrorCodes');

class ErrorFactory {
    // Authentication errors
    static invalidCredentials(message = 'Invalid email or password') {
        return new AppError(message, 401, ERROR_CODES.AUTH_INVALID_CREDENTIALS);
    }

    static tokenMissing(message = 'Authentication token is required') {
        return new AppError(message, 401, ERROR_CODES.AUTH_TOKEN_MISSING);
    }

    static tokenInvalid(message = 'Invalid authentication token') {
        return new AppError(message, 401, ERROR_CODES.AUTH_TOKEN_INVALID);
    }

    static tokenExpired(message = 'Authentication token has expired') {
        return new AppError(message, 401, ERROR_CODES.AUTH_TOKEN_EXPIRED);
    }

    static unauthorized(message = 'Unauthorized access') {
        return new AppError(message, 403, ERROR_CODES.AUTH_UNAUTHORIZED);
    }

    // Validation errors
    static validationFailed(message, errors = []) {
        const error = new AppError(message, 400, ERROR_CODES.VAL_VALIDATION_FAILED);
        error.validationErrors = errors;
        return error;
    }

    static requiredField(fieldName) {
        return new AppError(`${fieldName} is required`, 400, ERROR_CODES.VAL_REQUIRED_FIELD);
    }

    static invalidEmail(message = 'Invalid email format') {
        return new AppError(message, 400, ERROR_CODES.VAL_INVALID_EMAIL);
    }

    static invalidPassword(message = 'Password does not meet requirements') {
        return new AppError(message, 400, ERROR_CODES.VAL_INVALID_PASSWORD);
    }

    static invalidName(message = 'Invalid name format') {
        return new AppError(message, 400, ERROR_CODES.VAL_INVALID_NAME);
    }

    // User errors
    static userNotFound(message = 'User not found') {
        return new AppError(message, 404, ERROR_CODES.USER_NOT_FOUND);
    }

    static emailExists(message = 'Email address is already registered') {
        return new AppError(message, 409, ERROR_CODES.USER_EMAIL_EXISTS);
    }

    static userCreationFailed(message = 'Failed to create user') {
        return new AppError(message, 500, ERROR_CODES.USER_CREATION_FAILED);
    }

    static userUpdateFailed(message = 'Failed to update user') {
        return new AppError(message, 500, ERROR_CODES.USER_UPDATE_FAILED);
    }

    // Database errors
    static databaseError(message = 'Database operation failed', originalError = null) {
        const error = new AppError(message, 500, ERROR_CODES.DB_QUERY_FAILED);
        if (originalError) {
            error.originalError = originalError.message;
        }
        return error;
    }

    static connectionFailed(message = 'Database connection failed') {
        return new AppError(message, 503, ERROR_CODES.DB_CONNECTION_FAILED);
    }

    // External service errors
    static emailServiceFailed(message = 'Email service temporarily unavailable') {
        return new AppError(message, 503, ERROR_CODES.EXT_EMAIL_SERVICE_FAILED);
    }

    static hashServiceFailed(message = 'Password hashing service failed') {
        return new AppError(message, 500, ERROR_CODES.EXT_HASH_SERVICE_FAILED);
    }

    // System errors
    static internalError(message = 'Internal server error', originalError = null) {
        const error = new AppError(message, 500, ERROR_CODES.SYS_INTERNAL_ERROR);
        if (originalError) {
            error.originalError = originalError.message;
        }
        return error;
    }

    static serviceUnavailable(message = 'Service temporarily unavailable') {
        return new AppError(message, 503, ERROR_CODES.SYS_SERVICE_UNAVAILABLE);
    }

    // Generic error handler for unknown errors
    static fromError(originalError, message = 'An unexpected error occurred') {
        if (originalError instanceof AppError) {
            return originalError;
        }

        // Map common Node.js errors
        if (originalError.code === 'ECONNREFUSED') {
            return this.connectionFailed('Service connection refused');
        }

        if (originalError.code === 'ETIMEDOUT') {
            return this.serviceUnavailable('Service request timed out');
        }

        if (originalError.name === 'ValidationError') {
            return this.validationFailed(originalError.message);
        }

        // Default to internal error
        return this.internalError(message, originalError);
    }
}

module.exports = ErrorFactory;