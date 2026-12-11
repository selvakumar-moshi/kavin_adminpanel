import { latexToUnicode } from './latexToUnicode';
import { EQUATION_CLASS, MATHML_ATTRIBUTES, MATHML_ELEMENTS, MATHML_NAMESPACE, MAX_LATEX_LENGTH, SAFE_MATHML_VALUE } from './richTextEquation';

// Allow-list sanitizer for the rich text (bold / italic / underline / link / line breaks / alignment / tables only)
const ALLOWED_TAGS: Record<string, string> = {
    B: 'b',
    STRONG: 'b',
    I: 'i',
    EM: 'i',
    U: 'u',
    SUP: 'sup',
    SUB: 'sub',
    A: 'a',
    BR: 'br',
    DIV: 'div',
    P: 'div',
    TABLE: 'table',
    THEAD: 'thead',
    TBODY: 'tbody',
    TFOOT: 'tfoot',
    TR: 'tr',
    TH: 'th',
    TD: 'td',
};

const SAFE_URL = /^(https?:\/\/|mailto:)/i;

export const normalizeUrl = (url: string): string => {
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (SAFE_URL.test(trimmed)) return trimmed;
    // "www.example.com" / "example.com" -> https://...; anything with another scheme (javascript:, data:) is rejected
    return /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? '' : `https://${trimmed}`;
};

// An equation: its LaTeX plus the MathML drawn from it. Only the MathML elements the equation editor produces are kept.
const sanitizeMathNode = (source: Node, target: Node, doc: Document) => {
    source.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
            target.appendChild(doc.createTextNode(child.textContent || ''));
            return;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) return;

        const element = child as Element;
        if (element.namespaceURI !== MATHML_NAMESPACE || !MATHML_ELEMENTS.has(element.localName)) return;

        const clean = doc.createElementNS(MATHML_NAMESPACE, element.localName);
        MATHML_ATTRIBUTES.forEach((attribute) => {
            const value = element.getAttribute(attribute);
            if (value !== null && SAFE_MATHML_VALUE.test(value)) clean.setAttribute(attribute, value);
        });
        sanitizeMathNode(element, clean, doc);
        target.appendChild(clean);
    });
};

const sanitizeEquation = (element: HTMLElement, doc: Document): HTMLElement | null => {
    const latex = element.getAttribute('data-latex') || '';
    if (!latex.trim() || latex.length > MAX_LATEX_LENGTH) return null;

    const clean = doc.createElement('span');
    clean.className = EQUATION_CLASS;
    clean.setAttribute('data-latex', latex);
    sanitizeMathNode(element, clean, doc);
    return clean;
};

const TABLE_STRUCTURE_TAGS = ['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR'];

// Merged cells (rowspan / colspan) are kept when they hold a sensible number
const readSpan = (element: HTMLElement, attribute: 'colspan' | 'rowspan'): string => {
    const span = Number.parseInt(element.getAttribute(attribute) || '', 10);
    return span > 1 && span <= 50 ? String(span) : '';
};

// --- The few styles that are kept: alignment, and the sizes set by dragging a table's borders ------------------------------
const TEXT_ALIGNMENTS: Record<string, string> = { left: 'left', start: 'left', center: 'center', right: 'right', end: 'right', justify: 'justify' };

// Alignment from the style (Chrome, Edge) or the old align attribute (Firefox, pasted HTML)
const readTextAlign = (element: HTMLElement): string =>
    TEXT_ALIGNMENTS[(element.style.textAlign || element.getAttribute('align') || '').trim().toLowerCase()] ?? '';

// A percentage between 1 and 100 (table width relative to the text box, column width relative to the table)
const readPercent = (value: string): string => {
    const match = /^(\d{1,3}(?:\.\d+)?)%$/.exec(value.trim());
    if (!match) return '';
    const percent = Number.parseFloat(match[1]);
    return percent >= 1 && percent <= 100 ? `${Math.round(percent * 100) / 100}%` : '';
};

// A row height in pixels, within reason
const readRowHeight = (value: string): string => {
    const match = /^(\d{1,4}(?:\.\d+)?)px$/.exec(value.trim());
    if (!match) return '';
    const height = Math.round(Number.parseFloat(match[1]));
    return height >= 10 && height <= 2000 ? `${height}px` : '';
};

// Only the allowed properties are rebuilt, never copied, so nothing else from a pasted style comes along
const copyAllowedStyles = (element: HTMLElement, clean: HTMLElement, tag: string) => {
    if (tag === 'div' || tag === 'td' || tag === 'th') {
        const align = readTextAlign(element);
        if (align) clean.style.textAlign = align;
    }
    if (tag === 'td' || tag === 'th') {
        const width = readPercent(element.style.width);
        if (width) clean.style.width = width;
    }
    if (tag === 'table') {
        const width = readPercent(element.style.width);
        if (width) {
            clean.style.width = width;
            // Column widths are only followed exactly in a fixed layout
            clean.style.tableLayout = 'fixed';
        }
        // Where the table was dragged to: its distance from the sides, and the side the text flows round it on
        const marginLeft = readPercent(element.style.marginLeft);
        if (marginLeft && Number.parseFloat(marginLeft) < 100) clean.style.marginLeft = marginLeft;
        const marginRight = readPercent(element.style.marginRight);
        if (marginRight && Number.parseFloat(marginRight) < 100) clean.style.marginRight = marginRight;
        const float = element.style.float;
        if (float === 'left' || float === 'right') clean.style.float = float;
    }
    if (tag === 'tr') {
        const height = readRowHeight(element.style.height);
        if (height) clean.style.height = height;
    }
};

