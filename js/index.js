import { loadApi, syncDatabase } from "./getData.js";
import { initGameApp } from "./script.js";

let appInitialized = false;

/**
 * Inicializa la lógica del juego una sola vez (cuando ya hay datos cargados).
 */
function startApp() {
    if (!appInitialized) {
        initGameApp();
        appInitialized = true;
    }
}

// 1. Intento de carga inicial al abrir la página
try {
    await loadApi();
    startApp();
} catch (error) {
    console.warn("Carga inicial pendiente:", error.message);
}

// 2. Evento click del botón Sync en el header
const btnSync = document.getElementById("btn-sync-db");
if (btnSync) {
    btnSync.addEventListener("click", async () => {
        try {
            await syncDatabase();
            startApp();
        } catch (error) {
            console.warn("Reintento de sincronización fallido:", error.message);
        }
    });
}