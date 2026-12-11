import dayjs from 'dayjs';
﻿import type { ReactNode } from 'react';
import { PlusOutlined, PictureOutlined } from '@ant-design/icons';
import type { ITableColumn } from '../../components/Table/ITable';
import { formatDate } from '../../utils/dateUtils';
import StatusBadge from '../../components/Table/StatusBadge';
import { renderTruncatedCellWithTooltip } from '../../utils/tableCellRender';
import { compareText } from './quizTableUtils';
import { Tooltip } from 'antd';
import { DRAFT_QUIZ_STATUS, UNTITLED_QUIZ } from './quizDraft';
import { competitiveScopeColumns } from './competitive/columns';
import { previousYearScopeColumns } from './previousYear/columns';

// A passage with the questions about it (what GET /quiz/{id} lists in place of those questions)
export interface QuizPassageGroup {
    passageQuiz: string;
    questions: QuizQuestion[];
}

export type QuizQuestionEntry = QuizQuestion | QuizPassageGroup;

export const isPassageGroup = (entry: QuizQuestionEntry): entry is QuizPassageGroup =>
    Array.isArray((entry as QuizPassageGroup).questions);

// Every question of the quiz in order, with the passage groups opened up
export const flattenQuizQuestions = (entries?: QuizQuestionEntry[] | null): QuizQuestion[] =>
    (entries || []).flatMap((entry) => (isPassageGroup(entry) ? entry.questions : [entry]));

export interface QuizQuestion {
    questionNumber?: number;
    questionText: string;
    questionImageUrl?: string;
    questionImageKey?: string;
    optionA: string;
    optionAImageUrl?: string;
    optionAImageKey?: string;
    optionB: string;
    optionBImageUrl?: string;
    optionBImageKey?: string;
    optionC: string;
    optionCImageUrl?: string;
    optionCImageKey?: string;
    optionD: string;
    optionDImageUrl?: string;
    optionDImageKey?: string;
    correctOption: string;
    mark: string;
    // The passage this question is about (several questions can share one)
    passageQuiz?: string | null;
}

// Client-side image state for a question and its options: `images` holds whatever should be
// previewed (an existing S3 URL loaded on edit, or a data URL for a freshly picked file), while
// `imageFiles` holds only newly picked files â€” the ones that actually need to be uploaded.
export interface QuizQuestionImages {
    question?: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
}

export interface QuizQuestionImageFiles {
    question?: File;
    optionA?: File;
    optionB?: File;
    optionC?: File;
    optionD?: File;
}

export const QUESTION_OPTION_KEYS: (keyof Pick<QuizQuestion, 'optionA' | 'optionB' | 'optionC' | 'optionD'>)[] = [
    'optionA',
    'optionB',
    'optionC',
    'optionD',
];

// Maps a client-side image slot to the multipart form field name the API expects for a new upload
export const IMAGE_FIELD_NAMES: Record<keyof QuizQuestionImages, string> = {
    question: 'questionImage',
    optionA: 'optionAImage',
    optionB: 'optionBImage',
    optionC: 'optionCImage',
    optionD: 'optionDImage',
};

// Maps a client-side image slot to the QuizQuestion field that holds its existing S3 URL (GET response)
export const IMAGE_URL_FIELD_NAMES: Record<keyof QuizQuestionImages, keyof QuizQuestion> = {
    question: 'questionImageUrl',
    optionA: 'optionAImageUrl',
    optionB: 'optionBImageUrl',
    optionC: 'optionCImageUrl',
    optionD: 'optionDImageUrl',
};

// Google Forms-style right-side rail shown on every question/section card. `onlyForQuestions`
// hides the action for section (Title and description) cards, where it doesn't apply.
export interface RailAction {
    key: 'addQuestion' | 'addSection' | 'addImage';
    tooltip: string;
    icon?: ReactNode;
    label?: string;
    onlyForQuestions?: boolean;
}

export const QUESTION_ITEM_RAIL_ACTIONS: RailAction[] = [
    { key: 'addQuestion', tooltip: 'Add Question', icon: <PlusOutlined /> },
    // { key: 'addSection', tooltip: 'Add Title and Description', label: 'Tt' },
    { key: 'addImage', tooltip: 'Add Question Image', icon: <PictureOutlined />, onlyForQuestions: true },
];

// Parses a multi-line paste (e.g. "(A) RNJ\n(B) SNK") into one option string per line.
// The label/marker (e.g. "(A)", "A.", "1.") is kept as part of the option text, not stripped.
export const parsePastedOptionsList = (text: string): string[] =>
    text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

