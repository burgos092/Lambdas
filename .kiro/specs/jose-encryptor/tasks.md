# Tasks Document

## Introduction

This document outlines the implementation tasks for the `jose-encryptor` AWS Lambda function. Tasks are organized by priority and dependency order.

## Task List

### Phase 1: Foundation Setup

#### Task 1.1: Initialize Project Structure
- Create basic project structure with directories
- Set up package.json with dependencies
- Configure TypeScript/JavaScript tooling
- Set up ESLint and Prettier configuration

**Acceptance Criteria:**
- [ ] Project structure matches design document
- [ ] package.json includes jose and AWS SDK dependencies
- [ ] ESLint configuration enforces code quality rules
- [ ] Prettier configuration ensures consistent formatting

#### Task 1.2: Configure AWS Lambda Environment
- Create Lambda function in AWS Console/CLI
- Set up IAM role with necessary permissions
- Configure environment variables
- Set up Lambda function URL or API Gateway

**Acceptance Criteria:**
- [ ] Lambda function created with name "jose-encryptor"
- [ ] IAM role has permissions for CloudWatch logging
- [ ] Environment variables configured (NODE_ENV, etc.)
- [ ] Function URL or API Gateway endpoint created

#### Task 1.3: Set Up Development Public Key
- Generate RSA key pair for development
- Save public key as public.pem in project root
- Document key generation process
- Add .gitignore entry for private keys

**Acceptance Criteria:**
- [ ] RSA 2048-bit key pair generated
- [ ] public.pem file created in project root
- [ ] private.pem added to .gitignore
- [ ] Key generation documented in README

### Phase 2: Core Services Implementation

#### Task 2.1: Implement Logger Service
- Create logger.js with structured logging
- Implement log levels (INFO, WARN, ERROR)
- Add request ID correlation
- Test log formatting

**Acceptance Criteria:**
- [ ] Logger outputs JSON-structured logs
- [ ] Log levels work correctly
- [ ] Request ID included in all log entries
- [ ] Sensitive data not logged (property test)

#### Task 2.2: Implement Key Manager Service
- Create key-manager.js with caching logic
- Implement local file key loading
- Add Secrets Manager integration (stubbed for now)
- Implement health check method

**Acceptance Criteria:**
- [ ] Key caching works with TTL
- [ ] Local file loading handles missing/invalid files
- [ ] Secrets Manager integration stubbed
- [ ] Health check returns key status

#### Task 2.3: Implement Validation Service
- Create validation-service.js
- Implement JSON validation
- Add payload size validation
- Create custom ValidationError class

**Acceptance Criteria:**
- [ ] Empty body validation returns 400
- [ ] Invalid JSON validation returns 400
- [ ] Size limit validation returns 413
- [ ] ValidationError includes status code

#### Task 2.4: Implement Encryption Service
- Create encryption-service.js
- Integrate jose library for JWE encryption
- Implement RSA-OAEP-256 + A256GCM algorithms
- Add payload size validation

**Acceptance Criteria:**
- [ ] JWE tokens generated successfully
- [ ] Encryption uses specified algorithms
- [ ] Payload size validation integrated
- [ ] Service can be tested independently

### Phase 3: HTTP Layer Implementation

#### Task 3.1: Implement Request Parser
- Create request-parser.js utility
- Parse Lambda event to extract HTTP details
- Handle different event sources (API Gateway, Function URL)
- Normalize request context

**Acceptance Criteria:**
- [ ] API Gateway events parsed correctly
- [ ] Function URL events parsed correctly
- [ ] Request context normalized
- [ ] Headers and body extracted

#### Task 3.2: Implement Response Builder
- Create response-builder.js
- Implement success/error response formatting
- Add CORS headers support
- Create health check response format

**Acceptance Criteria:**
- [ ] Success responses include proper headers
- [ ] Error responses include error type and message
- [ ] CORS headers added to all responses
- [ ] Health check response format defined

#### Task 3.3: Implement Lambda Handler
- Create index.js as main handler
- Implement request routing (GET /, POST /encrypt, OPTIONS)
- Integrate all services
- Add global error handling

