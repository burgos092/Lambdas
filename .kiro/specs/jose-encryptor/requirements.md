# Requirements Document

## Introduction

This document specifies requirements for an AWS Lambda function called `jose-encryptor` that encrypts JSON payloads into JWE (JSON Web Encryption) tokens using the `jose` library. The function will be triggered via HTTP requests, read a public key from a local file for development, and return encrypted tokens.

## Glossary

- **Jose_Encryptor**: The AWS Lambda function that encrypts JSON payloads into JWE tokens
- **JWE**: JSON Web Encryption - a standard for encrypting JSON data
- **Public_Key**: RSA public key stored in `public.pem` file for development environment
- **JSON_Payload**: Input data in JSON format received via HTTP request body
- **Encrypted_Token**: JWE token output containing the encrypted JSON payload
- **HTTP_Trigger**: AWS Lambda function URL or API Gateway endpoint that triggers the function
- **Error_Response**: Structured error response returned when validation fails

## Requirements

### Requirement 1: Encrypt JSON Payloads

**User Story:** As a client application, I want to send JSON data to an endpoint and receive an encrypted JWE token, so that I can securely transmit sensitive information.

#### Acceptance Criteria

1. WHEN a valid JSON payload is received via HTTP POST to the `/encrypt` endpoint, THE Jose_Encryptor SHALL encrypt the payload using the public key
2. THE Jose_Encryptor SHALL return a JWE token in the HTTP response body with status code 200
3. THE JWE token SHALL be encrypted using RSA-OAEP-256 algorithm
4. THE JWE token SHALL use A256GCM content encryption algorithm
5. THE encrypted token SHALL be verifiable using the corresponding private key
6. WHEN the JSON payload is not a valid JSON object (e.g., malformed JSON, non-object types), THEN THE Jose_Encryptor SHALL return a 400 Bad Request error with message "Invalid JSON payload"
7. WHEN the JSON payload exceeds 10KB in size, THEN THE Jose_Encryptor SHALL return a 413 Payload Too Large error with message "Payload exceeds size limit of 10240 bytes"
8. THE response body SHALL contain a JSON object with a `token` field containing the JWE token

### Requirement 2: Handle Missing or Invalid Input

**User Story:** As a client application, I want clear error messages when I provide invalid input, so that I can correct my requests.

#### Acceptance Criteria

1. WHEN the HTTP request body is empty, THEN THE Jose_Encryptor SHALL return a 400 Bad Request error with message "Request body is required"
2. WHEN the request body contains invalid JSON, THEN THE Jose_Encryptor SHALL return a 400 Bad Request error with message "Invalid JSON payload"
3. WHEN the JSON payload exceeds 10KB in size, THEN THE Jose_Encryptor SHALL return a 413 Payload Too Large error with message "Payload exceeds size limit of 10240 bytes"
4. ALL error responses SHALL include a JSON body with `error` and `message` fields
5. WHEN the JSON payload is missing required fields defined by the client application, THEN THE Jose_Encryptor SHALL return a 400 Bad Request error with message "Missing required field: [field_name]"
6. WHEN the JSON payload contains malformed data types (e.g., string where number expected), THEN THE Jose_Encryptor SHALL return a 400 Bad Request error with message "Invalid data type for field: [field_name]"

### Requirement 3: Manage Public Key Access

**User Story:** As a developer, I want the function to read the public key from a local file in development, so that I can test encryption without external dependencies.

#### Acceptance Criteria

1. WHILE running in development environment (NODE_ENV=development), THE Jose_Encryptor SHALL read the public key from `public.pem` file located at the Lambda task root
2. WHEN the `public.pem` file does not exist, THEN THE Jose_Encryptor SHALL return a 500 Internal Server Error with message "Public key not found"
3. WHEN the `public.pem` file contains invalid key material (cannot be imported by jose.importSPKI), THEN THE Jose_Encryptor SHALL return a 500 Internal Server Error with message "Invalid public key"
4. THE public key SHALL be cached in memory after first successful load to improve performance
5. THE public key cache SHALL be invalidated after 5 minutes (300,000 milliseconds)
6. WHEN the NODE_ENV environment variable is not set, THEN THE Jose_Encryptor SHALL default to "development" environment