const sanitizeNode = (source: Node, target: Node, doc: Document) => {
    const sourceElement = source.nodeType === Node.ELEMENT_NODE ? (source as Element) : null;
    // Pasted tables (e.g. from Word) carry the source's indentation as text between their tags and line breaks inside cells
    const isTableStructure = Boolean(sourceElement && TABLE_STRUCTURE_TAGS.includes(sourceElement.tagName));
    const isInsideCell = Boolean(sourceElement?.closest('td, th'));

    source.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
            const text = child.textContent || '';
            if (isTableStructure && !text.trim()) return;
            target.appendChild(doc.createTextNode(isInsideCell ? text.replace(/\s+/g, ' ') : text));
            return;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) return;

        const element = child as HTMLElement;
        if (element.tagName === 'SPAN' && element.hasAttribute('data-latex')) {
            const equation = sanitizeEquation(element, doc);
            if (equation) {
                target.appendChild(equation);
                return;
            }
        }
        const tag = ALLOWED_TAGS[element.tagName];
        // Unknown elements (span, font, script ...) are dropped but their text is kept
        if (!tag) {
            if (!['SCRIPT', 'STYLE'].includes(element.tagName)) sanitizeNode(element, target, doc);
            return;
        }

        const clean = doc.createElement(tag);
        if (tag === 'a') {
            const href = normalizeUrl(element.getAttribute('href') || '');
            if (!href) {
                sanitizeNode(element, target, doc);
                return;
            }
            clean.setAttribute('href', href);
            clean.setAttribute('target', '_blank');
            clean.setAttribute('rel', 'noopener noreferrer');
        }
        if (tag === 'td' || tag === 'th') {
            (['colspan', 'rowspan'] as const).forEach((attribute) => {
                const span = readSpan(element, attribute);
                if (span) clean.setAttribute(attribute, span);
            });
        }
        copyAllowedStyles(element, clean, tag);
        if (tag !== 'br') sanitizeNode(element, clean, doc);
        target.appendChild(clean);
    });
};

export const sanitizeRichText = (html: string): string => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const container = doc.createElement('div');
    sanitizeNode(doc.body, container, doc);
    return container.innerHTML;
};

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ';
const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎';
const NORMAL_CHARACTERS = '0123456789+-=()ni';

// Characters without a Unicode form are left as they are
const mapCharacters = (text: string, mapped: string): string =>
    Array.from(text).map((character) => {
        const index = NORMAL_CHARACTERS.indexOf(character);
        return index >= 0 && index < mapped.length ? mapped[index] : character;
    }).join('');

export const richTextToPlain = (html: string): string => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // An equation reads as plain Unicode in plain text (aᵐ⁺¹, a/b, √x ...); its MathML would just run the symbols together
    doc.querySelectorAll(`span.${EQUATION_CLASS}`).forEach((equation) => {
        equation.replaceWith(doc.createTextNode(` ${latexToUnicode(equation.getAttribute('data-latex') || '')} `));
    });
    // Cells would otherwise run together ("NameAge"), so each one ends with a space
    doc.querySelectorAll('td, th').forEach((cell) => cell.append(' '));
    // Without styling "10<sup>10</sup>" would read "1010", so powers and indices become their Unicode forms (10¹⁰)
    doc.querySelectorAll('sup').forEach((element) => { element.textContent = mapCharacters(element.textContent || '', SUPERSCRIPTS); });
    doc.querySelectorAll('sub').forEach((element) => { element.textContent = mapCharacters(element.textContent || '', SUBSCRIPTS); });
    return (doc.body.textContent || '').replace(/\xA0/g, ' ');
};

// '' when the editor holds no real content (e.g. just "<br>" left after deleting everything)
export const cleanRichTextValue = (html: string): string => {
    const sanitized = sanitizeRichText(html);
    // A table counts as content even while all of its cells are still empty
    return richTextToPlain(sanitized).trim() || sanitized.includes('<table') ? sanitized : '';
};

// --- Fields that hold plain text unless they need markup (the options of a question) -------------------------------------
// A plain option stays a plain string, so apps that show it as text keep working; only an option with an equation,
// superscript ... is saved as HTML.
const HTML_MARKUP = /<\/?(?:b|i|u|sup|sub|a|br|div|span|math|table|p)(?:\s[^<>]*)?\/?>/i;

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const hasRichMarkup = (value: string): boolean => HTML_MARKUP.test(value);

// What a stored value shows as in the editor / preview: HTML as it is, plain text escaped so "a<b" is not read as a tag
export const richValueToHtml = (value: string): string => (HTML_MARKUP.test(value) ? value : escapeHtml(value));

const htmlToText = (html: string): string => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body.textContent || '').replace(/\xA0/g, ' ');
};

// What is saved for the editor's HTML: plain text when there is no markup, the HTML otherwise
export const htmlToRichValue = (html: string): string => (HTML_MARKUP.test(html) ? html : htmlToText(html));

// One line of rich text: block elements and line breaks become spaces, everything inline (equations, b, i, sup ...) stays
export const toInlineHtml = (html: string): string => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith(' '));
    doc.querySelectorAll('div, p, table, thead, tbody, tfoot, tr, td, th').forEach((element) => {
        element.replaceWith(...Array.from(element.childNodes), ' ');
    });
    return doc.body.innerHTML;
};
