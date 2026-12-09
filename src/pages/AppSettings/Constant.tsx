import {
    YoutubeOutlined,
    ReadOutlined,
    WhatsAppOutlined,
    InstagramOutlined,
    FacebookOutlined,
    MailOutlined,
    PhoneOutlined,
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

export const APP_SETTINGS_MESSAGE_FIELDS = [
    { name: 'infoLogin', label: 'Login Message', placeholder: 'Message shown on the login screen', type: 'textarea' as const },
    { name: 'infoPayment', label: 'Payment Message', placeholder: 'Message shown on the payment screen', type: 'textarea' as const },
    { name: 'infoBatch', label: 'Batch Message', placeholder: 'Message shown on the batch screen', type: 'textarea' as const },
    { name: 'infoQuiz', label: 'Quiz Message', placeholder: 'Message shown on the quiz screen', type: 'textarea' as const },
];

// Editable: the passed students count the app shows
export const APP_SETTINGS_STATS_FIELDS = [
    { name: 'totalPassed', label: 'Total Passed', placeholder: 'Enter total passed students', hint: 'eg: 1250', type: 'text' as const, singleLine: true, digitsOnly: true },
];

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
    ...APP_SETTINGS_MESSAGE_FIELDS,
    ...APP_SETTINGS_STATS_FIELDS,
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
    if (name === 'whatsappNumber' && !PHONE_PATTERN.test(value)) return 'Phone number must be exactly 10 digits';
    if (name === 'totalPassed' && !/^\d+$/.test(value)) return 'Enter a whole number';
    return '';
};

export const toFormValues = (data?: Partial<AppSettingsResponse> | null): AppSettingsFormValues => ({
    totalPassed: data?.totalPassed == null ? '' : String(data.totalPassed),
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
});

export const toPayload = (values: AppSettingsFormValues): AppSettingsPayload => {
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
        totalPassed: Number(text('totalPassed')) || 0,
    };
};
