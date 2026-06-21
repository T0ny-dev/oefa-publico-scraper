/**
 * @file scraper/oefaSession.ts
 * @description Gestión de sesión de red. Establece cookies, realiza búsquedas, gestiona paginaciones y solicita la descarga de PDFs.
 */
import { HttpClient } from '../utils/http';
import { ScraperOptions } from '../types';
import { OefaParser } from './oefaParser';
import { sleep } from '../utils/delay';

/**
 * Administra la sesión HTTP, cabeceras, payloads y el token ViewState de JSF para el scraper.
 */
export class OefaSession {
    private http: HttpClient;
    private options: ScraperOptions;
    private parser: OefaParser;
    private viewState: string = '';

    constructor(options: ScraperOptions, parser: OefaParser) {
        this.options = options;
        this.http = new HttpClient(options.baseUrl);
        this.parser = parser;
    }

    /**
     * Obtiene el token de ViewState actual.
     */
    public getViewState(): string {
        return this.viewState;
    }

    /**
     * Carga la página inicial para establecer la sesión (cookies) y obtener el ViewState inicial.
     */
    public async fetchInitialPage(): Promise<void> {
        const response = await this.http.getWithRetry<string>(
            '/repdig/consulta/consultaTfa.xhtml',
            {},
            this.options.maxRetries,
            this.options.delayBetweenRequestsMs
        );
        this.updateViewState(response.data);
    }

    /**
     * Realiza el POST de búsqueda inicial para el sector especificado.
     */
    public async performSearch(sectorId: string): Promise<string> {
        const params = new URLSearchParams();
        params.append('javax.faces.partial.ajax', 'true');
        params.append('javax.faces.source', 'listarDetalleInfraccionRAAForm:btnBuscar');
        params.append('javax.faces.partial.execute', '@all');
        params.append('javax.faces.partial.render', 'listarDetalleInfraccionRAAForm:pgLista listarDetalleInfraccionRAAForm:txtNroexp listarDetalleInfraccionRAAForm:btnBuscar listarDetalleInfraccionRAAForm:btnBuscar');
        params.append('listarDetalleInfraccionRAAForm:btnBuscar', 'listarDetalleInfraccionRAAForm:btnBuscar');
        params.append('listarDetalleInfraccionRAAForm', 'listarDetalleInfraccionRAAForm');
        params.append('listarDetalleInfraccionRAAForm:txtNroexp', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt21', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt25', '');
        params.append('listarDetalleInfraccionRAAForm:idsector', sectorId);
        params.append('listarDetalleInfraccionRAAForm:j_idt34', '');
        params.append('listarDetalleInfraccionRAAForm:dt_scrollState', '0,0');
        params.append('javax.faces.ViewState', this.viewState);

        const response = await this.http.postWithRetry<string>(
            '/repdig/consulta/consultaTfa.xhtml',
            params.toString(),
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Faces-Request': 'partial/ajax',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            },
            this.options.maxRetries,
            this.options.delayBetweenRequestsMs
        );
        
        this.updateViewState(response.data);
        await sleep(this.options.delayBetweenRequestsMs);
        return response.data;
    }

    /**
     * Obtiene los registros de una página de sector usando un índice de desplazamiento.
     */
    public async fetchPage(first: number, sectorId: string): Promise<string> {
        const params = new URLSearchParams();
        params.append('javax.faces.partial.ajax', 'true');
        params.append('javax.faces.source', 'listarDetalleInfraccionRAAForm:dt');
        params.append('javax.faces.partial.execute', 'listarDetalleInfraccionRAAForm:dt');
        params.append('javax.faces.partial.render', 'listarDetalleInfraccionRAAForm:dt');
        params.append('listarDetalleInfraccionRAAForm:dt', 'listarDetalleInfraccionRAAForm:dt');
        params.append('listarDetalleInfraccionRAAForm:dt_pagination', 'true');
        params.append('listarDetalleInfraccionRAAForm:dt_first', first.toString());
        params.append('listarDetalleInfraccionRAAForm:dt_rows', '10');
        params.append('listarDetalleInfraccionRAAForm:dt_skipChildren', 'true');
        params.append('listarDetalleInfraccionRAAForm:dt_encodeFeature', 'true');
        params.append('listarDetalleInfraccionRAAForm', 'listarDetalleInfraccionRAAForm');
        params.append('listarDetalleInfraccionRAAForm:txtNroexp', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt21', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt25', '');
        params.append('listarDetalleInfraccionRAAForm:idsector', sectorId);
        params.append('listarDetalleInfraccionRAAForm:j_idt34', '');
        params.append('listarDetalleInfraccionRAAForm:dt_scrollState', '0,0');
        params.append('javax.faces.ViewState', this.viewState);

        const response = await this.http.postWithRetry<string>(
            '/repdig/consulta/consultaTfa.xhtml',
            params.toString(),
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Faces-Request': 'partial/ajax',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            },
            this.options.maxRetries,
            this.options.delayBetweenRequestsMs
        );
        
        this.updateViewState(response.data);
        return response.data;
    }

    /**
     * Ejecuta el POST para la descarga de un PDF y devuelve el flujo de respuesta binario.
     */
    public async downloadPdfStream(action: string, uuid: string): Promise<any> {
        const params = new URLSearchParams();
        params.append('listarDetalleInfraccionRAAForm', 'listarDetalleInfraccionRAAForm');
        params.append('listarDetalleInfraccionRAAForm:txtNroexp', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt21', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt25', '');
        params.append('listarDetalleInfraccionRAAForm:idsector', '');
        params.append('listarDetalleInfraccionRAAForm:j_idt34', '');
        params.append('listarDetalleInfraccionRAAForm:dt_scrollState', '0,0');
        params.append(action, action);
        params.append('param_uuid', uuid);
        params.append('javax.faces.ViewState', this.viewState);

        const response = await this.http.postWithRetry<any>(
            '/repdig/consulta/consultaTfa.xhtml',
            params.toString(),
            {
                responseType: 'stream',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
                }
            },
            this.options.maxRetries,
            this.options.delayBetweenRequestsMs
        );
        return response.data;
    }

    private updateViewState(html: string): void {
        const state = this.parser.extractViewState(html);
        if (state) {
            this.viewState = state;
        }
    }
}
