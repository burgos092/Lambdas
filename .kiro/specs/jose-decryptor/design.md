# Design Document: jose-decryptor

## Overview

The `jose-decryptor` is an AWS Lambda function that decrypts JWE (JSON Web Encryption) tokens into their original JSON payloads using the `jose` library. This function serves as the complementary counterpart to `jose-encryptor`, following identical architectural patterns, error handling strategies, and quality standards. The function receives encrypted JWE tokens via HTTP POST requests, decrypts them using a private RSA key, and returns the original JSON payload in plain text.

### Key Design Principles

1. **Consistency with jose-encryptor**: Follows identical patterns for request parsing, error handling, logging, and response formatting
2. **Security-First**: Never logs decrypted payloads, validates all inputs, and handles key management securely
3. **Environment-Aware**: Supports development (local file) and production (AWS Secrets Manager) environments
4. **Resilient**: Comprehensive error handling for malformed tokens, size limits, and key management failures
5. **Observable**: Structured logging with request correlation, performance metrics, and security events

### Core Functionality

- **Decryption Endpoint**: `/decrypt` - Accepts JWE tokens, decrypts them, returns original JSON payload
- **Health Check**: `/health` - Reports function status, key availability, and environment information
- **CORS Support**: Full CORS headers for web client integration
- **Error Handling**: Consistent error responses for validation failures, decryption errors, and system issues

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Client Application                        │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ HTTP POST /decrypt with JWE token in body           │    │
│  └─────────────────────────────────────────────────────┘    │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                    AWS Lambda Function                       │
│                    (jose-decryptor)                         │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 1. Request Parser                                   │    │
│  │    - Parse HTTP event                               │    │
│  │    - Extract method, path, body, headers            │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 2. Router                                           │    │
│  │    - Route to /decrypt, /health, or OPTIONS         │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 3. Decryption Handler                               │    │
│  │    - Validate JWE token format                      │    │
│  │    - Load private key                               │    │
│  │    - Decrypt using jose library                     │    │
│  │    - Return decrypted payload                       │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 4. Key Manager                                      │    │
│  │    - Load from file (development)                   │    │
│  │    - Load from Secrets Manager (production)         │    │
│  │    - Cache with TTL                                 │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 5. Response Builder                                 │    │
│  │    - Format success/error responses                 │    │
│  │    - Add CORS headers                               │    │
│  └─────────────────────────────────────────────────────┘    │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                    Response to Client                        │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 200 OK with decrypted JSON payload                  │    │
│  │ OR                                                  │    │
│  │ 4xx/5xx with error details                          │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    index.js (Main Handler)                  │
├─────────────────────────────────────────────────────────────┤
│ • Parse incoming Lambda event                              │
│ • Route requests to appropriate handlers                   │
│ • Global error handling                                    │
│ • CORS preflight handling                                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                ┌──────────────▼──────────────┐
                │       Service Layer         │
                ├──────────────────────────────┤
                │ • DecryptionHandler         │
                │ • HealthCheckService        │
                │ • ValidationService         │
                │ • DecryptionService         │
                │ • KeyManager                │
                │ • Logger                    │
                │ • ResponseBuilder           │
                └──────────────┬──────────────┘
                               │
                ┌──────────────▼──────────────┐
                │       Utility Layer         │
                ├──────────────────────────────┤
                │ • RequestParser             │
                └──────────────────────────────┘
