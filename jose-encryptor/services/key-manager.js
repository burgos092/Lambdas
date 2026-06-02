// services/key-manager.js
const jose = require('jose');
const fs = require('fs').promises;
const path = require('path');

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
    // Stub for now - will be implemented in production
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

module.exports = { KeyManager };