import fs from 'fs';
import path from 'path';

const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

class Logger {
  private formatMessage(level: string, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
  }

  private writeToFile(message: string, level: string = 'info'): void {
    const filename = `${new Date().toISOString().split('T')[0]}.log`;
    const filepath = path.join(logDir, filename);
    
    fs.appendFile(filepath, message + '\n', (err) => {
      if (err) {
        console.error('Failed to write to log file:', err);
      }
    });
  }

  info(message: string): void {
    const formattedMessage = this.formatMessage('info', message);
    console.log(formattedMessage);
    this.writeToFile(formattedMessage, 'info');
  }

  error(message: string): void {
    const formattedMessage = this.formatMessage('error', message);
    console.error(formattedMessage);
    this.writeToFile(formattedMessage, 'error');
  }

  warn(message: string): void {
    const formattedMessage = this.formatMessage('warn', message);
    console.warn(formattedMessage);
    this.writeToFile(formattedMessage, 'warn');
  }

  debug(message: string): void {
    if (process.env.NODE_ENV === 'development') {
      const formattedMessage = this.formatMessage('debug', message);
      console.log(formattedMessage);
      this.writeToFile(formattedMessage, 'debug');
    }
  }
}

export const logger = new Logger();