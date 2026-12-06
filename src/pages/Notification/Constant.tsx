import type { ITableColumn } from '../../components/Table/ITable';
import { formatDate } from '../../utils/dateUtils';
import dayjs from 'dayjs';
import { renderTruncatedCellWithTooltip } from '../../utils/tableCellRender';
import { richTextToPlain } from '../../utils/richText';

export interface NotificationRecord {
    id: string;
    title: string;
    description: string;
    link: string;
    notificationType?: string;
    // The attached file, when there is one
    attachmentName?: string | null;
    attachmentUrl?: string | null;
    startDate: string;
    endDate: string;
    courseType?: string | null;
    courseId?: string | null;
    batchId?: string | null;
    // The app module the notification opens, and the item (course, quiz, ...) inside it
    moduleId?: string | null;
    itemId?: string | null;
    // An Agency Notification belongs to a folder (and the deepest sub folder picked)
    folderId?: string | null;
    subFolderId?: string | null;
    sendPush?: boolean | null;
    // The users the notification is for
    userIds?: string[] | null;
    userId?: string | null;
    pushScheduledAt?: string | null;
    pushStartDate?: string | null;
    pushEndDate?: string | null;
    createdAt?: string;
    updatedAt?: string | null;
}

export const NOTIFICATION_SEARCH_INPUT_FIELDS = [
    {
        name: 'search',
        label: '',
        placeholder: 'Search by title, description or link',
        type: 'text' as const,
        search: true,
    },
];

// A Flash Notification goes out at once (no start / end date); a Job Notification is not aimed at a course, batch or users
export const FLASH_NOTIFICATION_TYPE = 'Flash Notification';
export const JOB_NOTIFICATION_TYPE = 'Job Notification';
// An Agency Notification has only a title, description, link and file
export const AGENCY_NOTIFICATION_TYPE = 'Agency Notification';
// A System Notification is a push that opens a module (and an item in it): only the title, description, module, item and
// Send Push, which is ticked as soon as the type is picked
export const SYSTEM_NOTIFICATION_TYPE = 'System Notification';

export const NOTIFICATION_TYPE_OPTIONS = [
    { value: FLASH_NOTIFICATION_TYPE, label: 'Flash Notification' },
    { value: JOB_NOTIFICATION_TYPE, label: 'Job Notification' },
    { value: AGENCY_NOTIFICATION_TYPE, label: 'Agency Notification' },
    { value: SYSTEM_NOTIFICATION_TYPE, label: 'System Notification' },
];

// The type filter beside the search box; All lists every type (sent as an empty notificationType)
export const NOTIFICATION_TYPE_FILTER_ALL = 'All';

export const NOTIFICATION_TYPE_FILTER_FIELD = [
    {
        name: 'notificationTypeFilter',
        label: '',
        placeholder: 'Notification Type',
        allowClear: false,
        options: [{ value: NOTIFICATION_TYPE_FILTER_ALL, label: 'All' }, ...NOTIFICATION_TYPE_OPTIONS],
    },
];

export const NOTIFICATION_TYPE_FIELD = [
    {
        name: 'notificationType',
        label: 'Notification Type',
        placeholder: 'Select Notification Type',
        options: NOTIFICATION_TYPE_OPTIONS,
    },
];

export const NOTIFICATION_INPUT_FIELDS = [
    {
        name: 'title',
        label: 'Title',
        placeholder: 'Enter notification title',
        type: 'text' as const,
    },
];

// A rich text box (bold / italic / underline / link / ...), so it is not one of the plain input fields
export const NOTIFICATION_DESCRIPTION_FIELD = {
    name: 'description',
    label: 'Description',
    placeholder: 'Enter notification description',
};

export const NOTIFICATION_LINK_FIELDS = [
    {
        name: 'link',
        label: 'Link',
        placeholder: 'Enter link URL',
        type: 'text' as const,
    },
];

export const NOTIFICATION_DATE_FIELD = [
    {
        name: 'startDate',
        label: 'Start Date',
        placeholder: 'Select start date',
    },
    {
        name: 'endDate',
        label: 'End Date',
        placeholder: 'Select end date',
    },
];

// Targeting (all optional): the course / batch the notification is for, and who gets the push
export const NOTIFICATION_COURSE_TYPE_FIELD = {
    name: 'courseType',
    label: 'Course Type',
    placeholder: 'Select course type',
    options: [
        { value: 'Paid', label: 'Paid' },
        { value: 'Free', label: 'Free' },
    ],
};

export const NOTIFICATION_COURSE_FIELD = {
    name: 'courseId',
    label: 'Course',
    placeholder: 'Select course',
};

export const NOTIFICATION_MODULE_FIELD = {
    name: 'moduleId',
    label: 'Module',
    placeholder: 'Select module',
};

