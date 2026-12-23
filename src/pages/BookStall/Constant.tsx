import type { ReactNode } from 'react';
import { Tag } from 'antd';
import type { ITableColumn } from '../../components/Table/ITable';
import { formatDate } from '../../utils/dateUtils';
import { renderTruncatedCellWithTooltip } from '../../utils/tableCellRender';
import ScreenshotView from './ScreenshotView';

export type BookStallType = 'Free' | 'Paid' | 'Sale';

export interface BookStallImage {
    url: string;
}

// GET /BookStall/{id} and the items of POST /BookStall/search
export interface BookRecord {
    bookId: string;
    title: string;
    description?: string | null;
    bookStallType: BookStallType;
    amount: number;
    imageUrl?: string | null;
    fileUrl?: string | null;
    fileName?: string | null;
    sampleFrontImageUrl?: string | null;
    insideBookImages?: BookStallImage[];
    folderId?: string | null;
    subFolderId?: string | null;
    folderName?: string | null;
    subFolderPath?: string | null;
    moduleName?: string | null;
    createdAt?: string;
    updatedAt?: string | null;
}

export interface BookPayment {
    paymentId: string;
    amount: number;
    transactionReference: string;
    transactionDate?: string | null;
    screenshot?: string | null;
    uploadedAt: string;
    counted: boolean;
}

// The items of POST /BookStall/orders/search
export interface BookOrderRecord {
    orderId: string;
    userId: string;
    bookId: string;
    bookTitle: string;
    bookStallType: BookStallType;
    amount: number;
    paidAmount: number;
    // Still to pay before approval (0 once approved) and anything paid over the price
    pendingAmount: number;
    excessAmount: number;
    // Refund of the excess: None, Pending or Completed, and what was refunded (same as a course enrollment)
    refundStatus?: string | null;
    refundedAmount?: number | null;
    refundReference?: string | null;
    refundedAt?: string | null;
    // Only in the reply to a status / refund update: whether a push was asked for, and how it went
    sendPush?: boolean;
    pushStatus?: string;
    pushMessage?: string;
    paymentMethod?: string | null;
    paymentAmount?: number | null;
    paymentDate?: string | null;
    payments: BookPayment[];
    transactionReference?: string | null;
    paymentScreenshot?: string | null;
    status: string;
    statusLabel?: string;
    rejectReason?: string | null;
    cancelReason?: string | null;
    deliveryName?: string | null;
    deliveryPhone?: string | null;
    deliveryAddress?: string | null;
    deliveryPincode?: string | null;
    courierLink?: string | null;
    courierNumber?: string | null;
    studentName?: string | null;
    applicationNo?: string | null;
    studentEmail?: string | null;
    studentPhone?: string | null;
    bookImageUrl?: string | null;
    createdAt: string;
    updatedAt?: string | null;
}

// ---------------------------------------------------------------- Book form (Add / Edit Book modal)
// Every field is optional; the type starts as Free.

export const DEFAULT_BOOK_TYPE: BookStallType = 'Free';
// Inside book (sample) images of a Paid or Sale book - the API takes up to 10
export const MAX_INSIDE_IMAGES = 10;
export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const IMAGE_MAX_SIZE_MB = 5;
export const PDF_MAX_SIZE_MB = 50;

export const BOOK_TYPE_OPTIONS = [
    { value: 'Free', label: 'Free' },
    { value: 'Paid', label: 'Paid' },
    { value: 'Sale', label: 'Sale' },
];

export const BOOK_TYPE_FIELD = {
    name: 'bookStallType',
    label: 'Book Type',
    placeholder: 'Select type',
    options: BOOK_TYPE_OPTIONS,
};

export const BOOK_TITLE_FIELDS = [
    { name: 'title', label: 'Title', placeholder: 'Enter title', type: 'text' as const },
];

// A rich text box (bold / italic / underline / link), so it is not part of the plain input fields
export const BOOK_DESCRIPTION_FIELD = {
    name: 'description',
    label: 'Description',
    placeholder: 'Enter description',
};

// Paid and Sale only
export const BOOK_AMOUNT_FIELDS = [
    { name: 'amount', label: 'Amount', placeholder: 'Enter amount', type: 'text' as const, singleLine: true },
];

export const BOOK_PDF_FIELD = {
    label: 'Book PDF',
    acceptedFormats: 'PDF',
    allowedExtensions: ['.pdf'],
    maxSize: PDF_MAX_SIZE_MB,
};

// Free and Paid only; a Sale book shows its sample images instead
export const BOOK_IMAGE_LABEL = 'Book Image';
export const BOOK_SAMPLE_FRONT_IMAGE_LABEL = 'Sample Book Front Image';
export const BOOK_INSIDE_IMAGES_LABEL = 'Inside Book Images';

export const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

// Checks only what was filled in
export const BOOK_VALIDATION_MESSAGES = {
    amount: 'Enter a valid amount above 0, e.g. 250 or 199.50',
    insideMax: `At most ${MAX_INSIDE_IMAGES} inside book images`,
};

