import { FilePdfOutlined, YoutubeOutlined, BookOutlined, PlayCircleOutlined, FileTextOutlined, VideoCameraOutlined, FolderOpenOutlined } from '@ant-design/icons';
import type { ITableColumn } from '../../components/Table/ITable';
import { formatDate } from '../../utils/dateUtils';
import { renderTruncatedCellWithTooltip } from '../../utils/tableCellRender';

const compareText = (a?: string | null, b?: string | null) =>
    (a || '').toLowerCase().localeCompare((b || '').toLowerCase());

export const MATERIAL_SEARCH_INPUT_FIELDS = [
    {
        name: 'search',
        label: '',
        placeholder: 'Search by title or description',
        type: 'text' as const,
        search: true,
    },
];

export interface StudyMaterialRecord {
    // The app module it opens (by name) and whether saving it sent a push
    moduleName?: string | null;
    sendPush?: boolean | null;
    id: string;
    title: string;
    description: string;
    pdfUrl: string;
    pdfFileName: string;
    courseId: string;
    batchId: string | null;
    batchTitle: string | null;
    materialToView?: string;
    createdAt?: string;
    updatedAt?: string | null;
}

export const MATERIAL_TO_VIEW_OPTIONS = [
    { value: 'Paid', label: 'Paid' },
    { value: 'Free', label: 'Free' },
];

export const STUDY_MATERIAL_TEXT_FIELDS = [
    {
        name: 'title',
        label: 'Title',
        placeholder: 'Enter title',
        required: true,
        type: 'text' as const,
    },
];

// The description of every material is a rich text box (bold / italic / underline / link / ...), so it is not one of the
// plain input fields
export const MATERIAL_DESCRIPTION_FIELD = {
    name: 'description',
    label: 'Description',
    placeholder: 'Enter description',
};

export const getStudyMaterialTableColumns = (getCourseName: (courseId: string) => string): ITableColumn[] => [
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        searchType: 'text',
        sorter: (a: StudyMaterialRecord, b: StudyMaterialRecord) => compareText(a.title, b.title),
        render: (title: string) => renderTruncatedCellWithTooltip(title) 
    },
    // {
    //     title: 'Description',
    //     dataIndex: 'description',
    //     key: 'description',
    //     searchType: 'text',
    //     sorter: (a: StudyMaterialRecord, b: StudyMaterialRecord) => compareText(a.description, b.description),
    //     render: (value: string) => value || '-',
    // },
    {
        title: 'Course',
        dataIndex: 'courseId',
        key: 'courseId',
        render: (courseId: string) => renderTruncatedCellWithTooltip(getCourseName(courseId)),
    },
    {
        title: 'Batch',
        dataIndex: 'batchTitle',
        key: 'batchTitle',
        searchType: 'text',
        sorter: (a: StudyMaterialRecord, b: StudyMaterialRecord) => compareText(a.batchTitle, b.batchTitle),
        render: (value: string) => renderTruncatedCellWithTooltip(value),
    },
    {
        title: 'PDF',
        dataIndex: 'pdfUrl',
        key: 'pdfUrl',
        render: (pdfUrl: string) => (
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                <FilePdfOutlined /> View
            </a>
        ),
    },
    {
        title: 'View',
        dataIndex: 'materialToView',
        key: 'materialToView',
        searchType: 'text',
        sorter: (a: StudyMaterialRecord, b: StudyMaterialRecord) => compareText(a.materialToView, b.materialToView),
        render: (value: string | undefined) => value || '-',
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: StudyMaterialRecord, b: StudyMaterialRecord) => compareText(a.createdAt, b.createdAt),
        render: (value: string) => formatDate(value),
    },
    {
        title: 'Updated At',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: StudyMaterialRecord, b: StudyMaterialRecord) => compareText(a.updatedAt, b.updatedAt),
        render: (value: string | null) => (value ? formatDate(value) : '-'),
    },
];

export interface VideoMaterialRecord {
    // The app module it opens (by name) and whether saving it sent a push
    moduleName?: string | null;
    sendPush?: boolean | null;
    id: string;
    title: string;
    description: string;
    courseId: string;
    batchId: string | null;
    batchTitle: string | null;
    youtubeLink: string;
    materialToView?: string;
    createdAt?: string;
    updatedAt?: string | null;
}

