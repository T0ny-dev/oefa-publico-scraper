/**
 * @file index.ts
 * @description Punto de entrada de la aplicación. Muestra el menú interactivo en consola para seleccionar la fase y controlar la reanudación del estado.
 */
import { OefaScraper } from './scraper/oefaScraper';
import * as path from 'path';
import * as readline from 'readline';
import * as fs from 'fs';

function askQuestion(query: string): Promise<string> {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
    return new Promise((resolve) => rl.question(query, (ans) => {
        rl.close();
        resolve(ans.trim());
    }));
}

async function main() {
    const baseOutputDir = path.join(__dirname, '..', 'output');
    const scraper = new OefaScraper({
        baseUrl: 'https://publico.oefa.gob.pe',
        baseOutputDir,
        maxRetries: 3,
        delayBetweenRequestsMs: 2000
    });

    console.log('==================================================');
    console.log('            OEFA Scraper - Menú de Control        ');
    console.log('==================================================');
    console.log('Seleccione la acción a realizar:');
    console.log('1) Fase 1: Extraer metadatos y guardarlos en JSON (Scraping)');
    console.log('2) Fase 2: Descargar los PDFs utilizando archivos JSON existentes');
    console.log('3) Ejecutar flujo completo (Fase 1 + Fase 2)');
    console.log('==================================================');

    let option = '';
    while (true) {
        option = await askQuestion('Seleccione una opción (1-3): ');
        if (option === '1' || option === '2' || option === '3') {
            break;
        }
        console.log('Opción inválida. Por favor, introduzca 1, 2 o 3.');
    }

    if (option === '1' || option === '3') {
        // Verificar si existe algún estado previo
        let hasPreviousState = false;
        const SECTORS = ['MINERIA', 'ELECTRICIDAD', 'HIDROCARBUROS', 'PESQUERIA', 'INDUSTRIA'];
        for (const sectorName of SECTORS) {
            const statePath = path.join(baseOutputDir, sectorName, 'state.json');
            if (fs.existsSync(statePath)) {
                hasPreviousState = true;
                break;
            }
        }

        let resume = true;
        if (hasPreviousState) {
            console.log('\nSe detectó un estado de raspado anterior.');
            while (true) {
                const answer = await askQuestion('¿Desea reanudar el raspado desde el último índice? (s/n): ');
                const normalized = answer.toLowerCase();
                if (normalized === 's' || normalized === 'si' || normalized === 'sí') {
                    resume = true;
                    break;
                } else if (normalized === 'n' || normalized === 'no') {
                    resume = false;
                    break;
                }
                console.log('Por favor, responda "s" (sí) o "n" (no).');
            }
        }

        if (option === '1') {
            await scraper.runPhase1(resume);
        } else {
            await scraper.runPhase1(resume);
            await scraper.runPhase2();
        }
    } else if (option === '2') {
        await scraper.runPhase2();
    }

    console.log('\nProceso finalizado.');
}

main().catch(console.error);
