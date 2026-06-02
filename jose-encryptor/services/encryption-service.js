// services/encryption-service.js
const jose = require('jose');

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
  
  validatePayloadSize(payload, maxSize = 1024 * 10) {
    const payloadSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
    return payloadSize <= maxSize;
  }
}

module.exports = { EncryptionService };