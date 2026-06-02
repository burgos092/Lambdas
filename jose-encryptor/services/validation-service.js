// services/validation-service.js
class ValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

class ValidationService {
  validateRequestBody(body) {
    if (!body || body.trim() === '') {
      throw new ValidationError('Request body is required', 400);
    }
    
    try {
      return JSON.parse(body);
    } catch (error) {
      throw new ValidationError('Invalid JSON payload', 400);
    }
  }
  
  validateJsonPayload(payload, maxSize = 1024 * 10) {
    // Check payload size
    const payloadSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    if (payloadSize > maxSize) {
      throw new ValidationError(
        `Payload exceeds size limit of ${maxSize} bytes`,
        413
      );
    }
    
    // Additional validation can be added here
    // e.g., required fields, data types, etc.
    
    return payload;
  }
}

module.exports = { ValidationService, ValidationError };