### Requirement 4: Provide Health Check Endpoint

**User Story:** As an operations engineer, I want to check if the Lambda function is healthy, so that I can monitor its status.

#### Acceptance Criteria

1. WHEN an HTTP GET request is received at the `/health` path, THE Jose_Encryptor SHALL return a 200 OK response with status information
2. THE health check response SHALL include the function version and public key status in a JSON object with fields: `status`, `version`, `keyStatus`, `environment`, and `timestamp`
3. THE health check SHALL verify that the public key file is accessible (file exists and is readable)
4. WHEN the public key is not accessible, THE health check response SHALL indicate "unhealthy" status in the response body while still returning 200 OK
5. THE health check SHALL verify that the public key is valid (can be imported by jose.importSPKI)
6. THE health check response SHALL include an ISO 8601 timestamp in the `timestamp` field

### Requirement 5: Support CORS for Web Clients

**User Story:** As a web application developer, I want to call the encryption endpoint from browser JavaScript, so that I can encrypt data client-side.

#### Acceptance Criteria

1. THE Jose_Encryptor SHALL include CORS headers in all HTTP responses: `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`
2. WHEN an HTTP OPTIONS request is received, THE Jose_Encryptor SHALL return a 200 OK response with CORS preflight headers: `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`, `Access-Control-Max-Age: 86400`
3. WHERE environment is "development", THE CORS configuration SHALL allow requests from any origin (`Access-Control-Allow-Origin: *`)
4. THE Jose_Encryptor SHALL determine environment from the `NODE_ENV` environment variable

### Requirement 6: Logging and Monitoring

**User Story:** As a security auditor, I want to monitor encryption operations, so that I can track usage and detect anomalies.

#### Acceptance Criteria

1. THE Jose_Encryptor SHALL log each encryption request with ISO 8601 timestamp and payload size in bytes
2. WHEN an error occurs, THE Jose_Encryptor SHALL log the error details with appropriate severity (ERROR for 5xx errors, WARN for 4xx errors)
3. THE Jose_Encryptor SHALL not log the actual JSON payload content for security reasons
4. ALL logs SHALL be structured in JSON format for easy parsing
5. EACH log entry SHALL include a unique request identifier for correlation
6. THE Jose_Encryptor SHALL log the encryption operation duration in milliseconds
7. THE Jose_Encryptor SHALL track and log the number of encryption operations per minute for anomaly detection

### Requirement 7: Environment Configuration

**User Story:** As a deployment engineer, I want to configure the function for different environments, so that I can deploy to staging and production.

#### Acceptance Criteria

1. WHERE environment is "development", THE Jose_Encryptor SHALL read the public key from local file at path `public.pem` in the Lambda task root directory
2. WHERE environment is "production", THE Jose_Encryptor SHALL read the public key from AWS Secrets Manager using the secret name specified in the `PUBLIC_KEY_SECRET_NAME` environment variable
3. THE Jose_Encryptor SHALL determine environment from `NODE_ENV` environment variable
4. ALL environment-specific configuration SHALL be loaded at Lambda cold start (when the Lambda execution environment is initialized)
5. WHEN the `NODE_ENV` environment variable contains an unsupported value (not "development" or "production"), THEN THE Jose_Encryptor SHALL return a 500 Internal Server Error with message "Unsupported environment: [value]"
6. WHEN environment is "production" and the `PUBLIC_KEY_SECRET_NAME` environment variable is not set, THEN THE Jose_Encryptor SHALL return a 500 Internal Server Error with message "PUBLIC_KEY_SECRET_NAME environment variable is required for production environment"