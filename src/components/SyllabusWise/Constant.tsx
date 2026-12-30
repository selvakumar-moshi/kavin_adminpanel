import type { ITableColumn } from '../Table/ITable';
import StatusBadge from '../Table/StatusBadge';
import { formatDate } from '../../utils/dateUtils';
import { renderTruncatedCellWithTooltip } from '../../utils/tableCellRender';
import type { ValidationRule } from '../../utils/validationUtils';

export interface SyllabusRecord {
    id: string;
    title: string;
    description: string;
    amount: number;
    folderId: string;
    folderName?: string | null;
    // The plan's picture (S3 URL), when one was uploaded
    imageUrl?: string | null;
    // The plan's PDF (S3 URL) and the name it was uploaded with
    fileUrl?: string | null;
    fileName?: string | null;
    // How many months each student can use the plan from the day they join; plans saved before this existed have none
    accessMonths?: number | null;
    // The picked dates (YYYY-MM-DD). isClosed: validTo has passed, so new students no longer see the plan
    validFrom?: string | null;
    validTo?: string | null;
    isClosed?: boolean;
    // Only on an older plan: one fixed end for every student, until accessMonths is set
    expireAt?: string | null;
    isExpired?: boolean;
    createdAt?: string;
    updatedAt?: string | null;
}

export const SYLLABUS_SEARCH_FIELDS = ['title', 'description', 'folderName'];

// Optional PDF of the plan (e.g. the syllabus document); the API takes up to 20 MB
export const SYLLABUS_FILE_FIELD = {
    label: 'Syllabus PDF',
    acceptedFormats: 'PDF',
    allowedExtensions: ['.pdf'],
    maxSize: 20,
};

export const SYLLABUS_SEARCH_INPUT_FIELDS = [
    {
        name: 'search',
        label: '',
        placeholder: 'Search by title, description or folder',
        type: 'text' as const,
        search: true,
    },
];

export const SYLLABUS_INPUT_FIELDS = [
    {
        name: 'title',
        label: 'Title',
        placeholder: 'Enter title',
        required: true,
        type: 'text' as const,
    },
];

// A rich text box (bold / italic / underline / link), so it is not part of the plain input fields
export const SYLLABUS_DESCRIPTION_FIELD = {
    name: 'description',
    label: 'Description',
    placeholder: 'Enter description',
};

export const SYLLABUS_AMOUNT_FIELD = {
    name: 'amount',
    label: 'Amount',
    placeholder: 'Enter amount',
    required: true,
    type: 'text' as const,
    singleLine: true,
};

// The access duration is picked as two dates. The To Date is also the last day a new student can see and buy the plan. from: the picked From Date
export const getSyllabusAccessDateFields = (from?: any) => [
    { name: 'accessFrom', label: 'From Date', placeholder: 'Select from date', allowPastDates: true },
    { name: 'accessTo', label: 'To Date', placeholder: 'Select to date', allowPastDates: true, minDate: from || undefined },
];

// Read only: calculated from the two dates. expireAt: the fixed end an older plan still has
export const getSyllabusAccessField = (expireAt?: string | null) => ({
    name: 'accessMonths',
    label: 'Access Duration (Months)',
    placeholder: 'Calculated from the dates',
    hint: expireAt
        ? `Now ends for every student on ${formatDate(expireAt)}. Select the dates to count the months from each student's own joining date instead.`
        : "Counted from each student's own joining date (the day their payment is verified). New students can't see or buy this syllabus after the To Date.",
    disabled: true,
    type: 'text' as const,
    singleLine: true,
});

export const formatMonths = (months?: number | null) => (months ? `${months} ${months === 1 ? 'month' : 'months'}` : '-');

export const SYLLABUS_FOLDER_FIELD = {
    name: 'folderId',
    label: 'Folder',
    placeholder: 'Select folder',
    required: true,
};

export const SYLLABUS_VALIDATION_RULES: Record<string, ValidationRule> = {
    title: {
        required: true,
        errorMessages: { required: 'Title is required' },
    },
    description: {
        errorMessages: {},
    },
    amount: {
        required: true,
        pattern: /^\d+(\.\d{1,2})?$/,
        errorMessages: {
            required: 'Amount is required',
            pattern: 'Enter a valid amount, e.g. 2000 or 1500.50',
        },
    },
    folderId: {
        required: true,
        errorMessages: { required: 'Folder is required' },
    },
};

export const formatAmount = (amount: number | string | null | undefined) =>
    amount === null || amount === undefined || amount === '' ? '-' : `₹${Number(amount).toLocaleString()}`;

const compareText = (a?: string | null, b?: string | null) =>
    (a || '').toLowerCase().localeCompare((b || '').toLowerCase());

const hasEnded = (plan: SyllabusRecord) => Boolean(plan.isExpired || plan.isClosed);

export const getSyllabusTableColumns = (): ITableColumn[] => [
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        searchType: 'text',
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => compareText(a.title, b.title),
        render: (title: string) => renderTruncatedCellWithTooltip(title),
    },
    {
        title: 'Description',
        dataIndex: 'description',
        key: 'description',
        searchType: 'text',
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => compareText(a.description, b.description),
        render: (description: string) => renderTruncatedCellWithTooltip(description),
    },
    {
        title: 'Amount',
        dataIndex: 'amount',
        key: 'amount',
        searchType: 'text',
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => (a.amount ?? 0) - (b.amount ?? 0),
        render: (amount: number) => formatAmount(amount),
    },
    {
        title: 'Folder',
        dataIndex: 'folderName',
        key: 'folderName',
        searchType: 'text',
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => compareText(a.folderName, b.folderName),
        render: (folderName: string | null) => renderTruncatedCellWithTooltip(folderName),
    },
    {
        title: 'Access Duration',
        dataIndex: 'accessMonths',
        key: 'accessMonths',
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => (a.accessMonths ?? 0) - (b.accessMonths ?? 0),
        render: (months: number | null) => formatMonths(months),
    },
    {
        title: 'Status',
        dataIndex: 'isExpired',
        key: 'isExpired',
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => Number(hasEnded(a)) - Number(hasEnded(b)),
        render: (_: boolean, record: SyllabusRecord) => <StatusBadge status={hasEnded(record) ? 'Expired' : 'Active'} />,
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: SyllabusRecord, b: SyllabusRecord) => compareText(a.createdAt, b.createdAt),
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
];
