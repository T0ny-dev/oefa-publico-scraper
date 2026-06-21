/**
 * @file scraper/oefaScraper.ts
 * @description Servicio de orquestación del scraper. Combina los servicios de parseo, sesión y persistencia para ejecutar los procedimientos de la Fase 1 y la Fase 2.
 */
import * as fs from 'fs';
import * as path from 'path';
import { DocumentInfo, ScraperOptions, SectorInfo, SectorState } from '../types';
import { OefaParser } from './oefaParser';
import { OefaSession } from './oefaSession';
import { OefaPersistence } from './oefaPersistence';
import { sleep } from '../utils/delay';

/**
 * Orquestador de alto nivel que coordina la extracción de metadatos y la descarga de PDFs
 * a través de los servicios de parser, sesión y persistencia.
 */
export class OefaScraper {
    private options: ScraperOptions;
    private parser: OefaParser;
    private persistence: OefaPersistence;

    private readonly SECTORS: SectorInfo[] = [
        { id: '1', name: 'MINERIA' },
        { id: '2', name: 'ELECTRICIDAD' },
        { id: '3', name: 'HIDROCARBUROS' },
        { id: '8', name: 'PESQUERIA' },
        { id: '9', name: 'INDUSTRIA' },
    ];

    constructor(options: ScraperOptions) {
        this.options = options;
        this.parser = new OefaParser();
        this.persistence = new OefaPersistence(options.baseOutputDir);
    }

    /**
     * Ejecuta secuencialmente tanto la fase de extracción de metadatos como la de descarga de PDFs.
     */
    public async runForAllSectors(): Promise<void> {
        console.log('Iniciando scraper completo (Fase 1 y Fase 2)...');
        await this.runPhase1(true);
        await this.runPhase2();
    }

    /**
     * Fase 1: Extrae los metadatos de los documentos y los guarda en documents.json.
     * Soporta la reanudación del estado a través de state.json.
     */
    public async runPhase1(resume: boolean = true): Promise<void> {
        console.log('\n--- FASE 1: Extracción de Metadata ---');
        
        for (const sector of this.SECTORS) {
            console.log(`\n==============================================`);
            console.log(` Procesando metadata para sector: ${sector.name} `);
            console.log(`==============================================`);
            
            let startFirst = 0;
            let existingDocuments: DocumentInfo[] = [];
            
            const state = this.persistence.loadState(sector.name);
            const documentsExist = fs.existsSync(this.persistence.getDocumentsPath(sector.name));
            
            if (resume && state && documentsExist) {
                if (state.phase1_completed) {
                    console.log(`=> El sector ${sector.name} ya fue completado previamente en la Fase 1. Saltando.`);
                    continue;
                }
                startFirst = state.last_first_index || 0;
                existingDocuments = this.persistence.loadDocuments(sector.name);
                console.log(`=> Reanudando sector ${sector.name} desde la página con índice ${startFirst}. Documentos ya cargados: ${existingDocuments.length}`);
            } else if (!resume) {
                this.persistence.clearState(sector.name);
                this.persistence.clearDocuments(sector.name);
            }
            
            try {
                // Crea una sesión nueva para este sector
                const sectorSession = new OefaSession(this.options, this.parser);
                await sectorSession.fetchInitialPage();
                const firstHtml = await sectorSession.performSearch(sector.id);
                
                const documents = await this.scrapeAllPages(sector, sectorSession, firstHtml, startFirst, existingDocuments);
                
                if (documents.length > 0) {
                    this.persistence.saveDocuments(sector.name, documents);
                    console.log(`=> Guardados ${documents.length} documentos para ${sector.name}`);
                } else {
                    console.log(`=> No se encontraron documentos para el sector ${sector.name}`);
                }
            } catch (error) {
                console.error(`Error crítico durante Fase 1 para el sector ${sector.name}:`, error);
            }
        }
    }