// ---------------------------------------------------------------- Order statuses
// The API stores short codes; these are the labels shown for them

export const ORDER_STATUS_LABELS: Record<string, string> = {
    Pending: 'Pending Payment Verification',
    Verified: 'Payment Approved',
    Rejected: 'Payment Rejected',
    Processing: 'Processing',
    Packed: 'Packed',
    Shipped: 'Shipped',
    Delivered: 'Delivered',
    Cancelled: 'Cancelled',
};

export const statusLabel = (status: string) => ORDER_STATUS_LABELS[status] || status;

// The "everything" value of the order filters (selected by default, never sent to the API)
export const ALL_FILTER = 'all';

export const ORDER_STATUS_FILTER_OPTIONS = [
    { value: ALL_FILTER, label: 'All statuses' },
    ...Object.keys(ORDER_STATUS_LABELS).map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] })),
];

export const ORDER_TYPE_FILTER_OPTIONS = [
    { value: ALL_FILTER, label: 'Paid & Sale' },
    { value: 'Paid', label: 'Paid' },
    { value: 'Sale', label: 'Sale' },
];

export const BOOK_TYPE_FILTER_OPTIONS = [{ value: '', label: 'All types' }, ...BOOK_TYPE_OPTIONS];

// Where the admin can move an order next (the same rules the API checks). Paid books: approved / rejected / cancelled.
// Sale books, one step at a time: payment verification -> Packed -> Shipped; rejected or cancelled until they ship.
// Delivered is never the admin's: the student confirms it in the app
export const nextStatuses = (order: BookOrderRecord): string[] => {
    if (order.status === 'Cancelled') return [];
    if (order.bookStallType !== 'Sale') {
        return ['Pending', 'Verified', 'Rejected', 'Cancelled'].filter((s) => s !== order.status);
    }
    switch (order.status) {
        case 'Pending': return ['Verified', 'Rejected', 'Cancelled'];
        case 'Rejected': return ['Verified', 'Cancelled'];
        case 'Verified':
        case 'Processing': return ['Packed', 'Rejected', 'Cancelled'];
        case 'Packed': return ['Shipped', 'Rejected', 'Cancelled'];
        default: return [];
    }
};

// Picked in the Orders table, these ask for more first (courier details or a reason); the others are saved straight away
export const statusNeedsDetails = (status: string) => ['Packed', 'Shipped', 'Rejected', 'Cancelled'].includes(status);

// Shown instead of the status choices when the admin can't change the status
export const noNextStatusMessage = (order: BookOrderRecord): string => {
    switch (order.status) {
        case 'Shipped': return 'Shipped - the student confirms delivery from the app. You can still correct the courier details.';
        case 'Delivered': return 'Delivered - confirmed by the student.';
        case 'Cancelled': return 'Cancelled - the status can no longer change.';
        default: return 'The status can no longer change.';
    }
};

// ---------------------------------------------------------------- Order modal fields

export const ORDER_STATUS_FIELD = {
    name: 'status',
    label: 'Change status to',
    placeholder: 'Select status',
};

export const ORDER_REJECT_REASON_FIELDS = [
    { name: 'rejectReason', label: 'Reject reason (shown to the student)', placeholder: 'e.g. Amount does not match', type: 'text' as const, singleLine: true },
];

export const ORDER_CANCEL_REASON_FIELDS = [
    { name: 'cancelReason', label: 'Cancel reason (shown to the student)', placeholder: 'e.g. Out of stock', type: 'text' as const, singleLine: true },
];

export const ORDER_COURIER_FIELDS = [
    { name: 'courierLink', label: 'Courier Tracking Link', placeholder: 'https://...', type: 'text' as const, singleLine: true },
    { name: 'courierNumber', label: 'Courier / Tracking Number', placeholder: 'Enter tracking number', type: 'text' as const, singleLine: true },
];

// Title and button of the popup the Orders table opens for a status that needs details
export const STATUS_POPUP_TEXT: Record<string, { title: string; button: string }> = {
    Packed: { title: 'Mark as Packed', button: 'Save' },
    Shipped: { title: 'Mark as Shipped', button: 'Save' },
    Rejected: { title: 'Reject Payment', button: 'Confirm' },
    Cancelled: { title: 'Cancel Order', button: 'Confirm' },
};

export const SEND_PUSH_TO_STUDENT_LABEL = 'Send Push Notification to the student';

// ---------------------------------------------------------------- Search boxes

export const BOOK_SEARCH_FIELDS = [
    { name: 'search', label: '', placeholder: 'Search by title or description', type: 'text' as const, search: true },
];

export const ORDER_SEARCH_FIELDS = [
    { name: 'search', label: '', placeholder: 'Search by student, student ID, book or transaction ID', type: 'text' as const, search: true },
];

// ---------------------------------------------------------------- Tables