export const VIDEO_MATERIAL_TEXT_FIELDS = [
    {
        name: 'title',
        label: 'Title',
        placeholder: 'Enter title',
        required: true,
        type: 'text' as const,
    },
];

export const VIDEO_MATERIAL_LINK_FIELDS = [
    {
        name: 'youtubeLink',
        label: 'YouTube Link',
        placeholder: 'Enter YouTube video URL',
        required: true,
        type: 'text' as const,
    },
];

export const getVideoMaterialTableColumns = (getCourseName: (courseId: string) => string): ITableColumn[] => [
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        searchType: 'text',
        sorter: (a: VideoMaterialRecord, b: VideoMaterialRecord) => compareText(a.title, b.title),
    },
    // {
    //     title: 'Description',
    //     dataIndex: 'description',
    //     key: 'description',
    //     searchType: 'text',
    //     sorter: (a: VideoMaterialRecord, b: VideoMaterialRecord) => compareText(a.description, b.description),
    //     render: (value: string) => value || '-',
    // },
    {
        title: 'Course',
        dataIndex: 'courseId',
        key: 'courseId',
        render: (courseId: string) => renderTruncatedCellWithTooltip(getCourseName(courseId)),
    },
    {
        title: 'Batch',
        dataIndex: 'batchTitle',
        key: 'batchTitle',
        searchType: 'text',
        sorter: (a: VideoMaterialRecord, b: VideoMaterialRecord) => compareText(a.batchTitle, b.batchTitle),
        render: (value: string | null) => renderTruncatedCellWithTooltip(value || 'All batches'),
    },
    {
        title: 'Video',
        dataIndex: 'youtubeLink',
        key: 'youtubeLink',
        render: (youtubeLink: string) => (
            <a href={youtubeLink} target="_blank" rel="noopener noreferrer">
                <YoutubeOutlined /> Watch
            </a>
        ),
    },
    {
        title: 'Material To View',
        dataIndex: 'materialToView',
        key: 'materialToView',
        searchType: 'text',
        sorter: (a: VideoMaterialRecord, b: VideoMaterialRecord) => compareText(a.materialToView, b.materialToView),
        render: (value: string | undefined) => value || '-',
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: VideoMaterialRecord, b: VideoMaterialRecord) => compareText(a.createdAt, b.createdAt),
        render: (value: string) => formatDate(value),
    },
    {
        title: 'Updated At',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: VideoMaterialRecord, b: VideoMaterialRecord) => compareText(a.updatedAt, b.updatedAt),
        render: (value: string | null) => (value ? formatDate(value) : '-'),
    },
];

export const SYLLABUS_MATERIAL_TAB_KEY = 'syllabus';
export const QUESTION_PAPER_TAB_KEY = 'questionPaper';

export const LIVE_CLASSES_TAB_KEY = 'liveClasses';

export const MATERIAL_TAB_ITEMS = [
    { key: 'study', label: 'Study Material', icon: <BookOutlined /> },
    { key: 'video', label: 'Video Material', icon: <PlayCircleOutlined /> },
    { key: QUESTION_PAPER_TAB_KEY, label: 'Question Papers', icon: <FileTextOutlined /> },
    { key: LIVE_CLASSES_TAB_KEY, label: 'Live Classes', icon: <VideoCameraOutlined /> },
    { key: SYLLABUS_MATERIAL_TAB_KEY, label: 'Syllabus Material', icon: <FolderOpenOutlined /> },
];

export interface StudyMaterialProps {
    searchTerm?: string;
    appliedFilters?: Record<string, string>;
    courseId?: string;
}

// A question paper has the same fields and list columns as a study material
export type QuestionPaperRecord = StudyMaterialRecord;
export type QuestionPaperProps = StudyMaterialProps;

export interface VideoMaterialProps {
    searchTerm?: string;
    appliedFilters?: Record<string, string>;
    courseId?: string;
}