```

### Data Flow

1. **Request Reception**: AWS Lambda receives HTTP event
2. **Request Parsing**: Extract method, path, headers, body
3. **Routing**: Determine handler based on path and method
4. **Validation**: Validate JWE token format and size
5. **Key Loading**: Load private key based on environment
6. **Decryption**: Decrypt JWE token using jose library
7. **Response Building**: Format response with CORS headers
8. **Logging**: Log operation details (excluding sensitive data)

## Components and Interfaces

### 1. Main Handler (`index.js`)

**Responsibilities**:
- Entry point for AWS Lambda
- Parse incoming events using RequestParser
- Route requests to appropriate handlers
- Handle global errors
- Manage CORS preflight requests

**Interface**:
```javascript
exports.handler = async (event) => {
  // Parse request, route, handle errors
}
```

### 2. Request Parser (`utils/request-parser.js`)

**Responsibilities**:
- Parse AWS Lambda HTTP event
- Extract HTTP method, path, headers, body
- Normalize request data for consistent handling
- Handle different event sources (API Gateway, Function URL)

**Interface**:
```javascript
const parseRequest = (event) => {
  return {
    method: 'POST',
    path: '/decrypt',
    headers: {},
    body: '...',
    queryParams: {}
  };
};
```

### 3. Decryption Handler (`services/decryption-handler.js`)

**Responsibilities**:
- Orchestrate decryption process
- Validate input using ValidationService
- Call DecryptionService for actual decryption
- Handle errors and build appropriate responses
- Log operation details

**Interface**:
```javascript
const handleDecryption = async (requestContext, logger) => {
  // Validate, decrypt, respond
};
```

### 4. Decryption Service (`services/decryption-service.js`)

**Responsibilities**:
- Perform actual JWE decryption using jose library
- Validate JWE token format (5 dot-separated parts)
- Handle decryption errors (wrong key, corrupted token)
- Support RSA-OAEP-256 and A256GCM algorithms
- Ensure round-trip compatibility with jose-encryptor

**Interface**:
```javascript
class DecryptionService {
  async decryptToken(jweToken, privateKey) {
    // Decrypt JWE token
  }
  
  validateJweFormat(jweToken) {
    // Validate compact JWE format
  }
}
```

### 5. Key Manager (`services/key-manager.js`)

**Responsibilities**:
- Load private key based on environment
- Cache keys with TTL for performance
- Handle development (file) and production (Secrets Manager) environments
- Validate key format and usability
- Provide health status for key availability

**Interface**:
```javascript
class KeyManager {
  async getPrivateKey() {
    // Load private key
  }
  
  async checkKeyHealth() {
    // Report key status
  }
}
```

### 6. Validation Service (`services/validation-service.js`)

**Responsibilities**:
- Validate JWE token format and structure
- Check token size limits (10KB)
- Validate request body presence
- Handle malformed JSON in request body
- Provide consistent error messages

**Interface**:
```javascript
class ValidationService {
  validateJweToken(jweToken) {
    // Validate JWE format and size
  }
  
  validateRequestBody(body) {
    // Validate request body
  }
}
```

### 7. Health Check Service (`services/health-check-service.js`)

**Responsibilities**:
- Handle `/health` endpoint requests
- Check key availability and validity
- Report function status and environment
- Include version information and timestamps
- Provide consistent health response format

**Interface**:
```javascript
const handleHealthCheck = async (requestContext, logger) => {
  // Build health check response
};
```

### 8. Logger (`services/logger.js`)

**Responsibilities**:
- Structured JSON logging
- Request correlation with unique IDs
- Security-conscious logging (no sensitive data)
- Performance metrics (duration, size)
- Error severity levels (INFO, WARN, ERROR)

**Interface**:
```javascript
const createLogger = (requestContext) => {
  return {
    info: (message, metadata) => {},
    warn: (message, metadata) => {},
    error: (message, metadata) => {}
  };
};
```

### 9. Response Builder (`services/response-builder.js`)

**Responsibilities**:
- Build consistent success/error responses
- Add CORS headers based on environment
- Format JSON responses with proper structure
- Handle different HTTP status codes
- Ensure consistent error message format

**Interface**:
```javascript
const buildSuccessResponse = (data, requestContext) => {
  // Build success response
};

const buildErrorResponse = (statusCode, message, requestContext, error) => {
  // Build error response
};

