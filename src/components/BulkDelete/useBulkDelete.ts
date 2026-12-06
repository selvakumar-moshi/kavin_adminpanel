import { useMemo, useState } from 'react';
import type { Key } from 'react';
import learningAPI, { type BulkDeleteResource } from '../../services/LearningAPI';

interface Options {
    /** The API resource: POST /{resource}/bulk-delete */
    resource: BulkDeleteResource;
    /** The ids of the records shown right now; a selected id that is no longer shown (another page, deleted) drops out */
    visibleIds: string[];
    /** Reloads the list after a successful delete; gets the ids that were deleted */
    onDeleted: (deletedIds: string[]) => void;
    showSuccess: (message: string) => void;
    showError: (message: string) => void;
    /** What a record is called in messages, singular and plural (e.g. ['quiz', 'quizzes']) */
    noun?: [string, string];
}

const errorMessage = (error: unknown, fallback: string): string => {
    const err = error as { response?: { data?: { message?: string } }; message?: string };
    return err?.response?.data?.message || err?.message || fallback;
};

/**
 * Selection + bulk delete for a list: the row checkboxes (antd `rowSelection`, or `isSelected` / `toggle` for cards and
 * folders), the "N items selected · Delete" bar and its confirmation dialog.
 */
export const useBulkDelete = ({ resource, visibleIds, onDeleted, showSuccess, showError, noun = ['item', 'items'] }: Options) => {
    const [selected, setSelected] = useState<string[]>([]);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Only what is on screen counts as selected, so moving to another page / search never deletes unseen records
    const selectedIds = useMemo(() => {
        const visible = new Set(visibleIds);
        return selected.filter((id) => visible.has(id));
    }, [selected, visibleIds]);
    const count = selectedIds.length;
    const describe = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`;

    const isSelected = (id: string) => selectedIds.includes(id);
    const toggle = (id: string, checked: boolean) =>
        setSelected(() => (checked ? [...selectedIds.filter((value) => value !== id), id] : selectedIds.filter((value) => value !== id)));
    const setSelection = (ids: string[]) => setSelected(ids);
    const clear = () => setSelected([]);

    const openConfirm = () => {
        if (count > 0) setIsConfirmOpen(true);
    };
    const closeConfirm = () => {
        if (!isDeleting) setIsConfirmOpen(false);
    };

    const confirmDelete = async () => {
        if (count === 0) return;
        const ids = [...selectedIds];
        setIsDeleting(true);
        try {
            await learningAPI.bulkDelete(resource, ids);
            showSuccess(`${describe(ids.length)} deleted successfully!`);
            setSelected([]);
            setIsConfirmOpen(false);
            onDeleted(ids);
        } catch (error) {
            showError(errorMessage(error, `Failed to delete ${noun[1]}`));
        } finally {
            setIsDeleting(false);
        }
    };

    // For <TableWithPagination rowSelection={...}>: the header checkbox selects / clears the whole page
    const rowSelection = {
        selectedRowKeys: selectedIds as Key[],
        onChange: (keys: Key[]) => setSelected(keys.map(String)),
    };

    return {
        selectedIds,
        count,
        isSelected,
        toggle,
        setSelection,
        clear,
        rowSelection,
        /** Spread on <BulkDeleteBar> */
        barProps: {
            count,
            noun,
            isConfirmOpen,
            isDeleting,
            onDelete: openConfirm,
            onClear: clear,
            onCancel: closeConfirm,
            onConfirm: confirmDelete,
        },
    };
};

export type BulkDeleteBarProps = ReturnType<typeof useBulkDelete>['barProps'];
