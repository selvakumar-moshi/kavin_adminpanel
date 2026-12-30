import { useState, useEffect, useCallback } from 'react';
import type { UploadFile } from 'antd';
import dayjs from 'dayjs';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import { useClientSideTableSortSearch, searchAcrossFields } from '../../components/Table/useColumnSortSearch';
import superSalesAPI from '../../services/LearningAPI';
import { saveBlobResponse } from '../../utils/downloadFile';
import { richTextToPlain } from '../../utils/richText';
import { useCourseImage } from '../../pages/Course/useCourseImage';
import { accessDateErrors, monthsBetween } from './accessDuration';
import { getSyllabusTableColumns, SYLLABUS_SEARCH_FIELDS, SYLLABUS_SEARCH_INPUT_FIELDS, SYLLABUS_VALIDATION_RULES, type SyllabusRecord } from './Constant';

interface FolderOption {
    id: string;
    name: string;
}

const toDay = (date: any): string => (date ? dayjs(date).format('YYYY-MM-DD') : '');
const toList = <T,>(res: any): T[] => (Array.isArray(res?.data?.data) ? res.data.data : []);
const errorText = (error: any, fallback: string) => error?.response?.data?.message || error?.message || fallback;

export const useSyllabusWise = () => {
    const { messages: toastMessages, showSuccess, showError, hideToast } = useToastMessages();

    // Download: GET /SyllabusWise/payments/download, saved as a file
    const [isDownloading, setIsDownloading] = useState(false);

    const handleDownload = async () => {
        if (isDownloading) return;
        setIsDownloading(true);
        try {
            const res = await superSalesAPI.getSyllabusWisePaymentsDownload();
            saveBlobResponse(res, 'SyllabusWisePayments.xlsx');
        } catch (error: any) {
            showError(errorText(error, 'Failed to download syllabus wise payments'));
        } finally {
            setIsDownloading(false);
        }
    };

    const [records, setRecords] = useState<SyllabusRecord[]>([]);
    const [loading, setLoading] = useState(false);
    // Covers create / update / delete requests and fetching a plan before it is edited
    const [isSaving, setIsSaving] = useState(false);
    const [folders, setFolders] = useState<FolderOption[]>([]);
    const [foldersLoading, setFoldersLoading] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [searchValue, setSearchValue] = useState('');

    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<SyllabusRecord | null>(null);
    const [formValues, setFormValues] = useState<Record<string, any>>({});
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    // The plan's picture: a newly picked image, or the saved one (imageUrl) removed
    const planImage = useCourseImage(selectedRecord?.imageUrl);
    // The plan's PDF: a newly picked file, and whether the saved one (fileUrl) was removed
    const [pdfList, setPdfList] = useState<UploadFile[]>([]);
    const [fileRemoved, setFileRemoved] = useState(false);
    // New plans only: tell every student with a push notification
    const [sendPush, setSendPush] = useState(true);
    const resetPdf = () => {
        setPdfList([]);
        setFileRemoved(false);
    };
    const pickedPdf = pdfList[0]?.originFileObj as File | undefined;
    const hasSavedFile = Boolean(selectedRecord?.fileUrl) && !fileRemoved;
    const fileChanged = Boolean(pickedPdf) || (Boolean(selectedRecord?.fileUrl) && fileRemoved);

    const {
        sortState,
        openSearchColumn,
        handleSort,
        toggleSearchColumn,
        closeSearchColumn,
        getColumnSearchValue,
        handleColumnSearch: applyColumnSearch,
        applyToData,
    } = useClientSideTableSortSearch();

    const loadRecords = useCallback(async () => {
        setLoading(true);
        try {
            // The description is saved as rich text (HTML); the table, its search and its sort work on the plain text
            setRecords(toList<SyllabusRecord>(await superSalesAPI.getSyllabusWiseList()).map((record) => ({
                ...record,
                description: richTextToPlain(record.description || ''),
            })));
        } catch (error: any) {
            showError(errorText(error, 'Failed to load syllabus wise plans'));
        } finally {
            setLoading(false);
        }
    }, [showError]);

    const loadFolders = useCallback(async () => {
        setFoldersLoading(true);
        try {
            setFolders(toList<FolderOption>(await superSalesAPI.getFolders()));
        } catch (error: any) {
            showError(errorText(error, 'Failed to load folders'));
        } finally {
            setFoldersLoading(false);
        }
    }, [showError]);

    useEffect(() => {
        loadRecords();
        loadFolders();
    }, [loadRecords, loadFolders]);

    // Search over the loaded list, then the column sort / search, then the page that is shown
    const filteredRecords = applyToData(
        searchAcrossFields(records, SYLLABUS_SEARCH_FIELDS, searchValue),
        getSyllabusTableColumns(),
    );
    const pagedRecords = filteredRecords.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    // After a bulk delete: stays on this page unless it no longer exists, then reloads
    const reloadAfterBulkDelete = async (deletedCount: number) => {
        const remaining = filteredRecords.length - deletedCount;
        setCurrentPage((page) => Math.max(1, Math.min(page, Math.ceil(remaining / pageSize))));
        await loadRecords();
    };

    const handlePaginationChange = (page: number, newPageSize: number) => {
        if (newPageSize !== pageSize) {
            setPageSize(newPageSize);
            setCurrentPage(1);
            return;
        }
        setCurrentPage(page);
    };

    const handleSearchChange = (_name: string, value: string) => {
        setSearchValue(value);
        setCurrentPage(1);
    };

    const handleColumnSearch = (key: string, value: string) => {
        applyColumnSearch(key, value);
        setCurrentPage(1);
    };

    // The Folder dropdown lists the folder names only (the id is the value that is sent)
    const folderOptions = folders.map((folder) => ({ value: folder.id, label: folder.name }));

    const validateField = (field: string, rawValue: string): string => {
        const rule = SYLLABUS_VALIDATION_RULES[field];
        if (!rule) return '';

        const value = (rawValue || '').trim();
        if (rule.required && !value) return rule.errorMessages.required || 'This field is required';
        if (rule.pattern && value && !rule.pattern.test(value)) return rule.errorMessages.pattern || 'Invalid format.';
        if (field === 'amount' && value && Number(value) <= 0) return 'Amount must be greater than 0';
        return '';
    };

    const handleInputChange = (name: string, value: any) => {
        const fieldValue = Array.isArray(value) ? value[0] || '' : value;
        setFormValues((prev) => ({ ...prev, [name]: fieldValue }));

        const error = validateField(name, fieldValue);
        setFormErrors((prev) => {
            const next = { ...prev };
            if (error) next[name] = error;
            else delete next[name];
            return next;
        });
    };

    // The two dates work out the months. Without them a saved plan keeps the months it has.
    const { accessFrom, accessTo } = formValues;
    const accessMonths: number | null = accessFrom || accessTo
        ? (accessFrom && accessTo && !Object.keys(accessDateErrors(accessFrom, accessTo)).length ? monthsBetween(accessFrom, accessTo) : null)
        : selectedRecord?.accessMonths ?? null;

    // While only one date is picked nothing is wrong yet; submitting asks for the other one
    const handleAccessDateChange = (name: string, value: any) => {
        const dates = { accessFrom, accessTo, [name]: value };
        setFormValues((prev) => ({ ...prev, [name]: value }));
        setFormErrors((prev) => {
            const next = { ...prev };
            delete next.accessFrom;
            delete next.accessTo;
            return dates.accessFrom && dates.accessTo ? { ...next, ...accessDateErrors(dates.accessFrom, dates.accessTo) } : next;
        });
    };

    const validateForm = (): boolean => {
        const newErrors: Record<string, string> = accessDateErrors(accessFrom, accessTo);
        Object.keys(SYLLABUS_VALIDATION_RULES).forEach((field) => {
            const error = validateField(field, formValues[field]);
            if (error) newErrors[field] = error;
        });
        setFormErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const closeModal = () => {
        setIsModalVisible(false);
        setSelectedRecord(null);
        setFormValues({});
        setFormErrors({});
        planImage.reset();
        resetPdf();
    };

    const openCreateModal = () => {
        setSelectedRecord(null);
        planImage.reset();
        resetPdf();
        setSendPush(true);
        setFormValues({});
        setFormErrors({});
        setIsModalVisible(true);
    };

    // The plan is fetched by id so the form always starts from what is saved
    const openEditModal = async (record: SyllabusRecord) => {
        setIsSaving(true);
        try {
            const res = await superSalesAPI.getSyllabusWiseById(record.id);
            const plan: SyllabusRecord = res?.data?.data || record;
            setSelectedRecord(plan);
            planImage.reset();
            resetPdf();
            setFormValues({
                title: plan.title || '',
                description: plan.description || '',
                amount: plan.amount === null || plan.amount === undefined ? '' : String(plan.amount),
                folderId: plan.folderId || '',
                accessFrom: plan.validFrom ? dayjs(plan.validFrom) : null,
                accessTo: plan.validTo ? dayjs(plan.validTo) : null,
            });
            setFormErrors({});
            setIsModalVisible(true);
        } catch (error: any) {
            showError(errorText(error, 'Failed to load the plan'));
        } finally {
            setIsSaving(false);
        }
    };

    const openDeleteModal = (record: SyllabusRecord) => {
        setSelectedRecord(record);
        setIsDeleteModalVisible(true);
    };

    const closeDeleteModal = () => {
        setIsDeleteModalVisible(false);
        setSelectedRecord(null);
    };

    const handleSubmit = async () => {
        if (!validateForm()) return;

        const payload = {
            title: (formValues.title || '').trim(),
            description: (formValues.description || '').trim(),
            amount: Number(formValues.amount),
            folderId: formValues.folderId,
            accessMonths,
            validFrom: toDay(accessFrom),
            validTo: toDay(accessTo),
        };

        // A new PDF replaces the saved one; removing the saved one without picking another sends removeFile
        const imageOptions = {
            image: planImage.file,
            removeImage: planImage.removeImage,
            file: pickedPdf,
            removeFile: Boolean(selectedRecord?.fileUrl) && fileRemoved && !pickedPdf,
        };

        setIsSaving(true);
        try {
            const res = selectedRecord
                ? await superSalesAPI.updateSyllabusWise(selectedRecord.id, payload, imageOptions)
                : await superSalesAPI.createSyllabusWise(payload, { ...imageOptions, sendPush });
            const saved = res?.data?.data;
            // The push result comes back with the new plan (e.g. failed to send) - tell the admin
            const pushNote = saved?.sendPush && saved?.pushStatus && saved.pushStatus !== 'Sent' && saved?.pushMessage
                ? ` (push: ${saved.pushMessage})` : '';
            showSuccess((res?.data?.message || (selectedRecord ? 'Plan updated successfully' : 'Plan created successfully')) + pushNote);
            closeModal();
            await loadRecords();
        } catch (error: any) {
            showError(errorText(error, selectedRecord ? 'Failed to update the plan' : 'Failed to create the plan'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!selectedRecord) return;

        setIsSaving(true);
        try {
            const res = await superSalesAPI.deleteSyllabusWise(selectedRecord.id);
            showSuccess(res?.data?.message || 'Plan deleted successfully');
            closeDeleteModal();
            // Deleting the last row of the last page would leave an empty page behind
            const remaining = filteredRecords.length - 1;
            setCurrentPage((page) => Math.max(1, Math.min(page, Math.ceil(remaining / pageSize))));
            await loadRecords();
        } catch (error: any) {
            showError(errorText(error, 'Failed to delete the plan'));
        } finally {
            setIsSaving(false);
        }
    };

    // Create: enabled once something is filled in. Edit: enabled once a value differs from the saved plan.
    const hasFormChanges = selectedRecord
        ? (
            (formValues.title || '') !== (selectedRecord.title || '') ||
            (formValues.description || '') !== (selectedRecord.description || '') ||
            (formValues.amount || '') !== String(selectedRecord.amount ?? '') ||
            (formValues.folderId || '') !== (selectedRecord.folderId || '') ||
            toDay(accessFrom) !== (selectedRecord.validFrom || '') ||
            toDay(accessTo) !== (selectedRecord.validTo || '') ||
            planImage.changed ||
            fileChanged
        )
        : Object.values(formValues).some((value) => Boolean(typeof value === 'string' ? value.trim() : value)) || planImage.changed || fileChanged;

    return {
        isDownloading,
        handleDownload,
        records: pagedRecords,
        loading,
        isSaving,
        currentPage,
        pageSize,
        total: filteredRecords.length,
        handlePaginationChange,

        searchField: SYLLABUS_SEARCH_INPUT_FIELDS,
        searchValue,
        handleSearchChange,

        sortState,
        openSearchColumn,
        handleSort,
        toggleSearchColumn,
        closeSearchColumn,
        getColumnSearchValue,
        handleColumnSearch,

        folderOptions,
        foldersLoading,
        isModalVisible,
        isDeleteModalVisible,
        selectedRecord,
        formValues,
        formErrors,
        accessMonths,
        hasFormChanges,
        planImageProps: planImage.props,
        pdfList,
        setPdfList,
        sendPush,
        setSendPush,
        hasSavedFile,
        removeSavedFile: () => setFileRemoved(true),
        openCreateModal,
        openEditModal,
        closeModal,
        openDeleteModal,
        closeDeleteModal,
        handleInputChange,
        handleAccessDateChange,
        handleSubmit,
        handleDeleteConfirm,
        reloadAfterBulkDelete,
        toastMessages,
        showSuccess,
        showError,
        hideToast,
    };
};
