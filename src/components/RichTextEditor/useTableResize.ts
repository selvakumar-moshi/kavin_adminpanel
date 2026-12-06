import React, { useEffect, useRef, useState } from 'react';
import {
  MIN_COLUMN_WIDTH,
  applyColumnWidths,
  contentWidthOf,
  measureColumns,
  setRowHeight,
} from '../../utils/richTextTable';

// How close (px) the pointer has to be to a border to grab it
const EDGE = 4;
// How far (px) outside a table the pointer can go and still keep its corner handle (so the handle can be reached)
const HOVER_MARGIN = 16;
// Vertical movement (px) of the corner handle below which row heights are left alone
const ROW_DRAG_THRESHOLD = 3;

type Hit =
  | { kind: 'column'; table: HTMLTableElement; boundary: number }
  | { kind: 'row'; table: HTMLTableElement; row: HTMLTableRowElement };

export interface CornerHandlePosition {
  top: number;
  left: number;
}

interface Options {
  editorRef: React.RefObject<HTMLDivElement | null>;
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  enabled: boolean;
  /** Called once a drag has changed the table, so the new sizes are saved */
  onResized: () => void;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Word-style table resizing for the rich text editor: drag a column border to change the columns either side of it (the
 * right-most border changes the table width), drag a row border to change that row's height, or drag the small square at the
 * bottom-right corner to scale the whole table.
 *
 * Nothing is added to the editable content: borders are found from the pointer position and the corner square lives
 * outside the content, so it is never saved.
 */
export const useTableResize = ({ editorRef, wrapperRef, enabled, onResized }: Options) => {
  const [corner, setCorner] = useState<CornerHandlePosition | null>(null);
  const hoveredTableRef = useRef<HTMLTableElement | null>(null);
  const draggingRef = useRef(false);
  const stopDragRef = useRef<(() => void) | null>(null);

  // A drag still going when the editor goes away is ended
  useEffect(() => () => stopDragRef.current?.(), []);

  const positionCorner = (table: HTMLTableElement | null) => {
    const wrapper = wrapperRef.current;
    if (!table || !wrapper || !table.isConnected) {
      hoveredTableRef.current = null;
      setCorner((current) => (current ? null : current));
      return;
    }
    const tableRect = table.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    const top = Math.round(tableRect.bottom - wrapperRect.top);
    const left = Math.round(tableRect.right - wrapperRect.left);
    setCorner((current) => (current?.top === top && current.left === left ? current : { top, left }));
  };

  // The table under the pointer, or one within `margin` px of it
  const tableNear = (target: EventTarget | null, x: number, y: number, margin: number): HTMLTableElement | null => {
    const editor = editorRef.current;
    if (!editor) return null;
    const underPointer = (target as Element | null)?.closest?.('table');
    if (underPointer instanceof HTMLTableElement && editor.contains(underPointer)) return underPointer;
    return Array.from(editor.querySelectorAll('table')).find((table) => {
      const rect = table.getBoundingClientRect();
      return x >= rect.left - margin && x <= rect.right + margin && y >= rect.top - margin && y <= rect.bottom + margin;
    }) ?? null;
  };

  // The border under the pointer, found from the table's geometry (the pointer can be just outside the table, on its edge)
  const findHit = (target: EventTarget | null, x: number, y: number): Hit | null => {
    const table = tableNear(target, x, y, EDGE);
    if (!table) return null;
    const rect = table.getBoundingClientRect();

    // Column borders are matched against the first row, which decides the columns
    if (y >= rect.top && y <= rect.bottom) {
      const boundary = Array.from(table.rows[0]?.cells ?? []).findIndex(
        (cell) => Math.abs(cell.getBoundingClientRect().right - x) <= EDGE,
      );
      if (boundary >= 0) return { kind: 'column', table, boundary };
    }
    if (x >= rect.left && x <= rect.right) {
      const row = Array.from(table.rows).find((tableRow) => Math.abs(tableRow.getBoundingClientRect().bottom - y) <= EDGE);
      if (row) return { kind: 'row', table, row };
    }
    return null;
  };

  // Follows the pointer on the document until the button is released; `onMove` gets the distance moved
  const runDrag = (table: HTMLTableElement, cursor: string, startX: number, startY: number, onMove: (dx: number, dy: number) => void) => {
    let moved = false;
    draggingRef.current = true;
    document.body.classList.add('rich-text-editor-resizing');
    document.body.style.cursor = cursor;

    const handleMove = (event: MouseEvent) => {
      event.preventDefault();
      moved = true;
      onMove(event.clientX - startX, event.clientY - startY);
      positionCorner(table);
    };
    const stop = () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
      document.body.classList.remove('rich-text-editor-resizing');
      document.body.style.cursor = '';
      draggingRef.current = false;
      stopDragRef.current = null;
    };
    const handleUp = () => {
      stop();
      if (moved) onResized();
    };

    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
    stopDragRef.current = stop;
  };

