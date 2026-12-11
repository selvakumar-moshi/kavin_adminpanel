import React, { useEffect, useRef, useState } from 'react';
import {
  MIN_COLUMN_WIDTH,
  applyColumnWidths,
  availableTableWidth,
  contentWidthOf,
  measureColumns,
  applyTablePlacement,
  previewTableOffset,
  setRowHeight,
  tableOffsetPx,
} from '../../utils/richTextTable';

// How close (px) the pointer has to be to a border to grab it
const EDGE = 4;
// How far (px) outside a table the pointer can go and still keep its corner handle (so the handle can be reached)
const HOVER_MARGIN = 16;
// Vertical movement (px) of the corner handle below which only the horizontal movement decides the scale
const ROW_DRAG_THRESHOLD = 3;

type Hit =
  | { kind: 'column'; table: HTMLTableElement; boundary: number }
  | { kind: 'row'; table: HTMLTableElement; row: HTMLTableRowElement };

export interface CornerHandlePosition {
  top: number;
  left: number;
}

// The two handles of a hovered table: the resize square (bottom-right) and the move handle (top-left)
interface TableHandles {
  corner: CornerHandlePosition;
  move: CornerHandlePosition;
}

// Where a moved table will land, shown as a line across the text box
export interface DropIndicator {
  top: number;
  left: number;
  width: number;
}

