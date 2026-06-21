/**
 * @file scraper/oefaPersistence.ts
 * @description Operaciones en el sistema de archivos local. Maneja la serialización de JSONs, registro del estado y almacenamiento de PDFs.
 */
import * as fs from 'fs';
import * as path from 'path';
import { DocumentInfo, SectorState } from '../types';
import { saveJson, saveFileStream } from '../utils/file';

/**
 * Gestiona la persistencia en disco de los metadatos y documentos PDF descargados.
 */
export class OefaPersistence {
    private baseOutputDir: string;

    constructor(baseOutputDir: string) {
        this.baseOutputDir = baseOutputDir;
    }

    /**
     * Obtiene la ruta absoluta de la carpeta de un sector.
     */
    public getSectorDir(sectorName: string): string {
        return path.join(this.baseOutputDir, sectorName);
    }

    /**
     * Obtiene la ruta del archivo state.json de un sector.
     */
    public getStatePath(sectorName: string): string {
        return path.join(this.getSectorDir(sectorName), 'state.json');
    }

    /**
     * Obtiene la ruta del archivo documents.json de un sector.
     */
    public getDocumentsPath(sectorName: string): string {
        return path.join(this.getSectorDir(sectorName), 'documents.json');
    }

    /**
     * Obtiene la ruta de la carpeta pdfs de un sector.
     */
    public getPdfsDir(sectorName: string): string {
        return path.join(this.getSectorDir(sectorName), 'pdfs');
    }

    /**
     * Carga el estado SectorState guardado en state.json si existe.
     */
    public loadState(sectorName: string): SectorState | null {
        const filePath = this.getStatePath(sectorName);
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
        return null;
    }

    /**
     * Guarda el estado SectorState actual en state.json.
     */
    public saveState(sectorName: string, state: SectorState): void {
        saveJson(state, this.getStatePath(sectorName));
    }

    /**
     * Elimina el archivo state.json de un sector.
     */
    public clearState(sectorName: string): void {
        const filePath = this.getStatePath(sectorName);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }

    /**
     * Carga los documentos previamente guardados en documents.json.
     */
    public loadDocuments(sectorName: string): DocumentInfo[] {
        const filePath = this.getDocumentsPath(sectorName);
        if (fs.existsSync(filePath)) {
            return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        }
        return [];
    }

    /**
     * Guarda la lista de documentos en el archivo documents.json del sector.
     */
    public saveDocuments(sectorName: string, documents: DocumentInfo[]): void {
        saveJson(documents, this.getDocumentsPath(sectorName));
    }

    /**
     * Elimina el archivo documents.json de un sector.
     */
    public clearDocuments(sectorName: string): void {
        const filePath = this.getDocumentsPath(sectorName);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }

    /**
     * Asegura que la carpeta de PDFs del sector exista en el disco.
     */
    public ensurePdfsDir(sectorName: string): void {
        const dir = this.getPdfsDir(sectorName);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    /**
     * Almacena un flujo (stream) binario en la ruta del archivo PDF especificado.
     */
    public savePdf(stream: any, filePath: string): Promise<void> {
        return saveFileStream(stream, filePath);
    }
}
