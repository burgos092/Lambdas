// index.js - Main Lambda handler
const { parseRequest } = require('./utils/request-parser');
const { createLogger } = require('./services/logger');
const { handleHealthCheck } = require('./services/health-check-service');
const { handleEncryption } = require('./services/encryption-handler');
const { buildCorsResponse, buildErrorResponse } = require('./services/response-builder');

exports.handler = async (event) => {
  try {
    const requestContext = parseRequest(event);
    const logger = createLogger(requestContext);
    
    logger.info('Request received', { 
      method: requestContext.method,
      path: requestContext.path 
    });
    
    // Route requests
    if (requestContext.method === 'GET' && requestContext.path === '/health') {
      return await handleHealthCheck(requestContext, logger);
    }
    
    if (requestContext.method === 'POST' && requestContext.path === '/encrypt') {
      return await handleEncryption(requestContext, logger);
    }
    
    if (requestContext.method === 'OPTIONS') {
      return buildCorsResponse({}, requestContext);
    }
    
    return buildErrorResponse(404, 'Not Found', requestContext);
  } catch (error) {
    // Global error handler
    console.error('Unhandled error:', error);
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      },
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: 'An unexpected error occurred'
      })
    };
  }
};