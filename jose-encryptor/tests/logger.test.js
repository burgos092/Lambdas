// tests/logger.test.js
const { Logger, createLogger } = require('../services/logger');

describe('Logger', () => {
  let originalConsoleLog;
  let consoleLogMock;

  beforeEach(() => {
    consoleLogMock = jest.fn();
    originalConsoleLog = console.log;
    console.log = consoleLogMock;
  });

  afterEach(() => {
    console.log = originalConsoleLog;
  });

  describe('Logger class', () => {
    it('should create logger with request context', () => {
      const requestContext = { requestId: 'test-id' };
      const logger = new Logger(requestContext);
      
      expect(logger.requestId).toBe('test-id');
      expect(logger.timestamp).toBeDefined();
    });

    it('should use default requestId if not provided', () => {
      const logger = new Logger({});
      expect(logger.requestId).toBe('unknown');
    });

    it('should log info messages with JSON structure', () => {
      const logger = new Logger({ requestId: 'test-id' });
      logger.info('Test message', { additional: 'data' });
      
      expect(consoleLogMock).toHaveBeenCalled();
      const logEntry = JSON.parse(consoleLogMock.mock.calls[0][0]);
      
      expect(logEntry.timestamp).toBeDefined();
      expect(logEntry.level).toBe('INFO');
      expect(logEntry.message).toBe('Test message');
      expect(logEntry.requestId).toBe('test-id');
      expect(logEntry.additional).toBe('data');
    });

    it('should log error messages with error details', () => {
      const logger = new Logger({ requestId: 'test-id' });
      const error = new Error('Test error');
      error.stack = 'stack trace';
      
      logger.error('Error occurred', error, { context: 'test' });
      
      expect(consoleLogMock).toHaveBeenCalled();
      const logEntry = JSON.parse(consoleLogMock.mock.calls[0][0]);
      
      expect(logEntry.level).toBe('ERROR');
      expect(logEntry.message).toBe('Error occurred');
      expect(logEntry.errorMessage).toBe('Test error');
      expect(logEntry.errorStack).toBe('stack trace');
      expect(logEntry.errorName).toBe('Error');
      expect(logEntry.context).toBe('test');
    });

    it('should log error messages without error object', () => {
      const logger = new Logger({ requestId: 'test-id' });
      logger.error('Error occurred', null, { context: 'test' });
      
      expect(consoleLogMock).toHaveBeenCalled();
      const logEntry = JSON.parse(consoleLogMock.mock.calls[0][0]);
      
      expect(logEntry.level).toBe('ERROR');
      expect(logEntry.message).toBe('Error occurred');
      expect(logEntry.context).toBe('test');
      expect(logEntry.errorMessage).toBeUndefined();
    });

    it('should log warn messages', () => {
      const logger = new Logger({ requestId: 'test-id' });
      logger.warn('Warning message', { warning: 'level' });
      
      expect(consoleLogMock).toHaveBeenCalled();
      const logEntry = JSON.parse(consoleLogMock.mock.calls[0][0]);
      
      expect(logEntry.level).toBe('WARN');
      expect(logEntry.message).toBe('Warning message');
      expect(logEntry.warning).toBe('level');
    });

    it('should use ISO 8601 timestamp format', () => {
      const logger = new Logger({ requestId: 'test-id' });
      logger.info('Test');
      
      const logEntry = JSON.parse(consoleLogMock.mock.calls[0][0]);
      const timestamp = new Date(logEntry.timestamp);
      
      expect(timestamp.toISOString()).toBe(logEntry.timestamp);
      expect(isNaN(timestamp.getTime())).toBe(false);
    });
  });

  describe('createLogger factory function', () => {
    it('should create logger instance', () => {
      const requestContext = { requestId: 'test-id' };
      const logger = createLogger(requestContext);
      
      expect(logger).toBeInstanceOf(Logger);
      expect(logger.requestId).toBe('test-id');
    });
  });
});