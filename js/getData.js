// URL base de la API: descomentar localhost para pruebas locales y comentar producción
export const API_BASE_URL = "https://eightsteps-back.onrender.com/api";

// Estado global con los datos cargados exclusivamente desde MongoDB Atlas
export let data;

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
 * Actualiza los colores, el texto y la animación del botón Sync según el estado de conexión con MongoDB.
 * @param {'connected' | 'disconnected' | 'syncing'} state
 */
export function updateSyncButtonUI(state) {
    const btn = document.getElementById("btn-sync-db");
    const icon = document.getElementById("icon-sync-db");
    const label = document.getElementById("label-sync-db");
    if (!btn || !icon || !label) return;

    // Limpiar estilos previos de estado
    btn.classList.remove(
        "bg-red-950/80", "hover:bg-red-900", "border-red-500/50", "text-red-200",
        "bg-emerald-950/80", "hover:bg-emerald-900", "border-emerald-500/50", "text-emerald-200",
        "bg-amber-950/80", "hover:bg-amber-900", "border-amber-500/50", "text-amber-200"
    );
    icon.classList.remove("fa-spin");

    if (state === "connected") {
        btn.classList.add("bg-emerald-950/80", "hover:bg-emerald-900", "border-emerald-500/50", "text-emerald-200");
        label.textContent = "Sync";
        btn.title = "Conectado a MongoDB Atlas. Clic para volver a sincronizar.";
        btn.disabled = false;
    } else if (state === "syncing") {
        btn.classList.add("bg-amber-950/80", "hover:bg-amber-900", "border-amber-500/50", "text-amber-200");
        icon.classList.add("fa-spin");
        label.textContent = "Sync...";
        btn.title = "Despertando base de datos en Render...";
        btn.disabled = true;
    } else {
        btn.classList.add("bg-red-950/80", "hover:bg-red-900", "border-red-500/50", "text-red-200");
        label.textContent = "Sync";
        btn.title = "Sin conexión con la base de datos. Clic para despertar.";
        btn.disabled = false;
    }
}

/**
 * Carga la configuración, clases y banco de preguntas exclusivamente desde MongoDB Atlas.
 * Si el servidor está en reposo o falla, pone el botón Sync en rojo y manda un ping a /health
 * en segundo plano para ir despertando Render.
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
        updateSyncButtonUI("connected");
        return data;
    } catch (error) {
        clearTimeout(timeoutId);
        console.warn("Backend no disponible o despertando:", error.message);

        // Despierta el servidor de Render en segundo plano
        fetch("https://eightsteps-back.onrender.com/health").catch(() => {});

        updateSyncButtonUI("disconnected");
        throw new Error("No se pudo conectar con la base de datos. Tocá Sync para despertar el servidor.");
    }
};

/**
 * Despierta el backend de Render y recarga los datos desde MongoDB Atlas.
 * Espera hasta 60 segundos para dar margen al cold start del plan gratuito.
 */
export const syncDatabase = async () => {
    updateSyncButtonUI("syncing");
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    try {
        const response = await fetch(`${API_BASE_URL}/game-data`, {
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        data = await handleApiResponse(response, "Error al sincronizar con MongoDB");
        updateSyncButtonUI("connected");
        return data;
    } catch (error) {
        clearTimeout(timeoutId);
        console.warn("No se pudo sincronizar con la BD:", error.message);
        updateSyncButtonUI("disconnected");
        throw error;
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