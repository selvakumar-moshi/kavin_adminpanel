import { getDistricts } from 'india-state-district';

export interface StudyMaterial {
    id: string;
    title: string;
    description: string;
    pdfUrl: string;
    pdfFileName: string;
    courseId: string;
    createdAt: string;
    updatedAt: string | null;
}

export interface VideoMaterial {
    id: string;
    title: string;
    description?: string;
    videoUrl: string;
    courseId: string;
}

export interface AllowedBatch {
    batchId: string;
    title: string;
    batchFrom: string;
    batchTo: string;
}

// One payment (installment) made towards a batch purchase
export interface BatchPayment {
    paymentId: string;
    amount: number;
    transactionReference: string | null;
    transactionDate?: string | null;
    screenshot: string | null;
    uploadedAt?: string | null;
    counted?: boolean;
    rejectedAt?: string | null;
}

// One purchase of a course: the user's enrollment in one batch of it
export interface CourseBatchEnrollment {
    enrollmentId: string;
    batchId: string | null;
    batchTitle: string | null;
    amount: number;
    paidAmount?: number;
    pendingAmount?: number;
    // Excess payment: what was paid over the amount, and whether it has been refunded
    excessAmount?: number;
    refundStatus?: string | null;
    refundedAmount?: number | null;
    refundReference?: string | null;
    refundedAt?: string | null;
    payments?: BatchPayment[];
    paymentMethod: string | null;
    transactionReference: string | null;
    paymentScreenshot: string | null;
    enrollmentStatus: string;
    verifiedAt: string | null;
    enrolledAt?: string | null;
    // Set when the user was moved here from another batch
    transferredFromBatchId?: string | null;
    transferredFromBatchTitle?: string | null;
    transferReason?: string | null;
    transferredAt?: string | null;
    studyMaterials?: StudyMaterial[];
    // Same fields as a study material
    questionPapers?: StudyMaterial[];
    videoMaterials?: VideoMaterial[];
}

// A course the user is enrolled in, with one entry per batch they joined
export interface EnrolledCourse {
    courseId: string;
    courseName: string;
    batches: CourseBatchEnrollment[];
    allowedBatches?: AllowedBatch[];
}

// One enrollment together with its course: what the page lists (a course joined in two batches is two entries)
export interface UserEnrollment extends CourseBatchEnrollment {
    courseId: string;
    courseName: string;
}

export const flattenEnrollments = (courses?: EnrolledCourse[]): UserEnrollment[] =>
    (courses || []).flatMap((course) =>
        (course.batches || []).map((batch) => ({ ...batch, courseId: course.courseId, courseName: course.courseName }))
    );

// A syllabus material the user has access to
export interface UserSyllabusMaterial {
    id: string;
    title: string;
    description: string;
    folderId: string;
    subFolderId?: string | null;
    pdfUrl: string;
    pdfKey?: string;
    pdfFileName: string;
    folderName?: string | null;
    subFolderName?: string | null;
    subFolderPath?: string | null;
    createdAt?: string;
    updatedAt?: string | null;
}

// A payment the user made for a Syllabus Wise plan
export interface SyllabusWisePayment {
    paymentId: string;
    userId: string;
    planId: string;
    planTitle: string;
    folderId: string | null;
    amount: number;
    paidAmount?: number;
    pendingAmount?: number;
    // Excess payment: what was paid over the amount, and whether it has been refunded
    excessAmount?: number;
    refundStatus?: string | null;
    refundedAmount?: number | null;
    refundReference?: string | null;
    refundedAt?: string | null;
    // The payments (installments) made towards the plan
    payments?: BatchPayment[];
    paymentMethod: string | null;
    transactionReference: string | null;
    paymentScreenshot?: string | null;
    paymentStatus: string;
    verifiedAt: string | null;
    // The joining date: when the payment was verified
    joinedAt?: string | null;
    // When this student's access ends; none until it is verified, or when it never ends
    expireAt?: string | null;
    isExpired?: boolean;
    createdAt: string;
}

export interface UserDetailRecord {
    userId: string;
    firstName: string;
    lastName: string;
    email: string;
    applicationNo: string;
    phoneNumber: string;
    role: string;
    profileImage?: string | null;
    district?: string;
    state?: string;
    createdAt?: string;
    updatedAt?: string;
    courses: EnrolledCourse[];
    syllabusWisePayments?: SyllabusWisePayment[];
    syllabusMaterials?: UserSyllabusMaterial[];
}