const STATUS_COLORS: Record<string, string> = {
    Pending: 'gold',
    Verified: 'green',
    Rejected: 'red',
    Processing: 'blue',
    Packed: 'purple',
    Shipped: 'geekblue',
    Delivered: 'cyan',
    Cancelled: 'default',
};

const TYPE_COLORS: Record<string, string> = { Free: 'green', Paid: 'orange', Sale: 'purple' };

export const renderStatus = (status: string) => <Tag color={STATUS_COLORS[status] || 'default'}>{statusLabel(status)}</Tag>;
export const renderType = (type: string) => <Tag color={TYPE_COLORS[type] || 'default'}>{type}</Tag>;

export const formatAmount = (amount: number | string | null | undefined) =>
    amount === null || amount === undefined || amount === '' ? '-' : `₹${Number(amount).toLocaleString()}`;

// Refund of an overpaid order: "Refund due" until the admin records it, then "Refunded". Nothing when nothing was overpaid
export const renderRefundTag = (order: Pick<BookOrderRecord, 'excessAmount' | 'refundStatus'>) => {
    if (Number(order.excessAmount ?? 0) <= 0) return null;
    return order.refundStatus === 'Completed'
        ? <Tag color="green">Refunded</Tag>
        : <Tag color="orange">Refund due</Tag>;
};

// "View" opens the payment screenshot in the same in-page preview as the user page (no new tab)
export const renderScreenshot = (url?: string | null) => <ScreenshotView url={url} />;

export const getBookColumns = (): ITableColumn[] => [
    {
        title: 'Title',
        dataIndex: 'title',
        key: 'title',
        render: (title: string) => renderTruncatedCellWithTooltip(title || '-'),
    },
    {
        title: 'Type',
        dataIndex: 'bookStallType',
        key: 'bookStallType',
        render: (type: string) => renderType(type),
    },
    {
        title: 'Amount',
        dataIndex: 'amount',
        key: 'amount',
        render: (amount: number, record: BookRecord) =>
            (record.bookStallType === 'Free' ? 'Free' : amount > 0 ? formatAmount(amount) : 'Not set'),
    },
    {
        title: 'File',
        dataIndex: 'fileName',
        key: 'fileName',
        render: (fileName: string | null, record: BookRecord) => record.fileUrl
            ? <a href={record.fileUrl} target="_blank" rel="noopener noreferrer">{fileName || 'Open PDF'}</a>
            : '-',
    },
    {
        title: 'Folder',
        dataIndex: 'folderName',
        key: 'folderName',
        render: (folderName: string | null, record: BookRecord) =>
            renderTruncatedCellWithTooltip([folderName, record.subFolderPath].filter(Boolean).join(' / ') || '-'),
    },
    {
        title: 'Created At',
        dataIndex: 'createdAt',
        key: 'createdAt',
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
];

// The latest payment: the amount, date and transaction ID the student entered, and its screenshot.
// renderStatusCell draws the status (the page passes the dropdown that changes it)
export const getOrderColumns = (renderStatusCell: (record: BookOrderRecord) => ReactNode): ITableColumn[] => [
    {
        title: 'Student Name',
        dataIndex: 'studentName',
        key: 'studentName',
        render: (name: string) => renderTruncatedCellWithTooltip(name || '-'),
    },
    {
        title: 'Student ID',
        dataIndex: 'applicationNo',
        key: 'applicationNo',
        render: (value: string | null) => value || '-',
    },
    {
        title: 'Book Name',
        dataIndex: 'bookTitle',
        key: 'bookTitle',
        render: (title: string, record: BookOrderRecord) => (
            <div>
                <div>{renderTruncatedCellWithTooltip(title || '-')}</div>
                {renderType(record.bookStallType)}
            </div>
        ),
    },
    {
        title: 'Book Price',
        dataIndex: 'amount',
        key: 'amount',
        render: (amount: number) => formatAmount(amount),
    },

    {
        title: 'Payment Date',
        dataIndex: 'paymentDate',
        key: 'paymentDate',
        render: (value: string | null) => (value ? formatDate(value) : '-'),
    },
    {
        title: 'Transaction ID',
        dataIndex: 'transactionReference',
        key: 'transactionReference',
        render: (value: string | null) => value || '-',
    },
    {
        title: 'Screenshot',
        dataIndex: 'paymentScreenshot',
        key: 'paymentScreenshot',
        render: (url: string | null) => renderScreenshot(url),
    },
    {
        title: 'Order Date',
        dataIndex: 'createdAt',
        key: 'createdAt',
        render: (value: string) => (value ? formatDate(value) : '-'),
    },
    {
        title: 'Order Status',
        dataIndex: 'status',
        key: 'status',
        // An overpaid order also shows whether its excess has been refunded
        render: (_: string, record: BookOrderRecord) => (
            <span className="book-stall__status-cell">
                {renderStatusCell(record)}
                {renderRefundTag(record)}
            </span>
        ),
    },
];