export const NOTIFICATION_ITEM_FIELD = {
    name: 'itemId',
    label: 'Item',
    placeholder: 'Search and select item',
};

// For a module whose items are quizzes: which quizzes the Item dropdown lists. Only narrows the list; it is not saved.
export interface QuizCategory {
    quizToView: 'Paid' | 'Free';
    quizType: string;
}

export const QUIZ_CATEGORIES: Record<string, QuizCategory & { label: string }> = {
    paidCompetitive: { label: 'Paid Competitive Quiz', quizToView: 'Paid', quizType: 'competitive' },
    freeCompetitive: { label: 'Free Competitive Quiz', quizToView: 'Free', quizType: 'competitive' },
    freeDaily: { label: 'Free Daily Quiz', quizToView: 'Free', quizType: 'daily' },
    freeSchool: { label: 'Free School Quiz', quizToView: 'Free', quizType: 'school' },
    freeCurrentAffairs: { label: 'Free Current Affairs Quiz', quizToView: 'Free', quizType: 'currentAffairs' },
    freePreviousYear: { label: 'Free Previous Year Quiz', quizToView: 'Free', quizType: 'previousYear' },
    freeSyllabusWise: { label: 'Free Syllabus Wise Quiz', quizToView: 'Free', quizType: 'syllabusWise' },
};

export const NOTIFICATION_QUIZ_CATEGORY_FIELD = {
    name: 'quizCategory',
    label: 'Quiz',
    placeholder: 'Select quiz category',
    options: Object.entries(QUIZ_CATEGORIES).map(([value, { label }]) => ({ value, label })),
};

export const NOTIFICATION_BATCH_FIELD = {
    name: 'batchId',
    label: 'Batch',
    placeholder: 'Select batch',
};

export const SEND_PUSH_LABEL = 'Send Push Notification';

// The names are listed, the ids are what is sent
export const NOTIFICATION_USER_FIELD = {
    name: 'userId',
    label: 'Users',
    placeholder: 'Select users',
};

export const NOTIFICATION_PUSH_DATE_FIELD = [
    {
        name: 'pushStartDate',
        label: 'Push Start Date',
        placeholder: 'Select push start date',
    },
    {
        name: 'pushEndDate',
        label: 'Push End Date',
        placeholder: 'Select push end date',
    },
];

export const NOTIFICATION_PUSH_SCHEDULED_FIELD = [
    {
        name: 'pushScheduledAt',
        label: 'Push Scheduled At',
        placeholder: 'Select date & time',
        disablePastDates: true,
    },
];

export const dayjsToISOString = (value: unknown): string => {
    if (!value) return '';
    if (dayjs.isDayjs(value)) return value.toISOString();
    const parsed = dayjs(value as string);
    return parsed.isValid() ? parsed.toISOString() : '';
};

const compareText = (a?: string | null, b?: string | null) =>
    (a || '').toLowerCase().localeCompare((b || '').toLowerCase());

export const getNotificationTableColumns = (): ITableColumn[] => [
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        searchType: 'text',
        sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(a.title, b.title),
        render: (title: string) => renderTruncatedCellWithTooltip(title),
    },
    {
        title: 'Notification Type',
        dataIndex: 'notificationType',
        key: 'notificationType',
        searchType: 'text',
        sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(a.notificationType, b.notificationType),
    },
    {
        title: 'Description',
        dataIndex: 'description',
        key: 'description',
        searchType: 'text',
        // The description is saved as rich text (HTML); the table shows, sorts and searches its plain text
        sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(richTextToPlain(a.description || ''), richTextToPlain(b.description || '')),
        render: (description: string) => renderTruncatedCellWithTooltip(richTextToPlain(description || '')),
    },
    {
        title: 'Link',
        dataIndex: 'link',
        key: 'link',
        searchType: 'text',
        render: (link: string) => (
            <a href={link} target="_blank" rel="noopener noreferrer" className="keep-case">{renderTruncatedCellWithTooltip(link)}</a>
        ),
    },
    {
        title: 'Start Date',
        dataIndex: 'startDate',
        key: 'startDate',
        searchType: 'date',
        sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(a.startDate, b.startDate),
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
    {
        title: 'End Date',
        dataIndex: 'endDate',
        key: 'endDate',
        searchType: 'date',
        sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(a.endDate, b.endDate),
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(a.createdAt, b.createdAt),
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
    // {
    //     title: 'Updated At',
    //     dataIndex: 'updatedAt',
    //     key: 'updatedAt',
    //     searchType: 'date',
    //     disableFutureDates: true,
    //     sorter: (a: NotificationRecord, b: NotificationRecord) => compareText(a.updatedAt, b.updatedAt),
    //     render: (value: string | null) => (value ? formatDate(value) : '-'),
    // },
];
