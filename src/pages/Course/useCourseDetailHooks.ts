import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import type { RootState } from '../../services/Store';
import { getCourseById, updateCourse, deleteCourse } from '../../services/LearningAction';
import superSalesAPI from '../../services/LearningAPI';
import type { CourseDetailRecord } from './Constant';
import { COURSE_VALIDATION_RULES } from '../../utils/validationUtils';
import { useCourseImage } from './useCourseImage';

// Pulls a filename out of a Content-Disposition header (e.g. attachment; filename="enrollments.xlsx")
const parseFileNameFromContentDisposition = (contentDisposition: string | undefined): string | null => {
    if (!contentDisposition) return null;
    const match = contentDisposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
};

// Strips characters that aren't safe in a downloaded filename
const toSafeFileNameSegment = (value: string): string => value.trim().replace(/[^a-zA-Z0-9-_]+/g, '-');

export const useCourseDetailManagement = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { messages: toastMessages, showSuccess, showError, hideToast } = useToastMessages();

    const [isEditModalVisible, setIsEditModalVisible] = useState(false);
    const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
    const [formValues, setFormValues] = useState<Record<string, string>>({});
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [operationType, setOperationType] = useState<'update' | 'delete' | null>(null);
    const [isDownloadingEnrollments, setIsDownloadingEnrollments] = useState(false);

    const { CourseDetailData, apiStatus } = useSelector(
        (state: RootState) => state.learning
    );

    const courseDetail = CourseDetailData as CourseDetailRecord | null;
    // The optional course picture: the saved one, or a new one picked in the Edit form
    const courseImage = useCourseImage(courseDetail?.imageUrl);
    const detailStatus = apiStatus.CourseDetailData;
    const mutationStatus = apiStatus.CoursesData;

    useEffect(() => {
        if (id) {
            dispatch(getCourseById(id) as any);
        }
    }, [dispatch, id]);

    useEffect(() => {
        if (!operationType) return;

        if (mutationStatus?.success) {
            if (operationType === 'update') {
                showSuccess('Course updated successfully!');
                setIsEditModalVisible(false);
                if (id) {
                    dispatch(getCourseById(id) as any);
                }
            } else if (operationType === 'delete') {
                showSuccess('Course deleted successfully!');
                setIsDeleteModalVisible(false);
                navigate('/course');
            }
            setOperationType(null);
        }

        if (mutationStatus?.error) {
            showError(mutationStatus.error);
            setOperationType(null);
        }
    }, [mutationStatus, operationType, showSuccess, showError, dispatch, id, navigate]);

    const openEditModal = () => {
        if (!courseDetail) return;
        setFormValues({
            courseName: courseDetail.courseName || '',
            courseDescription: courseDetail.courseDescription || '',
            courseAmount: courseDetail.courseAmount !== undefined ? String(courseDetail.courseAmount) : '',
        });
        setFormErrors({});
        courseImage.reset();
        setIsEditModalVisible(true);
    };

    const closeEditModal = () => {
        setIsEditModalVisible(false);
        setFormValues({});
        setFormErrors({});
        courseImage.reset();
    };

    const openDeleteModal = () => {
        setIsDeleteModalVisible(true);
    };

    const closeDeleteModal = () => {
        setIsDeleteModalVisible(false);
    };

    const validateSingleField = (field: string, rawValue: string): string => {
        const rule = COURSE_VALIDATION_RULES[field];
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

        Object.keys(COURSE_VALIDATION_RULES).forEach((field) => {
            const error = validateSingleField(field, formValues[field]);
            if (error) {
                newErrors[field] = error;
            }
        });

        if (!formValues.courseAmount || formValues.courseAmount.trim() === '') {
            newErrors.courseAmount = 'Amount is required';
        } else if (Number.isNaN(Number(formValues.courseAmount)) || Number(formValues.courseAmount) < 0) {
            newErrors.courseAmount = 'Amount must be a valid positive number';
        }

        setFormErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleEditSubmit = () => {
        if (!courseDetail) return;

        if (!validateForm()) {
            return;
        }

        setOperationType('update');
        dispatch(updateCourse({
            id: courseDetail.id,
            courseName: formValues.courseName,
            courseDescription: formValues.courseDescription || '',
            courseAmount: Number(formValues.courseAmount),
            image: courseImage.file,
            removeImage: courseImage.removeImage,
        }) as any);
    };

    const handleDeleteConfirm = () => {
        if (!courseDetail) return;
        setOperationType('delete');
        dispatch(deleteCourse({ id: courseDetail.id }) as any);
    };

    const handleDownloadEnrollments = async () => {
        if (!courseDetail || isDownloadingEnrollments) return;

        setIsDownloadingEnrollments(true);
        try {
            const res = await superSalesAPI.getEnrollmentDownload(courseDetail.id);
            const fallbackName = `Course-${toSafeFileNameSegment(courseDetail.courseName)}.xlsx`;
            const fileName = parseFileNameFromContentDisposition(res.headers?.['content-disposition']) || fallbackName;

            const url = URL.createObjectURL(res.data as Blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch (error: any) {
            showError(error?.response?.data?.message || error?.message || 'Failed to download enrollments');
        } finally {
            setIsDownloadingEnrollments(false);
        }
    };

    // Enabled once a value differs from the loaded course
    const hasFormChanges = Boolean(courseDetail) && (
        formValues.courseName !== (courseDetail?.courseName || '') ||
        formValues.courseDescription !== (courseDetail?.courseDescription || '') ||
        formValues.courseAmount !== (courseDetail?.courseAmount !== undefined ? String(courseDetail.courseAmount) : '') ||
        courseImage.changed
    );

    return {
        courseDetail,
        loading: detailStatus?.loading || false,
        isSaving: mutationStatus?.loading || false,
        isEditModalVisible,
        isDeleteModalVisible,
        formValues,
        formErrors,
        hasFormChanges,
        courseImageProps: courseImage.props,
        openEditModal,
        closeEditModal,
        openDeleteModal,
        closeDeleteModal,
        handleInputChange,
        handleEditSubmit,
        handleDeleteConfirm,
        handleDownloadEnrollments,
        isDownloadingEnrollments,
        toastMessages,
        hideToast,
    };
};
