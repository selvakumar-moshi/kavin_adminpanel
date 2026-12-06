import type { ITableColumn } from '../../components/Table/ITable';
import { formatDate } from '../../utils/dateUtils';
import { renderTruncatedCellWithTooltip } from '../../utils/tableCellRender';

export interface ModuleRecord {
    id: string;
    moduleName: string;
    moduleImage?: string | null;
    description?: string | null;
    route?: string | null;
    position?: number | null;
    // What the module's cards open; empty when the module has none
    itemType?: string | null;
    createdAt?: string;
    updatedAt?: string | null;
}

export interface ModuleFormValues {
    moduleName: string;
    description: string;
    route: string;
    position: string;
    itemType: string;
}

export const EMPTY_MODULE_FORM: ModuleFormValues = { moduleName: '', description: '', route: '', position: '', itemType: '' };

// The values the API accepts for itemType (stored with this spelling)
export const MODULE_ITEM_TYPE_OPTIONS = [
    { value: 'course', label: 'Course' },
    { value: 'batch', label: 'Batch' },
    { value: 'quiz', label: 'Quiz' },
    { value: 'studyMaterial', label: 'Study Material' },
    { value: 'videoMaterial', label: 'Video Material' },
    { value: 'questionPaper', label: 'Question Paper' },
    { value: 'liveClass', label: 'Live Class' },
    { value: 'syllabusMaterial', label: 'Syllabus Material' },
];

export const itemTypeLabel = (itemType?: string | null) =>
    MODULE_ITEM_TYPE_OPTIONS.find((option) => option.value.toLowerCase() === (itemType || '').toLowerCase())?.label || itemType || '';

export const MODULE_SEARCH_FIELDS = [
    {
        name: 'search',
        label: '',
        placeholder: 'Search by name, description or route',
        type: 'text' as const,
        search: true,
    },
];

export const MODULE_INPUT_FIELDS = [
    { name: 'moduleName', label: 'Module Name', placeholder: 'Enter module name', type: 'text' as const, required: true },
    { name: 'description', label: 'Description', placeholder: 'Enter description', type: 'textarea' as const },
    { name: 'route', label: 'Route', placeholder: 'Enter the app route, e.g. quiz', type: 'text' as const, required: true, singleLine: true },
    { name: 'position', label: 'Position', placeholder: 'Order on the app home, e.g. 1', type: 'text' as const, digitsOnly: true, maxLength: 4, singleLine: true },
];

export const MODULE_ITEM_TYPE_FIELD = {
    name: 'itemType',
    label: 'Item Type',
    placeholder: 'What the cards of this module open (optional)',
    options: MODULE_ITEM_TYPE_OPTIONS,
};

export const validateModuleForm = (values: ModuleFormValues): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!values.moduleName.trim()) errors.moduleName = 'Module name is required';
    else if (values.moduleName.trim().length > 100) errors.moduleName = 'Must not exceed 100 characters.';
    if (!values.route.trim()) errors.route = 'Route is required';
    return errors;
};

const compareText = (a?: string | null, b?: string | null) => (a || '').toLowerCase().localeCompare((b || '').toLowerCase());

export const getModuleTableColumns = (): ITableColumn[] => [
    {
        title: 'Position',
        dataIndex: 'position',
        key: 'position',
        sorter: (a: ModuleRecord, b: ModuleRecord) => (a.position ?? 0) - (b.position ?? 0),
        render: (value?: number | null) => (value === null || value === undefined ? '-' : value),
    },
    {
        title: 'Image',
        dataIndex: 'moduleImage',
        key: 'moduleImage',
        render: (url?: string | null, record?: ModuleRecord) =>
            url ? <img className="module-thumb" src={url} alt={record?.moduleName} /> : '-',
    },
    {
        title: 'Module Name',
        dataIndex: 'moduleName',
        key: 'moduleName',
        sorter: (a: ModuleRecord, b: ModuleRecord) => compareText(a.moduleName, b.moduleName),
        render: (value: string) => renderTruncatedCellWithTooltip(value),
    },
    {
        title: 'Description',
        dataIndex: 'description',
        key: 'description',
        render: (value?: string | null) => renderTruncatedCellWithTooltip(value || '-'),
    },
    {
        title: 'Route',
        dataIndex: 'route',
        key: 'route',
        sorter: (a: ModuleRecord, b: ModuleRecord) => compareText(a.route, b.route),
        render: (value?: string | null) => <span className="keep-case">{value || '-'}</span>,
    },
    {
        title: 'Item Type',
        dataIndex: 'itemType',
        key: 'itemType',
        sorter: (a: ModuleRecord, b: ModuleRecord) => compareText(a.itemType, b.itemType),
        render: (value?: string | null) => itemTypeLabel(value) || '-',
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        sorter: (a: ModuleRecord, b: ModuleRecord) => compareText(a.createdAt, b.createdAt),
        render: (value?: string) => (value ? formatDate(value) : '-'),
    },
];
