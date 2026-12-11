export interface FilterColumnConfig {
    key: string;
    title: string;
    searchType?: 'text' | 'date';
    /** For searchType 'date' only — disables picking a date after today. */
    disableFutureDates?: boolean;
    displayOrder?: number;
}

export const USER_FILTER_FIELDS: FilterColumnConfig[] = [
    {
        key: 'applicationNo',
        title: 'Registration No',
        displayOrder: 1,
    },
    {
        key: 'firstName',
        title: 'Username',
        displayOrder: 2,
    },
    {
        key: 'email',
        title: 'Email',
        displayOrder: 3,
    },
    {
        key: 'district',
        title: 'District',
        displayOrder: 4,
    },
    {
        key: 'phoneNumber',
        title: 'Phone Number',
        displayOrder: 5,
    },
    {
        key: 'paymentUploadedAt',
        title: 'Payment Date',
        searchType: 'date',
        disableFutureDates: true,
        displayOrder: 6,
    },
];

export const MATERIAL_FILTER_FIELDS: FilterColumnConfig[] = [
    {
        key: 'title',
        title: 'Title',
        displayOrder: 1,
    },
    // {
    //     key: 'description',
    //     title: 'Description',
    //     displayOrder: 2,
    // },
    {
        key: 'batchTitle',
        title: 'Batch',
        displayOrder: 3,
    },
    {
        key: 'materialToView',
        title: 'Material To View',
        displayOrder: 4,
    },
    {
        key: 'createdAt',
        title: 'Created At',
        displayOrder: 5,
        searchType: 'date',
        disableFutureDates: true,
    },
    {
        key: 'updatedAt',
        title: 'Updated At',
        displayOrder: 6,
        searchType: 'date',
        disableFutureDates: true,
    },
];

export const QUIZ_FILTER_FIELDS: FilterColumnConfig[] = [
    {
        key: 'title',
        title: 'Title',
        displayOrder: 1,
    },
    {
        key: 'courseName',
        title: 'Course',
        displayOrder: 2,
    },
    {
        key: 'status',
        title: 'Status',
        displayOrder: 3,
    },
    {
        key: 'quizToView',
        title: 'Quiz To View',
        displayOrder: 4,
    },
    {
        key: 'createdAt',
        title: 'Created At',
        displayOrder: 5,
        searchType: 'date',
        disableFutureDates: true,
    },
    {
        key: 'publishedAt',
        title: 'Published At',
        displayOrder: 6,
        searchType: 'date',
        disableFutureDates: true,
    },
];

export const NOTIFICATION_FILTER_FIELDS: FilterColumnConfig[] = [
    {
        key: 'title',
        title: 'Title',
        displayOrder: 1,
    },
    {
        key: 'description',
        title: 'Description',
        displayOrder: 2,
    },
    {
        key: 'link',
        title: 'Link',
        displayOrder: 3,
    },
    {
        key: 'startDate',
        title: 'Start Date',
        displayOrder: 4,
        searchType: 'date',
    },
    {
        key: 'endDate',
        title: 'End Date',
        displayOrder: 5,
        searchType: 'date',
    },
];
