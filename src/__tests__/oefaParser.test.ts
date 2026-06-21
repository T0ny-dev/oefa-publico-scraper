import { OefaParser } from '../scraper/oefaParser';
import { DocumentInfo } from '../types';

describe('OefaParser', () => {
    let parser: OefaParser;

    beforeEach(() => {
        parser = new OefaParser();
    });

    describe('extractViewState', () => {
        it('should extract ViewState from standard HTML input element', () => {
            const html = `
                <html>
                    <body>
                        <form id="someForm">
                            <input type="hidden" name="javax.faces.ViewState" value="test-view-state-123" />
                        </form>
                    </body>
                </html>
            `;
            const result = parser.extractViewState(html);
            expect(result).toBe('test-view-state-123');
        });

        it('should extract ViewState from JSF partial XML update node', () => {
            const xml = `
                <?xml version="1.0" encoding="UTF-8"?>
                <partial-response>
                    <changes>
                        <update id="javax.faces.ViewState"><![CDATA[xml-view-state-456]]></update>
                    </changes>
                </partial-response>
            `;
            const result = parser.extractViewState(xml);
            expect(result).toBe('xml-view-state-456');
        });

        it('should return null if ViewState is not present', () => {
            const html = `<html><body>No viewstate here</body></html>`;
            const result = parser.extractViewState(html);
            expect(result).toBeNull();
        });
    });

    describe('parseDocumentsFromHtml', () => {
        it('should parse documents correctly from partial XML update response', () => {
            const xml = `
                <?xml version="1.0" encoding="UTF-8"?>
                <partial-response>
                    <changes>
                        <update id="listarDetalleInfraccionRAAForm:dt"><![CDATA[
                            <tr data-ri="0" class="ui-widget-content ui-datatable-even">
                                <td>1</td>
                                <td>EXP-001/2026</td>
                                <td>Compañía Minera S.A.</td>
                                <td>Minería</td>
                                <td>Incumplimiento de límites</td>
                                <td>Res N° 0123-2026/OEFA-TFA</td>
                                <td>
                                    <a href="#" onclick="PrimeFaces.ab({s:&quot;listarDetalleInfraccionRAAForm:dt:0:j_idt100&quot;,f:&quot;listarDetalleInfraccionRAAForm&quot;,p:&quot;listarDetalleInfraccionRAAForm:dt:0:j_idt100&quot;});PrimeFaces.ab({s:'listarDetalleInfraccionRAAForm:dt:0:j_idt102',f:'listarDetalleInfraccionRAAForm',p:'listarDetalleInfraccionRAAForm:dt:0:j_idt102',params:{'param_uuid':'uuid-abc-123'}});return false;">PDF</a>
                                </td>
                            </tr>
                        ]]></update>
                    </changes>
                </partial-response>
            `;

            const result = parser.parseDocumentsFromHtml(xml);
            expect(result).toHaveLength(1);
            expect(result[0]).toEqual({
                expediente: 'EXP-001/2026',
                administrado: 'Compañía Minera S.A.',
                materia: 'Incumplimiento de límites',
                organo: 'TFA',
                nroResolucion: 'Res N° 0123-2026/OEFA-TFA',
                fechaResolucion: '',
                pdfUrl: '{"action":"listarDetalleInfraccionRAAForm:dt:0:j_idt102","uuid":"uuid-abc-123"}'
            });
        });

        it('should return empty list if table is empty or missing update node', () => {
            const xml = `
                <?xml version="1.0" encoding="UTF-8"?>
                <partial-response>
                    <changes>
                        <update id="someOtherNode"><![CDATA[hello world]]></update>
                    </changes>
                </partial-response>
            `;
            const result = parser.parseDocumentsFromHtml(xml);
            expect(result).toEqual([]);
        });

        it('should skip rows with ui-datatable-empty-message class', () => {
            const xml = `
                <?xml version="1.0" encoding="UTF-8"?>
                <partial-response>
                    <changes>
                        <update id="listarDetalleInfraccionRAAForm:dt"><![CDATA[
                            <tr class="ui-datatable-empty-message">
                                <td colspan="7">No se encontraron registros.</td>
                            </tr>
                        ]]></update>
                    </changes>
                </partial-response>
            `;
            const result = parser.parseDocumentsFromHtml(xml);
            expect(result).toEqual([]);
        });
    });
});
