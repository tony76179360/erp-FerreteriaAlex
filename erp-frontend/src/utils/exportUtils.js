import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';

export const exportToPDF = (title, columns, data, filename = 'reporte.pdf') => {
    const doc = new jsPDF();
    doc.text(title, 14, 15);
    
    const tableData = data.map(row => columns.map(col => row[col.key] || ''));
    const headers = columns.map(col => col.label);

    doc.autoTable({
        head: [headers],
        body: tableData,
        startY: 20,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [41, 128, 185] }
    });

    doc.save(filename);
};

export const exportToExcel = (data, filename = 'reporte.xlsx') => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
    XLSX.writeFile(wb, filename);
};
