// tests/validation-service.test.js
const { ValidationService, ValidationError } = require('../services/validation-service');

describe('ValidationService', () => {
  let validationService;

  beforeEach(() => {
    validationService = new ValidationService();
  });

  describe('validateRequestBody', () => {
    it('should throw ValidationError for empty body', () => {
      expect(() => validationService.validateRequestBody('')).toThrow(ValidationError);
      expect(() => validationService.validateRequestBody('')).toThrow('Request body is required');
    });

    it('should throw ValidationError for null body', () => {
      expect(() => validationService.validateRequestBody(null)).toThrow(ValidationError);
      expect(() => validationService.validateRequestBody(null)).toThrow('Request body is required');
    });

    it('should throw ValidationError for invalid JSON', () => {
      expect(() => validationService.validateRequestBody('invalid json')).toThrow(ValidationError);
      expect(() => validationService.validateRequestBody('invalid json')).toThrow('Invalid JSON payload');
    });

    it('should parse valid JSON and return object', () => {
      const json = '{"test": "data", "number": 123}';
      const result = validationService.validateRequestBody(json);
      expect(result).toEqual({ test: 'data', number: 123 });
    });

    it('should parse valid JSON array', () => {
      const json = '[1, 2, 3]';
      const result = validationService.validateRequestBody(json);
      expect(result).toEqual([1, 2, 3]);
    });
  });

  describe('validateJsonPayload', () => {
    it('should accept payload within size limit', () => {
      const payload = { test: 'data' };
      const result = validationService.validateJsonPayload(payload, 100);
      expect(result).toBe(payload);
    });

    it('should throw ValidationError for payload exceeding size limit', () => {
      const payload = { test: 'x'.repeat(100) };
      expect(() => validationService.validateJsonPayload(payload, 10)).toThrow(ValidationError);
      expect(() => validationService.validateJsonPayload(payload, 10)).toThrow('Payload exceeds size limit of 10 bytes');
    });

    it('should use default size limit of 10KB', () => {
      const smallPayload = { test: 'data' };
      expect(() => validationService.validateJsonPayload(smallPayload)).not.toThrow();
      
      const largePayload = { test: 'x'.repeat(1024 * 11) };
      expect(() => validationService.validateJsonPayload(largePayload)).toThrow(ValidationError);
    });

    it('should return 413 status code for size limit errors', () => {
      const payload = { test: 'x'.repeat(100) };
      try {
        validationService.validateJsonPayload(payload, 10);
        fail('Should have thrown');
      } catch (error) {
        expect(error.statusCode).toBe(413);
      }
    });
  });

  describe('ValidationError', () => {
    it('should have correct properties', () => {
      const error = new ValidationError('Test error', 400);
      expect(error.message).toBe('Test error');
      expect(error.name).toBe('ValidationError');
      expect(error.statusCode).toBe(400);
    });

    it('should have default status code of 400', () => {
      const error = new ValidationError('Test error');
      expect(error.statusCode).toBe(400);
    });
  });
});