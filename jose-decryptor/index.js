const { compactDecrypt } = require('jose');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

exports.handler = async (event) => {
  try {
    // 1. Extraer el token del body
    if (!event.body) throw new Error("No se envió ningún token en el body");
    let bodyParsed;
    try { bodyParsed = JSON.parse(event.body); } catch(e) { bodyParsed = event.body; }
    
    // Soporta si mandan {"token": "ey..."} o si mandan el string directo
    const token = bodyParsed.token || bodyParsed;
    if (typeof token !== 'string') throw new Error("Formato de token inválido");

    // 2. Leer la llave privada desde la raíz del proyecto
    const privateKeyPath = path.join(__dirname, '../private.pem');
    const privateKeyPem = fs.readFileSync(privateKeyPath, 'utf8');
    const privateKey = crypto.createPrivateKey(privateKeyPem);

    // 3. Desencriptar el JWE
    const { plaintext } = await compactDecrypt(token, privateKey);
    const decryptedString = new TextDecoder().decode(plaintext);

    // 4. Intentar parsearlo como JSON para devolverlo bonito
    let finalPayload;
    try { finalPayload = JSON.parse(decryptedString); } catch(e) { finalPayload = { data: decryptedString }; }

    // 5. Retornar la respuesta exitosa
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify(finalPayload)
    };

  } catch (error) {
    console.error("Error en decryptor:", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message || "Error al desencriptar el token" })
    };
  }
};