// utils/request-parser.js
const parseRequest = (event) => {
  // Support for API Gateway REST API
  if (event.httpMethod && event.path) {
    return {
      method: event.httpMethod,
      path: event.path,
      headers: event.headers || {},
      body: event.body,
      requestId: event.requestContext?.requestId || 'unknown'
    };
  }
  
  // Support for Lambda Function URL (check rawPath first)
  if (event.rawPath && event.requestContext && event.requestContext.http) {
    return {
      method: event.requestContext.http.method,
      path: event.rawPath,
      headers: event.headers || {},
      body: event.body,
      requestId: event.requestContext.requestId || 'unknown'
    };
  }
  
  // Support for API Gateway HTTP API v2.0
  if (event.requestContext && event.requestContext.http && event.requestContext.http.path) {
    return {
      method: event.requestContext.http.method,
      path: event.requestContext.http.path,
      headers: event.headers || {},
      body: event.body,
      requestId: event.requestContext.requestId || 'unknown'
    };
  }
  
  // Default fallback
  return {
    method: 'GET',
    path: '/',
    headers: {},
    body: null,
    requestId: 'unknown'
  };
};

module.exports = { parseRequest };