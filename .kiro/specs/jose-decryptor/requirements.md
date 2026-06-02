# Requirements Document

## Introduction

This document specifies requirements for an AWS Lambda function called `jose-decryptor` that decrypts JWE (JSON Web Encryption) tokens into their original JSON payloads using the `jose` library. This function is the complementary counterpart to `jose-encryptor` and follows the same architectural patterns and quality standards. The function will be triggered via HTTP requests, read a private key from a local file for development, and return decrypted JSON payloads in plain text.

## Glossary

- **Jose_Decryptor**: The AWS Lambda function that decrypts JWE tokens into JSON payloads
- **JWE**: JSON Web Encryption - a standard for encrypted JSON data
- **Private_Key**: RSA private key stored in `private.pem` file for development environment
- **JWE_Token**: Encrypted token input received via HTTP request body
- **Decrypted_Payload**: Original JSON payload output after successful decryption
- **HTTP_Trigger**: AWS Lambda function URL or API Gateway endpoint that triggers the function
- **Error_Response**: Structured error response returned when validation or decryption fails

## Requirements

### Requirement 1: Decrypt JWE Tokens

**User Story:** As a client application, I want to send encrypted JWE tokens to an endpoint and receive the original JSON payload, so that I can securely receive and process sensitive information.

#### Acceptance Criteria

1. WHEN a valid JWE token is received via HTTP POST to the `/decrypt` endpoint with Content-Type header `application/json`, THE Jose_Decryptor SHALL decrypt the token using the private key
2. THE Jose_Decryptor SHALL return the original JSON payload in the HTTP response body with status code 200
3. THE decryption SHALL support JWE tokens encrypted using RSA-OAEP-256 algorithm
4. THE decryption SHALL support JWE tokens encrypted using A256GCM content encryption algorithm
5. THE decrypted payload SHALL be byte-for-byte identical to the original payload encrypted by jose-encryptor
6. WHEN the JWE token is malformed or invalid (e.g., incorrect format, missing parts), THEN THE Jose_Decryptor SHALL return a 400 Bad Request error with message "Invalid JWE token format"
7. WHEN the JWE token exceeds 10KB in size, THEN THE Jose_Decryptor SHALL return a 413 Payload Too Large error with message "Token exceeds size limit of 10240 bytes"
8. THE response body SHALL contain the decrypted JSON payload as a JSON object
9. WHEN the private key is not available for decryption, THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Private key not available"

### Requirement 2: Handle Missing or Invalid Input

**User Story:** As a client application, I want clear error messages when I provide invalid JWE tokens, so that I can correct my requests.

#### Acceptance Criteria

1. WHEN the HTTP request body is empty, THEN THE Jose_Decryptor SHALL return a 400 Bad Request error with message "Request body is required"
2. WHEN the request body does not contain a valid JWE token format (compact JWE format with 5 dot-separated parts), THEN THE Jose_Decryptor SHALL return a 400 Bad Request error with message "Invalid JWE token format"
3. WHEN the JWE token exceeds 10KB in size, THEN THE Jose_Decryptor SHALL return a 413 Payload Too Large error with message "Token exceeds size limit of 10240 bytes"
4. ALL error responses SHALL include a JSON body with `error` and `message` fields
5. WHEN the JWE token is encrypted with an unsupported algorithm, THEN THE Jose_Decryptor SHALL return a 400 Bad Request error with message "Unsupported encryption algorithm"
6. WHEN the JWE token cannot be decrypted (e.g., wrong key, corrupted token), THEN THE Jose_Decryptor SHALL return a 400 Bad Request error with message "Decryption failed"
7. WHEN the JWE token header contains unsupported parameters or malformed JSON, THEN THE Jose_Decryptor SHALL return a 400 Bad Request error with message "Invalid JWE token header"

### Requirement 3: Manage Private Key Access

**User Story:** As a developer, I want the function to read the private key from a local file in development, so that I can test decryption without external dependencies.

#### Acceptance Criteria

1. WHILE running in development environment (NODE_ENV=development), THE Jose_Decryptor SHALL read the private key from `private.pem` file located at the Lambda task root (accessible via LAMBDA_TASK_ROOT environment variable)
2. WHEN the `private.pem` file does not exist, THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Private key not found"
3. WHEN the `private.pem` file contains invalid key material (cannot be imported by jose.importPKCS8 with 'RSA-OAEP-256' algorithm), THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Invalid private key"
4. THE private key SHALL be cached in memory after first successful load to improve performance
5. THE private key cache SHALL be invalidated after 5 minutes (300,000 milliseconds)
6. WHEN the NODE_ENV environment variable is not set, THEN THE Jose_Decryptor SHALL default to "development" environment
7. WHEN the `private.pem` file exists but is not readable (permission denied), THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Private key file not readable"
8. THE private key cache SHALL be scoped to the Lambda instance (not shared across instances) and SHALL be accessed only by the decryption service

### Requirement 4: Provide Health Check Endpoint

**User Story:** As an operations engineer, I want to check if the Lambda function is healthy, so that I can monitor its status.

#### Acceptance Criteria

