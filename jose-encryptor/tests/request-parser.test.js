// tests/request-parser.test.js
const { parseRequest } = require('../utils/request-parser');

describe('Request Parser', () => {
  describe('API Gateway REST API events', () => {
    it('should parse basic REST API event', () => {
      const event = {
        httpMethod: 'POST',
        path: '/encrypt',
        headers: { 'Content-Type': 'application/json' },
        body: '{"test": "data"}',
        requestContext: { requestId: 'test-id' }
      };

      const result = parseRequest(event);

      expect(result.method).toBe('POST');
      expect(result.path).toBe('/encrypt');
      expect(result.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(result.body).toBe('{"test": "data"}');
      expect(result.requestId).toBe('test-id');
    });

    it('should handle missing headers', () => {
      const event = {
        httpMethod: 'GET',
        path: '/health',
        body: null
      };

      const result = parseRequest(event);

      expect(result.method).toBe('GET');
      expect(result.path).toBe('/health');
      expect(result.headers).toEqual({});
      expect(result.body).toBeNull();
      expect(result.requestId).toBe('unknown');
    });

    it('should handle missing requestContext', () => {
      const event = {
        httpMethod: 'GET',
        path: '/health',
        headers: {}
      };

      const result = parseRequest(event);

      expect(result.requestId).toBe('unknown');
    });
  });

  describe('API Gateway HTTP API v2.0 events', () => {
    it('should parse HTTP API v2.0 event', () => {
      const event = {
        requestContext: {
          http: { method: 'GET', path: '/health' },
          requestId: 'test-id'
        },
        headers: { 'Content-Type': 'application/json' },
        body: null
      };

      const result = parseRequest(event);

      expect(result.method).toBe('GET');
      expect(result.path).toBe('/health');
      expect(result.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(result.body).toBeNull();
      expect(result.requestId).toBe('test-id');
    });
  });

  describe('Lambda Function URL events', () => {
    it('should parse Function URL event', () => {
      const event = {
        requestContext: {
          http: { method: 'POST' },
          requestId: 'test-id'
        },
        rawPath: '/encrypt',
        headers: { 'Content-Type': 'application/json' },
        body: '{"test": "data"}'
      };

      const result = parseRequest(event);

      expect(result.method).toBe('POST');
      expect(result.path).toBe('/encrypt');
      expect(result.headers).toEqual({ 'Content-Type': 'application/json' });
      expect(result.body).toBe('{"test": "data"}');
      expect(result.requestId).toBe('test-id');
    });
  });

  describe('Default fallback', () => {
    it('should return default values for unknown event format', () => {
      const event = { unknown: 'format' };

      const result = parseRequest(event);

      expect(result.method).toBe('GET');
      expect(result.path).toBe('/');
      expect(result.headers).toEqual({});
      expect(result.body).toBeNull();
      expect(result.requestId).toBe('unknown');
    });

    it('should handle empty event', () => {
      const event = {};

      const result = parseRequest(event);

      expect(result.method).toBe('GET');
      expect(result.path).toBe('/');
      expect(result.headers).toEqual({});
      expect(result.body).toBeNull();
      expect(result.requestId).toBe('unknown');
    });
  });
});