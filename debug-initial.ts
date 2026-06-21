/**
 * @file debug-initial.ts
 * @description Script utilitario para depurar la sesión inicial de JSF, cookies y parámetros del formulario.
 */
import { HttpClient } from './src/utils/http';
import * as fs from 'fs';
import * as cheerio from 'cheerio';

async function run() {
    const http = new HttpClient('https://publico.oefa.gob.pe');
    const res = await http.get<string>('/repdig/consulta/consultaTfa.xhtml');
    
    const $ = cheerio.load(res.data);
    const viewState = $('input[name="javax.faces.ViewState"]').val();
    console.log('ViewState:', viewState);
    
    console.log('--- Form Inputs ---');
    const inputs = $('#listarDetalleInfraccionRAAForm').find('input, select, textarea');
    inputs.each((i, el) => {
        const name = $(el).attr('name');
        const value = $(el).val();
        if (name) {
            console.log(`${name}=${value}`);
        }
    });
}
run();
