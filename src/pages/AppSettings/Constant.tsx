import {
    YoutubeOutlined,
    ReadOutlined,
    WhatsAppOutlined,
    InstagramOutlined,
    FacebookOutlined,
    MailOutlined,
    PhoneOutlined,
    UserOutlined,
} from '@ant-design/icons';
import type { AppSettingsPayload, AppSettingsResponse } from '../../services/LearningAPI';

// antd has no Telegram icon, so the paper plane is drawn here
const TelegramIcon = () => (
    <span role="img" aria-label="telegram" className="anticon">
        <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
            <path d="M9.04 15.3l-.38 5.35c.55 0 .79-.24 1.08-.52l2.6-2.49 5.39 3.95c.99.55 1.69.26 1.96-.91l3.55-16.64c.32-1.46-.53-2.03-1.5-1.67L1.4 10.36c-1.42.55-1.4 1.34-.24 1.7l5.35 1.67 12.42-7.83c.58-.38 1.12-.17.68.21L9.04 15.3z" />
        </svg>
    </span>
);

// The form keeps the info messages flat (infoLogin ...); the API nests them under infoMessages
export type AppSettingsFormValues = Record<string, string>;

export const APP_SETTINGS_LINK_FIELDS = [
    { name: 'youtubeLink', label: 'YouTube Link', placeholder: 'Enter YouTube link', hint: 'eg: https://www.youtube.com/@yourchannel', type: 'text' as const, singleLine: true, prefix: <YoutubeOutlined style={{ color: '#ff0000' }} /> },
    { name: 'learningHubLink', label: 'Learning Hub Link', placeholder: 'Enter Learning Hub link', hint: 'eg: https://learninghub.example.com', type: 'text' as const, singleLine: true, prefix: <ReadOutlined style={{ color: '#eb6c2a' }} /> },
    { name: 'whatsappChannelLink', label: 'WhatsApp Channel Link', placeholder: 'Enter WhatsApp channel link', hint: 'eg: https://whatsapp.com/channel/AbCdEf123456', type: 'text' as const, singleLine: true, prefix: <WhatsAppOutlined style={{ color: '#25d366' }} /> },
    { name: 'instagramLink', label: 'Instagram Link', placeholder: 'Enter Instagram link', hint: 'eg: https://www.instagram.com/youraccount', type: 'text' as const, singleLine: true, prefix: <InstagramOutlined style={{ color: '#e1306c' }} /> },
    { name: 'facebookLink', label: 'Facebook Link', placeholder: 'Enter Facebook link', hint: 'eg: https://www.facebook.com/yourpage', type: 'text' as const, singleLine: true, prefix: <FacebookOutlined style={{ color: '#1877f2' }} /> },
    { name: 'telegramLink', label: 'Telegram Link', placeholder: 'Enter Telegram link', hint: 'eg: https://t.me/yourgroupname', type: 'text' as const, singleLine: true, prefix: <span style={{ color: '#229ed9' }}><TelegramIcon /></span> },
];

export const APP_SETTINGS_CONTACT_FIELDS = [
    { name: 'supportEmail', label: 'Support Email', placeholder: 'Enter support email', type: 'email' as const, prefix: <MailOutlined style={{ color: '#eb6c2a' }} /> },
    { name: 'whatsappNumber', label: 'WhatsApp Number', placeholder: 'Enter WhatsApp number', hint: 'eg: 9876543210', type: 'text' as const, singleLine: true, maxLength: 10, digitsOnly: true, prefix: <PhoneOutlined style={{ color: '#25d366' }} /> },
];

// Google Pay: who the payments go to (form keeps them flat; the API nests them under googlePayment)
export const APP_SETTINGS_GPAY_FIELDS = [
    { name: 'gpayName', label: 'Name', placeholder: 'Enter Google Pay account name', type: 'text' as const, singleLine: true, prefix: <UserOutlined style={{ color: '#4285f4' }} /> },
    { name: 'gpayPhoneNumber', label: 'Phone Number', placeholder: 'Enter Google Pay phone number', hint: 'eg: 9876543210', type: 'text' as const, singleLine: true, maxLength: 10, digitsOnly: true, prefix: <PhoneOutlined style={{ color: '#34a853' }} /> },
];

