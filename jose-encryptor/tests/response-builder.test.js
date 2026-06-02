// tests/response-builder.test.js
const ResponseBuilder = require('../services/response-builder');

describe('ResponseBuilder', () => {
  const mockRequestContext = {
    method: 'POST',
    path: '/encrypt',
    headers: {},
    body: null,
    requestId: 'test-id'
  };

  describe('buildSuccessResponse', () => {
    it('should build success response with JSON body', () => {
      const data = { token: 'test.jwe.token' };
      const result = ResponseBuilder.buildSuccessResponse(data, mockRequestContext);

      expect(result.statusCode).toBe(200);
      expect(result.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(result.body)).toEqual(data);
    });

    it('should include only base headers', () => {
      const data = { test: 'data' };
      const result = ResponseBuilder.buildSuccessResponse(data, mockRequestContext);

      expect(result.headers).toEqual({
        'Content-Type': 'application/json'
      });
    });
  });

  describe('buildErrorResponse', () => {
    it('should build error response with status code and message', () => {
      const result = ResponseBuilder.buildErrorResponse(400, 'Bad Request', mockRequestContext);

      expect(result.statusCode).toBe(400);
      expect(result.headers['Content-Type']).toBe('application/json');
      
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Bad Request');
      expect(body.message).toBe('Bad Request');
    });

    it('should include error details in development environment', () => {
      process.env.NODE_ENV = 'development';
      const error = new Error('Test error');
      
      const result = ResponseBuilder.buildErrorResponse(500, 'Internal Error', mockRequestContext, error);
      
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Internal Server Error');
      expect(body.message).toBe('Internal Error');
      expect(body.details).toBe('Test error');
      
      delete process.env.NODE_ENV;
    });

    it('should not include error details in non-development environment', () => {
      process.env.NODE_ENV = 'production';
      const error = new Error('Test error');
      
      const result = ResponseBuilder.buildErrorResponse(500, 'Internal Error', mockRequestContext, error);
      
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Internal Server Error');
      expect(body.message).toBe('Internal Error');
      expect(body.details).toBeUndefined();
      
      delete process.env.NODE_ENV;
    });

    it('should map status codes to error types', () => {
      const testCases = [
        [400, 'Bad Request'],
        [404, 'Not Found'],
        [413, 'Payload Too Large'],
        [500, 'Internal Server Error'],
        [999, 'Error'] // Unknown status code
      ];

      testCases.forEach(([statusCode, expectedError]) => {
        const result = ResponseBuilder.buildErrorResponse(statusCode, 'Test message', mockRequestContext);
        const body = JSON.parse(result.body);
        expect(body.error).toBe(expectedError);
      });
    });
  });

  describe('buildCorsResponse', () => {
    it('should add CORS headers to existing response', () => {
      const originalResponse = {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: '{"test": "data"}'
      };

      const result = ResponseBuilder.buildCorsResponse(originalResponse, mockRequestContext);

      expect(result.statusCode).toBe(200);
      expect(result.headers['Content-Type']).toBe('application/json');
      expect(result.headers['Access-Control-Allow-Origin']).toBe('*');
      expect(result.headers['Access-Control-Allow-Methods']).toBe('GET, POST, OPTIONS');
      expect(result.headers['Access-Control-Allow-Headers']).toBe('Content-Type');
      expect(result.headers['Access-Control-Max-Age']).toBe('86400');
      expect(result.body).toBe('{"test": "data"}');
    });

    it('should handle OPTIONS preflight request', () => {
      const optionsRequestContext = { ...mockRequestContext, method: 'OPTIONS' };
      const data = { statusCode: 200 };

      const result = ResponseBuilder.buildCorsResponse(data, optionsRequestContext);

      expect(result.statusCode).toBe(200);
      expect(result.headers['Access-Control-Allow-Origin']).toBe('*');
      expect(result.headers['Access-Control-Allow-Methods']).toBe('GET, POST, OPTIONS');
      expect(result.headers['Access-Control-Allow-Headers']).toBe('Content-Type');
      expect(result.headers['Access-Control-Max-Age']).toBe('86400');
      expect(result.body).toBe('');
    });

    it('should not modify non-200 OPTIONS responses', () => {
      const optionsRequestContext = { ...mockRequestContext, method: 'OPTIONS' };
      const data = { statusCode: 404, headers: {}, body: 'Not Found' };

      const result = ResponseBuilder.buildCorsResponse(data, optionsRequestContext);

      expect(result.statusCode).toBe(404);
      expect(result.headers['Access-Control-Allow-Origin']).toBe('*');
      expect(result.body).toBe('Not Found');
    });
  });

  describe('getErrorType', () => {
    it('should return correct error type for status codes', () => {
      expect(ResponseBuilder.getErrorType(400)).toBe('Bad Request');
      expect(ResponseBuilder.getErrorType(404)).toBe('Not Found');
      expect(ResponseBuilder.getErrorType(413)).toBe('Payload Too Large');
      expect(ResponseBuilder.getErrorType(500)).toBe('Internal Server Error');
      expect(ResponseBuilder.getErrorType(999)).toBe('Error');
    });
  });
});