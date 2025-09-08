const AppError = require('../errors/AppError');
const ErrorFactory = require('../errors/ErrorFactory');

class ErrorHandler {
    static handle(error, req, res, next) {
        let appError;

        // Convert known errors to AppError
        if (!(error instanceof AppError)) {
            appError = ErrorFactory.fromError(error);
        } else {
            appError = error;
        }

        // Log error for monitoring
        ErrorHandler.logError(appError, req);

        // Send error response
        const errorResponse = {
            success: false,
            message: appError.message,
            errorCode: appError.errorCode,
            timestamp: appError.timestamp
        };

        // Add validation errors if present
        if (appError.validationErrors) {
            errorResponse.errors = appError.validationErrors;
        }

        // Add stack trace in development
        if (process.env.NODE_ENV === 'development') {
            errorResponse.stack = appError.stack;
            if (appError.originalError) {
                errorResponse.originalError = appError.originalError;
            }
        }

        res.status(appError.statusCode).json(errorResponse);
    }

    static logError(error, req = null) {
        const logData = {
            timestamp: new Date().toISOString(),
            level: error.statusCode >= 500 ? 'error' : 'warn',
            message: error.message,
            errorCode: error.errorCode,
            statusCode: error.statusCode,
            stack: error.stack
        };

        if (req) {
            logData.request = {
                method: req.method,
                url: req.url,
                ip: req.ip,
                userAgent: req.get('User-Agent')
            };
        }

        if (error.originalError) {
            logData.originalError = error.originalError;
        }

        // In production, you would send this to a logging service
        console.error('Application Error:', JSON.stringify(logData, null, 2));

        // For critical errors (500+), you might want to send alerts
        if (error.statusCode >= 500 && process.env.NODE_ENV === 'production') {
            ErrorHandler.sendErrorAlert(error, req);
        }
    }

    static sendErrorAlert(error, req) {
        // Implementation for sending alerts (email, Slack, monitoring service)
        // This is a placeholder for production monitoring integration
        console.error('CRITICAL ERROR ALERT:', {
            message: error.message,
            errorCode: error.errorCode,
            timestamp: error.timestamp,
            request: req ? {
                method: req.method,
                url: req.url,
                ip: req.ip
            } : null
        });
    }

    // Express error handling middleware
    static middleware() {
        return (error, req, res, next) => {
            ErrorHandler.handle(error, req, res, next);
        };
    }

    // Async wrapper for controllers
    static asyncHandler(fn) {
        return (req, res, next) => {
            Promise.resolve(fn(req, res, next)).catch(next);
        };
    }

    // Handle unhandled promise rejections
    static handleUnhandledRejection(reason, promise) {
        const error = ErrorFactory.internalError('Unhandled promise rejection', reason);
        ErrorHandler.logError(error);
        
        // Gracefully shut down the server
        if (process.env.NODE_ENV === 'production') {
            process.exit(1);
        }
    }

    // Handle uncaught exceptions
    static handleUncaughtException(error) {
        const appError = ErrorFactory.internalError('Uncaught exception', error);
        ErrorHandler.logError(appError);
        
        // Gracefully shut down the server
        process.exit(1);
    }
}

module.exports = ErrorHandler;