export const APP_SETTINGS_MESSAGE_FIELDS = [
    { name: 'infoLogin', label: 'Login Message', placeholder: 'Message shown on the login screen', type: 'textarea' as const },
    { name: 'infoPayment', label: 'Payment Message', placeholder: 'Message shown on the payment screen', type: 'textarea' as const },
    { name: 'infoBatch', label: 'Batch Message', placeholder: 'Message shown on the batch screen', type: 'textarea' as const },
    { name: 'infoQuiz', label: 'Quiz Message', placeholder: 'Message shown on the quiz screen', type: 'textarea' as const },
];

// Editable: the passed students the app shows (any number of name + mark rows)
export interface PassedStudentRow {
    key: string;
    name: string;
    mark: string;
}

let passedRowKey = 0;
export const newPassedRow = (name = '', mark = ''): PassedStudentRow => ({ key: `passed-${++passedRowKey}`, name, mark });

export const toPassedRows = (data?: Partial<AppSettingsResponse> | null): PassedStudentRow[] =>
    Array.isArray(data?.totalPassed)
        ? data.totalPassed.map((student) => newPassedRow(student?.name || '', student?.mark == null ? '' : String(student.mark)))
        : [];

// Rows left completely empty are dropped
export const filledPassedRows = (rows: PassedStudentRow[]) => rows.filter((row) => row.name.trim() || row.mark.trim());

// Marks may have decimals (eg: 172.5)
export const sanitizeMark = (value: string) => {
    const cleaned = value.replace(/[^\d.]/g, '');
    const [whole, ...rest] = cleaned.split('.');
    return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
};

// Errors per row key: { name?, mark? }
export const validatePassedRows = (rows: PassedStudentRow[]): Record<string, { name?: string; mark?: string }> => {
    const errors: Record<string, { name?: string; mark?: string }> = {};
    filledPassedRows(rows).forEach((row) => {
        const rowErrors: { name?: string; mark?: string } = {};
        if (!row.name.trim()) rowErrors.name = 'Name is required';
        if (!row.mark.trim()) rowErrors.mark = 'Mark is required';
        else if (!/^\d+(\.\d+)?$/.test(row.mark.trim())) rowErrors.mark = 'Enter a valid mark';
        if (rowErrors.name || rowErrors.mark) errors[row.key] = rowErrors;
    });
    return errors;
};

// Compared after dropping empty rows, so adding a blank row is not a change
export const passedRowsSignature = (rows: PassedStudentRow[]) =>
    JSON.stringify(filledPassedRows(rows).map((row) => [row.name.trim(), row.mark.trim()]));

// Read-only counts the server works out; shown, never sent
export const APP_SETTINGS_READONLY_STATS = [
    { key: 'totalStudents', label: 'Total Students' },
    // The server only counts these quiz categories, so the tile says which ones
    { key: 'totalQuestions', label: 'Total Questions', note: 'School Book · Previous Year · Current Affairs' },
    { key: 'averageRating', label: 'Average Rating' },
    { key: 'totalRatings', label: 'Total Ratings' },
] as const;

export type AppSettingsReadonlyStats = Record<(typeof APP_SETTINGS_READONLY_STATS)[number]['key'], number>;

export const toReadonlyStats = (data?: Partial<AppSettingsResponse> | null): AppSettingsReadonlyStats => ({
    totalStudents: Number(data?.totalStudents) || 0,
    totalQuestions: Number(data?.totalQuestions) || 0,
    averageRating: Number(data?.averageRating) || 0,
    totalRatings: Number(data?.totalRatings) || 0,
});

export const APP_SETTINGS_FIELD_NAMES = [
    ...APP_SETTINGS_LINK_FIELDS,
    ...APP_SETTINGS_CONTACT_FIELDS,
    ...APP_SETTINGS_GPAY_FIELDS,
    ...APP_SETTINGS_MESSAGE_FIELDS,
].map((field) => field.name);

