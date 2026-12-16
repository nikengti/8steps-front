// export const API_BASE_URL = "http://localhost:3000/api";
const API_BASE_URL = "https://eightsteps-back.onrender.com/api";
export let data;

function getAdminHeaders() {
    const headers = { "Content-Type": "application/json" };
    const pin = sessionStorage.getItem("eightSteps_adminPin");
    if (pin) {
        headers["x-admin-pin"] = pin;
    }
    return headers;
}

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

export const loadApi = async () => {
    const response = await fetch(`${API_BASE_URL}/game-data`);
    data = await handleApiResponse(response, "Error al obtener datos desde MongoDB");
    return data;
};

export const createQuestionApi = async (questionPayload) => {
    const response = await fetch(`${API_BASE_URL}/questions`, {
        method: "POST",
        headers: getAdminHeaders(),
        body: JSON.stringify(questionPayload)
    });
    return handleApiResponse(response, "No se pudo guardar la pregunta");
};

export const bulkCreateQuestionsApi = async (items) => {
    const response = await fetch(`${API_BASE_URL}/questions/bulk`, {
        method: "POST",
        headers: getAdminHeaders(),
        body: JSON.stringify({ items })
    });
    return handleApiResponse(response, "Error en la importación masiva");
};

export const deleteQuestionApi = async (id) => {
    const response = await fetch(`${API_BASE_URL}/questions/${id}`, {
        method: "DELETE",
        headers: getAdminHeaders()
    });
    return handleApiResponse(response, "No se pudo eliminar la pregunta");
};