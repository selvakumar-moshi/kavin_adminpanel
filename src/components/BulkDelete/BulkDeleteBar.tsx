import { DeleteOutlined } from '@ant-design/icons';
import PopupModal from '../PopupModal/PopupModal';
import type { BulkDeleteBarProps } from './useBulkDelete';

/**
 * "N items selected · Clear · Delete" with the confirmation dialog. The Delete button is always shown and is disabled while
 * nothing is selected.
 */
const BulkDeleteBar = ({ count, noun, isConfirmOpen, isDeleting, onDelete, onClear, onCancel, onConfirm }: BulkDeleteBarProps) => {
    const label = `${count} ${count === 1 ? noun[0] : noun[1]}`;

    return (
        <>
            <div className="bulk-delete-bar">
                {count > 0 && (
                    <>
                        <span className="bulk-delete-bar__count" aria-live="polite">{label} selected</span>
                        <button type="button" className="bulk-delete-bar__clear" onClick={onClear} disabled={isDeleting}>
                            Clear
                        </button>
                    </>
                )}
                <button
                    type="button"
                    className="bulk-delete-bar__delete"
                    onClick={onDelete}
                    disabled={count === 0 || isDeleting}
                    title={count === 0 ? 'Select items to delete' : `Delete ${label}`}
                    data-testid="bulk-delete-button"
                >
                    <DeleteOutlined />
                    <span>Delete</span>
                </button>
            </div>

            <PopupModal
                open={isConfirmOpen}
                onClose={onCancel}
                onSubmit={onConfirm}
                title="Confirm Deletion"
                subtitle=""
                primaryButtonText="Delete"
                secondaryButtonText="Cancel"
                showFooter={true}
                primaryButtonLoading={isDeleting}
                primaryButtonDisabled={isDeleting}
                contentHeight="auto"
                minHeight={100}
            >
                <div className="popup-modal__content-content-text">
                    Are you sure you want to delete the <b>{label}</b> selected? This cannot be undone.
                </div>
            </PopupModal>
        </>
    );
};

export default BulkDeleteBar;
