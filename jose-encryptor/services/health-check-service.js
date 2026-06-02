// services/health-check-service.js
const { KeyManager } = require('./key-manager');
const { buildSuccessResponse, buildCorsResponse } = require('./response-builder');

const keyManager = new KeyManager();

const handleHealthCheck = async (requestContext, logger) => {
  try {
    // Check key health
    const keyHealth = await keyManager.checkKeyHealth();
    
    // Build health check response
    const healthResponse = {
      status: keyHealth.status,
      version: process.env.AWS_LAMBDA_FUNCTION_VERSION || '1.0.0',
      keyStatus: keyHealth,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString()
    };
    
    // Log health check
    logger.info('Health check', { keyHealth: keyHealth.status });
    
    // Build response
    const response = buildSuccessResponse(healthResponse, requestContext);
    return buildCorsResponse(response, requestContext);
    
  } catch (error) {
    // Log error
    logger.error('Health check error', error);
    
    // Build error response
    const errorResponse = {
      status: 'error',
      version: process.env.AWS_LAMBDA_FUNCTION_VERSION || '1.0.0',
      error: error.message,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString()
    };
    
    const response = buildSuccessResponse(errorResponse, requestContext);
    return buildCorsResponse(response, requestContext);
  }
};

module.exports = { handleHealthCheck };