// "Quiz To View" value for which a batch applies (a Free quiz has no batch)
export const QUIZ_TO_VIEW_PAID = 'Paid';

// Number of times a student may attempt the quiz (optional)
export const QUIZ_ATTEMPT_FIELD = [
    {
        name: 'quizAttempt',
        label: 'Quiz Attempt',
        placeholder: 'Enter number of attempts, e.g. 10',
        type: 'number' as const,
    },
];

export const QUIZ_COPY_TITLE_FIELD = [
    {
        name: 'title',
        label: 'Title',
        placeholder: 'Enter quiz title',
        required: true,
        type: 'text' as const,
    },
];

export interface QuizRecord {
    // The app module it opens (by name) and whether saving it sent a push
    moduleName?: string | null;
    sendPush?: boolean | null;
    id: string;
    courseId: string;
    courseName: string;
    batchId?: string;
    batchTitle?: string;
    title: string;
    description?: string | null;
    // "Draft" or "Published"
    status: string;
    // A draft: what is still needed before it can be published (empty = ready). Sent by every admin response.
    missingForPublish?: string[] | null;
    pushOnPublish?: boolean | null;
    quizToView: string;
    quizType?: string;
    quizAttempt?: number | null;
    negativeMark?: number | null;
    wrongAnswersPerDeduction?: number | null;
    // The document the questions were imported from, when the quiz was created from one
    sourceFileName?: string | null;
    sourceFileUrl?: string | null;
    sourceFileKey?: string | null;
    // Previous Year quizzes only
    folderId?: string | null;
    folderName?: string | null;
    subFolderId?: string | null;
    subFolderName?: string | null;
    /** e.g. "6th/part-1/lesson-1" */
    subFolderPath?: string | null;
    publishedAt: string | null;
    // Regular questions and passage groups, in the order they appear in the quiz
    questions: QuizQuestionEntry[];
    questionCount: string;
    createdAt: string;
    updatedAt: string | null;
    expiresAt: string | null;
    isExpired: boolean;
    timeLeftSeconds: number | null;
}

// Converts a dayjs value (or anything dayjs can parse) into an ISO string for the publish payload
export const dayjsToISOString = (value: unknown): string => {
    if (!value) return '';
    if (dayjs.isDayjs(value)) return value.toISOString();
    const parsed = dayjs(value as string);
    return parsed.isValid() ? parsed.toISOString() : '';
};

// Publish popup: three optional date & time pickers
export const QUIZ_PUBLISH_DATE_FIELDS = [
    { name: 'startDate', label: 'Start Date', placeholder: 'Select start date & time' },
    { name: 'endDate', label: 'End Date', placeholder: 'Select end date & time' },
];

export const QUIZ_PUBLISH_EXPIRE_FIELD = [
    { name: 'expireAt', label: 'Expire At', placeholder: 'Select expiry date & time' },
];

export const CORRECT_OPTION_CHOICES = [
    { value: 'A', label: 'Option A' },
    { value: 'B', label: 'Option B' },
    { value: 'C', label: 'Option C' },
    { value: 'D', label: 'Option D' },
];

export const QUIZ_SEARCH_INPUT_FIELDS = [
    {
        name: 'search',
        label: '',
        placeholder: 'Search by title or course',
        type: 'text' as const,
        search: true,
    },
];

export const QUIZ_TITLE_FIELD = [
    {
        name: 'title',
        label: 'Quiz Title',
        placeholder: 'Enter quiz title',
        required: true,
        type: 'text' as const,
    },
];

// The description under the quiz title: a rich text box, so it is not one of the plain input fields
export const QUIZ_DESCRIPTION_FIELD = {
    name: 'description',
    label: 'Description',
    placeholder: 'Enter quiz description',
};

// Negative Mark popup: all optional; markPerQuestion is shown from the quiz's question mark and can't be edited
export const NEGATIVE_MARK_FIELDS = [
    { name: 'negativeMark', label: 'Negative Mark', placeholder: 'Enter negative mark', required: false, type: 'text' as const },
    { name: 'wrongAnswersPerDeduction', label: 'Wrong Answers Per Deduction', placeholder: 'Enter wrong answers per deduction', required: false, type: 'text' as const },
    { name: 'markPerQuestion', label: 'Mark Per Question', placeholder: 'Set from the question mark', required: false, type: 'text' as const },
];

export const emptyQuestion =(): QuizQuestion => ({
    questionText: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctOption: '',
    mark: '',
});

// quizType of Daily quizzes (a Free MCQ kind)
export const QUIZ_TYPE_DAILY = 'daily';

// quizType of Current Affairs quizzes (a Free MCQ kind)
export const QUIZ_TYPE_CURRENT_AFFAIRS = 'currentAffairs';

