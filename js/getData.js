// URL base de la API: descomentar localhost para pruebas locales y comentar producción
// export const API_BASE_URL = "http://localhost:3000/api";
export const API_BASE_URL = "https://eightsteps-back.onrender.com/api";

// Ruta al archivo JSON local usado como respaldo si Render está en reposo o sin conexión
const LOCAL_BACKUP_URL = "./data/bd.json";

// Estado global con los datos cargados del juego y bandera que indica si se usó el respaldo local
export let data;
export let isUsingBackup = false;

/**
 * Construye las cabeceras HTTP para las peticiones a la API.
 * Si el usuario ya ingresó el PIN de administración en la sesión actual, lo adjunta en `x-admin-pin`.
 */
function getAdminHeaders() {
    const headers = { "Content-Type": "application/json" };
    const pin = sessionStorage.getItem("eightSteps_adminPin");
    if (pin) {
        headers["x-admin-pin"] = pin;
    }
    return headers;
}

/**
 * Centraliza la validación y el parseo de respuestas HTTP de la API.
 * Si el servidor devuelve 401 (PIN faltante o incorrecto), limpia el PIN guardado,
 * solicita uno nuevo mediante `window.prompt` y lanza un error para reintentar la acción.
 */
async function handleApiResponse(response, fallbackMsg) {
    if (response.status === 401) {
        sessionStorage.removeItem("eightSteps_adminPin");
        const pin = window.prompt("Ingresá el PIN de administración del backend:");
        if (pin) {
            sessionStorage.setItem("eightSteps_adminPin", pin.trim());
        }
        throw new Error("PIN inválido o requerido. Volvé a intentar la operación.");
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload.mensaje || payload.error || `${fallbackMsg} (${response.status})`);
    }
    return payload;
}

/**
 * Carga la configuración, clases y banco de preguntas del juego.
 * Intenta consultar MongoDB a través de Render con un límite de espera de 5 segundos;
 * si el servidor tarda en despertar o falla, cae automáticamente al respaldo local `./data/bd.json`
 * y envía un ping en segundo plano a `/health` para despertar el servicio.
 */
export const loadApi = async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
        const response = await fetch(`${API_BASE_URL}/game-data`, {
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        data = await handleApiResponse(response, "Error al obtener datos desde MongoDB");
        isUsingBackup = false;
        return data;
    } catch (error) {
        clearTimeout(timeoutId);
        console.warn("Backend no disponible o despertando; usando respaldo local ./data/bd.json:", error.message);

        // Despierta el servidor de Render en segundo plano para futuras ediciones
        fetch("https://eightsteps-back.onrender.com/health").catch(() => {});

        const backupResponse = await fetch(LOCAL_BACKUP_URL);
        if (!backupResponse.ok) {
            throw new Error("No se pudo cargar ni la API ni el respaldo local bd.json");
        }
        data = await backupResponse.json();
        isUsingBackup = true;
        return data;
    }
};

/**
 * Envía una nueva pregunta (múltiple opción o aproximación) al backend para guardarla en MongoDB.
 * Requiere PIN de administración válido.
 */
export const createQuestionApi = async (questionPayload) => {
    const response = await fetch(`${API_BASE_URL}/questions`, {
        method: "POST",
        headers: getAdminHeaders(),
        body: JSON.stringify(questionPayload)
    });
    return handleApiResponse(response, "No se pudo guardar la pregunta");
};

/**
 * Envía un lote de preguntas de múltiple opción para inserción masiva en MongoDB.
 * Requiere PIN de administración válido.
 */
export const bulkCreateQuestionsApi = async (items) => {
    const response = await fetch(`${API_BASE_URL}/questions/bulk`, {
        method: "POST",
        headers: getAdminHeaders(),
        body: JSON.stringify({ items })
    });
    return handleApiResponse(response, "Error en la importación masiva");
};

/**
 * Elimina permanentemente una pregunta de MongoDB a partir de su ID.
 * Requiere PIN de administración válido.
 */
export const deleteQuestionApi = async (id) => {
    const response = await fetch(`${API_BASE_URL}/questions/${id}`, {
        method: "DELETE",
        headers: getAdminHeaders()
    });
    return handleApiResponse(response, "No se pudo eliminar la pregunta");
};