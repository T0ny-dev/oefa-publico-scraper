/**
 * @file types/index.ts
 * @description Configuración e interfaces de TypeScript utilizadas por los componentes del scraper.
 */

/**
 * Representa la metadata extraída de un documento específico.
 */
export interface DocumentInfo {
    id?: number;
    expediente: string;
    administrado: string;
    materia: string;
    organo: string;
    nroResolucion: string;
    fechaResolucion: string;
    pdfUrl?: string; // JSON que contiene el action y uuid para la descarga del PDF
}

/**
 * Representa los parámetros de identificación y carpetas de un sector.
 */
export interface SectorInfo {
    id: string;
    name: string;
}

/**
 * Opciones de configuración global del scraper.
 */
export interface ScraperOptions {
    baseUrl: string;
    baseOutputDir: string;
    maxRetries: number;
    delayBetweenRequestsMs: number;
}

/**
 * Parámetros para la gestión de reintentos de red.
 */
export interface RetryOptions {
    maxRetries: number;
    baseDelayMs: number;
    onRetry?: (error: any, attempt: number) => void;
}

/**
 * Estructura del estado persistido para reanudar sesiones del scraper.
 */
export interface SectorState {
    phase1_completed: boolean;
    last_first_index: number;
}