const buildCorsResponse = (response, requestContext) => {
  // Add CORS headers
};
```

## Data Models

### Request Context
```javascript
{
  method: 'POST' | 'GET' | 'OPTIONS',
  path: '/decrypt' | '/health',
  headers: {
    'content-type': 'application/json',
    'authorization': '...'
  },
  body: 'encrypted JWE token string',
  queryParams: {},
  requestId: 'unique-request-id'
}
```

### Success Response
```javascript
{
  statusCode: 200,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  },
  body: JSON.stringify({
    payload: { /* decrypted JSON object */ }
  })
}
```

### Error Response
```javascript
{
  statusCode: 400 | 413 | 500,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  },
  body: JSON.stringify({
    error: 'Bad Request' | 'Payload Too Large' | 'Internal Server Error',
    message: 'Detailed error message'
  })
}
```

### Health Check Response
```javascript
{
  statusCode: 200,
  headers: { /* CORS headers */ },
  body: JSON.stringify({
    status: 'healthy' | 'unhealthy',
    version: '1.0.0',
    keyStatus: 'healthy' | 'unhealthy',
    environment: 'development' | 'production',
    timestamp: '2024-01-01T00:00:00.000Z'
  })
}
```

### Log Entry
```javascript
{
  timestamp: '2024-01-01T00:00:00.000Z',
  level: 'INFO' | 'WARN' | 'ERROR',
  message: 'Operation description',
  requestId: 'unique-request-id',
  method: 'POST',
  path: '/decrypt',
  tokenSize: 1024,
  duration: 150,
  statusCode: 200,
  errorType: 'ValidationError' | 'DecryptionError' | 'KeyError'
}
```

### Key Manager State
```javascript
{
  cachedKey: JWKPrivateKey | null,
  lastLoadTime: timestamp | null,
  cacheTTL: 300000, // 5 minutes in milliseconds
  environment: 'development' | 'production',
  keySource: 'file' | 'secrets-manager'
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Before writing correctness properties, I need to assess if property-based testing (PBT) is appropriate for this feature. This is an AWS Lambda function with HTTP handling, JWE decryption, and external key management. The core decryption logic using the `jose` library is a pure function (decryption algorithm), but the overall system involves I/O operations, error handling, and environment-specific behavior.

**PBT Assessment**:
1. **Core Decryption Logic**: Pure function suitable for PBT - can test round-trip properties with jose-encryptor
2. **Validation Logic**: Pure functions suitable for PBT - can test validation rules across generated inputs
3. **HTTP Handling & I/O**: Not suitable for PBT - requires integration tests
4. **Key Management**: Not suitable for PBT - requires environment-specific tests

**Decision**: PBT IS applicable for the core decryption and validation logic, but not for the overall HTTP handling and I/O operations. I will write correctness properties for the testable pure functions.

Now I will use the prework tool to analyze the acceptance criteria before writing correctness properties.

### Property 1: Round-Trip Decryption Success

*For any* valid JSON payload within size limits (≤10240 bytes), when encrypted by jose-encryptor using RSA-OAEP-256 and A256GCM algorithms, the resulting JWE token in compact serialization format SHALL be successfully decrypted by jose-decryptor to produce a byte-for-byte identical payload.

**Validates: Requirements 1.5, 8.1, 8.2, 8.4, 8.7**

### Property 2: Algorithm Compatibility

*For any* JWE token encrypted with supported algorithms (RSA-OAEP-256 for key encryption, A256GCM for content encryption) and valid algorithm parameters in the protected header, jose-decryptor SHALL successfully decrypt the token using the corresponding private key.

**Validates: Requirements 1.3, 1.4, 8.3**

### Property 3: Input Validation

*For any* input that violates validation rules (empty request body, malformed JWE format with incorrect number of dot-separated parts, invalid base64 encoding, JWE token exceeding 10KB size limit, or token encrypted with wrong key), jose-decryptor SHALL reject the input with appropriate validation error.

**Validates: Requirements 1.6, 1.7, 2.1, 2.2, 2.3, 2.6**

### Property 4: Size Boundary Validation

*For any* JWE token at the exact size boundary of 10240 bytes, jose-decryptor SHALL accept the token for decryption, while any token exceeding 10241 bytes SHALL be rejected with size limit error.

**Validates: Requirements 1.7, 2.3**

## Error Handling

### Error Categories

1. **Validation Errors (400 Bad Request)**:
   - Empty request body
   - Invalid JWE token format (not 5 dot-separated parts)
   - Malformed base64 encoding
   - Unsupported encryption algorithm
   - Invalid JWE token header
   - Decryption failure (wrong key, corrupted token)

2. **Size Limit Errors (413 Payload Too Large)**:
   - JWE token exceeds 10KB size limit

3. **Configuration Errors (500 Internal Server Error)**:
   - Private key not available/not found
   - Invalid private key material
   - Private key file not readable
   - Unsupported environment value
   - Missing required environment variables
   - AWS Secrets Manager failure (production)
   - Development key file access failure

4. **Not Found Errors (404 Not Found)**:
   - Invalid endpoint path

### Error Response Format

All error responses follow a consistent JSON structure:
```json
{
  "error": "Error Type",
  "message": "Human-readable error description"
}
```

### Error Logging

- **WARN level**: 4xx client errors (validation, size limits)
- **ERROR level**: 5xx server errors (configuration, key failures)
- **Security**: Never log decrypted payloads or private key material
- **Correlation**: Include request ID in all log entries
- **Structured**: JSON format logs for easy parsing and analysis

## Testing Strategy

### Dual Testing Approach

The testing strategy employs a complementary approach combining property-based tests for core logic and example-based tests for integration and edge cases.

### Property-Based Testing (PBT)

**Applicability**: PBT is appropriate for the core decryption and validation logic, which consists of pure functions with clear input/output behavior and universal properties.

**Library Selection**: Use `fast-check` for property-based testing in Node.js, configured for minimum 100 iterations per property test.

**Property Test Configuration**:
```javascript
// Example property test structure
const { property } = require('fast-check');

property(
  [arbitraryJsonPayload()], // Input generator
  (payload) => {
    // Test implementation
    const encrypted = encrypt(payload);
    const decrypted = decrypt(encrypted);
    return JSON.stringify(decrypted) === JSON.stringify(payload);
  },
  { numRuns: 100 } // Minimum 100 iterations
).tag('Feature: jose-decryptor, Property 1: Round-trip decryption');
```

**Property Tests to Implement**:
1. **Round-trip Decryption**: Test Property 1 with random JSON payloads
2. **Algorithm Compatibility**: Test Property 2 with various algorithm parameters
3. **Input Validation**: Test Property 3 with generated invalid inputs
4. **Size Boundary**: Test Property 4 with size-boundary test cases

### Unit Testing

**Focus Areas**:
- Specific examples demonstrating correct behavior
- Error handling for various failure scenarios
- Environment-specific configuration
- Key management and caching behavior
- Logging and monitoring functionality

**Example Unit Tests**:
- Health check service with various key states
- Key manager with file system and Secrets Manager mocking
- Validation service with edge cases
- Response builder for different HTTP status codes
- Logger with structured JSON output verification

### Integration Testing

**Focus Areas**:
- HTTP endpoint behavior and routing
- CORS header configuration
- End-to-end request/response flow
- Environment variable handling
- Error response formatting

**Integration Test Approach**:
- Mock AWS Lambda events for different endpoints
- Verify complete request/response cycle
- Test CORS headers for all response types
- Validate error response structure consistency

### Test Environment Configuration

**Development Environment**:
- Use local `private.pem` file for key management
- Mock AWS services (Secrets Manager) for unit tests
- Environment variable mocking for different scenarios

**Test Data Generation**:
- Use `fast-check` arbitraries for JSON payload generation
- Generate valid and invalid JWE token formats
- Create size-boundary test cases
- Produce algorithm parameter variations

### Test Coverage Goals

- **100% line coverage** for core decryption and validation logic
- **90%+ branch coverage** for error handling paths
- **Property test coverage** for all universal properties
- **Integration test coverage** for all HTTP endpoints
- **Security test coverage** for sensitive data handling

### Test Execution Strategy

1. **Unit Tests**: Run on every code change, fast execution
2. **Property Tests**: Run in CI pipeline, 100+ iterations per property
3. **Integration Tests**: Run in deployment pipeline, verify end-to-end behavior
4. **Security Tests**: Regular audits for sensitive data handling

### Test Tagging Convention

All tests include tags for easy filtering and reporting:
- `unit`: Example-based unit tests
- `property`: Property-based tests
- `integration`: Integration tests
- `security`: Security-focused tests
- `feature:jose-decryptor`: Feature identifier
- `property:{n}`: Reference to design property number

### Performance Testing Considerations

- Measure decryption operation duration
- Test with maximum payload size (10KB)
- Verify key caching improves performance
- Monitor memory usage during decryption
- Test concurrent request handling