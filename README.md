# Los 8 Escalones — Frontend (`8steps-front`)

Aplicación web interactiva inspirada en el formato televisivo **Los 8 Escalones** (Edición Clases / Estudio Interactivo), desarrollada con **HTML5**, **Tailwind CSS v4** y **JavaScript modular (ES Modules)**.

- **Demo en producción (GitHub Pages):** `https://nikengti.github.io/8steps-front/`
- **Backend API conectado (Render):** `https://eightsteps-back.onrender.com/api`

---

## Características Principales

- **Configuración de partida flexible:** selección de representantes o rotación libre entre las 3 clases participantes (**Karis**, **Filadelfia** y **El Remanente**), cantidad de preguntas por clase en cada escalón, temporizador configurable (ej. 20 segundos) y modo de respuesta interactivo (opciones A, B, C, D).
- **Rondas de Múltiple Opción y Aproximación:** progresión a través de los 8 escalones con preguntas categorizadas y desempates por aproximación numérica.
- **Gestor de Banco de Preguntas integrado:** interfaz en vivo (modal **Preguntas / Editar / Cargar**) para crear preguntas individuales, realizar importaciones masivas o eliminar preguntas directamente en MongoDB Atlas.
- **Autenticación liviana por sesión:** solicitud automática de PIN de administración (`x-admin-pin`) almacenado en `sessionStorage` únicamente al ejecutar operaciones de escritura.
- **Tolerancia a fallos y modo offline/fallback:** si el backend gratuito de Render se encuentra en reposo (*cold start*, >5 segundos) o sin conexión, el cliente carga automáticamente el banco local `./data/bd.json` mientras envía un ping a `/health` en segundo plano para despertar el servidor.

---

## Stack Tecnológico

- **Estructura:** HTML5 semántico
- **Estilos:** Tailwind CSS (v4) con variables de tema personalizadas (`--color-navy`, `--color-studio-dark`) y hoja compilada `output.css`
- **Lógica del cliente:** JavaScript ES6+ nativo (`type="module"`) sin frameworks externos
- **Hosting:** GitHub Pages (despliegue estático directo desde rama `main`)

---

## Estructura del Proyecto

```text
8steps-front/
├── data/
│   └── bd.json           # Respaldo local de clases y preguntas (fallback automático)
├── js/
│   ├── getData.js        # Cliente HTTP hacia la API de Render, manejo de PIN y fallback local
│   ├── index.js          # Inicialización de la aplicación y arranque del flujo de datos
│   └── script.js         # Lógica del juego, escalones, temporizador, audio y gestión de UI
├── src/
│   └── input.css         # Fuente de estilos Tailwind CSS (si se compila localmente)
├── output.css            # Hoja de estilos compilada utilizada por index.html
├── index.html            # Pantalla principal del estudio interactivo y modales
└── README.md