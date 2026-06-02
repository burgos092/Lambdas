// Agregamos la función de CORS que le faltaba
function buildCorsResponse(response) {
  return {
    ...response,
    headers: {
      ...response?.headers,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true
    }
  };
}

function buildSuccessResponse(data) {
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json"
    },
    body: typeof data === 'string' ? data : JSON.stringify(data)
  };
}

function buildErrorResponse(error) {
  return {
    statusCode: error.statusCode || 500,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ 
      error: error.message || "Error interno del servidor",
      details: error.toString() 
    })
  };
}

// Aseguramos que todas las funciones se exporten correctamente
module.exports = {
  buildSuccessResponse,
  buildErrorResponse,
  buildCorsResponse
};