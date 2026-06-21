# 📋 OEFA Scraper - Automatización JSF y Descarga de Documentos

Este proyecto es una solución robusta y profesional en **TypeScript** para extraer metadatos de resoluciones y descargar documentos en PDF del portal de la **Organización de Evaluación y Fiscalización Ambiental (OEFA)** de Perú:
[https://publico.oefa.gob.pe/repdig/consulta/consultaTfa.xhtml](https://publico.oefa.gob.pe/repdig/consulta/consultaTfa.xhtml)

El scraper se conecta directamente mediante peticiones HTTP estructuradas (sin usar navegadores pesados ni automatizaciones headless como Puppeteer o Selenium), interactuando de forma nativa con el ciclo de vida del framework **JavaServer Faces (JSF)**.

---

## 🛠️ Arquitectura y Diseño (SOLID)

El código ha sido refactorizado y diseñado siguiendo el **Principio de Responsabilidad Única (SRP)** de SOLID para maximizar la legibilidad, la robustez y facilitar la mantenibilidad:

*   **[index.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/index.ts)**: Punto de entrada interactivo por consola. Maneja los menús de selección de fase y reanudación de estados.
*   **[src/scraper/oefaScraper.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/scraper/oefaScraper.ts)**: Orquestador principal de alto nivel. Coordina la ejecución secuencial de la **Fase 1** (extracción) y la **Fase 2** (descargas) delegando responsabilidades a sus servicios dependientes.
*   **[src/scraper/oefaSession.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/scraper/oefaSession.ts)**: Gestión de la sesión de red de JSF. Se encarga de simular el ciclo de vida de JSF enviando los payloads requeridos (`javax.faces.ViewState`) y reteniendo las cookies de sesión (`JSESSIONID`).
*   **[src/scraper/oefaParser.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/scraper/oefaParser.ts)**: Motor de análisis del DOM. Utiliza **Cheerio** para parsear las respuestas HTML y XML parciales de JSF, extrayendo metadatos tabulares y tokens de estado de forma síncrona y sin dependencias de red.
*   **[src/scraper/oefaPersistence.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/scraper/oefaPersistence.ts)**: Gestor de persistencia local. Encargado de leer/escribir archivos `documents.json` y de controlar de manera segura el guardado de PDFs a través de streams del sistema operativo.
*   **[src/utils/http.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/utils/http.ts)**: Adaptador de Axios que incluye un interceptor dinámico para guardar y enviar la cookie de sesión JSF (`JSESSIONID`).
*   **[src/utils/delay.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/utils/delay.ts)**: Módulo de utilidades de tiempo y de lógica de reintentos mediante **Backoff Exponencial con Jitter**.

---

## 🔄 Flujo de Ejecución e Incrementalidad

### Fase 1: Extracción de Metadatos (Scraping)
1.  **Inicialización de Sesión**: Se realiza una petición `GET` inicial para establecer las cookies y obtener el primer token de `javax.faces.ViewState`.
2.  **Búsqueda por Sector**: Se efectúa un `POST` parcial de AJAX de JSF especificando el sector requerido (`MINERIA`, `ELECTRICIDAD`, `HIDROCARBUROS`, `PESQUERIA`, `INDUSTRIA`).
3.  **Paginación Incremental**: Se simulan peticiones de paginación (`POST` parciales incrementando el índice `first` de 10 en 10).
4.  **Reanudación mediante `state.json`**: Si el scraper se interrumpe, se guarda un archivo `state.json` por sector con el último índice procesado. Al reiniciar, el sistema pregunta si se desea continuar donde se quedó, evitando repetir peticiones ya completadas.

### Fase 2: Descarga de PDFs
1.  **Carga de Metadatos**: El scraper lee los archivos `documents.json` generados en la Fase 1.
2.  **Inicialización de Contexto**: Para cada sector, inicializa una sesión fresca y ejecuta la búsqueda inicial. Esto es crítico debido a que el servidor de JSF mantiene un árbol de componentes en memoria por sesión; de lo contrario, respondería con errores en las peticiones de descarga directa.
3.  **Descarga Incremental**:
    *   Verifica si el PDF ya existe localmente. Si existe, lo omite para ahorrar ancho de banda y tiempo.
    *   Sanea los nombres de archivo eliminando saltos de línea (`\n`, `\r`), tabulaciones (`\t`) y caracteres prohibidos por sistemas de archivos como Windows para prevenir excepciones `ENOENT`.
    *   Descarga el archivo como un flujo binario (stream) y lo persiste en disco de forma segura.

---

## 📂 Almacenamiento y Estructura de Datos

Toda la información extraída y los archivos descargados se organizan de forma estructurada en el directorio `output/` en la raíz del proyecto. La jerarquía de almacenamiento es la siguiente:

```text
output/
└── [NOMBRE_SECTOR]/             # Ejemplo: MINERIA, ELECTRICIDAD, etc.
    ├── state.json               # Control de reanudación y avance de Fase 1
    ├── documents.json           # Metadatos extraídos de todos los documentos
    └── pdfs/                    # Directorio con los archivos PDF descargados
        ├── [EXPEDIENTE] - [ADMINISTRADO].pdf
        └── ...
```

### 1. Control de Estado (`state.json`)
Guarda la posición del scraper para permitir detenerlo y reanudarlo sin perder el progreso:
```json
{
  "phase1_completed": false,
  "last_first_index": 20
}
```
*   `phase1_completed`: Determina si se han extraído todos los registros disponibles para el sector.
*   `last_first_index`: Almacena el desplazamiento (`offset` / índice de paginación de JSF) del último lote de 10 registros procesados.

### 2. Metadatos de Documentos (`documents.json`)
Consiste en un arreglo de objetos JSON estructurados bajo la interfaz `DocumentInfo`:
```json
[
  {
    "id": 1,
    "expediente": "0524-2016-OEFA/DFSAI",
    "administrado": "COMPAÑIA MINERA SIMSA S.A.",
    "materia": "MINERIA",
    "organo": "TFA",
    "nroResolucion": "012-2017-OEFA/TFA",
    "fechaResolucion": "",
    "pdfUrl": "{\"action\":\"listarDetalleInfraccionRAAForm:dt:0:j_idt100\",\"uuid\":\"12345678-abcd-1234-abcd-123456789abc\"}"
  }
]
```
> [!NOTE]
> El campo `pdfUrl` guarda de manera serializada un objeto con el identificador AJAX del componente de descarga en JSF (`action`) y el identificador único del documento (`uuid`). Esto permite reconstruir el payload HTTP exacto en la Fase 2 sin necesidad de re-parsear el HTML original.

### 3. Descarga de Archivos (`pdfs/`)
Los archivos se guardan de forma incremental. Se omiten si ya existen en el directorio. Para evitar fallos en sistemas de archivos (como `ENOENT` en Windows), se realiza un saneamiento de caracteres de los campos `expediente` y `administrado` eliminando saltos de línea, tabulaciones y caracteres especiales prohibidos.

---

## 🛡️ Resiliencia y Mitigación de Errores 429 (Rate Limiting)

Para asegurar la robustez de la aplicación ante bloqueos o límites de tasa de peticiones (Rate Limits) del servidor:
*   Implementamos la función genérica `withRetry` en [delay.ts](file:///c:/Users/Tony-dev/Documents/scraper-challenge/src/utils/delay.ts).
*   Si el servidor retorna un error HTTP **429 (Too Many Requests)** o un error de red, la petición entra en un ciclo de reintentos.
*   **Backoff Exponencial**: El tiempo de espera se duplica en cada intento fallido utilizando la fórmula:
    $$\text{delay} = \text{baseDelay} \times 2^{\text{intento} - 1}$$
*   **Jitter (Variabilidad)**: Añadimos un factor de aleatoriedad (jitter de 0 a 500 ms) para evitar el fenómeno del rebaño (*thundering herd problem*), donde múltiples reintentos sincronizados vuelven a colapsar el servidor.

---

## 🚀 Instalación y Guía de Inicio Rápido

### Requisitos Previos
*   [Node.js](https://nodejs.org/) (versión 18 o superior recomendada).

### Paso 1: Instalar Dependencias
Instala todas las librerías necesarias de desarrollo y ejecución:
```bash
npm install
```

### Paso 2: Ejecutar el Scraper
Inicia el CLI interactivo en la terminal:
```bash
npm start
```

El CLI te guiará con un menú de opciones claras:
```text
==================================================
            OEFA Scraper - Menú de Control        
==================================================
Seleccione la acción a realizar:
1) Fase 1: Extraer metadatos y guardarlos en JSON (Scraping)
2) Fase 2: Descargar los PDFs utilizando archivos JSON existentes
3) Ejecutar flujo completo (Fase 1 + Fase 2)
==================================================
Seleccione una opción (1-3): 
```

---

## 🧪 Pruebas Unitarias (Jest)

Hemos incorporado pruebas unitarias usando **Jest** para garantizar el correcto comportamiento del motor de parseo ante diferentes payloads HTML/XML sin depender de conexiones de red.

Para ejecutar las pruebas del proyecto:
```bash
npm test
```

Esto ejecutará todos los casos de prueba de `OefaParser`:
*   Extracción correcta de ViewState desde HTML estándar.
*   Extracción de ViewState en respuestas parciales AJAX en formato XML de JSF.
*   Parseo correcto de metadatos tabulares (nroResolucion, expediente, materia, etc.).
*   Validación de la extracción del JSON del botón de descarga del PDF.
*   Filtrado correcto de filas vacías o mensajes de error en la tabla.
