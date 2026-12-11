import { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { UploadFile } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import type { RootState } from '../../services/Store';
import { getQuizById, createQuiz, updateQuiz, getCourses, getBatches } from '../../services/LearningAction';
import superSalesAPI from '../../services/LearningAPI';
import { savingOverlay, waitForPaint } from '../../components/SavingOverlay/SavingOverlay';
import { usesFolderSelector, isPassageGroup, isCourseLessQuizType, emptyQuestion, parsePastedOptionsList, QUESTION_OPTION_KEYS, IMAGE_FIELD_NAMES, IMAGE_URL_FIELD_NAMES, type QuizQuestion, type QuizQuestionImages, type QuizQuestionImageFiles, type QuizRecord } from './Constant';
import type { CourseRecord, BatchRecord } from '../Course/Constant';
import { QUIZ_VALIDATION_RULES, QUIZ_QUESTION_VALIDATION_RULES, type ValidationRule } from '../../utils/validationUtils';
import { useModulePush } from '../../components/ModulePushFields';
import { richTextToPlain } from '../../utils/richText';
import {
    DRAFT_QUIZ_STATUS,
    PUBLISHED_QUIZ_STATUS,
    snapshotSignature,
    readQuizBackup,
    writeQuizBackup,
    removeQuizBackup,
    type DraftItem,
    type QuizFormSnapshot,
} from './quizDraft';

type QuestionErrors = Record<number, Partial<Record<keyof QuizQuestion, string>>>;

// Client-only identity + image state — `images`/`imageFiles` are never sent as-is (handleSubmit
// rebuilds the multipart payload from imageFiles, and derives text fields directly from `question`)
// `passageKey` (client-only) points at the passage item the question belongs to
export type KeyedQuizQuestion = QuizQuestion & { _key: number; images: QuizQuestionImages; imageFiles: QuizQuestionImageFiles; passageKey?: number };

// "Quiz To View" value that makes Course and Batch applicable
const PAID_QUIZ = 'Paid';
// School Book Revision quizzes are always created as Free
const SCHOOL_QUIZ_TO_VIEW = 'Free';
// `quizType` values (same as the Quiz tab keys)
const DEFAULT_QUIZ_TYPE = 'competitive';
const FOLDER_QUIZ_TO_VIEW = 'Free';
const SCHOOL_QUIZ_TYPE = 'school';
// How long after the last change the local backup of the form is written
const BACKUP_DELAY_MS = 2000;
// uid of the already-saved document shown in the upload box while editing
const SAVED_SOURCE_FILE_UID = 'saved-source-file';

// Which image slot can stand in for a text field of a question
const TEXT_FIELD_IMAGE_KEYS: Partial<Record<keyof QuizQuestion, string>> = {
    questionText: 'question',
    optionA: 'optionA',
    optionB: 'optionB',
    optionC: 'optionC',
    optionD: 'optionD',
};

// Shape of /Quiz/import's `data.questions` / `data.warnings` entries
interface ImportedQuestion {
    documentNumber: number;
    questionText: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: string;
}

interface ImportWarning {
    documentNumber: number;
    reason: string;
}

// Client-only "Title and description" organizer block — never sent to the API, purely for editor layout
export interface KeyedSection {
    _key: number;
    title: string;
    description: string;
}

// A reading passage (rich text) that the questions linked to it are about
export interface KeyedPassage {
    _key: number;
    text: string;
}

export type ListItem =
    | { type: 'question'; question: KeyedQuizQuestion }
    | { type: 'section'; section: KeyedSection }
    | { type: 'passage'; passage: KeyedPassage };

export const getItemKey = (item: ListItem): number => {
    if (item.type === 'question') return item.question._key;
    if (item.type === 'passage') return item.passage._key;
    return item.section._key;
};

// Module-level (not a ref/state) so key generation never touches React's render/hook rules
let itemKeySeed = 0;
const nextItemKey = () => ++itemKeySeed;

interface SnapshotValues extends Omit<QuizFormSnapshot, 'items'> {
    items: ListItem[];
}

// The form as plain data (see quizDraft.ts): a question's passage is kept as the position of its passage block
const buildSnapshot = ({ items, ...values }: SnapshotValues): QuizFormSnapshot => {
    const passageIndexes = new Map<number, number>();
    items.forEach((it, index) => {
        if (it.type === 'passage') passageIndexes.set(it.passage._key, index);
    });
    return {
        ...values,
        items: items.map((it): DraftItem => {
            if (it.type === 'passage') return { type: 'passage', text: it.passage.text };
            if (it.type === 'section') return { type: 'section', title: it.section.title, description: it.section.description };
            const question: Partial<KeyedQuizQuestion> = { ...it.question };
            delete question._key;
            delete question.images;
            delete question.imageFiles;
            delete question.passageKey;
            const passageIndex = it.question.passageKey !== undefined ? passageIndexes.get(it.question.passageKey) : undefined;
            return { type: 'question', question: question as QuizQuestion, images: it.question.images, ...(passageIndex !== undefined ? { passageIndex } : {}) };
        }),
    };
};

// Back from a local backup: new client keys, and each question linked to its passage block again
const restoreItems = (draftItems: DraftItem[]): ListItem[] => {
    const passageKeys = new Map<number, number>();
    draftItems.forEach((item, index) => {
        if (item.type === 'passage') passageKeys.set(index, nextItemKey());
    });
    const restored = draftItems.map((item, index): ListItem => {
        if (item.type === 'passage') return { type: 'passage', passage: { _key: passageKeys.get(index) as number, text: item.text } };
        if (item.type === 'section') return { type: 'section', section: { _key: nextItemKey(), title: item.title, description: item.description } };
        const passageKey = item.passageIndex !== undefined ? passageKeys.get(item.passageIndex) : undefined;
        return {
            type: 'question',
            question: {
                ...emptyQuestion(),
                ...item.question,
                mark: item.question.mark == null ? '' : String(item.question.mark),
                _key: nextItemKey(),
                images: item.images || {},
                imageFiles: {},
                ...(passageKey !== undefined ? { passageKey } : {}),
            },
        };
    });
    return restored.length > 0 ? restored : [{ type: 'question', question: { ...emptyQuestion(), mark: '', _key: nextItemKey(), images: {}, imageFiles: {} } }];
};

// The popups of the draft flow, and what their buttons do
type ConfirmKind = 'draft' | 'publishedCancel' | 'publishedUpdate' | 'restore';
export type QuizConfirmAction = 'close' | 'saveDraft' | 'discardChanges' | 'saveUpdate' | 'restore' | 'discardBackup';

export interface QuizConfirmButton {
    label: string;
    primary?: boolean;
    action: QuizConfirmAction;
}

const UNPUBLISH_MESSAGE = 'Saving will unpublish this quiz until you publish it again. Save anyway?';

const CONFIRM_DIALOGS: Record<ConfirmKind, { title: string; message: string; buttons: QuizConfirmButton[]; closeAction: QuizConfirmAction }> = {
    // New quiz or Draft, changed, Cancel / Back
    draft: {
        title: 'Save as Draft',
        message: 'Are you sure you want to go back? Your data will be saved as a draft.',
        buttons: [{ label: 'No', action: 'close' }, { label: 'Yes', primary: true, action: 'saveDraft' }],
        closeAction: 'close',
    },
    // Published quiz, changed, Cancel / Back: never saved silently
    publishedCancel: {
        title: 'Unpublish this quiz?',
        message: UNPUBLISH_MESSAGE,
        buttons: [
            { label: 'Keep editing', action: 'close' },
            { label: 'Discard changes', action: 'discardChanges' },
            { label: 'Save anyway', primary: true, action: 'saveDraft' },
        ],
        closeAction: 'close',
    },
    // Published quiz, Update
    publishedUpdate: {
        title: 'Unpublish this quiz?',
        message: UNPUBLISH_MESSAGE,
        buttons: [{ label: 'Cancel', action: 'close' }, { label: 'Save anyway', primary: true, action: 'saveUpdate' }],
        closeAction: 'close',
    },
    // A copy kept in the browser was found when the form opened
    restore: {
        title: 'Restore unsaved changes?',
        message: 'You have unsaved changes from earlier — restore them?',
        buttons: [{ label: 'Discard', action: 'discardBackup' }, { label: 'Restore', primary: true, action: 'restore' }],
        closeAction: 'discardBackup',
    },
};

// `schoolBook`: the form embedded in the School Book Revision tab (always a School quiz, created only)
export const useQuestionDetailManagement = (onSaved?: (asDraft?: boolean) => void, options?: { schoolBook?: boolean }) => {
    const isSchoolBook = Boolean(options?.schoolBook);
    const { id } = useParams<{ id: string }>();
    const isEditMode = Boolean(id);
    // The quiz's id on the server: the one being edited, or the one the first save on this page created. Once set,
    // every later save is a PUT to it (a second POST would make a duplicate draft).
    const savedIdRef = useRef<string | undefined>(id);
    // The form as it was saved (signature, see quizDraft.ts); anything else is an unsaved change. Null until known.
    const baselineRef = useRef<string | null>(null);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { messages: toastMessages, showSuccess, showError, hideToast } = useToastMessages();

    // Hydrates preview state from an existing question's S3 URLs (edit mode); blank for a new question
    const makeKeyedQuestion = (q?: QuizQuestion): KeyedQuizQuestion => {
        const base = q || emptyQuestion();
        const images: QuizQuestionImages = {};
        (Object.keys(IMAGE_URL_FIELD_NAMES) as (keyof QuizQuestionImages)[]).forEach((imageKey) => {
            const url = base[IMAGE_URL_FIELD_NAMES[imageKey]] as string | undefined;
            if (url) images[imageKey] = url;
        });

        return {
            ...base,
            // API returns mark as a number; the form/validation treat it as a string
            mark: base.mark == null ? '' : String(base.mark),
            _key: nextItemKey(),
            images,
            imageFiles: {},
        };
    };

    const makeKeyedSection = (): KeyedSection => ({
        _key: nextItemKey(),
        title: '',
        description: '',
    });

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [courseId, setCourseId] = useState('');
    const [batchId, setBatchId] = useState('');
    const [quizToViewInput, setQuizToView] = useState('');
    const [items, setItems] = useState<ListItem[]>(() => [{ type: 'question', question: makeKeyedQuestion() }]);
    const [titleError, setTitleError] = useState('');
    const [courseError, setCourseError] = useState('');
    const [batchError, setBatchError] = useState('');
    const [quizAttempt, setQuizAttempt] = useState('');
    const [quizAttemptError, setQuizAttemptError] = useState('');
    // Negative marking (optional), set in the Negative Mark popup
    const [negativeMark, setNegativeMark] = useState('');
    const [wrongAnswersPerDeduction, setWrongAnswersPerDeduction] = useState('');
    const [quizToViewError, setQuizToViewError] = useState('');
    // Module (by name) + Send Push (ticked to start with), sent on every create / update
    const modulePush = useModulePush();
    const [questionErrors, setQuestionErrors] = useState<QuestionErrors>({});
    const [passageErrors, setPassageErrors] = useState<Record<number, string>>({});
    const [isSaving, setIsSaving] = useState(false);
    // The save in flight is the draft saved from Cancel (changes the message shown once it is done)
    const isDraftSaveRef = useRef(false);
    // On by default: the first question's mark is used for every question until the admin unchecks it
    const [applyMarkToAll, setApplyMarkToAll] = useState(true);
    // Latest values for the async import, which outlives the render that started it
    const itemsRef = useRef(items);
    const applyMarkToAllRef = useRef(applyMarkToAll);
    useEffect(() => {
        itemsRef.current = items;
        applyMarkToAllRef.current = applyMarkToAll;
    }, [items, applyMarkToAll]);

    // Optional document (PDF etc.) the questions are imported from; also sent to the API when the quiz is created
    const [quizFileList, setQuizFileList] = useState<UploadFile[]>([]);
    const [isImporting, setIsImporting] = useState(false);
    // Confirmation shown before the saved document is removed from the quiz
    const [isRemoveDocumentOpen, setIsRemoveDocumentOpen] = useState(false);
    const [isRemovingDocument, setIsRemovingDocument] = useState(false);
    // Problems the import service flagged (e.g. a missing option) — listed under the upload for the admin to check
    const [importWarnings, setImportWarnings] = useState<ImportWarning[]>([]);
    // Questions the import service could not read (with the reason), and how many it found in the document
    const [importSkipped, setImportSkipped] = useState<ImportWarning[]>([]);
    const [importTotalFound, setImportTotalFound] = useState(0);

    // Snapshots of the as-loaded values, so editing an existing quiz never gets blocked by
    // validation rules (e.g. "mark") added after that quiz/question was already saved — only
    // fields the admin actually changes during this session are held to the current rules.
    const originalTitleRef = useRef('');
    const originalQuizToViewRef = useRef('');
    const originalQuestionValuesRef = useRef<Map<number, QuizQuestion>>(new Map());

    const { QuizDetailData, CoursesData, BatchesData, apiStatus } = useSelector(
        (state: RootState) => state.learning
    );

    const quizDetail = QuizDetailData as QuizRecord | null;

    // Create: the tab the Add Quiz button was clicked on (passed through navigation state).
    // Update: keeps the type the quiz already has. Falls back to "competitive" if neither is known.
    const createState = location.state as { quizType?: string; quizToView?: string } | null;
    const createQuizType = createState?.quizType;
    // Create: Quiz To View comes from the tab (Competitive = Paid, Free MCQ = Free), so it isn't asked for again
    const fixedQuizToView = !isEditMode ? createState?.quizToView : undefined;
    const quizType = (isEditMode ? quizDetail?.quizType : createQuizType) || DEFAULT_QUIZ_TYPE;
    // The list tab the quiz was opened from (e.g. Drafts), to go back to it
    const returnTab = (location.state as { returnTab?: string } | null)?.returnTab;
    // Saving a Published quiz makes it a Draft again (students stop seeing it), so the admin is asked first
    const isPublished = isEditMode && quizDetail?.status === PUBLISHED_QUIZ_STATUS;
    // Where this form's local backup lives: per quiz when editing, per kind of quiz when adding
    const backupKey = id ? `edit:${id}` : isSchoolBook ? `new:${SCHOOL_QUIZ_TYPE}` : `new:${quizType}:${fixedQuizToView ?? ''}`;

    // Previous Year quizzes live in a folder instead of having a Quiz To View / course / batch: they are always Free
    const isFolderQuiz = usesFolderSelector(quizType);
    // Daily quizzes belong to no course / batch
    const isCourseLess = isCourseLessQuizType(quizType);
    // A competitive quiz (Paid or Free) needs a course and a batch, when it is created and when they are changed on edit
    const courseBatchRequired = !isFolderQuiz && !isCourseLess;
    const quizToView = isFolderQuiz ? FOLDER_QUIZ_TO_VIEW : fixedQuizToView ?? quizToViewInput;
    const isPaid = quizToView === PAID_QUIZ;
    const coursesArray = Array.isArray(CoursesData) ? (CoursesData as CourseRecord[]) : [];
    const batchesArray = Array.isArray(BatchesData?.items) ? (BatchesData.items as BatchRecord[]) : [];
    const loading = apiStatus.QuizDetailData?.loading || false;
    const batchesLoading = apiStatus.BatchesData?.loading || false;
    const saveStatus = apiStatus.QuizzesData;

    useEffect(() => {
        dispatch(getCourses() as any);
    }, [dispatch]);

    useEffect(() => {
        if (id) {
            dispatch(getQuizById(id) as any);
        }
    }, [dispatch, id]);

    useEffect(() => {
        if (isEditMode && quizDetail && quizDetail.id === id) {
            setTitle(quizDetail.title || '');
            setDescription(quizDetail.description || '');
            setCourseId(quizDetail.courseId || '');
            setBatchId(quizDetail.batchId || '');
            setQuizToView(quizDetail.quizToView || '');
            setQuizAttempt(quizDetail.quizAttempt == null ? '' : String(quizDetail.quizAttempt));
            setNegativeMark(quizDetail.negativeMark == null ? '' : String(quizDetail.negativeMark));
            setWrongAnswersPerDeduction(quizDetail.wrongAnswersPerDeduction == null ? '' : String(quizDetail.wrongAnswersPerDeduction));
            modulePush.reset(quizDetail);
            originalTitleRef.current = quizDetail.title || '';
            originalQuizToViewRef.current = quizDetail.quizToView || '';
            if (quizDetail.courseId) {
                dispatch(getBatches({ courseId: quizDetail.courseId, pageSize: 100 }) as any);
            }

            // The quiz lists regular questions and passage groups ({ passageQuiz, questions: [...] }) in order; a group becomes
            // a passage block with its questions. A question that carries a passage on its own (not inside a group) is
            // grouped with the questions right after it that have the same passage text.
            const loadedItems: ListItem[] = [];
            let currentPassage: KeyedPassage | null = null;
            const addLoadedQuestion = (saved: QuizQuestion, passage: KeyedPassage | null) => {
                const question = makeKeyedQuestion(saved);
                if (passage) question.passageKey = passage._key;
                loadedItems.push({ type: 'question', question });
            };
            (quizDetail.questions || []).forEach((entry) => {
                if (isPassageGroup(entry)) {
                    const passage: KeyedPassage = { _key: nextItemKey(), text: entry.passageQuiz || '' };
                    loadedItems.push({ type: 'passage', passage });
                    entry.questions.forEach((saved) => addLoadedQuestion({ ...saved, passageQuiz: saved.passageQuiz || entry.passageQuiz }, passage));
                    currentPassage = null;
                    return;
                }
                const passageText = entry.passageQuiz || '';
                if (!passageText.trim()) {
                    currentPassage = null;
                } else if (!currentPassage || currentPassage.text !== passageText) {
                    currentPassage = { _key: nextItemKey(), text: passageText };
                    loadedItems.push({ type: 'passage', passage: currentPassage });
                }
                addLoadedQuestion(entry, currentPassage);
            });
            if (loadedItems.length === 0) loadedItems.push({ type: 'question', question: makeKeyedQuestion() });

            const keyedQuestions = loadedItems.flatMap((it) => (it.type === 'question' ? [it.question] : []));
            const originalValues = new Map<number, QuizQuestion>();
            keyedQuestions.forEach((kq) => originalValues.set(kq._key, { ...kq }));
            originalQuestionValuesRef.current = originalValues;

            setPassageErrors({});
            setItems(loadedItems);
            // A saved quiz whose questions carry different marks must not be flattened (or have its marks locked)
            setApplyMarkToAll(keyedQuestions.every((q) => q.mark === keyedQuestions[0].mark));

            // The document this quiz was created from is listed in the upload box (no originFileObj, so it is never re-imported)
            setQuizFileList(quizDetail.sourceFileName
                ? [{ uid: SAVED_SOURCE_FILE_UID, name: quizDetail.sourceFileName, status: 'done', url: quizDetail.sourceFileUrl || undefined }]
                : []);

            // What was loaded is the saved state: Cancel only saves when the form differs from it
            baselineRef.current = snapshotSignature(buildSnapshot({
                title: quizDetail.title || '',
                description: quizDetail.description || '',
                courseId: quizDetail.courseId || '',
                batchId: quizDetail.batchId || '',
                quizToView: quizDetail.quizToView || '',
                quizAttempt: quizDetail.quizAttempt == null ? '' : String(quizDetail.quizAttempt),
                negativeMark: quizDetail.negativeMark == null ? '' : String(quizDetail.negativeMark),
                wrongAnswersPerDeduction: quizDetail.wrongAnswersPerDeduction == null ? '' : String(quizDetail.wrongAnswersPerDeduction),
                moduleName: quizDetail.moduleName || '',
                sourceFile: quizDetail.sourceFileName ? SAVED_SOURCE_FILE_UID : '',
                items: loadedItems,
            }));
        }
    }, [isEditMode, quizDetail, id, dispatch]);

    // The form right now, as plain data and as a signature to compare with the saved state
    const formSnapshot = useMemo(() => buildSnapshot({
        title,
        description,
        courseId,
        batchId,
        quizToView: quizToViewInput,
        quizAttempt,
        negativeMark,
        wrongAnswersPerDeduction,
        moduleName: modulePush.moduleName,
        sourceFile: quizFileList[0]?.uid || '',
        items,
    }), [title, description, courseId, batchId, quizToViewInput, quizAttempt, negativeMark, wrongAnswersPerDeduction, modulePush.moduleName, quizFileList, items]);
    const formSignature = useMemo(() => snapshotSignature(formSnapshot), [formSnapshot]);

    // A new quiz: the empty form it opened with is the "saved" state
    useEffect(() => {
        if (!isEditMode && baselineRef.current === null) baselineRef.current = formSignature;
    }, [isEditMode, formSignature]);

    useEffect(() => {
        if (!isSaving) return;

        if (saveStatus?.success) {
            const wasDraft = isDraftSaveRef.current;
            isDraftSaveRef.current = false;
            setIsSaving(false);
            savingOverlay.hide();
            // Saved: the copy kept in the browser is no longer needed
            removeQuizBackup(backupKey);
            if (onSaved) {
                // Embedded form (School Book Revision): the host page closes the form and shows the toast
                onSaved(wasDraft);
            } else {
                // Toast is shown by the Quiz list page after landing there — this page unmounts
                // immediately on navigate, so a toast raised here would vanish before it's seen.
                let toastMessage = isEditMode ? 'Quiz updated successfully!' : 'Quiz created successfully!';
                if (wasDraft) toastMessage = 'Saved as draft';
                // A published quiz that was saved is a Draft again
                if (isPublished) toastMessage = `${wasDraft ? 'Saved as draft' : 'Quiz updated'}. Publish it again so students can see it.`;
                navigate('/quiz', { state: { toastMessage, quizType, quizToView, returnTab } });
            }
        }

        if (saveStatus?.error) {
            // A draft that failed to save keeps the admin on the page with everything still filled in
            isDraftSaveRef.current = false;
            showError(saveStatus.error);
            setIsSaving(false);
            savingOverlay.hide();
        }
    }, [saveStatus, isSaving, isEditMode, isPublished, showError, navigate, onSaved, quizType, quizToView, returnTab, backupKey]);

    const handleTitleChange = (_name: string, value: string) => {
        setTitle(value);
        if (titleError) setTitleError('');
    };

    const handleCourseChange = (value: string | string[]) => {
        const stringValue = Array.isArray(value) ? value[0] || '' : value;
        setCourseId(stringValue);
        if (courseError) setCourseError('');

        setBatchId('');
        if (stringValue) {
            dispatch(getBatches({ courseId: stringValue, pageSize: 100 }) as any);
        }
    };

    const handleBatchChange = (value: string | string[]) => {
        const stringValue = Array.isArray(value) ? value[0] || '' : value;
        setBatchId(stringValue);
        if (batchError) setBatchError('');
    };

    const handleQuizAttemptChange = (_name: string, value: string) => {
        setQuizAttempt(value);
        if (quizAttemptError) setQuizAttemptError('');
    };

    // Optional; when filled it must be a whole number of at least 1
    const validateQuizAttempt = (): boolean => {
        const value = quizAttempt.trim();
        if (value && !/^[1-9]\d*$/.test(value)) {
            setQuizAttemptError('Enter a whole number of 1 or more');
            return false;
        }
        return true;
    };

    const appendQuizAttempt = (formData: FormData) => {
        const value = quizAttempt.trim();
        if (value) formData.append('quizAttempt', value);
    };

    // Mark of the first question: what the Negative Mark popup shows as the mark per question
    const markPerQuestion = (items.find((it): it is { type: 'question'; question: KeyedQuizQuestion } => it.type === 'question')?.question.mark || '').trim();

    // Only sent when a value was entered, so a quiz without negative marking is saved exactly as before
    const appendNegativeMark = (formData: FormData) => {
        const negative = negativeMark.trim();
        const perDeduction = wrongAnswersPerDeduction.trim();
        if (!negative && !perDeduction) return;
        if (negative) formData.append('negativeMark', negative);
        if (perDeduction) formData.append('wrongAnswersPerDeduction', perDeduction);
        if (markPerQuestion) formData.append('markPerQuestion', markPerQuestion);
    };

    const handleQuizToViewChange = (value: string | string[]) => {
        const stringValue = Array.isArray(value) ? value[0] || '' : value;
        setQuizToView(stringValue);
        if (quizToViewError) setQuizToViewError('');
        // Course and batch are only required for Paid; a Free quiz may still carry them
        if (stringValue !== PAID_QUIZ) setCourseError('');
    };

    const isBlankQuestion = (q: QuizQuestion) =>
        !q.questionText.trim() && !q.optionA.trim() && !q.optionB.trim() && !q.optionC.trim() && !q.optionD.trim() && !q.correctOption;

    // Keys of the questions that came from the uploaded file, so removing/replacing the file removes exactly those
    const importedKeysRef = useRef<Set<number>>(new Set());
    // Bumped on every upload/delete so a slow import response for a file that's since been removed or replaced is ignored
    const importRequestIdRef = useRef(0);

    // Drops the questions imported from the file; keeps anything the admin typed, and never leaves the list empty
    const removeImportedItems = () => {
        const keys = importedKeysRef.current;
        if (keys.size === 0) return;
        importedKeysRef.current = new Set();

        setItems((prev) => {
            const rest = prev.filter((it) => !keys.has(getItemKey(it)));
            return rest.length > 0 ? rest : [{ type: 'question', question: makeKeyedQuestion() }];
        });
        setQuestionErrors((prev) => {
            const next = { ...prev };
            keys.forEach((key) => delete next[key]);
            return next;
        });
    };

    // Reads the uploaded document through /Quiz/import and fills the question list from the response.
    // Blank placeholder questions are replaced; questions the admin already typed are kept and the imported ones follow.
    const importQuestionsFromFile = async (file: File) => {
        const requestId = ++importRequestIdRef.current;
        setIsImporting(true);
        setImportWarnings([]);
        setImportSkipped([]);
        setImportTotalFound(0);
        try {
            const res = await superSalesAPI.importQuiz(file);
            if (requestId !== importRequestIdRef.current) return;

            const data = res?.data?.data;
            const importedQuestions: ImportedQuestion[] = Array.isArray(data?.questions) ? data.questions : [];
            // Shown under the upload, even when nothing could be read
            setImportSkipped(Array.isArray(data?.skipped) ? data.skipped : []);
            setImportTotalFound(Number(data?.totalFoundInDocument) || 0);

            if (importedQuestions.length === 0) {
                showError(res?.data?.message || 'No questions could be read from the document');
                setQuizFileList([]);
                return;
            }

            // Taken from the questions as they are now, i.e. before a blank placeholder that holds the mark is replaced
            const markForImported = applyMarkToAllRef.current
                ? (itemsRef.current.find((it) => it.type === 'question') as { question: KeyedQuizQuestion } | undefined)?.question.mark || ''
                : '';
            const imported: ListItem[] = importedQuestions.map((q) => ({
                type: 'question' as const,
                question: makeKeyedQuestion({
                    ...emptyQuestion(),
                    questionText: q.questionText || '',
                    optionA: q.optionA || '',
                    optionB: q.optionB || '',
                    optionC: q.optionC || '',
                    optionD: q.optionD || '',
                    correctOption: q.correctOption || '',
                    mark: markForImported,
                }),
            }));

            // Anything from a previous import goes first, so a second upload never stacks on top of the first
            const previousKeys = importedKeysRef.current;
            importedKeysRef.current = new Set(imported.map(getItemKey));

            setItems((prev) => [
                ...prev.filter((it) => !previousKeys.has(getItemKey(it)) && (it.type !== 'question' || !isBlankQuestion(it.question))),
                ...imported,
            ]);
            setQuestionErrors((prev) => {
                const next = { ...prev };
                previousKeys.forEach((key) => delete next[key]);
                return next;
            });
            showSuccess(res?.data?.message || `${importedQuestions.length} questions imported`);

            setImportWarnings(Array.isArray(data?.warnings) ? data.warnings : []);
        } catch (error: any) {
            if (requestId !== importRequestIdRef.current) return;
            showError(error?.response?.data?.message || error?.message || 'Failed to read questions from the document');
            setQuizFileList([]);
        } finally {
            if (requestId === importRequestIdRef.current) setIsImporting(false);
        }
    };

    // Deleting the saved document: the quiz is updated right away with { removeSourceFile: true }, and the questions
    // on the right (they came from that document) are cleared. The file stays listed if the request fails.
    const removeSavedSourceFile = async () => {
        if (!id) return;
        setIsRemovingDocument(true);
        try {
            const res = await superSalesAPI.removeQuizSourceFile(id);
            setQuizFileList([]);
            setItems([{ type: 'question', question: makeKeyedQuestion() }]);
            setQuestionErrors({});
            originalQuestionValuesRef.current = new Map();
            importedKeysRef.current = new Set();
            showSuccess(res?.data?.message || 'Document removed');
        } catch (error: any) {
            showError(error?.response?.data?.message || error?.message || 'Failed to remove the document');
        } finally {
            setIsRemovingDocument(false);
            setIsRemoveDocumentOpen(false);
        }
    };

    const handleQuizFileChange = (files: UploadFile[]) => {
        // Editing: a listed file that was not just picked is the saved one; deleting it asks first, then calls the API
        const hasSavedFile = isEditMode && quizFileList.some((file) => !file.originFileObj);
        if (hasSavedFile && files.length === 0) {
            setIsRemoveDocumentOpen(true);
            return;
        }

        setQuizFileList(files);

        if (files.length === 0) {
            // File removed: cancel any import still in flight and clear everything that came from it
            importRequestIdRef.current += 1;
            setIsImporting(false);
            setImportWarnings([]);
            setImportSkipped([]);
            setImportTotalFound(0);
            removeImportedItems();
            return;
        }

        const file = files[0]?.originFileObj;
        if (file) {
            importQuestionsFromFile(file as File);
        }
    };

    const insertItemAfter = (afterKey: number, newItem: ListItem) => {
        setItems((prev) => {
            const idx = prev.findIndex((it) => getItemKey(it) === afterKey);
            if (idx === -1) return [...prev, newItem];
            const next = [...prev];
            next.splice(idx + 1, 0, newItem);
            return next;
        });
    };

    // Mark of the first question, which new and imported questions copy while "applicable for all" is checked
    const sharedMark = () => {
        if (!applyMarkToAll) return '';
        const first = items.find((it): it is { type: 'question'; question: KeyedQuizQuestion } => it.type === 'question');
        return first?.question.mark || '';
    };

    // Added from a passage (or from one of its questions) the new question belongs to that passage too
    const addQuestionAfter = (afterKey: number) => {
        const after = items.find((it) => getItemKey(it) === afterKey);
        const passageKey = after?.type === 'passage' ? after.passage._key : after?.type === 'question' ? after.question.passageKey : undefined;
        const question = makeKeyedQuestion({ ...emptyQuestion(), mark: sharedMark() });
        insertItemAfter(afterKey, { type: 'question', question: passageKey === undefined ? question : { ...question, passageKey } });
    };

    // "Passage Quiz": a passage block with its first question, added after everything that is already there
    const addPassage = () => {
        const passage: KeyedPassage = { _key: nextItemKey(), text: '' };
        const question = { ...makeKeyedQuestion({ ...emptyQuestion(), mark: sharedMark() }), passageKey: passage._key };
        setItems((prev) => [...prev, { type: 'passage', passage }, { type: 'question', question }]);
    };

    // A regular question after everything that is already there (even after a passage section)
    const addQuestionAtEnd = () => {
        setItems((prev) => [...prev, { type: 'question', question: makeKeyedQuestion({ ...emptyQuestion(), mark: sharedMark() }) }]);
    };

    const handlePassageChange = (key: number, text: string) => {
        setItems((prev) => prev.map((it) => (it.type === 'passage' && it.passage._key === key ? { ...it, passage: { ...it.passage, text } } : it)));
        setPassageErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const addSectionAfter = (afterKey: number) => insertItemAfter(afterKey, { type: 'section', section: makeKeyedSection() });

    // Removing a passage keeps its questions (they become ordinary questions); a passage left without questions goes too
    const removeItem = (key: number) => {
        setItems((prev) => {
            const removed = prev.find((it) => getItemKey(it) === key);
            const rest = prev
                .filter((it) => getItemKey(it) !== key)
                .map((it) => (
                    removed?.type === 'passage' && it.type === 'question' && it.question.passageKey === key
                        ? { ...it, question: { ...it.question, passageKey: undefined } }
                        : it
                ));
            const usedPassageKeys = new Set(rest.flatMap((it) => (it.type === 'question' && it.question.passageKey !== undefined ? [it.question.passageKey] : [])));
            return rest.filter((it) => it.type !== 'passage' || usedPassageKeys.has(it.passage._key));
        });
        setQuestionErrors((prev) => {
            if (!(key in prev)) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const handleQuestionFieldChange = (key: number, field: keyof QuizQuestion, value: string) => {
        setItems((prev) => prev.map((it) => (
            it.type === 'question' && it.question._key === key
                ? { ...it, question: { ...it.question, [field]: value } }
                : it
        )));
        setQuestionErrors((prev) => {
            if (!prev[key]?.[field]) return prev;
            const next = { ...prev, [key]: { ...prev[key] } };
            delete next[key][field];
            return next;
        });
    };

    // When "applicable for all question" is checked, editing any question's mark cascades to every question
    const handleMarkChange = (key: number, value: string) => {
        setItems((prev) => prev.map((it) => (
            it.type === 'question' && (applyMarkToAll || it.question._key === key)
                ? { ...it, question: { ...it.question, mark: value } }
                : it
        )));
        setQuestionErrors((prev) => {
            const next = { ...prev };
            let changed = false;
            Object.keys(next).forEach((k) => {
                const numKey = Number(k);
                if ((applyMarkToAll || numKey === key) && next[numKey]?.mark) {
                    next[numKey] = { ...next[numKey] };
                    delete next[numKey].mark;
                    changed = true;
                }
            });
            return changed ? next : prev;
        });
    };

    const handleApplyMarkToAllChange = (checked: boolean) => {
        setApplyMarkToAll(checked);
        if (!checked) return;

        const firstQuestion = items.find((it): it is { type: 'question'; question: KeyedQuizQuestion } => it.type === 'question');
        const markValue = firstQuestion?.question.mark || '';

        setItems((prev) => prev.map((it) => (
            it.type === 'question' ? { ...it, question: { ...it.question, mark: markValue } } : it
        )));
        setQuestionErrors((prev) => {
            const next = { ...prev };
            let changed = false;
            Object.keys(next).forEach((k) => {
                const numKey = Number(k);
                if (next[numKey]?.mark) {
                    next[numKey] = { ...next[numKey] };
                    delete next[numKey].mark;
                    changed = true;
                }
            });
            return changed ? next : prev;
        });
    };

    const handleSectionFieldChange = (key: number, field: keyof Omit<KeyedSection, '_key'>, value: string) => {
        setItems((prev) => prev.map((it) => (
            it.type === 'section' && it.section._key === key
                ? { ...it, section: { ...it.section, [field]: value } }
                : it
        )));
    };

    const handleImageChange = (key: number, imageKey: keyof QuizQuestionImages, file: File, previewUrl: string) => {
        // The picture takes the place of that text, so a "Required" error on it no longer applies
        const textField = imageKey === 'question' ? 'questionText' : imageKey;
        setQuestionErrors((prev) => {
            if (!prev[key]?.[textField as keyof QuizQuestion]) return prev;
            const next = { ...prev, [key]: { ...prev[key] } };
            delete next[key][textField as keyof QuizQuestion];
            return next;
        });
        setItems((prev) => prev.map((it) => (
            it.type === 'question' && it.question._key === key
                ? {
                    ...it,
                    question: {
                        ...it.question,
                        images: { ...it.question.images, [imageKey]: previewUrl },
                        imageFiles: { ...it.question.imageFiles, [imageKey]: file },
                    },
                }
                : it
        )));
    };

    const handleImageRemove = (key: number, imageKey: keyof QuizQuestionImages) => {
        setItems((prev) => prev.map((it) => {
            if (it.type !== 'question' || it.question._key !== key) return it;
            const images = { ...it.question.images };
            delete images[imageKey];
            const imageFiles = { ...it.question.imageFiles };
            delete imageFiles[imageKey];
            return { ...it, question: { ...it.question, images, imageFiles } };
        }));
    };

    // Applies a multi-line paste across option A-D in order (keeps each line's text as-is)
    const applySmartOptionsPaste = (key: number, pastedText: string): boolean => {
        if (!pastedText.includes('\n')) return false;
        const parsedLines = parsePastedOptionsList(pastedText);
        if (parsedLines.length < 2) return false;

        setItems((prev) => prev.map((it) => {
            if (it.type !== 'question' || it.question._key !== key) return it;
            const updatedQuestion = { ...it.question };
            QUESTION_OPTION_KEYS.forEach((optionKey, keyIndex) => {
                if (parsedLines[keyIndex] !== undefined) updatedQuestion[optionKey] = parsedLines[keyIndex];
            });
            return { ...it, question: updatedQuestion };
        }));
        setQuestionErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev, [key]: { ...prev[key] } };
            QUESTION_OPTION_KEYS.forEach((optionKey) => delete next[key][optionKey]);
            return next;
        });
        return true;
    };

    const validateSingleField = (rules: Record<string, ValidationRule>, field: string, rawValue: string): string => {
        const rule = rules[field];
        if (!rule) return '';

        const value = String(rawValue ?? '').trim();

        if (rule.required && !value) {
            return rule.errorMessages.required || 'This field is required';
        }
        if (rule.maxLength !== undefined && value.length > rule.maxLength) {
            return rule.errorMessages.maxLength || `Must not exceed ${rule.maxLength} characters.`;
        }
        if (rule.pattern && value && !rule.pattern.test(value)) {
            return rule.errorMessages.pattern || 'Invalid format.';
        }
        return '';
    };

    const questions = items.filter((it): it is { type: 'question'; question: KeyedQuizQuestion } => it.type === 'question').map((it) => it.question);

    // A question that has anything in it: text, an option, the answer or a picture (a mark alone, which "apply to all"
    // copies onto every card, doesn't count)
    const questionHasData = (q: KeyedQuizQuestion) =>
        [q.questionText, q.optionA, q.optionB, q.optionC, q.optionD, q.correctOption].some((value) => Boolean(richTextToPlain(value || '').trim()) || /<img/i.test(value || '')) ||
        Object.values(q.images).some(Boolean);

    const validate = (): boolean => {
        let isValid = true;

        // Edit mode: values the admin left untouched (e.g. an empty mark saved earlier) are not re-validated
        const titleValidationError = isEditMode && title === originalTitleRef.current
            ? ''
            : validateSingleField(QUIZ_VALIDATION_RULES, 'title', title);
        if (titleValidationError) {
            setTitleError(titleValidationError);
            isValid = false;
        }

        const quizToViewValidationError = isEditMode && quizToView === originalQuizToViewRef.current
            ? ''
            : validateSingleField(QUIZ_VALIDATION_RULES, 'quizToView', quizToView);
        if (quizToViewValidationError) {
            setQuizToViewError(quizToViewValidationError);
            isValid = false;
        }

        if (courseBatchRequired && !courseId) {
            setCourseError('Course is required');
            isValid = false;
        }
        if (courseBatchRequired && !batchId) {
            setBatchError('Batch is required');
            isValid = false;
        }

        if (!validateQuizAttempt()) {
            isValid = false;
        }

        if (!validateQuestions()) {
            isValid = false;
        }

        return isValid;
    };

    // Checks every question (and that there is at least one); shows the errors on the cards
    const validateQuestions = (): boolean => {
        let isValid = questions.length > 0;

        const newQuestionErrors: QuestionErrors = {};
        questions.forEach((q) => {
            const original = isEditMode ? originalQuestionValuesRef.current.get(q._key) : undefined;
            const fieldErrors: Partial<Record<keyof QuizQuestion, string>> = {};
            (Object.keys(QUIZ_QUESTION_VALIDATION_RULES) as (keyof QuizQuestion)[]).forEach((field) => {
                if (original && original[field] === q[field]) return;
                // The question text and the options may be an image instead of text
                if (field !== 'mark' && field !== 'correctOption' && q.images[TEXT_FIELD_IMAGE_KEYS[field] as keyof QuizQuestionImages]) return;
                const error = validateSingleField(QUIZ_QUESTION_VALIDATION_RULES, field, q[field] as string);
                if (error) fieldErrors[field] = error;
            });
            // Option D may be left empty, but then it can't be the correct answer
            if (q.correctOption === 'D' && !q.optionD.trim() && !q.images.optionD) {
                fieldErrors.correctOption = 'Option D is empty';
            }
            if (Object.keys(fieldErrors).length > 0) {
                newQuestionErrors[q._key] = fieldErrors;
                isValid = false;
            }
        });
        setQuestionErrors(newQuestionErrors);

        // A passage that has questions needs its text
        const linkedPassageKeys = new Set(questions.flatMap((q) => (q.passageKey !== undefined ? [q.passageKey] : [])));
        const newPassageErrors: Record<number, string> = {};
        items.forEach((it) => {
            if (it.type === 'passage' && linkedPassageKeys.has(it.passage._key) && !it.passage.text.trim()) {
                newPassageErrors[it.passage._key] = 'Passage is required';
                isValid = false;
            }
        });
        setPassageErrors(newPassageErrors);

        return isValid;
    };

    // ASP.NET Core's [FromForm] binder expects dot notation for List<T> items (e.g. "questions[0].questionText"),
    // not bracket-in-bracket — IFormFile properties in particular only bind on an exact path match.
    // Editing: the question had a saved image in this slot and the admin has taken it away (without picking another)
    const isSavedImageRemoved = (q: KeyedQuizQuestion, imageKey: keyof QuizQuestionImages): boolean => {
        const original = isEditMode ? originalQuestionValuesRef.current.get(q._key) : undefined;
        return Boolean(original?.[IMAGE_URL_FIELD_NAMES[imageKey]]) && !q.images[imageKey];
    };

    // Draft saves (`asDraft`): only the questions with something in them, and only the fields that are filled in (an
    // empty answer or mark would be refused, a missing one is just listed in missingForPublish)
    const appendQuestionsToFormData = (formData: FormData, asDraft = false) => {
        const passageTexts = new Map<number, string>();
        items.forEach((it) => {
            if (it.type === 'passage') passageTexts.set(it.passage._key, it.passage.text);
        });

        const appendField = (name: string, value: string) => {
            if (asDraft && !String(value ?? '').trim()) return;
            formData.append(name, value);
        };

        questions.filter((q) => !asDraft || questionHasData(q)).forEach((q, index) => {
            appendField(`questions[${index}].questionText`, q.questionText);
            appendField(`questions[${index}].optionA`, q.optionA);
            appendField(`questions[${index}].optionB`, q.optionB);
            appendField(`questions[${index}].optionC`, q.optionC);
            appendField(`questions[${index}].optionD`, q.optionD);
            appendField(`questions[${index}].correctOption`, q.correctOption);
            appendField(`questions[${index}].mark`, q.mark);
            // Every question of a passage carries the passage text; one taken out of its passage clears the saved one
            const passageText = q.passageKey !== undefined ? passageTexts.get(q.passageKey) : undefined;
            if (passageText?.trim()) {
                formData.append(`questions[${index}].passageQuiz`, passageText);
            } else if (isEditMode && originalQuestionValuesRef.current.get(q._key)?.passageQuiz) {
                formData.append(`questions[${index}].passageQuiz`, '');
            }

            (Object.keys(IMAGE_FIELD_NAMES) as (keyof QuizQuestionImages)[]).forEach((imageKey) => {
                const fieldName = `questions[${index}].${IMAGE_FIELD_NAMES[imageKey]}`;
                const file = q.imageFiles[imageKey];
                if (file) {
                    formData.append(fieldName, file);
                } else if (isSavedImageRemoved(q, imageKey)) {
                    const imageField = IMAGE_FIELD_NAMES[imageKey];
                    formData.append(`questions[${index}].remove${imageField.charAt(0).toUpperCase()}${imageField.slice(1)}`, 'true');
                }
            });
        });
    };

    // A newly uploaded document, sent as `sourceFile` on create and update (the saved one has no file object, so it is never re-sent)
    const appendSourceFile = (formData: FormData) => {
        const sourceFile = quizFileList[0]?.originFileObj;
        if (!sourceFile) return;
        // formData.append('file', sourceFile);
        formData.append('sourceFile', sourceFile);
    };

    // Full-screen "Saving..." indicator, painted before the heavy work of a save begins; it stays until the request ends
    // (success leaves the page, a failure hides it)
    const beginSaving = async () => {
        savingOverlay.show(isEditMode ? 'Updating quiz...' : 'Creating quiz...');
        await waitForPaint();
    };

    // School Book Revision quiz: sent with its title, always as a Free quiz (no course/batch), the
    // folder / sub folder picked on that form, and the questions
    const submitSchoolBookQuiz = async (fields: Record<string, string>) => {
        // The indicator goes up before the (slow, for a big quiz) check and request building start
        await beginSaving();
        const titleValidationError = validateSingleField(QUIZ_VALIDATION_RULES, 'title', title);
        if (titleValidationError) setTitleError(titleValidationError);
        const attemptValid = validateQuizAttempt();

        // Run the question check even when the title failed, so every error shows at once
        const questionsValid = validateQuestions();
        if (titleValidationError || !attemptValid || !questionsValid) {
            savingOverlay.hide();
            showError(questions.length === 0 ? 'Please add at least one question' : 'Please fix the errors in the form');
            return;
        }

        const formData = new FormData();
        formData.append('title', title);
        formData.append('description', description);
        formData.append('quizToView', SCHOOL_QUIZ_TO_VIEW);
        formData.append('quizType', SCHOOL_QUIZ_TYPE);
        modulePush.appendTo(formData);
        appendQuizAttempt(formData);
        appendNegativeMark(formData);
        Object.entries(fields).forEach(([name, value]) => formData.append(name, value));
        appendSourceFile(formData);
        appendQuestionsToFormData(formData);

        sendSave(formData);
    };

    // POST the first time; once the quiz has an id, PUT to that id (never a second POST, which would duplicate it)
    const sendSave = async (formData: FormData) => {
        setIsSaving(true);
        const quizId = savedIdRef.current;
        if (quizId) {
            dispatch(updateQuiz({ id: quizId, formData }) as any);
            return;
        }
        const action = await dispatch(createQuiz(formData) as any);
        const newId = (action as { payload?: { id?: unknown } } | undefined)?.payload?.id;
        if (typeof newId === 'string' && newId) savedIdRef.current = newId;
    };

    // `extraFields` are added to the request as-is (e.g. the folder / sub folder of a folder based quiz).
    // `confirmed`: the admin already agreed that saving a Published quiz unpublishes it.
    const handleSubmit = async (extraFields?: Record<string, string>, confirmed = false) => {
        // The indicator goes up before the (slow, for a big quiz) check and request building start
        await beginSaving();
        if (!validate()) {
            savingOverlay.hide();
            showError(questions.length === 0 ? 'Please add at least one question' : 'Please fix the errors in the form');
            return;
        }
        if (isPublished && !confirmed) {
            savingOverlay.hide();
            pendingFieldsRef.current = extraFields;
            setConfirmKind('publishedUpdate');
            return;
        }

        const formData = new FormData();
        formData.append('title', title);
        formData.append('description', description);
        formData.append('quizToView', quizToView);
        formData.append('quizType', quizType);
        if (extraFields) Object.entries(extraFields).forEach(([name, value]) => formData.append(name, value));
        modulePush.appendTo(formData);
        appendQuizAttempt(formData);
        appendNegativeMark(formData);
        // Course / batch go with competitive quizzes, Paid and Free alike, on create and on update (they can be changed when
        // editing); a Daily quiz has neither
        if (!isCourseLess && !isFolderQuiz) {
            if (isPaid || batchId) formData.append('batchId', batchId);
            if (courseId) formData.append('courseId', courseId);
        }

        appendSourceFile(formData);

        appendQuestionsToFormData(formData);

        sendSave(formData);
    };

    // Back to the list: on the tab this quiz belongs to, or the tab it was opened from (e.g. Drafts)
    const handleCancel = () => {
        navigate('/quiz', { state: { quizType, quizToView, returnTab } });
    };

    // --- Drafts: unsaved changes, save on Cancel / Back, local backup ---

    // Anything differs from the saved state (for a new quiz: anything was entered). `extraFields` are the folder
    // fields, passed in by the page only when the admin changed the folder there.
    const hasUnsavedChanges = (extraFields?: Record<string, string>) =>
        (baselineRef.current !== null && formSignature !== baselineRef.current) ||
        Boolean(extraFields && (isEditMode || Object.values(extraFields).some(Boolean)));

    const [confirmKind, setConfirmKind] = useState<ConfirmKind | null>(null);
    const pendingFieldsRef = useRef<Record<string, string> | undefined>(undefined);
    // How this form goes back without saving (the page navigates; the embedded School Book form closes itself)
    const leaveRef = useRef<() => void>(handleCancel);

    // Cancel / Back. Nothing changed: leave (no API call). Changed: a Draft or a new quiz asks to save it as a draft;
    // a Published quiz asks first, since saving would unpublish it.
    const requestCancel = (cancelOptions?: { extraFields?: Record<string, string>; leave?: () => void }) => {
        if (isSaving) return;
        const leave = cancelOptions?.leave ?? handleCancel;
        if (!hasUnsavedChanges(cancelOptions?.extraFields)) {
            removeQuizBackup(backupKey);
            leave();
            return;
        }
        pendingFieldsRef.current = cancelOptions?.extraFields;
        leaveRef.current = leave;
        setConfirmKind(isPublished ? 'publishedCancel' : 'draft');
    };

    // Editing a saved quiz sends only what changed (`saved` is the quiz as loaded); a new one sends what is filled in
    const appendIfChanged = (formData: FormData, name: string, value: string, saved: QuizRecord | null, savedValue?: string | number | null) => {
        if (saved ? value !== (savedValue == null ? '' : String(savedValue)) : Boolean(value)) formData.append(name, value);
    };

    // The request of a draft save: not validated (a draft may be unfinished), never with `sendPush`
    const buildDraftFormData = (folderFields?: Record<string, string>) => {
        const formData = new FormData();
        const saved = isEditMode && quizDetail ? quizDetail : null;
        // quizType is required, even for a draft; an existing quiz keeps its type
        if (!saved) formData.append('quizType', isSchoolBook ? SCHOOL_QUIZ_TYPE : quizType);
        appendIfChanged(formData, 'title', title, saved, saved?.title);
        const descriptionChanged = saved
            ? description !== (saved.description || '') && richTextToPlain(description).trim() !== richTextToPlain(saved.description || '').trim()
            : Boolean(richTextToPlain(description).trim()) || /<img/i.test(description);
        if (descriptionChanged) formData.append('description', description);
        appendIfChanged(formData, 'quizToView', isSchoolBook ? SCHOOL_QUIZ_TO_VIEW : quizToView, saved, saved?.quizToView);

        // Course / batch (competitive quizzes). A new course goes with its batch: a course sent alone drops the old batch.
        // An empty value clears it, so one is only sent empty when the admin cleared it.
        if (!isCourseLess && !isFolderQuiz && !isSchoolBook) {
            if (!saved) {
                if (courseId) formData.append('courseId', courseId);
                if (batchId) formData.append('batchId', batchId);
            } else if (courseId !== (saved.courseId || '')) {
                formData.append('courseId', courseId);
                formData.append('batchId', batchId);
            } else if (batchId !== (saved.batchId || '')) {
                formData.append('batchId', batchId);
            }
        }
        if (folderFields) {
            appendIfChanged(formData, 'folderId', folderFields.folderId || '', saved, saved?.folderId);
            appendIfChanged(formData, 'subFolderId', folderFields.subFolderId || '', saved, saved?.subFolderId);
        }

        appendIfChanged(formData, 'quizAttempt', quizAttempt.trim(), saved, saved?.quizAttempt);
        appendIfChanged(formData, 'negativeMark', negativeMark.trim(), saved, saved?.negativeMark);
        appendIfChanged(formData, 'wrongAnswersPerDeduction', wrongAnswersPerDeduction.trim(), saved, saved?.wrongAnswersPerDeduction);
        if ((formData.has('negativeMark') || formData.has('wrongAnswersPerDeduction')) && markPerQuestion) {
            formData.append('markPerQuestion', markPerQuestion);
        }
        appendIfChanged(formData, 'moduleName', modulePush.moduleName, saved, saved?.moduleName);
        appendSourceFile(formData);
        // Always the full list, in on-screen order: it replaces the saved one
        appendQuestionsToFormData(formData, true);
        return formData;
    };

    // Save as a draft (POST for a new quiz, PUT to its id after that), then leave once it is saved. A failure shows the
    // message and keeps the admin on the page with everything still filled in.
    const saveDraft = async () => {
        const folderFields = pendingFieldsRef.current;
        setConfirmKind(null);
        savingOverlay.show('Saving draft...');
        await waitForPaint();
        isDraftSaveRef.current = true;
        sendSave(buildDraftFormData(folderFields));
    };

    // --- Local backup (a closed tab, a refresh or a crash can't go through Cancel) ---

    // Whether the form has been checked for a copy from earlier; nothing is written over it before then
    const backupCheckedRef = useRef(false);
    useEffect(() => {
        if (backupCheckedRef.current || baselineRef.current === null) return;
        backupCheckedRef.current = true;
        const backup = readQuizBackup(backupKey);
        if (backup && snapshotSignature(backup.snapshot) !== baselineRef.current) {
            setConfirmKind('restore');
        } else if (backup) {
            removeQuizBackup(backupKey);
        }
    }, [backupKey, formSignature, quizDetail]);

    // A few seconds after the last change: keep a copy while there are unsaved changes, drop it when there are none
    useEffect(() => {
        if (!backupCheckedRef.current || confirmKind === 'restore' || baselineRef.current === null) return;
        const timer = window.setTimeout(() => {
            if (formSignature === baselineRef.current) {
                removeQuizBackup(backupKey);
            } else {
                writeQuizBackup(backupKey, { savedAt: new Date().toISOString(), quizId: savedIdRef.current, snapshot: formSnapshot });
            }
        }, BACKUP_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [formSignature, formSnapshot, confirmKind, backupKey]);

    const restoreBackup = () => {
        const backup = readQuizBackup(backupKey);
        setConfirmKind(null);
        if (!backup) return;
        const saved = backup.snapshot;
        setTitle(saved.title);
        setDescription(saved.description);
        setCourseId(saved.courseId);
        setBatchId(saved.batchId);
        if (saved.courseId) dispatch(getBatches({ courseId: saved.courseId, pageSize: 100 }) as any);
        setQuizToView(saved.quizToView);
        setQuizAttempt(saved.quizAttempt);
        setNegativeMark(saved.negativeMark);
        setWrongAnswersPerDeduction(saved.wrongAnswersPerDeduction);
        modulePush.reset({ moduleName: saved.moduleName, sendPush: modulePush.sendPush });
        setItems(restoreItems(saved.items));
        // A copy of a quiz that was already saved as a draft goes on being saved to that quiz
        if (!isEditMode && backup.quizId) savedIdRef.current = backup.quizId;
    };

    // What a button of the draft popups does
    const handleConfirmAction = (action: QuizConfirmAction) => {
        switch (action) {
            case 'saveDraft':
                saveDraft();
                break;
            case 'saveUpdate':
                setConfirmKind(null);
                handleSubmit(pendingFieldsRef.current, true);
                break;
            case 'discardChanges':
                // Leave without saving
                removeQuizBackup(backupKey);
                setConfirmKind(null);
                leaveRef.current();
                break;
            case 'restore':
                restoreBackup();
                break;
            case 'discardBackup':
                removeQuizBackup(backupKey);
                setConfirmKind(null);
                break;
            default:
                setConfirmKind(null);
        }
    };
    const activeDialog = confirmKind ? CONFIRM_DIALOGS[confirmKind] : null;

    // What still has to be done before this draft can be published (from the server)
    const missingForPublish = isEditMode && quizDetail?.status === DRAFT_QUIZ_STATUS && Array.isArray(quizDetail.missingForPublish)
        ? quizDetail.missingForPublish
        : null;

    return {
        isEditMode,
        quizDetail,
        coursesArray,
        batchesArray,
        batchesLoading,
        loading,
        isSaving,
        title,
        description,
        setDescription,
        courseId,
        batchId,
        quizToView,
        isQuizToViewFixed: fixedQuizToView !== undefined,
        isPaid,
        quizType,
        isFolderQuiz,
        courseBatchRequired,
        modulePushFieldProps: modulePush.fieldProps,
        items,
        questionCount: questions.length,
        titleError,
        courseError,
        batchError,
        quizAttempt,
        quizAttemptError,
        handleQuizAttemptChange,
        negativeMark,
        wrongAnswersPerDeduction,
        markPerQuestion,
        setNegativeMark,
        setWrongAnswersPerDeduction,
        isCourseLess,
        quizToViewError,
        questionErrors,
        passageErrors,
        applyMarkToAll,
        quizFileList,
        isImporting,
        importWarnings,
        importSkipped,
        importTotalFound,
        handleQuizFileChange,
        documentRemoval: {
            open: isRemoveDocumentOpen,
            loading: isRemovingDocument,
            onConfirm: removeSavedSourceFile,
            onCancel: () => setIsRemoveDocumentOpen(false),
        },
        handleTitleChange,
        handleCourseChange,
        handleBatchChange,
        handleQuizToViewChange,
        addQuestionAfter,
        addPassage,
        addQuestionAtEnd,
        handlePassageChange,
        addSectionAfter,
        removeItem,
        handleQuestionFieldChange,
        handleMarkChange,
        handleApplyMarkToAllChange,
        handleSectionFieldChange,
        handleImageChange,
        handleImageRemove,
        applySmartOptionsPaste,
        handleSubmit,
        submitSchoolBookQuiz,
        handleCancel,
        requestCancel,
        // Props of <QuizConfirmModal />
        confirmDialog: {
            open: Boolean(activeDialog),
            title: activeDialog?.title ?? '',
            message: activeDialog?.message ?? '',
            buttons: activeDialog?.buttons ?? [],
            closeAction: activeDialog?.closeAction ?? 'close',
            onAction: handleConfirmAction,
        },
        missingForPublish,
        toastMessages,
        hideToast,
    };
};