**Acceptance Criteria:**
- [ ] GET / returns health check
- [ ] POST /encrypt processes encryption requests
- [ ] OPTIONS returns CORS preflight
- [ ] Global error handling catches unhandled exceptions

### Phase 4: Testing Implementation

#### Task 4.1: Set Up Test Framework
- Configure Jest test framework
- Set up test directory structure
- Configure test environment variables
- Add test utilities and mocks

**Acceptance Criteria:**
- [ ] Jest configured and running
- [ ] Test directory structure matches source
- [ ] Environment variables set for tests
- [ ] Mock utilities available

#### Task 4.2: Write Unit Tests for Services
- Write tests for encryption-service
- Write tests for key-manager (mocking file system)
- Write tests for validation-service
- Write tests for logger and response-builder

**Acceptance Criteria:**
- [ ] All services have >90% test coverage
- [ ] File system operations mocked
- [ ] Error cases tested
- [ ] Edge cases covered

#### Task 4.3: Write Property-Based Tests
- Write round-trip property test for encryption
- Write idempotence property test
- Write size validation property test
- Write error handling property tests

**Acceptance Criteria:**
- [ ] Round-trip: encrypt → decrypt returns original
- [ ] Idempotence: encrypt(encrypt(x)) = encrypt(x)
- [ ] Size validation rejects large payloads
- [ ] Error tests generate invalid inputs

#### Task 4.4: Write Integration Tests
- Test full Lambda handler with mock events
- Test health check endpoint
- Test encryption endpoint with valid/invalid inputs
- Test CORS headers

**Acceptance Criteria:**
- [ ] Handler processes mock events correctly
- [ ] Health check returns expected format
- [ ] Encryption endpoint returns JWE tokens
- [ ] CORS headers present in responses

### Phase 5: Security and Optimization

#### Task 5.1: Implement Security Hardening
- Add security headers (X-Content-Type-Options, etc.)
- Implement input sanitization
- Add rate limiting considerations
- Document security assumptions

**Acceptance Criteria:**
- [ ] Security headers added to responses
- [ ] Input sanitization prevents injection
- [ ] Rate limiting documented
- [ ] Security assumptions documented

#### Task 5.2: Optimize Performance
- Implement connection pooling for AWS services
- Optimize module loading
- Configure Lambda memory and timeout
- Add performance monitoring

**Acceptance Criteria:**
- [ ] Secrets Manager client reused
- [ ] Cold start time < 500ms
- [ ] Memory configured appropriately
- [ ] Performance metrics logged

#### Task 5.3: Add Production Secrets Manager Integration
- Replace Secrets Manager stub with real implementation
- Add error handling for Secrets Manager failures
- Implement secret rotation support
- Add fallback mechanisms

**Acceptance Criteria:**
- [ ] Real Secrets Manager integration
- [ ] Error handling for AWS failures
- [ ] Secret rotation process documented
- [ ] Fallback to cached key on failure

### Phase 6: Deployment and Monitoring

#### Task 6.1: Create Deployment Scripts
- Write build script for packaging
- Create deployment script for AWS
- Add environment-specific configurations
- Document deployment process

**Acceptance Criteria:**
- [ ] Build script creates deployment package
- [ ] Deployment script updates Lambda function
- [ ] Environment configs separated
- [ ] Deployment documentation complete

#### Task 6.2: Set Up Monitoring
- Configure CloudWatch alarms
- Set up dashboard for key metrics
- Implement custom metrics
- Create log query patterns

**Acceptance Criteria:**
- [ ] CloudWatch alarms for errors and latency
- [ ] Dashboard shows key health metrics
- [ ] Custom metrics for encryption operations
- [ ] Log insights queries documented

#### Task 6.3: Create Documentation
- Write README with setup instructions
- Document API endpoints
- Create troubleshooting guide
- Add architecture diagrams

**Acceptance Criteria:**
- [ ] README includes setup and usage
- [ ] API documentation complete
- [ ] Troubleshooting guide for common issues
- [ ] Architecture diagrams included

## Property-Based Testing Tasks

### PBT 1: Round-Trip Encryption Property
**Task:** Write property test that for all valid JSON payloads, encrypting with public key and decrypting with private key returns the original payload.

