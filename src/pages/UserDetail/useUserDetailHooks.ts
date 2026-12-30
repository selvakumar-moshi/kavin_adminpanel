import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import type { RootState } from '../../services/Store';
import { getUserById, updateUser, updateEnrollmentStatus, getCourses } from '../../services/LearningAction';
import superSalesAPI from '../../services/LearningAPI';
import { flattenEnrollments, TRANSFER_MODE, REFUND_STATUS_COMPLETED, type RefundTarget, type UserDetailRecord } from './Constants';
import { EDIT_USER_VALIDATION_RULES } from '../../utils/validationUtils';
import type { CourseRecord, BatchRecord } from '../Course/Constant';

// Joins an enrollment and one of its allowed batches into a single dropdown option value
export const ALLOWED_BATCH_SEPARATOR = '::';

export interface SelectedCourseEntry {
    courseId: string;
    batchId: string;
}

export const useUserDetailManagement = () => {
    const { id } = useParams<{ id: string }>();
    const dispatch = useDispatch();
    const { messages: toastMessages, showSuccess, showError, hideToast } = useToastMessages();

    const [isEditModalVisible, setIsEditModalVisible] = useState(false);
    const [formValues, setFormValues] = useState<Record<string, string>>({});
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [isUpdating, setIsUpdating] = useState(false);

    // Newly-added course/batch enrollments chosen in the edit modal (already-purchased courses are shown disabled, not selectable)
    const [selectedCourses, setSelectedCourses] = useState<SelectedCourseEntry[]>([]);
    const [batchesByCourse, setBatchesByCourse] = useState<Record<string, BatchRecord[]>>({});
    const [batchesLoadingByCourse, setBatchesLoadingByCourse] = useState<Record<string, boolean>>({});

    // Allowed (extra) batches picked for already-purchased enrollments, as `${courseId}${ALLOWED_BATCH_SEPARATOR}${batchId}`
    const [allowedBatchSelections, setAllowedBatchSelections] = useState<string[]>([]);

    // Syllabus Wise plans (GET /SyllabusWise) and the ones newly picked for the user in the edit modal
    const [syllabusPlans, setSyllabusPlans] = useState<{ id: string; title: string; isExpired?: boolean }[]>([]);
    const [syllabusPlansLoading, setSyllabusPlansLoading] = useState(false);
    const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);

    // Enrollment whose status-change API call is currently in flight
    const [updatingEnrollmentId, setUpdatingEnrollmentId] = useState<string | null>(null);

    const { UserDetailData, CoursesData, apiStatus } = useSelector(
        (state: RootState) => state.learning
    );

    const userDetail = UserDetailData as UserDetailRecord | null;
    // Every batch enrollment of every course, one entry each
    const enrollments = flattenEnrollments(userDetail?.courses);
    const coursesArray = Array.isArray(CoursesData) ? (CoursesData as CourseRecord[]) : [];
    const detailStatus = apiStatus.UserDetailData;
    const updateStatus = apiStatus.UsersData;
    const enrollmentStatusApi = apiStatus.EnrollmentStatusData;

    useEffect(() => {
        if (id) {
            dispatch(getUserById(id) as any);
        }
    }, [dispatch, id]);

    useEffect(() => {
        dispatch(getCourses() as any);
    }, [dispatch]);

    useEffect(() => {
        if (!isUpdating) return;

        if (updateStatus?.success) {
            showSuccess('User updated successfully!');
            setIsEditModalVisible(false);
            setIsUpdating(false);
            setSelectedCourses([]);
            setAllowedBatchSelections([]);
            setSelectedPlanIds([]);
            setBatchesByCourse({});
            setBatchesLoadingByCourse({});
            if (id) {
                dispatch(getUserById(id) as any);
            }
        }

        if (updateStatus?.error) {
            showError(updateStatus.error);
            setIsUpdating(false);
        }
    }, [updateStatus, isUpdating, showSuccess, showError, dispatch, id]);

    useEffect(() => {
        if (!updatingEnrollmentId) return;

        if (enrollmentStatusApi?.success) {
            showSuccess('Enrollment status updated successfully!');
            setUpdatingEnrollmentId(null);
            if (id) {
                dispatch(getUserById(id) as any);
            }
        }

        if (enrollmentStatusApi?.error) {
            showError(enrollmentStatusApi.error);
            setUpdatingEnrollmentId(null);
        }
    }, [enrollmentStatusApi, updatingEnrollmentId, showSuccess, showError, dispatch, id]);

    const openEditModal = () => {
        if (!userDetail) return;
        setFormValues({
            firstName: userDetail.firstName || '',
            lastName: userDetail.lastName || '',
            phoneNumber: userDetail.phoneNumber || '',
            district: userDetail.district || '',
        });
        setFormErrors({});
        setSelectedCourses([]);
        setAllowedBatchSelections([]);
        setSelectedPlanIds([]);
        setBatchesByCourse({});
        setBatchesLoadingByCourse({});
        setIsEditModalVisible(true);
        loadSyllabusPlans();
    };

    // Loaded each time the modal opens, so a plan added meanwhile is listed
    const loadSyllabusPlans = async () => {
        setSyllabusPlansLoading(true);
        try {
            const res = await superSalesAPI.getSyllabusWiseList();
            const list = res?.data?.data;
            const plans: typeof syllabusPlans = Array.isArray(list) ? list : Array.isArray(list?.items) ? list.items : [];
            // An expired plan can't be given any more; one the user already has is still shown, by its payment
            setSyllabusPlans(plans.filter((plan) => plan.isExpired !== true));
        } catch (error: any) {
            showError(error?.response?.data?.message || error?.message || 'Failed to load syllabus wise plans');
        } finally {
            setSyllabusPlansLoading(false);
        }
    };

    // Plans the user has already bought (any payment status) with that status: shown ticked and locked (no ✕) as soon
    // as the modal opens, labelled with the status, and never sent again. Only newly picked plans can be removed.
    const purchasedPlanStatus = new Map(
        (userDetail?.syllabusWisePayments || []).map((payment) => [payment.planId, payment.paymentStatus || ''] as const)
    );
    const handleSyllabusSelectionChange = (planIds: string[]) => {
        setSelectedPlanIds(planIds.filter((planId) => !purchasedPlanStatus.has(planId)));
    };

    const closeEditModal = () => {
        setIsEditModalVisible(false);
        setFormValues({});
        setFormErrors({});
        setSelectedCourses([]);
        setAllowedBatchSelections([]);
        setSelectedPlanIds([]);
        setBatchesByCourse({});
        setBatchesLoadingByCourse({});
    };

    const fetchBatchesForCourse = async (courseId: string) => {
        setBatchesLoadingByCourse(prev => ({ ...prev, [courseId]: true }));
        try {
            const res = await superSalesAPI.getBatches(courseId, undefined, undefined, 1, 100);
            // An expired batch can't be joined any more, so it is left out of the dropdown
            const items: BatchRecord[] = res?.data?.data?.items || [];
            setBatchesByCourse(prev => ({ ...prev, [courseId]: items.filter((batch) => batch.isExpired !== true) }));
        } catch {
            setBatchesByCourse(prev => ({ ...prev, [courseId]: [] }));
        } finally {
            setBatchesLoadingByCourse(prev => ({ ...prev, [courseId]: false }));
        }
    };

    const handleCourseSelectionChange = (courseIds: string[]) => {
        setSelectedCourses(prev =>
            courseIds.map(courseId => prev.find(c => c.courseId === courseId) || { courseId, batchId: '' })
        );
        if (formErrors.courses) {
            setFormErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors.courses;
                return newErrors;
            });
        }

        courseIds.forEach(courseId => {
            if (!batchesByCourse[courseId]) {
                fetchBatchesForCourse(courseId);
            }
        });
    };

    const handleCourseBatchChange = (courseId: string, batchId: string) => {
        setSelectedCourses(prev => prev.map(c => (c.courseId === courseId ? { ...c, batchId } : c)));
        if (formErrors.courses) {
            setFormErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors.courses;
                return newErrors;
            });
        }
    };

    const handleAllowedBatchChange = (selections: string[]) => {
        setAllowedBatchSelections(selections);
    };

    const validateSingleField = (field: string, rawValue: string): string => {
        const rule = (EDIT_USER_VALIDATION_RULES as Record<string, typeof EDIT_USER_VALIDATION_RULES[keyof typeof EDIT_USER_VALIDATION_RULES]>)[field];
        if (!rule) return '';

        const value = (rawValue || '').trim();

        if (rule.required && !value) {
            return rule.errorMessages.required || 'This field is required';
        }
        if (rule.maxLength !== undefined && value.length > rule.maxLength) {
            return rule.errorMessages.maxLength || `Must not exceed ${rule.maxLength} characters.`;
        }
        if (rule.pattern && value && !rule.pattern.test(value)) {
            return rule.errorMessages.pattern || 'Invalid format.';
        }
        return '';
    };

    const handleInputChange = (name: string, value: string) => {
        setFormValues(prev => ({ ...prev, [name]: value }));

        const error = validateSingleField(name, value);
        setFormErrors(prev => {
            const newErrors = { ...prev };
            if (error) {
                newErrors[name] = error;
            } else {
                delete newErrors[name];
            }
            return newErrors;
        });
    };

    const validateForm = (): boolean => {
        const newErrors: Record<string, string> = {};

        Object.keys(EDIT_USER_VALIDATION_RULES).forEach((field) => {
            const error = validateSingleField(field, formValues[field]);
            if (error) {
                newErrors[field] = error;
            }
        });

        if (selectedCourses.some(c => !c.batchId)) {
            newErrors.courses = 'Please select a batch for every chosen course';
        }

        setFormErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleEditSubmit = () => {
        if (!userDetail) return;

        if (!validateForm()) {
            return;
        }

        // Mode / payment / reason / from batch are all optional: only the ones that were filled in are sent, on every course entry
        const isTransfer = formValues.mode === TRANSFER_MODE;
        const enrollmentOptions = {
            ...(formValues.mode ? { mode: formValues.mode } : {}),
            ...(isTransfer && formValues.fromBatchId ? { fromBatchId: formValues.fromBatchId } : {}),
            ...(formValues.paymentRequired ? { paymentRequired: formValues.paymentRequired === 'true' } : {}),
            ...(formValues.reason?.trim() ? { reason: formValues.reason.trim() } : {}),
        };

        setIsUpdating(true);
        dispatch(updateUser({
            id: userDetail.userId,
            firstName: formValues.firstName,
            lastName: formValues.lastName,
            phoneNumber: formValues.phoneNumber,
            district: formValues.district,
            courses: [
                ...selectedCourses,
                ...allowedBatchSelections.flatMap(selection => {
                    const [courseId, batchId] = selection.split(ALLOWED_BATCH_SEPARATOR);
                    return courseId && batchId ? [{ courseId, batchId }] : [];
                }),
            ].map((entry) => ({ ...entry, ...enrollmentOptions })),
            // Payment Required applies to the plans too; when it is not chosen, payment is required
            syllabus: selectedPlanIds.map((planId) => ({ planId, paymentRequired: formValues.paymentRequired !== 'false' })),
        }) as any);
    };

    // Syllabus Wise payment whose status-change API call is currently in flight
    const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);

    // Returns true once the status is saved (the user is reloaded so the table shows what the server has)
    const handlePaymentStatusChange = async (paymentId: string, paymentStatus: string): Promise<boolean> => {
        setUpdatingPaymentId(paymentId);
        try {
            const res = await superSalesAPI.updateSyllabusWisePaymentStatus(paymentId, paymentStatus);
            showSuccess(res?.data?.message || 'Payment status updated successfully');
            if (id) dispatch(getUserById(id) as any);
            return true;
        } catch (error: any) {
            showError(error?.response?.data?.message || error?.message || 'Failed to update the payment status');
            return false;
        } finally {
            setUpdatingPaymentId(null);
        }
    };

    // Excess payment refund: the enrollment / Syllabus Wise payment being refunded, and the modal's inputs. Nothing is
    // called until the admin confirms in the modal.
    const [refundTarget, setRefundTarget] = useState<RefundTarget | null>(null);
    const [refundReference, setRefundReference] = useState('');
    const [refundSendPush, setRefundSendPush] = useState(true);
    const [refundError, setRefundError] = useState('');
    const [isRefunding, setIsRefunding] = useState(false);

    const openRefundModal = (target: RefundTarget) => {
        setRefundTarget(target);
        setRefundReference('');
        setRefundSendPush(true);
        setRefundError('');
    };

    const closeRefundModal = () => {
        if (isRefunding) return;
        setRefundTarget(null);
    };

    const handleRefundReferenceChange = (value: string) => {
        setRefundReference(value);
        if (value.trim()) setRefundError('');
    };

    const handleRefundSubmit = async () => {
        if (!refundTarget || isRefunding) return;
        const reference = refundReference.trim();
        if (!reference) {
            setRefundError('Refund transaction reference is required');
            return;
        }
        const payload = { refundStatus: REFUND_STATUS_COMPLETED, refundReference: reference, sendPush: refundSendPush };
        setIsRefunding(true);
        try {
            const res = refundTarget.kind === 'enrollment'
                ? await superSalesAPI.refundEnrollmentExcess(refundTarget.id, payload)
                : refundTarget.kind === 'bookOrder'
                    ? await superSalesAPI.refundBookStallOrderExcess(refundTarget.id, payload)
                    : await superSalesAPI.refundSyllabusWiseExcess(refundTarget.id, payload);
            showSuccess(res?.data?.message || 'Refund recorded successfully');
            setRefundTarget(null);
            // Reload so the card shows the refund as the server has it
            if (id) dispatch(getUserById(id) as any);
        } catch (error: any) {
            // The modal stays open with what was typed, so the admin can retry
            showError(error?.response?.data?.message || error?.message || 'Failed to record the refund');
        } finally {
            setIsRefunding(false);
        }
    };

    const handleStatusChange = (enrollmentId: string, status: string) => {
        setUpdatingEnrollmentId(enrollmentId);
        dispatch(updateEnrollmentStatus({ enrollmentId, status, paymentMethod: '', transactionReference: '' }) as any);
    };

    // Update button stays disabled until something actually changes from the loaded user
    const hasFormChanges = Boolean(userDetail) && (
        formValues.firstName !== (userDetail?.firstName || '') ||
        formValues.lastName !== (userDetail?.lastName || '') ||
        formValues.phoneNumber !== (userDetail?.phoneNumber || '') ||
        formValues.district !== (userDetail?.district || '') ||
        selectedCourses.length > 0 ||
        allowedBatchSelections.length > 0 ||
        selectedPlanIds.length > 0
    );

    return {
        userDetail,
        enrollments,
        coursesArray,
        selectedCourses,
        allowedBatchSelections,
        handleAllowedBatchChange,
        // A bought plan's option is disabled, so its tag has no ✕; its label carries the payment status, e.g. "TNPSC (Pending)".
        // A bought plan missing from the list (eg. deleted since) is still shown, by the title on its payment.
        syllabusPlanOptions: [
            ...syllabusPlans.map((plan) => {
                const status = purchasedPlanStatus.get(plan.id);
                return { value: plan.id, label: status ? `${plan.title} (${status})` : plan.title, disabled: status !== undefined };
            }),
            ...(userDetail?.syllabusWisePayments || [])
                .filter((payment) => !syllabusPlans.some((plan) => plan.id === payment.planId))
                .map((payment) => ({ value: payment.planId, label: `${payment.planTitle} (${payment.paymentStatus})`, disabled: true })),
        ],
        syllabusPlansLoading,
        // Shown ticked: the bought plans plus the newly picked ones
        syllabusPlanValues: Array.from(new Set([...purchasedPlanStatus.keys(), ...selectedPlanIds])),
        handleSyllabusSelectionChange,
        batchesByCourse,
        batchesLoadingByCourse,
        loading: detailStatus?.loading || false,
        isEditModalVisible,
        formValues,
        formErrors,
        isUpdating,
        hasFormChanges,
        openEditModal,
        closeEditModal,
        handleInputChange,
        handleCourseSelectionChange,
        handleCourseBatchChange,
        handleEditSubmit,
        updatingEnrollmentId,
        handleStatusChange,
        updatingPaymentId,
        handlePaymentStatusChange,
        refundTarget,
        refundReference,
        refundSendPush,
        refundError,
        isRefunding,
        openRefundModal,
        closeRefundModal,
        handleRefundReferenceChange,
        setRefundSendPush,
        handleRefundSubmit,
        toastMessages,
        showError,
        hideToast,
    };
};
