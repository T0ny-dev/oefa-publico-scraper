/**
 * @file utils/file.ts
 * @description Utilidades del sistema de archivos para escribir JSONs estructurados y almacenar flujos (streams) de archivos binarios.
 */
import * as fs from 'fs';
import * as path from 'path';

/**
 * Guarda los datos scrapeados en un archivo JSON
 */
export const saveJson = (data: any, filePath: string): void => {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
};

/**
 * Descarga y guarda un archivo (Stream)
 * Retorna una promesa que se resuelve cuando se completa la escritura.
 */
export const saveFileStream = async (stream: any, filePath: string): Promise<void> => {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    
    const writer = fs.createWriteStream(filePath);
    stream.pipe(writer);

    return new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
    });
};
