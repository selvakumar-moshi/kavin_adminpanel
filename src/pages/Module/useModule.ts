import { useCallback, useEffect, useMemo, useState } from 'react';
import type { UploadFile } from 'antd';
import { useToastMessages } from '../../components/ToastMessages/useToastMessages';
import superSalesAPI from '../../services/LearningAPI';
import {
    EMPTY_MODULE_FORM,
    getModuleTableColumns,
    validateModuleForm,
    type ModuleFormValues,
    type ModuleRecord,
} from './Constant';

const errorText = (error: any, fallback: string) => error?.response?.data?.message || error?.message || fallback;

// GET /Module is one list (an array, or the paged { items } wrapper): searched, sorted and paged here
const toList = (res: any): ModuleRecord[] => {
    const data = res?.data?.data;
    if (Array.isArray(data)) return data;
    return Array.isArray(data?.items) ? data.items : [];
};

const toFormValues = (module: ModuleRecord): ModuleFormValues => ({
    moduleName: module.moduleName || '',
    description: module.description || '',
    route: module.route || '',
    position: module.position === null || module.position === undefined ? '' : String(module.position),
    itemType: module.itemType || '',
});

export const useModuleManagement = () => {
    const { messages: toastMessages, showSuccess, showError, hideToast } = useToastMessages();

    const [modules, setModules] = useState<ModuleRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchValue, setSearchValue] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
    const [selectedModule, setSelectedModule] = useState<ModuleRecord | null>(null);
    const [formValues, setFormValues] = useState<ModuleFormValues>(EMPTY_MODULE_FORM);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    // The optional image: a newly picked file, or the saved one taken away (replacingImage)
    const [imageFileList, setImageFileList] = useState<UploadFile[]>([]);
    const [replacingImage, setReplacingImage] = useState(false);

    const loadModules = useCallback(async () => {
        setLoading(true);
        try {
            setModules(toList(await superSalesAPI.getModules()));
        } catch (error: any) {
            showError(errorText(error, 'Failed to load modules'));
        } finally {
            setLoading(false);
        }
    }, [showError]);

    useEffect(() => {
        loadModules();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchValue]);

    // Lowest position first (modules without one last), then searched
    const filtered = useMemo(() => {
        const term = searchValue.trim().toLowerCase();
        const sorted = [...modules].sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER));
        if (!term) return sorted;
        return sorted.filter((module) =>
            [module.moduleName, module.description, module.route].some((value) => (value || '').toLowerCase().includes(term)));
    }, [modules, searchValue]);

    const pagedModules = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    // After a bulk delete: stays on this page unless it no longer exists, then reloads
    const reloadAfterBulkDelete = async (deletedCount: number) => {
        const remaining = filtered.length - deletedCount;
        setCurrentPage((page) => Math.max(1, Math.min(page, Math.ceil(remaining / pageSize))));
        await loadModules();
    };

    const handlePaginationChange = (page: number, newPageSize: number) => {
        if (newPageSize !== pageSize) {
            setPageSize(newPageSize);
            setCurrentPage(1);
        } else {
            setCurrentPage(page);
        }
    };

    const resetForm = () => {
        setFormErrors({});
        setImageFileList([]);
        setReplacingImage(false);
    };

    const openCreateModal = () => {
        setSelectedModule(null);
        setFormValues(EMPTY_MODULE_FORM);
        resetForm();
        setIsModalVisible(true);
    };

    const openEditModal = (module: ModuleRecord) => {
        setSelectedModule(module);
        setFormValues(toFormValues(module));
        resetForm();
        setIsModalVisible(true);
    };

    const closeModal = () => {
        if (saving) return;
        setIsModalVisible(false);
        setSelectedModule(null);
        setFormValues(EMPTY_MODULE_FORM);
        resetForm();
    };

    const openDeleteModal = (module: ModuleRecord) => {
        setSelectedModule(module);
        setIsDeleteModalVisible(true);
    };

    const closeDeleteModal = () => {
        if (saving) return;
        setIsDeleteModalVisible(false);
        setSelectedModule(null);
    };

    const handleInputChange = (name: string, value: string | string[]) => {
        const single = Array.isArray(value) ? value[0] || '' : value;
        setFormValues((prev) => ({ ...prev, [name]: single }));
        setFormErrors((prev) => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
        });
    };

    // Create: enabled once something is filled in. Edit: once something differs from the saved module.
    const hasFormChanges = useMemo(() => {
        if (imageFileList.length > 0) return true;
        if (!selectedModule) return Object.values(formValues).some((value) => value.trim() !== '');
        const saved = toFormValues(selectedModule);
        return (Object.keys(saved) as (keyof ModuleFormValues)[]).some((key) => saved[key] !== formValues[key]);
    }, [formValues, imageFileList, selectedModule]);

    const handleSubmit = async () => {
        const errors = validateModuleForm(formValues);
        setFormErrors(errors);
        if (Object.keys(errors).length > 0) return;

        const formData = new FormData();
        formData.append('moduleName', formValues.moduleName.trim());
        formData.append('description', formValues.description.trim());
        formData.append('route', formValues.route.trim());
        if (formValues.position) formData.append('position', formValues.position);
        // Create: left out when empty (no cards). Update: left out keeps the saved value, "" clears it.
        if (formValues.itemType || selectedModule) formData.append('itemType', formValues.itemType);
        const image = imageFileList[0]?.originFileObj as File | undefined;
        if (image) formData.append('moduleImage', image);

        setSaving(true);
        try {
            if (selectedModule) {
                await superSalesAPI.updateModule(selectedModule.id, formData);
                showSuccess('Module updated successfully!');
            } else {
                await superSalesAPI.createModule(formData);
                showSuccess('Module created successfully!');
            }
            setIsModalVisible(false);
            setSelectedModule(null);
            setFormValues(EMPTY_MODULE_FORM);
            resetForm();
            await loadModules();
        } catch (error: any) {
            showError(errorText(error, selectedModule ? 'Failed to update module' : 'Failed to create module'));
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!selectedModule) return;
        setSaving(true);
        try {
            await superSalesAPI.deleteModule(selectedModule.id);
            showSuccess('Module deleted successfully!');
            setIsDeleteModalVisible(false);
            setSelectedModule(null);
            // Deleting the last row of a page goes back one page
            if (pagedModules.length === 1 && currentPage > 1) setCurrentPage(currentPage - 1);
            await loadModules();
        } catch (error: any) {
            showError(errorText(error, 'Failed to delete module'));
        } finally {
            setSaving(false);
        }
    };

    return {
        columns: getModuleTableColumns(),
        modules: pagedModules,
        total: filtered.length,
        loading,
        saving,
        searchValue,
        setSearchValue,
        currentPage,
        pageSize,
        handlePaginationChange,
        isModalVisible,
        isDeleteModalVisible,
        selectedModule,
        formValues,
        formErrors,
        hasFormChanges,
        imageFileList,
        setImageFileList,
        replacingImage,
        setReplacingImage,
        openCreateModal,
        openEditModal,
        closeModal,
        openDeleteModal,
        closeDeleteModal,
        handleInputChange,
        handleSubmit,
        handleDeleteConfirm,
        reloadAfterBulkDelete,
        toastMessages,
        showSuccess,
        showError,
        hideToast,
    };
};
