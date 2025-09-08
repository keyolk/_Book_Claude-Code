// Mock LoggingService for dependency analysis
class LoggingService {
    constructor() {
        this.logs = [];
    }

    logUserAction(userId, action, metadata) {
        const log = {
            level: 'INFO',
            userId,
            action,
            metadata,
            timestamp: new Date()
        };
        this.logs.push(log);
        console.log(`[USER_ACTION] ${userId}: ${action}`, metadata);
    }

    logSecurityEvent(userId, event, metadata) {
        const log = {
            level: 'WARN',
            userId,
            event,
            metadata,
            timestamp: new Date()
        };
        this.logs.push(log);
        console.log(`[SECURITY] ${userId}: ${event}`, metadata);
    }

    logError(context, error) {
        const log = {
            level: 'ERROR',
            context,
            error: error.message,
            stack: error.stack,
            timestamp: new Date()
        };
        this.logs.push(log);
        console.error(`[ERROR] ${context}:`, error.message);
    }
}

module.exports = { LoggingService };