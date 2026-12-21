import { useCallback, useEffect, useState } from 'react';
import type { UploadFile } from 'antd';
import superSalesAPI from '../../services/LearningAPI';
import { useCourseImage } from '../Course/useCourseImage';
import { useModulePush } from '../../components/ModulePushFields';
import { useFolderSelector } from '../Quiz/previousYear/useFolderSelectorHooks';
import type { InsideImageItem } from './InsideImagesUpload';
import {
    AMOUNT_PATTERN,
    BOOK_VALIDATION_MESSAGES,
    DEFAULT_BOOK_TYPE,
    MAX_INSIDE_IMAGES,
    type BookRecord,
} from './Constant';

const errorText = (error: any, fallback: string) => error?.response?.data?.message || error?.message || fallback;

interface Toasts {
    showSuccess: (message: string) => void;
    showError: (message: string) => void;
}

// Books tab: list (paged by the API), add / edit (Free, Paid or Sale with its files) and delete. Every form field is optional;
// what is filled in is still checked (amount format, at most 4 inside images)
export const useBookStallBooks = ({ showSuccess, showError }: Toasts) => {
    const [records, setRecords] = useState<BookRecord[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [searchValue, setSearchValue] = useState('');
    const [typeFilter, setTypeFilter] = useState('');

    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
    const [selected, setSelected] = useState<BookRecord | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Files: cover image (Free / Paid) and sample front image (Sale) - saved one / new one / removed; the PDF; the inside pages
    const coverImage = useCourseImage(selected?.imageUrl);
    const frontImage = useCourseImage(selected?.sampleFrontImageUrl);
    const [pdfList, setPdfList] = useState<UploadFile[]>([]);
    const [pdfRemoved, setPdfRemoved] = useState(false);
    const [insideItems, setInsideItems] = useState<InsideImageItem[]>([]);

    const modulePush = useModulePush();
    // The folder starts empty for every new book (reset on Add) and from the saved one on Edit
    const { getFolderFields: _required, getDraftFolderFields, reset: resetFolder, ...folderSelector } = useFolderSelector({
        enabled: isModalVisible,
    });

    const type = values.bookStallType || DEFAULT_BOOK_TYPE;
    const isFree = type === 'Free';
    const isSale = type === 'Sale';
    // Paid and Sale books show sample pages: a front image and up to 10 inside book images
    const hasSamples = type === 'Paid' || type === 'Sale';

    const loadRecords = useCallback(async () => {
        setLoading(true);
        try {
            const res = await superSalesAPI.searchBookStall({
                searchTerm: searchValue.trim() || undefined,
                bookStallType: typeFilter || undefined,
                pageNumber: currentPage,
                pageSize,
            });
            const page = res?.data?.data;
            setRecords(Array.isArray(page?.items) ? page.items : []);
            setTotal(page?.totalCount ?? 0);
        } catch (error: any) {
            showError(errorText(error, 'Failed to load books'));
        } finally {
            setLoading(false);
        }
    }, [searchValue, typeFilter, currentPage, pageSize, showError]);

    useEffect(() => {
        loadRecords();
    }, [loadRecords]);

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

    const handleTypeFilterChange = (value: string) => {
        setTypeFilter(value);
        setCurrentPage(1);
    };

    // Everything the form holds goes back to empty, so nothing from the last book carries over
    const resetForm = (book?: BookRecord | null) => {
        coverImage.reset();
        frontImage.reset();
        setPdfList([]);
        setPdfRemoved(false);
        setInsideItems((book?.insideBookImages ?? []).map((img) => ({ id: img.url, savedUrl: img.url })));
        setErrors({});
        resetFolder(book ? { folderId: book.folderId, subFolderId: book.subFolderId } : undefined);
        modulePush.reset(book ? { moduleName: book.moduleName, sendPush: true } : undefined);
    };

    const openCreateModal = () => {
        setSelected(null);
        setValues({ bookStallType: DEFAULT_BOOK_TYPE });
        resetForm();
        setIsModalVisible(true);
    };

    // The book is fetched by id so the form starts from what is saved
    const openEditModal = async (record: BookRecord) => {
        setIsSaving(true);
        try {
            const res = await superSalesAPI.getBookStallById(record.bookId);
            const book: BookRecord = res?.data?.data || record;
            setSelected(book);
            setValues({
                title: book.title || '',
                description: book.description || '',
                bookStallType: book.bookStallType || DEFAULT_BOOK_TYPE,
                amount: book.bookStallType === 'Free' || !book.amount ? '' : String(book.amount),
            });
            resetForm(book);
            setIsModalVisible(true);
        } catch (error: any) {
            showError(errorText(error, 'Failed to load the book'));
        } finally {
            setIsSaving(false);
        }
    };

    const closeModal = () => {
        setIsModalVisible(false);
        setSelected(null);
        setValues({});
        resetForm();
    };

    const handleChange = (name: string, value: string | string[]) => {
        const text = Array.isArray(value) ? value[0] || '' : value;
        setValues((prev) => ({ ...prev, [name]: text }));
        setErrors((prev) => {
            const next = { ...prev };
            delete next[name];
            if (name === 'bookStallType') delete next.amount;
            return next;
        });
    };

    const pdfFile = pdfList[0]?.originFileObj as File | undefined;
    const hasSavedPdf = Boolean(selected?.fileUrl) && !pdfRemoved;

    // Only what was filled in is checked
    const validate = (): boolean => {
        const next: Record<string, string> = {};
        const amount = (values.amount || '').trim();
        if (!isFree && amount && (!AMOUNT_PATTERN.test(amount) || Number(amount) <= 0)) next.amount = BOOK_VALIDATION_MESSAGES.amount;
        if (hasSamples && insideItems.length > MAX_INSIDE_IMAGES) next.inside = BOOK_VALIDATION_MESSAGES.insideMax;
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const buildFormData = (): FormData => {
        const fd = new FormData();
        fd.append('title', (values.title || '').trim());
        fd.append('description', values.description || '');
        fd.append('bookStallType', type);
        const amount = (values.amount || '').trim();
        if (!isFree && amount) fd.append('amount', amount);

        // Sent only when changed on this form; clearing the folder sends "" (the book leaves its folder)
        const folder = getDraftFolderFields();
        if (folder) {
            fd.append('folderId', folder.folderId || '');
            if (folder.folderId && folder.subFolderId) fd.append('subFolderId', folder.subFolderId);
        }

        // A Sale book has no cover image (its sample images are shown instead)
        if (!isSale) {
            if (coverImage.file) fd.append('image', coverImage.file);
            else if (coverImage.removeImage) fd.append('removeImage', 'true');
        }

        if (pdfFile) fd.append('file', pdfFile);
        else if (pdfRemoved && selected?.fileUrl) fd.append('removeFile', 'true');

        if (hasSamples) {
            if (frontImage.file) fd.append('sampleFrontImage', frontImage.file);
            else if (frontImage.removeImage) fd.append('removeSampleFrontImage', 'true');
            // Saved images no longer in the list are removed; new / replacement files are added
            (selected?.insideBookImages ?? [])
                .filter((saved) => !insideItems.some((item) => item.savedUrl === saved.url))
                .forEach((removed) => fd.append('removeInsideBookImages', removed.url));
            insideItems.forEach((item) => {
                if (item.file) fd.append('insideBookImage', item.file);
            });
        }

        modulePush.appendTo(fd);
        return fd;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        setIsSaving(true);
        try {
            const fd = buildFormData();
            const res = selected
                ? await superSalesAPI.updateBookStall(selected.bookId, fd)
                : await superSalesAPI.createBookStall(fd);
            const saved = res?.data?.data;
            // The push result comes back with the book (e.g. failed to send) - tell the admin
            const pushNote = saved?.sendPush && saved?.pushStatus && saved.pushStatus !== 'Sent' && saved?.pushMessage
                ? ` (push: ${saved.pushMessage})` : '';
            showSuccess((res?.data?.message || (selected ? 'Book updated successfully' : 'Book created successfully')) + pushNote);
            closeModal();
            await loadRecords();
        } catch (error: any) {
            showError(errorText(error, selected ? 'Failed to update the book' : 'Failed to create the book'));
        } finally {
            setIsSaving(false);
        }
    };

    const openDeleteModal = (record: BookRecord) => {
        setSelected(record);
        setIsDeleteModalVisible(true);
    };

    const closeDeleteModal = () => {
        setIsDeleteModalVisible(false);
        setSelected(null);
    };

    const handleDeleteConfirm = async () => {
        if (!selected) return;
        setIsSaving(true);
        try {
            const res = await superSalesAPI.deleteBookStall(selected.bookId);
            showSuccess(res?.data?.message || 'Book deleted successfully');
            closeDeleteModal();
            if (records.length === 1 && currentPage > 1) setCurrentPage((page) => page - 1);
            else await loadRecords();
        } catch (error: any) {
            showError(errorText(error, 'Failed to delete the book'));
        } finally {
            setIsSaving(false);
        }
    };

    return {
        records,
        total,
        loading,
        isSaving,
        currentPage,
        pageSize,
        searchValue,
        typeFilter,
        handlePaginationChange,
        handleSearchChange,
        handleTypeFilterChange,

        isModalVisible,
        isDeleteModalVisible,
        selected,
        values: { ...values, bookStallType: type } as Record<string, string>,
        errors,
        isFree,
        isSale,
        hasSamples,
        handleChange,
        openCreateModal,
        openEditModal,
        closeModal,
        handleSubmit,
        openDeleteModal,
        closeDeleteModal,
        handleDeleteConfirm,

        coverImageProps: coverImage.props,
        frontImageProps: frontImage.props,
        pdfList,
        setPdfList,
        hasSavedPdf,
        removeSavedPdf: () => setPdfRemoved(true),
        insideItems,
        setInsideItems,

        modulePushProps: modulePush.fieldProps,
        folderSelector,
    };
};
