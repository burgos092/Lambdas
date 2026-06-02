# Jose Encryptor AWS Lambda

An AWS Lambda function that encrypts JSON payloads into JWE (JSON Web Encryption) tokens using the `jose` library.

## Features

- Encrypt JSON payloads to JWE tokens using RSA-OAEP-256 + A256GCM algorithms
- HTTP endpoints for encryption and health checks
- Comprehensive input validation
- Structured JSON logging
- CORS support for web clients
- Environment-based configuration (development/production)
- Public key caching for performance
- Unit and integration tests

## Architecture

The function follows a modular architecture with separate services:

- **Lambda Handler** (`index.js`) - Main entry point and request routing
- **Request Parser** (`utils/request-parser.js`) - Parse Lambda events
- **Logger** (`services/logger.js`) - Structured JSON logging
- **Validation Service** (`services/validation-service.js`) - Input validation
- **Key Manager** (`services/key-manager.js`) - Public key management
- **Encryption Service** (`services/encryption-service.js`) - JWE encryption logic
- **Encryption Handler** (`services/encryption-handler.js`) - Handle encryption requests
- **Health Check Service** (`services/health-check-service.js`) - Health check endpoint
- **Response Builder** (`services/response-builder.js`) - HTTP response formatting

## API Endpoints

### POST /encrypt
Encrypt a JSON payload to a JWE token.

**Request:**
```json
{
  "sensitive": "data",
  "other": "fields"
}
```

**Response (200 OK):**
```json
{
  "token": "eyJhbGciOiJSU0EtT0FFUC0yNTYiLCJlbmMiOiJBMjU2R0NNIn0.eyJzZW5zaXRpdmUiOiJkYXRhIiwib3RoZXIiOiJmaWVsZHMifQ.KQmz..."
}
```

**Error Responses:**
- `400 Bad Request` - Empty body or invalid JSON
- `413 Payload Too Large` - Payload exceeds 10KB limit
- `500 Internal Server Error` - Key loading or encryption errors

### GET /health
Health check endpoint.

**Response (200 OK):**
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "keyStatus": {
    "status": "healthy",
    "source": "development",
    "cached": true
  },
  "environment": "development",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### OPTIONS *
CORS preflight requests.

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | Environment: `development` or `production` |
| `PUBLIC_KEY_SECRET_NAME` | Production only | - | AWS Secrets Manager secret name for production key |
| `MAX_PAYLOAD_SIZE` | No | `10240` | Maximum payload size in bytes (10KB) |
| `KEY_CACHE_TTL` | No | `300000` | Key cache TTL in milliseconds (5 minutes) |

### Key Management

**Development:**
- Public key read from `public.pem` file in Lambda task root
- Generate key pair: `openssl genrsa -out private.pem 2048`
- Extract public key: `openssl rsa -in private.pem -pubout -out public.pem`

**Production:**
- Public key stored in AWS Secrets Manager
- Secret should contain the public key in PEM format
- Set `PUBLIC_KEY_SECRET_NAME` environment variable

## Development

### Prerequisites
- Node.js 18+
- AWS CLI configured
- RSA key pair for development

### Setup
```bash
# Install dependencies
cd jose-encryptor
npm install

# Generate development keys
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem

# Add private key to .gitignore
echo "private.pem" >> .gitignore
```

### Testing
```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

### Deployment
```bash
# Package function
npm run build
zip -r function.zip . -x "*.git*" "node_modules/*" "*.pem"

# Deploy to AWS Lambda
aws lambda update-function-code \
  --function-name jose-encryptor \
  --zip-file fileb://function.zip
```

## Security Considerations

1. **Key Management**
   - Development: Local file with restricted permissions (600)
   - Production: AWS Secrets Manager with encryption at rest
   - Key rotation: Manual for local files, automated for Secrets Manager

2. **Input Validation**
   - JSON validation to prevent injection attacks
   - Size limits to prevent DoS attacks
   - Content type enforcement

3. **Output Security**
   - No sensitive data in logs
   - Error message sanitization in production
   - CORS origin restrictions in production

4. **Encryption Security**
   - RSA-OAEP-256 (asymmetric) + A256GCM (symmetric)
   - Minimum 2048-bit RSA keys
   - Compact JWE format for efficiency
   - Maintained `jose` library

## Testing Strategy

### Unit Tests
- Individual service testing with mocked dependencies
- Error case coverage
- Input validation edge cases

### Property-Based Tests
- Round-trip encryption property
- Idempotence property
- Size validation property
- Error handling property

### Integration Tests
- Full Lambda handler with mock events
- Health check endpoint
- Encryption endpoint with valid/invalid inputs
- CORS headers

## Monitoring

### CloudWatch Metrics
- Invocation count and duration
- Error rates
- Payload size distribution

### Logging
- Structured JSON logs for easy parsing
- Request correlation IDs
- Performance metrics
- Security event logging

## License

MIT