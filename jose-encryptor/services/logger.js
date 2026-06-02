// services/logger.js
class Logger {
  constructor(requestContext) {
    this.requestId = requestContext.requestId || 'unknown';
    this.timestamp = new Date().toISOString();
  }
  
  info(message, metadata = {}) {
    this.log('INFO', message, metadata);
  }
  
  error(message, error = null, metadata = {}) {
    const errorDetails = error ? {
      errorMessage: error.message,
      errorStack: error.stack,
      errorName: error.name
    } : {};
    
    this.log('ERROR', message, { ...metadata, ...errorDetails });
  }
  
  warn(message, metadata = {}) {
    this.log('WARN', message, metadata);
  }
  
  log(level, message, metadata = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      requestId: this.requestId,
      ...metadata
    };
    
    console.log(JSON.stringify(logEntry));
  }
}

const createLogger = (requestContext) => {
  return new Logger(requestContext);
};

module.exports = { Logger, createLogger };