// Daily quizzes belong to no course / batch / folder (Current Affairs quizzes live in a folder, see usesFolderSelector)
export const isCourseLessQuizType = (quizType?: string) => quizType === QUIZ_TYPE_DAILY;

// quizType / tab key of the School Book tab
export const QUIZ_TYPE_SCHOOL = 'school';

// quizType / tab key of the Previous Year tab
export const QUIZ_TYPE_PREVIOUS_YEAR = 'previousYear';

// Name of each quiz type as used in page titles ("Add Competitive Quiz", "Add School Quiz", ...)
// quizType of Syllabus Wise quizzes
export const QUIZ_TYPE_SYLLABUS_WISE = 'syllabusWise';

// Previous Year, Syllabus Wise and Current Affairs quizzes
export const isFolderQuizType = (quizType?: string) =>
    quizType === QUIZ_TYPE_PREVIOUS_YEAR || quizType === QUIZ_TYPE_SYLLABUS_WISE || quizType === QUIZ_TYPE_CURRENT_AFFAIRS;

// These quizzes are kept in a folder / sub folder / nested sub folder (instead of a course / batch): Previous Year,
// Syllabus Wise, Current Affairs and School Book
export const usesFolderSelector = (quizType?: string) => isFolderQuizType(quizType) || quizType === QUIZ_TYPE_SCHOOL;

export const QUIZ_TYPE_LABELS: Record<string, string> = {
    competitive: 'Competitive',
    daily: 'Daily',
    currentAffairs: 'Current Affairs',
    school: 'School',
    previousYear: 'Previous Year',
    syllabusWise: 'Syllabus Wise',
};

// Title / breadcrumb text of the Add and Edit Quiz pages, e.g. "Add Previous Year Quiz"
export const getQuizPageTitle = (isEdit: boolean, quizType?: string) =>
    [isEdit ? 'Edit' : 'Add', QUIZ_TYPE_LABELS[quizType ?? ''], 'Quiz'].filter(Boolean).join(' ');

// Missing items of a draft (empty when it is ready, or for a published quiz)
export const getMissingForPublish = (quiz: QuizRecord): string[] =>
    quiz.status === DRAFT_QUIZ_STATUS && Array.isArray(quiz.missingForPublish) ? quiz.missingForPublish : [];

// Status column: a draft shows how many things are missing ("Draft · 4 items missing"), listed in a tooltip
const QuizStatusCell = ({ quiz }: { quiz: QuizRecord }) => {
    const missing = getMissingForPublish(quiz);
    if (missing.length === 0) return <StatusBadge status={quiz.status} />;
    return (
        <Tooltip
            title={(
                <ul className="quiz-draft-missing-list">
                    {missing.map((item) => <li key={item}>{item}</li>)}
                </ul>
            )}
        >
            <span className="quiz-draft-status" data-testid="quiz-draft-status">
                <StatusBadge status={`${quiz.status} · ${missing.length} ${missing.length === 1 ? 'item' : 'items'} missing`} />
            </span>
        </Tooltip>
    );
};

// The columns that differ per tab live next to that tab's code (competitive/, previousYear/)
const getQuizScopeColumns = (quizType?: string): ITableColumn[] => {
    if (usesFolderSelector(quizType)) return previousYearScopeColumns;
    // Daily quizzes belong to no course / batch / folder
    if (isCourseLessQuizType(quizType)) return [];
    return competitiveScopeColumns;
};

export const getQuizTableColumns = (quizType?: string): ITableColumn[] => [
    ...getQuizScopeColumns(quizType),
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        searchType: 'text',
        sorter: (a: QuizRecord, b: QuizRecord) => compareText(a.title, b.title),
        // A draft may have been saved before a title was typed
        render: (title: string) => renderTruncatedCellWithTooltip(title?.trim() ? title : UNTITLED_QUIZ),
    },
    {
        title: 'Quest Count',
        dataIndex: 'questions',
        key: 'questionCount',
        searchType: 'text',
        render: (questions: QuizQuestionEntry[]) => flattenQuizQuestions(questions).length,
        sorter: (a: QuizRecord, b: QuizRecord) => compareText(a.questionCount, b.questionCount),
    },
    {
        title: 'View',
        dataIndex: 'quizToView',
        key: 'quizToView',
        searchType: 'text',
        sorter: (a: QuizRecord, b: QuizRecord) => compareText(a.quizToView, b.quizToView),
    },
    {
        title: 'Published At',
        dataIndex: 'publishedAt',
        key: 'publishedAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: QuizRecord, b: QuizRecord) => compareText(a.publishedAt, b.publishedAt),
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
    {
        title: 'Status',
        dataIndex: 'status',
        key: 'status',
        searchType: 'text',
        sorter: (a: QuizRecord, b: QuizRecord) => compareText(a.status, b.status),
        render: (_status: string, record: QuizRecord) => <QuizStatusCell quiz={record} />,
    },
    {
        title: 'Expiry',
        dataIndex: 'isExpired',
        key: 'isExpired',
        searchType: 'text',
        sorter: (a: QuizRecord, b: QuizRecord) => Number(a.isExpired) - Number(b.isExpired),
        render: (isExpired: boolean) => <StatusBadge status={isExpired ? 'Expired' : 'Active'} />,
    },
];

