import { useEffect, useRef, type RefObject } from 'react';

interface PasteTarget {
    element: RefObject<HTMLElement | null>;
    canAccept: () => boolean;
    onPaste: (images: File[]) => void;
}

// Every upload box on screen that takes pasted images, in the order they were shown
const targets: PasteTarget[] = [];

// The images on the clipboard: one copied picture, or several files copied together. A copied file keeps its own name;
// only an unnamed clipboard image gets a made-up one.
const clipboardImages = (data: DataTransfer | null): File[] =>
    Array.from(data?.files ?? [])
        .filter((file) => file.type.startsWith('image/'))
        .map((file, index) => {
            if (file.name) return file;
            const extension = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
            return new File([file], `pasted-image-${Date.now()}-${index}.${extension}`, { type: file.type });
        });

const isTextField = (node: EventTarget | null) =>
    node instanceof HTMLElement && (node.isContentEditable || node.matches('input, textarea'));

// One paste goes to one box only: the box the paste happened in, else the one under the mouse, else the first box that
// still has room. A box that was pointed at but is full keeps its image, and no other box takes the paste instead.
const handlePaste = (event: ClipboardEvent) => {
    const images = clipboardImages(event.clipboardData);
    if (images.length === 0) return;
    // Copying from Word or a web page puts text and a picture on the clipboard: in a text field the text is meant
    if (isTextField(event.target) && event.clipboardData?.getData('text/plain')) return;

    const target =
        targets.find((t) => t.element.current?.contains(event.target as Node)) ??
        targets.find((t) => t.element.current?.matches(':hover')) ??
        targets.find((t) => t.canAccept());
    if (!target) return;
    event.preventDefault();
    if (target.canAccept()) target.onPaste(images);
};

/** Lets images be pasted (Ctrl + V) into the element the returned ref is put on, without affecting the other upload boxes. */
export const useImagePaste = <T extends HTMLElement>(enabled: boolean, canAccept: boolean, onPaste: (images: File[]) => void) => {
    const element = useRef<T>(null);
    // The latest values, so the box registers only once and keeps its place in the order
    const latest = useRef({ canAccept, onPaste });
    useEffect(() => {
        latest.current = { canAccept, onPaste };
    });

    useEffect(() => {
        if (!enabled) return;
        const target: PasteTarget = {
            element,
            canAccept: () => latest.current.canAccept,
            onPaste: (images) => latest.current.onPaste(images),
        };
        if (targets.length === 0) document.addEventListener('paste', handlePaste);
        targets.push(target);
        return () => {
            targets.splice(targets.indexOf(target), 1);
            if (targets.length === 0) document.removeEventListener('paste', handlePaste);
        };
    }, [enabled]);

    return element;
};