1. WHEN an HTTP GET request is received at the `/health` path, THE Jose_Decryptor SHALL return a 200 OK response with status information including function status, version, key status, environment, and timestamp
2. THE health check response SHALL include the function version and private key status in a JSON object with fields: `status`, `version`, `keyStatus`, `environment`, and `timestamp`
3. THE health check SHALL verify that the private key file is accessible (file exists and is readable)
4. WHEN the private key is not accessible, THE health check response SHALL indicate "unhealthy" status in the response body while still returning 200 OK
5. THE health check SHALL verify that the private key is valid (can be imported by jose.importPKCS8 with 'RSA-OAEP-256' algorithm)
6. THE health check response SHALL include an ISO 8601 timestamp in the `timestamp` field
7. THE health check SHALL verify that the `NODE_ENV` environment variable is set to a supported value ("development", "staging", or "production")
8. THE health check SHALL verify that the `PRIVATE_KEY_SECRET_NAME` environment variable is set when NODE_ENV is "production"

### Requirement 5: Support CORS for Web Clients

**User Story:** As a web application developer, I want to call the decryption endpoint from browser JavaScript, so that I can decrypt data client-side.

#### Acceptance Criteria

1. THE Jose_Decryptor SHALL include CORS headers in all HTTP responses: `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`
2. WHEN an HTTP OPTIONS request is received, THE Jose_Decryptor SHALL return a 200 OK response with CORS preflight headers: `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`, `Access-Control-Max-Age: 86400`
3. WHERE environment is "development", THE CORS configuration SHALL allow requests from any origin (`Access-Control-Allow-Origin: *`)
4. THE Jose_Decryptor SHALL determine environment from the `NODE_ENV` environment variable
5. WHERE environment is "production", THE CORS configuration SHALL allow requests from any origin (`Access-Control-Allow-Origin: *`) unless overridden by environment-specific configuration
6. WHEN the `NODE_ENV` environment variable is not set, THE Jose_Decryptor SHALL default to "development" environment for CORS configuration

### Requirement 6: Logging and Monitoring

**User Story:** As a security auditor, I want to monitor decryption operations, so that I can track usage and detect anomalies.

#### Acceptance Criteria

1. THE Jose_Decryptor SHALL log each decryption request with ISO 8601 timestamp and token size in bytes (up to 10240 bytes)
2. WHEN an error occurs, THE Jose_Decryptor SHALL log the error details with appropriate severity (ERROR for 5xx errors, WARN for 4xx errors) including error type, message, and status code
3. THE Jose_Decryptor SHALL not log the actual decrypted payload content for security reasons
4. ALL logs SHALL be structured in JSON format for easy parsing
5. EACH log entry SHALL include a unique request identifier for correlation
6. THE Jose_Decryptor SHALL log the decryption operation duration in milliseconds
7. THE Jose_Decryptor SHALL track and log the number of decryption operations per minute for anomaly detection
8. THE Jose_Decryptor SHALL log the decryption operation status (success/failure) and the HTTP status code returned
9. ALL logs SHALL be written to AWS CloudWatch Logs with appropriate log group and stream configuration
10. THE Jose_Decryptor SHALL log the JWE token algorithm and encryption method when available in the token header

### Requirement 7: Environment Configuration

**User Story:** As a deployment engineer, I want to configure the function for different environments, so that I can deploy to staging and production.

#### Acceptance Criteria

1. WHERE environment is "development", THE Jose_Decryptor SHALL read the private key from local file at path `private.pem` in the Lambda task root directory
2. WHERE environment is "production", THE Jose_Decryptor SHALL read the private key from AWS Secrets Manager using the secret name specified in the `PRIVATE_KEY_SECRET_NAME` environment variable
3. THE Jose_Decryptor SHALL determine environment from `NODE_ENV` environment variable
4. ALL environment-specific configuration SHALL be loaded at Lambda cold start (when the Lambda execution environment is initialized)
5. WHEN the `NODE_ENV` environment variable contains an unsupported value (not "development", "staging", or "production"), THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Unsupported environment: [value]"
6. WHEN environment is "production" and the `PRIVATE_KEY_SECRET_NAME` environment variable is not set, THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "PRIVATE_KEY_SECRET_NAME environment variable is required for production environment"
7. WHERE environment is "staging", THE Jose_Decryptor SHALL read the private key from AWS Secrets Manager using the secret name specified in the `PRIVATE_KEY_SECRET_NAME` environment variable
8. WHEN environment is "development" and the `private.pem` file cannot be accessed, THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Development private key file not accessible"
9. WHEN environment is "production" and AWS Secrets Manager fails to return the private key, THEN THE Jose_Decryptor SHALL return a 500 Internal Server Error with message "Failed to load private key from Secrets Manager"

### Requirement 8: Round-Trip Compatibility with jose-encryptor

**User Story:** As a system integrator, I want the decryptor to be fully compatible with the encryptor, so that encrypted tokens can be reliably decrypted.

#### Acceptance Criteria

1. FOR ALL valid JSON payloads encrypted by jose-encryptor, THE Jose_Decryptor SHALL successfully decrypt the resulting JWE tokens
2. THE decrypted payload SHALL be byte-for-byte identical to the original payload before encryption
3. WHEN a JWE token is generated by jose-encryptor with specific algorithm parameters (RSA-OAEP-256 for key encryption, A256GCM for content encryption), THE Jose_Decryptor SHALL correctly interpret and use those parameters
4. THE Jose_Decryptor SHALL support the same maximum payload size as jose-encryptor (10240 bytes by default)
5. THE error handling patterns SHALL be consistent between jose-encryptor and jose-decryptor for similar error conditions (e.g., 400 for invalid input, 413 for size limits, 500 for key errors)
6. THE response format for successful operations SHALL be consistent between both functions (JSON object in response body)
7. THE Jose_Decryptor SHALL support JWE tokens in compact serialization format (5 dot-separated parts) as generated by jose-encryptor
8. THE Jose_Decryptor SHALL have access to the private key corresponding to the public key used by jose-encryptor for encryption