**Implementation:**
```javascript
test('encryption round-trip property', () => {
  fc.assert(
    fc.property(fc.jsonObject(), async (payload) => {
      const encrypted = await encryptionService.encryptPayload(payload);
      const decrypted = await decryptWithPrivateKey(encrypted);
      return JSON.stringify(decrypted) === JSON.stringify(payload);
    })
  );
});
```

### PBT 2: Idempotence Property
**Task:** Write property test that encrypting the same payload multiple times produces the same result (deterministic encryption).

**Implementation:**
```javascript
test('encryption idempotence property', () => {
  fc.assert(
    fc.property(fc.jsonObject(), async (payload) => {
      const encrypted1 = await encryptionService.encryptPayload(payload);
      const encrypted2 = await encryptionService.encryptPayload(payload);
      return encrypted1 === encrypted2;
    })
  );
});
```

### PBT 3: Size Validation Property
**Task:** Write property test that generates payloads of various sizes and validates size limits.

**Implementation:**
```javascript
test('payload size validation property', () => {
  fc.assert(
    fc.property(fc.jsonObject({ maxDepth: 3 }), (payload) => {
      const isValid = validationService.validateJsonPayload(payload);
      const payloadSize = Buffer.byteLength(JSON.stringify(payload));
      return (payloadSize <= MAX_PAYLOAD_SIZE) === isValid;
    })
  );
});
```

### PBT 4: Error Handling Property
**Task:** Write property test that generates invalid inputs and ensures proper error responses.

**Implementation:**
```javascript
test('invalid input error handling property', () => {
  fc.assert(
    fc.property(fc.string(), (invalidJson) => {
      try {
        validationService.validateRequestBody(invalidJson);
        return false; // Should have thrown
      } catch (error) {
        return error.statusCode === 400;
      }
    })
  );
});
```

## Integration Testing Tasks

### IT 1: Health Check Integration Test
**Task:** Test that GET / returns 200 with proper health status.

### IT 2: Encryption Endpoint Integration Test
**Task:** Test that POST /encrypt with valid JSON returns JWE token.

### IT 3: Error Case Integration Tests
**Task:** Test error responses for invalid inputs, missing keys, etc.

### IT 4: CORS Integration Test
**Task:** Test that OPTIONS requests and all responses include CORS headers.

## Dependencies Graph

```
Phase 1 (Foundation)
├── 1.1 Project Structure
├── 1.2 AWS Setup
└── 1.3 Key Setup

Phase 2 (Core Services)
├── 2.1 Logger ← 1.1
├── 2.2 Key Manager ← 1.3
├── 2.3 Validation Service
└── 2.4 Encryption Service ← 2.2

Phase 3 (HTTP Layer)
├── 3.1 Request Parser
├── 3.2 Response Builder ← 2.1
└── 3.3 Lambda Handler ← 2.3, 2.4, 3.1, 3.2

Phase 4 (Testing)
├── 4.1 Test Framework ← 1.1
├── 4.2 Unit Tests ← Phase 2
├── 4.3 Property Tests ← 2.3, 2.4
└── 4.4 Integration Tests ← Phase 3

Phase 5 (Security/Optimization)
├── 5.1 Security ← Phase 3
├── 5.2 Performance ← Phase 2, 3
└── 5.3 Production Integration ← 2.2

Phase 6 (Deployment/Monitoring)
├── 6.1 Deployment ← All previous
├── 6.2 Monitoring ← 2.1, 5.2
└── 6.3 Documentation ← All previous
```

## Success Criteria

### Functional Success Criteria
- [ ] Lambda function responds to HTTP requests
- [ ] JSON payloads encrypted to JWE tokens
- [ ] Error handling for all invalid inputs
- [ ] Health check endpoint works
- [ ] CORS support for web clients

### Quality Success Criteria
- [ ] >90% test coverage
- [ ] All property-based tests pass
- [ ] No security vulnerabilities
- [ ] Performance meets requirements (<1s response time)
- [ ] Documentation complete

### Operational Success Criteria
- [ ] Deployed to AWS Lambda
- [ ] Monitoring configured
- [ ] Logging operational
- [ ] Deployment process documented
- [ ] Support procedures defined