// Size (px) of the move handle; it sits just outside the table's top-left corner
export const MOVE_HANDLE_SIZE = 14;
// Pointer travel (px) before a press on the move handle becomes a drag
const MOVE_DRAG_THRESHOLD = 3;
// A moved table this close (px) to the left edge, the centre or the right edge snaps to it
const MOVE_SNAP = 10;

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
  const [handles, setHandles] = useState<TableHandles | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator | null>(null);
  const hoveredTableRef = useRef<HTMLTableElement | null>(null);
  const draggingRef = useRef(false);
  const stopDragRef = useRef<(() => void) | null>(null);

  // A drag still going when the editor goes away is ended
  useEffect(() => () => stopDragRef.current?.(), []);

  const positionCorner = (table: HTMLTableElement | null) => {
    const wrapper = wrapperRef.current;
    if (!table || !wrapper || !table.isConnected) {
      hoveredTableRef.current = null;
      setHandles((current) => (current ? null : current));
      return;
    }
    const tableRect = table.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    const corner = { top: Math.round(tableRect.bottom - wrapperRect.top), left: Math.round(tableRect.right - wrapperRect.left) };
    const move = {
      top: Math.round(tableRect.top - wrapperRect.top) - MOVE_HANDLE_SIZE,
      left: Math.round(tableRect.left - wrapperRect.left) - MOVE_HANDLE_SIZE,
    };
    setHandles((current) =>
      current && current.corner.top === corner.top && current.corner.left === corner.left && current.move.top === move.top && current.move.left === move.left
        ? current
        : { corner, move },
    );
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
        // (a table moved in from the left has that much less room)
        const others = sum(start) - start[boundary];
        widths[boundary] = clamp(start[boundary] + dx, MIN_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, availableTableWidth(table, contentWidth) - others));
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

    // Like Word: one scale for both sides, so the table keeps its shape. It follows whichever way the pointer moved
    // further (in proportion to the table's size), so a mostly-down drag still grows the table.
    const minScale = (startColumns.length * MIN_COLUMN_WIDTH) / startWidth;
    runDrag(table, 'nwse-resize', x, y, (dx, dy) => {
      const scaleFromX = (startWidth + dx) / startWidth;
      const scaleFromY = Math.abs(dy) >= ROW_DRAG_THRESHOLD ? (startHeight + dy) / startHeight : 1;
      const scale = Math.max(minScale, Math.abs(scaleFromY - 1) > Math.abs(scaleFromX - 1) ? scaleFromY : scaleFromX);

      // The width can't pass the text box (less the room a moved table was moved in by); the height still follows the drag
      const width = clamp(startWidth * scale, startColumns.length * MIN_COLUMN_WIDTH, Math.max(startColumns.length * MIN_COLUMN_WIDTH, availableTableWidth(table, contentWidth)));
      applyColumnWidths(table, startColumns.map((column) => column * (width / startWidth)), contentWidth);
      rows.forEach((row, index) => setRowHeight(row, startHeights[index] * scale));
    });
  };

  // --- Moving a table (the handle at its top-left corner) ---

  // What actually moves: the table, or the block around it when that block holds nothing else (eg. a pasted <div><table>)
  const movableNodeOf = (table: HTMLTableElement, editor: HTMLElement): HTMLElement => {
    let node: HTMLElement = table;
    while (node.parentElement && node.parentElement !== editor) {
      const parent: HTMLElement = node.parentElement;
      if (parent.closest('table')) break; // a table inside a table cell moves on its own
      if ((parent.textContent || '').trim() !== (table.textContent || '').trim()) break;
      node = parent;
    }
    return node;
  };

  // The top-level block the table should go before (null: the end), from the pointer's height
  const findDropTarget = (editor: HTMLElement, moving: HTMLElement, y: number) => {
    const blocks = Array.from(editor.children).filter(
      (block): block is HTMLElement => block instanceof HTMLElement && block !== moving && !block.contains(moving),
    );
    const before = blocks.find((block) => {
      const rect = block.getBoundingClientRect();
      return y < rect.top + rect.height / 2;
    }) ?? null;
    return { before, last: blocks[blocks.length - 1] ?? null };
  };

  const startMoveDrag = (table: HTMLTableElement, startX: number, startY: number) => {
    const editor = editorRef.current;
    const wrapper = wrapperRef.current;
    if (!editor || !wrapper) return;
    const moving = movableNodeOf(table, editor);
    let dragging = false;
    let target: { before: HTMLElement | null; last: HTMLElement | null } | null = null;

    // Left / right: the table slides inside the text box as the pointer moves, kept as its distance from the left edge
    const contentWidth = contentWidthOf(editor);
    const tableWidth = table.getBoundingClientRect().width;
    const maxOffset = Math.max(0, contentWidth - tableWidth);
    // Placement before the drag (float + margins), put back on Esc
    const startPlacement = { float: table.style.float, marginLeft: table.style.marginLeft, marginRight: table.style.marginRight };
    const restorePlacement = () => {
      table.style.float = startPlacement.float;
      table.style.marginLeft = startPlacement.marginLeft;
      table.style.marginRight = startPlacement.marginRight;
    };
    const startOffset = tableOffsetPx(table, contentWidth);
    let offset = startOffset;

    const slideTo = (dx: number) => {
      let next = clamp(startOffset + dx, 0, maxOffset);
      // Snaps to the left edge, the centre and the right edge
      [0, maxOffset / 2, maxOffset].forEach((snap) => {
        if (Math.abs(next - snap) <= MOVE_SNAP) next = snap;
      });
      offset = next;
      previewTableOffset(table, offset, contentWidth);
    };

    const showIndicator = (y: number) => {
      target = findDropTarget(editor, moving, y);
      const wrapperRect = wrapper.getBoundingClientRect();
      const contentRect = editor.getBoundingClientRect();
      const style = getComputedStyle(editor);
      const padLeft = parseFloat(style.paddingLeft) || 0;
      const lineY = target.before
        ? target.before.getBoundingClientRect().top
        : target.last
          ? target.last.getBoundingClientRect().bottom
          : contentRect.top + (parseFloat(style.paddingTop) || 0);
      // The line is as wide as the table and sits where it will land
      setDropIndicator({
        top: Math.round(lineY - wrapperRect.top) - 1,
        left: Math.round(contentRect.left - wrapperRect.left + padLeft + offset),
        width: Math.max(0, Math.round(tableWidth)),
      });
    };

    const handleMove = (event: MouseEvent) => {
      event.preventDefault();
      if (!dragging) {
        if (Math.hypot(event.clientX - startX, event.clientY - startY) < MOVE_DRAG_THRESHOLD) return;
        dragging = true;
        table.classList.add('rich-text-editor__table--moving');
      }
      slideTo(event.clientX - startX);
      showIndicator(event.clientY);
      positionCorner(table);
    };

    const stop = () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
      document.removeEventListener('keydown', handleKey, true);
      document.body.classList.remove('rich-text-editor-resizing');
      document.body.style.cursor = '';
      table.classList.remove('rich-text-editor__table--moving');
      setDropIndicator(null);
      draggingRef.current = false;
      stopDragRef.current = null;
    };

    const handleUp = () => {
      const drop = target;
      stop();
      if (!dragging || !drop) {
        restorePlacement();
        return;
      }
      const { before } = drop;
      // Moved to a side, the text flows round it; in the middle (or at the left edge) it stays on its own line
      applyTablePlacement(table, offset, contentWidth, maxOffset > 0 && Math.abs(offset - maxOffset / 2) < 1);
      const slid = table.style.float !== startPlacement.float
        || table.style.marginLeft !== startPlacement.marginLeft
        || table.style.marginRight !== startPlacement.marginRight;
      // Same place up / down: only a slide left / right (if any) to save
      if (before === moving.nextElementSibling && moving.parentElement === editor) {
        positionCorner(table);
        if (slid) onResized();
        return;
      }

      const oldParent = moving.parentElement;
      editor.insertBefore(moving, before);
      // A block the table was pulled out of and that is now empty goes too
      if (oldParent && oldParent !== editor && editor.contains(oldParent) && !(oldParent.textContent || '').trim() && !oldParent.querySelector('table, img')) {
        oldParent.remove();
      }
      // A line after a table that ends the text, so the caret can still go below it
      if (moving === editor.lastElementChild) {
        const line = document.createElement('div');
        line.appendChild(document.createElement('br'));
        editor.appendChild(line);
      }
      positionCorner(table);
      onResized();
    };

    // Esc puts the table back where it was
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      restorePlacement();
      stop();
      positionCorner(table);
    };

    draggingRef.current = true;
    document.body.classList.add('rich-text-editor-resizing');
    document.body.style.cursor = 'move';
    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
    document.addEventListener('keydown', handleKey, true);
    stopDragRef.current = stop;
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

  const handleMoveHandleMouseDown = (event: React.MouseEvent<HTMLElement>) => {
    const table = hoveredTableRef.current;
    if (!enabled || event.button !== 0 || !table) return;
    event.preventDefault();
    startMoveDrag(table, event.clientX, event.clientY);
  };

  return {
    corner: enabled ? handles?.corner ?? null : null,
    /** Top-left of the hovered table: drag it to move the table up / down in the text and left / right in the box */
    moveHandle: enabled ? handles?.move ?? null : null,
    /** Where a dragged table will land */
    dropIndicator: enabled ? dropIndicator : null,
    /** Spread on the editable content */
    contentHandlers: { onMouseMove: handleMouseMove, onMouseDown: handleMouseDown },
    /** Put on the wrapper that holds the content and the corner square */
    onWrapperMouseLeave: handleMouseLeave,
    onCornerMouseDown: handleCornerMouseDown,
    onMoveHandleMouseDown: handleMoveHandleMouseDown,
  };
};
