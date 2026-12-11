import { richTextToPlain } from '../../utils/richText';
import type { QuizQuestion, QuizQuestionImages } from './Constant';

// Quiz statuses the admin panel acts on. Every save (POST or PUT) leaves the quiz a Draft; Publish makes it Published.
export const DRAFT_QUIZ_STATUS = 'Draft';
export const PUBLISHED_QUIZ_STATUS = 'Published';
// Shown for a draft saved before a title was typed
export const UNTITLED_QUIZ = 'Untitled quiz';

// --- Form snapshot: what the Add / Edit Quiz form holds, without client keys or File objects ---------------------
// Used to tell whether anything changed since the form opened (or the quiz loaded), and as the local backup.

export type DraftItem =
    | { type: 'question'; question: QuizQuestion; images: QuizQuestionImages; passageIndex?: number }
    | { type: 'section'; title: string; description: string }
    | { type: 'passage'; text: string };

export interface QuizFormSnapshot {
    title: string;
    description: string;
    courseId: string;
    batchId: string;
    quizToView: string;
    quizAttempt: string;
    negativeMark: string;
    wrongAnswersPerDeduction: string;
    moduleName: string;
    // uid of the document in the upload box ('' when none)
    sourceFile: string;
    items: DraftItem[];
}

// Rich text compared by its words, so the editor tidying up the HTML of an untouched field isn't taken as a change
const plain = (value?: string | null) => richTextToPlain(value || '').replace(/\s+/g, ' ').trim();

export const snapshotSignature = (snapshot: QuizFormSnapshot): string => JSON.stringify({
    ...snapshot,
    title: snapshot.title.trim(),
    description: plain(snapshot.description),
    quizAttempt: snapshot.quizAttempt.trim(),
    negativeMark: snapshot.negativeMark.trim(),
    wrongAnswersPerDeduction: snapshot.wrongAnswersPerDeduction.trim(),
    items: snapshot.items.map((item) => {
        if (item.type === 'passage') return { type: 'passage', text: plain(item.text) };
        if (item.type === 'section') return { type: 'section', title: item.title.trim(), description: plain(item.description) };
        const q = item.question;
        return {
            ...item,
            question: {
                ...q,
                questionText: plain(q.questionText),
                optionA: plain(q.optionA),
                optionB: plain(q.optionB),
                optionC: plain(q.optionC),
                optionD: plain(q.optionD),
                mark: String(q.mark ?? '').trim(),
            },
        };
    }),
});

// --- Local backup -------------------------------------------------------------------------------------------------
// A copy of the form kept in this browser while the admin types, so a closed tab, a refresh or a crash doesn't lose
// the work. Only quiz content is kept (no personal data); it is removed after a successful save or a discard.
// Pictures and documents picked from the computer can't be kept (only those already saved on the server).

const BACKUP_PREFIX = 'quizFormBackup:';

export interface QuizFormBackup {
    savedAt: string;
    // The quiz on the server this copy belongs to, once it has one
    quizId?: string;
    snapshot: QuizFormSnapshot;
}

const isSavedUrl = (url?: string) => Boolean(url && /^https?:\/\//i.test(url));

export const readQuizBackup = (key: string): QuizFormBackup | null => {
    try {
        const raw = localStorage.getItem(BACKUP_PREFIX + key);
        if (!raw) return null;
        const backup = JSON.parse(raw) as QuizFormBackup;
        return backup?.snapshot && Array.isArray(backup.snapshot.items) ? backup : null;
    } catch {
        return null;
    }
};

export const writeQuizBackup = (key: string, backup: QuizFormBackup) => {
    // Previews of pictures picked from the computer (blob: URLs) don't survive a reload
    const items = backup.snapshot.items.map((item) => {
        if (item.type !== 'question') return item;
        const images: QuizQuestionImages = {};
        (Object.keys(item.images) as (keyof QuizQuestionImages)[]).forEach((imageKey) => {
            if (isSavedUrl(item.images[imageKey])) images[imageKey] = item.images[imageKey];
        });
        return { ...item, images };
    });
    try {
        localStorage.setItem(BACKUP_PREFIX + key, JSON.stringify({ ...backup, snapshot: { ...backup.snapshot, items } }));
    } catch {
        // Storage full or blocked: the backup is a safety net only, the form keeps working without it
    }
};

export const removeQuizBackup = (key: string) => {
    try {
        localStorage.removeItem(BACKUP_PREFIX + key);
    } catch {
        // Nothing to clean up when storage can't be reached
    }
};