// --- Tabs -----------------------------------------------------------------------------------------------------------
// Competitive tab: Paid competitive quizzes. Free MCQ tab: every Free quiz, narrowed down by a kind dropdown.
export const QUIZ_TAB_COMPETITIVE = 'competitive';
export const QUIZ_TAB_FREE = 'free';
// Every Draft, whatever its type
export const QUIZ_TAB_DRAFTS = 'drafts';

export const Quiz_TAB_ITEMS = [
    { key: QUIZ_TAB_COMPETITIVE, label: 'Competitive' },
    { key: QUIZ_TAB_FREE, label: 'Free MCQ' },
    { key: QUIZ_TAB_DRAFTS, label: 'Drafts' },
];

// `status` of the search request: the Drafts tab lists only drafts, the other tabs everything
export const QUIZ_SEARCH_STATUS_ALL = 'All';

// Drafts tab: the type of each quiz, then the columns every quiz has (course / batch where it has them)
export const getDraftTableColumns = (): ITableColumn[] => [
    {
        title: 'Type',
        dataIndex: 'quizType',
        key: 'quizType',
        searchType: 'text',
        sorter: (a: QuizRecord, b: QuizRecord) => compareText(a.quizType, b.quizType),
        render: (quizType: string) => QUIZ_TYPE_LABELS[quizType] || quizType || '-',
    },
    ...getQuizTableColumns().filter((column) => !['publishedAt', 'isExpired'].includes(column.key as string)),
];

export const QUIZ_TO_VIEW_FREE = 'Free';

// Kinds of Free MCQ quiz (the dropdown of that tab); each value is the quizType that is sent
export const FREE_KIND_COMPETITIVE = 'competitive';
export const DEFAULT_FREE_KIND = QUIZ_TYPE_DAILY;

export const FREE_QUIZ_KINDS = [
    { value: QUIZ_TYPE_DAILY, label: 'Daily Test' },
    { value: FREE_KIND_COMPETITIVE, label: 'Competitive' },
    { value: QUIZ_TYPE_CURRENT_AFFAIRS, label: 'Current Affairs' },
    { value: QUIZ_TYPE_SCHOOL, label: 'School Book' },
    { value: QUIZ_TYPE_PREVIOUS_YEAR, label: 'Previous Year' },
    { value: QUIZ_TYPE_SYLLABUS_WISE, label: 'Syllabus Wise' },
];

export interface QuizScope {
    quizType: string;
    quizToView: string;
    status: string;
}

// What the list asks for (search payload) and what Add Quiz creates, for the tab / kind being viewed.
// The Drafts tab asks for every type (no quizType / quizToView).
export const getQuizScope = (tab: string, freeKind: string): QuizScope => {
    if (tab === QUIZ_TAB_DRAFTS) return { quizType: '', quizToView: '', status: DRAFT_QUIZ_STATUS };
    if (tab !== QUIZ_TAB_FREE) return { quizType: 'competitive', quizToView: QUIZ_TO_VIEW_PAID, status: QUIZ_SEARCH_STATUS_ALL };
    return { quizType: freeKind, quizToView: QUIZ_TO_VIEW_FREE, status: QUIZ_SEARCH_STATUS_ALL };
};

// The reverse: which tab (and kind) a quiz belongs to, to reopen the list where the user came from
export const getTabForQuiz = (quizType?: string, quizToView?: string): { tab: string; freeKind: string } => {
    if (usesFolderSelector(quizType) || isCourseLessQuizType(quizType)) return { tab: QUIZ_TAB_FREE, freeKind: quizType as string };
    if (quizType === 'competitive' && quizToView === QUIZ_TO_VIEW_FREE) return { tab: QUIZ_TAB_FREE, freeKind: FREE_KIND_COMPETITIVE };
    return { tab: QUIZ_TAB_COMPETITIVE, freeKind: DEFAULT_FREE_KIND };
};
