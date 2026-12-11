// Table editing for the rich text editor, done directly on the DOM (the browser has no table commands of its own).
// Every helper takes the cell the caret is in and returns the cell the caret should move to (or null).

const EMPTY_CELL_HTML = '<br>';

// A table with a header row; the trailing line gives the caret somewhere to go below the table
export const buildTableHtml = (rows: number, cols: number): string => {
    const row = (tag: 'th' | 'td') => `<tr>${`<${tag}>${EMPTY_CELL_HTML}</${tag}>`.repeat(cols)}</tr>`;
    return `<table><tbody>${row('th')}${row('td').repeat(Math.max(rows - 1, 0))}</tbody></table><div><br></div>`;
};

// The table cell the selection is in, or null when it is outside a table (or outside `editor`)
export const getCurrentCell = (editor: HTMLElement): HTMLTableCellElement | null => {
    const selection = globalThis.getSelection();
    const node = selection?.anchorNode;
    if (!node || !editor.contains(node)) return null;
    const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
    const cell = element?.closest('td, th') as HTMLTableCellElement | null;
    return cell && editor.contains(cell) ? cell : null;
};

export const placeCaretIn = (element: Element | null | undefined) => {
    if (!element) return;
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(true);
    const selection = globalThis.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
};

const createCell = (tag: string) => {
    const cell = document.createElement(tag);
    cell.innerHTML = EMPTY_CELL_HTML;
    return cell as HTMLTableCellElement;
};

const tableOf = (cell: HTMLTableCellElement) => cell.closest('table') as HTMLTableElement;
const rowOf = (cell: HTMLTableCellElement) => cell.parentElement as HTMLTableRowElement;

export const addRowBelow = (cell: HTMLTableCellElement): HTMLTableCellElement => {
    const row = rowOf(cell);
    const newRow = document.createElement('tr');
    Array.from(row.cells).forEach(() => newRow.appendChild(createCell('td')));
    row.after(newRow);
    return newRow.cells[Math.min(cell.cellIndex, newRow.cells.length - 1)];
};

// In a resized table the new column takes half of the column it was added next to, so the table keeps its width
export const addColumnRight = (cell: HTMLTableCellElement): HTMLTableCellElement => {
    const index = cell.cellIndex;
    let target = cell;
    Array.from(tableOf(cell).rows).forEach((row) => {
        const reference = row.cells[index];
        const added = createCell(reference ? reference.tagName.toLowerCase() : 'td');
        if (reference) {
            const width = Number.parseFloat(reference.style.width);
            if (width > 0) {
                reference.style.width = formatPercent(width / 2);
                added.style.width = formatPercent(width / 2);
            }
            reference.after(added);
        } else {
            row.appendChild(added);
        }
        if (row === rowOf(cell)) target = added;
    });
    return target;
};

export const deleteTable = (cell: HTMLTableCellElement): null => {
    tableOf(cell).remove();
    return null;
};

export const deleteRow = (cell: HTMLTableCellElement): HTMLTableCellElement | null => {
    const table = tableOf(cell);
    if (table.rows.length <= 1) return deleteTable(cell);

    const row = rowOf(cell);
    const index = cell.cellIndex;
    const neighbour = (row.nextElementSibling ?? row.previousElementSibling) as HTMLTableRowElement;
    const target = neighbour.cells[Math.min(index, neighbour.cells.length - 1)];
    row.remove();
    return target;
};

export const deleteColumn = (cell: HTMLTableCellElement): HTMLTableCellElement | null => {
    const table = tableOf(cell);
    const index = cell.cellIndex;
    const rowIndex = rowOf(cell).rowIndex;
    Array.from(table.rows).forEach((row) => row.cells[index]?.remove());

    const rowAfter = table.rows[rowIndex];
    if (!rowAfter || rowAfter.cells.length === 0) {
        // That was the last column
        table.remove();
        return null;
    }
    shrinkToRemainingColumns(table);
    return rowAfter.cells[Math.min(index, rowAfter.cells.length - 1)];
};

// --- Resizing (dragging a column border, a row border or the corner of a table) -------------------------------------------
// Sizes are saved as percentages (table width of the text box, column width of the table) so a table drawn on a wide screen
// still fits a phone; only row heights are in pixels.

export const MIN_COLUMN_WIDTH = 40;
export const MIN_ROW_HEIGHT = 24;

const formatPercent = (value: number) => `${Math.round(value * 100) / 100}%`;

export const isTableResized = (table: HTMLTableElement) => Boolean(table.style.width);

// After a column is deleted from a resized table, the table gets narrower by that column and the rest keep their widths
const shrinkToRemainingColumns = (table: HTMLTableElement) => {
    const tableWidth = Number.parseFloat(table.style.width);
    const firstRow = table.rows[0];
    if (!(tableWidth > 0) || !firstRow) return;
    const remaining = Array.from(firstRow.cells).reduce((sum, cell) => sum + (Number.parseFloat(cell.style.width) || 0), 0);
    if (!(remaining > 0) || remaining >= 99.99) return;

    table.style.width = formatPercent(Math.max((tableWidth * remaining) / 100, 1));
    Array.from(table.rows).forEach((row) => {
        Array.from(row.cells).forEach((cell) => {
            const width = Number.parseFloat(cell.style.width);
            if (width > 0) cell.style.width = formatPercent(Math.min((width * 100) / remaining, 100));
        });
    });
};

