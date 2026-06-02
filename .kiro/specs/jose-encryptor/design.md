# Design Document

## Introduction

This document describes the technical design for the `jose-encryptor` AWS Lambda function. The function will encrypt JSON payloads into JWE tokens using the `jose` library, with support for local file-based public keys in development and AWS Secrets Manager in production.

## Architecture Overview

### High-Level Architecture

```
┌─────────────────┐     HTTP Request     ┌─────────────────────┐
│   Client App    │ ────────────────────►│  AWS Lambda Function│
│                 │                      │   jose-encryptor    │
│                 │ ◄────────────────────│                     │
│                 │   JWE Token/Error    │  ┌──────────────┐   │
└─────────────────┘                      │  │  jose lib    │   │
                                         │  │  (encryption)│   │
                                         │  └──────────────┘   │
                                         │                     │
                                         │  ┌──────────────┐   │
                                         │  │ Public Key   │   │
                                         │  │   Manager    │   │
                                         │  └──────────────┘   │
                                         └─────────────────────┘
                                                  │
                                                  ▼
                                         ┌─────────────────┐
                                         │  Key Storage    │
                                         │  • public.pem   │
                                         │  • AWS Secrets  │
                                         └─────────────────┘
```

### Component Responsibilities

1. **Lambda Handler** - Entry point for AWS Lambda, handles HTTP routing
2. **Encryption Service** - Core encryption logic using `jose` library
3. **Key Manager** - Manages public key loading from different sources
4. **Validation Service** - Validates input payloads and requests
5. **Response Builder** - Constructs HTTP responses with proper formatting
6. **Logger** - Structured logging for monitoring and debugging

## Detailed Design

### 1. Lambda Handler Structure

```javascript
// index.js - Main Lambda handler
exports.handler = async (event) => {
  try {
    const requestContext = parseRequest(event);
    const logger = createLogger(requestContext);
    
    logger.info('Request received', { 
      method: requestContext.method,
      path: requestContext.path 
    });
    
    // Route requests
    if (requestContext.method === 'GET' && requestContext.path === '/') {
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
    return handleGlobalError(error, event);
  }
};
```

### 2. Encryption Service Design

```javascript
// services/encryption-service.js
class EncryptionService {
  constructor(keyManager) {
    this.keyManager = keyManager;
    this.encryptionAlg = 'RSA-OAEP-256';
    this.encryptionEnc = 'A256GCM';
  }
  
  async encryptPayload(payload) {
    const publicKey = await this.keyManager.getPublicKey();
    
    const jwe = await new jose.CompactEncrypt(
      new TextEncoder().encode(JSON.stringify(payload))
    )
      .setProtectedHeader({ 
        alg: this.encryptionAlg,
        enc: this.encryptionEnc 
      })
      .encrypt(publicKey);
    
    return jwe;
  }
  
  validatePayloadSize(payload, maxSize = 1024 * 10) { // 10KB default
    const payloadSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    return payloadSize <= maxSize;
  }
}
```

### 3. Key Manager Design

```javascript
// services/key-manager.js
class KeyManager {
  constructor() {
    this.cachedKey = null;
    this.lastLoadTime = null;
    this.cacheTTL = 5 * 60 * 1000; // 5 minutes
  }
  
  async getPublicKey() {
    // Return cached key if valid
    if (this.cachedKey && Date.now() - this.lastLoadTime < this.cacheTTL) {
      return this.cachedKey;
    }
    
    // Load based on environment
    const environment = process.env.NODE_ENV || 'development';
    
    if (environment === 'development') {
      this.cachedKey = await this.loadFromLocalFile();
    } else if (environment === 'production') {
      this.cachedKey = await this.loadFromSecretsManager();
    } else {
      throw new Error(`Unsupported environment: ${environment}`);
    }
    
    this.lastLoadTime = Date.now();
    return this.cachedKey;
  }
  
  async loadFromLocalFile() {
    const fs = require('fs').promises;
    const path = require('path');
    
    const keyPath = path.join(process.env.LAMBDA_TASK_ROOT || '.', 'public.pem');
    
    try {
      const keyData = await fs.readFile(keyPath, 'utf8');
      return await jose.importSPKI(keyData, 'RSA-OAEP-256');
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error('Public key not found');
      }
      throw new Error('Invalid public key');
    }
  }
  
  async loadFromSecretsManager() {
    const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');
    
    const client = new SecretsManagerClient();
    const command = new GetSecretValueCommand({
      SecretId: process.env.PUBLIC_KEY_SECRET_NAME
    });
    
    try {
      const response = await client.send(command);
      const keyData = response.SecretString;
      return await jose.importSPKI(keyData, 'RSA-OAEP-256');
    } catch (error) {
      throw new Error(`Failed to load key from Secrets Manager: ${error.message}`);
    }
  }
  
  async checkKeyHealth() {
    try {
      const key = await this.getPublicKey();
      return { 
        status: 'healthy',
        source: process.env.NODE_ENV || 'development',
        cached: this.cachedKey !== null
      };
    } catch (error) {
      return { 
        status: 'unhealthy',
        error: error.message,
        source: process.env.NODE_ENV || 'development'
      };
    }
  }
}
```