// Districts are scoped to Tamil Nadu only — state itself is never shown or sent to the API
const FIXED_STATE_CODE = 'TN';

export const DISTRICT_OPTIONS = getDistricts(FIXED_STATE_CODE).map((district) => ({ value: district, label: district }));

export const ENROLLMENT_STATUS_OPTIONS = [
    { value: 'Pending', label: 'Pending' },
    { value: 'Verified', label: 'Verified' },
    { value: 'Dropped', label: 'Dropped' },
    { value: 'Rejected', label: 'Rejected' },
];

// Shown in the status dropdown only while an enrollment is Pending — Pending/Dropped aren't valid choices from there
export const PENDING_ENROLLMENT_STATUS_OPTIONS = ENROLLMENT_STATUS_OPTIONS.filter(
    (option) => option.value === 'Verified' || option.value === 'Rejected'
);

// Edit User: how the chosen courses / batches are added. All of these are optional.
export const TRANSFER_MODE = 'transfer';

export const EDIT_USER_MODE_OPTIONS = [
    { value: 'add', label: 'Add' },
    { value: TRANSFER_MODE, label: 'Transfer' },
];

// The dropdown shows Yes / No; the request carries true / false
export const EDIT_USER_PAYMENT_REQUIRED_OPTIONS = [
    { value: 'true', label: 'Yes' },
    { value: 'false', label: 'No' },
];

export const EDIT_USER_REASON_FIELDS = [
    {
        name: 'reason',
        label: 'Reason',
        placeholder: 'Enter reason',
        required: false,
        type: 'text' as const,
    },
];

export const EDIT_USER_FIELDS = [
    {
        name: 'firstName',
        label: 'First Name',
        placeholder: 'Enter First name',
        required: true,
        type: 'text' as const,
    },
    {
        name: 'lastName',
        label: 'Last Name',
        placeholder: 'Enter Last name',
        required: true,
        type: 'text' as const,
    },
    {
        name: 'phoneNumber',
        label: 'Phone Number',
        placeholder: 'Enter Phone Number',
        required: true,
        type: 'text' as const,
        maxLength: 10,
        digitsOnly: true,
    },
];

export const UserDetailtabs = [
    {
        key: 'purchased',
        label: 'Purchased Details',
    },
    {
        key: 'Batch',
        label: 'Batch Details',
    },
    {
        key: 'study',
        label: 'Study Materials',
    },
    {
        key: 'questionPaper',
        label: 'Question Papers',
    },
    {
        key: 'video',
        label: 'Video Materials',
    },
    {
        key: 'payment',
        label: 'Payment Details',
    },
]

// What the Payment Status dropdown of a Syllabus Wise payment offers
export const SYLLABUS_PAYMENT_STATUS_OPTIONS = [
    { value: 'Pending', label: 'Pending' },
    { value: 'Verified', label: 'Verified' },
    { value: 'Rejected', label: 'Rejected' },
];

export const COURSE_DETAILS_TAB_KEY = 'courseDetails';
export const SYLLABUS_DETAILS_TAB_KEY = 'syllabusDetails';

export const UserDetailMainTabs = [
    { key: COURSE_DETAILS_TAB_KEY, label: 'Course Details' },
    { key: SYLLABUS_DETAILS_TAB_KEY, label: 'Syllabus Details' },
];

// Excess payment refund (PUT /Enrollment/{id}/refund, PUT /SyllabusWise/payments/{id}/refund, PUT /BookStall/orders/{id}/refund)
export const REFUND_STATUS_PENDING = 'Pending';
export const REFUND_STATUS_COMPLETED = 'Completed';
// Overpaid and not refunded yet
export const isRefundDue = (info: { excessAmount?: number | null; refundStatus?: string | null }) =>
    Number(info.excessAmount ?? 0) > 0 && info.refundStatus !== REFUND_STATUS_COMPLETED;

// What a refund card needs, whether it belongs to a course enrollment, a Syllabus Wise payment or a Book Stall order
export interface RefundTarget {
    kind: 'enrollment' | 'syllabus' | 'bookOrder';
    id: string;
    name: string;
    amount: number;
    paidAmount: number;
    excessAmount: number;
}

export const REFUND_REFERENCE_FIELD = [
    {
        name: 'refundReference',
        label: 'Refund Transaction Reference',
        placeholder: 'e.g. UPI ref 1234',
        required: true,
        type: 'text' as const,
        maxLength: 100,
    },
];