export interface SyllabusMaterialRecord {
    // The app module it opens (by name) and whether saving it sent a push
    moduleName?: string | null;
    sendPush?: boolean | null;
    id: string;
    title: string;
    description: string;
    folderId: string;
    subFolderId?: string | null;
    pdfUrl: string;
    pdfKey?: string;
    pdfFileName: string;
    // "video" (opens `link`) or "study" (the PDF)
    syllabusType?: string | null;
    link?: string | null;
    folderName?: string | null;
    subFolderName?: string | null;
    /** e.g. "6th/part-1/lesson-1" */
    subFolderPath?: string | null;
    createdAt?: string;
    updatedAt?: string | null;
}

export interface SyllabusMaterialProps {
    searchTerm?: string;
}

export const SYLLABUS_MATERIAL_TEXT_FIELDS = [
    {
        name: 'title',
        label: 'Title',
        placeholder: 'Enter title',
        required: true,
        type: 'text' as const,
    },
];

// Syllabus Type: a video (a link) or study material (a PDF file)
export const SYLLABUS_TYPE_VIDEO = 'video';
export const SYLLABUS_TYPE_STUDY = 'study';
// What the list asks for: every type
export const SYLLABUS_TYPE_ALL = 'all';

export const SYLLABUS_TYPE_OPTIONS = [
    { value: SYLLABUS_TYPE_VIDEO, label: 'Video' },
    { value: SYLLABUS_TYPE_STUDY, label: 'Study' },
];

export const SYLLABUS_TYPE_FIELD = [
    {
        name: 'syllabusType',
        label: 'Syllabus Type',
        placeholder: 'Select syllabus type',
        required: true,
        options: SYLLABUS_TYPE_OPTIONS,
        allowClear: false,
    },
];

export const SYLLABUS_LINK_FIELD = [
    {
        name: 'link',
        label: 'Link',
        placeholder: 'Enter YouTube or Google Meet link',
        required: true,
        type: 'text' as const,
    },
];

export const getSyllabusMaterialTableColumns = (): ITableColumn[] => [
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        searchType: 'text',
        sorter: (a: SyllabusMaterialRecord, b: SyllabusMaterialRecord) => compareText(a.title, b.title),
        render: (title: string) => renderTruncatedCellWithTooltip(title),
    },
    {
        title: 'Folder',
        dataIndex: 'folderName',
        key: 'folderName',
        searchType: 'text',
        sorter: (a: SyllabusMaterialRecord, b: SyllabusMaterialRecord) => compareText(a.folderName, b.folderName),
        render: (value: string | null) => renderTruncatedCellWithTooltip(value),
    },
    {
        title: 'Sub Folder',
        dataIndex: 'subFolderPath',
        key: 'subFolderPath',
        searchType: 'text',
        sorter: (a: SyllabusMaterialRecord, b: SyllabusMaterialRecord) => compareText(a.subFolderPath, b.subFolderPath),
        render: (_: string | null, record: SyllabusMaterialRecord) => renderTruncatedCellWithTooltip(record.subFolderPath || record.subFolderName),
    },
    {
        title: 'Type',
        dataIndex: 'syllabusType',
        key: 'syllabusType',
        searchType: 'text',
        sorter: (a: SyllabusMaterialRecord, b: SyllabusMaterialRecord) => compareText(a.syllabusType, b.syllabusType),
        render: (value: string | null) => SYLLABUS_TYPE_OPTIONS.find((option) => option.value === value)?.label || value || '-',
    },
    {
        // A video opens its link, study material its PDF
        title: 'Material',
        dataIndex: 'pdfUrl',
        key: 'pdfUrl',
        render: (pdfUrl: string, record: SyllabusMaterialRecord) => {
            if (record.syllabusType === SYLLABUS_TYPE_VIDEO) {
                return record.link ? (
                    <a href={record.link} target="_blank" rel="noopener noreferrer">
                        <PlayCircleOutlined /> Watch
                    </a>
                ) : '-';
            }
            return pdfUrl ? (
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                    <FilePdfOutlined /> View
                </a>
            ) : '-';
        },
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: SyllabusMaterialRecord, b: SyllabusMaterialRecord) => compareText(a.createdAt, b.createdAt),
        render: (value: string) => formatDate(value),
    },
    {
        title: 'Updated At',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
        searchType: 'date',
        disableFutureDates: true,
        sorter: (a: SyllabusMaterialRecord, b: SyllabusMaterialRecord) => compareText(a.updatedAt, b.updatedAt),
        render: (value: string | null) => (value ? formatDate(value) : '-'),
    },
];