### 4. Validation Service Design

```javascript
// services/validation-service.js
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

class ValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}
```

### 5. Response Builder Design

```javascript
// services/response-builder.js
class ResponseBuilder {
  static buildSuccessResponse(data, requestContext) {
    const baseResponse = {
      statusCode: 200,
      headers: this.getHeaders(requestContext),
      body: JSON.stringify(data)
    };
    
    return baseResponse;
  }
  
  static buildErrorResponse(statusCode, message, requestContext, error = null) {
    const response = {
      statusCode,
      headers: this.getHeaders(requestContext),
      body: JSON.stringify({
        error: this.getErrorType(statusCode),
        message,
        ...(error && process.env.NODE_ENV === 'development' && { details: error.message })
      })
    };
    
    return response;
  }
  
  static buildCorsResponse(data, requestContext) {
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400'
    };
    
    if (data.statusCode === 200 && requestContext.method === 'OPTIONS') {
      return {
        statusCode: 200,
        headers,
        body: ''
      };
    }
    
    return {
      ...data,
      headers: { ...data.headers, ...headers }
    };
  }
  
  static getHeaders(requestContext) {
    const baseHeaders = {
      'Content-Type': 'application/json'
    };
    
    return baseHeaders;
  }
  
  static getErrorType(statusCode) {
    const errorTypes = {
      400: 'Bad Request',
      404: 'Not Found',
      413: 'Payload Too Large',
      500: 'Internal Server Error'
    };
    
    return errorTypes[statusCode] || 'Error';
  }
}
```

### 6. Logger Design

```javascript
// services/logger.js
class Logger {
  constructor(requestContext) {
    this.requestId = requestContext.requestId || 'unknown';
    this.timestamp = new Date().toISOString();
  }
  
  info(message, metadata = {}) {
    this.log('INFO', message, metadata);
  }
  
  error(message, error = null, metadata = {}) {
    const errorDetails = error ? {
      errorMessage: error.message,
      errorStack: error.stack,
      errorName: error.name
    } : {};
    
    this.log('ERROR', message, { ...metadata, ...errorDetails });
  }
  
  warn(message, metadata = {}) {
    this.log('WARN', message, metadata);
  }
  
  log(level, message, metadata = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      requestId: this.requestId,
      ...metadata
    };
    
    console.log(JSON.stringify(logEntry));
  }
}
```

## Data Flow

### Encryption Request Flow

1. **HTTP Request Received**
   - Lambda handler receives event from API Gateway/Function URL
   - Request context parsed (method, path, headers, body)

2. **Request Validation**
   - Validate HTTP method (POST for encryption)
   - Validate request path (`/encrypt`)
   - Validate request body (non-empty, valid JSON)
   - Validate payload size (< 10KB)

3. **Key Management**
   - Check cache for public key
   - If not cached, load from appropriate source (file/Secrets Manager)
   - Validate key format and usability

4. **Encryption Process**
   - Convert JSON payload to string
   - Create JWE protected header with algorithms
   - Encrypt using `jose.CompactEncrypt`
   - Generate compact JWE token

5. **Response Building**
   - Build success response with JWE token
   - Add CORS headers
   - Return HTTP 200 with JSON body

### Error Handling Flow

1. **Validation Error** (400/413)
   - Catch validation exceptions
   - Build error response with descriptive message
   - Log error at WARN level

2. **Key Loading Error** (500)
   - Catch key loading failures
   - Build error response indicating key issue
   - Log error at ERROR level