    /**
     * Fase 2: Lee documents.json y descarga los archivos PDF asociados.
     * Descarga archivos de forma incremental (omite los que ya existen).
     */
    public async runPhase2(): Promise<void> {
        console.log('\n--- FASE 2: Descarga de PDFs ---');
        
        for (const sector of this.SECTORS) {
            const jsonPath = this.persistence.getDocumentsPath(sector.name);
            const pdfsDir = this.persistence.getPdfsDir(sector.name);
            
            if (fs.existsSync(jsonPath)) {
                console.log(`\nDescargando PDFs para el sector: ${sector.name}...`);
                const documents = this.persistence.loadDocuments(sector.name);
                
                try {
                    console.log(`Inicializando sesión y búsqueda para sector ${sector.name} en Fase 2...`);
                    const sectorSession = new OefaSession(this.options, this.parser);
                    await sectorSession.fetchInitialPage();
                    await sectorSession.performSearch(sector.id);
                    
                    await this.downloadPdfs(sector, sectorSession, documents, pdfsDir);
                } catch (error: any) {
                    console.error(`Error al inicializar sesión o descargar PDFs para ${sector.name}:`, error.message);
                }
            } else {
                console.log(`=> No existe el archivo JSON para el sector ${sector.name} en ${jsonPath}. Saltando descarga.`);
            }
        }
    }

    /**
     * Scrapea todas las páginas de un sector comenzando desde un índice de desplazamiento dado.
     */
    private async scrapeAllPages(
        sector: SectorInfo, 
        sectorSession: OefaSession,
        firstHtml: string, 
        startFirst: number, 
        existingDocuments: DocumentInfo[]
    ): Promise<DocumentInfo[]> {
        const allDocuments: DocumentInfo[] = [...existingDocuments];
        let first = startFirst;
        let hasMore = true;
        let html = firstHtml;

        if (first > 0) {
            console.log(`Reanudando: Obteniendo registros desde el índice de página ${first}...`);
            html = await sectorSession.fetchPage(first, sector.id);
        }

        while (hasMore) {
            console.log(`Analizando registros desde el índice ${first}...`);
            const docsInPage = this.parser.parseDocumentsFromHtml(html);
            
            if (docsInPage.length === 0) {
                console.log(`No se encontraron más registros. Paginación finalizada.`);
                
                // Escribe el HTML de depuración de la página
                fs.writeFileSync(path.join(this.persistence.getSectorDir(sector.name), `${sector.name}_debug_page_${first}.xml`), html);
                hasMore = false;
                
                this.persistence.saveState(sector.name, { phase1_completed: true, last_first_index: first });
            } else {
                for (const doc of docsInPage) {
                    if (!allDocuments.some(d => d.expediente === doc.expediente && d.nroResolucion === doc.nroResolucion)) {
                        allDocuments.push(doc);
                    }
                }

                allDocuments.forEach((doc, index) => {
                    doc.id = index + 1;
                });
                
                this.persistence.saveDocuments(sector.name, allDocuments);
                this.persistence.saveState(sector.name, { phase1_completed: false, last_first_index: first });

                first += 10;
                console.log(`Pidiendo registros desde el índice ${first}...`);
                await sleep(this.options.delayBetweenRequestsMs);
                html = await sectorSession.fetchPage(first, sector.id);
            }
        }
        
        allDocuments.forEach((doc, index) => {
            doc.id = index + 1;
        });
        
        return allDocuments;
    }

    /**
     * Itera la lista de documentos y descarga los PDFs usando la sesión HTTP activa.
     */
    private async downloadPdfs(
        sector: SectorInfo,
        sectorSession: OefaSession,
        documents: DocumentInfo[], 
        pdfsDir: string
    ): Promise<void> {
        this.persistence.ensurePdfsDir(sector.name);

        for (const doc of documents) {
            if (!doc.pdfUrl || !doc.pdfUrl.startsWith('{')) continue;
            
            const pdfData = JSON.parse(doc.pdfUrl);
            const safeExpediente = doc.expediente.replace(/[\/\\:\*\?"<>\|]/g, '_').replace(/[\r\n\t]+/g, ' ').trim();
            const safeAdministrado = doc.administrado.replace(/[\/\\:\*\?"<>\|]/g, '_').replace(/[\r\n\t]+/g, ' ').trim();
            const fileName = `${safeExpediente} - ${safeAdministrado}.pdf`;
            const filePath = path.join(pdfsDir, fileName);
            
            if (fs.existsSync(filePath)) {
                console.log(`PDF ya descargado (Skip): ${fileName}`);
                continue;
            }
            
            console.log(`Descargando PDF: ${fileName} ...`);
            
            try {
                const stream = await sectorSession.downloadPdfStream(pdfData.action, pdfData.uuid);
                await this.persistence.savePdf(stream, filePath);
                console.log(`  └─ Exito: ${fileName}`);
            } catch (err: any) {
                console.error(`  └─ Falló la descarga: ${fileName}`, err.message);
            }
            
            await sleep(this.options.delayBetweenRequestsMs);
        }
    }
}