  const startColumnDrag = (table: HTMLTableElement, boundary: number, x: number, y: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    const contentWidth = contentWidthOf(editor);
    const start = measureColumns(table);
    const isLast = boundary === start.length - 1;

    runDrag(table, 'col-resize', x, y, (dx) => {
      const widths = [...start];
      if (isLast) {
        // The right-hand edge: the last column grows or shrinks, and the table with it (never wider than the text box)
        const others = sum(start) - start[boundary];
        widths[boundary] = clamp(start[boundary] + dx, MIN_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, contentWidth - others));
      } else {
        // A border inside the table: the columns either side share their space, the table keeps its width
        const pair = start[boundary] + start[boundary + 1];
        if (pair < MIN_COLUMN_WIDTH * 2) return;
        widths[boundary] = clamp(start[boundary] + dx, MIN_COLUMN_WIDTH, pair - MIN_COLUMN_WIDTH);
        widths[boundary + 1] = pair - widths[boundary];
      }
      applyColumnWidths(table, widths, contentWidth);
    });
  };

  const startRowDrag = (table: HTMLTableElement, row: HTMLTableRowElement, x: number, y: number) => {
    const startHeight = row.getBoundingClientRect().height;
    runDrag(table, 'row-resize', x, y, (_dx, dy) => setRowHeight(row, startHeight + dy));
  };

  const startCornerDrag = (table: HTMLTableElement, x: number, y: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    const contentWidth = contentWidthOf(editor);
    const startColumns = measureColumns(table);
    const startWidth = sum(startColumns);
    const rows = Array.from(table.rows);
    const startHeights = rows.map((row) => row.getBoundingClientRect().height);
    const startHeight = table.getBoundingClientRect().height;
    if (!(startWidth > 0) || !(startHeight > 0)) return;

    runDrag(table, 'nwse-resize', x, y, (dx, dy) => {
      const width = clamp(startWidth + dx, startColumns.length * MIN_COLUMN_WIDTH, contentWidth);
      const scaleX = width / startWidth;
      applyColumnWidths(table, startColumns.map((column) => column * scaleX), contentWidth);

      if (Math.abs(dy) >= ROW_DRAG_THRESHOLD) {
        const scaleY = Math.max(startHeight + dy, 1) / startHeight;
        rows.forEach((row, index) => setRowHeight(row, startHeights[index] * scaleY));
      }
    });
  };

  // --- Handlers for the editor and the corner square ---

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const editor = editorRef.current;
    if (!enabled || !editor || draggingRef.current) return;

    const hit = findHit(event.target, event.clientX, event.clientY);
    editor.style.cursor = hit ? (hit.kind === 'column' ? 'col-resize' : 'row-resize') : '';

    // Just outside the table the handle stays, so the pointer can reach it
    const table = tableNear(event.target, event.clientX, event.clientY, HOVER_MARGIN);
    hoveredTableRef.current = table;
    positionCorner(table);
  };

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!enabled || event.button !== 0) return;
    const hit = findHit(event.target, event.clientX, event.clientY);
    if (!hit) return;
    // Stops the browser from selecting text while the border is dragged
    event.preventDefault();
    if (hit.kind === 'column') startColumnDrag(hit.table, hit.boundary, event.clientX, event.clientY);
    else startRowDrag(hit.table, hit.row, event.clientX, event.clientY);
  };

  const handleMouseLeave = () => {
    if (draggingRef.current) return;
    if (editorRef.current) editorRef.current.style.cursor = '';
    positionCorner(null);
  };

  const handleCornerMouseDown = (event: React.MouseEvent<HTMLElement>) => {
    const table = hoveredTableRef.current;
    if (!enabled || event.button !== 0 || !table) return;
    event.preventDefault();
    startCornerDrag(table, event.clientX, event.clientY);
  };

  return {
    corner: enabled ? corner : null,
    /** Spread on the editable content */
    contentHandlers: { onMouseMove: handleMouseMove, onMouseDown: handleMouseDown },
    /** Put on the wrapper that holds the content and the corner square */
    onWrapperMouseLeave: handleMouseLeave,
    onCornerMouseDown: handleCornerMouseDown,
  };
};