3. **Encryption Error** (500)
   - Catch `jose` library errors
   - Build generic error response (don't expose details)
   - Log error at ERROR level with full details

4. **Unexpected Error** (500)
   - Global try-catch in handler
   - Build generic error response
   - Log error at ERROR level with stack trace

## Dependencies

### Runtime Dependencies
```json
{
  "dependencies": {
    "jose": "^5.0.0",
    "@aws-sdk/client-secrets-manager": "^3.0.0"
  },
  "devDependencies": {
    "@types/aws-lambda": "^8.10.0",
    "@types/node": "^20.0.0",
    "eslint": "^8.0.0",
    "jest": "^29.0.0"
  }
}
```

### AWS Services
- **AWS Lambda** - Function execution
- **AWS Secrets Manager** - Production key storage (optional)
- **AWS CloudWatch** - Logging and monitoring
- **AWS X-Ray** - Distributed tracing (optional)

## Configuration

### Environment Variables
```bash
# Required
NODE_ENV=development|production

# Optional
PUBLIC_KEY_SECRET_NAME=my-public-key  # For production
MAX_PAYLOAD_SIZE=10240  # 10KB default
KEY_CACHE_TTL=300000    # 5 minutes default
LOG_LEVEL=INFO          # INFO, DEBUG, ERROR
```

### File Structure
```
jose-encryptor/
├── index.js                    # Lambda handler
├── package.json               # Dependencies
├── public.pem                 # Development public key
├── services/
│   ├── encryption-service.js  # Encryption logic
│   ├── key-manager.js        # Key management
│   ├── validation-service.js  # Input validation
│   ├── response-builder.js   # HTTP responses
│   └── logger.js             # Structured logging
├── utils/
│   └── request-parser.js     # Request parsing
└── tests/
    ├── unit/
    └── integration/
```

## Security Considerations

### 1. Key Management
- **Development**: Local file with restricted permissions (600)
- **Production**: AWS Secrets Manager with encryption at rest
- **Key Rotation**: Manual process for local files, automated for Secrets Manager
- **Key Validation**: Verify key format and algorithm compatibility

### 2. Input Validation
- **JSON Validation**: Prevent JSON injection attacks
- **Size Limits**: Prevent DoS through large payloads
- **Content Type**: Enforce `application/json` content type
- **Rate Limiting**: Implement at API Gateway level

### 3. Output Security
- **No Sensitive Data in Logs**: Never log actual payload content
- **Error Message Sanitization**: Don't expose internal details in production
- **CORS Configuration**: Restrict origins in production
- **HTTP Headers**: Security headers (X-Content-Type-Options, etc.)

### 4. Encryption Security
- **Algorithm Choice**: RSA-OAEP-256 (asymmetric) + A256GCM (symmetric)
- **Key Size**: Minimum 2048-bit RSA keys
- **Token Format**: Compact JWE for efficiency
- **Library Security**: Use maintained `jose` library

## Performance Considerations

### 1. Cold Start Optimization
- **Minimal Dependencies**: Keep package size small
- **Lazy Loading**: Load keys only when needed
- **Module Caching**: Use Node.js module caching

### 2. Warm Start Optimization
- **Key Caching**: Cache public key in memory (5-minute TTL)
- **Connection Pooling**: Reuse Secrets Manager client
- **Memory Configuration**: 512MB Lambda memory minimum

### 3. Monitoring
- **CloudWatch Metrics**: Invocation count, duration, errors
- **Custom Metrics**: Payload size, encryption time
- **Log Analysis**: Structured logs for easy querying

## Testing Strategy

### 1. Unit Tests
- **Encryption Service**: Mock key manager, test encryption logic
- **Validation Service**: Test all validation scenarios
- **Key Manager**: Test file and Secrets Manager loading
- **Response Builder**: Test response formatting

### 2. Integration Tests
- **Local Testing**: Test with local public.pem file
- **AWS Services**: Test with mocked AWS services
- **End-to-End**: Test full encryption flow

### 3. Property-Based Tests
- **Round-Trip Property**: encrypt → decrypt should return original
- **Idempotence**: Multiple encryptions of same payload produce same result
- **Size Preservation**: Encrypted token size proportional to input size

### 4. Security Tests
- **Invalid Input**: Test with malformed JSON, large payloads
- **Missing Key**: Test when public.pem is missing
- **Invalid Key**: Test with corrupted key material

## Deployment

### 1. Development Deployment
```bash
# Package function
npm run build
zip -r function.zip . -x "*.git*" "node_modules/*" "*.pem"

# Deploy to AWS Lambda
aws lambda update-function-code \
  --function-name jose-encryptor \
  --zip-file fileb://function.zip
```

### 2. Production Deployment
- **Infrastructure as Code**: Use AWS SAM or CDK
- **CI/CD Pipeline**: Automated testing and deployment
- **Blue-Green Deployment**: Zero-downtime updates
- **Rollback Strategy**: Quick rollback on failure

## Maintenance

### 1. Monitoring
- **CloudWatch Alarms**: Error rate > 1%, latency > 1s
- **Dashboard**: Key health, request volume, error types
- **Log Insights**: Query structured logs for patterns

### 2. Updates
- **Dependency Updates**: Regular security updates
- **Key Rotation**: Quarterly key rotation in production
- **Algorithm Updates**: Monitor cryptographic best practices

### 3. Scaling
- **Concurrent Executions**: Monitor and adjust limits
- **Memory Configuration**: Optimize based on usage patterns
- **Regional Deployment**: Multi-region for disaster recovery