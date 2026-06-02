// services/encryption-handler.js
const { ValidationService, ValidationError } = require('./validation-service');
const { KeyManager } = require('./key-manager');
const { EncryptionService } = require('./encryption-service');
const { buildSuccessResponse, buildErrorResponse, buildCorsResponse } = require('./response-builder');

const validationService = new ValidationService();
const keyManager = new KeyManager();
const encryptionService = new EncryptionService(keyManager);

const handleEncryption = async (requestContext, logger) => {
  try {
    // Validate request body
    const payload = validationService.validateRequestBody(requestContext.body);
    
    // Validate payload size
    validationService.validateJsonPayload(payload);
    
    // Encrypt payload
    const startTime = Date.now();
    const encryptedToken = await encryptionService.encryptPayload(payload);
    const duration = Date.now() - startTime;
    
    // Log successful encryption
    logger.info('Encryption successful', {
      payloadSize: Buffer.byteLength(JSON.stringify(payload), 'utf8'),
      duration
    });
    
    // Build success response
    const response = buildSuccessResponse({ token: encryptedToken }, requestContext);
    return buildCorsResponse(response, requestContext);
    
  } catch (error) {
    // Log error
    if (error.statusCode >= 400 && error.statusCode < 500) {
      logger.warn('Validation error', error);
    } else {
      logger.error('Encryption error', error);
    }
    
    // Build error response
    const response = buildErrorResponse(
      error.statusCode || 500,
      error.message || 'Internal Server Error',
      requestContext,
      error
    );
    return buildCorsResponse(response, requestContext);
  }
};

module.exports = { handleEncryption };