const URL_PATTERN = /^https?:\/\/\S+$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{10}$/;

// Every field is optional; a filled one only has to look right
export const validateAppSettingsField = (name: string, rawValue: string): string => {
    const value = (rawValue || '').trim();
    if (!value) return '';
    if (APP_SETTINGS_LINK_FIELDS.some((field) => field.name === name) && !URL_PATTERN.test(value)) {
        return 'Enter a valid link starting with http:// or https://';
    }
    if (name === 'supportEmail' && !EMAIL_PATTERN.test(value)) return 'Enter a valid email address';
    if ((name === 'whatsappNumber' || name === 'gpayPhoneNumber') && !PHONE_PATTERN.test(value)) return 'Phone number must be exactly 10 digits';
    return '';
};

export const toFormValues = (data?: Partial<AppSettingsResponse> | null): AppSettingsFormValues => ({
    youtubeLink: data?.youtubeLink || '',
    learningHubLink: data?.learningHubLink || '',
    whatsappChannelLink: data?.whatsappChannelLink || '',
    instagramLink: data?.instagramLink || '',
    facebookLink: data?.facebookLink || '',
    telegramLink: data?.telegramLink || '',
    supportEmail: data?.supportEmail || '',
    whatsappNumber: data?.whatsappNumber || '',
    infoLogin: data?.infoMessages?.login || '',
    infoPayment: data?.infoMessages?.payment || '',
    infoBatch: data?.infoMessages?.batch || '',
    infoQuiz: data?.infoMessages?.quiz || '',
    gpayName: data?.googlePayment?.name || '',
    gpayPhoneNumber: data?.googlePayment?.phoneNumber || '',
});

// ---------------------------------------------------------------- Banners

export const MAX_BANNERS = 10;
export const BANNER_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const BANNER_IMAGE_MAX_SIZE_MB = 5;

// One banner in the list: a saved one (savedUrl) or a newly picked image (file, shown from previewUrl until it is uploaded)
export interface BannerItem {
    key: string;
    savedUrl?: string;
    file?: File;
    previewUrl?: string;
}

let bannerKeySeed = 0;
export const newBannerItem = ({ savedUrl, file }: { savedUrl?: string; file?: File }): BannerItem => ({
    key: `banner-${Date.now()}-${bannerKeySeed++}`,
    savedUrl,
    file,
    previewUrl: file ? URL.createObjectURL(file) : undefined,
});

// The saved banners from GET /AppSettings: a list, or (from a server not yet updated) a single URL
export const toBannerUrls = (value: unknown): string[] =>
    (Array.isArray(value) ? value : [value]).filter((url): url is string => typeof url === 'string' && url.trim() !== '');

// The saved banners to keep (their order is the order shown) and the read-only counts, sent back as they were loaded
export const toPayload = (
    values: AppSettingsFormValues,
    passedRows: PassedStudentRow[],
    bannerUrl: string[],
    stats: AppSettingsReadonlyStats,
): AppSettingsPayload => {
    const text = (name: string) => (values[name] || '').trim();
    return {
        youtubeLink: text('youtubeLink'),
        learningHubLink: text('learningHubLink'),
        whatsappChannelLink: text('whatsappChannelLink'),
        instagramLink: text('instagramLink'),
        facebookLink: text('facebookLink'),
        telegramLink: text('telegramLink'),
        supportEmail: text('supportEmail'),
        whatsappNumber: text('whatsappNumber'),
        infoMessages: {
            login: text('infoLogin'),
            payment: text('infoPayment'),
            batch: text('infoBatch'),
            quiz: text('infoQuiz'),
        },
        googlePayment: {
            name: text('gpayName'),
            phoneNumber: text('gpayPhoneNumber'),
        },
        totalPassed: filledPassedRows(passedRows).map((row) => ({ name: row.name.trim(), mark: Number(row.mark.trim()) || 0 })),
        bannerUrl,
        ...stats,
    };
};