// The width the text box gives its content (the 100% a table width is measured against)
export const contentWidthOf = (editor: HTMLElement): number => {
    const style = getComputedStyle(editor);
    return editor.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
};

// The columns' current widths in pixels, read from the first row (in a fixed layout that row decides the columns)
export const measureColumns = (table: HTMLTableElement): number[] =>
    Array.from(table.rows[0]?.cells ?? []).map((cell) => cell.getBoundingClientRect().width);

/**
 * Sets the table to `columnWidths` (pixels) as percentages. Every row with the same number of cells as the first row gets
 * the same widths; other rows (merged cells) are left to the layout.
 */
export const applyColumnWidths = (table: HTMLTableElement, columnWidths: number[], contentWidth: number) => {
    const total = columnWidths.reduce((sum, width) => sum + width, 0);
    if (!(total > 0) || !(contentWidth > 0)) return;

    table.style.width = formatPercent(Math.min((total / contentWidth) * 100, 100));
    table.style.tableLayout = 'fixed';
    const percents = columnWidths.map((width) => formatPercent((width / total) * 100));
    Array.from(table.rows).forEach((row) => {
        const matches = row.cells.length === columnWidths.length;
        Array.from(row.cells).forEach((cell, index) => {
            if (matches) cell.style.width = percents[index];
            else cell.style.removeProperty('width');
        });
    });
};

// --- Where a moved table sits across the text box ---------------------------------------------------------------------
// A table moved to a side lets the text flow beside it: on the right half it floats right (text on its left), on the left
// half it floats left (text on its right). Centred, it just sits in the middle with no text beside it. Distances are kept
// as percentages of the text box width, like the table width.

const readPercentStyle = (value: string): number => {
    const percent = Number.parseFloat(value);
    return value.trim().endsWith('%') && percent > 0 ? percent : 0;
};

// Distance (px) from the left of the text box to the table
export const tableOffsetPx = (table: HTMLTableElement, contentWidth: number): number => {
    if (table.style.float === 'right') {
        const tableWidth = table.getBoundingClientRect().width;
        return Math.max(0, contentWidth - tableWidth - (readPercentStyle(table.style.marginRight) / 100) * contentWidth);
    }
    return (readPercentStyle(table.style.marginLeft) / 100) * contentWidth;
};

const clearPlacement = (table: HTMLTableElement) => {
    table.style.removeProperty('float');
    table.style.removeProperty('margin-left');
    table.style.removeProperty('margin-right');
};

// While dragging: only shifted, no text flowing round it yet (so the text doesn't jump under the pointer)
export const previewTableOffset = (table: HTMLTableElement, offsetPx: number, contentWidth: number) => {
    clearPlacement(table);
    if (offsetPx >= 0.5 && contentWidth > 0) table.style.marginLeft = formatPercent(Math.min((offsetPx / contentWidth) * 100, 99));
};

// After the drop: `centred` keeps it in the middle without text beside it
export const applyTablePlacement = (table: HTMLTableElement, offsetPx: number, contentWidth: number, centred: boolean) => {
    clearPlacement(table);
    if (!(contentWidth > 0) || offsetPx < 0.5) return;
    const tableWidth = table.getBoundingClientRect().width;
    const rightGap = Math.max(0, contentWidth - offsetPx - tableWidth);
    if (centred) {
        table.style.marginLeft = formatPercent(Math.min((offsetPx / contentWidth) * 100, 99));
    } else if (offsetPx + tableWidth / 2 > contentWidth / 2) {
        table.style.float = 'right';
        if (rightGap >= 0.5) table.style.marginRight = formatPercent(Math.min((rightGap / contentWidth) * 100, 99));
    } else {
        table.style.float = 'left';
        table.style.marginLeft = formatPercent(Math.min((offsetPx / contentWidth) * 100, 99));
    }
};

// The widest the table can be: the text box, less the room on the side it was moved away from
export const availableTableWidth = (table: HTMLTableElement, contentWidth: number): number =>
    contentWidth * (1 - (readPercentStyle(table.style.marginLeft) + readPercentStyle(table.style.marginRight)) / 100);

export const setRowHeight = (row: HTMLTableRowElement, height: number) => {
    row.style.height = `${Math.round(Math.max(height, MIN_ROW_HEIGHT))}px`;
};

// Tab / Shift+Tab: the next / previous cell in reading order, or null at the ends
export const adjacentCell = (cell: HTMLTableCellElement, backwards: boolean): HTMLTableCellElement | null => {
    const cells = Array.from(tableOf(cell).querySelectorAll('td, th')) as HTMLTableCellElement[];
    return cells[cells.indexOf(cell) + (backwards ? -1 : 1)] ?? null;
};
