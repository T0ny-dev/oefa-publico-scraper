/**
 * @file utils/http.ts
 * @description Cliente HTTP basado en Axios, configurado con interceptores para cookies de sesión (JSESSIONID) y soporte de reintentos.
 */
import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { withRetry } from './delay';

export class HttpClient {
    private client: AxiosInstance;

    constructor(baseURL: string) {
        this.client = axios.create({
            baseURL,
            withCredentials: true,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'es-US,es;q=0.9,en-US;q=0.8,en;q=0.7,es-419;q=0.6',
            }
        });
        
        // En Node.js axios no maneja automáticamente las cookies. 
        // Usamos un interceptor simple para mantener la cookie JSESSIONID, vital para JSF.
        this.setupCookieInterceptor();
    }

    private setupCookieInterceptor() {
        let cookie = '';
        
        this.client.interceptors.response.use((response) => {
            const setCookie = response.headers['set-cookie'];
            if (setCookie) {
                // Conservamos todas las cookies que nos envíen (principalmente JSESSIONID)
                cookie = setCookie.map(c => c.split(';')[0]).join('; ');
            }
            return response;
        });

        this.client.interceptors.request.use((config) => {
            if (cookie && config.headers) {
                config.headers['Cookie'] = cookie;
            }
            return config;
        });
    }

    public async get<T>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return this.client.get<T>(url, config);
    }

    public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return this.client.post<T>(url, data, config);
    }
    
    /**
     * Realiza una petición POST con mecanismo de reintento para rate limiting (Error 429) u otros fallos.
     */
    public async postWithRetry<T>(
        url: string, 
        data: any, 
        config: AxiosRequestConfig,
        maxRetries: number = 3,
        baseDelayMs: number = 2000
    ): Promise<AxiosResponse<T>> {
        return withRetry(
            () => this.post<T>(url, data, config),
            { maxRetries, baseDelayMs },
            (error, attempt, delayMs) => {
                console.warn(`[HTTP] Error en POST a ${url} (Intento ${attempt}/${maxRetries}). Reintentando en ${Math.round(delayMs)}ms. Status: ${error.response?.status}`);
            }
        );
    }
    
    /**
     * Realiza una petición GET con mecanismo de reintento.
     */
    public async getWithRetry<T>(
        url: string, 
        config: AxiosRequestConfig,
        maxRetries: number = 3,
        baseDelayMs: number = 2000
    ): Promise<AxiosResponse<T>> {
        return withRetry(
            () => this.get<T>(url, config),
            { maxRetries, baseDelayMs },
            (error, attempt, delayMs) => {
                console.warn(`[HTTP] Error en GET a ${url} (Intento ${attempt}/${maxRetries}). Reintentando en ${Math.round(delayMs)}ms. Status: ${error.response?.status}`);
            }
        );
    }
}
