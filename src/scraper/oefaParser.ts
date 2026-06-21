/**
 * @file scraper/oefaParser.ts
 * @description Motor de parseo de documentos. Extrae el ViewState de JSF y la metadata de documentos tabulares desde HTML/XML usando Cheerio.
 */
import * as cheerio from 'cheerio';
import { DocumentInfo } from '../types';

/**
 * Clase encargada del análisis del DOM y la extracción de datos de las respuestas del portal de la OEFA.
 */
export class OefaParser {
    /**
     * Extrae el valor de javax.faces.ViewState desde un HTML o una respuesta parcial XML.
     */
    public extractViewState(html: string): string | null {
        const $ = cheerio.load(html);
        const viewStateVal = $('input[name="javax.faces.ViewState"]').val();
        
        if (viewStateVal && typeof viewStateVal === 'string') {
            return viewStateVal;
        }

        const updateNode = $('update[id="javax.faces.ViewState"]').text();
        if (updateNode) {
            return updateNode;
        }

        const match = html.match(/<update id="[^"]*javax\.faces\.ViewState[^"]*"><!\[CDATA\[(.*?)\]\]><\/update>/);
        if (match) {
            return match[1];
        }

        return null;
    }

    /**
     * Parsea la tabla de documentos a partir de la respuesta XML parcial de JSF.
     */
    public parseDocumentsFromHtml(xml: string): DocumentInfo[] {
        const documents: DocumentInfo[] = [];
        
        const match = xml.match(/<update id="listarDetalleInfraccionRAAForm:dt"><!\[CDATA\[(.*?)\]\]><\/update>/s) ||
                      xml.match(/<update id="listarDetalleInfraccionRAAForm:pgLista"><!\[CDATA\[(.*?)\]\]><\/update>/s);
                      
        if (!match) return documents;
        
        const tableHtml = match[1];
        const $ = cheerio.load(`<table><tbody>${tableHtml}</tbody></table>`);
        const rows = $('tr[data-ri]');
        
        rows.each((_, el) => {
            if ($(el).hasClass('ui-datatable-empty-message')) return;
            
            const tds = $(el).find('td');
            if (tds.length < 7) return;
            
            const expediente = $(tds[1]).text().trim();
            const administrado = $(tds[2]).text().trim();
            const materia = $(tds[4]).text().trim();
            const nroResolucion = $(tds[5]).text().trim();
            
            const downloadBtn = $(tds[6]).find('a').first();
            let pdfUrl = '';
            
            if (downloadBtn.length > 0) {
                const onclick = downloadBtn.attr('onclick') || '';
                const matchUuid = onclick.match(/'param_uuid':'([^']+)'/);
                const matchAction = onclick.match(/'(listarDetalleInfraccionRAAForm:dt:\d+:j_idt\d+)'/);
                if (matchUuid && matchAction) {
                    pdfUrl = JSON.stringify({ action: matchAction[1], uuid: matchUuid[1] });
                }
            }
            
            documents.push({
                expediente,
                administrado,
                materia,
                organo: 'TFA',
                nroResolucion,
                fechaResolucion: '',
                pdfUrl
            });
        });
        
        return documents;
    }
}
