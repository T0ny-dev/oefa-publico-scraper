/**
 * @file utils/delay.ts
 * @description Utilidades de tiempo que incluyen pausas (sleep) y reintentos de operaciones con backoff exponencial.
 */

/**
 * Espera un tiempo determinado (Promise based delay)
 * @param ms Milisegundos a esperar
 */
export const sleep = (ms: number): Promise<void> => {
    return new Promise((resolve) => setTimeout(resolve, ms));
};

/**
 * Ejecuta una función con retraso (backoff exponencial) en caso de fallos.
 * Útil para manejar errores 429 (Too Many Requests).
 */
export const withRetry = async <T>(
    operation: () => Promise<T>,
    options: { maxRetries: number; baseDelayMs: number },
    onRetry?: (error: any, attempt: number, delayMs: number) => void
): Promise<T> => {
    let attempt = 0;

    while (attempt < options.maxRetries) {
        try {
            return await operation();
        } catch (error: any) {
            attempt++;
            
            // Si el error es 429 o si es una excepción de red, evaluamos el reintento.
            // (Axios throws en status codes >= 400 por defecto)
            const isRateLimit = error.response && error.response.status === 429;
            const isTimeoutOrNetworkError = error.code === 'ECONNABORTED' || error.message.includes('Network Error');
            
            if (!isRateLimit && !isTimeoutOrNetworkError && attempt >= options.maxRetries) {
                // Lanzamos el error si no es de límite de tasa ni red y ya superamos los intentos
                throw error;
            }

            if (attempt >= options.maxRetries) {
                throw error; // Superamos intentos máximos incluso para 429
            }

            // Calculamos backoff exponencial con un pequeño factor de variabilidad (jitter)
            const jitter = Math.random() * 500;
            const delayMs = options.baseDelayMs * Math.pow(2, attempt - 1) + jitter;
            
            if (onRetry) {
                onRetry(error, attempt, delayMs);
            }
            
            await sleep(delayMs);
        }
    }
    
    throw new Error('Unreachable');
};
