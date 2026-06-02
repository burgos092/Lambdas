// index.test.js

// Mock jose module before requiring any files that use it
jest.mock('jose', () => ({
  importSPKI: jest.fn(),
  CompactEncrypt: jest.fn()
}));

// Mock AWS SDK
jest.mock('@aws-sdk/client-secrets-manager', () => ({
  SecretsManagerClient: jest.fn(),
  GetSecretValueCommand: jest.fn()
}));

const { handler } = require('./index');

// Mock dependencies
jest.mock('./utils/request-parser');
jest.mock('./services/logger');
jest.mock('./services/health-check-service');
jest.mock('./services/encryption-handler');
jest.mock('./services/response-builder');

const { parseRequest } = require('./utils/request-parser');
const { createLogger } = require('./services/logger');
const { handleHealthCheck } = require('./services/health-check-service');
const { handleEncryption } = require('./services/encryption-handler');
const { buildCorsResponse, buildErrorResponse } = require('./services/response-builder');

describe('Lambda Handler', () => {
  let mockLogger;
  let mockRequestContext;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Setup mock logger
    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn()
    };
    
    // Setup mock request context
    mockRequestContext = {
      method: 'GET',
      path: '/health',
      headers: {},
      body: null,
      requestId: 'test-request-id'
    };
    
    // Setup mock functions
    parseRequest.mockReturnValue(mockRequestContext);
    createLogger.mockReturnValue(mockLogger);
    handleHealthCheck.mockResolvedValue({ statusCode: 200, body: '{}' });
    handleEncryption.mockResolvedValue({ statusCode: 200, body: '{}' });
    buildCorsResponse.mockImplementation((data) => ({ ...data, cors: true }));
    buildErrorResponse.mockReturnValue({ statusCode: 404, body: '{}' });
  });

  describe('Health Check Endpoint', () => {
    it('should handle GET /health requests', async () => {
      // Arrange
      const event = { httpMethod: 'GET', path: '/health' };
      mockRequestContext.method = 'GET';
      mockRequestContext.path = '/health';
      
      // Act
      const result = await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
      expect(createLogger).toHaveBeenCalledWith(mockRequestContext);
      expect(mockLogger.info).toHaveBeenCalledWith('Request received', {
        method: 'GET',
        path: '/health'
      });
      expect(handleHealthCheck).toHaveBeenCalledWith(mockRequestContext, mockLogger);
      expect(result.cors).toBe(true);
    });
  });

  describe('Encryption Endpoint', () => {
    it('should handle POST /encrypt requests', async () => {
      // Arrange
      const event = { 
        httpMethod: 'POST', 
        path: '/encrypt',
        body: JSON.stringify({ test: 'data' })
      };
      mockRequestContext.method = 'POST';
      mockRequestContext.path = '/encrypt';
      mockRequestContext.body = JSON.stringify({ test: 'data' });
      
      // Act
      const result = await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
      expect(createLogger).toHaveBeenCalledWith(mockRequestContext);
      expect(mockLogger.info).toHaveBeenCalledWith('Request received', {
        method: 'POST',
        path: '/encrypt'
      });
      expect(handleEncryption).toHaveBeenCalledWith(mockRequestContext, mockLogger);
      expect(result.cors).toBe(true);
    });
  });

  describe('CORS Preflight', () => {
    it('should handle OPTIONS requests', async () => {
      // Arrange
      const event = { httpMethod: 'OPTIONS' };
      mockRequestContext.method = 'OPTIONS';
      
      // Act
      const result = await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
      expect(createLogger).toHaveBeenCalledWith(mockRequestContext);
      expect(buildCorsResponse).toHaveBeenCalledWith({}, mockRequestContext);
      expect(result.cors).toBe(true);
    });
  });

  describe('Not Found', () => {
    it('should return 404 for unknown routes', async () => {
      // Arrange
      const event = { httpMethod: 'GET', path: '/unknown' };
      mockRequestContext.method = 'GET';
      mockRequestContext.path = '/unknown';
      
      // Act
      const result = await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
      expect(createLogger).toHaveBeenCalledWith(mockRequestContext);
      expect(buildErrorResponse).toHaveBeenCalledWith(404, 'Not Found', mockRequestContext);
      expect(buildCorsResponse).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle unexpected errors gracefully', async () => {
      // Arrange
      const event = { httpMethod: 'GET', path: '/health' };
      const error = new Error('Unexpected error');
      parseRequest.mockImplementation(() => { throw error; });
      
      // Act
      const result = await handler(event);
      
      // Assert
      expect(result.statusCode).toBe(500);
      expect(result.headers['Content-Type']).toBe('application/json');
      expect(result.headers['Access-Control-Allow-Origin']).toBe('*');
      expect(JSON.parse(result.body)).toEqual({
        error: 'Internal Server Error',
        message: 'An unexpected error occurred'
      });
    });
  });

  describe('Request Parsing', () => {
    it('should parse API Gateway REST API events', async () => {
      // Arrange
      const event = {
        httpMethod: 'GET',
        path: '/health',
        headers: { 'Content-Type': 'application/json' },
        body: null,
        requestContext: { requestId: 'test-id' }
      };
      
      // Act
      await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
    });

    it('should parse API Gateway HTTP API v2.0 events', async () => {
      // Arrange
      const event = {
        requestContext: {
          http: { method: 'GET', path: '/health' },
          requestId: 'test-id'
        },
        headers: { 'Content-Type': 'application/json' },
        body: null
      };
      
      // Act
      await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
    });

    it('should parse Lambda Function URL events', async () => {
      // Arrange
      const event = {
        requestContext: {
          http: { method: 'GET' },
          requestId: 'test-id'
        },
        rawPath: '/health',
        headers: { 'Content-Type': 'application/json' },
        body: null
      };
      
      // Act
      await handler(event);
      
      // Assert
      expect(parseRequest).toHaveBeenCalledWith(event);
    });
  });
});